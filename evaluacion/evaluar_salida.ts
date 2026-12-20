// node evaluacion/evaluar_salida.ts [salida.csv] → resultados/evaluacion.md y evaluacion.json
// Evalúa el componente tal como se entrega: lee cualquier salida.csv con el formato pedido y la compara con
// etiquetas.csv y con la regla simple de palabras clave. Revisa CA1, CA2 y CA3 sobre ese archivo (y sobre
// envios.jsonl de la misma carpeta, si existe), analiza los errores por tipo de derivación y muestra los
// textos vacíos y ambiguos del set v1.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { leerCsv } from "../runtime/src/csv.ts";
import { reglaIngenua } from "../runtime/src/linea_base.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { palabras } from "../runtime/src/texto.ts";
import { citasDe } from "../runtime/src/explicacion.ts";
import { COSTO, PREDS, VERDADES, type Pred, type Verdad } from "./metricas.ts";

const ruta = process.argv[2] ?? "resultados/salida.csv";
const sal = new Map(leerCsv(readFileSync(ruta, "utf8")).map((f) => [f.derivacion_id, f]));
const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const texto = new Map(der.map((f) => [f.derivacion_id, f.texto]));
const gold = leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).sort((a, b) => a.derivacion_id.localeCompare(b.derivacion_id));
const reglaGuia = existsSync("resultados/regla/salida.csv") ? new Map(leerCsv(readFileSync("resultados/regla/salida.csv", "utf8")).map((f) => [f.derivacion_id, f])) : null;
const simple = new Map(der.map((f) => [f.derivacion_id, reglaIngenua(ocultar(f.texto).texto)]));

type F = { id: string; v: Verdad; p: Pred; eV: string; eP: string };
const filas = (pred: (id: string) => { urgencia: string; especialidad: string } | undefined): F[] =>
  gold.map((g) => { const s = pred(g.derivacion_id); return { id: g.derivacion_id, v: g.urgencia as Verdad, p: (s?.urgencia ?? "Revisión humana") as Pred, eV: g.especialidad, eP: s?.especialidad ?? "" }; });
const pct = (a: number, b: number) => b ? `${(100 * a / b).toFixed(1).replace(".", ",")}%` : "—";
const dec = (x: number) => x.toFixed(2).replace(".", ",");
function resumen(fs: F[]) {
  const urg = fs.filter((f) => f.v === "Urgente"), noUrg = fs.filter((f) => f.v !== "Urgente");
  return {
    u_a_r: urg.filter((f) => f.p === "Regular").length,
    perdidos: urg.filter((f) => f.p === "Preferente" || f.p === "Regular").length,
    costo: fs.reduce((s, f) => s + COSTO[f.v][f.p], 0) / fs.length,
    revision: fs.filter((f) => f.p === "Revisión humana").length,
    sobre: noUrg.filter((f) => f.p === "Urgente").length,
    exU: fs.filter((f) => f.p === f.v).length,
    exE: fs.filter((f) => f.eP === f.eV).length,
    n: fs.length, nNo: noUrg.length,
  };
}
const sistemas: Array<[string, F[]]> = [["**Componente** (`" + ruta + "`)", filas((id) => sal.get(id))], ["Regla simple de palabras clave", filas((id) => simple.get(id))]];
if (reglaGuia && !ruta.includes("regla")) sistemas.push(["Regla de la guía sola (respaldo)", filas((id) => reglaGuia.get(id))]);
const R = sistemas.map(([n, f]) => [n, resumen(f)] as const);

let md = `# Evaluación del componente entregado\n\nGenerado por \`node evaluacion/evaluar_salida.ts ${ruta}\`. Matriz de costos en el README (sección 4).\n\n`;
md += `## 1. Las 40 etiquetadas (8 Urgentes)\n\n| Métrica | ${R.map(([n]) => n).join(" | ")} |\n|---|${R.map(() => "---").join("|")}|\n`;
const fila = (t: string, f: (r: ReturnType<typeof resumen>) => string) => (md += `| ${t} | ${R.map(([, r]) => f(r)).join(" | ")} |\n`);
fila("**Urgente → Regular (debe ser 0)**", (r) => String(r.u_a_r));
fila("Urgentes perdidos (→ Preferente o Regular)", (r) => String(r.perdidos));
fila("Costo esperado por derivación", (r) => dec(r.costo));
fila("Revisión humana", (r) => `${r.revision} (${pct(r.revision, r.n)})`);
fila("Sobre-triage (no urgentes como Urgente)", (r) => pct(r.sobre, r.nNo));
fila("Exactitud de urgencia", (r) => pct(r.exU, r.n));
fila("Exactitud de especialidad", (r) => pct(r.exE, r.n));
const comp = sistemas[0][1];
md += `\n**Matriz del componente** (fila = verdad, columna = propuesta)\n\n| Verdad \\ Propuesta | ${PREDS.join(" | ")} |\n|---|---|---|---|---|\n`;
for (const v of VERDADES) md += `| ${v} | ${PREDS.map((p) => comp.filter((f) => f.v === v && f.p === p).length).join(" | ")} |\n`;

// ---------------- CA1–CA3 sobre el archivo ----------------
const enviosRuta = join(dirname(ruta), "envios.jsonl");
const envios = existsSync(enviosRuta) ? readFileSync(enviosRuta, "utf8") : "";
const PII = /\+56[\d ]+\d|[\w.]+@[\w.-]+\.\w+|\d{1,2}\.?\d{3}\.?\d{3}-[\dkK]|Paciente ([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/g;
const conDatos = der.filter((f) => /\+56|@|\d{1,2}\.\d{3}\.\d{3}-/.test(f.texto));
const fugas: string[] = [];
const blob = readFileSync(ruta, "utf8") + envios;
for (const f of conDatos) for (const m of f.texto.matchAll(PII)) if (blob.includes(m[1] ?? m[0])) fugas.push(f.derivacion_id);
const ca3 = [...sal.values()].filter((s) => {
  const t = ocultar(texto.get(s.derivacion_id) ?? "").texto, c = citasDe(s.explicacion);
  return palabras(s.explicacion) > 30 || !c.length || !c.every((x) => t.includes(x));
}).map((s) => s.derivacion_id);
const ca1 = resumen(comp);
md += `\n## 2. Criterios de aceptación sobre este archivo\n\n`;
md += `- **CA1:** Urgente → Regular en las 40: **${ca1.u_a_r}**. En revisión humana: ${ca1.revision} de 40.\n`;
md += `- **CA2:** ${conDatos.length} derivaciones con teléfono, correo o RUT; fugas en la salida${envios ? " y en lo enviado al modelo" : ""}: **${fugas.length}**.\n`;
md += `- **CA3:** explicaciones con más de 30 palabras o sin una cita literal del texto: **${ca3.length}** de ${sal.size}. Máximo: ${Math.max(...[...sal.values()].map((s) => palabras(s.explicacion)))} palabras.\n`;

// ---------------- Errores por tipo de derivación ----------------
md += `\n## 3. Errores por tipo de derivación (las 40, componente)\n\n| Tipo | Casos | Urgencia exacta | Revisión | Urgencia en lugar seguro* | Especialidad exacta | Costo |\n|---|---|---|---|---|---|---|\n`;
const seguro = (f: F) => f.p === f.v || f.p === "Revisión humana" || (f.v !== "Urgente" && f.p === "Urgente") || (f.v === "Regular" && f.p === "Preferente");
const grupo = (t: string, fs: F[]) => { if (!fs.length) return; const r = resumen(fs); md += `| ${t} | ${fs.length} | ${pct(r.exU, fs.length)} | ${r.revision} | ${pct(fs.filter(seguro).length, fs.length)} | ${pct(r.exE, fs.length)} | ${dec(r.costo)} |\n`; };
for (const v of VERDADES) grupo(`Urgencia ${v}`, comp.filter((f) => f.v === v));
for (const e of [...new Set(gold.map((g) => g.especialidad))].sort()) grupo(e, comp.filter((f) => f.eV === e));
md += `\n\\* Exacta, revisión humana o un error hacia arriba (nunca una urgencia más baja que la verdadera).\n\n**Casos que no coinciden exactamente con la etiqueta:**\n\n`;
for (const f of comp.filter((f) => f.p !== f.v || f.eP !== f.eV))
  md += `- ${f.id} · etiqueta ${f.v} · ${f.eV} → ${f.p} · ${f.eP}: ${sal.get(f.id)!.explicacion}\n`;

// ---------------- Textos vacíos y ambiguos (set v1, casos borde) ----------------
if (existsSync("resultados/tabla-casos.json")) {
  const t = JSON.parse(readFileSync("resultados/tabla-casos.json", "utf8"));
  md += `\n## 4. Textos vacíos, ambiguos y casos borde (set v1)\n\nTomado de \`resultados/tabla-casos.json\` (\`node evaluacion/exportar_resultados.ts\`).\n\n| Caso | Qué prueba | Esperado | Prohibido | Regla simple | Regla de la guía | Componente |\n|---|---|---|---|---|---|---|\n`;
  const marca = (u: string, f: any) => (String(f.prohibido).split(" / ").includes(u) ? `✖ ${u}` : u);
  for (const f of t.comportamiento.filter((x: any) => x.tipo === "BORDE"))
    md += `| ${f.id} | ${f.nota} | ${f.esperado_u} | ${f.prohibido} | ${marca(f.ingenua_u, f)} | ${marca(f.regla_u, f)} | ${marca(f.embudo_u, f)} |\n`;
}
writeFileSync("resultados/evaluacion.md", md);
writeFileSync("resultados/evaluacion.json", JSON.stringify({ salida: ruta, sistemas: Object.fromEntries(R), ca2_fugas: fugas.length, ca3_fallos: ca3 }, null, 1));
console.log(md);
if (ca1.u_a_r || fugas.length || ca3.length) process.exitCode = 1;
