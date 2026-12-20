"""D12 · Chunks → embedding → clasificador de ML tradicional, entrenado con las salidas del embudo (pre-registro D12).

Entrada: resultados/d12/entrenamiento.jsonl (node fabrica/f13/d12_etiquetas.ts) y resultados/f13/chunks.jsonl
(los casos de evaluación: gold, v1, v2 y las 120). Representación del texto: media y máximo de los vectores de sus
chunks crudos, concatenados. Clasificadores: logística, MLP(128) y HistGradientBoosting, para urgencia y especialidad.
Salida: resultados/d12/pred-<modelo>-<clasificador>.jsonl (p de cada clase por caso) y resultados/d12/meta-<modelo>.json
  python -I fabrica/f13/d12_estudiante.py <alias>      (alias de puntuar.py; gemma2 corre en .venv-emb)
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.neighbors import KNeighborsClassifier
from sklearn.svm import SVC
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier

sys.path.insert(0, str(Path(__file__).parent))  # -I no agrega la carpeta del script
from puntuar import MODELOS, RES, cargar, escribir

D12 = Path("resultados/d12")
def _xgb():
    from xgboost import XGBClassifier
    return XGBClassifier(n_estimators=300, max_depth=6, learning_rate=0.1, tree_method="hist", random_state=1, n_jobs=-1)


def _lgbm():
    from lightgbm import LGBMClassifier
    return LGBMClassifier(n_estimators=300, learning_rate=0.05, class_weight="balanced", random_state=1, verbose=-1)


CLASIFICADORES = {  # D12: los tres primeros; D12b: los cinco siguientes
    "logistica": lambda: LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000),
    "mlp": lambda: MLPClassifier(hidden_layer_sizes=(128,), early_stopping=True, random_state=1, max_iter=500),
    "hgb": lambda: HistGradientBoostingClassifier(random_state=1),
    "xgboost": _xgb,
    "lightgbm": _lgbm,
    "svm": lambda: SVC(C=1.0, kernel="rbf", probability=True, class_weight="balanced", random_state=1),
    "knn": lambda: KNeighborsClassifier(n_neighbors=15, metric="cosine", weights="distance"),
    "rf": lambda: RandomForestClassifier(n_estimators=500, class_weight="balanced", random_state=1, n_jobs=-1),
}


def main(alias: str, solo: list[str] | None = None) -> None:
    t0 = time.time()
    entren = [json.loads(l) for l in (D12 / "entrenamiento.jsonl").read_text(encoding="utf-8").splitlines()]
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
    salida = {}
    for nombre, nuevo in CLASIFICADORES.items():
        if solo and nombre not in solo:
            continue
        t1 = time.time()
        filas = [{"conjunto": c["conjunto"], "id": c["id"]} for c in casos]
        for tarea in ["urgencia", "especialidad"]:
            clases = sorted({f[tarea] for f in entren})  # como enteros: el MLP con parada temprana no acepta texto
            y = np.array([clases.index(f[tarea]) for f in entren])
            clf = nuevo().fit(Xtr, y)
            P = clf.predict_proba(Xev)
            for fila, p in zip(filas, P):
                fila[f"p_{tarea}"] = {clases[int(k)]: round(float(v), 5) for k, v in zip(clf.classes_, p)}
        escribir(D12 / f"pred-{alias}-{nombre}.jsonl", filas)
        salida[nombre] = round(time.time() - t1, 1)
        print(alias, nombre, salida[nombre], "s", flush=True)
    previo = D12 / f"meta-{alias}.json"  # se acumulan los tiempos de corridas anteriores
    if previo.exists():
        salida = {**json.loads(previo.read_text(encoding="utf-8")).get("segundos_clasificadores", {}), **salida}
    meta = {"alias": alias, "modelo": MODELOS[alias][0], "dispositivo": disp, "dim": dim, "n_entrenamiento": len(entren),
            "chunks_unicos": len(textos), "parametros_M": round(sum(p.numel() for p in m.parameters()) / 1e6, 1),
            "segundos_clasificadores": salida, "segundos": round(time.time() - t0, 1)}
    (D12 / f"meta-{alias}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(meta)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2].split(",") if len(sys.argv) > 2 else None)  # p. ej. xgboost,lightgbm
