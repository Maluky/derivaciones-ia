"""D23 · Regla y red de D21 combinadas por categoría: M1 pesos por categoría, M2 logística, M3 XGBoost (pre-registro D23).

  ../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d23_apilamiento.py      (desde solucion/)

Entrada: resultados/d22/oof-red.json, resultados/d22/regla.jsonl, resultados/d20/seleccion.jsonl y
resultados/d21/pred-elegida.jsonl. Salida: resultados/d23/cv.json y pred-d23.jsonl.
"""
import itertools
import json
import sys
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

sys.path.insert(0, str(Path(__file__).parent))  # -I no agrega la carpeta del script
from d19_biomed import COSTO, URG, leer

OUT = Path("resultados/d23"); OUT.mkdir(exist_ok=True)
CATS = ["Urgente", "Preferente", "Regular", "Revisión/alarma", "Revisión/sin criterio"]
ACC = ["Urgente", "Revisión humana", "Preferente", "Regular"]  # mismo orden de desempate que bayes()
CM = np.array([[COSTO[v][a] for a in ACC] for v in URG], float)  # 3 × 4
SEMILLA = 20262300
oof = json.load(open("resultados/d22/oof-red.json", encoding="utf-8"))
sel = {s["id"]: s for s in leer("resultados/d20/seleccion.jsonl")}
regla = {(r["conjunto"], r["id"]): r["categoria"] for r in leer("resultados/d22/regla.jsonl")}
ids = oof["ids"]
yu = np.array([URG.index(sel[i]["urgencia"]) for i in ids])
cat = np.array([CATS.index(regla[("train", i)]) for i in ids])
pred = np.array(oof["p_urgencia"]); pl = np.array(oof["pliegue"])


def decidir(c, p):  # vectorizado; piso: la regla dice Urgente → Urgente
    a = np.argmin(np.round(p @ CM, 12), axis=1)
    return np.where(c == 0, 0, a)


def metr(y, a):
    nU = int((y == 0).sum())
    return {"costo": round(float(CM[y, a].mean()), 4), "urgente_a_regular": int(((y == 0) & (a == 3)).sum()),
            "urgentes_perdidos": int(((y == 0) & ((a == 2) | (a == 3))).sum()), "nU": nU,
            "revision": round(float((a == 1).mean()), 4), "sobre_triage": round(float((a[y != 0] == 0).mean()), 4)}


def cumple_tasa(m):
    return m["urgente_a_regular"] == 0 and m["urgentes_perdidos"] <= 0.05 * m["nU"] and m["revision"] <= 0.25


def cumple_d21(m):
    return m["urgente_a_regular"] == 0 and m["urgentes_perdidos"] <= 2 and m["revision"] <= 0.25


def tabla(idx):  # p(urgencia verdadera | categoría de la regla), Laplace +1, solo con idx
    t = np.ones((len(CATS), 3))
    np.add.at(t, (cat[idx], yu[idx]), 1)
    return t / t.sum(1, keepdims=True)


def onehot(c):
    return np.eye(len(CATS))[c]


# Cada modelo: lista de configuraciones y fit(idx, cfg) → predictor(c, p) → probabilidades n × 3
def fit_m1(idx, cfg):
    T = tabla(idx); W = np.array((0.0,) + cfg)  # Urgente: piso, el peso no importa
    return lambda c, p: W[c, None] * T[c] + (1 - W[c, None]) * p


def x_m2(c, p):
    L = np.log(np.clip(p, 1e-6, 1)); O = onehot(c)
    return np.hstack([O, L, (O[:, :, None] * L[:, None, :]).reshape(len(c), -1)])


def fit_m2(idx, cfg):
    m = make_pipeline(StandardScaler(), LogisticRegression(alpha=1 / cfg[0], max_iter=5000)).fit(x_m2(cat[idx], pred[idx]), yu[idx])  # alpha = 1/C
    return lambda c, p: m.predict_proba(x_m2(c, p))


def fit_m3(idx, cfg):
    m = XGBClassifier(max_depth=cfg[0], n_estimators=cfg[1], learning_rate=0.1, objective="multi:softprob", random_state=SEMILLA,
                      n_jobs=4, tree_method="hist", verbosity=0).fit(np.hstack([onehot(cat[idx]), pred[idx]]), yu[idx])
    return lambda c, p: m.predict_proba(np.hstack([onehot(c), p]))


MODELOS = {
    "M1 pesos por categoría": (list(itertools.product([0, 0.25, 0.5, 0.75, 1], repeat=4)), fit_m1),
    "M2 logística apilada": ([(0.1,), (1.0,), (10.0,)], fit_m2),
    "M3 XGBoost apilado": ([(2, 50), (2, 150), (3, 50), (3, 150)], fit_m3),
}


def cv_acc(fit, cfg, idx):  # acciones fuera del pliegue para idx, con los pliegues de D21
    a = np.empty(len(idx), int)
    for k in np.unique(pl[idx]):
        tr, te = idx[pl[idx] != k], np.where(pl[idx] == k)[0]
        a[te] = decidir(cat[idx[te]], fit(tr, cfg)(cat[idx[te]], pred[idx[te]]))
    return a


def elegir(cfgs, fit, idx):
    ms = []
    for cfg in cfgs:
        m = metr(yu[idx], cv_acc(fit, cfg, idx)); m["cfg"] = cfg; ms.append(m)
    ok = [m for m in ms if cumple_tasa(m)]
    # desempate: menor sobre-triage, luego más peso a la regla / modelo más simple (orden de la grilla)
    el = min(ok, key=lambda m: (m["costo"], m["sobre_triage"], -sum(m["cfg"]) if fit is fit_m1 else 0)) if ok \
        else min(ms, key=lambda m: (m["revision"], m["costo"]))
    return el, ms


todos = np.arange(len(ids))
res, finales = {}, {}
for nombre, (cfgs, fit) in MODELOS.items():
    a, por_pliegue = np.empty(len(ids), int), []
    for k in sorted(set(pl)):
        inner, te = np.where(pl != k)[0], np.where(pl == k)[0]
        el, _ = elegir(cfgs, fit, inner)
        a[te] = decidir(cat[te], fit(inner, el["cfg"])(cat[te], pred[te]))
        por_pliegue.append({"pliegue": int(k), "cfg": el["cfg"], "cumple_interno": cumple_tasa(el)})
    m = metr(yu, a); m["cumple"] = cumple_d21(m); m["cfg_por_pliegue"] = por_pliegue
    el, ms = elegir(cfgs, fit, todos)  # para el ajuste final con las 200 (validación simple)
    m["cfg_final"] = el["cfg"]; m["cv_simple_final"] = {k: el[k] for k in ("costo", "urgentes_perdidos", "urgente_a_regular", "revision", "sobre_triage")}
    res[nombre] = m; finales[nombre] = fit(todos, el["cfg"])
    print(nombre, json.dumps({k: v for k, v in m.items() if k != "cfg_por_pliegue"}, ensure_ascii=False), flush=True)

# Referencias en la misma validación (sin hiperparámetros)
ref = {"Red sola (w = 0 de D22)": decidir(cat, pred)}
br = decidir(np.full(len(ids), -1), pred)  # Bayes de la red sin piso
j = br.copy()
j[cat == 0] = 0                                         # regla Urgente
j[cat == 3] = np.where(br[cat == 3] == 0, 0, 1)         # alarma: Urgente si la red dice Urgente, si no revisión
for c, u in ((1, 2), (2, 3)):                           # resuelto Preferente / Regular: la red solo sube
    m_ = cat == c
    j[m_] = np.where(br[m_] == 0, 0, np.where((u == 3) & (br[m_] == 2), 2, u))
ref["Jerarquía de D12 (la red solo sube)"] = j          # sin criterio (cat 4): decide la red (br)
ref = {n: {**metr(yu, a), "cumple": cumple_d21(metr(yu, a))} for n, a in ref.items()}
for n, m in ref.items():
    print(n, json.dumps(m, ensure_ascii=False))

ok = [n for n in MODELOS if res[n]["cumple"]]
elegido = min(ok, key=lambda n: (res[n]["costo"], res[n]["sobre_triage"], list(MODELOS).index(n))) if ok else None
T = tabla(todos)
meta = {"modelos": res, "referencias": ref, "elegido": elegido,
        "tabla_regla_200": {c: dict(zip(URG, map(lambda x: round(float(x), 4), T[i]))) for i, c in enumerate(CATS)}}
(OUT / "cv.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
with open(OUT / "pred-d23.jsonl", "w", encoding="utf-8") as f:
    for r in leer("resultados/d21/pred-elegida.jsonl"):
        c = np.array([CATS.index(regla[(r["conjunto"], r["id"])])])
        p = np.array([[r["p_urgencia"][u] for u in URG]])
        f.write(json.dumps({"conjunto": r["conjunto"], "id": r["id"], "categoria": CATS[c[0]],
                            "p_urgencia": {n: dict(zip(URG, map(float, g(c, p)[0]))) for n, g in finales.items()},
                            "p_especialidad": r["p_especialidad"]}, ensure_ascii=False) + "\n")
print("elegido:", elegido)
