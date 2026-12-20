"""D21 · Red de atención ajustada (grilla de 8) y elegida con tope de revisión (pre-registro D21 en registro.md).

  ../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d21_red.py [oof]      (desde solucion/; «oof»: D22)

Misma preparación que d20_optimizar.py (set de D20a, embedding biomédico, sonda, 11 características por fragmento).
Salida en resultados/d21/: cv.json, pred-elegida.jsonl (gold y v2, sin O1) y atencion-elegida.jsonl.
"""
import csv
import itertools
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as Fn
from sentence_transformers import SentenceTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedGroupKFold

sys.path.insert(0, str(Path(__file__).parent))  # -I no agrega la carpeta del script
from d19_biomed import COSTO, ESP, F13, URG, bayes, leer, palabras

OUT, D20 = Path("resultados/d21"), Path("resultados/d20")
N_RELLENO_CV, SEMILLA = 20, 20262000  # mismas que D20
C_U = torch.tensor([[COSTO[v][a] for a in URG] for v in URG], dtype=torch.float32)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    t0 = time.time()
    m = SentenceTransformer("google/embeddinggemma-biomed", device="cuda", local_files_only=True,
                            model_kwargs={"dtype": torch.bfloat16}, config_kwargs={"vision_config": None, "audio_config": None})
    enc = lambda xs: m.encode(list(xs), batch_size=64, prompt_name="Classification", normalize_embeddings=True,
                              convert_to_numpy=True).astype(np.float32)

    sel = leer(D20 / "seleccion.jsonl")  # D20a: node fabrica/f13/d20_seleccion.ts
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

    Et, Ft = torch.tensor(E).cuda(), torch.tensor(FCH).cuda()

    class Red(nn.Module):  # igual que D20
        def __init__(s, d=32):
            super().__init__()
            s.red = nn.Linear(768, d)
            s.cod = nn.Sequential(nn.Linear(d + 11, d), nn.GELU(), nn.Dropout(0.3))
            s.att = nn.ModuleList([nn.ModuleDict({"V": nn.Linear(d, 16), "U": nn.Linear(d, 16), "w": nn.Linear(16, 1)}) for _ in range(2)])
            s.cabeza_u, s.cabeza_e = nn.Linear(2 * d, 3), nn.Linear(2 * d, 6)

        def forward(s, ii, mask):
            h = s.cod(torch.cat([s.red(Et[ii]), Ft[ii]], -1))
            mx = h.masked_fill(~mask[..., None], -1e4).max(1).values
            salidas, atts = [], []
            for a in s.att:
                z = a["w"](torch.tanh(a["V"](h)) * torch.sigmoid(a["U"](h))).squeeze(-1).masked_fill(~mask, -1e4)
                w = torch.softmax(z, 1); atts.append(w)
                salidas.append(torch.cat([(w[..., None] * h).sum(1), mx], -1))
            return s.cabeza_u(salidas[0]), s.cabeza_e(salidas[1]), atts[0]

    def lote(bolsas):
        n = max(max(len(ii) for ii in bolsas), 1)
        ii = torch.zeros((len(bolsas), n), dtype=torch.long); mk = torch.zeros((len(bolsas), n), dtype=torch.bool)
        for j, b in enumerate(bolsas):
            ii[j, :len(b)] = torch.tensor(b, dtype=torch.long); mk[j, :len(b)] = True
        return ii.cuda(), mk.cuda()

    def entrenar(tr, cfg, semilla):
        bol, yu_tr, ye_tr, g_tr = [B["train"][j] for j in tr], yu[tr], ye[tr], grupos[tr]
        torch.manual_seed(semilla); rnd = np.random.default_rng(semilla)
        red = Red().cuda()
        opt = torch.optim.AdamW(red.parameters(), lr=3e-3, weight_decay=1e-2)
        n = len(bol)
        for _ in range(120):
            red.train()
            for b in np.array_split(rnd.permutation(n), max(1, n // 16)):
                bolsas, ys = [], []
                for j in b:
                    ii, rr = bol[j]; y = yu_tr[j]
                    if rnd.random() < 0.3:
                        if cfg["composicion"] == "d20":  # una frase de menor urgencia, de otro grupo
                            cand = [k for k in range(n) if yu_tr[k] > y and g_tr[k] != g_tr[j]]
                            elegidas = [rnd.choice(cand)] if cand else []
                        else:  # extendida: menor o igual urgencia, de otro grupo, 1 o 2 frases
                            cand = [k for k in range(n) if yu_tr[k] >= y and g_tr[k] != g_tr[j]]
                            elegidas = list(rnd.choice(cand, min(len(cand), 1 + int(rnd.random() < 0.5)), replace=False)) if cand else []
                        for k in elegidas:
                            ii2, rr2 = bol[k]; ii = np.concatenate([ii, ii2[~rr2]])
                    k = rnd.integers(0, 21)
                    if k:
                        ii = np.concatenate([ii, rnd.choice(pool_relleno, k, replace=False)])
                    bolsas.append(rnd.permutation(ii)); ys.append(y)
                xi, mk = lote(bolsas)
                lu, le, _ = red(xi, mk)
                yt = torch.tensor(ys).cuda(); et = torch.tensor(ye_tr[b]).cuda()
                p = torch.softmax(lu, -1)
                perdida = (Fn.cross_entropy(lu, yt, label_smoothing=cfg["suavizado"]) + cfg["costo"] * (p * C_U.cuda()[yt]).sum(-1).mean()
                           + Fn.cross_entropy(le, et, label_smoothing=cfg["suavizado"]))
                opt.zero_grad(); perdida.backward(); opt.step()
        red.eval()
        return red

    def ajustar(tr, cfg):
        redes = [entrenar(tr, cfg, s) for s in range(5)]

        def predecir(bolsas):
            pu, pe, at = 0, 0, 0
            with torch.no_grad():
                xi, mk = lote([ii for ii, _ in bolsas])
                for red in redes:
                    lu, le, a = red(xi, mk)
                    pu = pu + torch.softmax(lu, -1).cpu().numpy() / 5
                    pe = pe + torch.softmax(le, -1).cpu().numpy() / 5
                    at = at + a.cpu().numpy() / 5
            return pu, pe, at
        return predecir

    cv = StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=1)
    pliegues = list(cv.split(np.zeros(N), yu, grupos))  # mismos pliegues que D20

    def metricas(pu, pe):
        acc = [bayes(dict(zip(URG, p))) for p in pu]
        no_urg = yu != 0
        return {"costo": round(float(np.mean([COSTO[URG[y]][a] for y, a in zip(yu, acc)])), 4),
                "urgente_a_regular": int(sum(y == 0 and a == "Regular" for y, a in zip(yu, acc))),
                "urgentes_perdidos": int(sum(y == 0 and a in ("Preferente", "Regular") for y, a in zip(yu, acc))),
                "revision": round(float(np.mean([a == "Revisión humana" for a in acc])), 4),
                "sobre_triage": round(float(np.mean([a == "Urgente" for y, a in zip(yu, acc) if y != 0])), 4),
                "exactitud_especialidad": round(float((pe.argmax(1) == ye).mean()), 4)}

    GRILLA = [dict(composicion=c, costo=w, suavizado=s) for c, w, s in itertools.product(["d20", "extendida"], [0.05, 0.0], [0.0, 0.1])]
    if sys.argv[1:] == ["oof"]:  # D22: solo la red elegida en D21, mismos pliegues y semillas; guarda las p fuera del pliegue
        cfg = json.load(open(OUT / "cv.json", encoding="utf-8"))["elegida"]
        oof_u = np.zeros((N, 3))
        for tr, te in pliegues:
            oof_u[te] = ajustar(tr, cfg)([con_relleno[j] for j in te])[0]
        Path("resultados/d22").mkdir(parents=True, exist_ok=True)
        Path("resultados/d22/oof-red.json").write_text(json.dumps({"cfg": cfg, "ids": [s["id"] for s in sel], "pliegue": [
            next(k for k, (_, te) in enumerate(pliegues) if j in te) for j in range(N)], "p_urgencia": oof_u.round(6).tolist(),
            "metricas": metricas(oof_u, np.zeros((N, 6)))}, ensure_ascii=False), encoding="utf-8")
        print("oof", json.dumps(metricas(oof_u, np.zeros((N, 6))), ensure_ascii=False))
        return
    res, t0 = [], time.time()
    for cfg in GRILLA:
        oof_u, oof_e = np.zeros((N, 3)), np.zeros((N, 6))
        for tr, te in pliegues:
            pred = ajustar(tr, cfg)
            a, b, _ = pred([con_relleno[j] for j in te])
            oof_u[te], oof_e[te] = a, b
        final = ajustar(np.arange(N), cfg)
        pu80, _, _ = final(B["sin_etiqueta"])
        acc80 = [bayes(dict(zip(URG, p))) for p in pu80]
        r = {"cfg": cfg, "cv_relleno": metricas(oof_u, oof_e),
             "sin_etiqueta": {a: round(acc80.count(a) / len(acc80), 4) for a in ["Urgente", "Preferente", "Regular", "Revisión humana"]}}
        mc = r["cv_relleno"]
        r["cumple"] = (mc["urgente_a_regular"] == 0 and mc["urgentes_perdidos"] <= 2 and mc["revision"] <= 0.25
                       and r["sin_etiqueta"]["Revisión humana"] <= 0.25)
        res.append(r); print(json.dumps(r, ensure_ascii=False), f"{time.time() - t0:.0f}s", flush=True)
        r["_final"] = final

    ok = [r for r in res if r["cumple"]]
    meta = {"grilla": [{k: v for k, v in r.items() if k != "_final"} for r in res], "segundos": round(time.time() - t0, 1)}
    if not ok:
        meta["elegida"] = None
        print("ninguna configuración cumple los requisitos")
    else:
        el = min(ok, key=lambda r: (r["cv_relleno"]["costo"], r["cv_relleno"]["sobre_triage"]))
        meta["elegida"] = el["cfg"]
        with open(OUT / "pred-elegida.jsonl", "w", encoding="utf-8") as f, open(OUT / "atencion-elegida.jsonl", "w", encoding="utf-8") as fa:
            for k in ("gold", "v2"):
                pu, pe, at = el["_final"](B[k])
                for c, (ii, _), a, b, w in zip(casos[k], B[k], pu, pe, at):
                    f.write(json.dumps({"conjunto": k, "id": c["id"], "p_urgencia": dict(zip(URG, map(float, a))),
                                        "p_especialidad": dict(zip(ESP, map(float, b)))}, ensure_ascii=False) + "\n")
                    if k == "gold":
                        orden = np.argsort(-w[:len(ii)])[:3]
                        fa.write(json.dumps({"id": c["id"], "fragmentos": [{"texto": frag[ii[j]], "atencion": round(float(w[j]), 3)} for j in orden]}, ensure_ascii=False) + "\n")
    (OUT / "cv.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({"elegida": meta["elegida"], "segundos": meta["segundos"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
