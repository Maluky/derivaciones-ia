// C2b · Datos de entrenamiento del estudiante (pre-registro D11 en protocolo/registro.md).
// node fabrica/f13/estudiante_datos.ts → resultados/f13/estudiante-entrenamiento.jsonl
// Fuentes (ninguna del gold, del v1 ni del v2): frases de MedGemma (generadas-crudas.jsonl), chunks de las 80
// derivaciones sin etiqueta y plantillas de D10. Cada fila es una frase con sus chunks crudos (sin borrar lo negado).
// intencion: 1 si la frase afirma un criterio Urgente (etiqueta secundaria, a nivel de frase).

import { readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../../runtime/src/csv.ts";
import { ocultar } from "../../runtime/src/privacidad.ts";
import { trocear } from "./chunks.ts";

const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const etiq = new Set(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => g.derivacion_id));
const filas: Array<{ fuente: string; criterio: string; frase: string; intencion: number; chunks: string[] }> = [];
const crudos = (t: string) => [...new Set(trocear(t).map((c) => c.crudo).filter(Boolean))];

// MedGemma se negó a describir ideación suicida (U6 afirmada): esas respuestas no son frases y se descartan (D11).
const NEGATIVA = /no puedo (?:cumplir|generar)|lamento no poder/i;
for (const g of jsonl("resultados/f13/generadas-crudas.jsonl").filter((g: any) => !NEGATIVA.test(g.texto))) {
  const frase = ocultar(g.texto).texto;
  filas.push({ fuente: `medgemma ${g.polaridad}`, criterio: g.criterio, frase,
    intencion: g.nivel === "Urgente" && g.polaridad === "afirmada" ? 1 : 0, chunks: crudos(frase) });
}
for (const r of leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).filter((r) => !etiq.has(r.derivacion_id))) {
  const frase = ocultar(r.texto).texto;
  filas.push({ fuente: "derivación sin etiqueta", criterio: "", frase, intencion: -1, chunks: crudos(frase) });
}
for (const i of jsonl("resultados/f13/negacion-items.jsonl").filter((i: any) => i.grupo === "plantilla")) {
  filas.push({ fuente: "plantilla", criterio: i.criterio, frase: i.texto, intencion: i.criterio.startsWith("U") && !i.neg ? 1 : 0, chunks: [i.texto] });
}
writeFileSync("resultados/f13/estudiante-entrenamiento.jsonl", filas.map((f) => JSON.stringify(f)).join("\n") + "\n");
const por = new Map<string, number>();
for (const f of filas) por.set(f.fuente, (por.get(f.fuente) ?? 0) + 1);
console.log(`${filas.length} frases, ${filas.reduce((a, f) => a + f.chunks.length, 0)} chunks ·`, Object.fromEntries(por));
