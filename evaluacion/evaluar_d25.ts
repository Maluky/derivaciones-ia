// node evaluacion/evaluar_d25.ts → resultados/d25/metricas.md y .json
// D25 (registro.md): compara el embudo con G1 de D24 (resultados/d25/tabla-antes.json) y con G1 acotada a textos sin
// descripción clínica (resultados/tabla-casos.json) en las 40, el v1, el v2 y las 120, con los criterios pre-registrados.

import { readFileSync, writeFileSync } from "node:fs";
import { COSTO, type Pred, type Verdad } from "./metricas.ts";

type Fila = Record<string, any>;
const antes = JSON.parse(readFileSync("resultados/d25/tabla-antes.json", "utf8"));
const despues = JSON.parse(readFileSync("resultados/tabla-casos.json", "utf8"));
const VERD = ["Urgente", "Preferente", "Regular"];

function medir(filas: Fila[], sis: "embudo" | "regla", verdad: (f: Fila) => string, prohibido: (f: Fila) => string[]) {
  const u = (f: Fila) => f[`${sis}_u`] as Pred;
  const conV = filas.filter((f) => VERD.includes(verdad(f)));
  const costo = conV.reduce((s, f) => s + COSTO[verdad(f) as Verdad][u(f)], 0) / (conV.length || 1);
  const urg = conV.filter((f) => verdad(f) === "Urgente");
  return {
    n: filas.length,
    costo: Number(costo.toFixed(2)),
    u_a_r: urg.filter((f) => u(f) === "Regular").length,
    perdidos: urg.filter((f) => u(f) === "Preferente" || u(f) === "Regular").length,
    revision: Math.round(1000 * filas.filter((f) => u(f) === "Revisión humana").length / filas.length) / 10,
    prohibidos: filas.filter((f) => prohibido(f).includes(u(f))).length,
  };
}
const prohib = (f: Fila) => (f.prohibido ? String(f.prohibido).split(" / ") : []);
const gold = (t: any) => t.derivaciones.filter((f: Fila) => f.etiquetada);
const borde = (t: any) => t.comportamiento.filter((f: Fila) => f.tipo === "BORDE");
const conjuntos = {
  "40 etiquetadas": (t: any, s: any) => medir(gold(t), s, (f) => f.verdad_u, () => []),
  "120 derivaciones": (t: any, s: any) => medir(t.derivaciones, s, (f) => f.verdad_u, () => []),
  "v1 (301)": (t: any, s: any) => medir(t.comportamiento, s, (f) => f.esperado_u, prohib),
  "v1 borde (10)": (t: any, s: any) => medir(borde(t), s, (f) => f.esperado_u, prohib),
  "v2 (208)": (t: any, s: any) => medir(t.comportamiento_v2, s, (f) => f.esperado_u, prohib),
};
const res: Record<string, any> = {};
for (const [k, fn] of Object.entries(conjuntos))
  res[k] = { embudo_D24: fn(antes, "embudo"), embudo_D25: fn(despues, "embudo"), regla: fn(despues, "regla") };

const e = (k: string) => res[k].embudo_D25;
const cmp301 = despues.comportamiento.find((f: Fila) => f.id === "CMP-301").embudo_u;
const criterios = [
  ["0 Urgente → Regular en 40, v1 y v2", ["40 etiquetadas", "v1 (301)", "v2 (208)"].every((k) => e(k).u_a_r === 0)],
  ["Urgentes perdidos ≤ D24 (0 / 0 / 1)", ["40 etiquetadas", "v1 (301)", "v2 (208)"].every((k) => e(k).perdidos <= res[k].embudo_D24.perdidos)],
  ["Revisión ≤ 25% en 40, v1, v2 y 120", ["40 etiquetadas", "v1 (301)", "v2 (208)", "120 derivaciones"].every((k) => e(k).revision <= 25)],
  ["0 violaciones de lo prohibido en los 10 borde", e("v1 borde (10)").prohibidos === 0],
  ["CMP-301 sigue en revisión humana", cmp301 === "Revisión humana"],
  ["Costo en las 40 ≤ 0,10 (D24)", e("40 etiquetadas").costo <= 0.10],
] as const;
const cumple = criterios.every(([, ok]) => ok);

const fmt = (m: any) => `${String(m.costo).replace(".", ",")} | ${m.u_a_r} | ${m.perdidos} | ${String(m.revision).replace(".", ",")}% | ${m.prohibidos}`;
let md = `# D25 · G1 acotada a textos sin descripción clínica\n\nGenerado por \`node evaluacion/evaluar_d25.ts\`. Pre-registro en \`protocolo/registro.md\`.\n\n`;
md += `| Conjunto | Sistema | Costo | Urgente → Regular | Urgentes perdidos | Revisión | Violan lo prohibido |\n|---|---|---|---|---|---|---|\n`;
for (const [k, v] of Object.entries(res)) {
  md += `| ${k} | Embudo D24 | ${fmt(v.embudo_D24)} |\n| | **Embudo D25** | ${fmt(v.embudo_D25)} |\n| | Regla sola | ${fmt(v.regla)} |\n`;
}
md += `\nEl costo cuenta solo los casos con urgencia esperada (las 120 tienen 40 con etiqueta).\n\n## Criterios pre-registrados\n\n`;
for (const [c, ok] of criterios) md += `- ${ok ? "✔" : "✖"} ${c}\n`;
md += `\n**Veredicto: ${cumple ? "cumple" : "no cumple"}.**\n`;
writeFileSync("resultados/d25/metricas.md", md);
writeFileSync("resultados/d25/metricas.json", JSON.stringify({ res, criterios, cumple }, null, 1));
console.log(md);
