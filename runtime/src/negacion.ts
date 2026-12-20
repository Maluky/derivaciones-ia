// Detector de negación propio (no hay reglas en español en negspaCy/medspaCy).
// Alcance: desde el disparador hasta la puntuación o un conector que abre otra idea.
// Ante la duda el término queda «incierto», que para la seguridad cuenta como afirmado.

import { compilar } from "./texto.ts";

export type Estado = "afirmado" | "negado" | "incierto";

export const DISPARADOR = "\\b(?:sin|ni|no|nunca|jam[aá]s|niega|descarta|ausencia de|negativo para)\\b";
const FIN = "[,;.:]|\\b(?:pero|aunque|con|salvo|excepto|que)\\b";
const COORDINACION = "\\b(?:y|o)\\b";

export interface Alcance {
  inicio: number; // después del disparador
  fin: number;
}

export function alcances(s: string): Alcance[] {
  const out: Alcance[] = [];
  for (const m of s.matchAll(compilar(DISPARADOR))) {
    const ini = (m.index ?? 0) + m[0].length;
    if (out.length && ini <= out[out.length - 1].fin) continue; // «sin X ni Y»: un solo alcance
    const fin = compilar(FIN);
    fin.lastIndex = ini;
    const f = fin.exec(s);
    out.push({ inicio: ini, fin: f ? f.index : s.length });
  }
  return out;
}

export function estado(s: string, pos: number, als: Alcance[] = alcances(s)): Estado {
  const a = als.find((x) => x.inicio <= pos && pos < x.fin);
  if (!a) return "afirmado";
  // «sin fiebre y dolor de pecho»: no se sabe si la negación alcanza al segundo término.
  return compilar(COORDINACION, "iu").test(s.slice(a.inicio, pos)) ? "incierto" : "negado";
}
