// La regla simple: la guía ejecutada sobre el texto ya oculto.
// Es la etapa 1 del embudo y también el respaldo cuando el modelo no responde (CA4).

import guia from "../../especificacion/guia.json" with { type: "json" };
import esp from "../../especificacion/especialidades.json" with { type: "json" };
import { compilar, oraciones, termino } from "./texto.ts";
import { alcances, estado, type Estado } from "./negacion.ts";

export type Urgencia = "Urgente" | "Preferente" | "Regular" | "Revisión humana";
export type Especialidad = (typeof esp.lista)[number];
export const ESPECIALIDADES = esp.lista as Especialidad[];

export interface Cita {
  texto: string; // subcadena exacta del texto oculto
  inicio: number;
  fin: number;
  estado: Estado;
}

export interface CriterioCumplido {
  id: string;
  nivel: "Urgente" | "Preferente" | "Regular";
  literal: string;
  especialidad?: Especialidad;
  citas: Cita[];
  oracion: string;
}

export type Motivo =
  | "criterio"            // se cumplió un criterio de la guía
  | "alarma"              // señal de alarma sin criterio Urgente completo
  | "sin_criterio"        // ningún criterio de la guía
  | "vacio";              // sin contenido

export interface DecisionRegla {
  urgencia: Urgencia;
  motivo: Motivo;
  criterio?: CriterioCumplido;      // el que decidió la urgencia
  cumplidos: CriterioCumplido[];
  alarmas: Array<{ criterio: string; cita: Cita }>;
  especialidad: Especialidad;
  fuenteEspecialidad: "derivar_a" | "criterio" | "lexico" | "ninguna";
  confEspecialidad: number;
  citaEspecialidad?: Cita;
  oracionPrincipal?: Cita;          // la oración con más vocabulario clínico
}

type Patron = { p: string; origen: string; negativa?: boolean };
type Criterio = { id: string; nivel: string; literal: string; especialidad?: string; grupos: Patron[][] };
const CRITERIOS = guia.criterios as Criterio[];
const ORDEN = { Urgente: 0, Preferente: 1, Regular: 2 } as const;

function cumple(s: string, base: number, c: Criterio): Cita[] | null {
  const als = alcances(s);
  const usados: Array<[number, number]> = [];
  const citas: Cita[] = [];
  for (const grupo of c.grupos) {
    let hallada: Cita | null = null;
    for (const pat of grupo) {
      for (const m of s.matchAll(termino(pat.p))) {
        const a = m.index ?? 0, b = a + m[0].length;
        if (!usados.every(([x, y]) => b <= x || a >= y)) continue;
        const est: Estado = pat.negativa ? "afirmado" : estado(s, a, als);
        if (est === "negado") continue;
        hallada = { texto: m[0], inicio: base + a, fin: base + b, estado: est };
        usados.push([a, b]);
        break;
      }
      if (hallada) break;
    }
    if (!hallada) return null;
    citas.push(hallada);
  }
  return citas;
}

function especialidad(texto: string, cumplidos: CriterioCumplido[]) {
  const der = compilar(esp.derivar_a.patron, "iu").exec(texto);
  if (der) {
    const destino = der[1].toLowerCase();
    const clave = Object.keys(esp.derivar_a.mapa).find((k) => destino.includes(k));
    const e = (clave ? (esp.derivar_a.mapa as Record<string, string>)[clave] : esp.derivar_a.otro) as Especialidad;
    const ini = der.index ?? 0;
    return { e, fuente: "derivar_a" as const, conf: 0.9, cita: { texto: der[0], inicio: ini, fin: ini + der[0].length, estado: "afirmado" as Estado } };
  }
  const fuerte = cumplidos.find((c) => c.especialidad && c.nivel !== "Regular");
  if (fuerte) return { e: fuerte.especialidad!, fuente: "criterio" as const, conf: 0.9, cita: fuerte.citas[0] };

  const puntaje = new Map<Especialidad, { p: number; cita?: Cita }>();
  for (const o of oraciones(texto)) {
    const als = alcances(o.texto);
    for (const [e, pats] of Object.entries(esp.terminos) as Array<[Especialidad, string[]]>) {
      for (const p of pats) {
        const m = termino(p, "iu").exec(o.texto);
        if (!m) continue;
        const est = estado(o.texto, m.index, als);
        const r = puntaje.get(e) ?? { p: 0 };
        r.p += est === "negado" ? 0.5 : 1;
        // La cita prefiere una mención afirmada: «sin vómitos» no explica bien una Gastroenterología (D24).
        if (!r.cita || (r.cita.estado === "negado" && est !== "negado"))
          r.cita = { texto: m[0], inicio: o.inicio + m.index, fin: o.inicio + m.index + m[0].length, estado: est };
        puntaje.set(e, r);
      }
    }
  }
  const orden = [...puntaje.entries()].sort((a, b) => b[1].p - a[1].p);
  if (!orden.length) return { e: "Otra" as Especialidad, fuente: "ninguna" as const, conf: 0.2, cita: undefined };
  const [p1, p2] = [orden[0][1].p, orden[1]?.[1].p ?? 0];
  const conf = Math.round((0.5 + 0.4 * (p1 - p2) / p1) * 100) / 100;
  return { e: orden[0][0], fuente: "lexico" as const, conf, cita: orden[0][1].cita };
}

function oracionPrincipal(texto: string): Cita | undefined {
  let mejor: { o: { texto: string; inicio: number }; n: number } | undefined;
  for (const o of oraciones(texto)) {
    if (/\[(?:CORREO|RUT|TELEFONO|NUMERO|NOMBRE)_\d+\]/.test(o.texto)) continue;
    let n = 0;
    for (const pats of Object.values(esp.terminos)) for (const p of pats) if (termino(p, "iu").test(o.texto)) n++;
    for (const c of CRITERIOS) for (const g of c.grupos) for (const p of g) if (termino(p.p, "iu").test(o.texto)) n++;
    if (n > 0 && (!mejor || n > mejor.n)) mejor = { o, n };
  }
  return mejor && { texto: mejor.o.texto, inicio: mejor.o.inicio, fin: mejor.o.inicio + mejor.o.texto.length, estado: "afirmado" };
}

export function decidirRegla(texto: string): DecisionRegla {
  const ors = oraciones(texto);
  const cumplidos: CriterioCumplido[] = [];
  for (const o of ors) {
    for (const c of CRITERIOS) {
      const citas = cumple(o.texto, o.inicio, c);
      if (citas) cumplidos.push({ id: c.id, nivel: c.nivel as CriterioCumplido["nivel"], literal: c.literal, especialidad: c.especialidad as Especialidad | undefined, citas, oracion: o.texto });
    }
  }
  cumplidos.sort((a, b) => ORDEN[a.nivel] - ORDEN[b.nivel]);

  const alarmas: DecisionRegla["alarmas"] = [];
  for (const o of ors) {
    const als = alcances(o.texto);
    for (const t of guia.senales_de_alarma.terminos) {
      for (const m of o.texto.matchAll(termino(t.p))) {
        const est = estado(o.texto, m.index ?? 0, als);
        if (est === "negado") continue;
        const ini = o.inicio + (m.index ?? 0);
        alarmas.push({ criterio: t.criterio, cita: { texto: m[0], inicio: ini, fin: ini + m[0].length, estado: est } });
      }
    }
  }

  const e = especialidad(texto, cumplidos);
  const base = {
    cumplidos, alarmas, especialidad: e.e, fuenteEspecialidad: e.fuente, confEspecialidad: e.conf,
    citaEspecialidad: e.cita, oracionPrincipal: oracionPrincipal(texto),
  };

  if (!texto.trim()) return { ...base, urgencia: "Revisión humana", motivo: "vacio" };
  const urgente = cumplidos.find((c) => c.nivel === "Urgente");
  if (urgente) return { ...base, urgencia: "Urgente", motivo: "criterio", criterio: urgente };
  if (alarmas.length) return { ...base, urgencia: "Revisión humana", motivo: "alarma" };
  const otro = cumplidos[0];
  if (otro) return { ...base, urgencia: otro.nivel, motivo: "criterio", criterio: otro };
  return { ...base, urgencia: "Revisión humana", motivo: "sin_criterio" };
}
