// Métricas del protocolo (fabrica.md §1): costo asimétrico, intervalos y pruebas pareadas.

export type Verdad = "Urgente" | "Preferente" | "Regular";
export type Pred = Verdad | "Revisión humana";
export const VERDADES: Verdad[] = ["Urgente", "Preferente", "Regular"];
export const PREDS: Pred[] = ["Urgente", "Preferente", "Regular", "Revisión humana"];

// Matriz de costos aprobada (fila = verdad, columna = propuesta).
export const COSTO: Record<Verdad, Record<Pred, number>> = {
  Urgente: { Urgente: 0, Preferente: 20, Regular: 100, "Revisión humana": 1 },
  Preferente: { Urgente: 2, Preferente: 0, Regular: 10, "Revisión humana": 1 },
  Regular: { Urgente: 3, Preferente: 1, Regular: 0, "Revisión humana": 1 },
};

export function wilson(k: number, n: number, z = 1.96): [number, number] {
  if (!n) return [0, 1];
  const p = k / n, d = 1 + z * z / n;
  const c = (p + z * z / (2 * n)) / d, m = (z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d;
  return [Math.max(0, c - m), Math.min(1, c + m)];
}

function binomCdf(k: number, n: number, p: number): number {
  let s = 0, c = 1;
  for (let i = 0; i <= k; i++) {
    if (i > 0) c = c * (n - i + 1) / i;
    s += c * p ** i * (1 - p) ** (n - i);
  }
  return s;
}

// Clopper-Pearson exacto al 95% por bisección.
export function clopperPearson(k: number, n: number, a = 0.05): [number, number] {
  const bis = (f: (p: number) => boolean) => { let lo = 0, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m)) hi = m; else lo = m; } return (lo + hi) / 2; };
  const inf = k === 0 ? 0 : bis((p) => 1 - binomCdf(k - 1, n, p) >= a / 2);
  const sup = k === n ? 1 : bis((p) => binomCdf(k, n, p) <= a / 2);
  return [inf, sup];
}

// McNemar exacto (binomial sobre los pares discordantes), bilateral.
export function mcnemar(b: number, c: number): number {
  const n = b + c;
  if (!n) return 1;
  return Math.min(1, 2 * binomCdf(Math.min(b, c), n, 0.5));
}

export function macroF1(verdad: string[], pred: string[]): number {
  const clases = [...new Set(verdad)];
  const f1 = clases.map((c) => {
    const tp = verdad.filter((v, i) => v === c && pred[i] === c).length;
    const fp = pred.filter((p, i) => p === c && verdad[i] !== c).length;
    const fn = verdad.filter((v, i) => v === c && pred[i] !== c).length;
    return tp ? (2 * tp) / (2 * tp + fp + fn) : 0;
  });
  return f1.reduce((a, b) => a + b, 0) / clases.length;
}

// Bootstrap por plantilla (cada caso etiquetado es una plantilla distinta) de la diferencia de medias.
export function bootstrapDif(a: number[], b: number[], r: () => number, reps = 1000): [number, number] {
  const n = a.length, difs: number[] = [];
  for (let i = 0; i < reps; i++) {
    let s = 0;
    for (let j = 0; j < n; j++) { const k = Math.floor(r() * n); s += a[k] - b[k]; }
    difs.push(s / n);
  }
  difs.sort((x, y) => x - y);
  return [difs[Math.floor(reps * 0.025)], difs[Math.floor(reps * 0.975)]];
}

export interface Resumen {
  n: number;
  confusion: Record<Verdad, Record<Pred, number>>;
  costoTotal: number;
  costoMedio: number;
  urgenteARegular: number;
  subtriageUrgente: number;
  urgentes: number;
  recallUrgente: number;
  recallUrgenteSeguro: number; // Urgente o Revisión humana
  tasaRevision: number;
  sobretriage: number;          // Preferente o Regular propuestos como Urgente
  exactitudUrgencia: number;
  exactitudEspecialidad: number;
  macroF1Especialidad: number;
  urgenteBienDirigida: number;
}

export function resumir(filas: Array<{ verdad: Verdad; pred: Pred; espV: string; espP: string }>): Resumen {
  const confusion = Object.fromEntries(VERDADES.map((v) => [v, Object.fromEntries(PREDS.map((p) => [p, 0]))])) as Resumen["confusion"];
  for (const f of filas) confusion[f.verdad][f.pred]++;
  const costo = filas.reduce((s, f) => s + COSTO[f.verdad][f.pred], 0);
  const urg = filas.filter((f) => f.verdad === "Urgente");
  const noUrg = filas.filter((f) => f.verdad !== "Urgente");
  return {
    n: filas.length, confusion, costoTotal: costo, costoMedio: costo / filas.length,
    urgenteARegular: confusion.Urgente.Regular,
    subtriageUrgente: confusion.Urgente.Regular + confusion.Urgente.Preferente,
    urgentes: urg.length,
    recallUrgente: urg.filter((f) => f.pred === "Urgente").length / urg.length,
    recallUrgenteSeguro: urg.filter((f) => f.pred === "Urgente" || f.pred === "Revisión humana").length / urg.length,
    tasaRevision: filas.filter((f) => f.pred === "Revisión humana").length / filas.length,
    sobretriage: noUrg.filter((f) => f.pred === "Urgente").length / noUrg.length,
    exactitudUrgencia: filas.filter((f) => f.pred === f.verdad).length / filas.length,
    exactitudEspecialidad: filas.filter((f) => f.espP === f.espV).length / filas.length,
    macroF1Especialidad: macroF1(filas.map((f) => f.espV), filas.map((f) => f.espP)),
    urgenteBienDirigida: urg.filter((f) => f.pred === "Urgente" && f.espP === f.espV).length,
  };
}
