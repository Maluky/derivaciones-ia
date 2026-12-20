// node fabrica/congelar.ts         → escribe protocolo/congelado.json (solo si no existe)
// node fabrica/congelar.ts --ver   → comprueba que nada congelado cambió (lo usan los tests)
// Cambiar algo congelado no está prohibido: se registra en protocolo/registro.md y se vuelve a congelar.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";

export const CONGELADOS = [
  "datos/derivaciones.csv",
  "datos/etiquetas.csv",
  "datos/guia_urgencia.md",
  "protocolo/particiones.json",
  "datos/comportamiento-v1.jsonl",
];

export const hash = (ruta: string) => createHash("sha256").update(readFileSync(ruta)).digest("hex");

export function verificar(): string[] {
  const c = JSON.parse(readFileSync("protocolo/congelado.json", "utf8")) as { archivos: Record<string, string> };
  return Object.entries(c.archivos).filter(([ruta, h]) => !existsSync(ruta) || hash(ruta) !== h).map(([ruta]) => ruta);
}

if (import.meta.main) {
  if (process.argv.includes("--ver")) {
    const cambiados = verificar();
    console.log(cambiados.length ? `CAMBIARON: ${cambiados.join(", ")}` : "todo lo congelado está intacto");
    process.exit(cambiados.length ? 1 : 0);
  }
  const i = process.argv.indexOf("--agregar");
  if (i > 0) {
    // Suma un archivo nuevo sin tocar los hashes existentes; antes exige que lo ya congelado siga intacto.
    const ruta = process.argv[i + 1];
    const cambiados = verificar();
    if (cambiados.length) { console.error(`no se agrega: CAMBIARON ${cambiados.join(", ")}`); process.exit(1); }
    const c = JSON.parse(readFileSync("protocolo/congelado.json", "utf8"));
    if (c.archivos[ruta]) { console.error(`${ruta} ya está congelado`); process.exit(1); }
    c.archivos[ruta] = hash(ruta);
    (c.agregados ??= {})[ruta] = new Date().toISOString();
    writeFileSync("protocolo/congelado.json", JSON.stringify(c, null, 2) + "\n");
    console.log(`congelado ${ruta}: ${c.archivos[ruta]}`);
    process.exit(0);
  }
  if (existsSync("protocolo/congelado.json")) {
    console.error("ya existe protocolo/congelado.json: registra la desviación y bórralo a mano para volver a congelar");
    process.exit(1);
  }
  const archivos = Object.fromEntries(CONGELADOS.map((r) => [r, hash(r)]));
  writeFileSync("protocolo/congelado.json", JSON.stringify({ fecha: new Date().toISOString(), archivos }, null, 2) + "\n");
  console.log(archivos);
}
