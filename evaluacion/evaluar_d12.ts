// D12 · Chunks → embedding → clasificador, entrenado con el embudo, contra el embudo (pre-registro D12 en registro.md).
// node evaluacion/evaluar_d12.ts → resultados/d12/metricas.md y metricas.json
// Entrada: resultados/d12/pred-<modelo>-<clasificador>.jsonl (python -I fabrica/f13/d12_estudiante.py <alias>).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { decidirRegla, type DecisionRegla } from "../runtime/src/politica.ts";
import { bootstrapDif, COSTO } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, jsonl, medir, predecir, probs, type Caso } from "./cache.ts";
import U from "../especificacion/umbrales.json" with { type: "json" };

const MODELOS = ["potion", "e5-small", "e5-base", "bge-m3", "gemma2"];
const CLFS = ["logistica", "mlp", "hgb", "xgboost", "lightgbm", "svm", "knn", "rf"]; // D12 + D12b
const ACCIONES = ["Urgente", "Revisión humana", "Preferente", "Regular"]; // orden de desempate: lo más seguro primero
type P = Record<string, number>;
type Pred = { p_urgencia: P; p_especialidad: P };

// Decisión de Bayes con la matriz aprobada. La p de «Revisión humana» del maestro (señal de alarma) se suma a Urgente.
export function bayes(p: P): string {
  const pv: P = { Urgente: (p.Urgente ?? 0) + (p["Revisión humana"] ?? 0), Preferente: p.Preferente ?? 0, Regular: p.Regular ?? 0 };
  let mejor = ACCIONES[0], min = Infinity;
  for (const a of ACCIONES) {
    const c = Object.entries(pv).reduce((s, [v, x]) => s + x * (COSTO as any)[v][a], 0);
    if (c < min - 1e-12) { min = c; mejor = a; }
  }
  return mejor;
}
const top = (p: P) => Object.entries(p).sort((a, b) => b[1] - a[1])[0];

// Embudo con el estudiante en lugar de MedGemma: misma lógica de «solo sube» que aplicarModelo().
function embudoEst(d: DecisionRegla, s: Pred) {
  if (d.motivo === "vacio" || d.urgencia === "Urgente") return { u: d.urgencia as string, e: d.especialidad as string };
  const a = bayes(s.p_urgencia);
  let u: string = d.urgencia;
  if (d.motivo === "sin_criterio") u = a;
  else if (d.motivo === "alarma") u = a === "Urgente" ? "Urgente" : "Revisión humana";
  else if (a === "Urgente") u = "Urgente";
  else if (d.urgencia === "Regular" && a === "Preferente") u = "Preferente";
  const [eTop, pe] = top(s.p_especialidad);
  const usaEsp = pe >= U.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
    (d.confEspecialidad < U.especialidad_regla || (u === "Urgente" && d.urgencia !== "Urgente"));
  return { u, e: usaEsp ? eTop : (d.especialidad as string) };
}
const solo = (s: Pred) => ({ u: bayes(s.p_urgencia), e: top(s.p_especialidad)[0] });

const mg = probs("resultados/medgemma/linea-base.jsonl");
const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).map((f) => ({ id: f.derivacion_id, d: decidirRegla(ocultar(f.texto).texto), p: mg.get(f.derivacion_id) ?? null }));
const conj: Array<[string, Caso[]]> = [["Gold (40)", G], ["Set v1 (301)", V1], ["Set v2 (208)", V2]];
const embudo = (c: Caso) => predecir(c, U as any);
const ref = conj.map(([, cs]) => medir(cs, U as any, COSTO, embudo));
const ref120 = der.map((x) => predecir(x as any, U as any).u);

type Fila = { modelo: string; clf: string; sistema: string; m: ReturnType<typeof medir>[]; acuerdo: number[]; rev120: number; dist120: Record<string, number>; ic?: [number, number][] };
const filas: Fila[] = [];
for (const modelo of MODELOS) for (const clf of CLFS) {
  const f = `resultados/d12/pred-${modelo}-${clf}.jsonl`;
  if (!existsSync(f)) continue;
  const S = new Map<string, Pred>(jsonl(f).map((r: any) => [r.id, r]));
  for (const [sistema, fn] of [["Estudiante solo", (c: { id: string; d: DecisionRegla }) => solo(S.get(c.id)!)],
    ["Embudo con estudiante", (c: { id: string; d: DecisionRegla }) => embudoEst(c.d, S.get(c.id)!)]] as const) {
    const m = conj.map(([, cs]) => medir(cs, U as any, COSTO, fn as any));
    const acuerdo = conj.map(([, cs]) => cs.filter((c) => fn(c).u === embudo(c).u).length / cs.length);
    const u120 = der.map((x) => fn(x).u);
    const dist120 = u120.reduce((a, u) => ({ ...a, [u]: (a[u] ?? 0) + 1 }), {} as Record<string, number>);
    filas.push({ modelo, clf, sistema, m, acuerdo, rev120: (dist120["Revisión humana"] ?? 0) / 120, dist120 });
  }
}
// D12a: el gold es evaluación final. Se elige, por sistema, el de menor costo en v1 sin Urgente → Regular en v1.
const r = azar(20261250);
const destacados = ["Estudiante solo", "Embudo con estudiante"].map((sis) => {
  const ok = filas.filter((x) => x.sistema === sis && x.m[1].aReg === 0).sort((a, b) => a.m[1].costo - b.m[1].costo);
  const mejor = ok[0];
  if (mejor) mejor.ic = mejor.m.map((x, i) => bootstrapDif(x.grupos, ref[i].grupos, r));
  return mejor;
}).filter(Boolean) as Fila[];

const f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
const celda = (m: ReturnType<typeof medir>) => `${f2(m.costo)} · ${m.perdidas}/${m.nU}${m.aReg ? ` (**${m.aReg} → R**)` : ""}`;
const tabla = (sis: string) => `| Embedding | Clasificador | v1: costo · perdidas | v2: costo · perdidas | Revisión v1 · v2 | Sobre-triage v1 | Especialidad v1 | Acuerdo con el embudo (v1 · v2) | Revisión en las 120 |
|---|---|---|---|---|---|---|---|---|
| **Embudo con MedGemma (referencia)** | — | ${celda(ref[1])} | ${celda(ref[2])} | ${pc(ref[1].rev)} · ${pc(ref[2].rev)} | ${pc(ref[1].sobre)} | ${pc(ref[1].esp)} | 100% | ${pc(ref120.filter((u) => u === "Revisión humana").length / 120)} |
${filas.filter((x) => x.sistema === sis).map((x) => `| ${x.modelo} | ${x.clf} | ${celda(x.m[1])} | ${celda(x.m[2])} | ${pc(x.m[1].rev)} · ${pc(x.m[2].rev)} | ${pc(x.m[1].sobre)} | ${pc(x.m[1].esp)} | ${x.acuerdo.slice(1).map(pc).join(" · ")} | ${pc(x.rev120)} |`).join("\n")}`;

const md = `# D12 · Chunks → embedding → clasificador, entrenado con el embudo, contra el embudo

Pre-registro D12 en \`protocolo/registro.md\`. Maestro: el embudo actual (regla v1.0.1 + B4 → MedGemma 2 E4B sin ajuste, umbrales v${U.version}). Entrenamiento: ${jsonl("resultados/d12/entrenamiento.jsonl").length} textos que no son del gold ni de los sets, etiquetados por el maestro. Representación: media y máximo de los vectores de los chunks crudos. Decisión de urgencia: Bayes con la matriz aprobada, sin umbrales ajustados. «perdidas» = Urgentes que quedan como Preferente o Regular; **N → R** = Urgente → Regular.

## Estudiante solo (sin regla)

${tabla("Estudiante solo")}

## Embudo con estudiante (regla → estudiante en lugar de MedGemma, solo sube)

${tabla("Embudo con estudiante")}

## Elegidos con el v1 (menor costo sin Urgente → Regular) contra el embudo con MedGemma

| Sistema | Embedding · clasificador | Diferencia de costo, IC 95% bootstrap por grupo (v1 · v2) |
|---|---|---|
${destacados.map((x) => `| ${x.sistema} | ${x.modelo} · ${x.clf} | ${x.ic!.slice(1).map(([a, b]) => `[${f2(a)}; ${f2(b)}]`).join(" · ")} |`).join("\n")}

## Evaluación final en el gold (40), medida una sola vez con los modelos ya elegidos (D12a)

| Sistema | Costo · perdidas | Revisión | Exactitud de especialidad | Acuerdo con el embudo | Diferencia de costo contra el embudo, IC 95% |
|---|---|---|---|---|---|
| Embudo con MedGemma (referencia; la regla se escribió mirando las 40) | ${celda(ref[0])} | ${pc(ref[0].rev)} | ${pc(ref[0].esp)} | 100% | — |
${destacados.map((x) => `| ${x.sistema}: ${x.modelo} · ${x.clf} | ${celda(x.m[0])} | ${pc(x.m[0].rev)} | ${pc(x.m[0].esp)} | ${pc(x.acuerdo[0])} | [${f2(x.ic![0][0])}; ${f2(x.ic![0][1])}] |`).join("\n")}

Un IC que incluye el 0 quiere decir que no se distingue del embudo; uno sobre 0, que es peor.
`;
writeFileSync("resultados/d12/metricas.md", md);
writeFileSync("resultados/d12/metricas.json", JSON.stringify({ ref, filas, destacados }, (k, v) => (k === "grupos" ? undefined : v), 1));
console.log(md);
