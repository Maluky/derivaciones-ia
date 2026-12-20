"""C2b · Estudiante: Model2Vec congelado más una cabeza de ML tradicional (pre-registro D11 en protocolo/registro.md).

Maestro: bge-m3 con la sonda de negación de D10 (misma receta). Etiqueta principal por chunk:
s_U(bge-m3) >= 0,621 y p(negado) < 0,5. Secundaria: la intención del generador, por frase.
Estudiante: potion-multilingual-128M, en versión completa (256, float32) y comprimida (vocabulario latino, PCA 64, int8),
con regresión logística o MLP(64). Puntaje del caso: máximo de p(alarma) sobre sus chunks crudos.
  ~/.unsloth/studio/unsloth_studio/Scripts/python.exe -I fabrica/f13/estudiante.py
Salida: resultados/f13/puntajes-est-<emb>-<cabeza>-<etiqueta>.jsonl y resultados/f13/estudiante.json
"""
import csv
import gc
import json
import re
import sys
import time
from pathlib import Path

import numpy as np
import torch
from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression
from sklearn.neural_network import MLPClassifier

sys.path.insert(0, str(Path(__file__).parent))  # -I no agrega la carpeta del script
from puntuar import RES, cargar, escribir, leer

T_U, T_NEG = 0.621, 0.5  # τ de bge-m3 en D10 y corte de la sonda
URG = ["U1", "U2", "U3", "U4", "U5", "U6", "U7"]
jl = lambda f: [json.loads(l) for l in Path(f).read_text(encoding="utf-8").splitlines() if l.strip()]


def main():
    t0 = time.time()
    entren = jl(RES / "estudiante-entrenamiento.jsonl")
    items = jl(RES / "negacion-items.jsonl")
    casos, protos = leer()
    chunks_tr = sorted({c for f in entren for c in f["chunks"]})

    # ---- Maestro: bge-m3 + sonda de negación (misma receta que negacion.py)
    _, enc_t, _ = cargar("bge-m3")
    pl = [i for i in items if i["grupo"] == "plantilla"]
    sonda = LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000).fit(enc_t([i["texto"] for i in pl]), [i["neg"] for i in pl])
    P = enc_t([p["texto"] for p in protos])
    iu = [j for j, p in enumerate(protos) if p["nivel"] == "Urgente"]
    Xt = enc_t(chunks_tr)
    su_t, pn_t = (Xt @ P.T)[:, iu].max(1), sonda.predict_proba(Xt)[:, 1]
    y_dest = dict(zip(chunks_tr, ((su_t >= T_U) & (pn_t < T_NEG)).astype(int)))
    del enc_t, Xt
    gc.collect(); torch.cuda.empty_cache()

    # ---- Estudiante: potion, con codificador propio (para poder comprimirlo igual que en el runtime)
    from sentence_transformers import SentenceTransformer
    st = SentenceTransformer("minishlab/potion-multilingual-128M", device="cpu", local_files_only=True)
    se = st[0]
    tok = se.tokenizer
    E = se.embedding.weight.detach().float().numpy()
    vocab = tok.get_vocab()
    pieza = {i: p for p, i in vocab.items()}
    ids = lambda t: tok.encode(t, add_special_tokens=False).ids

    def codificar(textos, M):
        out = np.zeros((len(textos), M.shape[1]), dtype=np.float32)
        for k, t in enumerate(textos):
            ii = ids(t)
            if ii:
                v = M[ii].mean(0)
                out[k] = v / (np.linalg.norm(v) or 1)
        return out

    eval_textos = sorted({c["crudo"] for caso in casos for c in caso["chunks"] if c["crudo"]})
    todos = chunks_tr + eval_textos + [f["frase"] for f in entren] + [i["texto"] for i in items]
    ref = st.encode(todos[:200], normalize_embeddings=True)
    paridad = float(np.abs(ref - codificar(todos[:200], E)).max())

    latina = re.compile(r"^[▁a-zA-ZÀ-ÿ0-9!-/:-@\[-`{-~¡-¿]+$")  # escritura latina, dígitos y puntuación
    keep = np.array([bool(latina.match(pieza[i])) for i in range(len(E))])
    usados = {i for t in todos for i in ids(t)}
    fuera = sorted(pieza[i] for i in usados if not keep[i])
    if fuera:  # se agregan a lo que se conserva (se informa)
        for i in usados:
            keep[i] = True
    pca = PCA(n_components=64, random_state=1).fit(E[keep])
    Z = np.zeros((len(E), 64), dtype=np.float32)
    Z[keep] = pca.transform(E[keep])
    esc = np.abs(Z[keep]).max(0) / 127
    Zq = (np.round(Z / esc).clip(-127, 127) * esc).astype(np.float32)
    n_keep = int(keep.sum())
    bytes_comp = n_keep * 64 + 64 * 4 + sum(len(pieza[i].encode()) + 1 + 4 for i in np.flatnonzero(keep))
    EMB = {"completo": E, "comprimido": Zq}

    # ---- Etiquetas y casos de evaluación
    gold = {r["derivacion_id"]: r["urgencia"] for r in csv.DictReader(open("datos/etiquetas.csv", encoding="utf-8"))}
    v1 = {c["id"]: c for c in jl("datos/comportamiento-v1.jsonl")}
    v2 = {c["id"]: c for c in jl("datos/comportamiento-v2.jsonl")}
    calib = [cid for cid, u in gold.items() if u == "Urgente"] + [k for k, c in v1.items() if c["esperado"]["urgencia"] == "Urgente"]
    crit_urg = {k: c["criterio"] for d in (v1, v2) for k, c in d.items() if c["esperado"]["urgencia"] == "Urgente"}
    pseudo = [i for i in items if i["grupo"] == "pseudo"]

    def entrenar(cabeza, X, y):
        if cabeza == "logistica":
            return LogisticRegression(C=1.0, class_weight="balanced", max_iter=5000).fit(X, y)
        return MLPClassifier(hidden_layer_sizes=(64,), early_stopping=True, random_state=1, max_iter=500).fit(X, y)

    def datos(etiqueta, sin=None):
        filas = [f for f in entren if not (sin and f["criterio"] == sin)]
        if etiqueta == "destilacion":
            txt = sorted({c for f in filas for c in f["chunks"]})
            return txt, np.array([y_dest[c] for c in txt])
        filas = [f for f in filas if f["intencion"] >= 0]
        return [f["frase"] for f in filas], np.array([f["intencion"] for f in filas])

    def puntajes_caso(modelo, M):
        Xe = codificar(eval_textos, M)
        p = dict(zip(eval_textos, modelo.predict_proba(Xe)[:, 1]))
        res = {}
        for caso in casos:
            vivos = [c for c in caso["chunks"] if c["crudo"]]
            if not vivos:
                res[caso["id"]] = (None, None, [])
                continue
            m = max(vivos, key=lambda c: p[c["crudo"]])
            res[caso["id"]] = (float(p[m["crudo"]]), m["crudo"], [float(p[c["crudo"]]) for c in vivos if c["relleno"]])
        return res

    resumen = {"paridad_codificador": paridad, "piezas_conservadas": n_keep, "piezas_usadas_no_latinas": fuera[:20],
               "bytes_comprimido": bytes_comp, "pca_varianza": round(float(pca.explained_variance_ratio_.sum()), 4),
               "chunks_entrenamiento": len(chunks_tr), "positivos_destilacion": int(sum(y_dest.values())), "configs": {}}
    for emb, M in EMB.items():
        for cabeza in ["logistica", "mlp"]:
            for etiqueta in ["destilacion", "intencion"]:
                nombre = f"{emb}-{cabeza}-{etiqueta}"
                txt, y = datos(etiqueta)
                mod = entrenar(cabeza, codificar(txt, M), y)
                pc = puntajes_caso(mod, M)
                escribir(RES / f"puntajes-est-{nombre}.jsonl", [
                    {"conjunto": caso["conjunto"], "id": caso["id"], "s_u": None if pc[caso["id"]][0] is None else round(pc[caso["id"]][0], 5),
                     "chunk_u": pc[caso["id"]][1], "por_criterio": {}, "margen": None, "relleno": [round(x, 5) for x in pc[caso["id"]][2]]}
                    for caso in casos])
                tau = min(pc[c][0] if pc[c][0] is not None else -1 for c in calib)
                pp = mod.predict_proba(codificar([i["texto"] for i in pseudo], M))[:, 1]
                n3 = {"alarmas_con_no_bien": int(sum(p >= 0.5 for p, i in zip(pp, pseudo) if i["neg"] == 0)),
                      "negaciones_bien": int(sum(p < 0.5 for p, i in zip(pp, pseudo) if i["neg"] == 1))}
                loco = {}
                for k in URG:  # M6: sin las frases ni plantillas del criterio k, mismo τ
                    txt_k, y_k = datos(etiqueta, sin=k)
                    pk = puntajes_caso(entrenar(cabeza, codificar(txt_k, M), y_k), M)
                    ids_k = [c for c, kk in crit_urg.items() if kk == k]
                    loco[k] = {"n": len(ids_k), "con": round(sum(pc[c][0] >= tau for c in ids_k) / len(ids_k), 4),
                               "sin": round(sum((pk[c][0] or -1) >= tau for c in ids_k) / len(ids_k), 4)}
                resumen["configs"][nombre] = {"tau": round(tau, 5), "positivos": int(y.sum()), "n": int(len(y)), "N3": n3, "M6": loco}
                print(nombre, resumen["configs"][nombre]["tau"], n3, flush=True)
    resumen["segundos"] = round(time.time() - t0, 1)
    (RES / "estudiante.json").write_text(json.dumps(resumen, ensure_ascii=False, indent=1), encoding="utf-8")
    print({k: v for k, v in resumen.items() if k != "configs"})


if __name__ == "__main__":
    main()
