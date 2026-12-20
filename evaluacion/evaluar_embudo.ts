// node evaluacion/evaluar_embudo.ts [linea-base.jsonl]
// El embudo de arquitectura.md tal como está (regla con piso de la guía → modelo solo para lo no resuelto, umbrales
// provisionales de especificacion/umbrales.json), con un decisor que lee probabilidades ya calculadas por un modelo.

import { readFileSync, appendFileSync } from "node:fs";
import U_ from "../especificacion/umbrales.json" with { type: "json" };
import { leerCsv } from "../runtime/src/csv.ts";
import { clasificar, type Decisor, type Envio } from "../runtime/src/sistema.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { COSTO, PREDS, VERDADES, resumir, type Pred, type Verdad } from "./metricas.ts";

const archivo = process.argv[2] ?? "resultados/medgemma/linea-base.jsonl";
const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8"));
const gold = new Map(leerCsv(readFileSync("datos/etiquetas.csv", "utf8")).map((g) => [g.derivacion_id, g]));
const porTexto = new Map<string, { p_urgencia: Record<string, number>; p_especialidad: Record<string, number> }>();
const lb = readFileSync(archivo, "utf8").trim().split("\n").map((l) => JSON.parse(l));
for (const r of lb) porTexto.set(ocultar(der.find((f) => f.derivacion_id === r.derivacion_id)!.texto).texto, r);

const decisor: Decisor = {
  nombre: "MedGemma-E4B",
  decidir: async (t) => {
    const r = porTexto.get(t);
    if (!r) throw new Error("sin probabilidades para este texto");
    const { Urgente, Preferente, Regular } = r.p_urgencia;
    return { urgencia: { Urgente, Preferente, Regular }, especialidad: r.p_especialidad };
  },
};

const envios: Envio[] = [];
const res = new Map<string, Awaited<ReturnType<typeof clasificar>>>();
for (const f of der) res.set(f.derivacion_id, await clasificar(f.derivacion_id, f.texto, { decisor, envios }));
const ids = [...gold.keys()].sort();
const R = resumir(ids.map((id) => ({ verdad: gold.get(id)!.urgencia as Verdad, pred: res.get(id)!.urgencia as Pred, espV: gold.get(id)!.especialidad, espP: res.get(id)!.especialidad })));
const resueltos = [...res.values()].filter((r) => r.detalle.etapa === "modelo" && r.urgencia !== "Revisión humana").length;

const md = `
## 5. Embudo de la arquitectura con MedGemma como decisor

Regla con piso de la guía → MedGemma en todo lo que la regla no deja como Urgente (${envios.length} de 120 envíos; en lo ya resuelto solo puede subir) → umbrales de \`especificacion/umbrales.json\` v${U_.version} (Urgente ≥ ${U_.urgente}; Preferente ≥ ${U_.preferente}; Regular ≥ ${U_.regular}).

| Métrica (las 40) | Embudo |
|---|---|
| **Urgente → Regular** | ${R.urgenteARegular} |
| Sub-triage de Urgentes | ${R.subtriageUrgente} |
| Recall de Urgente | ${Math.round(R.recallUrgente * R.urgentes)}/${R.urgentes} |
| Costo esperado por derivación | ${R.costoMedio.toFixed(2)} |
| Tasa de revisión humana | ${(100 * R.tasaRevision).toFixed(1)}% |
| Exactitud de urgencia | ${(100 * R.exactitudUrgencia).toFixed(1)}% |
| Exactitud de especialidad | ${(100 * R.exactitudEspecialidad).toFixed(1)}% |

| Verdad \\ Propuesta | ${PREDS.join(" | ")} |
|---|---|---|---|---|
${VERDADES.map((v) => `| ${v} | ${PREDS.map((p) => R.confusion[v][p]).join(" | ")} |`).join("\n")}

- En las 120, el modelo resolvió ${resueltos} de los ${envios.length} casos que la regla dejaba en revisión.
- Probabilidad de Urgente que el modo decisión dio a DER-027 (Urgente que la generación propuso como Preferente): ${lb.find((r) => r.derivacion_id === "DER-027").p_urgencia.Urgente}.
- Costo según la matriz: ${ids.reduce((s, id) => s + COSTO[gold.get(id)!.urgencia as Verdad][res.get(id)!.urgencia as Pred], 0)} en total.
`;
appendFileSync("resultados/medgemma/metricas.md", md);
console.log(md);
