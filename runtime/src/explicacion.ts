// Explicación armada con citas verificadas (no la redacta un modelo). ≤ 30 palabras por construcción.

import type { Cita, DecisionRegla } from "./politica.ts";
import { oraciones, palabras, recortarPalabras } from "./texto.ts";

export const MAX_PALABRAS = 30;

// La cita se amplía al tramo entre la primera y la última coincidencia si es corto: «Vómitos con sangre».
function tramo(texto: string, citas: Cita[], max = 8): string {
  const a = Math.min(...citas.map((c) => c.inicio));
  const b = Math.max(...citas.map((c) => c.fin));
  const t = texto.slice(a, b);
  return palabras(t) <= max && !/[.;]/.test(t) ? t : citas.map((c) => c.texto).join("» + «");
}

function citaRespaldo(texto: string): string | undefined {
  const larga = oraciones(texto)
    .filter((o) => !/\[(?:CORREO|RUT|TELEFONO|NUMERO|NOMBRE)_\d+\]/.test(o.texto))
    .sort((x, y) => y.texto.length - x.texto.length)[0];
  return larga && recortarPalabras(larga.texto.replace(/[.!?]+$/, ""), 8);
}

export function explicar(texto: string, d: DecisionRegla, prefijo = ""): string {
  const negada = d.citaEspecialidad?.estado === "negado" ? " (mención negada)" : "";
  const espec = d.citaEspecialidad && d.fuenteEspecialidad !== "criterio"
    ? ` ${d.especialidad} por «${recortarPalabras(d.citaEspecialidad.texto, 5)}»${negada}.` : "";
  let cuerpo: string;
  if (d.motivo === "vacio") {
    cuerpo = "Revisión humana: texto vacío o sin contenido clínico.";
  } else if (d.motivo === "criterio" && d.criterio) {
    cuerpo = `${d.urgencia} (guía ${d.criterio.id}: ${d.criterio.literal}): «${tramo(texto, d.criterio.citas)}».${espec}`;
  } else if (d.motivo === "alarma") {
    const crit = [...new Set(d.alarmas.map((a) => a.criterio))].join(", ");
    const cita = d.alarmas[0].cita;
    const dudosa = d.alarmas.some((a) => a.cita.estado === "incierto") ? " (negación dudosa)" : "";
    cuerpo = `Revisión humana: posible alarma «${cita.texto}»${dudosa} sin criterio completo de la guía (${crit}).`;
  } else {
    const c = d.oracionPrincipal ? recortarPalabras(d.oracionPrincipal.texto.replace(/[.!?]+$/, ""), 8) : citaRespaldo(texto);
    cuerpo = c ? `Revisión humana: ningún criterio de la guía; texto: «${c}».` : "Revisión humana: ningún criterio de la guía.";
  }
  let out = (prefijo + cuerpo).trim();
  if (palabras(out) > MAX_PALABRAS) out = (prefijo + cuerpo.replace(espec, "")).trim();
  if (palabras(out) > MAX_PALABRAS) out = recortarPalabras(out, MAX_PALABRAS - 1) + "…»";
  return out;
}

// Explicación cuando decide el modelo (antes se concatenaba con la de la regla y se contradecía: brecha B1).
// El modelo no entrega citas en el modo decisión: se cita la evidencia que vio la regla y se pide revisar el resto.
export function explicarModelo(
  texto: string, d: DecisionRegla,
  r: { urgencia: string; especialidad: string; p: number | null }, modelo: string,
): string {
  const p = r.p === null ? "" : `, p = ${r.p.toFixed(2).replace(".", ",")}`;
  const espec = r.especialidad !== d.especialidad ? ` Especialidad ${r.especialidad} según el modelo.` : "";
  let cuerpo: string;
  if (r.urgencia === d.urgencia) {
    // Solo cambió la especialidad: la urgencia sigue siendo la de la regla.
    cuerpo = explicar(texto, d).replace(/\s*(?:Salud mental|\S+) por «[^»]*»(?: \(mención negada\))?\.$/, "") + espec;
  } else if (d.motivo === "criterio" && d.criterio) {
    cuerpo = `${r.urgencia} por segunda opinión (${modelo}${p}): la regla vio «${tramo(texto, d.criterio.citas)}» (${d.criterio.id}), pero el texto sugiere más. Revisar.${espec}`;
  } else if (d.motivo === "alarma") {
    cuerpo = `${r.urgencia} (${modelo}${p}): posible alarma «${d.alarmas[0].cita.texto}» sin criterio completo de la guía.${espec}`;
  } else {
    const c = d.oracionPrincipal ? recortarPalabras(d.oracionPrincipal.texto.replace(/[.!?]+$/, ""), 8) : citaRespaldo(texto);
    cuerpo = c ? `${r.urgencia} (${modelo}${p}); la guía no tiene criterio para «${c}».${espec}` : `${r.urgencia} (${modelo}${p}); la guía no tiene criterio para este texto.${espec}`;
  }
  let out = cuerpo.trim();
  if (palabras(out) > MAX_PALABRAS) out = out.replace(espec, "").trim();
  if (palabras(out) > MAX_PALABRAS) out = recortarPalabras(out, MAX_PALABRAS - 1) + "…»";
  return out;
}

// D24, G1: el modelo resolvería como Regular algo para lo que la guía no tiene criterio. Se pide revisión y se dice
// qué proponía, para que el médico revisor vea por qué.
export function explicarRevision(texto: string, d: DecisionRegla, r: { p: number | null }, modelo: string): string {
  const p = r.p === null ? "" : ` (p = ${r.p.toFixed(2).replace(".", ",")})`;
  const c = d.oracionPrincipal ? recortarPalabras(d.oracionPrincipal.texto.split(/[;:]/)[0].replace(/[.!?,]+$/, ""), 8).replace(/[,]$/, "") : citaRespaldo(texto);
  return recortar(c
    ? `Revisión humana: «${c}» no describe el hallazgo y la guía no tiene criterio; ${modelo} proponía Regular${p}. Confirmar prioridad.`
    : `Revisión humana: el texto no describe un motivo y la guía no tiene criterio; ${modelo} proponía Regular${p}. Confirmar prioridad.`);
}

export function recortar(out: string): string {
  if (palabras(out) <= MAX_PALABRAS) return out;
  const r = recortarPalabras(out, MAX_PALABRAS - 1);
  return (r.split("«").length > r.split("»").length ? r + "…»" : r + "…");
}

// Para los tests: cada «…» de la explicación es una subcadena del texto (o una unión con « + »).
export function citasDe(explicacion: string): string[] {
  return [...explicacion.matchAll(/«([^»]*)»/g)].flatMap((m) => m[1].replace(/…$/, "").split("» + «"));
}
