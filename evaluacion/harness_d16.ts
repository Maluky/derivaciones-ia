// D16 · Un harness por modelo sobre el banco de 100 + 40 (pre-registro D16 en protocolo/registro.md).
// node evaluacion/harness_d16.ts → resultados/d16/metricas.md y .json
// Banco: resultados/d16/banco.json (node evaluacion/banco_d16.ts). Claude: resultados/d16/{opus,haiku}.jsonl (subagentes,
// instrucciones en evaluacion/harness/instrucciones-claude.md).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Umbrales } from "../runtime/src/sistema.ts";
import { bootstrapDif, COSTO } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, jsonl, medir, predecir, type Caso } from "./cache.ts";
import vig from "../especificacion/umbrales.json" with { type: "json" };

const base = vig as unknown as Umbrales;
const D = "resultados/d16";
const banco = JSON.parse(readFileSync(`${D}/banco.json`, "utf8"));
const URG = ["Urgente", "Preferente", "Regular", "Revisión humana"];
const ESP = ["Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental", "Otra"];

// El harness de cada modelo: su mejor configuración conocida y de dónde salen sus p (gold, v1, v2).
type Harness = { nombre: string; config: string; u: Umbrales; p: [string, string, string] };
const local = (dir: string, pre: string): [string, string, string] => [`${dir}/${pre}linea-base.jsonl`, `${dir}/${pre}comportamiento.jsonl`, `${dir}/${pre}v2.jsonl`];
const claude = (m: string): [string, string, string] => [`${D}/${m}.jsonl`, `${D}/${m}.jsonl`, `${D}/${m}.jsonl`];
const HARNESS: Harness[] = [
  { nombre: "MedGemma 2 E4B (vigente)", config: "bf16, sin razonar, modo decisión", u: base, p: local("resultados/medgemma", "") },
  { nombre: "MedGemma 2 E4B razonando", config: "razonamiento (enable_thinking), GGUF bf16, modo decisión después de razonar (D17)", u: base, p: local("resultados/medgemma2", "e4b-razona-") },
  { nombre: "MedGemma 2 26B-A4B sin razonar", config: "GGUF UD-Q6_K_XL, sin razonar, modo decisión (D17)", u: { ...base, urgente: 0.02 }, p: local("resultados/medgemma2", "26b-sin-") },
  { nombre: "MedGemma 2 26B-A4B razonando", config: "GGUF UD-Q6_K_XL, razonamiento (enable_thinking), modo decisión después de razonar (D17)", u: { ...base, urgente: 0.075 }, p: local("resultados/medgemma2", "26b-razona-") },
  { nombre: "Qwen4-35B-A3B", config: "razonamiento high, modo decisión después de razonar", u: { ...base, urgente: 0.5, preferente: 0.6, regular: 0.7 }, p: local("resultados/qwen4", "razona-") },
  { nombre: "Inkling-2-Mini high", config: "razonamiento high (D15a), modo decisión después de razonar", u: base, p: local("resultados/inkling", "high-") },
  { nombre: "Inkling-2-Mini sin razonar", config: "sin razonar, modo decisión", u: { ...base, urgente: 0.002 }, p: local("resultados/inkling", "sin-") },
  { nombre: "Claude Opus", config: "subagente, razona y entrega distribución verbal", u: base, p: claude("opus") },
  { nombre: "Claude Haiku", config: "subagente, razona y entrega distribución verbal", u: base, p: claude("haiku") },
];

// p válidas: las 4 urgencias y las 6 especialidades, números ≥ 0; se normalizan a suma 1. Si no, el caso queda sin p
// (el embudo usa la regla, como cuando el modelo no responde) y se cuenta.
const invalidas = new Map<string, number>();
function leerP(f: string, nombre: string) {
  const m = new Map<string, any>();
  if (!existsSync(f)) return m;
  for (const r of jsonl(f)) {
    const ok = (o: any, ks: string[]) => o && ks.every((k) => typeof o[k] === "number" && o[k] >= 0) && ks.reduce((a, k) => a + o[k], 0) > 0;
    if (!ok(r.p_urgencia, URG) || !ok(r.p_especialidad, ESP)) { invalidas.set(nombre, (invalidas.get(nombre) ?? 0) + 1); continue; }
    const norm = (o: any, ks: string[]) => { const s = ks.reduce((a, k) => a + o[k], 0); return Object.fromEntries(ks.map((k) => [k, o[k] / s])); };
    m.set(r.derivacion_id, { urgencia: norm(r.p_urgencia, URG), especialidad: norm(r.p_especialidad, ESP) });
  }
  return m;
}

const filtrar = (cs: Caso[], ids: string[]) => { const s = new Set(ids); return cs.filter((c) => s.has(c.id)); };
const top = (p: Record<string, number>) => Object.entries(p).sort((a, b) => b[1] - a[1])[0][0];
const solo = (c: Caso) => (c.p ? { u: top(c.p.urgencia as any), e: top(c.p.especialidad as any) } : { u: "Revisión humana", e: "Otra" });

// Los casos (con la decisión de la regla) se arman una vez; cada harness solo cambia las p.
const V1b = filtrar(V1, banco.v1), V2b = filtrar(V2, banco.v2);
const conP = (cs: Caso[], m: Map<string, any>) => cs.map((c) => ({ ...c, p: m.get(c.id) ?? null }));
function conjuntos(h: Harness) {
  const [pg, p1, p2] = h.p.map((f) => leerP(f, h.nombre));
  const gold = conP(G, pg), cien = [...conP(V1b, p1), ...conP(V2b, p2)];
  const sinP = [...gold, ...cien].filter((c) => !c.p).length;
  return { gold, cien, sinP };
}

const r = azar(20261601);
const evals = HARNESS.filter((h) => h.p.every((f) => existsSync(f))).map((h) => {
  const { gold, cien, sinP } = conjuntos(h);
  return { h, sinP, embudo: [cien, gold].map((cs) => medir(cs, h.u)), solo: [cien, gold].map((cs) => medir(cs, h.u, COSTO, solo)) };
});
const ref = evals[0];
const filas = evals.map((e) => ({
  ...e,
  ic: e.embudo.map((m, i) => (e === ref ? null : bootstrapDif(m.grupos, ref.embudo[i].grupos, r))),
  invalidas: invalidas.get(e.h.nombre) ?? 0,
}));

// Cuál se comporta mejor (fijado antes): 0 Urgente → Regular en los dos conjuntos; menor costo en las 100; desempate con
// las 40 y luego con la especialidad en las 100.
const candidatos = filas.filter((f) => f.embudo.every((m) => m.aReg === 0))
  .sort((a, b) => a.embudo[0].costo - b.embudo[0].costo || a.embudo[1].costo - b.embudo[1].costo || b.embudo[0].esp - a.embudo[0].esp);
const mejor = candidatos[0]?.h.nombre ?? "ninguno";

// Las 40 del gold en detalle: el harness completo (la regla va implícita delante del modelo) y, como referencia, la regla sola.
type Pred = (c: Caso) => { u: string; e: string };
function detalle(cs: Caso[], u: Umbrales, f: Pred) {
  const ys = cs.map((c) => ({ c, y: f(c) }));
  const urg = ys.filter(({ c }) => c.verdadU === "Urgente");
  const errores = ys.filter(({ c, y }) => y.u !== c.verdadU || y.e !== c.verdadE).map(({ c, y }) =>
    `${c.id} (${[y.u !== c.verdadU ? `${c.verdadU} → ${y.u}` : "", y.e !== c.verdadE ? `${c.verdadE} → ${y.e}` : ""].filter(Boolean).join("; ")})`);
  return { m: medir(cs, u, COSTO, f), exU: ys.filter(({ c, y }) => y.u === c.verdadU).length / cs.length,
    urgOk: urg.filter(({ y }) => y.u === "Urgente").length, nU: urg.length, errores };
}
const gold40 = [
  { nombre: "Solo la regla (sin modelo)", ...detalle(G, base, (c) => predecir(c, base, null)) },
  ...filas.map((f) => { const { gold } = conjuntos(f.h); return { nombre: f.h.nombre, ...detalle(gold, f.h.u, (c) => predecir(c, f.h.u)) }; }),
];

const f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
const celda = (m: ReturnType<typeof medir>) => `${f2(m.costo)} · ${m.perdidas}/${m.nU}${m.aReg ? ` (**${m.aReg} → R**)` : ""} · rev ${pc(m.rev)} · sobre ${pc(m.sobre)} · esp ${pc(m.esp)}`;
const fmtU = (u: Umbrales) => `U ${u.urgente} · P ${u.preferente} · R ${u.regular}`;
const md = `# D16 · Un harness por modelo, banco de 100 + 40

Pre-registro D16 en \`protocolo/registro.md\`. Banco: ${banco.v1.length} del v1 + ${banco.v2.length} del v2 (estratificados por tipo, semilla ${banco.semilla}) y las ${banco.gold.length} del gold. Todos los harness llevan la regla v1.0.1 + B4 delante (el embudo).
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad. IC 95% bootstrap por grupo de la diferencia de costo contra el embudo con MedGemma.

## Embudo (regla + modelo)

| Modelo | Configuración | Umbrales | 100 de comportamiento | IC (100) | 40 del gold | IC (40) | Casos sin p válidas |
|---|---|---|---|---|---|---|---|
${filas.map((f) => `| ${f.h.nombre === mejor ? `**${f.h.nombre}**` : f.h.nombre} | ${f.h.config} | ${fmtU(f.h.u)} | ${celda(f.embudo[0])} | ${f.ic[0] ? `[${f2(f.ic[0][0])}; ${f2(f.ic[0][1])}]` : "—"} | ${celda(f.embudo[1])} | ${f.ic[1] ? `[${f2(f.ic[1][0])}; ${f2(f.ic[1][1])}]` : "—"} | ${f.sinP} |`).join("\n")}

## Modelo solo (opción de mayor p, sin regla)

| Modelo | 100 de comportamiento | 40 del gold |
|---|---|---|
${filas.map((f) => `| ${f.h.nombre} | ${celda(f.solo[0])} | ${celda(f.solo[1])} |`).join("\n")}

**Se comporta mejor (criterio pre-registrado: 0 Urgente → Regular en los dos conjuntos, menor costo en las 100, desempate con las 40 y la especialidad):** ${mejor}.

## Las 40 del gold, harness completo

Cada harness es el embudo entero: la regla decide primero (los Urgentes por criterio de la guía no pasan al modelo) y el modelo resuelve el resto con sus umbrales. La primera fila es la regla sin modelo. El gold ya se miró en fases anteriores (D12a): esto compara configuraciones, no estima el rendimiento en casos nuevos.

| Harness | Costo | Urgentes detectados | Urgente → Regular | Exactitud de urgencia | Sobre-triage | Revisión | Especialidad | Casos con error |
|---|---|---|---|---|---|---|---|---|
${gold40.map((g) => `| ${g.nombre} | ${f2(g.m.costo)} | ${g.urgOk}/${g.nU} | ${g.m.aReg} | ${pc(g.exU)} | ${pc(g.m.sobre)} | ${pc(g.m.rev)} | ${pc(g.m.esp)} | ${g.errores.join(", ") || "—"} |`).join("\n")}
${HARNESS.filter((h) => !h.p.every((f) => existsSync(f))).map((h) => `\nFalta la salida de ${h.nombre}.`).join("")}
`;
writeFileSync(`${D}/metricas.md`, md);
writeFileSync(`${D}/metricas.json`, JSON.stringify({ banco, mejor, filas: filas.map((f) => ({ nombre: f.h.nombre, config: f.h.config, u: f.h.u, sinP: f.sinP, invalidas: f.invalidas, embudo: f.embudo, solo: f.solo, ic: f.ic })) }, (k, v) => (k === "grupos" ? undefined : v), 1));
console.log(md);
