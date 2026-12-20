// D20a · Set de selección de 200, distribuido como las derivaciones reales, y análisis de fuentes (pre-registro D20a).
// node fabrica/f13/d20_seleccion.ts → resultados/d20/seleccion.jsonl y analisis-seleccion.md
// Fuentes (ninguna del gold ni del v2): el set v1 (etiqueta esperada de la especificación) y las frases de MedGemma de D11
// (solo si el maestro coincide con la intención). Las 80 sin etiqueta quedan fuera: 49 repiten el contenido clínico de un
// caso del gold. Solo dan la proporción de referencia (embudo de D18) y el relleno.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { azar } from "../azar.ts";

const jsonl = (f: string) => readFileSync(f, "utf8").trim().split("\n").map((l) => JSON.parse(l));
const OBJ = { Regular: 90, Preferente: 70, Urgente: 40 }; // 45/35/20: las 80 sin etiqueta según D18
const r = azar(20262001);
const barajar = <T>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
type Fila = { id: string; conjunto: string; fuente: string; grupo: string; urgencia: string; especialidad: string; forma: string; criterio: string };

const T = JSON.parse(readFileSync("resultados/tabla-casos.json", "utf8"));
const chunks = new Map(jsonl("resultados/f13/chunks.jsonl").map((c: any) => [`${c.conjunto}/${c.id}`, c]));
const ent = jsonl("resultados/d13/entrenamiento.jsonl");

// Referencia real: las 80 derivaciones sin etiqueta, con la urgencia y especialidad del embudo de D18 (no entran al set).
const reales: Fila[] = T.derivaciones.filter((x: any) => !x.etiquetada).map((x: any) => ({ id: x.id, conjunto: "derivaciones",
  fuente: "derivación sin etiqueta (D18)", grupo: x.id, urgencia: x.embudo_u, especialidad: x.embudo_e, forma: "derivación real", criterio: "" }));
const sel: Fila[] = [];
const cuenta = (u: string) => sel.filter((s) => s.urgencia === u).length;

// 2) v1: una variante por grupo (la de «relleno de la muestra» si hay), Urgentes por turnos entre criterios hasta la cuota.
const v1 = jsonl("datos/comportamiento-v1.jsonl").filter((c: any) => ["Urgente", "Preferente", "Regular"].includes(c.esperado.urgencia));
const porGrupo = new Map<string, any[]>();
for (const c of v1) (porGrupo.get(c.grupo) ?? porGrupo.set(c.grupo, []).get(c.grupo)!).push(c);
const uno = [...porGrupo.values()].map((cs) => barajar(cs.filter((c) => c.nota.startsWith("relleno de la muestra"))).concat(barajar(cs))[0]);
const deV1 = (c: any): Fila => ({ id: c.id, conjunto: "v1", fuente: "v1 (especificación)", grupo: c.grupo, urgencia: c.esperado.urgencia,
  especialidad: c.esperado.especialidad, forma: c.forma, criterio: c.criterio ?? "" });
for (const c of uno.filter((c) => c.esperado.urgencia !== "Urgente")) sel.push(deV1(c));
const urgV1 = new Map<string, any[]>();
for (const c of barajar(uno.filter((c) => c.esperado.urgencia === "Urgente"))) (urgV1.get(c.criterio ?? "-") ?? urgV1.set(c.criterio ?? "-", []).get(c.criterio ?? "-")!).push(c);
const critU = [...urgV1.keys()].sort();
while (cuenta("Urgente") < OBJ.Urgente && critU.some((k) => urgV1.get(k)!.length))
  for (const k of critU) if (urgV1.get(k)!.length && cuenta("Urgente") < OBJ.Urgente) sel.push(deV1(urgV1.get(k)!.pop()));

// 3) Frases de MedGemma (D11): solo si la etiqueta del maestro coincide con la intención con que se generaron.
const intencion = (f: string) => f.startsWith("medgemma negada") ? "Regular" : f.match(/afirmada ([UPR])/) ? ({ U: "Urgente", P: "Preferente", R: "Regular" } as any)[f.match(/afirmada ([UPR])/)![1]] : null;
const mg = ent.filter((x: any) => x.fuente.startsWith("medgemma ") && x.fuente !== "medgemma administrativa ADM" && intencion(x.fuente) === x.urgencia);
// Muestreo por déficit: en cada paso, la especialidad más por debajo de la distribución real (las 80 según D18) que
// tenga candidatas; dentro de ella, la fuente (criterio) menos usada. Así sigue la especialidad real y cubre los criterios.
const ESPS = ["Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental", "Otra"];
const objEsp = Object.fromEntries(ESPS.map((e) => [e, reales.filter((x) => x.especialidad === e).length / reales.length]));
const tomar = (filtro: (x: any) => boolean, n: number, u: string) => {
  const pool = barajar(mg.filter(filtro).filter((x: any) => !sel.some((s) => s.id === x.derivacion_id)));
  const usadas = new Map<string, number>();
  for (let k = 0; k < n && pool.length; k++) {
    const tot = sel.length + 1;
    const deficit = (e: string) => objEsp[e] * tot - sel.filter((s) => s.especialidad === e).length;
    const e = ESPS.filter((e) => pool.some((x: any) => x.especialidad === e)).sort((a, b) => deficit(b) - deficit(a))[0];
    const cand = pool.filter((x: any) => x.especialidad === e).sort((a: any, b: any) => (usadas.get(a.fuente) ?? 0) - (usadas.get(b.fuente) ?? 0));
    const x = cand[0];
    pool.splice(pool.indexOf(x), 1); usadas.set(x.fuente, (usadas.get(x.fuente) ?? 0) + 1);
    sel.push({ id: x.derivacion_id, conjunto: "medgemma", fuente: x.fuente, grupo: x.fuente, urgencia: u, especialidad: x.especialidad,
      forma: x.fuente.includes("negada") ? "negada" : "redacción libre", criterio: x.fuente.split(" ").pop() });
  }
};
tomar((x) => x.fuente.startsWith("medgemma afirmada U"), OBJ.Urgente - cuenta("Urgente"), "Urgente");
const faltaP = OBJ.Preferente - cuenta("Preferente"), faltaR = OBJ.Regular - cuenta("Regular");
tomar((x) => x.fuente.startsWith("medgemma afirmada P"), faltaP, "Preferente");
tomar((x) => x.fuente.startsWith("medgemma negada"), Math.ceil(faltaR / 2), "Regular");
tomar((x) => x.fuente.startsWith("medgemma afirmada R"), OBJ.Regular - cuenta("Regular"), "Regular");

// Textos para el cruce y el análisis
const texto = new Map<string, string>(ent.map((x: any) => [x.derivacion_id, x.texto]));
const clinicas = (s: Fila): string[] => {
  const c: any = s.conjunto === "medgemma" ? null : chunks.get(`${s.conjunto}/${s.id}`);
  if (!c) return [texto.get(s.id)!.trim().toLowerCase()];
  return c.chunks.filter((x: any) => x.n === 1 && !x.relleno && x.crudo).map((x: any) => x.crudo.toLowerCase());
};
const largo = (s: Fila) => (s.conjunto === "medgemma" ? texto.get(s.id)! : (chunks.get(`${s.conjunto}/${s.id}`) as any).chunks.filter((x: any) => x.n === 1).map((x: any) => x.crudo).join(" ")).split(/\s+/).length;
const relleno = (s: Fila) => s.conjunto === "medgemma" ? 0 : (chunks.get(`${s.conjunto}/${s.id}`) as any).chunks.filter((x: any) => x.n === 1 && x.relleno).length;
const gold = new Set(readFileSync("datos/etiquetas.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(",")[0]));
const GENERICA = "derivación desde atención primaria.";
const refs: Record<string, Set<string>[]> = { gold: [], v2: [] };
for (const c of jsonl("resultados/f13/chunks.jsonl") as any[]) {
  const k = c.conjunto === "v2" ? "v2" : c.conjunto === "derivaciones" && gold.has(c.id) ? "gold" : null;
  if (k) refs[k].push(new Set(c.chunks.filter((x: any) => x.n === 1 && !x.relleno && x.crudo && x.crudo.toLowerCase() !== GENERICA).map((x: any) => x.crudo.toLowerCase())));
}
const todas = Object.fromEntries(Object.entries(refs).map(([k, v]) => [k, new Set(v.flatMap((s) => [...s]))]));
const cruce = (a: Fila[]) => {
  const out: Record<string, { n: number; frac: Record<string, number>; iguales: Record<string, number> }> = {};
  for (const s of a) {
    const cs = clinicas(s).filter((t) => t !== GENERICA), f = s.fuente.replace(/ [UPR]\d$/, "");
    const o = (out[f] ??= { n: 0, frac: { gold: 0, v2: 0 }, iguales: { gold: 0, v2: 0 } }); o.n++;
    for (const k of ["gold", "v2"]) {
      if (cs.length) o.frac[k] += cs.filter((t) => todas[k].has(t)).length / cs.length;
      if (cs.length && refs[k].some((S) => S.size === cs.length && cs.every((t) => S.has(t)))) o.iguales[k]++;
    }
  }
  return Object.entries(out).map(([f, o]) => `| ${f} | ${o.n} | ${Math.round((o.frac.gold / o.n) * 100)}% · ${Math.round((o.frac.v2 / o.n) * 100)}% | ${o.iguales.gold} · ${o.iguales.v2} |`).join("\n");
};
// Análisis: el set nuevo contra D19 y contra las derivaciones reales
const d19 = new Set(JSON.parse(readFileSync("resultados/d19/seleccion.json", "utf8")).ids);
const v1todo = new Map(v1.map((c: any) => [c.id, c]));
const filasD19: Fila[] = [...d19].map((id) => deV1(v1todo.get(id)));
const dist = (a: Fila[], k: (s: Fila) => string) => { const m: Record<string, number> = {}; a.forEach((s) => (m[k(s)] = (m[k(s)] ?? 0) + 1)); return m; };
const pct = (m: Record<string, number>, n: number, orden: string[]) => orden.map((k) => `${k} ${Math.round(((m[k] ?? 0) / n) * 100)}%`).join(" · ");
const media = (a: Fila[], f: (s: Fila) => number) => (a.reduce((x, s) => x + f(s), 0) / a.length).toFixed(1).replace(".", ",");
const U = ["Urgente", "Preferente", "Regular"], E = ["Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental", "Otra"];
const resumen = (n: string, a: Fila[]) => `| ${n} | ${a.length} | ${new Set(a.map((s) => s.grupo)).size} | ${pct(dist(a, (s) => s.urgencia), a.length, U)} | ${pct(dist(a, (s) => s.especialidad), a.length, E)} | ${media(a, largo)} | ${media(a, relleno)} |`;
const formaPorUrg = (a: Fila[]) => U.map((u) => `${u}: ${Object.entries(dist(a.filter((s) => s.urgencia === u), (s) => s.forma)).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", ")}`).join("<br>");

let md = `# D20a · Análisis del set de selección\n\n## Fuentes y set nuevo\n\n` +
  `| Conjunto | n | Unidades independientes (grupos) | Urgencia | Especialidad | Palabras (media) | Fragmentos de relleno (media) |\n|---|---|---|---|---|---|---|\n` +
  resumen("D19: 200 del v1", filasD19) + "\n" + resumen("80 derivaciones sin etiqueta (D18), referencia real", reales) + "\n" + resumen("**D20a: set nuevo**", sel) + "\n" +
  `\n## Redacción por urgencia\n\n| Conjunto | Formas |\n|---|---|\n| D19 | ${formaPorUrg(filasD19)} |\n| D20a | ${formaPorUrg(sel)} |\n` +
  `\n## Origen del set nuevo\n\n${Object.entries(dist(sel, (s) => s.fuente.replace(/ [UPR]\d$/, ""))).map(([k, v]) => `- ${k}: ${v}`).join("\n")}\n` +
  `\nCriterios cubiertos (v1 y MedGemma): ${Object.entries(dist(sel.filter((s) => s.criterio), (s) => s.criterio)).sort().map(([k, v]) => `${k} ${v}`).join(" · ")}\n` +
  `\n## Cruce con el gold y el v2\n\nPor fuente: qué parte de las oraciones clínicas aparece en algún caso del gold o del v2, y cuántos textos tienen exactamente el mismo contenido clínico que un caso del gold o del v2 (sin contar «Derivación desde atención primaria.»).\n\n` +
  `| Fuente | n | Oraciones compartidas (gold · v2) | Contenido clínico idéntico (gold · v2) |\n|---|---|---|---|\n${cruce(reales)}\n${cruce(filasD19.map((f) => ({ ...f, fuente: "D19: v1" })))}\n${cruce(sel)}\n`;
mkdirSync("resultados/d20", { recursive: true });
writeFileSync("resultados/d20/analisis-seleccion.md", md);
writeFileSync("resultados/d20/seleccion.jsonl", sel.map((s) => JSON.stringify(s)).join("\n") + "\n");
console.log(md);
