"""C2 · Sonda de negación sobre los embeddings de los chunks (pre-registro D10 en protocolo/registro.md).

Entrada: resultados/f13/negacion-items.jsonl (node fabrica/f13/negacion_items.ts), chunks.jsonl y prototipos.jsonl.
Salida, por modelo:
  resultados/f13/negacion-<alias>.json             N1 (dejando un criterio afuera), N2 (sets), N3 (pseudo-negación), líneas base
  resultados/f13/negacion-items-<alias>.jsonl      p(negado) de cada ítem
  resultados/f13/puntajes-crudo-<alias>.jsonl      N4: puntajes de F13 con los chunks sin borrar, ignorando los que la sonda niega
  python -I fabrica/f13/negacion.py <alias>
"""
import json
import sys
import time

import numpy as np
from sklearn.linear_model import LogisticRegression

sys.path.insert(0, str(__import__('pathlib').Path(__file__).parent))  # -I no agrega la carpeta del script
from puntuar import RES, cargar, escribir, leer, puntuar


def sonda():
    return LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000)


def exactitud(y, p):
    y, p = np.asarray(y), np.asarray(p)
    return {"n": int(len(y)), "exactitud": round(float((y == p).mean()), 4),
            "negadas_bien": round(float((p[y == 1] == 1).mean()), 4) if (y == 1).any() else None,
            "afirmadas_bien": round(float((p[y == 0] == 0).mean()), 4) if (y == 0).any() else None}


def main(alias: str) -> None:
    t0 = time.time()
    items = [json.loads(l) for l in (RES / "negacion-items.jsonl").read_text(encoding="utf-8").splitlines()]
    m, enc, disp = cargar(alias)
    X = enc([i["texto"] for i in items])
    y = np.array([i["neg"] for i in items])
    g = np.array([i["grupo"] for i in items])
    k = np.array([i["criterio"] for i in items])
    tr = g == "plantilla"

    # N1: dejando un criterio afuera
    pred_loco = np.zeros(len(items), dtype=int)
    for c in sorted(set(k[tr])):
        dentro, fuera = tr & (k != c), tr & (k == c)
        pred_loco[fuera] = sonda().fit(X[dentro], y[dentro]).predict(X[fuera])
    n1 = exactitud(y[tr], pred_loco[tr])

    s = sonda().fit(X[tr], y[tr])
    p = s.predict_proba(X)[:, 1]
    yhat = (p >= 0.5).astype(int)
    base = np.array([i["disparador"] for i in items])
    res = {"alias": alias, "N1_dejando_criterio_afuera": n1}
    for nombre, mask in [("N2_sets", g == "set"), ("N3_pseudo", g == "pseudo")]:
        res[nombre] = {"sonda": exactitud(y[mask], yhat[mask]), "disparador": exactitud(y[mask], base[mask])}
    escribir(RES / f"negacion-items-{alias}.jsonl",
             [{**i, "p_negado": round(float(pp), 4)} for i, pp in zip(items, p)])

    # N4: F13 con los chunks sin borrar; un chunk cuenta solo si p(negado) < 0,5
    casos, protos = leer()
    crudos = sorted({c["crudo"] for caso in casos for c in caso["chunks"] if c["crudo"]})
    pn = dict(zip(crudos, s.predict_proba(enc(crudos))[:, 1]))
    salida, n = puntuar(enc, casos, protos, campo="crudo", ignorar=lambda t: pn[t] >= 0.5)
    escribir(RES / f"puntajes-crudo-{alias}.jsonl", salida)
    res["N4"] = {"chunks_crudos": len(crudos), "ignorados_por_negacion": int(sum(v >= 0.5 for v in pn.values())), "chunks_vivos": n}
    res["segundos"] = round(time.time() - t0, 1)
    (RES / f"negacion-{alias}.json").write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps(res, ensure_ascii=False))


if __name__ == "__main__":
    main(sys.argv[1])
