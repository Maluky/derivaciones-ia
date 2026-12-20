"""MedGemma 2 E4B sin ajuste, solo modo decisión (D12: etiquetas del maestro para el estudiante).

Mismo prompt que la línea base (se importa de linea_base_medgemma.py, mismo sha256) y copia literal de su lectura en
modo decisión: p de cada urgencia y, con la urgencia más probable como prefijo, p de cada especialidad. Sin generación.
Lee textos ya ocultos ({"derivacion_id", "texto"}), nunca los originales.

  ~/.unsloth/studio/unsloth_studio/Scripts/python.exe -I fabrica/maestro/decidir_medgemma.py <entrada.jsonl> <salida.jsonl>
"""
import hashlib
import importlib.util
import json
import sys
import time
from pathlib import Path

_spec = importlib.util.spec_from_file_location("lb", Path(__file__).with_name("linea_base_medgemma.py"))
lb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(lb)
PROMPT, URGENCIAS, ESPECIALIDADES, MODELO = lb.PROMPT, lb.URGENCIAS, lb.ESPECIALIDADES, lb.MODELO


def main(entrada: str, salida: str) -> None:
    import torch
    from unsloth import FastModel
    model, proc = FastModel.from_pretrained(MODELO, max_seq_length=2048, load_in_4bit=False, full_finetuning=False)
    FastModel.for_inference(model)
    tok = getattr(proc, "tokenizer", proc)
    filas = [json.loads(l) for l in Path(entrada).read_text(encoding="utf-8").splitlines() if l.strip()]

    def plantilla(texto):
        m = [{"role": "user", "content": [{"type": "text", "text": PROMPT + texto}]}]
        return proc.apply_chat_template(m, tokenize=False, add_generation_prompt=True)

    @torch.no_grad()
    def puntuar(prefijo, opciones):  # copia literal de linea_base_medgemma.py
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

    t0, out = time.time(), []
    for i, f in enumerate(filas):
        base = plantilla(f["texto"])
        pu = puntuar(base + '{"urgencia": "', URGENCIAS)
        u_max = max(pu, key=pu.get)
        pe = puntuar(base + '{"urgencia": "' + u_max + '", "especialidad": "', ESPECIALIDADES)
        out.append({"derivacion_id": f["derivacion_id"], "p_urgencia": pu, "p_especialidad": pe})
        if (i + 1) % 200 == 0:
            print(f"{i + 1}/{len(filas)} · {time.time() - t0:.0f} s", flush=True)
            Path(salida).write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in out) + "\n", encoding="utf-8")
    Path(salida).write_text("\n".join(json.dumps(r, ensure_ascii=False) for r in out) + "\n", encoding="utf-8")
    meta = {"modelo": MODELO, "prompt_sha256": hashlib.sha256(PROMPT.encode()).hexdigest(), "n": len(out),
            "segundos": round(time.time() - t0, 1)}
    Path(salida).with_suffix(".meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(meta)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
