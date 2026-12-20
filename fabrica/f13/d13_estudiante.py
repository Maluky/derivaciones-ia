"""D13 · Como D12, entrenando además con las mezclas, sin calibrar y calibrado (pre-registro D13 en registro.md).

Entrada: resultados/d13/entrenamiento.jsonl (node fabrica/f13/d13_etiquetas.ts) y resultados/f13/chunks.jsonl.
Calibración: CalibratedClassifierCV sigmoide, 5 pliegues agrupados (grupo = frase de alarma de la mezcla, o el texto).
Salida: resultados/d13/pred-<modelo>-<clasificador>[-cal].jsonl y resultados/d13/meta-<modelo>.json
  python -I fabrica/f13/d13_estudiante.py <alias>      (gemma2 corre en .venv-emb)
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import GroupKFold

sys.path.insert(0, str(Path(__file__).parent))  # -I no agrega la carpeta del script
from d12_estudiante import CLASIFICADORES
from puntuar import MODELOS, RES, cargar, escribir

D13 = Path("resultados/d13")
ELEGIDOS = ["logistica", "mlp", "lightgbm"]


def main(alias: str) -> None:
    t0 = time.time()
    entren = [json.loads(l) for l in (D13 / "entrenamiento.jsonl").read_text(encoding="utf-8").splitlines()]
    casos = [json.loads(l) for l in (RES / "chunks.jsonl").read_text(encoding="utf-8").splitlines()]
    eval_chunks = [sorted({c["crudo"] for c in caso["chunks"] if c["crudo"]}) for caso in casos]
    textos = sorted({c for f in entren for c in f["chunks"]} | {c for cs in eval_chunks for c in cs})
    m, enc, disp = cargar(alias)
    V = enc(textos)
    idx = {t: i for i, t in enumerate(textos)}
    dim = V.shape[1]

    def rep(chunks):
        if not chunks:
            return np.zeros(2 * dim, dtype=np.float32)
        X = V[[idx[c] for c in chunks]]
        return np.concatenate([X.mean(0), X.max(0)])

    Xtr = np.stack([rep(f["chunks"]) for f in entren])
    Xev = np.stack([rep(cs) for cs in eval_chunks])
    grupos = np.array([f["grupo"] for f in entren])
    tiempos = {}
    for nombre in ELEGIDOS:
        for cal in [False, True]:
            t1 = time.time()
            filas = [{"conjunto": c["conjunto"], "id": c["id"]} for c in casos]
            for tarea in ["urgencia", "especialidad"]:
                clases = sorted({f[tarea] for f in entren})
                y = np.array([clases.index(f[tarea]) for f in entren])
                if cal:
                    pliegues = list(GroupKFold(n_splits=5).split(Xtr, y, grupos))
                    clf = CalibratedClassifierCV(CLASIFICADORES[nombre](), method="sigmoid", cv=pliegues).fit(Xtr, y)
                else:
                    clf = CLASIFICADORES[nombre]().fit(Xtr, y)
                P = clf.predict_proba(Xev)
                for fila, p in zip(filas, P):
                    fila[f"p_{tarea}"] = {clases[int(k)]: round(float(v), 5) for k, v in zip(clf.classes_, p)}
            clave = nombre + ("-cal" if cal else "")
            escribir(D13 / f"pred-{alias}-{clave}.jsonl", filas)
            tiempos[clave] = round(time.time() - t1, 1)
            print(alias, clave, tiempos[clave], "s", flush=True)
    meta = {"alias": alias, "modelo": MODELOS[alias][0], "dispositivo": disp, "dim": dim, "n_entrenamiento": len(entren),
            "chunks_unicos": len(textos), "segundos_clasificadores": tiempos, "segundos": round(time.time() - t0, 1)}
    (D13 / f"meta-{alias}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1])
