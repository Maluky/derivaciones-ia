// El embudo: privacidad → regla de la guía → modelo (lo no resuelto, y como segunda opinión todo lo no urgente) → salida.
// Los modelos pueden subir la urgencia o resolver una revisión; nunca bajarla.

import umbralesPorDefecto from "../../especificacion/umbrales.json" with { type: "json" };

export type Umbrales = Omit<typeof umbralesPorDefecto, "version">;
import { ocultar, guardia, type TipoDato } from "./privacidad.ts";
import { decidirRegla, type DecisionRegla, type Especialidad, type Urgencia } from "./politica.ts";
import { explicar, explicarModelo, explicarRevision, recortar } from "./explicacion.ts";
import { estado } from "./negacion.ts";
import { oraciones, palabras, termino } from "./texto.ts";
import revision from "../../especificacion/revision.json" with { type: "json" };

export interface Propuesta {
  urgencia: Partial<Record<"Urgente" | "Preferente" | "Regular", number>>;
  especialidad?: Partial<Record<Especialidad, number>>;
}

// Cualquier modelo (LLM local, estudiante destilado, simulado) cumple este contrato.
export interface Decisor {
  nombre: string;
  decidir(textoOculto: string): Promise<Propuesta>;
}

export type Etapa = "regla" | "modelo" | "respaldo";

export interface Resultado {
  derivacion_id: string;
  especialidad: Especialidad;
  urgencia: Urgencia;
  explicacion: string;
  confianza: number;
  detalle: {
    etapa: Etapa;
    motivo: string;
    criterios: string[];
    alarmas: string[];
    datos_ocultos: Partial<Record<TipoDato, number>>;
    error_modelo?: string;
    revision?: "G1" | "G2"; // D24: por qué el embudo pidió revisión humana
  };
}

export interface Envio {
  derivacion_id: string;
  decisor: string;
  texto: string;
  enviado: boolean;
}

function confianza(d: DecisionRegla): number {
  const u = d.urgencia === "Urgente" ? (d.criterio!.citas.some((c) => c.estado === "incierto") ? 0.8 : 0.95)
    : d.urgencia === "Revisión humana" ? 0.3
    : d.cumplidos.some((c) => c.nivel !== d.urgencia) ? 0.6 : 0.75;
  return Math.round(Math.min(u, d.confEspecialidad) * 100) / 100;
}

export function aplicarModelo(d: DecisionRegla, p: Propuesta, umbrales: Umbrales): { urgencia: Urgencia; especialidad: Especialidad; p: number | null; pEsp: number | null; conf: number | null } | null {
  const u = p.urgencia;
  let urgencia: Urgencia | null = null;
  const pU = num(u.Urgente), pP = num(u.Preferente), pR = num(u.Regular);
  if (pU >= umbrales.urgente) urgencia = "Urgente";
  else if (d.motivo === "sin_criterio") {
    if (pP >= umbrales.preferente) urgencia = "Preferente";
    else if (pR >= umbrales.regular) urgencia = "Regular";
  } else if (d.motivo === "criterio" && d.urgencia === "Regular" && pP >= umbrales.preferente) {
    urgencia = "Preferente"; // segunda opinión: solo sube
  }
  // Especialidad del modelo: si la de la regla es dudosa, o si el modelo sube el caso a Urgente
  // (en una mezcla, la especialidad la define la alarma, no el contexto que la regla reconoció).
  let especialidad = d.especialidad;
  const pe = Object.entries(p.especialidad ?? {}).filter(([, v]) => Number.isFinite(v)).sort((a, b) => b[1] - a[1])[0];
  const subeAUrgente = urgencia === "Urgente";
  if (pe && pe[1] >= umbrales.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
      (d.confEspecialidad < umbrales.especialidad_regla || subeAUrgente)) especialidad = pe[0] as Especialidad;
  if (!urgencia && especialidad === d.especialidad) return null;
  const p_ = urgencia === "Urgente" ? pU : urgencia === "Preferente" ? pP : urgencia === "Regular" ? pR : null;
  const pEsp = especialidad !== d.especialidad ? pe![1] : null;
  return { urgencia: urgencia ?? d.urgencia, especialidad, p: p_, pEsp, conf: p_ === null ? null : Math.round(Math.min(p_, 0.9) * 100) / 100 };
}

// D25: el texto no describe el motivo si menciona, sin negarlo, un hallazgo inespecífico (lesión, mancha, bulto…)
// o si, sin las marcas de datos ocultos, quedan menos de `min_palabras` palabras.
export function sinDescripcion(texto: string): boolean {
  const limpio = texto.replace(/\[[A-ZÁÉÍÓÚÑ_]+_\d+\]/g, " ").replace(/[^\p{L}\p{N}\s]/gu, " ");
  if (palabras(limpio) < revision.min_palabras) return true;
  return oraciones(texto).some((o) => [...o.texto.matchAll(termino(revision.hallazgos_inespecificos))]
    .some((m) => estado(o.texto, m.index ?? 0) !== "negado"));
}

const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : 0);

export async function clasificar(
  id: string, textoOriginal: string,
  opciones: { decisor?: Decisor; envios?: Envio[]; umbrales?: Umbrales } = {},
): Promise<Resultado> {
  const { texto, conteo } = ocultar(textoOriginal ?? "");
  const d = decidirRegla(texto);
  const res: Resultado = {
    derivacion_id: id,
    especialidad: d.especialidad,
    urgencia: d.urgencia,
    explicacion: explicar(texto, d),
    confianza: confianza(d),
    detalle: {
      etapa: "regla",
      motivo: d.motivo,
      criterios: d.cumplidos.map((c) => c.id),
      alarmas: [...new Set(d.alarmas.map((a) => a.criterio))],
      datos_ocultos: conteo,
    },
  };

  // Todo lo que la regla no deja como Urgente llega al modelo (nunca un texto vacío): lo no resuelto, para
  // resolverlo, y lo resuelto como Preferente o Regular, como segunda opinión que solo puede subir (brecha B3:
  // una alarma escrita con palabras que el diccionario no conoce, junto a un contexto que sí conoce).
  const pendiente = d.motivo !== "vacio" && d.urgencia !== "Urgente";
  if (!pendiente || !opciones.decisor) return puertaConfianza(res);

  const dec = opciones.decisor;
  try {
    const seguro = guardia(texto);
    opciones.envios?.push({ derivacion_id: id, decisor: dec.nombre, texto: seguro, enviado: true });
    const r = aplicarModelo(d, await dec.decidir(seguro), opciones.umbrales ?? umbralesPorDefecto);
    res.detalle.etapa = "modelo";
    if (r) {
      res.urgencia = r.urgencia;
      res.especialidad = r.especialidad;
      if (r.conf !== null) res.confianza = r.conf;
      else if (r.pEsp !== null) res.confianza = Math.round(Math.min(confianza({ ...d, confEspecialidad: 1 }), r.pEsp, 0.9) * 100) / 100;
      res.explicacion = explicarModelo(texto, d, r, dec.nombre);
      // D24, G1: sin criterio de la guía y sin descripción clínica (D25), el modelo no puede dejar un caso como
      // Regular (el lado del error caro). Un diagnóstico nombrado sí le permite afirmarlo.
      if (d.motivo === "sin_criterio" && r.urgencia === "Regular" && sinDescripcion(texto)) {
        res.urgencia = "Revisión humana";
        res.confianza = 0.3;
        res.explicacion = explicarRevision(texto, d, r, dec.nombre);
        res.detalle.revision = "G1";
      }
    }
  } catch (e) {
    res.detalle.etapa = "respaldo";
    res.detalle.error_modelo = e instanceof Error ? e.message : String(e);
    res.explicacion = explicar(texto, d, "[Respaldo: modelo sin respuesta] ");
  }
  return puertaConfianza(res);
}

// D24, G2: una propuesta Preferente o Regular con confianza baja pasa a revisión humana; una Urgente nunca se toca.
const RESPALDO = "[Respaldo: modelo sin respuesta] ";
function puertaConfianza(res: Resultado): Resultado {
  if ((res.urgencia !== "Preferente" && res.urgencia !== "Regular") || res.confianza >= 0.5) return res;
  const resp = res.explicacion.startsWith(RESPALDO) ? RESPALDO : "";
  const previa = res.explicacion.slice(resp.length);
  const conf = res.confianza.toFixed(2).replace(".", ",");
  res.explicacion = recortar(`${resp}Revisión humana (confianza ${conf}, especialidad sin evidencia clara); se proponía ${previa}`);
  res.urgencia = "Revisión humana";
  res.detalle.revision = "G2";
  return res;
}
