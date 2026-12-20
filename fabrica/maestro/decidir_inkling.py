"""D15 · Inkling-2-Mini sin ajuste, en modo decisión, vía llama-server local (pre-registro D15 en protocolo/registro.md).

Mismo prompt y mismas opciones que MedGemma (se importan de linea_base_medgemma.py, mismo sha256) y la misma lectura que
decidir_qwen4.py: log-p sumada de cada opción más la comilla de cierre tras '{"urgencia": "', softmax entre opciones; la
especialidad con la urgencia más probable como prefijo; token a token con n_probs 200 (fuera del top-200, cota superior).

Formato de Inkling (verificado con sus tokens especiales): la plantilla termina en el turno del usuario y el modelo escribe
  <|message_model|><|content_thinking|>razonamiento<|end_message|><|message_model|><|content_text|>respuesta<|end_message|>
- modo «sin»: se salta el razonamiento y se lee tras <|message_model|><|content_text|> (como D14 con Qwen4);
- con esfuerzo (none, low, medium, high, xhigh o un número 0–0,99, que la plantilla pone como mensaje de sistema): el modelo
  razona con el muestreo que recomienda el GGUF hasta su <|end_message|>, con semilla fija por caso y un tope de tokens
  (si llega al tope se corta y se marca), y se lee la respuesta después de ese razonamiento.
Textos ya ocultos; servidor en 127.0.0.1, nada sale del equipo.

  llama-server -m Inkling-2-Mini-UD-Q4_K_XL.gguf --port 8091 -ngl 99 -c 40960 -np 4 --no-mmproj
  python -I fabrica/maestro/decidir_inkling.py <entrada.jsonl> <salida.jsonl> <sin|esfuerzo> [tope] [n]
"""
import hashlib
import importlib.util
import json
import math
import sys
import threading
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

_spec = importlib.util.spec_from_file_location("lb", Path(__file__).with_name("linea_base_medgemma.py"))
lb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(lb)
PROMPT, URGENCIAS, ESPECIALIDADES = lb.PROMPT, lb.URGENCIAS, lb.ESPECIALIDADES
MODELO = "unsloth/Inkling-2-Mini-GGUF · UD-Q4_K_XL · llama.cpp"
SERVIDOR = "http://127.0.0.1:8091"
K = 200
MUESTREO = {"temperature": 1.0, "top_k": 0, "top_p": 1.0, "min_p": 0.0}  # general.sampling.* del GGUF
SEMILLA = 20261501
PARALELO = 4
MODELO_TURNO, PENSAR, TEXTO, FIN = "<|message_model|>", "<|content_thinking|>", "<|content_text|>", "<|end_message|>"
ID_FIN = 200010


def post(ruta, cuerpo):
    r = urllib.request.Request(SERVIDOR + ruta, data=json.dumps(cuerpo).encode(), headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=600))


def tokens(texto):
    return post("/tokenize", {"content": texto, "add_special": False, "parse_special": True})["tokens"]


def main(entrada: str, salida: str, modo: str, tope: int = 4096, n: int | None = None) -> None:
    filas = [json.loads(l) for l in Path(entrada).read_text(encoding="utf-8").splitlines() if l.strip()][:n]
    pistas = {"llamadas": 0, "fuera_top": 0, "tokens_forzados": 0, "tokens_razonamiento": 0, "cortados": 0}
    candado = threading.Lock()
    esfuerzo = None if modo == "sin" else (float(modo) if modo.replace(".", "", 1).isdigit() else modo)

    def sumar(k, v=1):
        with candado:
            pistas[k] += v

    def puntuar(prefijo, opciones):
        ids_p, memo, lps = tokens(prefijo), {}, []

        def logp(ctx, t):
            if ctx not in memo:
                c = post("/completion", {"prompt": list(ctx), "n_predict": 1, "n_probs": K, "temperature": 0,
                                         "post_sampling_probs": False, "cache_prompt": True})
                sumar("llamadas")
                memo[ctx] = {x["id"]: x["logprob"] for x in c["completion_probabilities"][0]["top_logprobs"]}
            sumar("tokens_forzados")
            if t in memo[ctx]:
                return memo[ctx][t]
            sumar("fuera_top")
            return min(memo[ctx].values())

        for o in opciones:
            completo = tokens(prefijo + o + '"')
            ids_o = completo[len(ids_p):] if completo[:len(ids_p)] == ids_p else tokens(o + '"')
            lps.append(sum(logp(tuple(ids_p + ids_o[:j]), t) for j, t in enumerate(ids_o)))
        m = max(lps)
        ex = [math.exp(x - m) for x in lps]
        return {o: round(v / sum(ex), 5) for o, v in zip(opciones, ex)}

    def caso(i, f):
        t0 = time.time()
        m = [{"role": "user", "content": PROMPT + f["texto"]}]
        kw = {} if esfuerzo is None else {"reasoning_effort": esfuerzo}
        base = post("/apply-template", {"messages": m, "chat_template_kwargs": kw})["prompt"]
        assert base.endswith(FIN), base[-40:]
        r = {"derivacion_id": f["derivacion_id"]}
        if esfuerzo is None:
            pre = base + MODELO_TURNO + TEXTO
        else:
            abre = base + MODELO_TURNO + PENSAR
            g = post("/completion", {"prompt": tokens(abre), "n_predict": tope, "seed": SEMILLA + i, "cache_prompt": True,
                                     "return_tokens": True, **MUESTREO})
            ids = g["tokens"]
            cortado = ID_FIN not in ids
            ids_r = ids[:ids.index(ID_FIN)] if not cortado else ids
            razon = post("/detokenize", {"tokens": ids_r})["content"]
            sumar("tokens_razonamiento", len(ids_r)); sumar("cortados", int(cortado))
            pre = abre + razon + FIN + MODELO_TURNO + TEXTO
            r.update({"tokens_razonamiento": len(ids_r), "cortado": cortado, "razonamiento": razon})
        pu = puntuar(pre + '{"urgencia": "', URGENCIAS)
        u_max = max(pu, key=pu.get)
        pe = puntuar(pre + '{"urgencia": "' + u_max + '", "especialidad": "', ESPECIALIDADES)
        return {**r, "p_urgencia": pu, "p_especialidad": pe, "segundos": round(time.time() - t0, 1)}

    t0, out = time.time(), [None] * len(filas)
    with ThreadPoolExecutor(PARALELO) as ex:
        futuros = {ex.submit(caso, i, f): i for i, f in enumerate(filas)}
        for hechos, fu in enumerate(futuros, 1):
            out[futuros[fu]] = fu.result()
            if hechos % 20 == 0:
                print(f"{hechos}/{len(filas)} · {time.time() - t0:.0f} s · {pistas}", flush=True)
    Path(salida).write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in out) + "\n", encoding="utf-8")
    meta = {"modelo": MODELO, "esfuerzo": modo, "tope": tope, "muestreo": MUESTREO, "semilla": SEMILLA,
            "paralelo": PARALELO, "prompt_sha256": hashlib.sha256(PROMPT.encode()).hexdigest(), "n": len(out),
            "segundos": round(time.time() - t0, 1), "segundos_por_caso": round((time.time() - t0) / max(1, len(out)), 2),
            "n_probs": K, **pistas}
    Path(salida).with_suffix(".meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(meta)


if __name__ == "__main__":
    a = sys.argv
    main(a[1], a[2], a[3], int(a[4]) if len(a) > 4 else 4096, int(a[5]) if len(a) > 5 else None)
