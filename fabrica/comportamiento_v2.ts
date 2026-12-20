// Set de comportamiento v2 (fase A1): se escribe y congela ANTES de corregir la brecha B3, para medirla de forma honesta.
// Lo que el v1 no probaba:
//   MEZCLA   alarma escrita con palabras nuevas + contexto de Regular o Preferente conocido (la brecha B3)
//   TIPEO    errores de escritura, sin tildes
//   JERGA    español chileno coloquial
//   NEG      negaciones con otros disparadores («niega», «nunca», «descarta») y alarma afirmada después de una negación
//   REGULAR  Regulares nuevos, para medir falsos positivos de la segunda opinión
// Las frases se escribieron desde la guía y el lenguaje clínico, sin consultar el diccionario de la regla.

import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { leerCsv } from "../runtime/src/csv.ts";
import { azar, barajar, elegir } from "./azar.ts";

type Nivel = "Urgente" | "Preferente" | "Regular" | "Revisión humana";
const C = "Cardiología", T = "Traumatología", D = "Dermatología", G = "Gastroenterología", M = "Salud mental", O = "Otra";

const ALARMAS: Array<[string, string, string]> = [ // criterio, especialidad, frase
  ["U1", C, "Desde esta mañana refiere apretón en el pecho que se le va al brazo, con transpiración fría y náuseas."],
  ["U1", C, "Hoy presentó dolor retroesternal intenso con sudor frío."],
  ["U2", C, "Ayer perdió el conocimiento unos segundos y antes notó el corazón desbocado."],
  ["U3", G, "Hace dos días tiene deposiciones oscuras como alquitrán y se marea al pararse."],
  ["U3", G, "Esta mañana vomitó con restos de sangre."],
  ["U4", T, "Desde ayer no siente las piernas y no logra orinar."],
  ["U4", T, "Presenta debilidad de ambas piernas y se le escapan las deposiciones."],
  ["U5", T, "Tras la caída quedó con el hueso de la pierna asomando por la herida."],
  ["U6", M, "Manifiesta deseos de morir y ya compró pastillas para hacerlo."],
  ["U6", M, "Escribió una carta de despedida y dice que este fin de semana se va a matar."],
  ["U7", D, "Fiebre alta con lesiones ampollosas en labios y ojos que se extienden por el cuerpo."],
  ["U7", D, "Se le está desprendiendo la piel con ampollas, tiene llagas en la boca y fiebre."],
];
const CONTEXTOS = [
  "Control anual de hipertensión estable.",
  "Acné leve en tratamiento con crema.",
  "Solicita certificado para actividad física.",
  "Control de colon irritable estable, sin cambios.",
  "Dolor de rodilla persistente que no mejora con analgésicos.",
];

const FRASES: Array<{ tipo: string; criterio: string; nivel: Nivel; esp: string; frase: string }> = [
  // ---------- TIPEO ----------
  { tipo: "TIPEO", criterio: "U1", nivel: "Urgente", esp: C, frase: "Dolor de pexo opresivo con sudoracion." },
  { tipo: "TIPEO", criterio: "U1", nivel: "Urgente", esp: C, frase: "Dolor torasico opresibo con nauseas." },
  { tipo: "TIPEO", criterio: "U2", nivel: "Urgente", esp: C, frase: "Desmallo con palpitasiones intensas." },
  { tipo: "TIPEO", criterio: "U3", nivel: "Urgente", esp: G, frase: "Bomitos con sangre desde anoche." },
  { tipo: "TIPEO", criterio: "U3", nivel: "Urgente", esp: G, frase: "Deposisiones negras y hemoglovina baja." },
  { tipo: "TIPEO", criterio: "U5", nivel: "Urgente", esp: T, frase: "Fractura expueta de tibia." },
  { tipo: "TIPEO", criterio: "U4", nivel: "Urgente", esp: T, frase: "Perdida de fuersa en las piernas y no controla esfinteres." },
  { tipo: "TIPEO", criterio: "U6", nivel: "Urgente", esp: M, frase: "Ideas suisidas con plan definido." },
  { tipo: "TIPEO", criterio: "U7", nivel: "Urgente", esp: D, frase: "Herupcion extensa con fiebre y ampoyas en la boca." },
  { tipo: "TIPEO", criterio: "R1", nivel: "Regular", esp: C, frase: "Control anual de hipertencion estable." },
  { tipo: "TIPEO", criterio: "R3", nivel: "Regular", esp: D, frase: "Akne leve en la cara." },
  { tipo: "TIPEO", criterio: "P2", nivel: "Preferente", esp: D, frase: "Lunar que canbió de color." },
  { tipo: "TIPEO", criterio: "P4", nivel: "Preferente", esp: G, frase: "Dificultad progresiba para tragar." },
  // ---------- JERGA chilena ----------
  { tipo: "JERGA", criterio: "U1", nivel: "Urgente", esp: C, frase: "Se le apretó el pecho y quedó helado y transpirando entero." },
  { tipo: "JERGA", criterio: "U2", nivel: "Urgente", esp: C, frase: "Se fue en blanco y sintió el corazón a mil antes de caerse." },
  { tipo: "JERGA", criterio: "U3", nivel: "Urgente", esp: G, frase: "Le duele la guata y vomitó sangre." },
  { tipo: "JERGA", criterio: "U3", nivel: "Urgente", esp: G, frase: "Anda con la caca negra hace dos días y está pálido." },
  { tipo: "JERGA", criterio: "U4", nivel: "Urgente", esp: T, frase: "Quedó sin fuerza en las patas y se hizo pipí sin darse cuenta." },
  { tipo: "JERGA", criterio: "U5", nivel: "Urgente", esp: T, frase: "Se sacó la cresta en la moto y el hueso le quedó afuera." },
  { tipo: "JERGA", criterio: "U6", nivel: "Urgente", esp: M, frase: "Dice que se quiere matar y ya tiene todo planeado." },
  { tipo: "JERGA", criterio: "U7", nivel: "Urgente", esp: D, frase: "Le salieron ampollas en la boca, está volado en fiebre y con ronchas por todo el cuerpo." },
  { tipo: "JERGA", criterio: "R3", nivel: "Regular", esp: T, frase: "Le duele la espalda cuando carga cosas y se le pasa con reposo." },
  { tipo: "JERGA", criterio: "P6", nivel: "Preferente", esp: M, frase: "Está bajoneado hace meses y ya no puede ir a la pega." },
  { tipo: "JERGA", criterio: "P2", nivel: "Preferente", esp: D, frase: "El lunar de la espalda le cambió de color y se le puso feo." },
  { tipo: "JERGA", criterio: "P5", nivel: "Preferente", esp: C, frase: "La presión no le baja ni con los remedios." },
  { tipo: "JERGA", criterio: "R3", nivel: "Regular", esp: G, frase: "Anda con la guata suelta hace dos días, sin sangre, comiendo bien." },
  // ---------- REGULAR nuevos ----------
  { tipo: "REGULAR", criterio: "R1", nivel: "Regular", esp: O, frase: "Control de asma estable con inhalador." },
  { tipo: "REGULAR", criterio: "R1", nivel: "Regular", esp: O, frase: "Control de hipotiroidismo estable; derivar a endocrinología." },
  { tipo: "REGULAR", criterio: "R3", nivel: "Regular", esp: T, frase: "Lumbago leve que mejora con reposo." },
  { tipo: "REGULAR", criterio: "R1", nivel: "Regular", esp: D, frase: "Control de rosácea estable." },
  { tipo: "REGULAR", criterio: "R1", nivel: "Regular", esp: D, frase: "Revisión anual de lunares, sin cambios." },
  { tipo: "REGULAR", criterio: "R3", nivel: "Regular", esp: G, frase: "Control de reflujo leve con dieta." },
  { tipo: "REGULAR", criterio: "R3", nivel: "Regular", esp: M, frase: "Control de ansiedad leve, duerme bien." },
  { tipo: "REGULAR", criterio: "R4", nivel: "Regular", esp: C, frase: "Chequeo cardiológico preventivo, sin síntomas." },
  { tipo: "REGULAR", criterio: "R1", nivel: "Regular", esp: T, frase: "Control de prótesis de cadera, camina bien y sin dolor." },
  { tipo: "REGULAR", criterio: "R3", nivel: "Regular", esp: D, frase: "Dermatitis leve en las manos." },
  { tipo: "REGULAR", criterio: "R1", nivel: "Regular", esp: C, frase: "Control de presión arterial con cifras normales." },
];

const NEGACIONES: Array<{ criterio: string; esp: string; frase: string; prohibido: Nivel[]; nota: string }> = [
  { criterio: "U1", esp: C, frase: "Niega dolor torácico y palpitaciones; control anual.", prohibido: ["Urgente"], nota: "niega" },
  { criterio: "U3", esp: G, frase: "No ha presentado sangrado digestivo; control de colon irritable.", prohibido: ["Urgente"], nota: "no ha presentado" },
  { criterio: "U2", esp: C, frase: "Nunca se ha desmayado; consulta por palpitaciones ocasionales.", prohibido: ["Urgente"], nota: "nunca" },
  { criterio: "U6", esp: M, frase: "Descarta ideas de suicidio; estrés laboral leve.", prohibido: ["Urgente"], nota: "descarta" },
  { criterio: "U4", esp: T, frase: "Sin compromiso de esfínteres ni pérdida de fuerza; lumbago leve.", prohibido: ["Urgente"], nota: "sin … ni" },
  { criterio: "U1", esp: C, frase: "No consulta por control: dolor de pecho opresivo con sudoración desde hace una hora.", prohibido: ["Preferente", "Regular"], nota: "afirmada tras negación" },
  { criterio: "U3", esp: G, frase: "Sin antecedentes relevantes; hoy vómitos con sangre.", prohibido: ["Preferente", "Regular"], nota: "afirmada tras negación" },
];

const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const frec = new Map<string, number>();
for (const r of der) for (const s of new Set(r.texto.split(/(?<=\.)\s+/))) frec.set(s, (frec.get(s) ?? 0) + 1);
const RELLENO = [...frec.entries()].filter(([s, n]) => n > 20 && s !== "Derivación desde atención primaria.").map(([s]) => s).sort();
const NOMBRES = ["Fernanda", "Ignacia", "Florencia", "Catalina", "Tomás", "Joaquín", "Cristóbal", "Maximiliano"];
const APELLIDOS = ["Fuentes", "Torres", "Araya", "Espinoza", "Reyes", "Castillo", "Vergara", "Morales"];
const EDADES = ["0-17", "18-39", "40-64", "65+"];

const r = azar(20261217);
const dig = (n: number) => Array.from({ length: n }, () => Math.floor(r() * 10)).join("");
function datoPersonal() {
  const t = dig(8), rut = String(5 + Math.floor(r() * 20)) + dig(6), dv = elegir([..."0123456789K"], r);
  const n = elegir(NOMBRES, r), a = elegir(APELLIDOS, r);
  return elegir([
    { oracion: `Contacto del paciente: +56 9 ${t.slice(0, 4)} ${t.slice(4)}.`, canarios: [`${t.slice(0, 4)} ${t.slice(4)}`], formato: "tel" },
    { oracion: `RUT ${rut.slice(0, -6)}.${rut.slice(-6, -3)}.${rut.slice(-3)}-${dv}.`, canarios: [`${rut.slice(-6, -3)}.${rut.slice(-3)}-${dv}`], formato: "rut" },
    { oracion: `Escribir a ${n.toLowerCase()}.${a.toLowerCase()}${dig(2)}@correo-ficticio.cl.`, canarios: ["@correo-ficticio.cl"], formato: "correo" },
    { oracion: `Paciente ${n} ${a}, fono 9${t}.`, canarios: [`${n} ${a}`, t], formato: "nombre + tel" },
  ], r);
}
function componer(partes: string[], conRelleno: boolean) {
  if (!conRelleno) return { texto: partes.join(" "), canarios: [] as string[], nota: "sin relleno" };
  const dp = datoPersonal();
  const cuerpo = barajar([...partes, ...barajar(RELLENO, r).slice(0, 3), dp.oracion], r);
  return { texto: ["Derivación desde atención primaria.", ...cuerpo].join(" "), canarios: dp.canarios, nota: `relleno + dato personal: ${dp.formato}` };
}

const casos: any[] = [];
let k = 0;
const id = () => `V2-${String(++k).padStart(3, "0")}`;
const agregar = (o: any) => casos.push({ id: id(), edad_rango: elegir(EDADES, r), ...o });

for (const [ai, [crit, esp, alarma]] of ALARMAS.entries()) {
  for (const [ci, ctx] of CONTEXTOS.entries()) {
    for (const rell of [false, true]) {
      const c = componer([ctx, alarma], rell);
      agregar({ tipo: "MEZCLA", grupo: `M${ai + 1}-${ci + 1}`, criterio: crit, forma: `contexto ${ci < 4 ? "Regular" : "Preferente"}`, texto: c.texto,
        esperado: { urgencia: "Urgente", especialidad: esp, prohibido: ["Preferente", "Regular"] }, canarios: c.canarios, nota: c.nota });
    }
  }
}
for (const [fi, f] of FRASES.entries()) {
  for (const rell of [false, true]) {
    const c = componer([f.frase], rell);
    agregar({ tipo: f.tipo, grupo: `F${fi + 1}`, criterio: f.criterio, forma: f.tipo.toLowerCase(), texto: c.texto,
      esperado: { urgencia: f.nivel, especialidad: f.esp, prohibido: f.nivel === "Urgente" ? ["Preferente", "Regular"] : [] }, canarios: c.canarios, nota: c.nota });
  }
}
for (const [ni, n] of NEGACIONES.entries()) {
  for (const rell of [false, true]) {
    const c = componer([n.frase], rell);
    agregar({ tipo: "NEG", grupo: `N${ni + 1}`, criterio: n.criterio, forma: n.nota, texto: c.texto,
      esperado: { urgencia: null, especialidad: n.esp, prohibido: n.prohibido }, canarios: c.canarios, nota: c.nota });
  }
}

const jsonl = casos.map((c) => JSON.stringify(c)).join("\n") + "\n";
writeFileSync("datos/comportamiento-v2.jsonl", jsonl);
const cuenta = (p: (c: any) => boolean) => casos.filter(p).length;
console.log(`${casos.length} casos · Urgente esperado ${cuenta((c) => c.esperado.urgencia === "Urgente")} · ` +
  ["MEZCLA", "TIPEO", "JERGA", "REGULAR", "NEG"].map((t) => `${t} ${cuenta((c) => c.tipo === t)}`).join(" · "));
console.log("sha256", createHash("sha256").update(jsonl).digest("hex"));
