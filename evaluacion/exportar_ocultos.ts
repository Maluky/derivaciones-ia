// node evaluacion/exportar_ocultos.ts [entrada.csv] [salida.jsonl]
// Deja los textos tal como el sistema se los enviaría a un modelo: ocultos y pasados por la guardia.
// La fábrica (Python) lee este archivo: ningún texto con datos personales llega a un modelo, ni en la fábrica.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { leerCsv } from "../runtime/src/csv.ts";
import { ocultar, guardia } from "../runtime/src/privacidad.ts";

const [entrada = "datos/derivaciones.csv", salida = "resultados/medgemma/entrada-oculta.jsonl"] = process.argv.slice(2);
const crudas: Array<{ derivacion_id: string; texto: string }> = entrada.endsWith(".jsonl")
  ? readFileSync(entrada, "utf8").trim().split("\n").map((l) => { const c = JSON.parse(l); return { derivacion_id: c.id, texto: c.texto }; })
  : leerCsv(readFileSync(entrada, "utf8"));
const filas = crudas.map((f) => ({ derivacion_id: f.derivacion_id, texto: guardia(ocultar(f.texto).texto) }));
mkdirSync(dirname(salida), { recursive: true });
writeFileSync(salida, filas.map((f) => JSON.stringify(f)).join("\n") + "\n");
console.log(`${filas.length} textos ocultos → ${salida}`);
