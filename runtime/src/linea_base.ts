// Regla ingenua de palabras clave, sin negación ni combinaciones de la guía. Solo para comparar
// (ablación): muestra cuánto aporta la negación y la estructura de la guía.

import guia from "../../especificacion/guia.json" with { type: "json" };
import esp from "../../especificacion/especialidades.json" with { type: "json" };
import { termino } from "./texto.ts";
import type { Especialidad, Urgencia } from "./politica.ts";

const hay = (t: string, ps: string[]) => ps.some((p) => termino(p, "iu").test(t));
const URGENTES = guia.senales_de_alarma.terminos.map((x) => x.p);
const PREFERENTES = guia.criterios.filter((c) => c.nivel === "Preferente").map((c) => c.grupos[0].map((g) => g.p)).flat();

export function reglaIngenua(texto: string): { urgencia: Urgencia; especialidad: Especialidad } {
  const urgencia: Urgencia = hay(texto, URGENTES) ? "Urgente" : hay(texto, PREFERENTES) ? "Preferente" : "Regular";
  let mejor: [Especialidad, number] = ["Otra", 0];
  for (const [e, ps] of Object.entries(esp.terminos) as Array<[Especialidad, string[]]>) {
    const n = ps.filter((p) => termino(p, "iu").test(texto)).length;
    if (n > mejor[1]) mejor = [e, n];
  }
  return { urgencia, especialidad: mejor[0] };
}
