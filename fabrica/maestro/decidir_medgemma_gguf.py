"""D17 · MedGemma 2 (E4B o 26B-A4B) sin ajuste, en modo decisión vía llama-server local, sin razonar o razonando
(pre-registro D17 y desviación D17a en protocolo/registro.md).

Mismo prompt y mismas opciones que la línea base (se importan de linea_base_medgemma.py, mismo sha256) y la misma lectura
que decidir_inkling.py: log-p sumada de cada opción más la comilla de cierre tras '{"urgencia": "', softmax entre opciones;
la especialidad con la urgencia más probable como prefijo; token a token con n_probs 200 (fuera del top-200, cota superior).

Formato de Gemma 4 (plantilla del propio GGUF): termina en '<|turn>model\\n'. Con enable_thinking la plantilla pone <|think|>
en el turno de sistema y el modelo escribe <|channel>thought\\n…<channel|> antes de responder.
- «sin»: se lee directo tras '<|turn>model\\n' (como el vigente);
- «razona»: se genera el bloque con el muestreo de la ficha (temperatura 1,0, top-k 64, top-p 0,95), semilla fija por caso,
  hasta <channel|> o un tope de tokens (si se alcanza, se cierra el bloque y se marca); si el modelo responde sin abrir el
  bloque, se lee como «sin» y se marca. La respuesta se lee después del bloque.
Textos ya ocultos; servidor en 127.0.0.1, nada sale del equipo.

  llama-server -m <gguf> --port 8092 -ngl 99 -c 40960 -np 4 --no-mmproj
  python -I fabrica/maestro/decidir_medgemma_gguf.py <entrada.jsonl> <salida.jsonl> <e4b|26b> <sin|razona> [tope] [n]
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
MODELOS = {"e4b": "google/medgemma-2-E4B-it · GGUF BF16 convertido en el equipo (convert_hf_to_gguf.py b13171) · llama.cpp",
           "26b": "unsloth/medgemma-2-26B-A4B-it-GGUF · UD-Q6_K_XL · llama.cpp"}
SERVIDOR = "http://127.0.0.1:8092"
K = 200
MUESTREO = {"temperature": 1.0, "top_k": 64, "top_p": 0.95, "min_p": 0.0}  # ficha de MedGemma 2 y general.sampling.* del GGUF
SEMILLA = 20261701
PARALELO = 4
TURNO, ABRE, CIERRA = "<|turn>model\n", "<|channel>", "<channel|>"


def post(ruta, cuerpo):
    r = urllib.request.Request(SERVIDOR + ruta, data=json.dumps(cuerpo).encode(), headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=900))


def tokens(texto):
    return post("/tokenize", {"content": texto, "add_special": False, "parse_special": True})["tokens"]


def main(entrada: str, salida: str, modelo: str, modo: str, tope: int = 4096, n: int | None = None) -> None:
    assert modelo in MODELOS and modo in ("sin", "razona")
    filas = [json.loads(l) for l in Path(entrada).read_text(encoding="utf-8").splitlines() if l.strip()][:n]
    pistas = {"llamadas": 0, "fuera_top": 0, "tokens_forzados": 0, "tokens_razonamiento": 0, "cortados": 0, "sin_pensar": 0}
    candado = threading.Lock()
    id_cierra = tokens(CIERRA)
    assert len(id_cierra) == 1, id_cierra
    id_cierra = id_cierra[0]

    def sumar(k, v=1):
        with candado:
            pistas[k] += v

    def puntuar(prefijo, opciones):  # igual que decidir_inkling.py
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
        base = post("/apply-template", {"messages": m, "chat_template_kwargs": {"enable_thinking": modo == "razona"}})["prompt"]
        base = base if base.startswith("<bos>") else "<bos>" + base  # llama.cpp lo quita de la plantilla; el vigente lo lleva
        # La plantilla del 26B, sin razonar, cierra el turno con un bloque vacío; se respeta la plantilla de cada modelo.
        assert base.endswith(TURNO) or (modo == "sin" and base.endswith(TURNO + ABRE + "thought\n" + CIERRA)), base[-60:]
        r = {"derivacion_id": f["derivacion_id"]}
        pre = base
        if modo == "razona":
            g = post("/completion", {"prompt": tokens(base), "n_predict": tope, "seed": SEMILLA + i, "cache_prompt": True,
                                     "return_tokens": True, **MUESTREO})
            ids = g["tokens"]
            cerrado = id_cierra in ids
            if cerrado:
                ids = ids[:ids.index(id_cierra)]
            else:  # se detuvo antes del tope (fin de turno, o <channel|> tratado como fin) o llegó al tope
                cerrado = len(ids) < tope
            razon = post("/detokenize", {"tokens": ids})["content"]
            if razon.startswith(ABRE):
                pre, cortado, sin = base + razon + CIERRA, not cerrado, False
            else:  # respondió sin abrir el bloque de pensamiento
                razon, cortado, sin = "", False, True
            n_r = len(ids) if razon else 0
            sumar("tokens_razonamiento", n_r); sumar("cortados", int(cortado)); sumar("sin_pensar", int(sin))
            r.update({"tokens_razonamiento": n_r, "cortado": cortado, "sin_pensar": sin, "razonamiento": razon})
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
    meta = {"modelo": MODELOS[modelo], "modo": modo, "tope": tope, "muestreo": MUESTREO, "semilla": SEMILLA,
            "paralelo": PARALELO, "prompt_sha256": hashlib.sha256(PROMPT.encode()).hexdigest(), "n": len(out),
            "segundos": round(time.time() - t0, 1), "segundos_por_caso": round((time.time() - t0) / max(1, len(out)), 2),
            "n_probs": K, **pistas}
    Path(salida).with_suffix(".meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(meta)


if __name__ == "__main__":
    a = sys.argv
    main(a[1], a[2], a[3], a[4], int(a[5]) if len(a) > 5 else 4096, int(a[6]) if len(a) > 6 else None)
