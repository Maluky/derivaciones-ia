// D23 · Regla y red combinadas por categoría (M1 pesos, M2 logística, M3 XGBoost): evaluación final (pre-registro D23).
// node evaluacion/evaluar_d23.ts → resultados/d23/metricas.md y metricas.json
// Entrada: resultados/d23/cv.json y pred-d23.jsonl (fabrica/f13/d23_apilamiento.py).

import { readFileSync, writeFileSync } from "node:fs";
import { COSTO } from "./metricas.ts";
import { G, V2, jsonl, medir, predecir, probs, type Caso } from "./cache.ts";
import U from "../especificacion/umbrales.json" with { type: "json" };

type P = Record<string, number>;
const ACCIONES = ["Urgente", "Revisión humana", "Preferente", "Regular"];
const meta = JSON.parse(readFileSync("resultados/d23/cv.json", "utf8"));
function bayes(p: P): string {
  let mejor = ACCIONES[0], min = Infinity;
  for (const a of ACCIONES) {
    const c = ["Urgente", "Preferente", "Regular"].reduce((s, v) => s + (p[v] ?? 0) * (COSTO as any)[v][a], 0);
    if (c < min - 1e-12) { min = c; mejor = a; }
  }
  return mejor;
}
const top = (p: P) => Object.entries(p).sort((a, b) => b[1] - a[1])[0];
const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}%`;
const n2 = (x: number) => x.toFixed(2).replace(".", ",");
const cfg = (c: any) => Array.isArray(c) ? c.map((x: number) => String(x).replace(".", ",")).join(" / ") : String(c);
const pr = new Map(jsonl("resultados/d23/pred-d23.jsonl").map((r: any) => [`${r.conjunto}/${r.id}`, r]));
const d21 = new Map(jsonl("resultados/d21/pred-elegida.jsonl").map((r: any) => [`${r.conjunto}/${r.id}`, r]));
const especialidad = (c: Caso, u: string, pe: P) => {
  const d = c.d; const [eTop, p] = top(pe);
  const usa = p >= U.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
    (d.confEspecialidad < U.especialidad_regla || (u === "Urgente" && d.urgencia !== "Urgente"));
  return usa ? eTop : (d.especialidad as string);
};
// Combinador: piso de la regla (Urgente queda Urgente); si no, Bayes sobre la p del modelo.
const combinador = (conj: string, modelo: string) => (c: Caso) => {
  const d = c.d;
  if (d.motivo === "vacio" || d.urgencia === "Urgente") return { u: d.urgencia as string, e: d.especialidad as string };
  const r = pr.get(`${conj}/${c.id}`)!; const u = bayes(r.p_urgencia[modelo]);
  return { u, e: especialidad(c, u, r.p_especialidad) };
};
// Referencia: la red de D21 en el embudo con lógica D12 (solo sube).
const embudoD21 = (conj: string) => (c: Caso) => {
  const d = c.d;
  if (d.motivo === "vacio" || d.urgencia === "Urgente") return { u: d.urgencia as string, e: d.especialidad as string };
  const r = d21.get(`${conj}/${c.id}`)!; const a = bayes(r.p_urgencia);
  let u: string = d.urgencia;
  if (d.motivo === "sin_criterio") u = a;
  else if (d.motivo === "alarma") u = a === "Urgente" ? "Urgente" : "Revisión humana";
  else if (a === "Urgente") u = "Urgente";
  else if (d.urgencia === "Regular" && a === "Preferente") u = "Preferente";
  return { u, e: especialidad(c, u, r.p_especialidad) };
};

let md = `# D23 · Regla y red combinadas por categoría\n\nPre-registro D23 en \`protocolo/registro.md\`. Para correrlo (después de D22): ` +
  `\`../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d23_apilamiento.py\` y \`node evaluacion/evaluar_d23.ts\`.\n\n` +
  `Entradas: la categoría de la regla y las probabilidades de la red de D21. En los tres combinadores, si la regla dice Urgente, queda Urgente.\n\n` +
  `- **M1, pesos por categoría:** p = w_c · p_regla(c) + (1 − w_c) · p_red. Configuración = pesos de Preferente / Regular / alarma / sin criterio.\n` +
  `- **M2, logística apilada:** categoría, log p_red y su interacción. Configuración = C.\n` +
  `- **M3, XGBoost apilado:** categoría y p_red. Configuración = profundidad / árboles.\n\n` +
  `## 1. Validación cruzada anidada en el set de D20a (200; 40 Urgentes)\n\n` +
  `| Sistema | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Sobre-triage | Cumple | Configuración por pliegue | Final (200) |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const [n, m] of Object.entries<any>(meta.modelos))
  md += `| ${n}${n === meta.elegido ? " **(elegido)**" : ""} | ${n2(m.costo)} | ${m.urgentes_perdidos} | ${m.urgente_a_regular} | ${pct(m.revision)} | ${pct(m.sobre_triage)} | ${m.cumple ? "sí" : "no"} | ` +
    `${m.cfg_por_pliegue.map((p: any) => cfg(p.cfg) + (p.cumple_interno ? "" : "*")).join(" · ")} | ${cfg(m.cfg_final)} |\n`;
for (const [n, m] of Object.entries<any>(meta.referencias))
  md += `| Referencia: ${n} | ${n2(m.costo)} | ${m.urgentes_perdidos} | ${m.urgente_a_regular} | ${pct(m.revision)} | ${pct(m.sobre_triage)} | ${m.cumple ? "sí" : "no"} | — | — |\n`;
md += `\n\\* En ese pliegue ninguna configuración cumplió los requisitos internos y se usó la de menor revisión.\n`;
const salida: any = { cv: meta };
const CAB = "| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |\n|---|---|---|---|---|---|---|";
const d18 = { gold: probs("resultados/medgemma2/e4b-razona-linea-base.jsonl"), v2: probs("resultados/medgemma2/e4b-razona-v2.jsonl") };
for (const [conj, cs, titulo] of [["gold", G, "Las 40 del gold (evaluación final)"], ["v2", V2, "Set v2 (208, se informa sin decidir)"]] as const) {
  md += `\n## ${conj === "gold" ? 2 : 3}. ${titulo}\n\n${CAB}\n`;
  const filas: Array<[string, (c: Caso) => { u: string; e: string }]> = [
    ["Solo la regla", (c) => predecir(c, U as any, null)],
    ["Embudo de D18 (regla + MedGemma 2 E4B razonando)", (c) => predecir(c, U as any, d18[conj].get(c.id) ?? null)],
    ["Red de D21 en el embudo (jerarquía D12: solo sube)", embudoD21(conj)],
    ...Object.keys(meta.modelos).map((n) => [n === meta.elegido ? `**${n} (elegido)**` : n, combinador(conj, n)] as [string, (c: Caso) => { u: string; e: string }]),
  ];
  for (const [n, f] of filas) {
    const m = medir(cs, U as any, COSTO, f);
    md += `| ${n} | ${n2(m.costo)} | ${m.nU - m.perdidas}/${m.nU} | ${m.aReg} | ${pct(m.rev)} | ${pct(m.sobre)} | ${pct(m.esp)} |\n`;
    const err = cs.map((c) => ({ c, y: f(c) })).filter(({ c, y }) => y.u !== c.verdadU || y.e !== c.verdadE)
      .map(({ c, y }) => `${c.id} (${[y.u !== c.verdadU ? `${c.verdadU} → ${y.u}` : "", y.e !== c.verdadE ? `${c.verdadE} → ${y.e}` : ""].filter(Boolean).join("; ")})`);
    (salida[conj] ??= {})[n.replace(/\*/g, "")] = { costo: m.costo, perdidas: m.perdidas, aReg: m.aReg, nU: m.nU, rev: m.rev, sobre: m.sobre, esp: m.esp, ...(conj === "gold" ? { errores: err } : {}) };
  }
  if (conj === "gold") for (const n of Object.keys(meta.modelos))
    md += `\nErrores de ${n} en el gold: ${Object.entries<any>(salida.gold).find(([k]) => k.startsWith(n))![1].errores.join(" · ") || "ninguno"}\n`;
}
writeFileSync("resultados/d23/metricas.md", md);
writeFileSync("resultados/d23/metricas.json", JSON.stringify(salida, null, 1));
console.log(md);
