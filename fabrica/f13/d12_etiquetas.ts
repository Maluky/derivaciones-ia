// D12 · Etiquetas del maestro: la decisión del embudo actual (regla v1.0.1 + B4 → MedGemma, umbrales v0.2.0) para
// cada texto de entrenamiento, más sus chunks crudos (troceo de D10).
// node fabrica/f13/d12_etiquetas.ts → resultados/d12/entrenamiento.jsonl

import { readFileSync, writeFileSync } from "node:fs";
import { decidirRegla } from "../../runtime/src/politica.ts";
import { probs, predecir } from "../../evaluacion/cache.ts";
import { trocear } from "./chunks.ts";
import U from "../../especificacion/umbrales.json" with { type: "json" };

const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const p = new Map([...probs("resultados/medgemma/linea-base.jsonl"), ...probs("resultados/d12/medgemma.jsonl")]);
const filas = jsonl("resultados/d12/textos.jsonl").map((f: any) => {
  const d = decidirRegla(f.texto), pm = p.get(f.derivacion_id);
  if (!pm) throw new Error(`sin p de MedGemma: ${f.derivacion_id}`);
  const y = predecir({ d, p: pm, id: f.derivacion_id } as any, U as any);
  return { ...f, urgencia: y.u, especialidad: y.e, regla: d.urgencia, chunks: [...new Set(trocear(f.texto).map((c) => c.crudo).filter(Boolean))] };
});
writeFileSync("resultados/d12/entrenamiento.jsonl", filas.map((f) => JSON.stringify(f)).join("\n") + "\n");
const cuenta = (k: "urgencia" | "especialidad") => Object.fromEntries([...filas.reduce((m, f) => m.set(f[k], (m.get(f[k]) ?? 0) + 1), new Map<string, number>())]);
console.log(filas.length, "textos ·", cuenta("urgencia"), "·", cuenta("especialidad"));
