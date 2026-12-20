// D13 · Etiquetas del maestro (embudo actual, umbrales v0.2.0) para las mezclas, más sus chunks crudos.
// node fabrica/f13/d13_etiquetas.ts → resultados/d13/entrenamiento.jsonl (los 3.833 de D12 + las mezclas, con su grupo)

import { readFileSync, writeFileSync } from "node:fs";
import { decidirRegla } from "../../runtime/src/politica.ts";
import { probs, predecir } from "../../evaluacion/cache.ts";
import { trocear } from "./chunks.ts";
import U from "../../especificacion/umbrales.json" with { type: "json" };

const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const p = probs("resultados/d13/medgemma.jsonl");
const mez = jsonl("resultados/d13/mezclas.jsonl").map((f: any) => {
  const d = decidirRegla(f.texto), pm = p.get(f.derivacion_id);
  if (!pm) throw new Error(`sin p de MedGemma: ${f.derivacion_id}`);
  const y = predecir({ d, p: pm, id: f.derivacion_id } as any, U as any);
  return { ...f, urgencia: y.u, especialidad: y.e, regla: d.urgencia, chunks: [...new Set(trocear(f.texto).map((c) => c.crudo).filter(Boolean))] };
});
const d12 = jsonl("resultados/d12/entrenamiento.jsonl").map((f: any) => ({ ...f, grupo: f.derivacion_id }));
writeFileSync("resultados/d13/entrenamiento.jsonl", [...d12, ...mez].map((f) => JSON.stringify(f)).join("\n") + "\n");
for (const tipo of ["mezcla A", "mezcla B"]) {
  const xs = mez.filter((m: any) => m.fuente.startsWith(tipo));
  const c = xs.reduce((a: any, m: any) => ({ ...a, [m.urgencia]: (a[m.urgencia] ?? 0) + 1 }), {});
  console.log(tipo, xs.length, c, "· la regla sola ya dice Urgente en", xs.filter((m: any) => m.regla === "Urgente").length);
}
