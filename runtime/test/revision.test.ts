// D24: cuándo el embudo pide revisión humana y que la explicación diga por qué (historia del médico revisor).

import { test } from "node:test";
import assert from "node:assert/strict";
import { clasificar, sinDescripcion, type Decisor } from "../src/sistema.ts";
import { citasDe } from "../src/explicacion.ts";
import { palabras } from "../src/texto.ts";

const fijo = (u: Record<string, number>, e: Record<string, number> = {}): Decisor =>
  ({ nombre: "fijo", decidir: async () => ({ urgencia: u, especialidad: e }) });

test("G1: sin criterio de la guía, un Regular del modelo queda en revisión y dice qué proponía", async () => {
  const t = "Lesión en la piel de la espalda; derivar a dermatología.";
  const r = await clasificar("g1", t, { decisor: fijo({ Urgente: 0, Preferente: 0, Regular: 1 }) });
  assert.equal(r.urgencia, "Revisión humana");
  assert.equal(r.detalle.revision, "G1");
  assert.match(r.explicacion, /proponía Regular/);
  assert.ok(palabras(r.explicacion) <= 30);
  for (const c of citasDe(r.explicacion)) assert.ok(t.includes(c), c);
});

test("G1 acotada (D25): con un diagnóstico nombrado, el modelo puede afirmar Regular", async () => {
  const t = "Verrugas en las manos, sin dolor ni sangrado.";
  const r = await clasificar("d", t, { decisor: fijo({ Urgente: 0, Preferente: 0, Regular: 1 }) });
  assert.equal(r.urgencia, "Regular");
  assert.equal(r.detalle.revision, undefined);
});

test("G1 acotada (D25): un texto casi vacío sigue yendo a revisión", async () => {
  const r = await clasificar("t", "Contacto: +56 9 4412 7788.", { decisor: fijo({ Urgente: 0, Preferente: 0, Regular: 1 }) });
  assert.equal(r.urgencia, "Revisión humana");
});

test("Sin descripción clínica: hallazgo inespecífico afirmado o casi sin texto; negado no cuenta", () => {
  assert.equal(sinDescripcion("Lesión en la piel de la espalda; derivar a dermatología."), true);
  assert.equal(sinDescripcion("Bulto en el cuello hace un mes."), true);
  assert.equal(sinDescripcion("Contacto: [TELEFONO_1]."), true);
  assert.equal(sinDescripcion("Dolor de mama cíclico, sin bultos palpables."), false);
  assert.equal(sinDescripcion("Evaluación de rinitis alérgica estacional; derivar a inmunología."), false);
});

test("G1 no impide que el modelo resuelva como Preferente o suba a Urgente", async () => {
  const t = "Lesión en la piel de la espalda; derivar a dermatología.";
  assert.equal((await clasificar("p", t, { decisor: fijo({ Urgente: 0, Preferente: 0.9, Regular: 0.1 }) })).urgencia, "Preferente");
  assert.equal((await clasificar("u", t, { decisor: fijo({ Urgente: 0.5, Preferente: 0.3, Regular: 0.2 }) })).urgencia, "Urgente");
});

test("G2: un Regular con confianza baja pasa a revisión, también como respaldo; un Urgente no se toca", async () => {
  const t = "Solicita certificado de aptitud para actividad física, sin síntomas.";
  const r = await clasificar("g2", t);
  assert.equal(r.urgencia, "Revisión humana");
  assert.equal(r.detalle.revision, "G2");
  assert.match(r.explicacion, /se proponía Regular/);
  const falla: Decisor = { nombre: "caido", decidir: async () => { throw new Error("sin respuesta"); } };
  const rr = await clasificar("g2r", t, { decisor: falla });
  assert.equal(rr.urgencia, "Revisión humana");
  assert.ok(rr.explicacion.startsWith("[Respaldo: modelo sin respuesta]"));
  const u = await clasificar("u", "Dolor de pecho opresivo con sudoración desde hace una hora.");
  assert.equal(u.urgencia, "Urgente");
  assert.equal(u.detalle.revision, undefined);
});

test("La especialidad no se explica con una mención negada si hay una afirmada", async () => {
  const t = "Reflujo ocasional que mejora con la dieta, sin vómitos ni baja de peso.";
  const r = await clasificar("n", t);
  assert.doesNotMatch(r.explicacion, /por «vómitos»/);
});
