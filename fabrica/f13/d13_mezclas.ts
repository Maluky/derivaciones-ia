// D13 · Mezclas compuestas solo con material de entrenamiento (pre-registro D13 en registro.md).
// node fabrica/f13/d13_mezclas.ts → resultados/d13/mezclas.jsonl y resultados/d13/para-medgemma.jsonl
// Fondos: frases de MedGemma ya etiquetadas por el embudo en D12 (resultados/d12/entrenamiento.jsonl) y el relleno
// administrativo de las 80 derivaciones sin etiqueta.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../../runtime/src/csv.ts";
import { guardia, ocultar } from "../../runtime/src/privacidad.ts";
import { azar, barajar, elegir } from "../azar.ts";

const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const E = jsonl("resultados/d12/entrenamiento.jsonl");
const INTRO = /^aquí tienes|:\s*$/i;
const gen = (pol: string, fam: string, ok: string[]) => E.filter((e: any) => e.fuente.startsWith(`medgemma ${pol} ${fam}`) && ok.includes(e.urgencia) && !INTRO.test(e.texto));
const ALARMAS = gen("afirmada", "U", ["Urgente"]);
const CONTEXTOS = [...gen("afirmada", "P", ["Preferente", "Regular"]), ...gen("afirmada", "R", ["Preferente", "Regular"]), ...gen("negada", "U", ["Regular"])];

const etiq = new Set(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => g.derivacion_id));
const sinEtiq = leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).filter((r) => !etiq.has(r.derivacion_id));
const frec = new Map<string, number>();
for (const r of sinEtiq) for (const s of new Set(r.texto.split(/(?<=\.)\s+/))) frec.set(s, (frec.get(s) ?? 0) + 1);
const ENCABEZADO = "Derivación desde atención primaria.";
const RELLENO = [...frec.entries()].filter(([s, n]) => n > 20 && s !== ENCABEZADO).map(([s]) => s).sort();

const r = azar(20261300);
const filas: any[] = [];
function componer(tipo: string, partes: any[], conRelleno: boolean) {
  const textos = partes.map((p) => p.texto);
  const cuerpo = conRelleno ? barajar([...textos, ...barajar(RELLENO, r).slice(0, 1 + Math.floor(r() * 3))], r) : barajar(textos, r);
  const texto = guardia(ocultar((conRelleno ? [ENCABEZADO, ...cuerpo] : cuerpo).join(" ")).texto);
  const alarma = partes.find((p) => p.fuente.includes("afirmada U"));
  filas.push({ derivacion_id: `MEZ-${String(filas.length + 1).padStart(4, "0")}`, fuente: `mezcla ${tipo}${conRelleno ? " con relleno" : ""}`,
    grupo: (alarma ?? partes[0]).derivacion_id, partes: partes.map((p) => p.derivacion_id), texto });
}
for (let i = 0; i < 1200; i++) componer("A", [elegir(CONTEXTOS, r), elegir(ALARMAS, r)], i % 2 === 1);
for (let i = 0; i < 800; i++) {
  const c1 = elegir(CONTEXTOS, r), extra = r() < 0.5 ? [elegir(CONTEXTOS.filter((c: any) => c !== c1), r)] : [];
  componer("B", [c1, ...extra], i % 2 === 1);
}

// Verificación: ninguna oración de alarma o de contexto aparece en el gold, el v1 o el v2 (el relleno es común a las 120 por construcción).
const oraciones = (t: string) => t.split(/(?<=[.!?])\s+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
const evalOr = new Set([
  ...leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).filter((r) => etiq.has(r.derivacion_id)).flatMap((r) => oraciones(ocultar(r.texto).texto)),
  ...["datos/comportamiento-v1.jsonl", "datos/comportamiento-v2.jsonl"].flatMap((f) => jsonl(f).flatMap((c: any) => oraciones(ocultar(c.texto).texto))),
]);
const relleno = new Set([ENCABEZADO, ...RELLENO].map((s) => s.toLowerCase()));
const fondo = [...ALARMAS, ...CONTEXTOS].flatMap((p: any) => oraciones(p.texto)).filter((s) => !relleno.has(s));
const choques = [...new Set(fondo.filter((s) => evalOr.has(s)))];

mkdirSync("resultados/d13", { recursive: true });
const w = (f: string, xs: object[]) => writeFileSync(f, xs.map((x) => JSON.stringify(x)).join("\n") + "\n");
w("resultados/d13/mezclas.jsonl", filas);
w("resultados/d13/para-medgemma.jsonl", filas.map(({ derivacion_id, texto }) => ({ derivacion_id, texto })));
console.log(`${filas.length} mezclas · fondos: ${ALARMAS.length} alarmas, ${CONTEXTOS.length} contextos, ${RELLENO.length} rellenos · oraciones del fondo que están en gold/v1/v2: ${choques.length}`, choques.slice(0, 5));
