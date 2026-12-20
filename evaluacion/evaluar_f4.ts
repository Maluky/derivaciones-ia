// F4 · Maestro LoRA por pliegues (pre-registro D7). node evaluacion/evaluar_f4.ts → resultados/f4/metricas.md
// Gold: predicciones fuera de pliegue. Sets v1 y v2: modelo final (las 40). Umbrales v0.2.0 de F12, sin reajustar.

import { existsSync, writeFileSync } from "node:fs";
import type { Propuesta, Umbrales } from "../runtime/src/sistema.ts";
import { bootstrapDif, COSTO } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, jsonl, medir, predecir, type Caso } from "./cache.ts";
import U from "../especificacion/umbrales.json" with { type: "json" };

const oofDe = (s: number) => [0, 1, 2, 3, 4].map((k) => `resultados/f4/oof-s${s}-p${k}.jsonl`);
const semillas = [1, 2, 3].filter((s) => oofDe(s).every(existsSync) && existsSync(`resultados/f4/final-s${s}-v2.jsonl`));
if (!semillas.length) throw new Error("faltan las salidas de fabrica/maestro/lora_pliegues.py");
const aProp = (r: any): Propuesta => ({ urgencia: r.p_urgencia, especialidad: r.p_especialidad });
const argmax = (o: Record<string, number> = {}) => Object.entries(o).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Revisión humana";
const solo = (p: Propuesta | null | undefined) => ({ u: argmax(p?.urgencia as any), e: argmax(p?.especialidad as any) });

type M = ReturnType<typeof medir>;
const conj: Array<[string, Caso[]]> = [["Gold (40, fuera de pliegue)", G], ["Set v1 (301)", V1], ["Set v2 (208)", V2]];
const porSemilla = semillas.map((s) => {
  const oof = oofDe(s).flatMap((f) => jsonl(f));
  const fuera = new Map(oof.filter((r: any) => r.fuera_de_pliegue).map((r: any) => [r.derivacion_id, aProp(r)]));
  const ex = (rs: any[]) => rs.filter((r) => argmax(r.p_urgencia) === G.find((c) => c.id === r.derivacion_id)!.verdadU).length / rs.length;
  const brecha = { dentro: ex(oof.filter((r: any) => !r.fuera_de_pliegue)), fuera: ex(oof.filter((r: any) => r.fuera_de_pliegue)) };
  const lora = [fuera, ...["v1", "v2"].map((c) => new Map(jsonl(`resultados/f4/final-s${s}-${c}.jsonl`).map((r: any) => [r.derivacion_id, aProp(r)])))];
  const r = azar(20261219 + s);
  return { s, brecha, sets: conj.map(([, cs], i) => {
    const L = lora[i];
    const faltan = cs.filter((c) => !L.has(c.id)).length;
    if (faltan) throw new Error(`semilla ${s}: faltan ${faltan} probabilidades del LoRA`);
    const m = {
      "MedGemma solo, sin ajuste": medir(cs, U, COSTO, (c) => solo(c.p)),
      "MedGemma solo, LoRA": medir(cs, U, COSTO, (c) => solo(L.get(c.id))),
      "Embudo, sin ajuste": medir(cs, U, COSTO, (c) => predecir(c, U as Umbrales)),
      "Embudo, LoRA": medir(cs, U, COSTO, (c) => predecir(c, U as Umbrales, L.get(c.id)!)),
    } as Record<string, M>;
    return { m, ic: bootstrapDif(m["Embudo, LoRA"].grupos, m["Embudo, sin ajuste"].grupos, r) };
  }) };
});

const f2 = (x: number) => x.toFixed(2).replace(".", ","), pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
const rango = (xs: number[], f: (x: number) => string) => {
  const mn = Math.min(...xs), mx = Math.max(...xs), med = xs.reduce((a, b) => a + b, 0) / xs.length;
  return mn === mx ? f(mn) : `${f(med)} [${f(mn)}–${f(mx)}]`;
};
const ent = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1).replace(".", ","));
const sistemas = Object.keys(porSemilla[0].sets[0].m);
const tabla = (i: number) => `| Sistema | Urgente → Regular | Urgentes perdidas | Costo | Revisión | Sobre-triage | Especialidad | Cae en lo prohibido |
|---|---|---|---|---|---|---|---|
${sistemas.map((k) => { const xs = porSemilla.map((p) => p.sets[i].m[k]);
  return `| ${k} | ${rango(xs.map((x) => x.aReg), ent)} | ${rango(xs.map((x) => x.perdidas), ent)}/${xs[0].nU} | ${rango(xs.map((x) => x.costo), f2)} | ${rango(xs.map((x) => x.rev), pc)} | ${rango(xs.map((x) => x.sobre), pc)} | ${rango(xs.map((x) => x.esp), pc)} | ${rango(xs.map((x) => x.viola), ent)} |`; }).join("\n")}

Diferencia de costo (Embudo LoRA − Embudo sin ajuste), IC 95% bootstrap por grupo, por semilla: ${porSemilla.map((p) => `s${p.s} [${f2(p.sets[i].ic[0])}; ${f2(p.sets[i].ic[1])}]`).join(" · ")}`;

// Regla de aceptación (fabrica.md §1), por semilla: sin restricción rota en ningún conjunto, costo menor en ambos sets
// con IC que no cruza el 0, revisión ≤ 25%.
const acepta = porSemilla.map((p) => {
  const L = p.sets.map((x) => x.m["Embudo, LoRA"]), B = p.sets.map((x) => x.m["Embudo, sin ajuste"]);
  const restr = L.every((m, i) => m.aReg === 0 && m.perdidas <= B[i].perdidas) && L[0].perdidas === 0;
  const baja = [1, 2].every((i) => p.sets[i].ic[1] < 0);
  const tope = L.every((m) => m.rev <= 0.25);
  return { s: p.s, restr, baja, tope, ok: restr && baja && tope };
});

const md = `# F4 · Maestro LoRA por pliegues: resultados

Pre-registro: D7 en \`protocolo/registro.md\`. Semillas: ${semillas.join(", ")} (media [mín–máx] cuando varían). Umbrales v${U.version} de F12, sin reajustar. El gold usa las predicciones fuera de pliegue; los sets, el modelo final entrenado con las 40.

**Brecha entre entrenamiento y validación** (exactitud de urgencia del LoRA solo, en el gold): dentro del pliegue ${rango(porSemilla.map((p) => p.brecha.dentro), pc)} · fuera del pliegue ${rango(porSemilla.map((p) => p.brecha.fuera), pc)}.

${conj.map(([n], i) => `## ${n}\n\n${tabla(i)}`).join("\n\n")}

## Regla de aceptación

| Semilla | Sin restricción rota | Baja el costo en v1 y v2 (IC < 0) | Revisión ≤ 25% | Entra al runtime |
|---|---|---|---|---|
${acepta.map((a) => `| ${a.s} | ${a.restr ? "sí" : "no"} | ${a.baja ? "sí" : "no"} | ${a.tope ? "sí" : "no"} | **${a.ok ? "sí" : "no"}** |`).join("\n")}
`;
writeFileSync("resultados/f4/metricas.md", md);
writeFileSync("resultados/f4/metricas.json", JSON.stringify({ conjuntos: conj.map(([n]) => n), porSemilla, acepta }, (k, v) => (k === "grupos" ? undefined : v), 1));
console.log(md);
