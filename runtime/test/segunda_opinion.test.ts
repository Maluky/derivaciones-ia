// A2: segunda opinión que solo sube (brecha B3) y explicación coherente de la etapa de modelo (brecha B1).

import { test } from "node:test";
import assert from "node:assert/strict";
import { clasificar, type Decisor, type Envio } from "../src/sistema.ts";
import { citasDe } from "../src/explicacion.ts";
import { ocultar } from "../src/privacidad.ts";
import { palabras } from "../src/texto.ts";

const fijo = (u: Record<string, number>, e: Record<string, number> = {}): Decisor =>
  ({ nombre: "fijo", decidir: async () => ({ urgencia: u, especialidad: e }) });
const MEZCLA = "Control anual de colon irritable estable. Desde ayer heces negras y palidez.";

test("B3: una alarma con palabras nuevas junto a un contexto Regular llega al modelo y puede subir a Urgente", async () => {
  const envios: Envio[] = [];
  const r = await clasificar("m", MEZCLA, { decisor: fijo({ Urgente: 0.99 }, { "Gastroenterología": 0.95 }), envios });
  assert.equal(envios.length, 1);
  assert.equal(r.urgencia, "Urgente");
  assert.equal(r.especialidad, "Gastroenterología");
  assert.equal(r.detalle.etapa, "modelo");
});

test("Solo sube: un modelo que dice Regular no baja un Preferente de la regla", async () => {
  const r = await clasificar("p", "Dolor de rodilla persistente que no mejora con analgésicos.", { decisor: fijo({ Regular: 0.99 }) });
  assert.equal(r.urgencia, "Preferente");
});

test("Solo sube: un Regular de la regla puede subir a Preferente, nunca al revés", async () => {
  const sube = await clasificar("r", "Acné leve en la cara.", { decisor: fijo({ Preferente: 0.9 }) });
  assert.equal(sube.urgencia, "Preferente");
  const queda = await clasificar("r", "Acné leve en la cara.", { decisor: fijo({ Preferente: 0.3, Regular: 0.7 }) });
  assert.equal(queda.urgencia, "Regular");
});

test("Lo que la regla deja como Urgente no se envía al modelo", async () => {
  const envios: Envio[] = [];
  await clasificar("u", "Vómitos con sangre y dolor abdominal intenso desde anoche.", { decisor: fijo({ Regular: 1 }), envios });
  assert.equal(envios.length, 0);
});

test("B1: la explicación del modelo no se contradice, cita el texto y tiene ≤ 30 palabras", async () => {
  const casos: Array<[string, Decisor]> = [
    [MEZCLA, fijo({ Urgente: 0.99 }, { "Gastroenterología": 0.95 })],
    ["Dolor de rodilla con bloqueo al caminar desde hace un mes.", fijo({ Preferente: 0.9 })],
    ["Dolor torácico desde ayer.", fijo({ Urgente: 0.5 }, { "Cardiología": 0.9 })],
    ["Solicita certificado de aptitud para actividad física, sin síntomas.", fijo({ Regular: 0.95 }, { "Cardiología": 0.9 })],
  ];
  for (const [t, d] of casos) {
    const r = await clasificar("x", t, { decisor: d });
    assert.ok(!/Revisión humana/.test(r.explicacion) || r.urgencia === "Revisión humana", r.explicacion);
    assert.ok(r.explicacion.startsWith(r.urgencia), `${r.urgencia}: ${r.explicacion}`);
    assert.ok(palabras(r.explicacion) <= 30, r.explicacion);
    const o = ocultar(t).texto;
    for (const c of citasDe(r.explicacion)) assert.ok(o.includes(c), `«${c}»`);
  }
});

test("Respaldo: si el modelo cae en la segunda opinión, queda la propuesta de la regla marcada", async () => {
  const caido: Decisor = { nombre: "caido", decidir: async () => { throw new Error("sin respuesta"); } };
  const r = await clasificar("c", MEZCLA, { decisor: caido });
  assert.equal(r.detalle.etapa, "respaldo");
  assert.equal(r.urgencia, "Regular");
  assert.match(r.explicacion, /^\[Respaldo: modelo sin respuesta\]/);
});
