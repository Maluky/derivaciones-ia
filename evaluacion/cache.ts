// Embudo con probabilidades ya calculadas: carga gold y sets, aplica la regla una vez por caso y mide con cualquier
// juego de umbrales o de probabilidades (F12 y F4). Misma lógica que clasificar(); umbrales.ts lo comprueba.

import { readFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { decidirRegla, type DecisionRegla } from "../runtime/src/politica.ts";
import { aplicarModelo, type Propuesta, type Umbrales } from "../runtime/src/sistema.ts";
import { COSTO } from "./metricas.ts";

export type Caso = { id: string; grupo: string; texto: string; verdadU: string | null; verdadE: string | null; prohibido: string[]; d: DecisionRegla; p: Propuesta | null };

export const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
export const probs = (f: string) => new Map(jsonl(f).map((r: any) => [r.derivacion_id, { urgencia: r.p_urgencia, especialidad: r.p_especialidad } as Propuesta]));
export function preparar(filas: Array<Omit<Caso, "d" | "p">>, mg: Map<string, Propuesta>): Caso[] {
  return filas.map((f) => ({ ...f, d: decidirRegla(ocultar(f.texto).texto), p: mg.get(f.id) ?? null }));
}

const gold = new Map(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => [g.derivacion_id, g]));
export const G = preparar(leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).filter((f) => gold.has(f.derivacion_id)).map((f) => ({
  id: f.derivacion_id, grupo: f.derivacion_id, texto: f.texto, verdadU: gold.get(f.derivacion_id)!.urgencia,
  verdadE: gold.get(f.derivacion_id)!.especialidad, prohibido: [] })), probs("resultados/medgemma/linea-base.jsonl"));
export const set = (f: string, mg: string) => preparar(jsonl(f).map((c: any) => ({ id: c.id, grupo: c.grupo ?? c.id, texto: c.texto,
  verdadU: c.esperado.urgencia, verdadE: c.esperado.especialidad, prohibido: c.esperado.prohibido })), probs(mg));
export const V1 = set("datos/comportamiento-v1.jsonl", "resultados/medgemma/comportamiento.jsonl");
export const V2 = set("datos/comportamiento-v2.jsonl", "resultados/medgemma/v2.jsonl");

// El embudo con umbrales dados, sin volver a correr la regla (misma lógica que clasificar; se comprueba abajo).
export function predecir(c: Caso, u: Umbrales, p: Propuesta | null = c.p) {
  const d = c.d;
  if (d.motivo === "vacio" || d.urgencia === "Urgente" || !p) return { u: d.urgencia as string, e: d.especialidad as string };
  const r = aplicarModelo(d, p, u);
  return r ? { u: r.urgencia as string, e: r.especialidad as string } : { u: d.urgencia as string, e: d.especialidad as string };
}

export type Matriz = typeof COSTO;
// pred: por defecto el embudo con las probabilidades del caso; se puede pasar otra (otro modelo, o el modelo solo).
export function medir(cs: Caso[], u: Umbrales, M: Matriz = COSTO, pred: (c: Caso) => { u: string; e: string } = (c) => predecir(c, u)) {
  let costo = 0, nU = 0, perdidas = 0, aReg = 0, rev = 0, sobre = 0, noUrg = 0, espOk = 0, nE = 0, viola = 0;
  const porGrupo = new Map<string, number[]>();
  for (const c of cs) {
    const y = pred(c);
    if (y.u === "Revisión humana") rev++;
    if (c.prohibido.includes(y.u)) viola++;
    if (c.verdadE) { nE++; if (y.e === c.verdadE) espOk++; }
    if (!c.verdadU || !(c.verdadU in M)) continue;
    const k = (M as any)[c.verdadU][y.u] as number;
    costo += k; (porGrupo.get(c.grupo) ?? porGrupo.set(c.grupo, []).get(c.grupo)!).push(k);
    if (c.verdadU === "Urgente") { nU++; if (y.u === "Preferente" || y.u === "Regular") perdidas++; if (y.u === "Regular") aReg++; }
    else { noUrg++; if (y.u === "Urgente") sobre++; }
  }
  const nV = cs.filter((c) => c.verdadU && c.verdadU in M).length;
  return { costo: costo / nV, perdidas, aReg, nU, rev: rev / cs.length, sobre: noUrg ? sobre / noUrg : 0, esp: espOk / nE, viola,
    grupos: [...porGrupo.entries()].sort().map(([, v]) => v.reduce((a, b) => a + b, 0) / v.length) };
}

