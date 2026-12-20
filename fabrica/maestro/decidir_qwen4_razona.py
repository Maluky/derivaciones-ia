"""D14b · Qwen4-35B-A3B sin ajuste, con razonamiento, y lectura en modo decisión después de razonar (pre-registro D14b).

1. Razonar: la plantilla del propio Qwen4 con el esfuerzo pedido abre <think>; el modelo genera hasta </think> con el
   muestreo que recomienda el GGUF (temperatura 1,0, top-k 20, top-p 0,95, min-p 0,05) y semilla fija por caso, con un
   tope de tokens; si llega al tope, el razonamiento se corta ahí y se marca.
2. Decidir: tras '<think>' + razonamiento + '</think>' (el formato de la plantilla) va el mismo prefijo de siempre y se
   leen las opciones igual que en decidir_qwen4.py (log-p sumada de la opción más la comilla, softmax; especialidad con la
   urgencia más probable como prefijo).
Mismo prompt que MedGemma (sha256 7b7e495b…). Textos ya ocultos; servidor en 127.0.0.1, nada sale del equipo.

  llama-server ... -np 4 -c 40960   (4 casos en paralelo)
  python -I fabrica/maestro/decidir_qwen4_razona.py <entrada.jsonl> <salida.jsonl> <esfuerzo: low|high|xhigh> [tope] [n]
"""
import hashlib
import importlib.util
import json
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

_spec = importlib.util.spec_from_file_location("dq", Path(__file__).with_name("decidir_qwen4.py"))
dq = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(dq)
PROMPT, URGENCIAS, ESPECIALIDADES, post, tokens, K = dq.PROMPT, dq.URGENCIAS, dq.ESPECIALIDADES, dq.post, dq.tokens, dq.K
MUESTREO = {"temperature": 1.0, "top_k": 20, "top_p": 0.95, "min_p": 0.05}
SEMILLA = 20261401
PARALELO = 4


def main(entrada: str, salida: str, esfuerzo: str, tope: int = 4096, n: int | None = None) -> None:
    filas = [json.loads(l) for l in Path(entrada).read_text(encoding="utf-8").splitlines() if l.strip()][:n]
    pistas = {"llamadas": 0, "fuera_top": 0, "tokens_forzados": 0, "tokens_razonamiento": 0, "cortados": 0}
    candado = threading.Lock()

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
        import math
        m = max(lps)
        ex = [math.exp(x - m) for x in lps]
        return {o: round(v / sum(ex), 5) for o, v in zip(opciones, ex)}

    def caso(i, f):
        t0 = time.time()
        m = [{"role": "user", "content": PROMPT + f["texto"]}]
        base = post("/apply-template", {"messages": m, "chat_template_kwargs": {"reasoning_effort": esfuerzo}})["prompt"]
        assert base.endswith("<think>"), base[-40:]
        g = post("/completion", {"prompt": base, "n_predict": tope, "stop": ["</think>"], "seed": SEMILLA + i,
                                 "cache_prompt": True, **MUESTREO})
        razon = g["content"].split("</think>")[0]
        cortado = g.get("stop_type") == "limit"
        sumar("tokens_razonamiento", g.get("tokens_predicted", 0)); sumar("cortados", int(cortado))
        pre = base + razon + "</think>"
        pu = puntuar(pre + '{"urgencia": "', URGENCIAS)
        u_max = max(pu, key=pu.get)
        pe = puntuar(pre + '{"urgencia": "' + u_max + '", "especialidad": "', ESPECIALIDADES)
        return {"derivacion_id": f["derivacion_id"], "p_urgencia": pu, "p_especialidad": pe,
                "tokens_razonamiento": g.get("tokens_predicted", 0), "cortado": cortado, "segundos": round(time.time() - t0, 1),
                "razonamiento": razon}

    t0, out = time.time(), [None] * len(filas)
    with ThreadPoolExecutor(PARALELO) as ex:
        futuros = {ex.submit(caso, i, f): i for i, f in enumerate(filas)}
        hechos = 0
        for fu in futuros:
            out[futuros[fu]] = fu.result()
            hechos += 1
            if hechos % 20 == 0:
                print(f"{hechos}/{len(filas)} · {time.time() - t0:.0f} s · {pistas}", flush=True)
    Path(salida).write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in out) + "\n", encoding="utf-8")
    meta = {"modelo": dq.MODELO, "esfuerzo": esfuerzo, "tope": tope, "muestreo": MUESTREO, "semilla": SEMILLA,
            "paralelo": PARALELO, "prompt_sha256": hashlib.sha256(PROMPT.encode()).hexdigest(), "n": len(out),
            "segundos": round(time.time() - t0, 1), "segundos_por_caso": round((time.time() - t0) / max(1, len(out)), 2),
            "n_probs": K, **pistas}
    Path(salida).with_suffix(".meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(meta)


if __name__ == "__main__":
    a = sys.argv
    main(a[1], a[2], a[3], int(a[4]) if len(a) > 4 else 4096, int(a[5]) if len(a) > 5 else None)
