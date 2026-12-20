// node runtime/src/cli.ts [entrada.csv] [carpeta_salida] [--modelo=salidas.jsonl]
// Escribe salida.csv (formato del desafío), detalle.jsonl (para el médico revisor) y envios.jsonl
// (todo lo que salió hacia un modelo: vacío si no hay modelo configurado).
// Sin --modelo corre solo la regla. Con --modelo usa las salidas grabadas de MedGemma 2 E4B razonando
// (fabrica/maestro/decidir_medgemma_gguf.py en la GPU local): una derivación sin salida grabada se trata como
// un modelo que no respondió y vuelve a la regla marcada como respaldo (CA4).

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { leerCsv, escribirCsv } from "./csv.ts";
import { clasificar, type Decisor, type Envio, type Resultado } from "./sistema.ts";
import { ocultar } from "./privacidad.ts";

const args = process.argv.slice(2);
const [entrada = "datos/derivaciones.csv", salida = "resultados"] = args.filter((a) => !a.startsWith("--"));
const rutaModelo = args.find((a) => a.startsWith("--modelo="))?.slice("--modelo=".length);
const filas = leerCsv(readFileSync(entrada, "utf8"));

let decisor: Decisor | undefined;
if (rutaModelo) {
  const grabadas = new Map(readFileSync(rutaModelo, "utf8").trim().split("\n").map((l) => { const r = JSON.parse(l); return [r.derivacion_id, r]; }));
  const porTexto = new Map(filas.map((f) => [ocultar(f.texto ?? "").texto, grabadas.get(f.derivacion_id)]));
  decisor = {
    nombre: "MedGemma-E4B razonando",
    decidir: async (t) => {
      const r = porTexto.get(t);
      if (!r) throw new Error("el modelo no respondió (sin salida grabada para este texto)");
      const { Urgente, Preferente, Regular } = r.p_urgencia;
      return { urgencia: { Urgente, Preferente, Regular }, especialidad: r.p_especialidad };
    },
  };
}
const envios: Envio[] = [];
const res: Resultado[] = [];
for (const f of filas) res.push(await clasificar(f.derivacion_id, f.texto, { envios, decisor }));

mkdirSync(salida, { recursive: true });
writeFileSync(join(salida, "salida.csv"),
  escribirCsv(["derivacion_id", "especialidad", "urgencia", "explicacion", "confianza"], res as unknown as Record<string, unknown>[]));
writeFileSync(join(salida, "detalle.jsonl"), res.map((r) => JSON.stringify(r)).join("\n") + "\n");
writeFileSync(join(salida, "envios.jsonl"), envios.map((e) => JSON.stringify(e)).join("\n") + (envios.length ? "\n" : ""));

const cuenta = (k: string) => res.filter((r) => r.urgencia === k).length;
console.log(`${res.length} derivaciones → ${salida}/salida.csv · Urgente ${cuenta("Urgente")} · Preferente ${cuenta("Preferente")} · Regular ${cuenta("Regular")} · Revisión humana ${cuenta("Revisión humana")} · envíos a modelo ${envios.length} · respaldo ${res.filter((r) => r.detalle.etapa === "respaldo").length}`);
