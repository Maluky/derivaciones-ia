// D12 · Textos de entrenamiento del estudiante, ocultos y pasados por la guardia (pre-registro D12 en registro.md).
// node fabrica/f13/d12_textos.ts → resultados/d12/textos.jsonl (todos) y resultados/d12/para-medgemma.jsonl
// (los que no tienen todavía las p de MedGemma) y resultados/d12/paridad.jsonl (10 de las 120, para verificar
// que decidir_medgemma.py reproduce la línea base). Ninguno es del gold, del v1 ni del v2.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../../runtime/src/csv.ts";
import { guardia, ocultar } from "../../runtime/src/privacidad.ts";

const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const etiq = new Set(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => g.derivacion_id));
const NEGATIVA = /no puedo (?:cumplir|generar)|lamento no poder/i;
const limpio = (t: string) => guardia(ocultar(t).texto);
const filas: Array<{ derivacion_id: string; fuente: string; texto: string }> = [];

for (const r of leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).filter((r) => !etiq.has(r.derivacion_id)))
  filas.push({ derivacion_id: r.derivacion_id, fuente: "derivación sin etiqueta", texto: limpio(r.texto) });
jsonl("resultados/f13/generadas-crudas.jsonl").filter((g: any) => !NEGATIVA.test(g.texto)).forEach((g: any, i: number) =>
  filas.push({ derivacion_id: `GEN-${String(i + 1).padStart(4, "0")}`, fuente: `medgemma ${g.polaridad} ${g.criterio}`, texto: limpio(g.texto) }));
jsonl("resultados/f13/negacion-items.jsonl").filter((i: any) => i.grupo === "plantilla").forEach((p: any, i: number) =>
  filas.push({ derivacion_id: `PLT-${String(i + 1).padStart(4, "0")}`, fuente: `plantilla ${p.neg ? "negada" : "afirmada"} ${p.criterio}`, texto: limpio(p.texto) }));

mkdirSync("resultados/d12", { recursive: true });
const w = (f: string, xs: object[]) => writeFileSync(f, xs.map((x) => JSON.stringify(x)).join("\n") + "\n");
w("resultados/d12/textos.jsonl", filas);
w("resultados/d12/para-medgemma.jsonl", filas.filter((f) => !f.derivacion_id.startsWith("DER-")).map(({ derivacion_id, texto }) => ({ derivacion_id, texto })));
w("resultados/d12/paridad.jsonl", jsonl("resultados/medgemma/entrada-oculta.jsonl").slice(0, 10));
console.log(`${filas.length} textos (${filas.filter((f) => !f.derivacion_id.startsWith("DER-")).length} para MedGemma)`);
