// Fija las 5 particiones estratificadas por urgencia de las 40 etiquetadas (fabrica.md §1).
// Se corre una vez, antes del primer entrenamiento; el resultado queda congelado con su hash.

import { readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { azar, barajar } from "./azar.ts";

const SEMILLA = 20261216;
const K = 5;
const gold = leerCsv(readFileSync("datos/etiquetas.csv", "utf8"));
const r = azar(SEMILLA);
const pliegues: string[][] = Array.from({ length: K }, () => []);
let turno = 0;
for (const nivel of ["Urgente", "Preferente", "Regular"]) {
  const ids = barajar(gold.filter((g) => g.urgencia === nivel).map((g) => g.derivacion_id).sort(), r);
  for (const id of ids) pliegues[turno++ % K].push(id);
}
const salida = {
  _que_es: "Particiones para los modelos caros (LoRA, GRPO): 5 pliegues estratificados por urgencia. Los modelos baratos usan dejar-una-afuera (40 particiones). Congelado antes de entrenar.",
  semilla: SEMILLA,
  pliegues: pliegues.map((p) => p.sort()),
  urgentes_por_pliegue: pliegues.map((p) => p.filter((id) => gold.find((g) => g.derivacion_id === id)!.urgencia === "Urgente").length),
};
writeFileSync("protocolo/particiones.json", JSON.stringify(salida, null, 2) + "\n");
console.log(salida.urgentes_por_pliegue, pliegues.map((p) => p.length));
