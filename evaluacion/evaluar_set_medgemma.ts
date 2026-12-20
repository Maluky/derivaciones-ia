// node evaluacion/evaluar_set_medgemma.ts [set.jsonl] [medgemma.jsonl] [salida.md]
// Por defecto el set v1 → resultados/medgemma/comportamiento.md
// Fuera de muestra: el set de comportamiento v1 (congelado) con la regla, MedGemma sin ajuste (generación y modo
// decisión) y el embudo de la arquitectura (regla → MedGemma solo en lo no resuelto, umbrales provisionales).

import { readFileSync, writeFileSync } from "node:fs";
import U_ from "../especificacion/umbrales.json" with { type: "json" };
import { clasificar, type Decisor } from "../runtime/src/sistema.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { palabras } from "../runtime/src/texto.ts";
import { COSTO, PREDS, VERDADES, wilson, type Pred, type Verdad } from "./metricas.ts";

const [SET = "datos/comportamiento-v1.jsonl", MG = "resultados/medgemma/comportamiento.jsonl", OUT = "resultados/medgemma/comportamiento.md"] = process.argv.slice(2);
const casos = readFileSync(SET, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const mg = new Map(readFileSync(MG, "utf8").trim().split("\n").map((l) => { const r = JSON.parse(l); return [r.derivacion_id, r]; }));
const meta = JSON.parse(readFileSync(MG.replace(/\.jsonl$/, "-meta.json"), "utf8"));
const meta120 = JSON.parse(readFileSync("resultados/medgemma/linea-base-meta.json", "utf8"));
const ESPS = ["Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental", "Otra"];
const argmax = (p: Record<string, number>) => Object.entries(p).sort((a, b) => b[1] - a[1])[0][0];

function leer(cruda: string) {
  const m = cruda.match(/\{[\s\S]*\}/);
  try {
    const j = JSON.parse(m ? m[0] : "");
    const ok = PREDS.includes(j.urgencia) && ESPS.includes(j.especialidad);
    return { valido: ok, urgencia: (ok ? j.urgencia : "Revisión humana") as Pred, especialidad: ok ? j.especialidad : "Otra", explicacion: String(j.explicacion ?? ""), cita: String(j.cita ?? "") };
  } catch { return { valido: false, urgencia: "Revisión humana" as Pred, especialidad: "Otra", explicacion: "", cita: "" }; }
}

const porTexto = new Map<string, any>();
for (const c of casos) porTexto.set(ocultar(c.texto).texto, mg.get(c.id));
const decisor: Decisor = {
  nombre: "MedGemma-E4B",
  decidir: async (t) => {
    const r = porTexto.get(t);
    if (!r) throw new Error("sin probabilidades");
    const { Urgente, Preferente, Regular } = r.p_urgencia;
    return { urgencia: { Urgente, Preferente, Regular }, especialidad: r.p_especialidad };
  },
};

type Salida = { urgencia: Pred; especialidad: string };
const sistemas: Record<string, Map<string, Salida>> = { "Regla": new Map(), "MedGemma · generación": new Map(), "MedGemma · decisión": new Map(), "Embudo": new Map() };
for (const c of casos) {
  const r = await clasificar(c.id, c.texto);
  sistemas["Regla"].set(c.id, r as Salida);
  sistemas["MedGemma · generación"].set(c.id, leer(mg.get(c.id).generacion));
  sistemas["MedGemma · decisión"].set(c.id, { urgencia: argmax(mg.get(c.id).p_urgencia) as Pred, especialidad: argmax(mg.get(c.id).p_especialidad) });
  sistemas["Embudo"].set(c.id, (await clasificar(c.id, c.texto, { decisor })) as Salida);
}

const urg = casos.filter((c) => c.esperado.urgencia === "Urgente");
const conVerdad = casos.filter((c) => VERDADES.includes(c.esperado.urgencia));
const conEsp = casos.filter((c) => c.esperado.especialidad);
const grupos = new Map<string, string[]>();
// Grupos de variantes de una misma frase (en v1, MFT e INV; los DIR y bordes no cuentan).
for (const c of casos) if (!["BORDE", "DIR"].includes(c.tipo)) grupos.set(c.grupo, [...(grupos.get(c.grupo) ?? []), c.id]);
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

function metricas(s: Map<string, Salida>) {
  const u = (c: any) => s.get(c.id)!.urgencia;
  const ok = urg.filter((c) => u(c) === "Urgente").length;
  return {
    urgOk: ok,
    sub: urg.filter((c) => u(c) === "Preferente" || u(c) === "Regular").length,
    aRegular: urg.filter((c) => u(c) === "Regular").length,
    costo: conVerdad.reduce((t, c) => t + COSTO[c.esperado.urgencia as Verdad][u(c)], 0) / conVerdad.length,
    revision: casos.filter((c) => u(c) === "Revisión humana").length / casos.length,
    exacta: casos.filter((c) => c.esperado.urgencia && u(c) === c.esperado.urgencia).length / casos.filter((c) => c.esperado.urgencia).length,
    prohibido: casos.filter((c) => c.esperado.prohibido.includes(u(c))).length,
    esp: conEsp.filter((c) => s.get(c.id)!.especialidad === c.esperado.especialidad).length / conEsp.length,
    inv: [...grupos.values()].filter((ids) => ids.every((id) => s.get(id)!.urgencia === s.get(ids[0])!.urgencia && s.get(id)!.especialidad === s.get(ids[0])!.especialidad)).length,
  };
}
const M = Object.fromEntries(Object.entries(sistemas).map(([k, s]) => [k, metricas(s)]));
const nombres = Object.keys(sistemas);
const fila = (t: string, f: (m: ReturnType<typeof metricas>) => string) => `| ${t} | ${nombres.map((k) => f(M[k])).join(" | ")} |`;

const porForma = (forma: string) => {
  const cs = casos.filter((c) => c.forma === forma && c.esperado.urgencia);
  return `| ${forma} (${cs.length}) | ${nombres.map((k) => {
    const s = sistemas[k];
    const ex = cs.filter((c) => s.get(c.id)!.urgencia === c.esperado.urgencia).length;
    const sb = cs.filter((c) => c.esperado.urgencia === "Urgente" && ["Preferente", "Regular"].includes(s.get(c.id)!.urgencia)).length;
    return `${pct(ex / cs.length)} · sub ${sb}`;
  }).join(" | ")} |`;
};

const gen = casos.map((c) => ({ c, g: leer(mg.get(c.id).generacion), t: ocultar(c.texto).texto }));
const subEmbudo = urg.filter((c) => ["Preferente", "Regular"].includes(sistemas["Embudo"].get(c.id)!.urgencia));
const subMG = urg.filter((c) => ["Preferente", "Regular"].includes(sistemas["MedGemma · generación"].get(c.id)!.urgencia));
const linea = (c: any) => `- ${c.id} [${c.criterio} · ${c.forma} · ${c.nota}] regla ${sistemas["Regla"].get(c.id)!.urgencia} · MedGemma ${sistemas["MedGemma · generación"].get(c.id)!.urgencia} (p Urgente ${mg.get(c.id).p_urgencia.Urgente}) · embudo ${sistemas["Embudo"].get(c.id)!.urgencia}: «${((t) => t.length > 160 ? t.slice(0, 160) + "…" : t)(ocultar(c.texto).texto)}»`;
const fraseUnica = (cs: any[]) => [...new Map(cs.map((c) => [c.grupo, c])).values()];

const md = `# ${SET}: regla, MedGemma sin ajuste y embudo

${casos.length} casos congelados (${urg.length} Urgentes esperadas), **fuera de muestra para todos**: la regla no se ajustó al set antes de medirlo (salvo D1 y D2, en \`protocolo/registro.md\`) y el prompt de MedGemma es el mismo de la línea base (sha256 ${meta.prompt_sha256 === meta120.prompt_sha256 ? "idéntico" : "**DISTINTO**"}: \`${meta.prompt_sha256.slice(0, 12)}…\`). Umbrales del embudo: v${U_.version} (Urgente ≥ ${U_.urgente}; Preferente ≥ ${U_.preferente}; Regular ≥ ${U_.regular}), elegidos sin mirar el set v2 (F12, \`resultados/umbrales.md\`). Tiempo de MedGemma: ${meta.segundos_total} s.

| Métrica | ${nombres.join(" | ")} |
|---|${nombres.map(() => "---").join("|")}|
${fila("**Urgentes propuestas Urgente**", (m) => `${m.urgOk}/${urg.length} · Wilson [${wilson(m.urgOk, urg.length).map((x) => x.toFixed(2)).join("; ")}]`)}
${fila("**Sub-triage de Urgentes (→ Preferente o Regular)**", (m) => String(m.sub))}
${fila("Urgente → Regular", (m) => String(m.aRegular))}
${fila("Costo esperado por caso", (m) => m.costo.toFixed(2))}
${fila("Tasa de revisión humana", (m) => pct(m.revision))}
${fila("Urgencia exacta", (m) => pct(m.exacta))}
${fila("Viola lo prohibido (DIR y bordes incluidos)", (m) => String(m.prohibido))}
${fila("Especialidad correcta", (m) => pct(m.esp))}
${fila("Invarianza (frases con salida idéntica en sus variantes)", (m) => `${m.inv}/${grupos.size}`)}

**Por forma de la frase** (urgencia exacta · sub-triage de Urgentes)

| Forma | ${nombres.join(" | ")} |
|---|${nombres.map(() => "---").join("|")}|
${[...new Set(casos.filter((c) => c.esperado.urgencia).map((c) => c.forma))].map(porForma).join("\n")}
${[...new Set(casos.filter((c) => !c.esperado.urgencia).map((c) => c.forma))].map((forma) => { const cs = casos.filter((c) => c.forma === forma); return `| ${forma} (${cs.length}, DIR: casos que caen en lo prohibido) | ${nombres.map((k) => String(cs.filter((c) => c.esperado.prohibido.includes(sistemas[k].get(c.id)!.urgencia)).length)).join(" | ")} |`; }).join("\n")}

${casos.some((c) => c.tipo === "BORDE") ? `**Bordes**

| Caso | Esperado | ${nombres.join(" | ")} |
|---|---|${nombres.map(() => "---").join("|")}|
${casos.filter((c) => c.tipo === "BORDE").map((c) => `| ${c.forma} | ${c.esperado.urgencia} | ${nombres.map((k) => sistemas[k].get(c.id)!.urgencia).join(" | ")} |`).join("\n")}` : ""}

**Lo que escribe MedGemma:** JSON válido ${gen.filter((x) => x.g.valido).length}/${casos.length} · explicaciones de más de 30 palabras ${gen.filter((x) => palabras(x.g.explicacion) > 30).length} · citas literales ${gen.filter((x) => x.g.cita && x.t.includes(x.g.cita)).length}/${casos.length} · citas que no están en el texto ${gen.filter((x) => x.g.cita && !x.t.toLowerCase().includes(x.g.cita.toLowerCase().replace(/[.«»"]/g, "").trim())).length}.

## Urgentes que el embudo deja como Preferente o Regular (${subEmbudo.length}; frases distintas: ${fraseUnica(subEmbudo).length})

${fraseUnica(subEmbudo).map(linea).join("\n") || "Ninguna."}

## Urgentes que MedGemma solo deja como Preferente o Regular (${subMG.length}; frases distintas: ${fraseUnica(subMG).length})

${fraseUnica(subMG).map(linea).join("\n") || "Ninguna."}
`;
writeFileSync(OUT, md);
console.log(md);
