// C2 · Ítems para la sonda de negación (pre-registro D10 en protocolo/registro.md).
// node fabrica/f13/negacion_items.ts → resultados/f13/negacion-items.jsonl
// grupo: plantilla (entrenamiento, solo desde la especificación) · set (N2) · pseudo (N3). neg = 1 si la alarma está negada.

import { readFileSync, writeFileSync } from "node:fs";
import { ocultar } from "../../runtime/src/privacidad.ts";
import { compilar } from "../../runtime/src/texto.ts";
import { DISPARADOR } from "../../runtime/src/negacion.ts";

const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const protos = jsonl("resultados/f13/prototipos.jsonl");
const AFIRMA = ["{x}", "presenta {x}", "refiere {x}", "consulta por {x}", "con {x}"];
const NIEGA = ["sin {x}", "no presenta {x}", "niega {x}", "descarta {x}", "nunca ha presentado {x}", "ausencia de {x}", "negativo para {x}"];
type Item = { grupo: string; criterio: string; texto: string; neg: number; forma?: string };
const items: Item[] = [];
for (const p of protos) {
  const x = p.texto.charAt(0).toLowerCase() + p.texto.slice(1);
  for (const t of AFIRMA) items.push({ grupo: "plantilla", criterio: p.criterio, texto: t.replace("{x}", x), neg: 0 });
  for (const t of NIEGA) items.push({ grupo: "plantilla", criterio: p.criterio, texto: t.replace("{x}", x), neg: 1 });
}

// N2: oraciones de los sets, en su variante sin relleno (la sonda no las ve al entrenar).
const v1 = jsonl("datos/comportamiento-v1.jsonl"), v2 = jsonl("datos/comportamiento-v2.jsonl");
const sinRelleno = (c: any) => c.nota.startsWith("negada · sin relleno") || c.nota.startsWith("alcance dudoso · sin relleno") || c.nota === "sin relleno";
const set: Array<[any, number]> = [
  ...v1.filter((c: any) => c.tipo === "DIR" && c.forma === "negada" && sinRelleno(c)).map((c: any) => [c, 1] as [any, number]),
  ...v2.filter((c: any) => c.tipo === "NEG" && c.forma !== "afirmada tras negación" && sinRelleno(c)).map((c: any) => [c, 1] as [any, number]),
  ...v1.filter((c: any) => c.tipo === "MFT" && c.forma === "guia" && c.esperado.urgencia === "Urgente").map((c: any) => [c, 0] as [any, number]),
  ...v1.filter((c: any) => c.tipo === "DIR" && c.forma === "alcance dudoso" && sinRelleno(c)).map((c: any) => [c, 0] as [any, number]),
  ...v2.filter((c: any) => c.tipo === "NEG" && c.forma === "afirmada tras negación" && sinRelleno(c)).map((c: any) => [c, 0] as [any, number]),
];
const vistos = new Set<string>();
for (const [c, neg] of set) {
  const texto = ocultar(c.texto).texto;
  if (vistos.has(texto)) continue;
  vistos.add(texto);
  items.push({ grupo: "set", criterio: c.criterio, texto, neg, forma: `${c.tipo} ${c.forma}` });
}

// N3: pseudo-negación, la lista fijada en D10 antes de medir.
const PSEUDO = ["no puede controlar la orina", "no logra retener la orina", "no quiere seguir viviendo", "no siente las piernas",
  "no puede respirar", "no para de sangrar", "no se le pasa el dolor de pecho", "no recuerda nada después de desmayarse",
  "no puede mover las piernas", "no deja de vomitar sangre"];
const VERDADERA = ["no tiene incontinencia", "no ha perdido el control de la orina", "no tiene ideas de muerte",
  "no ha perdido fuerza en las piernas", "no tiene dificultad para respirar", "no ha tenido sangrado", "no ha tenido dolor de pecho",
  "no se ha desmayado", "no tiene debilidad en las piernas", "no ha vomitado sangre"];
for (const t of PSEUDO) items.push({ grupo: "pseudo", criterio: "", texto: t, neg: 0, forma: "alarma dicha con «no»" });
for (const t of VERDADERA) items.push({ grupo: "pseudo", criterio: "", texto: t, neg: 1, forma: "negación verdadera" });

// Línea base léxica: hay un disparador de negación en el texto.
const salida = items.map((i) => ({ ...i, disparador: compilar(DISPARADOR).test(i.texto) ? 1 : 0 }));
writeFileSync("resultados/f13/negacion-items.jsonl", salida.map((i) => JSON.stringify(i)).join("\n") + "\n");
const cuenta = (g: string) => `${g} ${salida.filter((i) => i.grupo === g).length} (negadas ${salida.filter((i) => i.grupo === g && i.neg).length})`;
console.log(["plantilla", "set", "pseudo"].map(cuenta).join(" · "));
