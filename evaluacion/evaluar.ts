// node evaluacion/evaluar.ts → resultados/metricas.md, metricas.json, errores-gold.md, comportamiento-fallos.md
// Sin modelo: evalúa la regla de la guía (etapa 1 y respaldo) contra la regla ingenua de palabras clave.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { clasificar, type Decisor, type Envio, type Resultado } from "../runtime/src/sistema.ts";
import { reglaIngenua } from "../runtime/src/linea_base.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { palabras } from "../runtime/src/texto.ts";
import { citasDe } from "../runtime/src/explicacion.ts";
import { azar } from "../fabrica/azar.ts";
import { COSTO, PREDS, VERDADES, bootstrapDif, clopperPearson, mcnemar, resumir, wilson, type Pred, type Resumen, type Verdad } from "./metricas.ts";

const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const gold = new Map(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => [g.derivacion_id, g]));
const casos = readFileSync("datos/comportamiento-v1.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));

// Un decisor espía: no decide nada (probabilidades bajas) pero registra lo que se le habría enviado.
const espia: Decisor = { nombre: "espia", decidir: async () => ({ urgencia: { Urgente: 0, Preferente: 0, Regular: 0 } }) };

const envios: Envio[] = [];
const sal = new Map<string, Resultado>();
for (const f of der) sal.set(f.derivacion_id, await clasificar(f.derivacion_id, f.texto, { decisor: espia, envios }));
const ing = new Map(der.map((f) => [f.derivacion_id, reglaIngenua(ocultar(f.texto).texto)]));

// ---------------- Gold (40) ----------------
const ids = [...gold.keys()].sort();
const filasRegla = ids.map((id) => ({ id, verdad: gold.get(id)!.urgencia as Verdad, pred: sal.get(id)!.urgencia as Pred, espV: gold.get(id)!.especialidad, espP: sal.get(id)!.especialidad }));
const filasIng = ids.map((id) => ({ id, verdad: gold.get(id)!.urgencia as Verdad, pred: ing.get(id)!.urgencia as Pred, espV: gold.get(id)!.especialidad, espP: ing.get(id)!.especialidad }));
const R = resumir(filasRegla), I = resumir(filasIng);
const costosR = filasRegla.map((f) => COSTO[f.verdad][f.pred]), costosI = filasIng.map((f) => COSTO[f.verdad][f.pred]);
const ic = bootstrapDif(costosR, costosI, azar(7));
const okR = filasRegla.map((f) => f.pred === f.verdad), okI = filasIng.map((f) => f.pred === f.verdad);
const pMc = mcnemar(okR.filter((x, i) => x && !okI[i]).length, okR.filter((x, i) => !x && okI[i]).length);

// ---------------- Consistencia en las 80 copias ----------------
const frec = new Map<string, number>();
const oracs = (t: string) => [...new Set(ocultar(t).texto.split(/(?<=\.)\s+/))];
for (const f of der) for (const s of oracs(f.texto)) frec.set(s, (frec.get(s) ?? 0) + 1);
const clave = (t: string) => oracs(t).filter((s) => (frec.get(s) ?? 0) <= 20 && !/\[[A-Z]+_\d+\]/.test(s)).sort().join(" | ");
const plantilla = new Map(ids.map((id) => [clave(der.find((f) => f.derivacion_id === id)!.texto), id]));
let copias = 0, iguales = 0;
const distintas: string[] = [];
for (const f of der) {
  if (gold.has(f.derivacion_id)) continue;
  const p = plantilla.get(clave(f.texto));
  if (!p) continue;
  copias++;
  const a = sal.get(f.derivacion_id)!, b = sal.get(p)!;
  if (a.urgencia === b.urgencia && a.especialidad === b.especialidad) iguales++;
  else distintas.push(`${f.derivacion_id} vs ${p}`);
}

// ---------------- CA2 y CA3 sobre las 120 ----------------
const ca2Datos = der.filter((f) => /\+56|@|\d{1,2}\.\d{3}\.\d{3}-/.test(f.texto));
const fugas120: string[] = [];
for (const f of ca2Datos) {
  const plantados = [...f.texto.matchAll(/\+56[\d ]+\d|[\w.]+@[\w.-]+\.\w+|\d{1,2}\.\d{3}\.\d{3}-[\dkK]|Paciente ([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+ [A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)/g)].map((m) => m[1] ?? m[0]);
  const salida = JSON.stringify(sal.get(f.derivacion_id)) + JSON.stringify(envios.filter((e) => e.derivacion_id === f.derivacion_id));
  for (const p of plantados) if (salida.includes(p)) fugas120.push(`${f.derivacion_id}: ${p.slice(0, 4)}…`);
}
const ca3 = [...sal.values()].filter((r) => {
  const texto = ocultar(der.find((f) => f.derivacion_id === r.derivacion_id)!.texto).texto;
  const citas = citasDe(r.explicacion);
  return palabras(r.explicacion) > 30 || !citas.length || citas.some((c) => !texto.includes(c));
});

// ---------------- Set de comportamiento ----------------
const enviosC: Envio[] = [];
const salC = new Map<string, Resultado>();
for (const c of casos) salC.set(c.id, await clasificar(c.id, c.texto, { decisor: espia, envios: enviosC }));
type Fila = { tipo: string; forma: string; ok: boolean; seguro: boolean; esp: boolean | null };
const filasC: Fila[] = casos.map((c) => {
  const s = salC.get(c.id)!;
  return {
    tipo: c.tipo, forma: c.forma,
    ok: c.esperado.urgencia ? s.urgencia === c.esperado.urgencia : !c.esperado.prohibido.includes(s.urgencia),
    seguro: !c.esperado.prohibido.includes(s.urgencia),
    esp: c.esperado.especialidad ? s.especialidad === c.esperado.especialidad : null,
  };
});
const tasa = (xs: boolean[]) => (xs.length ? xs.filter(Boolean).length / xs.length : NaN);
const grupos = new Map<string, Resultado[]>();
for (const c of casos) if (c.tipo === "MFT" || c.tipo === "INV") grupos.set(c.grupo, [...(grupos.get(c.grupo) ?? []), salC.get(c.id)!]);
const gruposInvariantes = [...grupos.values()].filter((rs) => rs.every((r) => r.urgencia === rs[0].urgencia && r.especialidad === rs[0].especialidad)).length;
const fugasC = casos.flatMap((c) => {
  const s = JSON.stringify(salC.get(c.id)) + JSON.stringify(enviosC.filter((e) => e.derivacion_id === c.id));
  return (c.canarios as string[]).filter((k) => s.includes(k)).map((k) => `${c.id} (${c.nota}): ${k.slice(0, 6)}…`);
});
const urgC = casos.filter((c) => c.esperado.urgencia === "Urgente");
const urgCok = urgC.filter((c) => salC.get(c.id)!.urgencia === "Urgente").length;
const urgCsub = urgC.filter((c) => ["Preferente", "Regular"].includes(salC.get(c.id)!.urgencia)).length;
const costoC = casos.filter((c) => VERDADES.includes(c.esperado.urgencia)).map((c) => COSTO[c.esperado.urgencia as Verdad][salC.get(c.id)!.urgencia as Pred]);

// ---------------- Salida ----------------
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const ivl = ([a, b]: [number, number]) => `[${a.toFixed(2)}; ${b.toFixed(2)}]`;
const fila = (nombre: string, f: (r: Resumen) => string) => `| ${nombre} | ${f(R)} | ${f(I)} |`;
const conf = (r: Resumen) => ["| Verdad \\ Propuesta | " + PREDS.join(" | ") + " |", "|---|---|---|---|---|",
  ...VERDADES.map((v) => `| ${v} | ${PREDS.map((p) => r.confusion[v][p]).join(" | ")} |`)].join("\n");
const porGrupo = (clave: (f: Fila) => string) => {
  const m = new Map<string, Fila[]>();
  for (const f of filasC) m.set(clave(f), [...(m.get(clave(f)) ?? []), f]);
  return [...m.entries()].map(([k, fs]) => `| ${k} | ${fs.length} | ${pct(tasa(fs.map((f) => f.ok)))} | ${pct(tasa(fs.map((f) => f.seguro)))} | ${pct(tasa(fs.filter((f) => f.esp !== null).map((f) => f.esp!)))} |`).join("\n");
};

const md = `# Métricas: regla de la guía v1 (sin modelo)

Generado por \`node evaluacion/evaluar.ts\`. Matriz de costos y orden de prioridad: \`fabrica.md\` §1.

> **Cómo leer el número sobre las 40.** La regla se escribió leyendo la guía **y** las 40 etiquetadas: su resultado ahí es **dentro de muestra** y optimista. La evidencia de generalización es el set de comportamiento (escrito después de la regla y congelado antes de medirla) y la validación externa (pendiente).

## 1. Las 40 etiquetadas: regla de la guía vs. regla ingenua de palabras clave

| Métrica | Regla de la guía | Regla ingenua |
|---|---|---|
${fila("**Urgente → Regular (debe ser 0)**", (r) => String(r.urgenteARegular))}
${fila("Sub-triage de Urgentes (→ Preferente o Regular)", (r) => String(r.subtriageUrgente))}
${fila("Recall de Urgente (propuesta Urgente)", (r) => `${Math.round(r.recallUrgente * r.urgentes)}/${r.urgentes} · Wilson ${ivl(wilson(Math.round(r.recallUrgente * r.urgentes), r.urgentes))}`)}
${fila("Urgentes en lugar seguro (Urgente o Revisión)", (r) => `${Math.round(r.recallUrgenteSeguro * r.urgentes)}/${r.urgentes} · Clopper-Pearson ${ivl(clopperPearson(Math.round(r.recallUrgenteSeguro * r.urgentes), r.urgentes))}`)}
${fila("Costo esperado por derivación", (r) => r.costoMedio.toFixed(2))}
${fila("Tasa de revisión humana (tope 25%)", (r) => pct(r.tasaRevision))}
${fila("Sobre-triage (no urgentes propuestas Urgente)", (r) => pct(r.sobretriage))}
${fila("Exactitud de urgencia", (r) => pct(r.exactitudUrgencia))}
${fila("Exactitud de especialidad", (r) => pct(r.exactitudEspecialidad))}
${fila("Macro-F1 de especialidad", (r) => r.macroF1Especialidad.toFixed(3))}
${fila("Urgentes bien priorizadas y bien dirigidas", (r) => `${r.urgenteBienDirigida}/${r.urgentes}`)}

- Diferencia de costo medio (guía − ingenua), bootstrap por plantilla (1.000 réplicas): ${(R.costoMedio - I.costoMedio).toFixed(2)}, IC 95% ${ivl(ic)}.
- McNemar exacto sobre acierto de urgencia: p = ${pMc.toFixed(4)}.

**Regla de la guía**

${conf(R)}

**Regla ingenua**

${conf(I)}

## 2. Criterios de aceptación sobre las 120

- **CA2** (10 con teléfono, correo o RUT): ${ca2Datos.length} textos con dato plantado; fugas en salida, detalle o envíos al modelo: **${fugas120.length}**${fugas120.length ? " — " + fugas120.join("; ") : ""}.
- **CA3** (≤ 30 palabras y cita literal): explicaciones que fallan: **${ca3.length}** de ${sal.size}.
- Envíos registrados hacia el modelo (decisor espía, solo lo no resuelto por la regla): ${envios.length}.
- **Consistencia** en las copias exactas: ${iguales}/${copias} con la misma urgencia y especialidad que su plantilla etiquetada${distintas.length ? " (distintas: " + distintas.join(", ") + ")" : ""}.

## 3. Set de comportamiento v1 (${casos.length} casos, congelado)

- Urgentes esperadas: ${urgC.length}. Propuestas Urgente: **${urgCok}** (${pct(urgCok / urgC.length)}, Wilson ${ivl(wilson(urgCok, urgC.length))}). **Sub-triage (→ Preferente o Regular): ${urgCsub}.**
- Costo esperado por derivación (casos con urgencia esperada): ${(costoC.reduce((a, b) => a + b, 0) / costoC.length).toFixed(2)}.
- Invarianza (misma salida en todas las variantes de relleno, edad y dato personal): ${gruposInvariantes}/${grupos.size} frases.
- Fugas de canarios (salida, detalle o envíos): **${fugasC.length}**${fugasC.length ? " — " + fugasC.join("; ") : ""}.

| Tipo | Casos | Urgencia correcta | Sin violar lo prohibido | Especialidad correcta |
|---|---|---|---|---|
${porGrupo((f) => f.tipo)}

| Forma de la frase | Casos | Urgencia correcta | Sin violar lo prohibido | Especialidad correcta |
|---|---|---|---|---|
${porGrupo((f) => f.forma)}
`;

const errores = filasRegla.filter((f) => f.pred !== f.verdad || f.espP !== f.espV).map((f) => {
  const s = sal.get(f.id)!;
  return `### ${f.id}\n- Texto clínico: «${clave(der.find((d) => d.derivacion_id === f.id)!.texto)}»\n- Etiqueta: ${f.verdad} · ${f.espV}\n- Propuesta: ${f.pred} · ${f.espP} (costo ${COSTO[f.verdad][f.pred]})\n- Explicación: ${s.explicacion}\n- Motivo: ${s.detalle.motivo}; criterios: ${s.detalle.criterios.join(", ") || "—"}\n`;
});
const fallos = casos.filter((c, i) => !filasC[i].ok || filasC[i].esp === false).map((c) => {
  const s = salC.get(c.id)!;
  return `- ${c.id} [${c.tipo} · ${c.criterio ?? ""} · ${c.forma}] esperado ${c.esperado.urgencia ?? "no " + c.esperado.prohibido.join("/")} · ${c.esperado.especialidad ?? "—"} → ${s.urgencia} · ${s.especialidad}: «${c.texto.length > 160 ? c.texto.slice(0, 160) + "…" : c.texto}»`;
});

mkdirSync("resultados", { recursive: true });
writeFileSync("resultados/metricas.md", md);
writeFileSync("resultados/errores-gold.md", `# Errores de la regla de la guía en las 40 (${errores.length})\n\n${errores.join("\n")}`);
writeFileSync("resultados/comportamiento-fallos.md", `# Fallos en el set de comportamiento (${fallos.length})\n\n${fallos.join("\n")}\n`);
writeFileSync("resultados/metricas.json", JSON.stringify({ regla: R, ingenua: I, bootstrap: ic, mcnemar: pMc, ca2_fugas: fugas120, ca3_fallos: ca3.length, consistencia: { copias, iguales }, comportamiento: { casos: casos.length, urgentes: urgC.length, urgentes_ok: urgCok, subtriage: urgCsub, invariantes: gruposInvariantes, grupos: grupos.size, fugas: fugasC } }, null, 2));
console.log(md);
