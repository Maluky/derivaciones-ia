// D14 · Qwen4-35B-A3B sin ajuste en lugar de MedGemma 2 (pre-registro D14 en protocolo/registro.md).
// node evaluacion/evaluar_d14.ts [prefijo] [carpeta] [modelo] [título] → <carpeta>/[prefijo]metricas.md y .json (por defecto resultados/qwen4 y Qwen4; D15 usa resultados/inkling e Inkling)
// Entrada: resultados/qwen4/{linea-base,comportamiento,v2}.jsonl (python -I fabrica/maestro/decidir_qwen4.py).

import { readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { decidirRegla } from "../runtime/src/politica.ts";
import type { Umbrales } from "../runtime/src/sistema.ts";
import { bootstrapDif, COSTO } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, jsonl, medir, predecir, preparar, probs, set, type Caso } from "./cache.ts";
import vig from "../especificacion/umbrales.json" with { type: "json" };

const base = vig as unknown as Umbrales;
const Q = process.argv[3] ?? "resultados/qwen4";
const N = process.argv[4] ?? "Qwen4";
const TITULO = process.argv[5];
const PRE = process.argv[2] ?? "";
const qLB = probs(`${Q}/${PRE}linea-base.jsonl`);
const gold = new Map(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => [g.derivacion_id, g]));
const GQ = preparar(G.map(({ d, p, ...f }) => f), qLB);
const V1Q = set("datos/comportamiento-v1.jsonl", `${Q}/${PRE}comportamiento.jsonl`);
const V2Q = set("datos/comportamiento-v2.jsonl", `${Q}/${PRE}v2.jsonl`);
for (const cs of [GQ, V1Q, V2Q]) if (cs.some((c) => !c.p)) throw new Error(`faltan p de ${N}`);

// Umbrales: procedimiento de F12 (evaluacion/umbrales.ts, copiado) y procedimiento de D12c (solo v1).
const U_ = [0.001, 0.002, 0.005, 0.01, 0.02, 0.03, 0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2, 0.25, 0.3, 0.4, 0.5];
const P_ = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const R_ = [0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99];
const ER = [0.4, 0.5, 0.6, 0.7, 0.8, 0.95];
const EM = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
function elegirEn(cs: Caso[], u0: Umbrales): Umbrales | null {
  const filas: Array<{ u: Umbrales; costo: number }> = [];
  for (const urgente of U_) for (const preferente of P_) for (const regular of R_) {
    const u = { ...u0, urgente, preferente, regular }, m = medir(cs, u);
    if (m.aReg === 0 && m.perdidas === 0 && m.rev <= 0.25) filas.push({ u, costo: m.costo });
  }
  if (!filas.length) return null;
  const min = Math.min(...filas.map((f) => f.costo));
  let emp = filas.filter((f) => Math.abs(f.costo - min) < 1e-12);
  emp = emp.filter((f) => f.u.urgente === Math.min(...emp.map((f) => f.u.urgente)));
  const pm = mediana(emp.map((f) => f.u.preferente)); emp = emp.filter((f) => f.u.preferente === pm);
  const rm = mediana(emp.map((f) => f.u.regular)); emp = emp.filter((f) => f.u.regular === rm);
  return emp[0].u;
}
function f12(): Umbrales | null {
  const paso1 = elegirEn(GQ, base);
  if (!paso1) return null;
  const sin = U_.filter((x) => medir(V1Q, { ...paso1, urgente: x }).perdidas === 0);
  if (!sin.length) return null;
  let e: Umbrales = { ...paso1, urgente: Math.min(paso1.urgente, Math.max(...sin)) };
  let mejor = -1, emp: Umbrales[] = [];
  for (const er of ER) for (const em of EM) {
    const u = { ...e, especialidad_regla: er, especialidad_modelo: em }, x = medir(GQ, u).esp;
    if (x > mejor + 1e-12) { mejor = x; emp = [u]; } else if (Math.abs(x - mejor) < 1e-12) emp.push(u);
  }
  return emp.find((u) => u.especialidad_regla === base.especialidad_regla && u.especialidad_modelo === base.especialidad_modelo)
    ?? { ...e, especialidad_regla: mediana(emp.map((u) => u.especialidad_regla)), especialidad_modelo: mediana(emp.map((u) => u.especialidad_modelo)) };
}

const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).map((f) => ({ id: f.derivacion_id, d: decidirRegla(ocultar(f.texto).texto) }));
const mgLB = probs("resultados/medgemma/linea-base.jsonl");
const rev120 = (pp: Map<string, any>, u: Umbrales) => der.filter((x) => predecir({ ...x, p: pp.get(x.id) ?? null } as any, u).u === "Revisión humana").length / der.length;
const dist120 = (pp: Map<string, any>, u: Umbrales) => der.reduce((a, x) => { const k = predecir({ ...x, p: pp.get(x.id) ?? null } as any, u).u; return { ...a, [k]: (a[k] ?? 0) + 1 }; }, {} as Record<string, number>);
const top = (p: Record<string, number>) => Object.entries(p).sort((a, b) => b[1] - a[1])[0][0];
const solo = (c: Caso) => ({ u: top(c.p!.urgencia as any), e: top(c.p!.especialidad as any) });

const refM = [G, V1, V2].map((cs) => medir(cs, base));
const r = azar(20261400);
type Fila = { nombre: string; u: Umbrales | null; m: ReturnType<typeof medir>[]; ic: [number, number][]; rev120: number; dist120: Record<string, number>; cumple: boolean };
const filas: Fila[] = [];
const agregar = (nombre: string, u: Umbrales | null, pred?: (c: Caso) => { u: string; e: string }) => {
  if (!u) { filas.push({ nombre, u, m: [], ic: [], rev120: NaN, dist120: {}, cumple: false }); return; }
  const m = [GQ, V1Q, V2Q].map((cs) => medir(cs, u, COSTO, pred));
  const ic = m.map((x, i) => bootstrapDif(x.grupos, refM[i].grupos, r));
  const r120 = pred ? der.filter((x) => top(qLB.get(x.id)!.urgencia as any) === "Revisión humana").length / 120 : rev120(qLB, u);
  const cumple = !pred && m.every((x) => x.aReg === 0) && m[2].perdidas <= refM[2].perdidas && ic.every(([a]) => a <= 0) && r120 <= 0.25;
  filas.push({ nombre, u, m, ic, rev120: r120, dist120: pred ? {} : dist120(qLB, u), cumple });
};
agregar(`${N} solo (opción de mayor p)`, base, solo);
agregar(`Embudo con ${N} · umbrales v0.2.0 de MedGemma`, base);
agregar(`Embudo con ${N} · umbrales por el procedimiento de F12 (gold + conformal v1)`, f12());
agregar(`Embudo con ${N} · umbrales elegidos solo con el v1`, elegirEn(V1Q, base));
const mgSolo = [G, V1, V2].map((cs) => medir(cs, base, COSTO, solo));

const f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
const celda = (m: ReturnType<typeof medir>) => `${f2(m.costo)} · ${m.perdidas}/${m.nU}${m.aReg ? ` (**${m.aReg} → R**)` : ""} · rev ${pc(m.rev)} · sobre ${pc(m.sobre)} · esp ${pc(m.esp)}`;
const fmtU = (u: Umbrales | null) => (u ? `U ${u.urgente} · P ${u.preferente} · R ${u.regular} · esp ${u.especialidad_regla}/${u.especialidad_modelo}` : "ninguno factible");
const metaQ = ["linea-base", "comportamiento", "v2"].map((n) => JSON.parse(readFileSync(`${Q}/${PRE}${n}.meta.json`, "utf8")));

const md = `# ${TITULO ?? (PRE ? (PRE === "xhigh-" ? "D14c" : "D14b") + " · Qwen4-35B-A3B con razonamiento (esfuerzo " + metaQ[0].esfuerzo + ")" : "D14 · Qwen4-35B-A3B sin razonamiento") + ", sin ajuste"}, en lugar de MedGemma 2

Pre-registro ${TITULO ? TITULO.split(" ")[0] : "D14"} en \`protocolo/registro.md\`. Mismo prompt (sha256 \`${metaQ[0].prompt_sha256.slice(0, 8)}…\`), mismas entradas ocultas, mismo modo decisión. ${metaQ.map((m) => m.n).reduce((a, b) => a + b, 0)} casos en ${Math.round(metaQ.reduce((a, m) => a + m.segundos, 0) / 60)} min (${f2(metaQ.reduce((a, m) => a + m.segundos, 0) / metaQ.reduce((a, m) => a + m.n, 0))} s por caso); tokens fuera de los ${metaQ[0].n_probs} más probables: ${metaQ.reduce((a, m) => a + m.fuera_top, 0)} de ${metaQ.reduce((a, m) => a + m.tokens_forzados, 0)}.
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad.

| Sistema | Umbrales | Gold (40) | v1 (301) | v2 (208) | Revisión en las 120 | IC 95% de la diferencia contra el embudo con MedGemma (gold · v1 · v2) | Cumple el criterio |
|---|---|---|---|---|---|---|---|
| MedGemma 2 solo (referencia) | — | ${mgSolo.map(celda).join(" | ")} | — | — | — |
| **Embudo con MedGemma 2 (referencia)** | ${fmtU(base)} | ${refM.map(celda).join(" | ")} | ${pc(rev120(mgLB, base))} | — | — |
${filas.map((f) => f.u ? `| ${f.nombre} | ${f.nombre.startsWith(N + " solo") ? "—" : fmtU(f.u)} | ${f.m.map(celda).join(" | ")} | ${pc(f.rev120)} | ${f.ic.map(([a, b]) => `[${f2(a)}; ${f2(b)}]`).join(" · ")} | ${f.nombre.startsWith(N + " solo") ? "—" : f.cumple ? "**sí**" : "no"} |` : `| ${f.nombre} | ninguno factible | — | — | — | — | — | no |`).join("\n")}

Distribución de urgencias en las 120: MedGemma ${JSON.stringify(dist120(mgLB, base))}${filas.filter((f) => f.u && !f.nombre.startsWith(N + " solo")).map((f) => ` · ${f.nombre.split("·")[1].trim()}: ${JSON.stringify(f.dist120)}`).join("")}
`;
writeFileSync(`${Q}/${PRE}metricas.md`, md);
writeFileSync(`${Q}/${PRE}metricas.json`, JSON.stringify({ refM, filas, metaQ }, (k, v) => (k === "grupos" ? undefined : v), 1));
console.log(md);
