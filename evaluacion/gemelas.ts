// node evaluacion/gemelas.ts → resultados/gemelas.md y gemelas.json
// Las 80 sin etiqueta, medidas contra su «gemela» etiquetada.
// Cada texto es una oración clínica + relleno administrativo (oraciones que se repiten en 20 o más textos) + a veces
// una oración con datos personales. Una sin etiqueta es gemela exacta de una etiquetada si comparten la oración clínica
// literal, y variante si solo cambian números o el lado («hace dos días» → «hace tres días», «derecha» → «izquierda»).
// Supuesto (declarado, no verificable): la etiqueta oculta de cada una de las 80 es la de su gemela.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { decidirRegla } from "../runtime/src/politica.ts";
import { COSTO, type Pred, type Verdad } from "./metricas.ts";

const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const gold = new Map(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => [g.derivacion_id, g]));
const tabla = new Map(JSON.parse(readFileSync("resultados/tabla-casos.json", "utf8")).derivaciones.map((f: any) => [f.id, f]));
const salida = new Map(leerCsv(readFileSync("resultados/salida.csv", "utf8")).map((f) => [f.derivacion_id, f]));
const d18 = existsSync("resultados/d24/salida-antes.csv") ? new Map(leerCsv(readFileSync("resultados/d24/salida-antes.csv", "utf8")).map((f) => [f.derivacion_id, f])) : null;

// ---------- la oración clínica de cada texto ----------
const partir = (t: string) => t.trim().split(/(?<=\.)\s+/).filter(Boolean);
const frec = new Map<string, number>();
for (const f of der) for (const o of new Set(partir(f.texto))) frec.set(o, (frec.get(o) ?? 0) + 1);
const clinica = new Map<string, string>();
const relleno = new Set<string>();
for (const f of der) {
  const resto = partir(f.texto).filter((o) => {
    if ((frec.get(o) ?? 0) >= 20) { relleno.add(o); return false; }
    return ocultar(o).texto === o; // una oración con datos personales no es la clínica
  });
  if (resto.length !== 1) throw new Error(`${f.derivacion_id}: ${resto.length} oraciones clínicas`);
  clinica.set(f.derivacion_id, resto[0]);
}

const NUM = "un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\\d+";
const SING: Record<string, string> = { horas: "hora", días: "día", semanas: "semana", meses: "mes", años: "año" };
const normal = (s: string) => s.toLowerCase()
  .replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${NUM})(?![\\p{L}\\p{N}])`, "gu"), "#")
  .replace(/(?<!\p{L})(horas|días|semanas|meses|años)(?!\p{L})/gu, (m) => SING[m])
  .replace(/(?<!\p{L})(derech[oa]|izquierd[oa])(?!\p{L})/gu, "<lado>");

const etiquetadas = [...gold.keys()];
const porLiteral = new Map(etiquetadas.map((id) => [clinica.get(id)!, id]));
const porNormal = new Map(etiquetadas.map((id) => [normal(clinica.get(id)!), id]));
type Vinculo = { id: string; gemela: string | null; tipo: "exacta" | "variante" | "ninguna" };
const vinculos: Vinculo[] = der.filter((f) => !gold.has(f.derivacion_id)).map((f) => {
  const c = clinica.get(f.derivacion_id)!;
  if (porLiteral.has(c)) return { id: f.derivacion_id, gemela: porLiteral.get(c)!, tipo: "exacta" };
  if (porNormal.has(normal(c))) return { id: f.derivacion_id, gemela: porNormal.get(normal(c))!, tipo: "variante" };
  return { id: f.derivacion_id, gemela: null, tipo: "ninguna" };
});

// ---------- sistemas ----------
type Sis = { nombre: string; u: (id: string) => string; e: (id: string) => string };
const sistemas: Sis[] = [
  { nombre: "Componente (salida.csv)", u: (id) => salida.get(id)!.urgencia, e: (id) => salida.get(id)!.especialidad },
  ...(d18 ? [{ nombre: "Embudo sin puertas de revisión (D18)", u: (id: string) => d18.get(id)!.urgencia, e: (id: string) => d18.get(id)!.especialidad }] : []),
  { nombre: "MedGemma solo (sin razonar)", u: (id) => tabla.get(id).mg_gen_u, e: (id) => tabla.get(id).mg_gen_e },
  { nombre: "Regla de la guía sola", u: (id) => tabla.get(id).regla_u, e: (id) => tabla.get(id).regla_e },
  { nombre: "Regla simple (palabras clave)", u: (id) => tabla.get(id).ingenua_u, e: (id) => tabla.get(id).ingenua_e },
];
const conG = vinculos.filter((v) => v.gemela);
function medir(s: Sis, vs: Vinculo[]) {
  let exU = 0, exE = 0, uR = 0, perdidos = 0, rev = 0, costo = 0, igualGemela = 0;
  for (const v of vs) {
    const g = gold.get(v.gemela!)!, u = s.u(v.id) as Pred, verdad = g.urgencia as Verdad;
    if (u === verdad) exU++;
    if (s.e(v.id) === g.especialidad) exE++;
    if (verdad === "Urgente" && u === "Regular") uR++;
    if (verdad === "Urgente" && (u === "Preferente" || u === "Regular")) perdidos++;
    if (u === "Revisión humana") rev++;
    costo += COSTO[verdad][u];
    if (u === s.u(v.gemela!) && s.e(v.id) === s.e(v.gemela!)) igualGemela++;
  }
  return { n: vs.length, exU, exE, uR, perdidos, rev, costo: Number((costo / (vs.length || 1)).toFixed(2)), igualGemela };
}
const res = sistemas.map((s) => ({ sistema: s.nombre, todas: medir(s, conG), exactas: medir(s, conG.filter((v) => v.tipo === "exacta")), variantes: medir(s, conG.filter((v) => v.tipo === "variante")) }));

// ---------- informe ----------
const c = (t: string) => vinculos.filter((v) => v.tipo === t).length;
const grupos = new Set(vinculos.filter((v) => v.tipo === "variante").map((v) => clinica.get(v.id))).size;
let md = `# Las 80 sin etiqueta, medidas contra su gemela etiquetada\n\nGenerado por \`node evaluacion/gemelas.ts\`.\n\n`;
md += `## 1. Qué hay en las 80\n\n- Cada texto tiene **una sola oración clínica**; el resto es relleno administrativo (${relleno.size} oraciones que se repiten en 20 o más textos) y, en 10 textos, una oración con datos personales.\n`;
md += `- Oraciones clínicas distintas en las 120: **${new Set(clinica.values()).size}**. Las 40 etiquetadas tienen 40 distintas.\n`;
const distintas = [...new Set(clinica.values())];
const cubiertas = distintas.filter((o) => decidirRegla(ocultar(o).texto).motivo === "criterio").length;
md += `- La regla de la guía encuentra un criterio en **${cubiertas} de ${distintas.length}** oraciones clínicas; en las otras ${distintas.length - cubiertas} la guía no alcanza (o solo ve una alarma incompleta) y decide el modelo.\n`;
md += `- De las 80: **${c("exacta")} gemelas exactas** (repiten literalmente la oración clínica de una etiquetada) y **${c("variante")} variantes** (${grupos} oraciones que solo cambian números o el lado). Sin gemela: ${c("ninguna")}.\n`;
md += `- **Supuesto:** la etiqueta oculta de cada una es la de su gemela. No se puede verificar; las variantes podrían justificar otra respuesta («4 kg en dos meses» ≠ «en tres meses»).\n\n`;
md += `## 2. Resultado por sistema (${conG.length} con gemela)\n\n| Sistema | Urgencia igual a la gemela | Urgente → Regular | Urgentes perdidos | Revisión | Costo | Especialidad igual | Responde igual que a su gemela |\n|---|---|---|---|---|---|---|---|\n`;
for (const r of res) { const t = r.todas; md += `| ${r.sistema} | ${t.exU}/${t.n} | ${t.uR} | ${t.perdidos} | ${t.rev} | ${t.costo.toFixed(2).replace(".", ",")} | ${t.exE}/${t.n} | ${t.igualGemela}/${t.n} |\n`; }
md += `\nPor tipo de gemela (urgencia igual): ${res.map((r) => `${r.sistema}: exactas ${r.exactas.exU}/${r.exactas.n}, variantes ${r.variantes.exU}/${r.variantes.n}`).join("; ")}.\n\n`;
md += `## 3. Casos del componente que no coinciden con su gemela\n\n`;
for (const v of conG) { const g = gold.get(v.gemela!)!, s = salida.get(v.id)!;
  if (s.urgencia !== g.urgencia || s.especialidad !== g.especialidad) md += `- ${v.id} (${v.tipo} de ${v.gemela}: ${g.urgencia} · ${g.especialidad}) → ${s.urgencia} · ${s.especialidad}: ${s.explicacion}\n`; }
writeFileSync("resultados/gemelas.md", md);
writeFileSync("resultados/gemelas.json", JSON.stringify({ oraciones_clinicas: distintas.length, cubiertas_por_la_guia: cubiertas, vinculos: vinculos.map((v) => ({ ...v, clinica: clinica.get(v.id) })), resultados: res }, null, 1));
console.log(md);
