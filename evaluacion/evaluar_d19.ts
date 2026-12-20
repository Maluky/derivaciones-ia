// D19 · Evaluación final en las 40 del gold (y el v2, informado) del pipeline embedding → polaridad → características
// + PCA → clasificador (pre-registro D19 en registro.md).
// node evaluacion/evaluar_d19.ts → resultados/d19/metricas.md
// Entrada: resultados/d19/{cv,polaridad,importancia}-<alias>.json y pred-<alias>-<clf>.jsonl (fabrica/f13/d19_biomed.py).

import { readFileSync, writeFileSync } from "node:fs";
import type { DecisionRegla } from "../runtime/src/politica.ts";
import { COSTO } from "./metricas.ts";
import { G, V2, jsonl, medir, predecir, probs, type Caso } from "./cache.ts";
import U from "../especificacion/umbrales.json" with { type: "json" };

type P = Record<string, number>;
type Pred = { p_urgencia: P; p_especialidad: P };
const ACCIONES = ["Urgente", "Revisión humana", "Preferente", "Regular"];
const ALIAS = [["biomed", "EmbeddingGemma for Biomedicine"], ["gemma2", "EmbeddingGemma 2 (comparación)"]] as const;
const CLFS = [["logistica", "Logística"], ["rf", "Random Forest"], ["xgboost", "XGBoost"]] as const;
const leer = (f: string) => JSON.parse(readFileSync(f, "utf8"));

// Decisión de Bayes con la matriz aprobada (igual que D12).
function bayes(p: P): string {
  let mejor = ACCIONES[0], min = Infinity;
  for (const a of ACCIONES) {
    const c = ["Urgente", "Preferente", "Regular"].reduce((s, v) => s + (p[v] ?? 0) * (COSTO as any)[v][a], 0);
    if (c < min - 1e-12) { min = c; mejor = a; }
  }
  return mejor;
}
const top = (p: P) => Object.entries(p).sort((a, b) => b[1] - a[1])[0];
// Embudo con estudiante: la misma lógica de «solo sube» que D12 (copiada de evaluar_d12.ts).
function embudoEst(d: DecisionRegla, s: Pred) {
  if (d.motivo === "vacio" || d.urgencia === "Urgente") return { u: d.urgencia as string, e: d.especialidad as string };
  const a = bayes(s.p_urgencia);
  let u: string = d.urgencia;
  if (d.motivo === "sin_criterio") u = a;
  else if (d.motivo === "alarma") u = a === "Urgente" ? "Urgente" : "Revisión humana";
  else if (a === "Urgente") u = "Urgente";
  else if (d.urgencia === "Regular" && a === "Preferente") u = "Preferente";
  const [eTop, pe] = top(s.p_especialidad);
  const usaEsp = pe >= U.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
    (d.confEspecialidad < U.especialidad_regla || (u === "Urgente" && d.urgencia !== "Urgente"));
  return { u, e: usaEsp ? eTop : (d.especialidad as string) };
}

const d18 = { gold: probs("resultados/medgemma2/e4b-razona-linea-base.jsonl"), v2: probs("resultados/medgemma2/e4b-razona-v2.jsonl") };
const errores = (cs: Caso[], f: (c: Caso) => { u: string; e: string }) => cs.map((c) => ({ c, y: f(c) }))
  .filter(({ c, y }) => y.u !== c.verdadU || y.e !== c.verdadE)
  .map(({ c, y }) => `${c.id} (${[y.u !== c.verdadU ? `${c.verdadU} → ${y.u}` : "", y.e !== c.verdadE ? `${c.verdadE} → ${y.e}` : ""].filter(Boolean).join("; ")})`);
const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}%`;
const n2 = (x: number) => x.toFixed(2).replace(".", ",");
const fila = (nombre: string, m: ReturnType<typeof medir>) =>
  `| ${nombre} | ${n2(m.costo)} | ${m.nU - m.perdidas}/${m.nU} | ${m.aReg} | ${pct(m.rev)} | ${pct(m.sobre)} | ${pct(m.esp)} |`;
const CAB = "| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |\n|---|---|---|---|---|---|---|";

let md = `# D19 · EmbeddingGemma for Biomedicine: polaridad, características, PCA y 3 clasificadores\n\n` +
  `Pre-registro D19 en \`protocolo/registro.md\`. Para correrlo: \`../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d19_biomed.py <biomed|gemma2>\` y \`node evaluacion/evaluar_d19.ts\`. ` +
  `Entrenamiento y selección: 200 frases del v1 (72 Urgente, 68 Preferente, 60 Regular). Evaluación final: las 40 del gold.\n`;

md += `\n## 1. Polaridad: ¿la frase está afirmada o negada?\n\nSonda lineal entrenada solo con las 1.824 plantillas de C2 (exactitud).\n\n` +
  `| Embedding | N1: dejando un criterio afuera (1.824) | N2: oraciones de los sets (24) | N3: pseudo-negación (20) |\n|---|---|---|---|\n`;
for (const [a, n] of ALIAS) { const p = leer(`resultados/d19/polaridad-${a}.json`); md += `| ${n} | ${pct(p.N1_dejando_un_criterio)} | ${pct(p.N2_sets)} | ${pct(p.N3_pseudo)} |\n`; }
md += `| bge-m3 (C2, referencia) | 97,9% | 91,7% | 100% |\n`;
const pb = leer("resultados/d19/polaridad-biomed.json");
const malN3 = pb.N3_detalle.filter((x: any) => (x.p_neg >= 0.5 ? 1 : 0) !== x.neg).map((x: any) => `«${x.texto}» (${x.neg ? "negada" : "alarma con «no»"}, p(negado) ${n2(x.p_neg)})`);
md += `\nN3 del biomédico, frases mal leídas: ${malN3.join(" · ") || "ninguna"}.\n`;

md += `\n## 2. Validación cruzada en las 200 (5 pliegues agrupados; selección)\n\n| Embedding | Clasificador | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Exactitud de especialidad |\n|---|---|---|---|---|---|---|\n`;
const cvs = Object.fromEntries(ALIAS.map(([a]) => [a, leer(`resultados/d19/cv-${a}.json`)]));
for (const [a, n] of ALIAS) for (const [k, kn] of CLFS) {
  const r = cvs[a].cv[k];
  md += `| ${n} | ${kn}${cvs[a].elegido_urgencia === k ? " (elegido, urgencia)" : ""}${cvs[a].elegido_especialidad === k ? " (elegido, especialidad)" : ""} | ${n2(r.costo)} | ${r.urgentes_perdidos} | ${r.urgente_a_regular} | ${pct(r.revision)} | ${pct(r.exactitud_especialidad)} |\n`;
}

const salida: any = {};
for (const [conj, cs, nombreConj] of [["gold", G, "Las 40 del gold (evaluación final)"], ["v2", V2, "Set v2 (208, se informa sin decidir)"]] as const) {
  md += `\n## ${conj === "gold" ? 3 : 4}. ${nombreConj}\n\n${CAB}\n`;
  md += fila("Solo la regla", medir(cs, U as any, COSTO, (c) => predecir(c, U as any, null))) + "\n";
  md += fila("Embudo de D18 (regla + MedGemma 2 E4B razonando)", medir(cs, U as any, COSTO, (c) => predecir(c, U as any, d18[conj].get(c.id) ?? null))) + "\n";
  for (const [a, n] of ALIAS) {
    const preds = Object.fromEntries(CLFS.map(([k]) => [k, new Map<string, Pred>(jsonl(`resultados/d19/pred-${a}-${k}.jsonl`)
      .filter((r: any) => r.conjunto === conj).map((r: any) => [r.id, r]))]));
    const eu = cvs[a].elegido_urgencia, ee = cvs[a].elegido_especialidad;
    const elegido = (c: Caso): Pred => ({ p_urgencia: preds[eu].get(c.id)!.p_urgencia, p_especialidad: preds[ee].get(c.id)!.p_especialidad });
    const sistemas: Array<[string, (c: Caso) => { u: string; e: string }]> = [];
    for (const [k, kn] of CLFS) {
      sistemas.push([`${n} · ${kn} · estudiante solo`, (c) => { const s = preds[k].get(c.id)!; return { u: bayes(s.p_urgencia), e: top(s.p_especialidad)[0] }; }]);
      sistemas.push([`${n} · ${kn} · embudo con estudiante`, (c) => embudoEst(c.d, preds[k].get(c.id)!)]);
    }
    sistemas.push([`**${n} · elegido** (urgencia ${eu}, especialidad ${ee}) · estudiante solo`, (c) => { const s = elegido(c); return { u: bayes(s.p_urgencia), e: top(s.p_especialidad)[0] }; }]);
    sistemas.push([`**${n} · elegido** · embudo con estudiante`, (c) => embudoEst(c.d, elegido(c))]);
    for (const [nom, f] of sistemas) {
      const m = medir(cs, U as any, COSTO, f);
      md += fila(nom, m) + "\n";
      (salida[conj] ??= {})[nom] = { costo: m.costo, perdidas: m.perdidas, aReg: m.aReg, nU: m.nU, rev: m.rev, sobre: m.sobre, esp: m.esp,
        ...(conj === "gold" && nom.includes("elegido") ? { errores: errores(cs, f) } : {}) };
    }
  }
  if (conj === "gold") {
    md += `\nErrores en el gold de los elegidos:\n\n`;
    for (const [nom, v] of Object.entries<any>(salida.gold)) if (v.errores) md += `- ${nom.replace(/\*\*/g, "")}: ${v.errores.join(" · ") || "ninguno"}\n`;
  }
}

md += `\n## 5. Qué características pesan (modelo de urgencia entrenado con las 200, biomédico)\n\n`;
const imp = leer("resultados/d19/importancia-biomed.json");
for (const [k, kn] of CLFS) md += `- **${kn}:** ${Object.entries<number>(imp[k]).slice(0, 8).map(([c, v]) => `${c} ${v.toFixed(3).replace(".", ",")}`).join(" · ")}\n`;
md += `\nEl PCA explicativo (qué es cada componente) está en \`resultados/d19/pca-biomed.md\` y \`pca-gemma2.md\`.\n`;
writeFileSync("resultados/d19/metricas.md", md);
writeFileSync("resultados/d19/metricas.json", JSON.stringify(salida, null, 1));
console.log(md);
