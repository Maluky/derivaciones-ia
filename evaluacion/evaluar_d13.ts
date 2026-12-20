// D13 · Estudiantes entrenados con mezclas (sin calibrar y calibrados) contra el embudo con MedGemma.
// node evaluacion/evaluar_d13.ts → resultados/d13/metricas.md y metricas.json
// Tres sistemas: estudiante solo (Bayes), embudo con estudiante (Bayes, como D12) y embudo con la lógica del runtime y
// umbrales re-elegidos en el v1 (como D12c). Se elige con el v1; el v2 valida; el gold se mira al final, solo los elegidos.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { decidirRegla, type DecisionRegla } from "../runtime/src/politica.ts";
import type { Propuesta, Umbrales } from "../runtime/src/sistema.ts";
import { bootstrapDif, COSTO } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, jsonl, medir, predecir, probs, type Caso } from "./cache.ts";
import vig from "../especificacion/umbrales.json" with { type: "json" };

const MODELOS = ["potion", "e5-small", "e5-base", "bge-m3", "gemma2"];
const VARIANTES = ["logistica", "mlp", "lightgbm"].flatMap((c) => [c, `${c}-cal`]);
const base = vig as unknown as Umbrales;
type P = Record<string, number>;
type Pred = { p_urgencia: P; p_especialidad: P };
type Fn = (c: { id: string; d: DecisionRegla; p?: any }) => { u: string; e: string };

const ACCIONES = ["Urgente", "Revisión humana", "Preferente", "Regular"];
function bayes(p: P): string { // igual que en evaluar_d12.ts
  const pv: P = { Urgente: (p.Urgente ?? 0) + (p["Revisión humana"] ?? 0), Preferente: p.Preferente ?? 0, Regular: p.Regular ?? 0 };
  let mejor = ACCIONES[0], min = Infinity;
  for (const a of ACCIONES) {
    const c = Object.entries(pv).reduce((s, [v, x]) => s + x * (COSTO as any)[v][a], 0);
    if (c < min - 1e-12) { min = c; mejor = a; }
  }
  return mejor;
}
const top = (p: P) => Object.entries(p).sort((a, b) => b[1] - a[1])[0];
function embudoBayes(d: DecisionRegla, s: Pred) { // igual que embudoEst() de evaluar_d12.ts
  if (d.motivo === "vacio" || d.urgencia === "Urgente") return { u: d.urgencia as string, e: d.especialidad as string };
  const a = bayes(s.p_urgencia);
  let u: string = d.urgencia;
  if (d.motivo === "sin_criterio") u = a;
  else if (d.motivo === "alarma") u = a === "Urgente" ? "Urgente" : "Revisión humana";
  else if (a === "Urgente") u = "Urgente";
  else if (d.urgencia === "Regular" && a === "Preferente") u = "Preferente";
  const [eTop, pe] = top(s.p_especialidad);
  const usaEsp = pe >= base.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
    (d.confEspecialidad < base.especialidad_regla || (u === "Urgente" && d.urgencia !== "Urgente"));
  return { u, e: usaEsp ? eTop : (d.especialidad as string) };
}
const aPropuesta = (s: Pred): Propuesta => ({ urgencia: { Urgente: (s.p_urgencia.Urgente ?? 0) + (s.p_urgencia["Revisión humana"] ?? 0),
  Preferente: s.p_urgencia.Preferente ?? 0, Regular: s.p_urgencia.Regular ?? 0 }, especialidad: s.p_especialidad } as Propuesta);

// Umbrales re-elegidos con el v1, procedimiento de D12c.
const U_ = [0.001, 0.002, 0.005, 0.01, 0.02, 0.03, 0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2, 0.25, 0.3, 0.4, 0.5];
const P_ = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const R_ = [0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99];
const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
function reelegir(S: Map<string, Propuesta>): Umbrales | null {
  const fact: Array<{ u: Umbrales; costo: number }> = [];
  for (const urgente of U_) for (const preferente of P_) for (const regular of R_) {
    const u = { ...base, urgente, preferente, regular }, m = medir(V1, u, COSTO, (c: any) => predecir(c, u, S.get(c.id)!));
    if (m.aReg === 0 && m.perdidas === 0 && m.rev <= 0.25) fact.push({ u, costo: m.costo });
  }
  if (!fact.length) return null;
  const min = Math.min(...fact.map((f) => f.costo));
  let emp = fact.filter((f) => Math.abs(f.costo - min) < 1e-12);
  emp = emp.filter((f) => f.u.urgente === Math.min(...emp.map((f) => f.u.urgente)));
  const pm = mediana(emp.map((f) => f.u.preferente)); emp = emp.filter((f) => f.u.preferente === pm);
  const rm = mediana(emp.map((f) => f.u.regular)); emp = emp.filter((f) => f.u.regular === rm);
  return emp[0].u;
}

const mg = probs("resultados/medgemma/linea-base.jsonl");
const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).map((f) => ({ id: f.derivacion_id, d: decidirRegla(ocultar(f.texto).texto), p: mg.get(f.derivacion_id) ?? null }));
const conj: Caso[][] = [G, V1, V2];
const embudo: Fn = (c) => predecir(c as any, base);
const ref = conj.map((cs) => medir(cs, base, COSTO, embudo as any));
const rev120 = (f: Fn) => der.filter((x) => f(x).u === "Revisión humana").length / der.length;

type Fila = { modelo: string; variante: string; sistema: string; umbrales?: string; m: ReturnType<typeof medir>[]; rev120: number; exito: boolean; ic?: [number, number][] };
const filas: Fila[] = [];
const SISTEMAS = ["Estudiante solo", "Embudo con estudiante (Bayes)", "Embudo del runtime (umbrales re-elegidos en v1)"];
for (const modelo of MODELOS) for (const variante of VARIANTES) {
  const f = `resultados/d13/pred-${modelo}-${variante}.jsonl`;
  if (!existsSync(f)) continue;
  const S = new Map<string, Pred>(jsonl(f).map((r: any) => [r.id, r]));
  const SP = new Map([...S].map(([k, v]) => [k, aPropuesta(v)]));
  const u = reelegir(SP);
  const fns: Array<[string, Fn | null, string?]> = [
    [SISTEMAS[0], (c) => ({ u: bayes(S.get(c.id)!.p_urgencia), e: top(S.get(c.id)!.p_especialidad)[0] })],
    [SISTEMAS[1], (c) => embudoBayes(c.d, S.get(c.id)!)],
    [SISTEMAS[2], u ? (c) => predecir(c as any, u, SP.get(c.id)!) : null, u ? `U ${u.urgente} · P ${u.preferente} · R ${u.regular}` : "ninguno factible"],
  ];
  for (const [sistema, fn, umbrales] of fns) {
    if (!fn) continue;
    const m = conj.map((cs) => medir(cs, base, COSTO, fn as any));
    const r120 = rev120(fn);
    const exito = m[2].aReg === 0 && m[2].perdidas <= 4 && m[1].rev <= 0.25 && m[2].rev <= 0.25 && r120 <= 0.25;
    filas.push({ modelo, variante, sistema, umbrales, m, rev120: r120, exito });
  }
}
const r = azar(20261310);
const elegidos = SISTEMAS.map((sis) => {
  const ok = filas.filter((x) => x.sistema === sis && x.m[1].aReg === 0).sort((a, b) => a.m[1].costo - b.m[1].costo || a.m[1].rev - b.m[1].rev);
  const e = ok[0];
  if (e) e.ic = e.m.map((x, i) => bootstrapDif(x.grupos, ref[i].grupos, r));
  return e;
}).filter(Boolean) as Fila[];

const f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
const celda = (m: ReturnType<typeof medir>) => `${f2(m.costo)} · ${m.perdidas}/${m.nU}${m.aReg ? ` (**${m.aReg} → R**)` : ""} · rev ${pc(m.rev)}`;
const tabla = (sis: string) => `| Embedding | Clasificador | Umbrales | v1: costo · perdidas · revisión | v2: costo · perdidas · revisión | Sobre-triage v1 · v2 | Especialidad v1 | Revisión en las 120 | Cumple el criterio en v2 |
|---|---|---|---|---|---|---|---|---|
| **Embudo con MedGemma** | — | v${vig.version} | ${celda(ref[1])} | ${celda(ref[2])} | ${pc(ref[1].sobre)} · ${pc(ref[2].sobre)} | ${pc(ref[1].esp)} | ${pc(rev120(embudo))} | — |
${filas.filter((x) => x.sistema === sis).map((x) => `| ${x.modelo} | ${x.variante} | ${x.umbrales ?? "Bayes"} | ${celda(x.m[1])} | ${celda(x.m[2])} | ${pc(x.m[1].sobre)} · ${pc(x.m[2].sobre)} | ${pc(x.m[1].esp)} | ${pc(x.rev120)} | ${x.exito ? "**sí**" : "no"} |`).join("\n")}`;

const nE = jsonl("resultados/d13/entrenamiento.jsonl").length;
const md = `# D13 · Mezclas en el entrenamiento y clasificadores calibrados, contra el embudo con MedGemma

Pre-registro D13 en \`protocolo/registro.md\`. Entrenamiento: ${nE} textos (los de D12 + 2.000 mezclas), etiquetados por el embudo con MedGemma. «-cal» = calibrado (sigmoide, 5 pliegues agrupados). Criterio de éxito (fijado antes): en el v2, 0 Urgente → Regular y ≤ 4 Urgentes perdidos; revisión ≤ 25% en v1, v2 y las 120. La columna «Cumple» es informativa: la selección se hace solo con el v1.

${SISTEMAS.map((s) => `## ${s}\n\n${tabla(s)}`).join("\n\n")}

## Elegidos con el v1 (menor costo sin Urgente → Regular en v1)

| Sistema | Embedding · clasificador | Umbrales | v2: costo · perdidas · revisión | Cumple el criterio | IC 95% de la diferencia de costo contra el embudo (v1 · v2) |
|---|---|---|---|---|---|
${elegidos.map((x) => `| ${x.sistema} | ${x.modelo} · ${x.variante} | ${x.umbrales ?? "Bayes"} | ${celda(x.m[2])} | ${x.exito ? "**sí**" : "no"} | ${x.ic!.slice(1).map(([a, b]) => `[${f2(a)}; ${f2(b)}]`).join(" · ")} |`).join("\n")}

## Evaluación final en el gold (40), solo los elegidos (cuarta vez que se mira el gold)

| Sistema | Costo · perdidas · revisión | Especialidad | IC 95% contra el embudo |
|---|---|---|---|
| Embudo con MedGemma | ${celda(ref[0])} | ${pc(ref[0].esp)} | — |
${elegidos.map((x) => `| ${x.sistema}: ${x.modelo} · ${x.variante} | ${celda(x.m[0])} | ${pc(x.m[0].esp)} | [${f2(x.ic![0][0])}; ${f2(x.ic![0][1])}] |`).join("\n")}
`;
writeFileSync("resultados/d13/metricas.md", md);
writeFileSync("resultados/d13/metricas.json", JSON.stringify({ ref, filas, elegidos }, (k, v) => (k === "grupos" ? undefined : v), 1));
console.log(md.split("## Elegidos")[1]);
console.log("cumplen el criterio en v2 (informativo):", filas.filter((x) => x.exito).map((x) => `${x.sistema} · ${x.modelo} · ${x.variante}`));
