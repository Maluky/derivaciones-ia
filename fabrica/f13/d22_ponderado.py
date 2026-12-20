"""D22 · Regla calibrada y red de D21 ponderadas: p = w·p_regla + (1−w)·p_red (pre-registro D22 en registro.md).

  ../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d22_ponderado.py      (desde solucion/)

Entrada: resultados/d22/oof-red.json (d21_red.py oof), resultados/d22/regla.jsonl (node fabrica/f13/d22_regla.ts),
resultados/d20/seleccion.jsonl y resultados/d21/pred-elegida.jsonl. Salida: resultados/d22/cv.json y pred-ponderado.jsonl.
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))  # -I no agrega la carpeta del script
from d19_biomed import COSTO, URG, bayes, leer

OUT = Path("resultados/d22")
CATS = ["Urgente", "Preferente", "Regular", "Revisión/alarma", "Revisión/sin criterio"]
oof = json.load(open(OUT / "oof-red.json", encoding="utf-8"))
sel = {s["id"]: s for s in leer("resultados/d20/seleccion.jsonl")}
regla = {(r["conjunto"], r["id"]): r["categoria"] for r in leer(OUT / "regla.jsonl")}
ids = oof["ids"]
yu = np.array([URG.index(sel[i]["urgencia"]) for i in ids])
cat = np.array([CATS.index(regla[("train", i)]) for i in ids])
pred = np.array(oof["p_urgencia"]); pl = np.array(oof["pliegue"])


def tabla(mask):  # p(urgencia verdadera | categoría de la regla), Laplace +1
    t = np.ones((len(CATS), 3))
    for c, y in zip(cat[mask], yu[mask]):
        t[c, y] += 1
    return t / t.sum(1, keepdims=True)


def decidir(c, p):
    return "Urgente" if CATS[c] == "Urgente" else bayes(dict(zip(URG, p)))  # piso: la regla dice Urgente


res = []
for w in [round(x / 10, 1) for x in range(11)]:
    acc = [None] * len(ids)
    for k in sorted(set(pl)):
        T = tabla(pl != k)
        for j in np.where(pl == k)[0]:
            acc[j] = decidir(cat[j], w * T[cat[j]] + (1 - w) * pred[j])
    m = {"w": w, "costo": round(float(np.mean([COSTO[URG[y]][a] for y, a in zip(yu, acc)])), 4),
         "urgente_a_regular": int(sum(y == 0 and a == "Regular" for y, a in zip(yu, acc))),
         "urgentes_perdidos": int(sum(y == 0 and a in ("Preferente", "Regular") for y, a in zip(yu, acc))),
         "revision": round(float(np.mean([a == "Revisión humana" for a in acc])), 4),
         "sobre_triage": round(float(np.mean([a == "Urgente" for y, a in zip(yu, acc) if y != 0])), 4)}
    m["cumple"] = m["urgente_a_regular"] == 0 and m["urgentes_perdidos"] <= 2 and m["revision"] <= 0.25
    res.append(m); print(json.dumps(m, ensure_ascii=False))
ok = [m for m in res if m["cumple"]]
el = min(ok, key=lambda m: (m["costo"], m["sobre_triage"], -m["w"])) if ok else None
T = tabla(np.ones(len(ids), bool))
meta = {"grilla": res, "elegido_w": el["w"] if el else None,
        "tabla_regla_200": {c: dict(zip(URG, map(lambda x: round(float(x), 4), T[i]))) for i, c in enumerate(CATS)},
        "categorias_200": {c: int((cat == i).sum()) for i, c in enumerate(CATS)}}
(OUT / "cv.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
if el:
    w = el["w"]
    with open(OUT / "pred-ponderado.jsonl", "w", encoding="utf-8") as f:
        for r in leer("resultados/d21/pred-elegida.jsonl"):
            c = CATS.index(regla[(r["conjunto"], r["id"])])
            p = w * T[c] + (1 - w) * np.array([r["p_urgencia"][u] for u in URG])
            f.write(json.dumps({"conjunto": r["conjunto"], "id": r["id"], "categoria": CATS[c], "p_urgencia": dict(zip(URG, map(float, p))),
                                "p_especialidad": r["p_especialidad"]}, ensure_ascii=False) + "\n")
print(json.dumps({k: meta[k] for k in ("elegido_w", "tabla_regla_200", "categorias_200")}, ensure_ascii=False))
