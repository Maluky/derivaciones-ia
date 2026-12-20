// D8 · Análisis secundario, no pre-registrado (protocolo/registro.md): el procedimiento de F12 (evaluacion/umbrales.ts)
// aplicado a las probabilidades del LoRA de F4, por semilla. node evaluacion/umbrales_lora.ts → resultados/f4/umbrales_lora.md
// Gold: fuera de pliegue. Conformal: 150 Urgentes del v1 con el modelo final. v2 solo valida. No cambia el veredicto de F4.

import { writeFileSync } from "node:fs";
import type { Propuesta, Umbrales } from "../runtime/src/sistema.ts";
import { COSTO, bootstrapDif } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, jsonl, medir, predecir, type Caso } from "./cache.ts";
import vig from "../especificacion/umbrales.json" with { type: "json" };

const U = [0.001, 0.002, 0.005, 0.01, 0.02, 0.03, 0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2, 0.25, 0.3, 0.4, 0.5];
const P = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const R = [0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99];
const ER = [0.4, 0.5, 0.6, 0.7, 0.8, 0.95];
const EM = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
const aProp = (r: any): Propuesta => ({ urgencia: r.p_urgencia, especialidad: r.p_especialidad });
const base = vig as unknown as Umbrales;

const filas: string[] = [];
const datos: any[] = [];
const conj: Array<[string, Caso[]]> = [["Gold (fuera de pliegue)", G], ["Set v1", V1], ["Set v2 (validación)", V2]];
for (const s of [1, 2, 3]) {
  const oof = [0, 1, 2, 3, 4].flatMap((k) => jsonl(`resultados/f4/oof-s${s}-p${k}.jsonl`)).filter((r: any) => r.fuera_de_pliegue);
  const L = [oof, ...["v1", "v2"].map((c) => jsonl(`resultados/f4/final-s${s}-${c}.jsonl`))]
    .map((rs) => new Map(rs.map((r: any) => [r.derivacion_id, aProp(r)])));
  const m = (i: number, u: Umbrales) => medir(conj[i][1], u, COSTO, (c) => predecir(c, u, L[i].get(c.id)!));

  // 1. Gold: misma factibilidad y desempates que F12
  const fact: Array<{ u: Umbrales; costo: number }> = [];
  for (const urgente of U) for (const preferente of P) for (const regular of R) {
    const u = { ...base, urgente, preferente, regular }, x = m(0, u);
    if (x.aReg === 0 && x.perdidas === 0 && x.rev <= 0.25) fact.push({ u, costo: x.costo });
  }
  const min = Math.min(...fact.map((f) => f.costo));
  let emp = fact.filter((f) => Math.abs(f.costo - min) < 1e-12);
  emp = emp.filter((f) => f.u.urgente === Math.min(...emp.map((f) => f.u.urgente)));
  const pm = mediana(emp.map((f) => f.u.preferente)); emp = emp.filter((f) => f.u.preferente === pm);
  const rm = mediana(emp.map((f) => f.u.regular)); emp = emp.filter((f) => f.u.regular === rm);
  // 2. Conformal en v1
  const conformal = Math.max(...U.filter((x) => m(1, { ...emp[0].u, urgente: x }).perdidas === 0));
  // 3. Final + especialidad en el gold
  let el: Umbrales = { ...emp[0].u, urgente: Math.min(emp[0].u.urgente, conformal) };
  let mejor = -1, empE: Umbrales[] = [];
  for (const er of ER) for (const em of EM) {
    const u = { ...el, especialidad_regla: er, especialidad_modelo: em }, e = m(0, u).esp;
    if (e > mejor + 1e-12) { mejor = e; empE = [u]; } else if (Math.abs(e - mejor) < 1e-12) empE.push(u);
  }
  el = empE.find((u) => u.especialidad_regla === base.especialidad_regla && u.especialidad_modelo === base.especialidad_modelo)
    ?? { ...el, especialidad_regla: mediana(empE.map((u) => u.especialidad_regla)), especialidad_modelo: mediana(empE.map((u) => u.especialidad_modelo)) };

  const r = azar(20261230 + s);
  const f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
  const sin = conj.map(([, cs]) => medir(cs, base, COSTO, (c) => predecir(c, base)));
  const con = conj.map((_, i) => m(i, el));
  conj.forEach(([n], i) => {
    const ic = bootstrapDif(con[i].grupos, sin[i].grupos, r);
    const { grupos: _a, ...vi } = sin[i], { grupos: _b, ...lo } = con[i];
    datos.push({ semilla: s, urgente: el.urgente, preferente: el.preferente, regular: el.regular, gold: emp[0].u.urgente, conformal, conjunto: n, vigente: vi, lora: lo, ic });
    filas.push(`| ${s} | U ${el.urgente} · P ${el.preferente} · R ${el.regular} · esp ${el.especialidad_regla}/${el.especialidad_modelo} (gold ${emp[0].u.urgente}, conformal ${conformal}) | ${n} | ${con[i].aReg} | ${con[i].perdidas}/${con[i].nU} | ${f2(sin[i].costo)} → ${f2(con[i].costo)} | [${f2(ic[0])}; ${f2(ic[1])}] | ${pc(con[i].rev)} | ${pc(sin[i].sobre)} → ${pc(con[i].sobre)} | ${con[i].viola} |`);
  });
}

const md = `# D8 · Umbrales re-elegidos para el LoRA (análisis secundario, no pre-registrado)

Procedimiento de F12 aplicado a las probabilidades del LoRA de F4, por semilla. Se compara contra el embudo vigente (MedGemma sin ajuste, umbrales v${vig.version}). El set v2 no se usó para elegir. **No cambia el veredicto pre-registrado de F4.**

| Semilla | Umbrales elegidos | Conjunto | Urgente → Regular | Urgentes perdidas | Costo (vigente → LoRA) | IC 95% de la diferencia | Revisión | Sobre-triage (vigente → LoRA) | Cae en lo prohibido |
|---|---|---|---|---|---|---|---|---|---|
${filas.join("\n")}
`;
writeFileSync("resultados/f4/umbrales_lora.md", md);
writeFileSync("resultados/f4/umbrales_lora.json", JSON.stringify(datos, null, 1));
console.log(md);
