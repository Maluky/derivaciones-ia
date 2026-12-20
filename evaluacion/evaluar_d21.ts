// D21 · Red de atención ajustada y elegida con tope de revisión: grilla y evaluación final (pre-registro D21 en registro.md).
// node evaluacion/evaluar_d21.ts → resultados/d21/metricas.md y metricas.json
// Entrada: resultados/d21/cv.json, pred-elegida.jsonl y atencion-elegida.jsonl (fabrica/f13/d21_red.py).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { DecisionRegla } from "../runtime/src/politica.ts";
import { COSTO } from "./metricas.ts";
import { G, V2, jsonl, medir, predecir, probs, type Caso } from "./cache.ts";
import U from "../especificacion/umbrales.json" with { type: "json" };

type P = Record<string, number>;
const ACCIONES = ["Urgente", "Revisión humana", "Preferente", "Regular"];
const meta = JSON.parse(readFileSync("resultados/d21/cv.json", "utf8"));

function bayes(p: P): string {
  let mejor = ACCIONES[0], min = Infinity;
  for (const a of ACCIONES) {
    const c = ["Urgente", "Preferente", "Regular"].reduce((s, v) => s + (p[v] ?? 0) * (COSTO as any)[v][a], 0);
    if (c < min - 1e-12) { min = c; mejor = a; }
  }
  return mejor;
}
const top = (p: P) => Object.entries(p).sort((a, b) => b[1] - a[1])[0];
// Lógicas D12 y O4 (igual que evaluar_d20.ts).
function embudoEst(d: DecisionRegla, pu: P, pe: P, o4: boolean) {
  if (d.motivo === "vacio" || d.urgencia === "Urgente") return { u: d.urgencia as string, e: d.especialidad as string };
  const a = bayes(pu);
  let u: string = d.urgencia;
  if (d.motivo === "sin_criterio") u = a;
  else if (d.motivo === "alarma") u = a === "Urgente" ? "Urgente" : "Revisión humana";
  else if (a === "Urgente") u = "Urgente";
  else if (o4 && a === "Revisión humana") u = "Revisión humana";
  else if (d.urgencia === "Regular" && a === "Preferente") u = "Preferente";
  const [eTop, p] = top(pe);
  const usaEsp = p >= U.especialidad_modelo && d.fuenteEspecialidad !== "derivar_a" &&
    (d.confEspecialidad < U.especialidad_regla || (u === "Urgente" && d.urgencia !== "Urgente"));
  return { u, e: usaEsp ? eTop : (d.especialidad as string) };
}
const pct = (x: number) => `${(x * 100).toFixed(1).replace(".", ",")}%`;
const n2 = (x: number) => x.toFixed(2).replace(".", ",");
const nombre = (c: any) => `composición ${c.composicion} · costo ${String(c.costo).replace(".", ",")} · suavizado ${String(c.suavizado).replace(".", ",")}`;

let md = `# D21 · Red de atención ajustada, elegida con tope de revisión\n\nPre-registro D21 en \`protocolo/registro.md\`. Para correrlo: \`../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d21_red.py\` (${meta.segundos} s) y \`node evaluacion/evaluar_d21.ts\`.\n\n` +
  `## 1. Grilla (validación cruzada con 20 fragmentos de relleno; revisión y Urgente en las 80 sin etiqueta)\n\n` +
  `| Configuración | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Sobre-triage | Especialidad | 80: revisión | 80: Urgente | Cumple |\n|---|---|---|---|---|---|---|---|---|---|\n`;
for (const r of meta.grilla) {
  const m = r.cv_relleno, s = r.sin_etiqueta;
  const el = meta.elegida && JSON.stringify(meta.elegida) === JSON.stringify(r.cfg);
  md += `| ${nombre(r.cfg)}${el ? " **(elegida)**" : ""}${r.cfg.composicion === "d20" && r.cfg.costo === 0.05 && r.cfg.suavizado === 0 ? " (= red de D20)" : ""} | ${n2(m.costo)} | ${m.urgentes_perdidos} | ${m.urgente_a_regular} | ${pct(m.revision)} | ${pct(m.sobre_triage)} | ${pct(m.exactitud_especialidad)} | ${pct(s["Revisión humana"])} | ${pct(s.Urgente)} | ${r.cumple ? "sí" : "no"} |\n`;
}
const salida: any = { cv: meta };
if (!meta.elegida || !existsSync("resultados/d21/pred-elegida.jsonl")) {
  md += `\nNinguna configuración cumple los requisitos: no se evalúa en el gold (pre-registro).\n`;
} else {
  const pr = new Map(jsonl("resultados/d21/pred-elegida.jsonl").map((r: any) => [`${r.conjunto}/${r.id}`, r]));
  const d18 = { gold: probs("resultados/medgemma2/e4b-razona-linea-base.jsonl"), v2: probs("resultados/medgemma2/e4b-razona-v2.jsonl") };
  const CAB = "| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |\n|---|---|---|---|---|---|---|";
  for (const [conj, cs, titulo] of [["gold", G, "Las 40 del gold (evaluación final)"], ["v2", V2, "Set v2 (208, se informa sin decidir)"]] as const) {
    md += `\n## ${conj === "gold" ? 2 : 3}. ${titulo}\n\n${CAB}\n`;
    const g = (c: Caso) => pr.get(`${conj}/${c.id}`)!;
    const filas: Array<[string, (c: Caso) => { u: string; e: string }]> = [
      ["Solo la regla", (c) => predecir(c, U as any, null)],
      ["Embudo de D18 (regla + MedGemma 2 E4B razonando)", (c) => predecir(c, U as any, d18[conj].get(c.id) ?? null)],
      [`Red elegida (${nombre(meta.elegida)}) · estudiante solo`, (c) => ({ u: bayes(g(c).p_urgencia), e: top(g(c).p_especialidad)[0] })],
      ["Red elegida · embudo, lógica D12", (c) => embudoEst(c.d, g(c).p_urgencia, g(c).p_especialidad, false)],
      ["Red elegida · embudo, lógica O4", (c) => embudoEst(c.d, g(c).p_urgencia, g(c).p_especialidad, true)],
    ];
    for (const [n, f] of filas) {
      const m = medir(cs, U as any, COSTO, f);
      md += `| ${n} | ${n2(m.costo)} | ${m.nU - m.perdidas}/${m.nU} | ${m.aReg} | ${pct(m.rev)} | ${pct(m.sobre)} | ${pct(m.esp)} |\n`;
      const err = cs.map((c) => ({ c, y: f(c) })).filter(({ c, y }) => y.u !== c.verdadU || y.e !== c.verdadE)
        .map(({ c, y }) => `${c.id} (${[y.u !== c.verdadU ? `${c.verdadU} → ${y.u}` : "", y.e !== c.verdadE ? `${c.verdadE} → ${y.e}` : ""].filter(Boolean).join("; ")})`);
      (salida[conj] ??= {})[n] = { costo: m.costo, perdidas: m.perdidas, aReg: m.aReg, nU: m.nU, rev: m.rev, sobre: m.sobre, esp: m.esp, ...(conj === "gold" ? { errores: err } : {}) };
    }
    if (conj === "gold") {
      md += `\nErrores en el gold:\n\n`;
      for (const [n, v] of Object.entries<any>(salida.gold)) if (n.startsWith("Red")) md += `- ${n}: ${v.errores.join(" · ") || "ninguno"}\n`;
    }
  }
  md += `\n## 4. Fragmento con más atención de urgencia (gold)\n\n`;
  const verdad = new Map(G.map((c) => [c.id, c.verdadU]));
  for (const r of jsonl("resultados/d21/atencion-elegida.jsonl") as any[]) md += `- ${r.id} (${verdad.get(r.id)}): «${r.fragmentos[0].texto}» (${n2(r.fragmentos[0].atencion)})\n`;
}
writeFileSync("resultados/d21/metricas.md", md);
writeFileSync("resultados/d21/metricas.json", JSON.stringify(salida, null, 1));
console.log(md.split("## 4.")[0]);
