"""D19 · EmbeddingGemma for Biomedicine: polaridad, características, PCA explicativo y 3 clasificadores
(pre-registro D19 en protocolo/registro.md).

  .venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d19_biomed.py <biomed|gemma2>     (desde solucion/)

Entrada: resultados/f13/chunks.jsonl, prototipos.jsonl y negacion-items.jsonl (textos ya ocultos), datos/.
Salida en resultados/d19/: seleccion.json, polaridad-<alias>.json, pca-<alias>.md, cv-<alias>.json,
pred-<alias>-<clasificador>.jsonl (gold y v2) e importancia-<alias>.json. El modelo corre local, sin red.
"""
import csv
import json
import random
import re
import sys
import time
from pathlib import Path

import numpy as np
import torch
from scipy.stats import spearmanr
from sentence_transformers import SentenceTransformer
from sklearn.decomposition import PCA
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

MODELOS = {
    "biomed": ("google/embeddinggemma-biomed", "Classification"),
    "gemma2": ("google/embeddinggemma-2", "STS"),
}
F13, OUT = Path("resultados/f13"), Path("resultados/d19")
URG = ["Urgente", "Preferente", "Regular"]
ESP = ["Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental", "Otra"]
ACCIONES = ["Urgente", "Revisión humana", "Preferente", "Regular"]  # desempate: lo más seguro primero
COSTO = {"Urgente": {"Urgente": 0, "Preferente": 20, "Regular": 100, "Revisión humana": 1},
         "Preferente": {"Urgente": 2, "Preferente": 0, "Regular": 10, "Revisión humana": 1},
         "Regular": {"Urgente": 3, "Preferente": 1, "Regular": 0, "Revisión humana": 1}}
K_PCA, SEMILLA = 10, 20261900


def leer(f):
    return [json.loads(l) for l in Path(f).read_text(encoding="utf-8").splitlines() if l.strip()]


def bayes(p):
    """p: dict U/P/R → acción de menor costo esperado."""
    costo = {a: sum(p[v] * COSTO[v][a] for v in URG) for a in ACCIONES}
    return min(ACCIONES, key=lambda a: (round(costo[a], 12), ACCIONES.index(a)))


def seleccion():
    v1 = leer("datos/comportamiento-v1.jsonl")
    pr = [c for c in v1 if c["esperado"].get("urgencia") in ("Preferente", "Regular")]
    urg = [c for c in v1 if c["esperado"].get("urgencia") == "Urgente"]
    rnd = random.Random(SEMILLA)
    por_c = {}
    for c in urg:
        por_c.setdefault(c["criterio"] or "(sin criterio)", []).append(c)
    for l in por_c.values():
        rnd.shuffle(l)
    elegidos, crit = [], sorted(por_c)
    while len(elegidos) < 72:  # por turnos entre los criterios U
        for k in crit:
            if por_c[k] and len(elegidos) < 72:
                elegidos.append(por_c[k].pop())
    return pr + elegidos


def palabras(patron):
    t = re.sub(r"\\b|\\w[*+]|\\s[*+]?|\(\?:|[()?|^$]", " ", patron)
    t = re.sub(r"\[([^\]])[^\]]*\]", r"\1", t)  # [aá] → a
    return re.sub(r"\s+", " ", re.sub(r"[^\w ]", " ", t)).strip()


def main(alias):
    OUT.mkdir(parents=True, exist_ok=True)
    nombre, prompt = MODELOS[alias]
    t0 = time.time()
    m = SentenceTransformer(nombre, device="cuda", local_files_only=True, model_kwargs={"dtype": torch.bfloat16},
                            config_kwargs={"vision_config": None, "audio_config": None})
    enc = lambda xs: m.encode(list(xs), batch_size=64, prompt_name=prompt, normalize_embeddings=True,
                              convert_to_numpy=True).astype(np.float32)
    vram = torch.cuda.max_memory_allocated() / 2**30

    # Conjuntos
    sel = seleccion()
    ids200 = [c["id"] for c in sel]
    (OUT / "seleccion.json").write_text(json.dumps({"semilla": SEMILLA, "ids": ids200}, ensure_ascii=False, indent=1), encoding="utf-8")
    gold = {r["derivacion_id"]: r for r in csv.DictReader(open("datos/etiquetas.csv", encoding="utf-8"))}
    chunks = {(c["conjunto"], c["id"]): c for c in leer(F13 / "chunks.jsonl")}
    casos = {"train": [chunks[("v1", i)] for i in ids200],
             "gold": [chunks[("derivaciones", i)] for i in sorted(gold)],
             "v2": [c for (k, _), c in chunks.items() if k == "v2"]}

    # Vectores de todos los fragmentos crudos, prototipos de la guía y de especialidad
    frag = sorted({ch["crudo"] for cs in casos.values() for c in cs for ch in c["chunks"] if ch["crudo"]})
    X = dict(zip(frag, enc(frag)))
    protos = leer(F13 / "prototipos.jsonl")
    P = enc([p["texto"] for p in protos])
    nivel = np.array([p["nivel"] for p in protos])
    esp_cfg = json.load(open("especificacion/especialidades.json", encoding="utf-8"))
    pe_txt, pe_esp = [], []
    for e, pats in esp_cfg["terminos"].items():
        for t in [e] + [palabras(p) for p in pats]:
            if t:
                pe_txt.append(t); pe_esp.append(e)
    PE = enc(pe_txt)
    pe_esp = np.array(pe_esp)

    # Polaridad: sonda entrenada solo con las plantillas de C2
    items = leer(F13 / "negacion-items.jsonl")
    XI = enc([it["texto"] for it in items])
    yi = np.array([it["neg"] for it in items])
    g = np.array([it["grupo"] for it in items])
    crit_i = np.array([it["criterio"] for it in items])
    sonda = lambda: LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000)
    pl = g == "plantilla"
    n1 = []
    for k in sorted(set(crit_i[pl])):
        tr, te = pl & (crit_i != k), pl & (crit_i == k)
        n1.append((sonda().fit(XI[tr], yi[tr]).predict(XI[te]) == yi[te]))
    s = sonda().fit(XI[pl], yi[pl])
    exact = lambda mask: round(float((s.predict(XI[mask]) == yi[mask]).mean()), 4)
    pol = {"N1_dejando_un_criterio": round(float(np.concatenate(n1).mean()), 4), "N1_n": int(pl.sum()),
           "N2_sets": exact(g == "set"), "N2_n": int((g == "set").sum()),
           "N3_pseudo": exact(g == "pseudo"), "N3_n": int((g == "pseudo").sum()),
           "N3_detalle": [{"texto": it["texto"], "neg": it["neg"], "p_neg": round(float(p), 3)}
                          for it, p in zip([it for it in items if it["grupo"] == "pseudo"], s.predict_proba(XI[g == "pseudo"])[:, 1])]}
    pneg = dict(zip(frag, s.predict_proba(np.stack([X[t] for t in frag]))[:, 1]))
    (OUT / f"polaridad-{alias}.json").write_text(json.dumps(pol, ensure_ascii=False, indent=1), encoding="utf-8")

    # Características con nombre
    NOMBRES = ["frac_negados", "n_fragmentos", "s_urgente_afirm", "s_preferente_afirm", "s_regular_afirm",
               "s_urgente_negado", "margen_urgente_afirm"] + [f"esp_{e}" for e in ESP]

    def nombradas(c):
        ts = sorted({ch["crudo"] for ch in c["chunks"] if ch["crudo"]})
        if not ts:
            return np.zeros(len(NOMBRES)), np.zeros(X[frag[0]].shape)
        V = np.stack([X[t] for t in ts])
        neg = np.array([pneg[t] >= 0.5 for t in ts])
        S = V @ P.T
        sU, sP, sR = (S[:, nivel == n].max(1) for n in URG)
        af = ~neg
        mx = lambda v, mask: float(v[mask].max()) if mask.any() else 0.0
        se = [mx((V @ PE[pe_esp == e].T).max(1), af) for e in ESP]
        fila = [float(neg.mean()), len(ts), mx(sU, af), mx(sP, af), mx(sR, af), mx(sU, neg),
                mx(sU - np.maximum(sP, sR), af)] + se
        return np.array(fila), V.mean(0)

    F, M = {}, {}
    for k, cs in casos.items():
        par = [nombradas(c) for c in cs]
        F[k] = np.stack([p[0] for p in par]); M[k] = np.stack([p[1] for p in par])

    # PCA explicativo (ajustado solo con las 200)
    pca = PCA(n_components=K_PCA, random_state=1).fit(M["train"])
    Z = {k: pca.transform(M[k]) for k in casos}
    v1 = {c["id"]: c for c in leer("datos/comportamiento-v1.jsonl")}
    yu = np.array([URG.index(v1[i]["esperado"]["urgencia"]) for i in ids200])
    ye_raw = [v1[i]["esperado"].get("especialidad") for i in ids200]
    frag_tr = sorted({ch["crudo"] for c in casos["train"] for ch in c["chunks"] if ch["crudo"] and ch["n"] == 1})
    Zf = pca.transform(np.stack([X[t] for t in frag_tr]))
    md = [f"# D19 · PCA explicativo ({alias})\n", f"Ajustado con el embedding medio de los fragmentos de las 200 frases. "
          f"Varianza explicada por los {K_PCA} componentes: {pca.explained_variance_ratio_.sum():.1%}.\n",
          "Correlación de Spearman de cada componente con las características con nombre, con la urgencia (U = 0, P = 1, R = 2) "
          "y con cada especialidad (1 si es esa). Fragmentos: los de una cláusula (n = 1) de las 200.\n"]
    corr_tab = {}
    for j in range(K_PCA):
        z = Z["train"][:, j]
        cs = {n: spearmanr(z, F["train"][:, i]).statistic for i, n in enumerate(NOMBRES) if F["train"][:, i].std() > 0}
        cs["urgencia (U→R)"] = spearmanr(z, yu).statistic
        for e in ESP:
            b = np.array([1 if x == e else 0 for x in ye_raw])
            if b.std() > 0:
                cs[f"es {e}"] = spearmanr(z, b).statistic
        corr_tab[f"PC{j + 1}"] = {k: round(float(v), 3) for k, v in cs.items()}
        top = sorted(cs.items(), key=lambda kv: -abs(kv[1]))[:4]
        orden = np.argsort(Zf[:, j])
        md.append(f"\n## PC{j + 1} · {pca.explained_variance_ratio_[j]:.1%} de la varianza\n")
        md.append("- Correlaciones más fuertes: " + "; ".join(f"{k} {v:+.2f}" for k, v in top))
        md.append("- Valores altos: " + " · ".join(f"«{frag_tr[i]}»" for i in orden[::-1][:3]))
        md.append("- Valores bajos: " + " · ".join(f"«{frag_tr[i]}»" for i in orden[:3]))
    (OUT / f"pca-{alias}.md").write_text("\n".join(md) + "\n", encoding="utf-8")

    # Clasificadores
    feat = {k: np.hstack([F[k], Z[k]]) for k in casos}
    cols = NOMBRES + [f"PC{j + 1}" for j in range(K_PCA)]
    CLFS = {
        "logistica": lambda: make_pipeline(StandardScaler(), LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000)),
        "rf": lambda: RandomForestClassifier(n_estimators=500, class_weight="balanced", random_state=1, n_jobs=-1),
        "xgboost": lambda: XGBClassifier(n_estimators=300, max_depth=3, learning_rate=0.1, random_state=1,
                                         tree_method="hist", eval_metric="mlogloss", n_jobs=8),
    }
    grupos = np.array([v1[i]["grupo"] for i in ids200])
    ok_e = np.array([x in ESP for x in ye_raw])
    ye = np.array([ESP.index(x) if x in ESP else -1 for x in ye_raw])
    cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=1)
    res_cv, importancia = {}, {}
    for nom, mk in CLFS.items():
        oof_u = np.zeros((200, 3)); oof_e = np.zeros((200, len(ESP)))
        for tr, te in cv.split(feat["train"], yu, grupos):
            oof_u[te] = mk().fit(feat["train"][tr], yu[tr]).predict_proba(feat["train"][te])
            tre = tr[ok_e[tr]]
            clases = np.unique(ye[tre])
            ce = mk().fit(feat["train"][tre], np.searchsorted(clases, ye[tre]))
            oof_e[np.ix_(te, clases)] = ce.predict_proba(feat["train"][te])
        acc = [bayes(dict(zip(URG, p))) for p in oof_u]
        costo = np.mean([COSTO[URG[y]][a] for y, a in zip(yu, acc)])
        res_cv[nom] = {"costo": round(float(costo), 4),
                       "urgente_a_regular": int(sum(1 for y, a in zip(yu, acc) if y == 0 and a == "Regular")),
                       "urgentes_perdidos": int(sum(1 for y, a in zip(yu, acc) if y == 0 and a in ("Preferente", "Regular"))),
                       "revision": round(float(np.mean([a == "Revisión humana" for a in acc])), 4),
                       "exactitud_especialidad": round(float((oof_e[ok_e].argmax(1) == ye[ok_e]).mean()), 4)}
        # Modelo final con las 200
        cu = mk().fit(feat["train"], yu)
        clases = np.unique(ye[ok_e])
        ce = mk().fit(feat["train"][ok_e], np.searchsorted(clases, ye[ok_e]))
        for k in ("gold", "v2"):
            pu = cu.predict_proba(feat[k])
            pe = np.zeros((len(casos[k]), len(ESP))); pe[:, clases] = ce.predict_proba(feat[k])
            with open(OUT / f"pred-{alias}-{nom}.jsonl", "a" if k == "v2" else "w", encoding="utf-8") as f:
                for c, a, b in zip(casos[k], pu, pe):
                    f.write(json.dumps({"conjunto": k, "id": c["id"], "p_urgencia": dict(zip(URG, map(float, a))),
                                        "p_especialidad": dict(zip(ESP, map(float, b)))}, ensure_ascii=False) + "\n")
        est = cu[-1] if nom == "logistica" else cu
        imp = np.abs(est.coef_).mean(0) if nom == "logistica" else est.feature_importances_
        importancia[nom] = dict(sorted(((c, round(float(v), 4)) for c, v in zip(cols, imp)), key=lambda kv: -kv[1]))
    elegido_u = min(res_cv, key=lambda n: (res_cv[n]["costo"], res_cv[n]["urgente_a_regular"]))
    elegido_e = max(res_cv, key=lambda n: res_cv[n]["exactitud_especialidad"])
    meta = {"modelo": nombre, "prompt": prompt, "fragmentos": len(frag), "vram_gb": round(vram, 2),
            "segundos": round(time.time() - t0, 1), "cv": res_cv, "elegido_urgencia": elegido_u,
            "elegido_especialidad": elegido_e, "pca_varianza": [round(float(x), 4) for x in pca.explained_variance_ratio_],
            "pca_correlaciones": corr_tab}
    (OUT / f"cv-{alias}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT / f"importancia-{alias}.json").write_text(json.dumps(importancia, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({k: meta[k] for k in ("fragmentos", "vram_gb", "segundos", "cv", "elegido_urgencia", "elegido_especialidad")}, ensure_ascii=False))
    print(json.dumps({k: pol[k] for k in pol if k != "N3_detalle"}))


if __name__ == "__main__":
    main(sys.argv[1])
