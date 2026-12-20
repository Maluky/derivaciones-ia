// F12 · Umbrales del embudo (fabrica.md §1 «Umbrales del embudo»; desviación D6 en protocolo/registro.md).
// node evaluacion/umbrales.ts → resultados/umbrales.md y resultados/umbrales.json
//
// Regla de selección, fijada en este archivo ANTES de correrlo:
//   1. Gold (40): predicciones de MedGemma sin ajuste, fuera de partición por construcción (el prompt se fijó sin mirar
//      etiquetas). Factibles: Urgente→Regular = 0, sub-triage = 0, revisión ≤ 25%. Se toma el menor costo.
//      Empates: el umbral de Urgente más bajo (lo más prudente); para Preferente y Regular, la mediana de los empatados.
//   2. Garantía conformal (fabrica.md §1): sobre los 150 Urgentes del set v1, el mayor umbral de Urgente con 0 urgentes
//      perdidos. Con n = 150 y riesgo empírico 0, la cota es 1/(n+1) ≈ 0,0066, solo si los textos fueran intercambiables.
//   3. Urgente final = el menor de 1 y 2. Los de especialidad se eligen igual en el gold, por exactitud de especialidad.
//   4. El set v2 (congelado antes de A2) no se usa para elegir: es la validación. Se informa sin reajustar.
//   5. Sensibilidad: se repite el paso 1 con otras matrices de costo.

import { writeFileSync } from "node:fs";
import { ocultar } from "../runtime/src/privacidad.ts";
import { clasificar, type Umbrales } from "../runtime/src/sistema.ts";
import { COSTO, bootstrapDif } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, medir, predecir, type Caso, type Matriz } from "./cache.ts";
import base0 from "../especificacion/umbrales.json" with { type: "json" };
// Línea de comparación fija: los provisionales v0.1.0 (el archivo ya tiene los elegidos).
const base = { ...base0, version: "0.1.0", urgente: 0.2, preferente: 0.6, regular: 0.9, especialidad_regla: 0.6, especialidad_modelo: 0.6 };

// Comprobación: el atajo da lo mismo que clasificar() con los umbrales vigentes.
const porTexto = new Map([...G, ...V1, ...V2].map((c) => [ocultar(c.texto).texto, c.p]));
const decisor = { nombre: "cache", decidir: async (t: string) => { const p = porTexto.get(t); if (!p) throw new Error("sin p"); return p; } };
let distintos = 0;
for (const c of [...G, ...V1, ...V2]) { const r = await clasificar(c.id, c.texto, { decisor, umbrales: base }); const y = predecir(c, base); if (r.urgencia !== y.u || r.especialidad !== y.e) distintos++; }
if (distintos) throw new Error(`el atajo difiere de clasificar() en ${distintos} casos`);

const U = [0.001, 0.002, 0.005, 0.01, 0.02, 0.03, 0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2, 0.25, 0.3, 0.4, 0.5];
const P = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const R = [0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99];
const ER = [0.4, 0.5, 0.6, 0.7, 0.8, 0.95];
const EM = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];

function elegirEnGold(M: Matriz) {
  const filas: Array<{ u: Umbrales; m: ReturnType<typeof medir> }> = [];
  for (const urgente of U) for (const preferente of P) for (const regular of R) {
    const u = { ...base, urgente, preferente, regular } as Umbrales;
    const m = medir(G, u, M);
    if (m.aReg === 0 && m.perdidas === 0 && m.rev <= 0.25) filas.push({ u, m });
  }
  const min = Math.min(...filas.map((f) => f.m.costo));
  let emp = filas.filter((f) => Math.abs(f.m.costo - min) < 1e-12);
  const uMin = Math.min(...emp.map((f) => f.u.urgente));
  emp = emp.filter((f) => f.u.urgente === uMin);
  const pMed = mediana(emp.map((f) => f.u.preferente)); emp = emp.filter((f) => f.u.preferente === pMed);
  const rMed = mediana(emp.map((f) => f.u.regular)); emp = emp.filter((f) => f.u.regular === rMed);
  const meseta = filas.filter((f) => Math.abs(f.m.costo - min) < 1e-12);
  return { elegido: emp[0].u, costo: min, factibles: filas.length,
    mesetaU: [Math.min(...meseta.map((f) => f.u.urgente)), Math.max(...meseta.map((f) => f.u.urgente))] };
}

// 1. Gold
const paso1 = elegirEnGold(COSTO);
// 2. Conformal en los urgentes de v1
const conformal = Math.max(...U.filter((x) => medir(V1, { ...paso1.elegido, urgente: x }).perdidas === 0));
const n1 = V1.filter((c) => c.verdadU === "Urgente").length;
// 3. Final, con especialidad elegida en el gold
let elegido: Umbrales = { ...paso1.elegido, urgente: Math.min(paso1.elegido.urgente, conformal) };
let mejorE = -1, empE: Umbrales[] = [];
for (const er of ER) for (const em of EM) {
  const u = { ...elegido, especialidad_regla: er, especialidad_modelo: em };
  const e = medir(G, u).esp;
  if (e > mejorE + 1e-12) { mejorE = e; empE = [u]; } else if (Math.abs(e - mejorE) < 1e-12) empE.push(u);
}
// Empate de especialidad: se mantienen los vigentes si están entre los mejores; si no, la mediana.
elegido = empE.find((u) => u.especialidad_regla === base.especialidad_regla && u.especialidad_modelo === base.especialidad_modelo)
  ?? { ...elegido, especialidad_regla: mediana(empE.map((u) => u.especialidad_regla)), especialidad_modelo: mediana(empE.map((u) => u.especialidad_modelo)) };

// 5. Sensibilidad de la matriz
const variantes: Array<[string, Matriz]> = [
  ["Aprobada", COSTO],
  ["U→P 10 · U→R 50", { ...COSTO, Urgente: { ...COSTO.Urgente, Preferente: 10, Regular: 50 } }],
  ["U→P 40 · U→R 200", { ...COSTO, Urgente: { ...COSTO.Urgente, Preferente: 40, Regular: 200 } }],
  ["Revisión 0,5", Object.fromEntries(Object.entries(COSTO).map(([k, v]) => [k, { ...v, "Revisión humana": 0.5 }])) as Matriz],
  ["Revisión 2", Object.fromEntries(Object.entries(COSTO).map(([k, v]) => [k, { ...v, "Revisión humana": 2 }])) as Matriz],
  ["Sobre-triage ×3 (P→U 6 · R→U 9)", { ...COSTO, Preferente: { ...COSTO.Preferente, Urgente: 6 }, Regular: { ...COSTO.Regular, Urgente: 9 } }],
];
const sens = variantes.map(([n, M]) => { const s = elegirEnGold(M); return { n, u: s.elegido, costo: s.costo }; });

// Medición final
const conj: Array<[string, Caso[]]> = [["Gold (40)", G], ["Set v1 (301)", V1], ["Set v2 (208, validación)", V2]];
const antes = conj.map(([, cs]) => medir(cs, base));
const despues = conj.map(([, cs]) => medir(cs, elegido));
const r = azar(20261218);
const ic = conj.map((_, i) => bootstrapDif(despues[i].grupos, antes[i].grupos, r));
const f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
const fila = (m: ReturnType<typeof medir>) => `${m.aReg} | ${m.perdidas}/${m.nU} | ${f2(m.costo)} | ${pc(m.rev)} | ${pc(m.sobre)} | ${pc(m.esp)} | ${m.viola}`;
const fmtU = (u: Umbrales) => `U ${u.urgente} · P ${u.preferente} · R ${u.regular} · esp ${u.especialidad_regla}/${u.especialidad_modelo}`;

const md = `# F12 · Umbrales del embudo

Regla de selección fijada antes de correr (encabezado de \`evaluacion/umbrales.ts\`). MedGemma 2 E4B sin ajuste, modo decisión; embudo con la segunda opinión de A2. Comprobación: el atajo coincide con \`clasificar()\` en los ${G.length + V1.length + V2.length} casos.

## Selección

1. **Gold:** ${paso1.factibles} combinaciones factibles de ${U.length * P.length * R.length}. Costo mínimo ${f2(paso1.costo)}, en una meseta de umbral de Urgente entre ${paso1.mesetaU[0]} y ${paso1.mesetaU[1]}. Elegido: ${fmtU(paso1.elegido)}.
2. **Conformal en los ${n1} Urgentes del set v1:** el mayor umbral con 0 perdidos es **${conformal}**. Cota: tasa de urgentes perdidos ≤ 1/(n+1) = ${(1 / (n1 + 1)).toFixed(4).replace(".", ",")}, **solo si** los textos nuevos fueran intercambiables con el set v1. El set v2 muestra que no lo son: es una cota condicional, no una promesa.
3. **Final:** ${fmtU(elegido)} (antes: ${fmtU(base)}).

## Antes y después (v2 no se usó para elegir)

| Conjunto | Umbrales | Urgente → Regular | Urgentes perdidas | Costo | Revisión | Sobre-triage | Especialidad | Cae en lo prohibido |
|---|---|---|---|---|---|---|---|---|
${conj.map(([n], i) => `| ${n} | v0.1.0 | ${fila(antes[i])} |\n| ${n} | **F12** | ${fila(despues[i])} |`).join("\n")}

Diferencia de costo (F12 − v0.1.0), bootstrap por plantilla o grupo de variantes, 1.000 réplicas, IC 95%: ${conj.map(([n], i) => `${n} [${f2(ic[i][0])}; ${f2(ic[i][1])}]`).join(" · ")}.

## Sensibilidad a la matriz de costos (paso 1 repetido en el gold)

| Matriz | Umbrales elegidos | Costo en el gold |
|---|---|---|
${sens.map((s) => `| ${s.n} | ${fmtU(s.u)} | ${f2(s.costo)} |`).join("\n")}
`;
writeFileSync("resultados/umbrales.md", md);
writeFileSync("resultados/umbrales.json", JSON.stringify({ elegido: (({ version, ...x }) => x)(elegido), paso1, conformal, n1, antes, despues, ic, sens }, (k, v) => (k === "grupos" ? undefined : v), 1));
console.log(md);
