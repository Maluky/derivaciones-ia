// D20 · Evaluación final en las 40 del gold (y el v2, informado) del estudiante optimizado y la red de atención
// (pre-registro D20 y enmienda D20a en registro.md).
// node evaluacion/evaluar_d20.ts → resultados/d20/metricas.md y metricas.json
// Entrada: resultados/d20/cv.json, pred-<candidato>.jsonl y atencion-red.jsonl (fabrica/f13/d20_optimizar.py).

import { readFileSync, writeFileSync } from "node:fs";
import type { DecisionRegla } from "../runtime/src/politica.ts";
import { COSTO } from "./metricas.ts";
import { G, V2, jsonl, medir, predecir, probs, type Caso } from "./cache.ts";
import U from "../especificacion/umbrales.json" with { type: "json" };

type P = Record<string, number>;
type Pred = { p_urgencia: P; p_urgencia_cruda: P; p_especialidad: P };
const ACCIONES = ["Urgente", "Revisión humana", "Preferente", "Regular"];
const meta = JSON.parse(readFileSync("resultados/d20/cv.json", "utf8"));
const NOMBRE: Record<string, string> = { "d19-xgboost": "Características de D19 · XGBoost", "o2-logistica": "O2 · logística",
  "o2o3-rf": "O2 + O3 · Random Forest calibrado", "o2o3-xgboost": "O2 + O3 · XGBoost calibrado", "red-atencion": "Red de atención (MIL)" };

function bayes(p: P): string {
  let mejor = ACCIONES[0], min = Infinity;
  for (const a of ACCIONES) {
    const c = ["Urgente", "Preferente", "Regular"].reduce((s, v) => s + (p[v] ?? 0) * (COSTO as any)[v][a], 0);
    if (c < min - 1e-12) { min = c; mejor = a; }
  }
  return mejor;
}
const top = (p: P) => Object.entries(p).sort((a, b) => b[1] - a[1])[0];
// Lógica de D12 (o4 = false) y lógica O4: si la regla resolvió Preferente o Regular y el estudiante pide revisión, queda en revisión.
function embudoEst(d: DecisionRegla, pu: P, pe: P, o4: boolean) {
  if (d.motivo === "vacio" || d.urgencia === "Urgente") return { u: d.urgencia as string, e: d.especialidad as string };
  const a = bayes(pu);
  let u: string = d.urgencia;
  if (d.motivo === "sin_criterio") u = a;
  else if (d.motivo === "alarma") u = a === "Urgente" ? "Urgente" : "Revisión humana";
  else if (a === "Urgente") u = "Urgente";
  else if (o4 && a === "Revisión humana") u = "Revisión humana";
  else if (d.urgencia === "Regular" && a === "Preferente") u = "Preferente";
  const [eTop, p] = top(pe);
  const usaEsp = p >= U.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
    (d.confEspecialidad < U.especialidad_regla || (u === "Urgente" && d.urgencia !== "Urgente"));
  return { u, e: usaEsp ? eTop : (d.especialidad as string) };
}

const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}%`;
const n2 = (x: number) => x.toFixed(2).replace(".", ",");
const fila = (n: string, m: ReturnType<typeof medir>) => `| ${n} | ${n2(m.costo)} | ${m.nU - m.perdidas}/${m.nU} | ${m.aReg} | ${pct(m.rev)} | ${pct(m.sobre)} | ${pct(m.esp)} |`;
const CAB = "| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |\n|---|---|---|---|---|---|---|";
const errores = (cs: Caso[], f: (c: Caso) => { u: string; e: string }) => cs.map((c) => ({ c, y: f(c) })).filter(({ c, y }) => y.u !== c.verdadU || y.e !== c.verdadE)
  .map(({ c, y }) => `${c.id} (${[y.u !== c.verdadU ? `${c.verdadU} → ${y.u}` : "", y.e !== c.verdadE ? `${c.verdadE} → ${y.e}` : ""].filter(Boolean).join("; ")})`);

let md = `# D20 · Estudiante optimizado y red de atención sobre fragmentos\n\nPre-registro D20 y enmienda D20a en \`protocolo/registro.md\`. ` +
  `Para correrlo: \`node fabrica/f13/d20_seleccion.ts\`, \`../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d20_optimizar.py\` y \`node evaluacion/evaluar_d20.ts\`. ` +
  `Entrenamiento y selección: el set de D20a (200; 20/35/45, como las derivaciones reales). Embedding: EmbeddingGemma for Biomedicine. ` +
  `${meta.segundos} s en total en la GPU (pico de ${meta.vram_gb} GB).\n\n## 1. Validación cruzada (5 pliegues agrupados) en el set de D20a\n\n` +
  `| Candidato | Vista | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Especialidad |\n|---|---|---|---|---|---|---|\n`;
for (const [k, v] of Object.entries<any>(meta.cv)) for (const vista of ["normal", "relleno"]) {
  const r = v[vista];
  md += `| ${NOMBRE[k]}${vista === "relleno" && k === meta.elegido_urgencia ? " **(elegido, urgencia)**" : ""}${vista === "relleno" && k === meta.elegido_especialidad ? " **(elegido, especialidad)**" : ""} | ${vista === "normal" ? "normal" : "con 20 fragmentos de relleno"} | ${n2(r.costo)} | ${r.urgentes_perdidos} | ${r.urgente_a_regular} | ${pct(r.revision)} | ${pct(r.exactitud_especialidad)} |\n`;
}
md += `\nProporciones de entrenamiento: ${meta.proporciones_entrenamiento.map(pct).join(" · ")} (U · P · R). O1, estimadas con EM en las 80 sin etiqueta: ` +
  Object.entries<number[]>(meta.proporciones_o1).map(([k, v]) => `${NOMBRE[k]} ${v.map(pct).join(" · ")}`).join("; ") + ".\n";

const preds = Object.fromEntries(Object.keys(meta.proporciones_o1).map((k) => [k, new Map<string, Pred & { conjunto: string }>(
  jsonl(`resultados/d20/pred-${k}.jsonl`).map((r: any) => [`${r.conjunto}/${r.id}`, r]))]));
const eu = meta.elegido_urgencia, ee = meta.elegido_especialidad;
const candidatos = [...new Set([eu, meta.mejor_arbol, "red-atencion", "d19-xgboost"])];
const d18 = { gold: probs("resultados/medgemma2/e4b-razona-linea-base.jsonl"), v2: probs("resultados/medgemma2/e4b-razona-v2.jsonl") };
const salida: any = {};
for (const [conj, cs, titulo] of [["gold", G, "Las 40 del gold (evaluación final)"], ["v2", V2, "Set v2 (208, se informa sin decidir)"]] as const) {
  md += `\n## ${conj === "gold" ? 2 : 3}. ${titulo}\n\n${CAB}\n`;
  const filas: Array<[string, (c: Caso) => { u: string; e: string }]> = [
    ["Solo la regla", (c) => predecir(c, U as any, null)],
    ["Embudo de D18 (regla + MedGemma 2 E4B razonando)", (c) => predecir(c, U as any, d18[conj].get(c.id) ?? null)],
  ];
  for (const k of candidatos) {
    const g = (c: Caso) => preds[k].get(`${conj}/${c.id}`)!;
    const esp = (c: Caso) => (k === eu ? preds[ee].get(`${conj}/${c.id}`)! : g(c)).p_especialidad;
    const n = `${NOMBRE[k]}${k === eu ? ` **(elegido; especialidad: ${NOMBRE[ee]})**` : ""}`;
    filas.push([`${n} · estudiante solo`, (c) => ({ u: bayes(g(c).p_urgencia), e: top(esp(c))[0] })]);
    filas.push([`${n} · embudo, lógica D12`, (c) => embudoEst(c.d, g(c).p_urgencia, esp(c), false)]);
    filas.push([`${n} · embudo, lógica O4`, (c) => embudoEst(c.d, g(c).p_urgencia, esp(c), true)]);
    if (k === eu) filas.push([`${n} · embudo, lógica O4, sin O1 (sensibilidad, no pre-registrado)`, (c) => embudoEst(c.d, g(c).p_urgencia_cruda, esp(c), true)]);
  }
  for (const [n, f] of filas) {
    const m = medir(cs, U as any, COSTO, f);
    md += fila(n, m) + "\n";
    (salida[conj] ??= {})[n] = { costo: m.costo, perdidas: m.perdidas, aReg: m.aReg, nU: m.nU, rev: m.rev, sobre: m.sobre, esp: m.esp, ...(conj === "gold" ? { errores: errores(cs, f) } : {}) };
  }
  if (conj === "gold") {
    md += `\nErrores en el gold:\n\n`;
    for (const [n, v] of Object.entries<any>(salida.gold)) if (!n.startsWith("Solo") && !n.startsWith("Embudo de D18")) md += `- ${n.replace(/\*\*/g, "")}: ${v.errores.join(" · ") || "ninguno"}\n`;
  }
}
md += `\n## 4. Atención de la red: el fragmento que más pesó en la urgencia (gold)\n\n`;
const verdad = new Map(G.map((c) => [c.id, c.verdadU]));
for (const r of jsonl("resultados/d20/atencion-red.jsonl").slice(0, 40) as any[])
  md += `- ${r.id} (${verdad.get(r.id)}): «${r.fragmentos[0].texto}» (${n2(r.fragmentos[0].atencion)})\n`;
writeFileSync("resultados/d20/metricas.md", md);
writeFileSync("resultados/d20/metricas.json", JSON.stringify({ cv: meta, ...salida }, null, 1));
console.log(md.split("## 4.")[0]);
