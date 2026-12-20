"""Línea base: MedGemma 2 E4B sin ajuste (cero ejemplos), solo con la guía literal en el prompt.

El prompt se escribió una vez, antes de correr, sin mirar las etiquetas, y no se ajusta después: el resultado
sobre las 40 es fuera de muestra. Lee los textos ya ocultos (evaluacion/exportar_ocultos.ts), nunca los originales.

Dos lecturas del mismo modelo:
  1. generación: lo que el modelo escribe (JSON con urgencia, especialidad, explicación y cita), sin muestreo;
  2. modo decisión: probabilidad de cada opción, sumando las log-probabilidades de la secuencia completa
     de la opción más la comilla de cierre (no la confianza que declara el modelo).

  ~/.unsloth/studio/unsloth_studio/Scripts/python.exe -I fabrica/maestro/linea_base_medgemma.py
"""
import hashlib
import json
import sys
import time
from pathlib import Path

MODELO = "google/medgemma-2-E4B-it"
# Argumentos opcionales: entrada (textos ocultos) y salida. Por defecto, las 120 del desafío.
ENTRADA = Path(sys.argv[1] if len(sys.argv) > 1 else "resultados/medgemma/entrada-oculta.jsonl")
SALIDA = Path(sys.argv[2] if len(sys.argv) > 2 else "resultados/medgemma/linea-base.jsonl")
URGENCIAS = ["Urgente", "Preferente", "Regular", "Revisión humana"]
ESPECIALIDADES = ["Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental", "Otra"]

GUIA = Path("datos/guia_urgencia.md").read_text(encoding="utf-8").strip()
PROMPT = f"""Eres un asistente que propone especialidad y urgencia para derivaciones desde atención primaria a especialista. Una persona revisa siempre tu propuesta.

Aplica esta guía:
{GUIA}

Los datos personales del texto ya vienen reemplazados por marcas como [TELEFONO_1]; ignóralas.

Responde solo con un JSON en una línea, con estas claves en este orden:
- "urgencia": una de "Urgente", "Preferente", "Regular" o "Revisión humana".
- "especialidad": una de "Cardiología", "Traumatología", "Dermatología", "Gastroenterología", "Salud mental" u "Otra".
- "explicacion": máximo 30 palabras.
- "cita": un fragmento copiado literalmente del texto que justifica la urgencia.

Derivación:
"""


def main():
    import torch
    from unsloth import FastModel

    model, proc = FastModel.from_pretrained(MODELO, max_seq_length=2048, load_in_4bit=False, full_finetuning=False)
    FastModel.for_inference(model)
    tok = getattr(proc, "tokenizer", proc)
    filas = [json.loads(l) for l in ENTRADA.read_text(encoding="utf-8").splitlines() if l.strip()]

    def plantilla(texto):
        m = [{"role": "user", "content": [{"type": "text", "text": PROMPT + texto}]}]
        return proc.apply_chat_template(m, tokenize=False, add_generation_prompt=True)

    @torch.no_grad()
    def puntuar(prefijo, opciones):
        """Probabilidad de cada opción como continuación de prefijo (secuencia completa + comilla de cierre)."""
        ids_p = tok(prefijo, add_special_tokens=False)["input_ids"]
        lps = []
        for o in opciones:
            completo = tok(prefijo + o + '"', add_special_tokens=False)["input_ids"]
            # Si el tokenizador fusiona el borde prefijo/opción, se tokeniza la opción por separado.
            ids_o = (completo[len(ids_p):] if completo[:len(ids_p)] == ids_p
                     else tok(o + '"', add_special_tokens=False)["input_ids"])
            x = torch.tensor([ids_p + ids_o], device=model.device)
            logp = torch.log_softmax(model(input_ids=x).logits[0].float(), dim=-1)
            n = len(ids_p)
            lps.append(sum(logp[n - 1 + j, t].item() for j, t in enumerate(ids_o)))
        p = torch.softmax(torch.tensor(lps), dim=0).tolist()
        return {o: round(v, 5) for o, v in zip(opciones, p)}

    salida = []
    t_total = time.time()
    for i, f in enumerate(filas):
        t = time.time()
        base = plantilla(f["texto"])
        enc = tok(base, return_tensors="pt", add_special_tokens=False).to(model.device)
        gen = model.generate(**enc, max_new_tokens=200, do_sample=False)
        cruda = tok.decode(gen[0, enc["input_ids"].shape[1]:], skip_special_tokens=True).strip()
        t_gen = time.time() - t
        pu = puntuar(base + '{"urgencia": "', URGENCIAS)
        u_max = max(pu, key=pu.get)
        pe = puntuar(base + '{"urgencia": "' + u_max + '", "especialidad": "', ESPECIALIDADES)
        salida.append({"derivacion_id": f["derivacion_id"], "generacion": cruda, "p_urgencia": pu, "p_especialidad": pe,
                       "seg_generacion": round(t_gen, 2), "seg_total": round(time.time() - t, 2)})
        print(f"{i + 1:3d}/{len(filas)} {f['derivacion_id']} {u_max:16s} {cruda[:90]}", flush=True)

    SALIDA.write_text("\n".join(json.dumps(s, ensure_ascii=False) for s in salida) + "\n", encoding="utf-8")
    meta = {"modelo": MODELO, "prompt_sha256": hashlib.sha256(PROMPT.encode()).hexdigest(), "prompt": PROMPT,
            "generacion": {"do_sample": False, "max_new_tokens": 200}, "razonamiento": "apagado (por defecto)",
            "gpu": torch.cuda.get_device_name(0), "segundos_total": round(time.time() - t_total, 1), "n": len(salida)}
    SALIDA.with_name(SALIDA.stem + "-meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in meta.items() if k != "prompt"}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
