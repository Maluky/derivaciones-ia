// D22 · Regla calibrada y red de D21 ponderadas: evaluación final (pre-registro D22 en registro.md).
// node evaluacion/evaluar_d22.ts → resultados/d22/metricas.md y metricas.json
// Entrada: resultados/d22/cv.json y pred-ponderado.jsonl (fabrica/f13/d22_ponderado.py).

import { readFileSync, writeFileSync } from "node:fs";
import { COSTO } from "./metricas.ts";
import { G, V2, jsonl, medir, predecir, probs, type Caso } from "./cache.ts";
import U from "../especificacion/umbrales.json" with { type: "json" };

type P = Record<string, number>;
const ACCIONES = ["Urgente", "Revisión humana", "Preferente", "Regular"];
const meta = JSON.parse(readFileSync("resultados/d22/cv.json", "utf8"));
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
const pr = new Map(jsonl("resultados/d22/pred-ponderado.jsonl").map((r: any) => [`${r.conjunto}/${r.id}`, r]));
const d21 = new Map(jsonl("resultados/d21/pred-elegida.jsonl").map((r: any) => [`${r.conjunto}/${r.id}`, r]));
// Ponderado: piso de la regla (Urgente queda Urgente); si no, Bayes sobre p ponderada. Especialidad como en D12.
const ponderado = (conj: string) => (c: Caso) => {
  const d = c.d;
  if (d.motivo === "vacio" || d.urgencia === "Urgente") return { u: d.urgencia as string, e: d.especialidad as string };
  const r = pr.get(`${conj}/${c.id}`)!;
  const u = bayes(r.p_urgencia);
  const [eTop, p] = top(r.p_especialidad);
  const usaEsp = p >= U.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
    (d.confEspecialidad < U.especialidad_regla || (u === "Urgente" && d.urgencia !== "Urgente"));
  return { u, e: usaEsp ? eTop : (d.especialidad as string) };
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
  const [eTop, p] = top(r.p_especialidad);
  const usaEsp = p >= U.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
    (d.confEspecialidad < U.especialidad_regla || (u === "Urgente" && d.urgencia !== "Urgente"));
  return { u, e: usaEsp ? eTop : (d.especialidad as string) };
};

let md = `# D22 · Regla y red de atención ponderadas\n\nPre-registro D22 en \`protocolo/registro.md\`. Para correrlo: \`node fabrica/f13/d22_regla.ts\`, ` +
  `\`../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d21_red.py oof\`, \`../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d22_ponderado.py\` y \`node evaluacion/evaluar_d22.ts\`.\n\n` +
  `p = w · p_regla + (1 − w) · p_red; si la regla dice Urgente, queda Urgente.\n\n## 1. La regla como probabilidad (tabla con las 200 del set de D20a, Laplace +1)\n\n| Categoría de la regla | n | p(Urgente) | p(Preferente) | p(Regular) |\n|---|---|---|---|---|\n`;
for (const [c, t] of Object.entries<P>(meta.tabla_regla_200)) md += `| ${c} | ${meta.categorias_200[c]} | ${n2(t.Urgente)} | ${n2(t.Preferente)} | ${n2(t.Regular)} |\n`;
md += `\n## 2. Peso w (validación cruzada con relleno en el set de D20a)\n\n| w | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Sobre-triage | Cumple |\n|---|---|---|---|---|---|---|\n`;
for (const m of meta.grilla) md += `| ${String(m.w).replace(".", ",")}${m.w === meta.elegido_w ? " **(elegido)**" : ""} | ${n2(m.costo)} | ${m.urgentes_perdidos} | ${m.urgente_a_regular} | ${pct(m.revision)} | ${pct(m.sobre_triage)} | ${m.cumple ? "sí" : "no"} |\n`;
const salida: any = { cv: meta };
const CAB = "| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |\n|---|---|---|---|---|---|---|";
const d18 = { gold: probs("resultados/medgemma2/e4b-razona-linea-base.jsonl"), v2: probs("resultados/medgemma2/e4b-razona-v2.jsonl") };
for (const [conj, cs, titulo] of [["gold", G, "Las 40 del gold (evaluación final)"], ["v2", V2, "Set v2 (208, se informa sin decidir)"]] as const) {
  md += `\n## ${conj === "gold" ? 3 : 4}. ${titulo}\n\n${CAB}\n`;
  const filas: Array<[string, (c: Caso) => { u: string; e: string }]> = [
    ["Solo la regla", (c) => predecir(c, U as any, null)],
    ["Embudo de D18 (regla + MedGemma 2 E4B razonando)", (c) => predecir(c, U as any, d18[conj].get(c.id) ?? null)],
    ["Red de D21 en el embudo (lógica D12: solo sube)", embudoD21(conj)],
    [`**Ponderado, w = ${String(meta.elegido_w).replace(".", ",")}** (piso de Urgente de la regla; decide la red)`, ponderado(conj)],
  ];
  for (const [n, f] of filas) {
    const m = medir(cs, U as any, COSTO, f);
    md += `| ${n} | ${n2(m.costo)} | ${m.nU - m.perdidas}/${m.nU} | ${m.aReg} | ${pct(m.rev)} | ${pct(m.sobre)} | ${pct(m.esp)} |\n`;
    const err = cs.map((c) => ({ c, y: f(c) })).filter(({ c, y }) => y.u !== c.verdadU || y.e !== c.verdadE)
      .map(({ c, y }) => `${c.id} (${[y.u !== c.verdadU ? `${c.verdadU} → ${y.u}` : "", y.e !== c.verdadE ? `${c.verdadE} → ${y.e}` : ""].filter(Boolean).join("; ")})`);
    (salida[conj] ??= {})[n] = { costo: m.costo, perdidas: m.perdidas, aReg: m.aReg, nU: m.nU, rev: m.rev, sobre: m.sobre, esp: m.esp, ...(conj === "gold" ? { errores: err } : {}) };
  }
  if (conj === "gold") md += `\nErrores del ponderado en el gold: ${Object.entries<any>(salida.gold).find(([n]) => n.includes("Ponderado"))![1].errores.join(" · ") || "ninguno"}\n`;
}
writeFileSync("resultados/d22/metricas.md", md);
writeFileSync("resultados/d22/metricas.json", JSON.stringify(salida, null, 1));
console.log(md);
