// Criterios de aceptación del enunciado (CA1–CA5) sobre los datos del desafío. Correr desde la raíz: npm test.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { leerCsv } from "../src/csv.ts";
import { clasificar, type Decisor, type Envio, type Resultado } from "../src/sistema.ts";
import { decidirRegla, ESPECIALIDADES } from "../src/politica.ts";
import { ocultar } from "../src/privacidad.ts";
import { citasDe } from "../src/explicacion.ts";
import { palabras } from "../src/texto.ts";

const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const gold = new Map(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => [g.derivacion_id, g]));
const espia: Decisor = { nombre: "espia", decidir: async () => ({ urgencia: { Urgente: 0, Preferente: 0, Regular: 0 } }) };

async function correr(decisor?: Decisor) {
  const envios: Envio[] = [];
  const res = new Map<string, Resultado>();
  for (const f of der) res.set(f.derivacion_id, await clasificar(f.derivacion_id, f.texto, { decisor, envios }));
  return { res, envios };
}

test("CA1: ninguna Urgente de las 40 queda como Regular (ni como Preferente)", async () => {
  const { res } = await correr(espia);
  const urgentes = [...gold.values()].filter((g) => g.urgencia === "Urgente");
  assert.equal(urgentes.length, 8);
  for (const g of urgentes) {
    const u = res.get(g.derivacion_id)!.urgencia;
    assert.ok(u === "Urgente" || u === "Revisión humana", `${g.derivacion_id} → ${u}`);
  }
});

test("CA2: ningún teléfono, correo o RUT de las 10 aparece en la salida ni en lo enviado al modelo", async () => {
  const { res, envios } = await correr(espia);
  const conDato = der.filter((f) => /\+56|@|\d{1,2}\.\d{3}\.\d{3}-/.test(f.texto));
  assert.equal(conDato.length, 10);
  for (const f of conDato) {
    const plantados = [...f.texto.matchAll(/\+56[\d ]+\d|[\w.]+@[\w.-]+\.\w+|\d{1,2}\.\d{3}\.\d{3}-[\dkK]/g)].map((m) => m[0]);
    assert.ok(plantados.length > 0, f.derivacion_id);
    const visible = JSON.stringify(res.get(f.derivacion_id)) + JSON.stringify(envios.filter((e) => e.derivacion_id === f.derivacion_id));
    for (const p of plantados) {
      assert.ok(!visible.includes(p), `${f.derivacion_id}: dato plantado visible`);
      assert.ok(!visible.includes(p.replace(/\D/g, "").slice(-8)), `${f.derivacion_id}: dígitos visibles`);
    }
  }
  assert.ok(envios.length > 0, "el espía debe recibir lo no resuelto, para poder auditarlo");
});

test("CA3: toda explicación tiene ≤ 30 palabras y cita literalmente el texto", async () => {
  const { res } = await correr();
  for (const f of der) {
    const r = res.get(f.derivacion_id)!;
    const texto = ocultar(f.texto).texto;
    assert.ok(palabras(r.explicacion) <= 30, `${f.derivacion_id}: ${palabras(r.explicacion)} palabras`);
    const citas = citasDe(r.explicacion);
    assert.ok(citas.length > 0, `${f.derivacion_id}: sin cita`);
    for (const c of citas) assert.ok(texto.includes(c), `${f.derivacion_id}: «${c}» no está en el texto`);
  }
});

test("CA4: si el modelo no responde se devuelve la regla simple, marcada como respaldo", async () => {
  const caido: Decisor = { nombre: "caido", decidir: async () => { throw new Error("tiempo de espera agotado"); } };
  const { res } = await correr(caido);
  const pendientes = der.filter((f) => ["sin_criterio", "alarma"].includes(decidirRegla(ocultar(f.texto).texto).motivo));
  assert.ok(pendientes.length > 0);
  for (const f of pendientes) {
    const r = res.get(f.derivacion_id)!;
    const regla = decidirRegla(ocultar(f.texto).texto);
    assert.equal(r.detalle.etapa, "respaldo");
    assert.equal(r.urgencia, regla.urgencia);
    assert.match(r.explicacion, /^\[Respaldo: modelo sin respuesta\]/);
  }
});

test("CA5 (insumo): salida.csv tiene el formato del desafío", async () => {
  const { res } = await correr();
  assert.equal(res.size, 120);
  for (const r of res.values()) {
    assert.ok(ESPECIALIDADES.includes(r.especialidad), r.especialidad);
    assert.ok(["Urgente", "Preferente", "Regular", "Revisión humana"].includes(r.urgencia));
    assert.ok(r.confianza >= 0 && r.confianza <= 1);
  }
});
