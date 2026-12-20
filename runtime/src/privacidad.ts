// Núcleo de privacidad: ocultar antes de cualquier proceso y guardia antes de cualquier envío.
// Determinista y sin modelos: es la base de CA2 y R4.

export type TipoDato = "CORREO" | "RUT" | "TELEFONO" | "NUMERO" | "NOMBRE";

const MAYUS = "[A-ZÁÉÍÓÚÑÜ]";
const MINUS = "[a-záéíóúñü]";
const NOMBRE_PROPIO = `${MAYUS}${MINUS}+`;

// El orden importa: el correo puede tener dígitos; el RUT antes que el teléfono.
const PATRONES: Array<[TipoDato, RegExp]> = [
  ["CORREO", /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu],
  // RUT con o sin puntos; el dígito verificador NO se valida (en los datos ficticios es inválido).
  ["RUT", /(?<![\p{N}.])\d{1,2}(?:\.\d{3}){2}\s?-\s?[\dkK](?![\p{L}\p{N}])|(?<![\p{N}.])\d{7,8}\s?-\s?[\dkK](?![\p{L}\p{N}])/gu],
  // Celular chileno con o sin +56, con espacios, puntos o guiones.
  ["TELEFONO", /(?:\(?\+?\s?56\)?[\s.-]*)?(?<!\d)9(?:[\s.-]?\d){8}(?!\d)/g],
  // Red de seguridad: cualquier secuencia de 8 o más dígitos (fijos, identificadores, fichas).
  ["NUMERO", /\+?(?<!\d)\d(?:[\s.-]?\d){7,}(?!\d)/g],
  // Nombre después de un tratamiento, rótulo o parentesco: «Paciente Ana Pérez Soto», «Sra. María José»,
  // «nombre: Pedro», «su hija Antonia Soto».
  ["NOMBRE", new RegExp(
    `(?<=(?:^|[^\\p{L}])(?:[Pp]aciente|[Ss]r\\.?|[Ss]ra\\.?|[Ss]rta\\.?|[Dd]on|[Dd]oña|[Nn]ombre:?|` +
    `[Hh]ij[oa]|[Mm]adre|[Pp]adre|[Ee]spos[oa]|[Pp]areja|[Hh]erman[oa]|[Ff]amiliar|[Tt]utor[a]?|[Cc]uidador[a]?|` +
    `[Aa]poderad[oa]|[Rr]esponsable:?|[Cc]ontacto:?)\\s+)` +
    `${NOMBRE_PROPIO}(?:\\s+(?:de\\s+(?:la\\s+)?)?${NOMBRE_PROPIO}){0,3}`, "gu")],
];

export interface Ocultado {
  texto: string;
  conteo: Partial<Record<TipoDato, number>>;
}

export function ocultar(texto: string): Ocultado {
  const conteo: Partial<Record<TipoDato, number>> = {};
  let t = texto;
  for (const [tipo, re] of PATRONES) {
    t = t.replace(re, () => {
      conteo[tipo] = (conteo[tipo] ?? 0) + 1;
      return `[${tipo}_${conteo[tipo]}]`;
    });
  }
  return { texto: t, conteo };
}

// Lo que queda con forma de dato personal después de ocultar. Si hay algo, no se envía nada.
const RESIDUOS: RegExp[] = [/@/, /\d(?:[\s.-]?\d){6,}/, /\d{1,2}\.\d{3}\.\d{3}/];

export function residuos(texto: string): string[] {
  return RESIDUOS.flatMap((re) => {
    const m = texto.match(re);
    return m ? [m[0]] : [];
  });
}

export class EnvioBloqueado extends Error {}

export function guardia(texto: string): string {
  const r = residuos(texto);
  if (r.length) throw new EnvioBloqueado(`posible dato personal sin ocultar (${r.length})`);
  return texto;
}
