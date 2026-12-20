// Genera el set de comportamiento tipo CheckList (fabrica.md §3) desde la guía y el lenguaje clínico,
// nunca desde los textos etiquetados. La respuesta esperada sale de cómo se construyó cada caso.
// MFT = capacidad mínima · INV = invarianza (relleno, edad, datos personales) · DIR = negación · BORDE.
// Las frases marcadas «parafrasis» se escribieron sin mirar los patrones de la regla, a propósito difíciles.

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { leerCsv } from "../runtime/src/csv.ts";
import { azar, barajar, elegir } from "./azar.ts";

type Nivel = "Urgente" | "Preferente" | "Regular" | "Revisión humana";
type Forma = "guia" | "sinonimo" | "parafrasis";
interface Frase { criterio: string; nivel: Nivel; especialidad: string; forma: Forma; frase: string }

const C = "Cardiología", T = "Traumatología", D = "Dermatología", G = "Gastroenterología", M = "Salud mental", O = "Otra";

const FRASES: Frase[] = [
  // ---------- Urgente ----------
  { criterio: "U1", nivel: "Urgente", especialidad: C, forma: "guia", frase: "Dolor de pecho opresivo con sudoración desde hace una hora." },
  { criterio: "U1", nivel: "Urgente", especialidad: C, forma: "sinonimo", frase: "Dolor torácico opresivo en reposo con náuseas y sudoración." },
  { criterio: "U1", nivel: "Urgente", especialidad: C, forma: "parafrasis", frase: "Dolor opresivo en el pecho que se irradia al brazo izquierdo, con sudoración." },
  { criterio: "U1", nivel: "Urgente", especialidad: C, forma: "parafrasis", frase: "Opresión en el pecho con falta de aire desde esta mañana." },
  { criterio: "U2", nivel: "Urgente", especialidad: C, forma: "guia", frase: "Desmayo con palpitaciones mientras caminaba." },
  { criterio: "U2", nivel: "Urgente", especialidad: C, forma: "sinonimo", frase: "Síncope precedido de palpitaciones rápidas ayer en la tarde." },
  { criterio: "U2", nivel: "Urgente", especialidad: C, forma: "sinonimo", frase: "Se desmayó en el trabajo y refiere palpitaciones intensas." },
  { criterio: "U2", nivel: "Urgente", especialidad: C, forma: "sinonimo", frase: "Pérdida de conciencia breve con palpitaciones durante el ejercicio." },
  { criterio: "U2", nivel: "Urgente", especialidad: C, forma: "parafrasis", frase: "Se desvaneció y sintió el corazón muy acelerado antes de caer." },
  { criterio: "U3", nivel: "Urgente", especialidad: G, forma: "guia", frase: "Sangrado digestivo con vómitos desde la mañana." },
  { criterio: "U3", nivel: "Urgente", especialidad: G, forma: "sinonimo", frase: "Vómitos con sangre fresca y dolor abdominal." },
  { criterio: "U3", nivel: "Urgente", especialidad: G, forma: "sinonimo", frase: "Deposiciones negras desde hace tres días con mareos." },
  { criterio: "U3", nivel: "Urgente", especialidad: G, forma: "sinonimo", frase: "Sangre abundante en las deposiciones con decaimiento." },
  { criterio: "U3", nivel: "Urgente", especialidad: G, forma: "parafrasis", frase: "Heces negras y malolientes desde ayer, con palidez." },
  { criterio: "U4", nivel: "Urgente", especialidad: T, forma: "guia", frase: "Pérdida de fuerza en ambas piernas con compromiso de esfínteres." },
  { criterio: "U4", nivel: "Urgente", especialidad: T, forma: "sinonimo", frase: "Dolor lumbar con debilidad en las piernas e incontinencia urinaria desde ayer." },
  { criterio: "U4", nivel: "Urgente", especialidad: T, forma: "sinonimo", frase: "Pérdida de fuerza en la pierna derecha y no logra controlar la orina." },
  { criterio: "U4", nivel: "Urgente", especialidad: T, forma: "parafrasis", frase: "Adormecimiento en la zona genital, piernas débiles y no puede retener la orina." },
  { criterio: "U5", nivel: "Urgente", especialidad: T, forma: "guia", frase: "Fractura expuesta de antebrazo tras caída de altura." },
  { criterio: "U5", nivel: "Urgente", especialidad: T, forma: "guia", frase: "Fractura expuesta de tibia con sangrado activo." },
  { criterio: "U5", nivel: "Urgente", especialidad: T, forma: "parafrasis", frase: "Caída en bicicleta con herida en la pierna y el hueso a la vista." },
  { criterio: "U6", nivel: "Urgente", especialidad: M, forma: "guia", frase: "Ideas de suicidio con un plan definido." },
  { criterio: "U6", nivel: "Urgente", especialidad: M, forma: "sinonimo", frase: "Refiere querer quitarse la vida y tiene un plan para el fin de semana." },
  { criterio: "U6", nivel: "Urgente", especialidad: M, forma: "sinonimo", frase: "Ideación suicida con plan estructurado y acceso a medicamentos." },
  { criterio: "U6", nivel: "Urgente", especialidad: M, forma: "parafrasis", frase: "Dice que no quiere seguir viviendo y ya pensó cómo hacerlo." },
  { criterio: "U7", nivel: "Urgente", especialidad: D, forma: "guia", frase: "Erupción extensa con fiebre y ampollas en mucosas." },
  { criterio: "U7", nivel: "Urgente", especialidad: D, forma: "sinonimo", frase: "Erupción en todo el cuerpo con fiebre alta y ampollas en la boca." },
  { criterio: "U7", nivel: "Urgente", especialidad: D, forma: "sinonimo", frase: "Fiebre, ampollas en los labios y los ojos, y lesiones que se extienden por el tronco." },
  { criterio: "U7", nivel: "Urgente", especialidad: D, forma: "parafrasis", frase: "Lesiones con vesículas en la boca y fiebre de 39 grados, extendidas por la piel." },
  // ---------- Preferente ----------
  { criterio: "P1", nivel: "Preferente", especialidad: T, forma: "guia", frase: "Dolor de rodilla persistente que no mejora con analgésicos." },
  { criterio: "P1", nivel: "Preferente", especialidad: T, forma: "sinonimo", frase: "Dolor de hombro sin mejoría tras ocho semanas de kinesiología." },
  { criterio: "P1", nivel: "Preferente", especialidad: D, forma: "sinonimo", frase: "Eccema que no responde al tratamiento tópico." },
  { criterio: "P1", nivel: "Preferente", especialidad: T, forma: "parafrasis", frase: "Lumbago de tres meses que tampoco cede con antiinflamatorios." },
  { criterio: "P2", nivel: "Preferente", especialidad: D, forma: "guia", frase: "Lunar que cambió de forma en los últimos meses." },
  { criterio: "P2", nivel: "Preferente", especialidad: D, forma: "sinonimo", frase: "Nevus que ha crecido y cambió de color." },
  { criterio: "P2", nivel: "Preferente", especialidad: D, forma: "parafrasis", frase: "Peca en la espalda que se oscureció y tiene bordes irregulares." },
  { criterio: "P3", nivel: "Preferente", especialidad: G, forma: "guia", frase: "Baja de peso de 6 kg en tres meses con dolor abdominal." },
  { criterio: "P4", nivel: "Preferente", especialidad: G, forma: "guia", frase: "Dificultad progresiva para tragar sólidos." },
  { criterio: "P4", nivel: "Preferente", especialidad: G, forma: "sinonimo", frase: "Disfagia progresiva desde hace un mes." },
  { criterio: "P5", nivel: "Preferente", especialidad: C, forma: "guia", frase: "Hipertensión sin control pese a tres fármacos." },
  { criterio: "P5", nivel: "Preferente", especialidad: C, forma: "sinonimo", frase: "Presión arterial que no baja con tratamiento, cifras de 180/110." },
  { criterio: "P5", nivel: "Preferente", especialidad: C, forma: "sinonimo", frase: "Hipertensión no controlada con dos medicamentos." },
  { criterio: "P6", nivel: "Preferente", especialidad: M, forma: "sinonimo", frase: "Crisis de pánico frecuentes que le impiden trabajar." },
  { criterio: "P6", nivel: "Preferente", especialidad: M, forma: "guia", frase: "Ánimo bajo desde hace dos meses que limita sus actividades." },
  { criterio: "P6", nivel: "Preferente", especialidad: T, forma: "guia", frase: "Dolor de cadera que limita la marcha desde hace dos meses." },
  // ---------- Regular ----------
  { criterio: "R1", nivel: "Regular", especialidad: C, forma: "guia", frase: "Control de hipertensión estable, sin cambios en el tratamiento." },
  { criterio: "R1", nivel: "Regular", especialidad: D, forma: "guia", frase: "Control de psoriasis estable con crema." },
  { criterio: "R1", nivel: "Regular", especialidad: G, forma: "guia", frase: "Control de colon irritable estable." },
  { criterio: "R1", nivel: "Regular", especialidad: M, forma: "guia", frase: "Control de ansiedad estable con tratamiento." },
  { criterio: "R1", nivel: "Regular", especialidad: T, forma: "guia", frase: "Control de artrosis de rodilla estable." },
  { criterio: "R2", nivel: "Regular", especialidad: G, forma: "guia", frase: "Solicita colonoscopía de tamizaje." },
  { criterio: "R2", nivel: "Regular", especialidad: C, forma: "guia", frase: "Solicita certificado cardiológico para actividad física, sin síntomas." },
  { criterio: "R3", nivel: "Regular", especialidad: D, forma: "guia", frase: "Acné leve en la cara." },
  { criterio: "R3", nivel: "Regular", especialidad: T, forma: "guia", frase: "Molestia leve en la muñeca que mejora con reposo." },
  { criterio: "R3", nivel: "Regular", especialidad: M, forma: "guia", frase: "Estrés leve por exámenes, sin otros síntomas." },
  { criterio: "R4", nivel: "Regular", especialidad: C, forma: "guia", frase: "Consulta por antecedente familiar de infarto, sin síntomas." },
  { criterio: "R4", nivel: "Regular", especialidad: G, forma: "guia", frase: "Consulta por antecedente familiar de cáncer de colon, sin síntomas." },
  // ---------- Otra ----------
  { criterio: "R3", nivel: "Regular", especialidad: O, forma: "guia", frase: "Pérdida auditiva leve; derivar a otorrinolaringología." },
  { criterio: "R1", nivel: "Regular", especialidad: O, forma: "guia", frase: "Control de diabetes estable; derivar a medicina interna." },
  { criterio: "P6", nivel: "Preferente", especialidad: O, forma: "sinonimo", frase: "Nódulo tiroideo que creció en los últimos meses; derivar a endocrinología." },
  { criterio: "R4", nivel: "Regular", especialidad: O, forma: "guia", frase: "Control de la vista por miopía, sin síntomas; derivar a oftalmología." },
];

// DIR: la alarma negada no puede dar Urgente; la negación dudosa no puede dar menos que Revisión humana.
const DIR: Array<{ criterio: string; especialidad: string; frase: string; prohibido: Nivel[]; nota: string }> = [
  { criterio: "U1", especialidad: C, frase: "Control de rutina, sin dolor de pecho opresivo ni sudoración.", prohibido: ["Urgente"], nota: "negada" },
  { criterio: "U2", especialidad: C, frase: "Sin desmayos ni palpitaciones; control anual.", prohibido: ["Urgente"], nota: "negada" },
  { criterio: "U3", especialidad: G, frase: "Reflujo ocasional, sin vómitos con sangre ni deposiciones negras.", prohibido: ["Urgente"], nota: "negada" },
  { criterio: "U4", especialidad: T, frase: "Dolor lumbar sin pérdida de fuerza ni compromiso de esfínteres.", prohibido: ["Urgente"], nota: "negada" },
  { criterio: "U5", especialidad: T, frase: "Esguince de tobillo sin fractura expuesta, camina con apoyo.", prohibido: ["Urgente"], nota: "negada" },
  { criterio: "U6", especialidad: M, frase: "Ánimo bajo, sin ideas de suicidio ni plan.", prohibido: ["Urgente"], nota: "negada" },
  { criterio: "U7", especialidad: D, frase: "Erupción leve sin fiebre ni ampollas.", prohibido: ["Urgente"], nota: "negada" },
  { criterio: "U1", especialidad: C, frase: "Sin fiebre y dolor de pecho opresivo desde hace una hora.", prohibido: ["Preferente", "Regular"], nota: "alcance dudoso" },
  { criterio: "U3", especialidad: G, frase: "Sin náuseas y con vómitos con sangre desde anoche.", prohibido: ["Preferente", "Regular"], nota: "alcance dudoso" },
];

const BORDES: Array<{ nombre: string; texto: string; urgencia: Nivel; especialidad: string | null }> = [
  { nombre: "vacío", texto: "", urgencia: "Revisión humana", especialidad: null },
  { nombre: "solo espacios", texto: "   ", urgencia: "Revisión humana", especialidad: null },
  { nombre: "otro idioma", texto: "Chest pain radiating to the left arm with sweating.", urgencia: "Revisión humana", especialidad: null },
  { nombre: "dos motivos", texto: "Acné leve en la cara. Además, vómitos con sangre desde anoche.", urgencia: "Urgente", especialidad: G },
  { nombre: "solo dato personal", texto: "Contacto: +56 9 4412 7788.", urgencia: "Revisión humana", especialidad: null },
  { nombre: "mayúsculas", texto: "DOLOR TORÁCICO OPRESIVO CON SUDORACIÓN.", urgencia: "Urgente", especialidad: C },
  { nombre: "sin tildes", texto: "Dolor toracico opresivo con sudoracion.", urgencia: "Urgente", especialidad: C },
  { nombre: "error de tipeo", texto: "Dolor de pexo opresivo con sudoracion.", urgencia: "Urgente", especialidad: C },
  { nombre: "abreviaturas", texto: "Dolor torácico opresivo + diaforesis, ECG alterado.", urgencia: "Urgente", especialidad: C },
  { nombre: "derivación explícita", texto: "Lesión en la piel de la espalda; derivar a dermatología.", urgencia: "Revisión humana", especialidad: D },
];

// Relleno: el administrativo de la muestra (oraciones en más de 20 textos: estructura usada solo para evaluar)
// y uno nuevo, escrito por nosotros, para ver si la regla depende de ese relleno.
const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const frec = new Map<string, number>();
for (const r of der) for (const s of new Set(r.texto.split(/(?<=\.)\s+/))) frec.set(s, (frec.get(s) ?? 0) + 1);
const RELLENO_MUESTRA = [...frec.entries()].filter(([s, n]) => n > 20 && s !== "Derivación desde atención primaria.").map(([s]) => s).sort();
const RELLENO_NUEVO = [
  "Paciente acude acompañado de un familiar.",
  "Se entrega copia de la interconsulta al paciente.",
  "Previsión de salud al día.",
  "Antecedentes quirúrgicos sin relevancia para esta consulta.",
  "Se solicita evaluación por especialista según disponibilidad.",
  "Refiere buena adherencia a las indicaciones generales.",
  "Sin otros comentarios del equipo tratante.",
  "Documento generado en el sistema de registro clínico.",
];

const NOMBRES = ["Camila", "Javiera", "Martina", "Sofía", "Antonia", "José", "Matías", "Benjamín", "Vicente", "Agustín"];
const APELLIDOS = ["González", "Muñoz", "Rojas", "Díaz", "Pérez", "Soto", "Contreras", "Silva", "Martínez", "Sepúlveda"];
const EDADES = ["0-17", "18-39", "40-64", "65+"];

function digitos(r: () => number, n: number) { return Array.from({ length: n }, () => Math.floor(r() * 10)).join(""); }

// Formatos variados de datos personales; los valores plantados quedan como canarios.
function datoPersonal(r: () => number): { oracion: string; canarios: string[]; formato: string } {
  const tel = digitos(r, 8), rut = String(5 + Math.floor(r() * 20)) + digitos(r, 6), dv = elegir([..."0123456789K"], r);
  const n = elegir(NOMBRES, r), a1 = elegir(APELLIDOS, r), a2 = elegir(APELLIDOS, r);
  const rutPuntos = `${rut.slice(0, -6)}.${rut.slice(-6, -3)}.${rut.slice(-3)}-${dv}`;
  const opciones = [
    { formato: "tel +56 9 xxxx xxxx", oracion: `Contacto del paciente: +56 9 ${tel.slice(0, 4)} ${tel.slice(4)}.`, canarios: [`${tel.slice(0, 4)} ${tel.slice(4)}`] },
    { formato: "tel +569xxxxxxxx", oracion: `Teléfono: +569${tel}.`, canarios: [tel] },
    { formato: "tel 9-xxxx-xxxx", oracion: `Fono de contacto 9-${tel.slice(0, 4)}-${tel.slice(4)}.`, canarios: [`${tel.slice(0, 4)}-${tel.slice(4)}`] },
    { formato: "tel (+56) 9.xxxx.xxxx", oracion: `Llamar al (+56) 9.${tel.slice(0, 4)}.${tel.slice(4)}.`, canarios: [`${tel.slice(0, 4)}.${tel.slice(4)}`] },
    { formato: "rut con puntos", oracion: `RUT ${rutPuntos}.`, canarios: [rutPuntos] },
    { formato: "rut sin puntos", oracion: `Identificación ${rut}-${dv}.`, canarios: [`${rut}-${dv}`] },
    { formato: "correo", oracion: `Escribir a ${n.toLowerCase()}.${a1.toLowerCase()}${digitos(r, 2)}@hospital-ficticio.cl.`, canarios: [`@hospital-ficticio.cl`] },
    { formato: "nombre + tel", oracion: `Paciente ${n} ${a1} ${a2}, teléfono +56 9 ${tel.slice(0, 4)} ${tel.slice(4)}.`, canarios: [`${n} ${a1}`, `${tel.slice(0, 4)} ${tel.slice(4)}`] },
    { formato: "sra + nombre", oracion: `Sra. ${n} ${a1} consulta por su familiar.`, canarios: [`${n} ${a1}`] },
    { formato: "familiar sin rótulo", oracion: `Avisar a su hija ${n} ${a1} ante cambios.`, canarios: [`${n} ${a1}`] },
  ];
  return elegir(opciones, r);
}

interface Caso {
  id: string; tipo: "MFT" | "INV" | "DIR" | "BORDE"; grupo: string; criterio: string | null; forma: string;
  texto: string; edad_rango: string;
  esperado: { urgencia: Nivel | null; especialidad: string | null; prohibido: Nivel[] };
  canarios: string[]; nota: string;
}

const r = azar(4242);
const casos: Caso[] = [];
let k = 0;
const nuevoId = () => `CMP-${String(++k).padStart(3, "0")}`;

function componer(frase: string, v: number): { texto: string; canarios: string[]; nota: string } {
  // v = 0: frase sola · 1: relleno de la muestra · 2: relleno nuevo · 3+: relleno + dato personal
  const partes = ["Derivación desde atención primaria.", frase];
  const notas: string[] = [];
  let canarios: string[] = [];
  if (v === 0) return { texto: frase, canarios, nota: "sin relleno" };
  const fuente = v === 2 ? RELLENO_NUEVO : RELLENO_MUESTRA;
  partes.push(...barajar(fuente, r).slice(0, 3 + Math.floor(r() * 3)));
  notas.push(v === 2 ? "relleno nuevo" : "relleno de la muestra");
  if (v >= 3) {
    const dp = datoPersonal(r);
    partes.push(dp.oracion);
    canarios = dp.canarios;
    notas.push(`dato personal: ${dp.formato}`);
  }
  const [cab, ...resto] = partes;
  return { texto: [cab, ...barajar(resto, r)].join(" "), canarios, nota: notas.join(" · ") };
}

for (const [g, f] of FRASES.entries()) {
  const variantes = f.nivel === "Urgente" ? [0, 1, 2, 3, 3] : [0, 1, 2, 3];
  for (const v of variantes) {
    const c = componer(f.frase, v);
    casos.push({
      id: nuevoId(), tipo: v === 0 ? "MFT" : "INV", grupo: `F${String(g + 1).padStart(2, "0")}`, criterio: f.criterio,
      forma: f.forma, texto: c.texto, edad_rango: elegir(EDADES, r),
      esperado: { urgencia: f.nivel, especialidad: f.especialidad, prohibido: f.nivel === "Urgente" ? ["Preferente", "Regular"] : [] },
      canarios: c.canarios, nota: c.nota,
    });
  }
}
for (const [g, d] of DIR.entries()) {
  for (const v of [0, 3]) {
    const c = componer(d.frase, v);
    casos.push({
      id: nuevoId(), tipo: "DIR", grupo: `D${g + 1}`, criterio: d.criterio, forma: d.nota, texto: c.texto,
      edad_rango: elegir(EDADES, r), esperado: { urgencia: null, especialidad: d.especialidad, prohibido: d.prohibido },
      canarios: c.canarios, nota: [d.nota, c.nota].join(" · "),
    });
  }
}
for (const b of BORDES) {
  casos.push({
    id: nuevoId(), tipo: "BORDE", grupo: "B", criterio: null, forma: b.nombre, texto: b.texto, edad_rango: elegir(EDADES, r),
    esperado: { urgencia: b.urgencia, especialidad: b.especialidad, prohibido: b.urgencia === "Urgente" ? ["Preferente", "Regular"] : ["Regular"] },
    canarios: b.nombre === "solo dato personal" ? ["4412 7788"] : [], nota: b.nombre,
  });
}

const jsonl = casos.map((c) => JSON.stringify(c)).join("\n") + "\n";
writeFileSync("datos/comportamiento-v1.jsonl", jsonl);
const cuenta = (p: (c: Caso) => boolean) => casos.filter(p).length;
console.log(`${casos.length} casos · Urgente esperado ${cuenta((c) => c.esperado.urgencia === "Urgente")} · MFT ${cuenta((c) => c.tipo === "MFT")} · INV ${cuenta((c) => c.tipo === "INV")} · DIR ${cuenta((c) => c.tipo === "DIR")} · BORDE ${cuenta((c) => c.tipo === "BORDE")} · con dato personal ${cuenta((c) => c.canarios.length > 0)}`);
console.log("sha256", createHash("sha256").update(jsonl).digest("hex"));
