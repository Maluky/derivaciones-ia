// D12c · Los dos mejores clasificadores de D12 en el embudo, con la misma lógica que MedGemma (aplicarModelo con
// umbrales). Umbrales v0.2.0 y re-elegidos con el v1 (procedimiento de F12; el gold queda reservado, D12a).
// node evaluacion/evaluar_d12c.ts → resultados/d12/embudo-clasificador.md

import { readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { decidirRegla } from "../runtime/src/politica.ts";
import type { Propuesta, Umbrales } from "../runtime/src/sistema.ts";
import { bootstrapDif, COSTO } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, jsonl, medir, predecir, probs, type Caso } from "./cache.ts";
import vig from "../especificacion/umbrales.json" with { type: "json" };

const ELEGIDOS = [["e5-small", "lightgbm"], ["bge-m3", "mlp"]];
const U_ = [0.001, 0.002, 0.005, 0.01, 0.02, 0.03, 0.05, 0.075, 0.1, 0.125, 0.15, 0.175, 0.2, 0.25, 0.3, 0.4, 0.5];
const P_ = [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const R_ = [0.5, 0.6, 0.7, 0.8, 0.9, 0.95, 0.99];
const mediana = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)];
const base = vig as unknown as Umbrales;

const mg = probs("resultados/medgemma/linea-base.jsonl");
const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).map((f) => ({ id: f.derivacion_id, d: decidirRegla(ocultar(f.texto).texto), p: mg.get(f.derivacion_id) ?? null }));
const conj: Array<[string, Caso[]]> = [["Gold (40, evaluación final)", G], ["Set v1 (301, selección)", V1], ["Set v2 (208, validación)", V2]];
const embudo = (c: { d: any; p: Propuesta | null }) => predecir(c as any, base);
const ref = conj.map(([, cs]) => medir(cs, base, COSTO, embudo));
const rev120 = (f: (x: any) => { u: string }) => der.filter((x) => f(x).u === "Revisión humana").length / der.length;

const f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
const celda = (m: ReturnType<typeof medir>) => `${f2(m.costo)} · ${m.perdidas}/${m.nU}${m.aReg ? ` (**${m.aReg} → R**)` : ""} · rev ${pc(m.rev)} · sobre ${pc(m.sobre)}`;
const filas: string[] = [`| **Embudo con MedGemma (referencia)** | v${vig.version} | ${ref.map(celda).join(" | ")} | ${pc(rev120(embudo))} | — |`];
const r = azar(20261260);
const datos: any[] = [];

for (const [emb, clf] of ELEGIDOS) {
  const S = new Map(jsonl(`resultados/d12/pred-${emb}-${clf}.jsonl`).map((x: any) => {
    const pu = x.p_urgencia;
    return [x.id, { urgencia: { Urgente: (pu.Urgente ?? 0) + (pu["Revisión humana"] ?? 0), Preferente: pu.Preferente ?? 0, Regular: pu.Regular ?? 0 },
      especialidad: x.p_especialidad } as Propuesta];
  }));
  const sis = (u: Umbrales) => (c: { id: string; d: any }) => predecir(c as any, u, S.get(c.id)!);
  // Umbrales re-elegidos con el v1
  const fact: Array<{ u: Umbrales; costo: number }> = [];
  for (const urgente of U_) for (const preferente of P_) for (const regular of R_) {
    const u = { ...base, urgente, preferente, regular }, m = medir(V1, u, COSTO, sis(u));
    if (m.aReg === 0 && m.perdidas === 0 && m.rev <= 0.25) fact.push({ u, costo: m.costo });
  }
  let elegido: Umbrales | null = null;
  if (fact.length) {
    const min = Math.min(...fact.map((f) => f.costo));
    let emp = fact.filter((f) => Math.abs(f.costo - min) < 1e-12);
    emp = emp.filter((f) => f.u.urgente === Math.min(...emp.map((f) => f.u.urgente)));
    const pm = mediana(emp.map((f) => f.u.preferente)); emp = emp.filter((f) => f.u.preferente === pm);
    const rm = mediana(emp.map((f) => f.u.regular)); emp = emp.filter((f) => f.u.regular === rm);
    elegido = emp[0].u;
  }
  for (const [nombre, u] of [["v0.2.0 (los de MedGemma)", base], ["re-elegidos con el v1", elegido]] as const) {
    if (!u) { filas.push(`| ${emb} · ${clf} | ${nombre}: **ninguna combinación factible en el v1** | — | — | — | — | — |`); continue; }
    const m = conj.map(([, cs]) => medir(cs, u, COSTO, sis(u)));
    const ic = conj.map((_, i) => bootstrapDif(m[i].grupos, ref[i].grupos, r));
    filas.push(`| ${emb} · ${clf} | ${nombre}: U ${u.urgente} · P ${u.preferente} · R ${u.regular} | ${m.map(celda).join(" | ")} | ${pc(rev120(sis(u)))} | ${ic.map(([a, b]) => `[${f2(a)}; ${f2(b)}]`).join(" · ")} |`);
    datos.push({ emb, clf, umbrales: nombre, u, m, ic });
  }
}

const md = `# D12c · Los dos mejores clasificadores en el embudo, con la misma lógica que MedGemma

Pre-registro D12c en \`protocolo/registro.md\`. El embudo es el del runtime (\`aplicarModelo\`: la regla primero; el modelo solo sube lo que la regla resolvió y decide lo que la regla no encontró), con las p del clasificador en lugar de las de MedGemma. p(Urgente) = p(Urgente) + p(Revisión humana). Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage.

| Modelo | Umbrales | ${conj.map(([n]) => n).join(" | ")} | Revisión en las 120 | IC 95% de la diferencia de costo contra el embudo (gold · v1 · v2) |
|---|---|---|---|---|---|---|
${filas.join("\n")}

El gold se mira por tercera vez (D12, D12b y aquí); no se usó para elegir nada.
`;
writeFileSync("resultados/d12/embudo-clasificador.md", md);
writeFileSync("resultados/d12/embudo-clasificador.json", JSON.stringify(datos, (k, v) => (k === "grupos" ? undefined : v), 1));
console.log(md);
