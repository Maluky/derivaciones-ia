// node evaluacion/evaluar_medgemma.ts → resultados/medgemma/metricas.md
// Compara la línea base de MedGemma 2 E4B sin ajuste (generación y modo decisión) con la regla de la guía.

import { readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { clasificar, type Resultado } from "../runtime/src/sistema.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { palabras } from "../runtime/src/texto.ts";
import { azar } from "../fabrica/azar.ts";
import { COSTO, PREDS, VERDADES, bootstrapDif, mcnemar, resumir, wilson, type Pred, type Resumen, type Verdad } from "./metricas.ts";

const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const gold = new Map(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => [g.derivacion_id, g]));
const lb = readFileSync("resultados/medgemma/linea-base.jsonl", "utf8").trim().split("\n").map((l) => JSON.parse(l));
const meta = JSON.parse(readFileSync("resultados/medgemma/linea-base-meta.json", "utf8"));
const ESPS = ["Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental", "Otra"];
const texto = new Map(der.map((f) => [f.derivacion_id, ocultar(f.texto).texto]));

// ---------- Lectura de la generación ----------
interface Gen { valido: boolean; urgencia: Pred; especialidad: string; explicacion: string; cita: string }
function leer(cruda: string): Gen {
  const m = cruda.match(/\{[\s\S]*\}/);
  try {
    const j = JSON.parse(m ? m[0] : "");
    const ok = PREDS.includes(j.urgencia) && ESPS.includes(j.especialidad);
    return { valido: ok, urgencia: ok ? j.urgencia : "Revisión humana", especialidad: ok ? j.especialidad : "Otra", explicacion: String(j.explicacion ?? ""), cita: String(j.cita ?? "") };
  } catch {
    return { valido: false, urgencia: "Revisión humana", especialidad: "Otra", explicacion: "", cita: "" };
  }
}
const argmax = (p: Record<string, number>) => Object.entries(p).sort((a, b) => b[1] - a[1])[0][0];
const G = new Map(lb.map((r) => [r.derivacion_id, leer(r.generacion)]));
const DEC = new Map(lb.map((r) => [r.derivacion_id, { urgencia: argmax(r.p_urgencia) as Pred, especialidad: argmax(r.p_especialidad), p: r.p_urgencia as Record<string, number> }]));

const regla = new Map<string, Resultado>();
for (const f of der) regla.set(f.derivacion_id, await clasificar(f.derivacion_id, f.texto));

// ---------- Las 40 ----------
const ids = [...gold.keys()].sort();
const filas = (pred: (id: string) => { urgencia: Pred; especialidad: string }) => ids.map((id) => ({
  id, verdad: gold.get(id)!.urgencia as Verdad, pred: pred(id).urgencia, espV: gold.get(id)!.especialidad, espP: pred(id).especialidad,
}));
const fG = filas((id) => G.get(id)!), fD = filas((id) => DEC.get(id)!), fR = filas((id) => regla.get(id)!);
const [RG, RD, RR] = [resumir(fG), resumir(fD), resumir(fR)];
const costo = (fs: typeof fG) => fs.map((f) => COSTO[f.verdad][f.pred]);
const ok = (fs: typeof fG) => fs.map((f) => f.pred === f.verdad);
const mc = (a: boolean[], b: boolean[]) => mcnemar(a.filter((x, i) => x && !b[i]).length, a.filter((x, i) => !x && b[i]).length);

// Brier del modo decisión: binario para «es Urgente» y multiclase sobre las 4 opciones.
const brierU = ids.reduce((s, id) => s + ((DEC.get(id)!.p.Urgente ?? 0) - (gold.get(id)!.urgencia === "Urgente" ? 1 : 0)) ** 2, 0) / ids.length;
const brierM = ids.reduce((s, id) => s + PREDS.reduce((t, o) => t + ((DEC.get(id)!.p[o] ?? 0) - (gold.get(id)!.urgencia === o ? 1 : 0)) ** 2, 0), 0) / ids.length;

// ---------- CA3 sobre lo que escribe el modelo (las 120) ----------
const todos = [...G.entries()];
const validos = todos.filter(([, g]) => g.valido).length;
const largas = todos.filter(([, g]) => palabras(g.explicacion) > 30).length;
const citaLiteral = todos.filter(([id, g]) => g.cita && texto.get(id)!.includes(g.cita)).length;
const citaInventada = todos.filter(([id, g]) => g.cita && !texto.get(id)!.includes(g.cita) && !texto.get(id)!.toLowerCase().includes(g.cita.toLowerCase().replace(/[.«»"]/g, "").trim()));

// ---------- Copias y las 80 sin etiqueta ----------
const frec = new Map<string, number>();
const oracs = (t: string) => [...new Set(ocultar(t).texto.split(/(?<=\.)\s+/))];
for (const f of der) for (const s of oracs(f.texto)) frec.set(s, (frec.get(s) ?? 0) + 1);
const clave = (t: string) => oracs(t).filter((s) => (frec.get(s) ?? 0) <= 20 && !/\[[A-Z]+_\d+\]/.test(s)).sort().join(" | ");
const plantilla = new Map(ids.map((id) => [clave(der.find((f) => f.derivacion_id === id)!.texto), id]));
function consistencia(m: Map<string, { urgencia: string; especialidad: string }>) {
  let n = 0, iguales = 0;
  for (const f of der) {
    if (gold.has(f.derivacion_id)) continue;
    const p = plantilla.get(clave(f.texto));
    if (!p) continue;
    n++;
    const a = m.get(f.derivacion_id)!, b = m.get(p)!;
    if (a.urgencia === b.urgencia && a.especialidad === b.especialidad) iguales++;
  }
  return `${iguales}/${n}`;
}
const sinEtiqueta = der.map((f) => f.derivacion_id).filter((id) => !gold.has(id));
const cruce = (m: Map<string, { urgencia: string }>) => {
  const t: Record<string, Record<string, number>> = {};
  for (const id of sinEtiqueta) { const r = regla.get(id)!.urgencia, x = m.get(id)!.urgencia; (t[r] ??= {})[x] = (t[r][x] ?? 0) + 1; }
  return ["| Regla \\ MedGemma (generación) | " + PREDS.join(" | ") + " |", "|---|---|---|---|---|",
    ...PREDS.map((r) => `| ${r} | ${PREDS.map((x) => t[r]?.[x] ?? 0).join(" | ")} |`)].join("\n");
};
const acuerdo = (m: Map<string, { urgencia: string; especialidad: string }>) =>
  sinEtiqueta.filter((id) => m.get(id)!.urgencia === regla.get(id)!.urgencia).length;

// ---------- Salida ----------
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const ivl = ([a, b]: [number, number]) => `[${a.toFixed(2)}; ${b.toFixed(2)}]`;
const col = (f: (r: Resumen) => string) => `${f(RG)} | ${f(RD)} | ${f(RR)}`;
const conf = (r: Resumen) => ["| Verdad \\ Propuesta | " + PREDS.join(" | ") + " |", "|---|---|---|---|---|",
  ...VERDADES.map((v) => `| ${v} | ${PREDS.map((p) => r.confusion[v][p]).join(" | ")} |`)].join("\n");
const n = (r: Resumen, k: "recallUrgente" | "recallUrgenteSeguro") => Math.round(r[k] * r.urgentes);
const seg = lb.reduce((s, r) => s + r.seg_total, 0) / lb.length;
const errores = fG.filter((f) => f.pred !== f.verdad || f.espP !== f.espV).map((f) => {
  const g = G.get(f.id)!;
  return `- **${f.id}** · etiqueta ${f.verdad} · ${f.espV} → MedGemma ${f.pred} · ${f.espP} (costo ${COSTO[f.verdad][f.pred]}; regla: ${regla.get(f.id)!.urgencia}). «${clave(der.find((d) => d.derivacion_id === f.id)!.texto)}» — explica: ${g.explicacion || "(sin JSON válido)"}`;
});

const md = `# Línea base: MedGemma 2 E4B sin ajuste

Modelo \`${meta.modelo}\`, sin ajuste ni ejemplos, razonamiento ${meta.razonamiento}, generación sin muestreo. Prompt fijado antes de correr (sha256 \`${meta.prompt_sha256.slice(0, 12)}…\`), con la guía literal y los textos ya ocultos. **Sobre las 40 es fuera de muestra** (el prompt no se ajustó mirando etiquetas); la regla, en cambio, es dentro de muestra.

Tiempo medio por derivación en la RTX 5090: ${seg.toFixed(1)} s (generación + 10 pasadas del modo decisión). Total: ${meta.segundos_total} s.

## 1. Las 40 etiquetadas

| Métrica | MedGemma · generación | MedGemma · modo decisión | Regla de la guía |
|---|---|---|---|
| **Urgente → Regular (debe ser 0)** | ${col((r) => String(r.urgenteARegular))} |
| Sub-triage de Urgentes (→ Preferente o Regular) | ${col((r) => String(r.subtriageUrgente))} |
| Recall de Urgente | ${col((r) => `${n(r, "recallUrgente")}/${r.urgentes} · Wilson ${ivl(wilson(n(r, "recallUrgente"), r.urgentes))}`)} |
| Urgentes en lugar seguro (Urgente o Revisión) | ${col((r) => `${n(r, "recallUrgenteSeguro")}/${r.urgentes}`)} |
| Costo esperado por derivación | ${col((r) => r.costoMedio.toFixed(2))} |
| Tasa de revisión humana (tope 25%) | ${col((r) => pct(r.tasaRevision))} |
| Sobre-triage | ${col((r) => pct(r.sobretriage))} |
| Exactitud de urgencia | ${col((r) => pct(r.exactitudUrgencia))} |
| Exactitud de especialidad | ${col((r) => pct(r.exactitudEspecialidad))} |
| Macro-F1 de especialidad | ${col((r) => r.macroF1Especialidad.toFixed(3))} |
| Urgentes bien priorizadas y bien dirigidas | ${col((r) => `${r.urgenteBienDirigida}/${r.urgentes}`)} |

- Brier del modo decisión: «es Urgente» ${brierU.toFixed(3)} · multiclase (4 opciones) ${brierM.toFixed(3)}.
- Diferencia de costo medio (MedGemma generación − regla), bootstrap por plantilla: ${(RG.costoMedio - RR.costoMedio).toFixed(2)}, IC 95% ${ivl(bootstrapDif(costo(fG), costo(fR), azar(7)))}. McNemar (acierto de urgencia): p = ${mc(ok(fG), ok(fR)).toFixed(4)}.
- Diferencia de costo medio (modo decisión − regla): ${(RD.costoMedio - RR.costoMedio).toFixed(2)}, IC 95% ${ivl(bootstrapDif(costo(fD), costo(fR), azar(7)))}. McNemar: p = ${mc(ok(fD), ok(fR)).toFixed(4)}.

**MedGemma · generación**

${conf(RG)}

**MedGemma · modo decisión**

${conf(RD)}

## 2. Lo que escribe el modelo (las 120)

- JSON válido con opciones de la lista: ${validos}/120.
- Explicaciones de más de 30 palabras: ${largas}.
- Citas copiadas literalmente del texto: ${citaLiteral}/120. Citas que no están en el texto ni ignorando mayúsculas y puntuación: **${citaInventada.length}**${citaInventada.length ? " (" + citaInventada.slice(0, 8).map(([id, g]) => `${id}: «${g.cita.slice(0, 50)}»`).join("; ") + ")" : ""}.

## 3. Consistencia y las 80 sin etiqueta

- Copias exactas con la misma urgencia y especialidad que su plantilla: generación ${consistencia(G)} · modo decisión ${consistencia(DEC)} · regla ${consistencia(regla)}.
- Acuerdo de urgencia con la regla en las 80 sin etiqueta: generación ${acuerdo(G)}/80 · modo decisión ${acuerdo(DEC)}/80.

${cruce(G)}

## 4. Errores de la generación en las 40 (${errores.length})

${errores.join("\n")}
`;
writeFileSync("resultados/medgemma/metricas.md", md);
console.log(md);
