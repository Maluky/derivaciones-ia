// Utilidades de texto: oraciones con su posición y expresiones regulares con letras acentuadas.

export interface Oracion {
  texto: string;
  inicio: number; // posición en el texto completo
}

export function oraciones(t: string): Oracion[] {
  const out: Oracion[] = [];
  const re = /[^.!?]+(?:[.!?]+|$)/g;
  for (const m of t.matchAll(re)) {
    const crudo = m[0];
    const recorte = crudo.trimStart();
    const texto = recorte.trimEnd();
    if (texto) out.push({ texto, inicio: (m.index ?? 0) + (crudo.length - recorte.length) });
  }
  return out;
}

// En JS, \b y \w solo conocen ASCII: «ánimo» o «desmayó» romperían los límites de palabra.
const LETRA = "[\\p{L}\\p{N}_]";
const LIMITE = `(?:(?<!${LETRA})(?=${LETRA})|(?<=${LETRA})(?!${LETRA}))`;

const cache = new Map<string, RegExp>();
export function compilar(patron: string, flags = "giu"): RegExp {
  const clave = flags + "\u0000" + patron;
  let re = cache.get(clave);
  if (!re) {
    re = new RegExp(patron.replaceAll("\\b", LIMITE).replaceAll("\\w", LETRA), flags);
    cache.set(clave, re);
  }
  re.lastIndex = 0;
  return re;
}

export function palabras(t: string): number {
  return t.trim() ? t.trim().split(/\s+/).length : 0;
}

export function recortarPalabras(t: string, max: number): string {
  const ps = t.trim().split(/\s+/);
  return ps.length <= max ? t.trim() : ps.slice(0, max).join(" ");
}

// Todo término de la especificación empieza en inicio de palabra («visión» no debe calzar en «Previsión»).
export function termino(patron: string, flags = "giu"): RegExp {
  return compilar(`\\b(?:${patron})`, flags);
}
