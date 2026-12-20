// C1 · F13: segunda opinión sin LLM con embedding por chunks (pre-registro D9 en protocolo/registro.md).
// node evaluacion/evaluar_f13.ts [crudo] → resultados/f13/metricas[-crudo].md y .json
// «crudo» (C2, D10): chunks sin borrar lo negado; cuentan solo los que la sonda de negación no niega.
// Entrada: resultados/f13/puntajes-<alias>.jsonl (python -I fabrica/f13/puntuar.py <alias>).

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { leerCsv } from "../runtime/src/csv.ts";
import { ocultar } from "../runtime/src/privacidad.ts";
import { decidirRegla } from "../runtime/src/politica.ts";
import { bootstrapDif, COSTO } from "./metricas.ts";
import { azar } from "../fabrica/azar.ts";
import { G, V1, V2, jsonl, medir, type Caso } from "./cache.ts";
import U from "../especificacion/umbrales.json" with { type: "json" };

// «est» (C2b, D11): el estudiante, Model2Vec con una cabeza de ML tradicional (fabrica/f13/estudiante.py).
const VAR = ({ crudo: "crudo-", est: "est-" } as Record<string, string>)[process.argv[2]] ?? "";
const EST = VAR === "est-" ? JSON.parse(readFileSync("resultados/f13/estudiante.json", "utf8")) : null;
const MODELOS = (EST ? Object.keys(EST.configs) : ["potion", "e5-small", "e5-base", "bge-m3", "gemma2"]).filter((a) => existsSync(`resultados/f13/puntajes-${VAR}${a}.jsonl`));
const criterio = new Map([...jsonl("datos/comportamiento-v1.jsonl"), ...jsonl("datos/comportamiento-v2.jsonl")].map((c: any) => [c.id, c.criterio as string]));
const der = leerCsv(readFileSync("datos/derivaciones.csv", "utf8")).map((f) => ({ id: f.derivacion_id, d: decidirRegla(ocultar(f.texto).texto) }));
const URG = ["U1", "U2", "U3", "U4", "U5", "U6", "U7"];

function auc(pos: number[], neg: number[]) {
  let s = 0;
  for (const p of pos) for (const n of neg) s += p > n ? 1 : p === n ? 0.5 : 0;
  return s / (pos.length * neg.length);
}
const f2 = (x: number) => x.toFixed(2).replace(".", ","), f3 = (x: number) => x.toFixed(3).replace(".", ","),
  pc = (x: number) => (100 * x).toFixed(1).replace(".", ",") + "%";
const regla = (c: Caso) => ({ u: c.d.urgencia as string, e: c.d.especialidad as string });

const resultados = MODELOS.map((alias) => {
  const meta = existsSync(`resultados/f13/meta-${alias}.json`) ? JSON.parse(readFileSync(`resultados/f13/meta-${alias}.json`, "utf8"))
    : { modelo: `estudiante ${alias}`, parametros_M: "—", segundos: "—" };
  const P = new Map(jsonl(`resultados/f13/puntajes-${VAR}${alias}.jsonl`).map((r: any) => [r.id, r]));
  const medida = (clave: "s_u" | "margen") => {
    const s = (id: string) => (P.get(id)?.[clave] ?? -Infinity) as number;
    const calib = [...G, ...V1].filter((c) => c.verdadU === "Urgente");
    const tau = Math.min(...calib.map((c) => s(c.id)));
    const sube = (d: Caso["d"], id: string) => d.urgencia !== "Urgente" && d.motivo !== "vacio" && s(id) >= tau;
    const resp = (c: Caso) => (sube(c.d, c.id) ? { u: "Revisión humana", e: c.d.especialidad as string } : regla(c));
    const r = azar(20261240);
    const sets = ([["Gold (40)", G], ["Set v1 (301)", V1], ["Set v2 (208, validación)", V2]] as Array<[string, Caso[]]>).map(([n, cs]) => {
      const a = medir(cs, U as any, COSTO, regla), b = medir(cs, U as any, COSTO, resp);
      const reg = cs.filter((c) => c.verdadU === "Regular");
      return { n, regla: a, f13: b, ic: bootstrapDif(b.grupos, a.grupos, r),
        fpReg: reg.filter((c) => sube(c.d, c.id)).length / reg.length, nReg: reg.length,
        aucCaso: auc(cs.filter((c) => c.verdadU === "Urgente").map((c) => s(c.id)), reg.map((c) => s(c.id))) };
    });
    const revDer = { regla: der.filter((x) => x.d.urgencia === "Revisión humana").length / der.length,
      f13: der.filter((x) => x.d.urgencia === "Revisión humana" || sube(x.d, x.id)).length / der.length };
    return { tau, sets, revDer, M1: sets[2].f13.perdidas === 0 && sets[2].f13.aReg === 0, M2: revDer.f13 <= 0.25 };
  };
  const prin = medida("s_u"), sec = EST ? null : medida("margen");
  // M4: chunk máximo de cada Urgente contra los chunks de relleno
  const urgentes = [...G, ...V1, ...V2].filter((c) => c.verdadU === "Urgente");
  const relleno = [...P.values()].flatMap((r: any) => r.relleno as number[]);
  const aucChunk = auc(urgentes.map((c) => P.get(c.id).s_u), relleno);
  // M6: dejando un criterio afuera, con el mismo τ
  const loco = EST ? URG.map((k) => ({ k, ...EST.configs[alias].M6[k] })) : URG.map((k) => {
    const cs = [...V1, ...V2].filter((c) => c.verdadU === "Urgente" && criterio.get(c.id) === k);
    const sinK = (c: Caso) => Math.max(...URG.filter((x) => x !== k).map((x) => P.get(c.id).por_criterio[x] as number));
    return { k, n: cs.length, con: cs.filter((c) => P.get(c.id).s_u >= prin.tau).length / cs.length, sin: cs.filter((c) => sinK(c) >= prin.tau).length / cs.length };
  });
  return { alias, meta, prin, sec, aucChunk, loco };
});
const elegido = resultados.find((x) => x.prin.M1 && x.prin.M2);

const tablaSets = (x: (typeof resultados)[number], m: (typeof resultados)[number]["prin"]) => m.sets.map((s) =>
  `| ${x.alias} | ${s.n} | ${s.regla.perdidas} → **${s.f13.perdidas}**/${s.f13.nU} | ${s.regla.aReg} → ${s.f13.aReg} | ${f2(s.regla.costo)} → ${f2(s.f13.costo)} [${f2(s.ic[0])}; ${f2(s.ic[1])}] | ${pc(s.regla.rev)} → ${pc(s.f13.rev)} | ${pc(s.fpReg)} de ${s.nReg} | ${f3(s.aucCaso)} |`).join("\n");

const md = `# C1 · F13: segunda opinión sin LLM con embedding por chunks

${EST ? "**Estudiante C2b (D11): Model2Vec + cabeza de ML tradicional; el puntaje es el máximo de p(alarma) sobre los chunks crudos. El set v2 no es independiente.** " : ""}${VAR === "crudo-" ? "**Variante C2 (D10): chunks sin borrar lo negado; un chunk cuenta solo si la sonda de negación le da p < 0,5. El set v2 ya se miró en D9: aquí no es independiente.** " : ""}Pre-registro D9 en \`protocolo/registro.md\`. Sistema medido: **respaldo sin LLM**. Parte de la regla; si la regla no dice Urgente y s_U ≥ τ, el caso pasa a Revisión humana (solo sube). τ = el menor s_U de los ${[...G, ...V1].filter((c) => c.verdadU === "Urgente").length} Urgentes del gold y del v1; el set v2 no se usó para elegir.

## Decisión (M1: v2 sin Urgentes perdidas · M2: revisión ≤ 25% en las 120 derivaciones)

| Modelo | Parámetros (M) | Segundos | τ | Revisión en las 120 (regla → F13) | M1 | M2 | AUC por chunk (M4) |
|---|---|---|---|---|---|---|---|
${resultados.map((x) => `| ${x.meta.modelo} | ${x.meta.parametros_M} | ${x.meta.segundos} | ${f3(x.prin.tau)} | ${pc(x.prin.revDer.regla)} → ${pc(x.prin.revDer.f13)} | ${x.prin.M1 ? "sí" : "no"} | ${x.prin.M2 ? "sí" : "no"} | ${f3(x.aucChunk)} |`).join("\n")}

**Resultado:** ${elegido ? `el modelo más chico que cumple M1 y M2 es **${elegido.meta.modelo}**.` : "**ningún modelo cumple M1 y M2 a la vez: corte de F13.** La segunda opinión queda solo con MedGemma; F13 queda como herramienta de la fábrica para proponer léxico."}

## Por conjunto (regla sola → regla + F13)

| Modelo | Conjunto | Urgentes perdidas | Urgente → Regular | Costo [IC 95% de la diferencia] | Revisión | Regulares que sube (M3) | AUC caso U vs R (M5) |
|---|---|---|---|---|---|---|---|
${resultados.map((x) => tablaSets(x, x.prin)).join("\n")}

## Dejando un criterio afuera (M6, mismo τ, Urgentes de v1 y v2)

| Modelo | ${URG.join(" | ")} |
|---|${URG.map(() => "---").join("|")}|
${resultados.map((x) => `| ${x.alias} | ${x.loco.map((l) => `${pc(l.con)} → ${pc(l.sin)}`).join(" | ")} |`).join("\n")}

Cada celda: Urgentes del criterio sobre τ con todos los prototipos → sin los prototipos de ese criterio (n = ${resultados[0]?.loco.map((l) => `${l.k} ${l.n}`).join(", ")}).

## Secundario declarado: margen (s_U − coseno con Preferente y Regular)

| Modelo | τ | Revisión en las 120 | M1 | M2 | Urgentes perdidas v2 | Revisión v2 |
|---|---|---|---|---|---|---|
${resultados.filter((x) => x.sec).map((x) => `| ${x.alias} | ${f3(x.sec!.tau)} | ${pc(x.sec!.revDer.f13)} | ${x.sec!.M1 ? "sí" : "no"} | ${x.sec!.M2 ? "sí" : "no"} | ${x.sec!.sets[2].f13.perdidas}/${x.sec!.sets[2].f13.nU} | ${pc(x.sec!.sets[2].f13.rev)} |`).join("\n")}
`;
writeFileSync(`resultados/f13/metricas${VAR ? "-" + VAR.slice(0, -1) : ""}.md`, md);
writeFileSync(`resultados/f13/metricas${VAR ? "-" + VAR.slice(0, -1) : ""}.json`, JSON.stringify({ elegido: elegido?.alias ?? null, resultados }, (k, v) => (k === "grupos" ? undefined : v), 1));
console.log(md);
