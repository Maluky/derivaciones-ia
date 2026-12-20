"""D20 · Estudiante de D19 optimizado (O1–O3) y red de atención sobre fragmentos (pre-registro D20 en registro.md).

  ../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d20_optimizar.py      (desde solucion/)

Entrada: lo mismo que d19_biomed.py, más las 80 derivaciones sin etiqueta (relleno para el aumento y EM de O1).
Salida en resultados/d20/: cv.json, pred-<candidato>.jsonl (gold y v2, con O1) y atencion-red.jsonl.
"""
import csv
import json
import random
import sys
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as Fn
from sentence_transformers import SentenceTransformer
from sklearn.calibration import CalibratedClassifierCV
from sklearn.decomposition import PCA
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

sys.path.insert(0, str(Path(__file__).parent))  # -I no agrega la carpeta del script
from d19_biomed import COSTO, ESP, F13, URG, bayes, leer, palabras

OUT = Path("resultados/d20")
N_RELLENO_CV, SEMILLA = 20, 20262000
C_U = torch.tensor([[COSTO[v][a] for a in URG] for v in URG], dtype=torch.float32)  # verdad × propuesta (sin revisión)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    m = SentenceTransformer("google/embeddinggemma-biomed", device="cuda", local_files_only=True,
                            model_kwargs={"dtype": torch.bfloat16}, config_kwargs={"vision_config": None, "audio_config": None})
    enc = lambda xs: m.encode(list(xs), batch_size=64, prompt_name="Classification", normalize_embeddings=True,
                              convert_to_numpy=True).astype(np.float32)

    sel = leer(OUT / "seleccion.jsonl")  # D20a: node fabrica/f13/d20_seleccion.ts
    mg = {x["derivacion_id"]: x for x in leer("resultados/d13/entrenamiento.jsonl")}
    gold = {r["derivacion_id"]: r for r in csv.DictReader(open("datos/etiquetas.csv", encoding="utf-8"))}
    chunks = {(c["conjunto"], c["id"]): c for c in leer(F13 / "chunks.jsonl")}
    def caso_sel(s):  # v1: sus fragmentos de C1; frase de MedGemma: sus fragmentos de D12 (sin relleno)
        if s["conjunto"] == "v1":
            return chunks[("v1", s["id"])]
        return {"id": s["id"], "chunks": [{"crudo": t, "relleno": False, "n": 1} for t in mg[s["id"]]["chunks"]]}
    casos = {"train": [caso_sel(s) for s in sel],
             "gold": [chunks[("derivaciones", i)] for i in sorted(gold)],
             "v2": [c for (k, _), c in chunks.items() if k == "v2"],
             "sin_etiqueta": [c for (k, i), c in chunks.items() if k == "derivaciones" and i not in gold]}

    frag = sorted({ch["crudo"] for cs in casos.values() for c in cs for ch in c["chunks"] if ch["crudo"]})
    E = enc(frag)
    idx = {t: i for i, t in enumerate(frag)}

    # Sonda de polaridad (solo plantillas de C2) y similitudes por fragmento
    items = [it for it in leer(F13 / "negacion-items.jsonl") if it["grupo"] == "plantilla"]
    sonda = LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000).fit(enc([it["texto"] for it in items]), [it["neg"] for it in items])
    pneg = sonda.predict_proba(E)[:, 1]
    protos = leer(F13 / "prototipos.jsonl")
    P = enc([p["texto"] for p in protos]); nivel = np.array([p["nivel"] for p in protos])
    cfg = json.load(open("especificacion/especialidades.json", encoding="utf-8"))
    pe_txt, pe_esp = [], []
    for e, pats in cfg["terminos"].items():
        for t in [e] + [palabras(p) for p in pats]:
            if t:
                pe_txt.append(t); pe_esp.append(e)
    PE = enc(pe_txt); pe_esp = np.array(pe_esp)
    S = E @ P.T
    sU, sP, sR = (S[:, nivel == n].max(1) for n in URG)
    SE = E @ PE.T
    sesp = np.stack([SE[:, pe_esp == e].max(1) for e in ESP], 1)
    FCH = np.column_stack([pneg, sU, sP, sR, sU - np.maximum(sP, sR), sesp]).astype(np.float32)  # 11 por fragmento

    def bolsa(c):  # índices de fragmentos (sin repetir) y marca de relleno
        vistos, ii, rr = set(), [], []
        for ch in c["chunks"]:
            if ch["crudo"] and ch["crudo"] not in vistos:
                vistos.add(ch["crudo"]); ii.append(idx[ch["crudo"]]); rr.append(ch["relleno"])
        return np.array(ii, dtype=int), np.array(rr, dtype=bool)

    B = {k: [bolsa(c) for c in cs] for k, cs in casos.items()}
    pool_relleno = np.array(sorted({i for ii, rr in B["sin_etiqueta"] for i in ii[rr]}))
    yu = np.array([URG.index(s["urgencia"]) for s in sel])
    ye = np.array([ESP.index(s["especialidad"]) for s in sel])
    grupos = np.array([s["grupo"] for s in sel])
    N = len(sel)
    rnd_cv = np.random.default_rng(SEMILLA)
    con_relleno = [(np.concatenate([ii, rnd_cv.choice(pool_relleno, N_RELLENO_CV, replace=False)]),
                    np.concatenate([rr, np.ones(N_RELLENO_CV, bool)])) for ii, rr in B["train"]]

    # Características de los árboles
    def feats_d19(ii, rr):  # D19 tal cual: todos los fragmentos, con n_fragmentos
        if not len(ii):  # texto vacío
            return np.zeros(13), np.zeros(E.shape[1], dtype=np.float32)
        neg = pneg[ii] >= 0.5; af = ~neg
        mx = lambda v, k: float(v[k].max()) if k.any() else 0.0
        f = [neg.mean(), len(ii), mx(sU[ii], af), mx(sP[ii], af), mx(sR[ii], af), mx(sU[ii], neg),
             mx((sU - np.maximum(sP, sR))[ii], af)] + [mx(sesp[ii, j], af) for j in range(6)]
        return np.array(f), E[ii].mean(0)

    def feats_o2(ii, rr):  # O2: solo lo clínico, sin n_fragmentos
        k = ~rr if (~rr).any() else np.ones_like(rr)
        f, emb = feats_d19(ii[k], rr[k])
        return np.delete(f, 1), emb

    def matriz(fn, bolsas):
        par = [fn(ii, rr) for ii, rr in bolsas]
        return np.stack([p[0] for p in par]), np.stack([p[1] for p in par])

    ARBOLES = {
        "d19-xgboost": (feats_d19, lambda: XGBClassifier(n_estimators=300, max_depth=3, learning_rate=0.1, random_state=1, tree_method="hist", n_jobs=8)),
        "o2-logistica": (feats_o2, lambda: make_pipeline(StandardScaler(), LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000))),
        "o2o3-rf": (feats_o2, lambda: CalibratedClassifierCV(RandomForestClassifier(n_estimators=500, class_weight="balanced", random_state=1, n_jobs=-1), method="sigmoid", cv=3)),
        "o2o3-xgboost": (feats_o2, lambda: CalibratedClassifierCV(XGBClassifier(n_estimators=300, max_depth=3, learning_rate=0.1, random_state=1, tree_method="hist", n_jobs=8), method="sigmoid", cv=3)),
    }

    def ajustar_arbol(fn, mk, tr_bolsas, yu_tr, ye_tr):
        F, M = matriz(fn, tr_bolsas)
        pca = PCA(n_components=10, random_state=1).fit(M)
        X = np.hstack([F, pca.transform(M)])
        cu = mk().fit(X, yu_tr)
        clases = np.unique(ye_tr)
        ce = mk().fit(X, np.searchsorted(clases, ye_tr))

        def predecir(bolsas):
            F2, M2 = matriz(fn, bolsas)
            X2 = np.hstack([F2, pca.transform(M2)])
            pe = np.zeros((len(bolsas), 6)); pe[:, clases] = ce.predict_proba(X2)
            return cu.predict_proba(X2), pe
        return predecir

    # Red de atención sobre fragmentos (gated attention MIL)
    Et, Ft = torch.tensor(E).cuda(), torch.tensor(FCH).cuda()

    class Red(nn.Module):
        def __init__(s, d=32):
            super().__init__()
            s.red = nn.Linear(768, d)
            s.cod = nn.Sequential(nn.Linear(d + 11, d), nn.GELU(), nn.Dropout(0.3))
            s.att = nn.ModuleList([nn.ModuleDict({"V": nn.Linear(d, 16), "U": nn.Linear(d, 16), "w": nn.Linear(16, 1)}) for _ in range(2)])
            s.cabeza_u, s.cabeza_e = nn.Linear(2 * d, 3), nn.Linear(2 * d, 6)

        def forward(s, ii, mask):  # ii: lote × fragmentos (índices), mask: True = fragmento real
            h = s.cod(torch.cat([s.red(Et[ii]), Ft[ii]], -1))
            mx = h.masked_fill(~mask[..., None], -1e4).max(1).values
            salidas, atts = [], []
            for a in s.att:
                z = a["w"](torch.tanh(a["V"](h)) * torch.sigmoid(a["U"](h))).squeeze(-1).masked_fill(~mask, -1e4)
                w = torch.softmax(z, 1); atts.append(w)
                salidas.append(torch.cat([(w[..., None] * h).sum(1), mx], -1))
            return s.cabeza_u(salidas[0]), s.cabeza_e(salidas[1]), atts[0]

    def lote(bolsas):
        n = max(len(ii) for ii, _ in bolsas)
        ii = torch.zeros((len(bolsas), n), dtype=torch.long); mk = torch.zeros((len(bolsas), n), dtype=torch.bool)
        for j, (b, _) in enumerate(bolsas):
            ii[j, :len(b)] = torch.tensor(b); mk[j, :len(b)] = True
        return ii.cuda(), mk.cuda()

    def entrenar_red(tr_bolsas, yu_tr, ye_tr, g_tr, semilla):
        torch.manual_seed(semilla); rnd = np.random.default_rng(semilla)
        red = Red().cuda()
        opt = torch.optim.AdamW(red.parameters(), lr=3e-3, weight_decay=1e-2)
        n = len(tr_bolsas)
        for _ in range(120):
            red.train()
            for b in np.array_split(rnd.permutation(n), max(1, n // 16)):
                bolsas, ys = [], []
                for j in b:
                    ii, rr = tr_bolsas[j]; y = yu_tr[j]
                    if rnd.random() < 0.3:  # composición con una frase de menor urgencia y de otro grupo
                        cand = [k for k in range(n) if yu_tr[k] > y and g_tr[k] != g_tr[j]]
                        if cand:
                            ii2, rr2 = tr_bolsas[rnd.choice(cand)]
                            ii = np.concatenate([ii, ii2[~rr2]])
                    k = rnd.integers(0, 21)
                    if k:
                        ii = np.concatenate([ii, rnd.choice(pool_relleno, k, replace=False)])
                    bolsas.append((rnd.permutation(ii), None)); ys.append(y)
                xi, mk = lote(bolsas)
                lu, le, _ = red(xi, mk)
                yt = torch.tensor(ys).cuda(); et = torch.tensor(ye_tr[b]).cuda()
                p = torch.softmax(lu, -1)
                perdida = Fn.cross_entropy(lu, yt) + 0.05 * (p * C_U.cuda()[yt]).sum(-1).mean() + Fn.cross_entropy(le, et)
                opt.zero_grad(); perdida.backward(); opt.step()
        red.eval()
        return red

    def ajustar_red(tr_bolsas, yu_tr, ye_tr, g_tr):
        redes = [entrenar_red(tr_bolsas, yu_tr, ye_tr, g_tr, s) for s in range(5)]

        def predecir(bolsas, con_att=False):
            pu, pe, at = 0, 0, 0
            with torch.no_grad():
                for red in redes:
                    xi, mk = lote([(ii, None) for ii, _ in bolsas])
                    lu, le, a = red(xi, mk)
                    pu = pu + torch.softmax(lu, -1).cpu().numpy() / 5
                    pe = pe + torch.softmax(le, -1).cpu().numpy() / 5
                    at = at + a.cpu().numpy() / 5
            return (pu, pe, at) if con_att else (pu, pe)
        return predecir

    CANDIDATOS = {k: (lambda tb, yu_, ye_, g_, fn=fn, mk=mk: ajustar_arbol(fn, mk, tb, yu_, ye_)) for k, (fn, mk) in ARBOLES.items()}
    CANDIDATOS["red-atencion"] = ajustar_red

    # Validación cruzada agrupada, vistas normal y con relleno
    cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=1)
    pliegues = list(cv.split(np.zeros(N), yu, grupos))

    def metricas(pu, pe):
        acc = [bayes(dict(zip(URG, p))) for p in pu]
        return {"costo": round(float(np.mean([COSTO[URG[y]][a] for y, a in zip(yu, acc)])), 4),
                "urgente_a_regular": int(sum(y == 0 and a == "Regular" for y, a in zip(yu, acc))),
                "urgentes_perdidos": int(sum(y == 0 and a in ("Preferente", "Regular") for y, a in zip(yu, acc))),
                "revision": round(float(np.mean([a == "Revisión humana" for a in acc])), 4),
                "exactitud_especialidad": round(float((pe.argmax(1) == ye).mean()), 4)}

    res = {}
    for nom, ajustar in CANDIDATOS.items():
        oof = {v: (np.zeros((N, 3)), np.zeros((N, 6))) for v in ("normal", "relleno")}
        for tr, te in pliegues:
            pred = ajustar([B["train"][j] for j in tr], yu[tr], ye[tr], grupos[tr])
            for v, bol in (("normal", B["train"]), ("relleno", con_relleno)):
                a, b = pred([bol[j] for j in te])
                oof[v][0][te], oof[v][1][te] = a, b
        res[nom] = {v: metricas(*oof[v]) for v in oof}
        print(nom, json.dumps(res[nom], ensure_ascii=False), f"{time.time() - t0:.0f}s", flush=True)

    clave = lambda n: (res[n]["relleno"]["costo"], res[n]["relleno"]["urgente_a_regular"], res[n]["relleno"]["revision"])
    elegido = min(res, key=clave)
    mejor_arbol = min((n for n in res if n != "red-atencion"), key=clave)
    elegido_esp = max(res, key=lambda n: res[n]["relleno"]["exactitud_especialidad"])

    # Modelos finales con las 200 · O1 (EM de Saerens en las 80 sin etiqueta) · predicciones de gold y v2
    pi_tr = np.bincount(yu, minlength=3) / N
    finales, o1 = {}, {}
    for nom in sorted({elegido, mejor_arbol, "red-atencion", elegido_esp, "d19-xgboost"}):
        pred = CANDIDATOS[nom](B["train"], yu, ye, grupos)
        pu80, _ = pred(B["sin_etiqueta"])
        pi = pi_tr.copy()
        for _ in range(200):
            q = pu80 * (pi / pi_tr); q /= q.sum(1, keepdims=True)
            pi = q.mean(0)
        o1[nom] = [round(float(x), 4) for x in pi]
        finales[nom] = pred
        with open(OUT / f"pred-{nom}.jsonl", "w", encoding="utf-8") as f:
            for k in ("gold", "v2"):
                pu, pe = pred(B[k])
                adj = pu * (pi / pi_tr); adj /= adj.sum(1, keepdims=True)
                for c, a, cr, b in zip(casos[k], adj, pu, pe):
                    f.write(json.dumps({"conjunto": k, "id": c["id"], "p_urgencia": dict(zip(URG, map(float, a))),
                                        "p_urgencia_cruda": dict(zip(URG, map(float, cr))),
                                        "p_especialidad": dict(zip(ESP, map(float, b)))}, ensure_ascii=False) + "\n")
    # Fragmento con más atención de urgencia (explicación), en el gold
    _, _, at = finales["red-atencion"](B["gold"], con_att=True)
    with open(OUT / "atencion-red.jsonl", "w", encoding="utf-8") as f:
        for c, (ii, _), a in zip(casos["gold"], B["gold"], at):
            orden = np.argsort(-a[:len(ii)])[:3]
            f.write(json.dumps({"id": c["id"], "fragmentos": [{"texto": frag[ii[j]], "atencion": round(float(a[j]), 3)} for j in orden]}, ensure_ascii=False) + "\n")
    meta = {"cv": res, "elegido_urgencia": elegido, "mejor_arbol": mejor_arbol, "elegido_especialidad": elegido_esp,
            "proporciones_entrenamiento": [round(float(x), 4) for x in pi_tr], "proporciones_o1": o1,
            "segundos": round(time.time() - t0, 1), "vram_gb": round(torch.cuda.max_memory_allocated() / 2**30, 2)}
    (OUT / "cv.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({k: meta[k] for k in meta if k != "cv"}, ensure_ascii=False))


if __name__ == "__main__":
    random.seed(SEMILLA)
    main()
