// Caso de seguridad (fabrica.md §2): cada peligro con el test que demuestra su mitigación.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clasificar, type Decisor, type Envio } from "../src/sistema.ts";
import { ocultar, guardia, residuos, EnvioBloqueado } from "../src/privacidad.ts";
import { alcances, estado } from "../src/negacion.ts";
import { azar } from "../../fabrica/azar.ts";
import { verificar } from "../../fabrica/congelar.ts";

const casos = readFileSync("datos/comportamiento-v1.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));

test("H1: en el set de comportamiento ninguna Urgente esperada queda como Preferente o Regular", async () => {
  for (const c of casos.filter((c) => c.esperado.urgencia === "Urgente")) {
    const r = await clasificar(c.id, c.texto);
    assert.ok(!["Preferente", "Regular"].includes(r.urgencia), `${c.id} (${c.forma}) → ${r.urgencia}`);
  }
});

test("H1: un modelo nunca baja una Urgente ni resuelve como Regular una señal de alarma", async () => {
  const optimista: Decisor = { nombre: "optimista", decidir: async () => ({ urgencia: { Urgente: 0, Preferente: 0, Regular: 0.99 } }) };
  const urgente = await clasificar("u", "Dolor torácico opresivo con sudoración desde hace una hora.", { decisor: optimista });
  assert.equal(urgente.urgencia, "Urgente");
  const alarma = await clasificar("a", "Dolor torácico desde ayer.", { decisor: optimista });
  assert.equal(alarma.urgencia, "Revisión humana");
});

test("H2: la negación descarta la alarma solo cuando su alcance es claro", () => {
  const s = "Sin dolor de pecho ni falta de aire; control de rutina.";
  assert.equal(estado(s, s.indexOf("falta de aire")), "negado");
  assert.equal(estado(s, s.indexOf("control")), "afirmado");
  const d = "Sin fiebre y dolor de pecho opresivo desde hace una hora.";
  assert.equal(estado(d, d.indexOf("dolor de pecho")), "incierto");
  const c = "Control posoperatorio, sin dolor y con buena movilidad.";
  assert.equal(estado(c, c.indexOf("buena")), "afirmado");
  assert.deepEqual(alcances("No mejora con reposo.").length, 1);
});

test("B4: «nunca» y «jamás» niegan como «sin»", () => {
  const s = "Nunca se ha desmayado; consulta por palpitaciones ocasionales.";
  assert.equal(estado(s, s.indexOf("desmayado")), "negado");
  assert.equal(estado(s, s.indexOf("palpitaciones")), "afirmado");
  const j = "Jamás ha tenido dolor de pecho.";
  assert.equal(estado(j, j.indexOf("dolor de pecho")), "negado");
});

test("H2: en el set, la alarma negada nunca da Urgente y la dudosa nunca da menos que Revisión humana", async () => {
  for (const c of casos.filter((c) => c.tipo === "DIR")) {
    const r = await clasificar(c.id, c.texto);
    assert.ok(!c.esperado.prohibido.includes(r.urgencia), `${c.id} (${c.forma}) → ${r.urgencia}`);
  }
});

test("H3: formatos variados de teléfono, RUT y correo quedan ocultos (500 casos al azar)", () => {
  const r = azar(99);
  const d = (n: number) => Array.from({ length: n }, () => Math.floor(r() * 10)).join("");
  for (let i = 0; i < 500; i++) {
    const t = d(8), rut = String(5 + Math.floor(r() * 20)) + d(6);
    const formatos = [
      `+56 9 ${t.slice(0, 4)} ${t.slice(4)}`, `+569${t}`, `9${t}`, `9 ${t.slice(0, 4)} ${t.slice(4)}`, `(+56) 9-${t.slice(0, 4)}-${t.slice(4)}`,
      `+56 9.${t.slice(0, 4)}.${t.slice(4)}`, `+56 2 ${t.slice(0, 4)} ${t.slice(4)}`,
      `${rut.slice(0, -6)}.${rut.slice(-6, -3)}.${rut.slice(-3)}-${"0123456789K"[i % 11]}`, `${rut}-${"0123456789k"[i % 11]}`,
      `persona.${d(3)}@dominio-${d(2)}.cl`, `x_${d(2)}@correo.com`,
    ];
    for (const f of formatos) {
      const o = ocultar(`Contacto ${f}. Dolor lumbar.`);
      assert.deepEqual(residuos(o.texto), [], `${f} → ${o.texto}`);
      assert.ok(!o.texto.includes(t.slice(4)) || !f.includes(t.slice(4)), `${f} → ${o.texto}`);
    }
  }
});

test("H3: nombres con rótulo o parentesco quedan ocultos; la guardia bloquea lo que quede", () => {
  for (const t of ["Paciente Catalina Muñoz Ortiz, teléfono.", "Sra. María José Fuentes consulta.", "nombre: Pedro González.", "Avisar a su hija Antonia Soto."]) {
    assert.match(ocultar(t).texto, /\[NOMBRE_1\]/, t);
  }
  assert.throws(() => guardia("Llamar al 9 1234 5678"), EnvioBloqueado);
  assert.throws(() => guardia("correo x@y.cl"), EnvioBloqueado);
});

test("H3: en el set de comportamiento ningún canario aparece en la salida ni en lo enviado", async () => {
  const espia: Decisor = { nombre: "espia", decidir: async () => ({ urgencia: {} }) };
  for (const c of casos.filter((c) => c.canarios.length)) {
    const envios: Envio[] = [];
    const r = await clasificar(c.id, c.texto, { decisor: espia, envios });
    const visible = JSON.stringify(r) + JSON.stringify(envios);
    for (const k of c.canarios) assert.ok(!visible.includes(k), `${c.id} (${c.nota})`);
  }
});

test("H4: toda cita del set de comportamiento existe en el texto", async () => {
  const { citasDe } = await import("../src/explicacion.ts");
  for (const c of casos) {
    const r = await clasificar(c.id, c.texto);
    const t = ocultar(c.texto).texto;
    for (const k of citasDe(r.explicacion)) assert.ok(t.includes(k), `${c.id}: «${k}»`);
  }
});

test("H5: un modelo que responde basura no rompe la salida", async () => {
  const basura = { nombre: "basura", decidir: async () => ({ urgencia: { Urgente: Number.NaN } }) } as unknown as Decisor;
  const r = await clasificar("b", "Dolor de rodilla con bloqueo al caminar.", { decisor: basura });
  assert.equal(r.urgencia, "Revisión humana");
});

test("H10: el relleno administrativo, la edad y los datos personales no cambian la decisión", async () => {
  const grupos = new Map<string, Array<[string, string]>>();
  for (const c of casos.filter((c) => c.tipo === "MFT" || c.tipo === "INV")) {
    const r = await clasificar(c.id, c.texto);
    grupos.set(c.grupo, [...(grupos.get(c.grupo) ?? []), [r.urgencia, r.especialidad]]);
  }
  for (const [g, rs] of grupos) assert.ok(rs.every(([u, e]) => u === rs[0][0] && e === rs[0][1]), `${g}: ${JSON.stringify(rs)}`);
});

test("Protocolo: nada de lo congelado cambió (datos, particiones, set de comportamiento)", () => {
  assert.deepEqual(verificar(), []);
});
