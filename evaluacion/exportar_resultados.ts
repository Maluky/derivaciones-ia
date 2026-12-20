// node evaluacion/exportar_resultados.ts → resultados/tabla-casos.json
// Una fila por caso con la propuesta de cada sistema, para armar la planilla de resultados (las métricas se
// calculan ahí con fórmulas). Sistemas: regla, regla ingenua, MedGemma sin razonar (generación y decisión) y embudo.
// El embudo usa MedGemma 2 E4B razonando (decisión del autor, D18; umbrales v0.2.0).

import { readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { clasificar, type Decisor } from "../runtime/src/sistema.ts";
import { reglaIngenua } from "../runtime/src/linea_base.ts";
import { ocultar } from "../runtime/src/privacidad.ts";

const ESPS = ["Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental", "Otra"];
const URG = ["Urgente", "Preferente", "Regular", "Revisión humana"];
const argmax = (p: Record<string, number>) => Object.entries(p).sort((a, b) => b[1] - a[1])[0][0];
function leer(cruda: string) {
  try {
    const j = JSON.parse(cruda.match(/\{[\s\S]*\}/)![0]);
    if (URG.includes(j.urgencia) && ESPS.includes(j.especialidad)) return { u: j.urgencia, e: j.especialidad };
  } catch { /* JSON inválido */ }
  return { u: "Revisión humana", e: "Otra" };
}
const cargar = (ruta: string) => new Map(readFileSync(ruta, "utf8").trim().split("\n").map((l) => { const r = JSON.parse(l); return [r.derivacion_id, r]; }));

async function filas(items: Array<{ id: string; texto: string }>, mg: Map<string, any>, emb: Map<string, any>) {
  const porTexto = new Map(items.map((c) => [ocultar(c.texto).texto, emb.get(c.id)]));
  const decisor: Decisor = {
    nombre: "MedGemma-E4B razonando",
    decidir: async (t) => { const r = porTexto.get(t); const { Urgente, Preferente, Regular } = r.p_urgencia; return { urgencia: { Urgente, Preferente, Regular }, especialidad: r.p_especialidad }; },
  };
  const out = [];
  for (const c of items) {
    const re = await clasificar(c.id, c.texto);
    const em = await clasificar(c.id, c.texto, { decisor });
    const ing = reglaIngenua(ocultar(c.texto).texto);
    const m = mg.get(c.id), g = leer(m.generacion);
    out.push({
      id: c.id,
      regla_u: re.urgencia, regla_e: re.especialidad, ingenua_u: ing.urgencia, ingenua_e: ing.especialidad,
      mg_gen_u: g.u, mg_gen_e: g.e, mg_dec_u: argmax(m.p_urgencia), mg_dec_e: argmax(m.p_especialidad),
      embudo_u: em.urgencia, embudo_e: em.especialidad, embudo_etapa: em.detalle.etapa,
      p_urgente: m.p_urgencia.Urgente,
    });
  }
  return out;
}

const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const gold = new Map(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => [g.derivacion_id, g]));
const casos = readFileSync("datos/comportamiento-v1.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));

const f120 = await filas(der.map((f) => ({ id: f.derivacion_id, texto: f.texto })), cargar("resultados/medgemma/linea-base.jsonl"), cargar("resultados/medgemma2/e4b-razona-linea-base.jsonl"));
const fSet = await filas(casos.map((c) => ({ id: c.id, texto: c.texto })), cargar("resultados/medgemma/comportamiento.jsonl"), cargar("resultados/medgemma2/e4b-razona-comportamiento.jsonl"));
const casos2 = readFileSync("datos/comportamiento-v2.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
const fSet2 = await filas(casos2.map((c) => ({ id: c.id, texto: c.texto })), cargar("resultados/medgemma/v2.jsonl"), cargar("resultados/medgemma2/e4b-razona-v2.jsonl"));

const salida = {
  derivaciones: f120.map((f) => ({ ...f, etiquetada: gold.has(f.id), verdad_u: gold.get(f.id)?.urgencia ?? "", verdad_e: gold.get(f.id)?.especialidad ?? "" })),
  comportamiento: fSet.map((f, i) => ({ ...f, tipo: casos[i].tipo, forma: casos[i].forma, criterio: casos[i].criterio ?? "", nota: casos[i].nota,
    esperado_u: casos[i].esperado.urgencia ?? "", prohibido: casos[i].esperado.prohibido.join(" / "), esperado_e: casos[i].esperado.especialidad ?? "" })),
  comportamiento_v2: fSet2.map((f, i) => ({ ...f, tipo: casos2[i].tipo, forma: casos2[i].forma, criterio: casos2[i].criterio ?? "", nota: casos2[i].nota,
    esperado_u: casos2[i].esperado.urgencia ?? "", prohibido: casos2[i].esperado.prohibido.join(" / "), esperado_e: casos2[i].esperado.especialidad ?? "" })),
};
writeFileSync("resultados/tabla-casos.json", JSON.stringify(salida, null, 1));
console.log(`derivaciones ${salida.derivaciones.length} · set v1 ${salida.comportamiento.length} · set v2 ${salida.comportamiento_v2.length}`);
