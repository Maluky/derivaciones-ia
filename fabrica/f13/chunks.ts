// F13 · Chunks y prototipos (fabrica.md, F13; pre-registro D9 en protocolo/registro.md).
// node fabrica/f13/chunks.ts → resultados/f13/chunks.jsonl y resultados/f13/prototipos.jsonl
//
// Chunks: texto oculto → oraciones → cláusulas (por ; , : y antes de conectores) → ventanas de 1 a 3 cláusulas
// seguidas (pueden cruzar oraciones, para alarmas repartidas). Lo negado (disparador + alcance) se quita ANTES de
// vectorizar; si el alcance tiene «y/o» (negación incierta), se quita solo hasta la coordinación.
// Prototipos: generados solo desde especificacion/guia.json (congelado antes del set v2), sin frases escritas a mano:
// el literal de cada criterio y las combinaciones de sus términos (un término por grupo, unidos con «con» / «y»).
// Un patrón se vuelve texto con su coincidencia más frecuente en la muestra (120 derivaciones + la guía); si no
// aparece, se le quitan los operadores, y si eso deja una raíz cortada (\w*, \w+), se descarta.

import { readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../../runtime/src/csv.ts";
import { ocultar } from "../../runtime/src/privacidad.ts";
import { alcances, DISPARADOR } from "../../runtime/src/negacion.ts";
import { compilar, oraciones, termino } from "../../runtime/src/texto.ts";
import guia from "../../especificacion/guia.json" with { type: "json" };

const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const etiq = new Set(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => g.derivacion_id));
const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));

// Relleno administrativo, solo para medir (AUC por chunk): la misma definición que fabrica/comportamiento.ts.
const frec = new Map<string, number>();
for (const r of der) for (const s of new Set(r.texto.split(/(?<=\.)\s+/))) frec.set(s, (frec.get(s) ?? 0) + 1);
const RELLENO = new Set([...frec.entries()].filter(([s, n]) => n > 20 && s !== "Derivación desde atención primaria.").map(([s]) => s));
for (const s of [ // RELLENO_NUEVO de fabrica/comportamiento.ts (copia literal)
  "Paciente acude acompañado de un familiar.", "Se entrega copia de la interconsulta al paciente.", "Previsión de salud al día.",
  "Antecedentes quirúrgicos sin relevancia para esta consulta.", "Se solicita evaluación por especialista según disponibilidad.",
  "Refiere buena adherencia a las indicaciones generales.", "Sin otros comentarios del equipo tratante.",
  "Documento generado en el sistema de registro clínico."]) RELLENO.add(s);

const CORTE = /[;,:]|(?=\b(?:y|pero|aunque|con|porque|cuando|mientras|además|que)\b)/giu;
const COORD = /\b(?:y|o)\b/iu;

function negados(t: string): Array<[number, number]> {
  const als = alcances(t), out: Array<[number, number]> = [];
  for (const m of t.matchAll(compilar(DISPARADOR))) {
    const a = als.find((x) => x.inicio === (m.index ?? 0) + m[0].length);
    if (!a) continue;
    const c = COORD.exec(t.slice(a.inicio, a.fin));
    out.push([m.index ?? 0, c ? a.inicio + c.index : a.fin]);
  }
  return out;
}

export function trocear(texto: string) {
  const t = ocultar(texto).texto, neg = negados(t);
  const clausulas: Array<{ ini: number; fin: number; relleno: boolean }> = [];
  for (const o of oraciones(t)) {
    const relleno = RELLENO.has(o.texto);
    const cortes = [0, ...[...o.texto.matchAll(CORTE)].map((m) => m.index ?? 0), o.texto.length];
    for (let i = 0; i + 1 < cortes.length; i++) {
      const a = o.inicio + cortes[i], b = o.inicio + cortes[i + 1];
      if (/\p{L}{2}/u.test(t.slice(a, b))) clausulas.push({ ini: a, fin: b, relleno });
    }
  }
  const chunks: Array<{ texto: string; crudo: string; relleno: boolean; n: number }> = [];
  const limpiar = (x: string) => x.replace(/\s+/gu, " ").replace(/\s+([.,;:])/gu, "$1").replace(/[,;:]+(?=[.,;:])/gu, "")
    .replace(/^[\s.,;:]+|[\s,;:]+$/gu, "");
  for (let i = 0; i < clausulas.length; i++) for (let n = 1; n <= 3 && i + n <= clausulas.length; n++) {
    const a = clausulas[i].ini, b = clausulas[i + n - 1].fin;
    let s = "";
    for (let k = a; k < b; k++) if (!neg.some(([x, y]) => k >= x && k < y)) s += t[k];
    s = limpiar(s);
    // crudo: la misma ventana sin borrar lo negado (C2, D10). Si lo negado borra todo, texto queda vacío.
    chunks.push({ texto: /\p{L}{2}/u.test(s) ? s : "", crudo: limpiar(t.slice(a, b)), relleno: clausulas.slice(i, i + n).every((c) => c.relleno), n });
  }
  // Ventanas repetidas (mismo texto) se dejan una vez.
  const vistos = new Set<string>();
  return chunks.filter((c) => (vistos.has(c.texto + "\u0000" + c.crudo) ? false : (vistos.add(c.texto + "\u0000" + c.crudo), true)));
}

// ---- Prototipos
const muestra = [...der.map((r) => r.texto), readFileSync("datos/guia_urgencia.md", "utf8")].join("\n").toLowerCase();
function enTexto(p: string): string | null {
  const cuenta = new Map<string, number>();
  for (const m of muestra.matchAll(termino(p))) cuenta.set(m[0], (cuenta.get(m[0]) ?? 0) + 1);
  if (cuenta.size) return [...cuenta.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
  if (/\\w[*+]/.test(p.replace(/\\s\+\\w\+\\s\+/g, " "))) return null;
  const s = p.replace(/\\s\+\\w\+\\s\+/g, " ").replace(/\\b/g, "").replace(/\\s\+?/g, " ")
    .replace(/\(\?:([^|)]*)(?:\|[^)]*)?\)\?/g, "").replace(/\(\?:([^|)]*)(?:\|[^)]*)?\)/g, "$1")
    .replace(/\[(.)[^\]]*\]/g, "$1").replace(/(.)\?/g, "").replace(/\s+/g, " ").trim();
  return /[\\()[\]|*+?]/.test(s) ? null : s;
}
const prototipos: Array<{ criterio: string; nivel: string; texto: string; origen: string }> = [];
const descartados: string[] = [];
for (const c of guia.criterios as any[]) {
  prototipos.push({ criterio: c.id, nivel: c.nivel, texto: c.literal, origen: "literal" });
  const grupos = c.grupos.map((g: any[]) => g.map((x) => {
    const s = enTexto(x.p);
    if (!s) descartados.push(`${c.id}: ${x.p}`);
    return s;
  }).filter((s: string | null): s is string => !!s));
  const combos = grupos.reduce((acc: string[][], g: string[]) => acc.flatMap((a) => g.map((x) => [...a, x])), [[]]);
  const unir = (xs: string[]) => (xs.length < 3 ? xs.join(" con ") : `${xs[0]} con ${xs.slice(1, -1).join(", ")} y ${xs.at(-1)}`);
  for (const xs of combos.filter((xs: string[]) => new Set(xs.map((x) => x.toLowerCase())).size === xs.length)) {
    const texto = unir(xs);
    if (!prototipos.some((p) => p.criterio === c.id && p.texto.toLowerCase() === texto.toLowerCase()))
      prototipos.push({ criterio: c.id, nivel: c.nivel, texto, origen: "combinacion" });
  }
}

// ---- Casos
type Fila = { conjunto: string; id: string; etiquetada: boolean; chunks: ReturnType<typeof trocear> };
const filas: Fila[] = [
  ...der.map((r) => ({ conjunto: "derivaciones", id: r.derivacion_id, etiquetada: etiq.has(r.derivacion_id), chunks: trocear(r.texto) })),
  ...jsonl("datos/comportamiento-v1.jsonl").map((c: any) => ({ conjunto: "v1", id: c.id, etiquetada: true, chunks: trocear(c.texto) })),
  ...jsonl("datos/comportamiento-v2.jsonl").map((c: any) => ({ conjunto: "v2", id: c.id, etiquetada: true, chunks: trocear(c.texto) })),
];
writeFileSync("resultados/f13/chunks.jsonl", filas.map((f) => JSON.stringify(f)).join("\n") + "\n");
writeFileSync("resultados/f13/prototipos.jsonl", prototipos.map((p) => JSON.stringify(p)).join("\n") + "\n");
const n = filas.reduce((a, f) => a + f.chunks.length, 0);
console.log(`${filas.length} casos, ${n} chunks (${(n / filas.length).toFixed(1)} por caso), ${prototipos.length} prototipos; ` +
  `descartados ${descartados.length}: ${descartados.join(" · ")}`);
