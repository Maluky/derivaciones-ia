// D16 · Banco de 100 + 40 (pre-registro D16 en protocolo/registro.md).
// node evaluacion/banco_d16.ts → resultados/d16/banco.json (ids por conjunto), entrada-oculta.jsonl (los 140 textos ocultos,
// en orden mezclado) y lotes/lote-1..4.jsonl (35 casos cada uno, para los subagentes de Claude; solo id y texto).

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { azar, barajar } from "../fabrica/azar.ts";
import { jsonl } from "./cache.ts";

const r = azar(20261600);
const D = "resultados/d16";

// Asignación proporcional por tipo (resto mayor) y al azar dentro de cada estrato.
function estratificar(filas: any[], n: number) {
  const tipos = [...new Set(filas.map((f) => f.tipo))].sort();
  const cuota = tipos.map((t) => ({ t, q: (n * filas.filter((f) => f.tipo === t).length) / filas.length }));
  const k = new Map(cuota.map(({ t, q }) => [t, Math.floor(q)]));
  let falta = n - [...k.values()].reduce((a, b) => a + b, 0);
  for (const { t } of [...cuota].sort((a, b) => (b.q % 1) - (a.q % 1) || a.t.localeCompare(b.t))) if (falta-- > 0) k.set(t, k.get(t)! + 1);
  return tipos.flatMap((t) => barajar(filas.filter((f) => f.tipo === t), r).slice(0, k.get(t)!).map((f) => f.id)).sort();
}

const v1 = estratificar(jsonl("datos/comportamiento-v1.jsonl"), 50);
const v2 = estratificar(jsonl("datos/comportamiento-v2.jsonl"), 50);
const gold = leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => g.derivacion_id).sort();

// Textos ya ocultos: los mismos que recibieron MedGemma, Qwen4 e Inkling.
const ocultos = new Map<string, string>();
for (const f of ["entrada-oculta", "comportamiento-oculto", "v2-oculto"])
  for (const x of jsonl(`resultados/medgemma/${f}.jsonl`)) ocultos.set(x.derivacion_id, x.texto);
const ids = [...gold, ...v1, ...v2];
if (ids.some((i) => !ocultos.has(i))) throw new Error("falta un texto oculto");

const orden = barajar(ids, r);
mkdirSync(`${D}/lotes`, { recursive: true });
writeFileSync(`${D}/banco.json`, JSON.stringify({ semilla: 20261600, gold, v1, v2 }, null, 1));
const linea = (i: string) => JSON.stringify({ derivacion_id: i, texto: ocultos.get(i) });
writeFileSync(`${D}/entrada-oculta.jsonl`, orden.map(linea).join("\n") + "\n");
for (let l = 0; l < 4; l++) writeFileSync(`${D}/lotes/lote-${l + 1}.jsonl`, orden.slice(35 * l, 35 * (l + 1)).map(linea).join("\n") + "\n");

const tipos = (fs: string, xs: string[]) => {
  const t = new Map(jsonl(fs).map((c: any) => [c.id, c.tipo]));
  return xs.reduce((a, i) => ({ ...a, [t.get(i)]: (a[t.get(i)] ?? 0) + 1 }), {} as Record<string, number>);
};
console.log({ gold: gold.length, v1: tipos("datos/comportamiento-v1.jsonl", v1), v2: tipos("datos/comportamiento-v2.jsonl", v2), total: orden.length });
