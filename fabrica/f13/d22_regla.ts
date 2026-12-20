// D22 · Categoría de la regla por texto, para ponderarla con la red (pre-registro D22 en registro.md).
// node fabrica/f13/d22_regla.ts → resultados/d22/regla.jsonl (set de D20a, gold y v2)

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { leerCsv } from "../../runtime/src/csv.ts";
import { ocultar } from "../../runtime/src/privacidad.ts";
import { decidirRegla } from "../../runtime/src/politica.ts";

const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const categoria = (texto: string) => {
  const d = decidirRegla(ocultar(texto).texto);
  if (["Urgente", "Preferente", "Regular"].includes(d.urgencia)) return d.urgencia;
  return d.motivo === "alarma" ? "Revisión/alarma" : "Revisión/sin criterio"; // un texto vacío cuenta como sin criterio
};
const v1 = new Map(jsonl("datos/comportamiento-v1.jsonl").map((c: any) => [c.id, c.texto]));
const mg = new Map(jsonl("resultados/d13/entrenamiento.jsonl").map((x: any) => [x.derivacion_id, x.texto]));
const gold = new Set(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => g.derivacion_id));
const filas: string[] = [];
for (const s of jsonl("resultados/d20/seleccion.jsonl") as any[])
  filas.push(JSON.stringify({ conjunto: "train", id: s.id, categoria: categoria(s.conjunto === "v1" ? v1.get(s.id) : mg.get(s.id)) }));
for (const f of leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).filter((f) => gold.has(f.derivacion_id)))
  filas.push(JSON.stringify({ conjunto: "gold", id: f.derivacion_id, categoria: categoria(f.texto) }));
for (const c of jsonl("datos/comportamiento-v2.jsonl") as any[]) filas.push(JSON.stringify({ conjunto: "v2", id: c.id, categoria: categoria(c.texto) }));
mkdirSync("resultados/d22", { recursive: true });
writeFileSync("resultados/d22/regla.jsonl", filas.join("\n") + "\n");
const t = filas.map((l) => JSON.parse(l)).filter((r) => r.conjunto === "train");
console.log(t.length, Object.entries(t.reduce((m: any, r: any) => ((m[r.categoria] = (m[r.categoria] ?? 0) + 1), m), {})));
