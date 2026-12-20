"""D14 · Qwen4-35B-A3B sin ajuste, modo decisión, vía llama-server local (pre-registro D14 en protocolo/registro.md).

Mismo prompt y mismas opciones que MedGemma (se importan de linea_base_medgemma.py, mismo sha256) y la misma definición
del modo decisión: log-probabilidad sumada de cada opción más la comilla de cierre, softmax entre opciones; la especialidad
con la urgencia más probable como prefijo. llama-server no entrega la log-p de un token dado, así que se fuerza la opción
token a token (/completion, n_predict 1, n_probs 200, probabilidades antes de muestrear). Si el token no está entre los
200 primeros se usa la log-p del puesto 200 (cota superior) y se cuenta. Lee textos ya ocultos, solo con la biblioteca
estándar; el servidor corre en 127.0.0.1 y nada sale del equipo.

  llama-server -m Qwen4-35B-A3B-UD-Q4_K_XL-00001-of-00002.gguf --port 8090 -ngl 99 --n-cpu-moe 10 -c 4096 -np 1 --no-mmproj
  python -I fabrica/maestro/decidir_qwen4.py <entrada.jsonl> <salida.jsonl>
"""
import hashlib
import importlib.util
import json
import math
import sys
import time
import urllib.request
from pathlib import Path

_spec = importlib.util.spec_from_file_location("lb", Path(__file__).with_name("linea_base_medgemma.py"))
lb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(lb)
PROMPT, URGENCIAS, ESPECIALIDADES = lb.PROMPT, lb.URGENCIAS, lb.ESPECIALIDADES
MODELO = "unsloth/Qwen4-35B-A3B-GGUF · UD-Q4_K_XL · llama.cpp"
SERVIDOR = "http://127.0.0.1:8090"
K = 200


def post(ruta, cuerpo):
    r = urllib.request.Request(SERVIDOR + ruta, data=json.dumps(cuerpo).encode(), headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=600))


def tokens(texto):
    return post("/tokenize", {"content": texto, "add_special": False, "parse_special": True})["tokens"]


def main(entrada: str, salida: str) -> None:
    filas = [json.loads(l) for l in Path(entrada).read_text(encoding="utf-8").splitlines() if l.strip()]
    pistas = {"llamadas": 0, "fuera_top": 0, "tokens_forzados": 0}

    def plantilla(texto):
        m = [{"role": "user", "content": PROMPT + texto}]
        return post("/apply-template", {"messages": m, "chat_template_kwargs": {"enable_thinking": False}})["prompt"]

    def puntuar(prefijo, opciones):
        ids_p = tokens(prefijo)
        memo = {}

        def logp(ctx, t):  # log-p del token t tras el contexto ctx (tupla de ids)
            if ctx not in memo:
                c = post("/completion", {"prompt": list(ctx), "n_predict": 1, "n_probs": K, "temperature": 0,
                                         "post_sampling_probs": False, "cache_prompt": True})
                pistas["llamadas"] += 1
                memo[ctx] = {x["id"]: x["logprob"] for x in c["completion_probabilities"][0]["top_logprobs"]}
            tabla = memo[ctx]
            pistas["tokens_forzados"] += 1
            if t in tabla:
                return tabla[t]
            pistas["fuera_top"] += 1
            return min(tabla.values())

        lps = []
        for o in opciones:
            completo = tokens(prefijo + o + '"')
            ids_o = completo[len(ids_p):] if completo[:len(ids_p)] == ids_p else tokens(o + '"')
            lps.append(sum(logp(tuple(ids_p + ids_o[:j]), t) for j, t in enumerate(ids_o)))
        m = max(lps)
        ex = [math.exp(x - m) for x in lps]
        return {o: round(v / sum(ex), 5) for o, v in zip(opciones, ex)}

    t0, out = time.time(), []
    for i, f in enumerate(filas):
        base = plantilla(f["texto"])
        pu = puntuar(base + '{"urgencia": "', URGENCIAS)
        u_max = max(pu, key=pu.get)
        pe = puntuar(base + '{"urgencia": "' + u_max + '", "especialidad": "', ESPECIALIDADES)
        out.append({"derivacion_id": f["derivacion_id"], "p_urgencia": pu, "p_especialidad": pe})
        if (i + 1) % 50 == 0:
            print(f"{i + 1}/{len(filas)} · {time.time() - t0:.0f} s · {pistas}", flush=True)
            Path(salida).write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in out) + "\n", encoding="utf-8")
    Path(salida).write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in out) + "\n", encoding="utf-8")
    meta = {"modelo": MODELO, "prompt_sha256": hashlib.sha256(PROMPT.encode()).hexdigest(), "n": len(out),
            "segundos": round(time.time() - t0, 1), "segundos_por_caso": round((time.time() - t0) / max(1, len(out)), 2),
            "n_probs": K, **pistas}
    Path(salida).with_suffix(".meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(meta)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
