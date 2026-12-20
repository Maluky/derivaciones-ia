"""F13 · Puntajes por caso con un embedding (pre-registro D9 en protocolo/registro.md).

Entrada: resultados/f13/chunks.jsonl y prototipos.jsonl (node fabrica/f13/chunks.ts).
Salida: resultados/f13/puntajes-<alias>.jsonl, un caso por línea:
  por_criterio  coseno máximo de los chunks del caso con los prototipos de cada criterio (U1…R4)
  s_u           máximo sobre los criterios Urgentes; chunk_u y criterio_u: dónde se alcanzó
  margen        máximo sobre los chunks de (coseno con Urgentes − coseno con Preferentes y Regulares), secundario
  relleno       coseno con Urgentes de cada chunk de relleno (para el AUC por chunk)

  python -I fabrica/f13/puntuar.py <alias>     (alias: potion, e5-small, e5-base, bge-m3, gemma2)
Los textos ya están ocultos (fabrica/f13/chunks.ts usa ocultar()); el modelo corre local, sin red.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
import torch
from sentence_transformers import SentenceTransformer

MODELOS = {
    "potion": ("minishlab/potion-multilingual-128M", {}),
    "e5-small": ("intfloat/multilingual-e5-small", {"prompt": "query: "}),
    "e5-base": ("intfloat/multilingual-e5-base", {"prompt": "query: "}),
    "bge-m3": ("BAAI/bge-m3", {}),
    "gemma2": ("google/embeddinggemma-2", {"prompt_name": "STS"}),
}
RES = Path("resultados/f13")


def cargar(alias: str):
    nombre, kw = MODELOS[alias]
    disp = "cuda" if torch.cuda.is_available() else "cpu"
    m = SentenceTransformer(nombre, device=disp, local_files_only=True)
    enc = lambda xs: m.encode(list(xs), batch_size=64, normalize_embeddings=True, convert_to_numpy=True, **kw).astype(np.float32)
    return m, enc, disp


def puntuar(enc, casos, protos, campo="texto", ignorar=lambda t: False):
    """Puntajes por caso. campo: «texto» (lo negado borrado, D9) o «crudo» (sin borrar, D10).
    ignorar(t): True si el chunk no cuenta (en D10, la sonda dice negado)."""
    vivos = lambda caso: sorted({c[campo] for c in caso["chunks"] if c[campo] and not ignorar(c[campo])})
    textos = sorted({t for caso in casos for t in vivos(caso)})
    P = enc([p["texto"] for p in protos])
    X = enc(textos)
    S = X @ P.T  # chunks × prototipos
    crit = sorted({p["criterio"] for p in protos})
    col = {k: [i for i, p in enumerate(protos) if p["criterio"] == k] for k in crit}
    por_c = {k: S[:, ix].max(1) for k, ix in col.items()}
    urg = [k for k in crit if k.startswith("U")]
    no_urg = [i for i, p in enumerate(protos) if p["nivel"] != "Urgente"]
    su = np.max([por_c[k] for k in urg], axis=0)
    mejor_u = np.array(urg)[np.argmax([por_c[k] for k in urg], axis=0)]
    margen = su - S[:, no_urg].max(1)
    idx = {t: i for i, t in enumerate(textos)}
    salida = []
    for caso in casos:
        ii = [idx[t] for t in vivos(caso)]
        if not ii:
            salida.append({"conjunto": caso["conjunto"], "id": caso["id"], "s_u": None, "por_criterio": {}, "margen": None, "relleno": []})
            continue
        j = max(ii, key=lambda i: su[i])
        primero = {}  # relleno según la primera ventana con ese texto (como en D9)
        for c in caso["chunks"]:
            primero.setdefault(c[campo], c["relleno"])
        rell = [t for t, r in primero.items() if r and t in idx]
        salida.append({
            "conjunto": caso["conjunto"], "id": caso["id"],
            "s_u": round(float(su[j]), 5), "criterio_u": str(mejor_u[j]), "chunk_u": textos[j],
            "por_criterio": {k: round(float(max(por_c[k][i] for i in ii)), 5) for k in crit},
            "margen": round(float(max(margen[i] for i in ii)), 5),
            "relleno": [round(float(su[idx[t]]), 5) for t in rell],
        })
    return salida, len(textos)


def leer():
    casos = [json.loads(l) for l in (RES / "chunks.jsonl").read_text(encoding="utf-8").splitlines()]
    protos = [json.loads(l) for l in (RES / "prototipos.jsonl").read_text(encoding="utf-8").splitlines()]
    return casos, protos


def escribir(ruta: Path, filas) -> None:
    ruta.write_text("\n".join(json.dumps(s, ensure_ascii=False) for s in filas) + "\n", encoding="utf-8")


def main(alias: str) -> None:
    t0 = time.time()
    casos, protos = leer()
    m, enc, disp = cargar(alias)
    salida, n = puntuar(enc, casos, protos)
    escribir(RES / f"puntajes-{alias}.jsonl", salida)
    meta = {"alias": alias, "modelo": MODELOS[alias][0], "dispositivo": disp, "prototipos": len(protos), "chunks_unicos": n,
            "parametros_M": round(sum(p.numel() for p in m.parameters()) / 1e6, 1), "segundos": round(time.time() - t0, 1)}
    (RES / f"meta-{alias}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(meta)


if __name__ == "__main__":
    main(sys.argv[1])
