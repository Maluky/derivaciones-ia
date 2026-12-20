"""F4 · Maestro LoRA SFT sobre MedGemma 2 E4B, por los 5 pliegues de protocolo/particiones.json (pre-registro D7).

Entrena solo con el gold ya oculto; nunca con las copias ni con los sets de comportamiento. Mismo prompt que la línea
base (se importa de linea_base_medgemma.py, mismo sha256); la pérdida va solo sobre la respuesta
{"urgencia": …, "especialidad": …}. Lee en modo decisión con la misma función que la línea base.

  python -I fabrica/maestro/lora_pliegues.py --semilla 1 --pliegues 0      (un pliegue por proceso)
  python -I fabrica/maestro/lora_pliegues.py --semilla 1 --pliegues "" --final

Escribe resultados/f4/oof-s<semilla>-p<pliegue>.jsonl (fuera de pliegue y dentro del entrenamiento, para la brecha),
resultados/f4/final-s<semilla>-<conjunto>.jsonl y resultados/f4/meta-s<semilla>.json. Los adaptadores no se guardan.
"""
import argparse
import csv
import gc
import hashlib
import importlib.util
import json
import time
from pathlib import Path

_spec = importlib.util.spec_from_file_location("lb", Path(__file__).with_name("linea_base_medgemma.py"))
lb = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(lb)
PROMPT, URGENCIAS, ESPECIALIDADES, MODELO = lb.PROMPT, lb.URGENCIAS, lb.ESPECIALIDADES, lb.MODELO

OUT = Path("resultados/f4")
CONJUNTOS = {"120": "resultados/medgemma/entrada-oculta.jsonl", "v1": "resultados/medgemma/comportamiento-oculto.jsonl",
             "v2": "resultados/medgemma/v2-oculto.jsonl"}
HP = {"r": 16, "lora_alpha": 16, "lora_dropout": 0, "lr": 1e-4, "lote": 4, "optim": "adamw_8bit", "max_length": 2048}


def leer_jsonl(p):
    return [json.loads(l) for l in Path(p).read_text(encoding="utf-8").splitlines() if l.strip()]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--semilla", type=int, required=True)
    ap.add_argument("--pliegues", default="0,1,2,3,4")
    ap.add_argument("--final", action="store_true")
    ap.add_argument("--epocas", type=float, default=3)
    a = ap.parse_args()

    import torch
    from unsloth import FastModel
    from datasets import Dataset
    from trl import SFTConfig, SFTTrainer

    OUT.mkdir(parents=True, exist_ok=True)
    textos = {f["derivacion_id"]: f["texto"] for f in leer_jsonl(CONJUNTOS["120"])}
    with open("datos/etiquetas.csv", encoding="utf-8") as fh:
        gold = {r["derivacion_id"]: r for r in csv.DictReader(fh)}
    pliegues = json.loads(Path("protocolo/particiones.json").read_text(encoding="utf-8"))["pliegues"]
    meta = {"modelo": MODELO, "prompt_sha256": hashlib.sha256(PROMPT.encode()).hexdigest(), "semilla": a.semilla,
            "epocas": a.epocas, **HP, "gpu": torch.cuda.get_device_name(0), "corridas": []}

    def entrenar_y_leer(ids_entreno, lecturas):
        """Carga el modelo base, entrena un LoRA con ids_entreno y lee en modo decisión cada (clave, filas)."""
        t0 = time.time()
        model, proc = FastModel.from_pretrained(MODELO, max_seq_length=HP["max_length"], load_in_4bit=False,
                                                full_finetuning=False)
        tok = getattr(proc, "tokenizer", proc)

        def plantilla(texto):
            m = [{"role": "user", "content": [{"type": "text", "text": PROMPT + texto}]}]
            return proc.apply_chat_template(m, tokenize=False, add_generation_prompt=True)

        # El tokenizador agrega <bos> solo: se quita del texto de la plantilla para no duplicarlo.
        def sin_bos(s):
            return s[len(tok.bos_token):] if tok.bos_token and s.startswith(tok.bos_token) else s

        model = FastModel.get_peft_model(
            model, finetune_vision_layers=False, finetune_language_layers=True, finetune_attention_modules=True,
            finetune_mlp_modules=True, r=HP["r"], lora_alpha=HP["lora_alpha"], lora_dropout=HP["lora_dropout"],
            bias="none", random_state=a.semilla)
        filas = [{"prompt": sin_bos(plantilla(textos[i])),
                  "completion": json.dumps({"urgencia": gold[i]["urgencia"], "especialidad": gold[i]["especialidad"]},
                                           ensure_ascii=False) + tok.eos_token} for i in ids_entreno]
        trainer = SFTTrainer(
            model=model, processing_class=tok, train_dataset=Dataset.from_list(filas),
            args=SFTConfig(output_dir=str(Path("modelos/pesados/f4-tmp")), num_train_epochs=a.epocas,
                           per_device_train_batch_size=HP["lote"], gradient_accumulation_steps=1,
                           learning_rate=HP["lr"], logging_steps=1, optim=HP["optim"], seed=a.semilla,
                           report_to="none", save_strategy="no", max_length=HP["max_length"],
                           completion_only_loss=True))
        t1 = time.time()
        trainer.train()
        corrida = {"n_entreno": len(ids_entreno), "carga_s": round(t1 - t0, 1), "entreno_s": round(time.time() - t1, 1),
                   "perdida": [round(x["loss"], 4) for x in trainer.state.log_history if "loss" in x],
                   "vram_pico_gb": round(torch.cuda.max_memory_allocated() / 1e9, 2)}
        FastModel.for_inference(model)
        model.eval()

        @torch.no_grad()
        def puntuar(prefijo, opciones):  # copia literal de linea_base_medgemma.py
            ids_p = tok(prefijo, add_special_tokens=False)["input_ids"]
            lps = []
            for o in opciones:
                completo = tok(prefijo + o + '"', add_special_tokens=False)["input_ids"]
                ids_o = (completo[len(ids_p):] if completo[:len(ids_p)] == ids_p
                         else tok(o + '"', add_special_tokens=False)["input_ids"])
                x = torch.tensor([ids_p + ids_o], device=model.device)
                logp = torch.log_softmax(model(input_ids=x).logits[0].float(), dim=-1)
                n = len(ids_p)
                lps.append(sum(logp[n - 1 + j, t].item() for j, t in enumerate(ids_o)))
            p = torch.softmax(torch.tensor(lps), dim=0).tolist()
            return {o: round(v, 5) for o, v in zip(opciones, p)}

        salidas = {}
        t2 = time.time()
        for clave, filas_l in lecturas:
            res = []
            for f in filas_l:
                base = plantilla(f["texto"])
                pu = puntuar(base + '{"urgencia": "', URGENCIAS)
                u_max = max(pu, key=pu.get)
                pe = puntuar(base + '{"urgencia": "' + u_max + '", "especialidad": "', ESPECIALIDADES)
                res.append({"derivacion_id": f["derivacion_id"], "p_urgencia": pu, "p_especialidad": pe})
            salidas[clave] = res
            print(f"  leído {clave}: {len(res)}", flush=True)
        corrida["lectura_s"] = round(time.time() - t2, 1)
        del trainer, model, proc
        gc.collect()
        torch.cuda.empty_cache()
        torch.cuda.reset_peak_memory_stats()
        return salidas, corrida

    oof = []
    for k in [int(x) for x in a.pliegues.split(",") if x != ""]:
        fuera = pliegues[k]
        dentro = [i for j, p in enumerate(pliegues) if j != k for i in p]
        print(f"semilla {a.semilla} · pliegue {k}: entrena {len(dentro)}, deja afuera {len(fuera)}", flush=True)
        s, corrida = entrenar_y_leer(dentro, [("fuera", [{"derivacion_id": i, "texto": textos[i]} for i in fuera]),
                                              ("dentro", [{"derivacion_id": i, "texto": textos[i]} for i in dentro])])
        oof += [{**r, "pliegue": k, "fuera_de_pliegue": True} for r in s["fuera"]]
        oof += [{**r, "pliegue": k, "fuera_de_pliegue": False} for r in s["dentro"]]
        meta["corridas"].append({"pliegue": k, **corrida})
        print(f"  {corrida}", flush=True)
    # Un archivo por pliegue: cada pliegue corre en su propio proceso (Unsloth no tolera recargar el modelo
    # más de dos veces en el mismo proceso: la recompilación falla con gradientes en el dispositivo «meta»).
    for k in sorted({r["pliegue"] for r in oof}):
        (OUT / f"oof-s{a.semilla}-p{k}.jsonl").write_text(
            "\n".join(json.dumps(r, ensure_ascii=False) for r in oof if r["pliegue"] == k) + "\n", encoding="utf-8")

    if a.final:
        print(f"semilla {a.semilla} · final con las 40", flush=True)
        s, corrida = entrenar_y_leer(sorted(gold), [(c, leer_jsonl(p)) for c, p in CONJUNTOS.items()])
        for c, res in s.items():
            (OUT / f"final-s{a.semilla}-{c}.jsonl").write_text(
                "\n".join(json.dumps(r, ensure_ascii=False) for r in res) + "\n", encoding="utf-8")
        meta["corridas"].append({"pliegue": "final", **corrida})

    p_meta = OUT / f"meta-s{a.semilla}.json"
    previo = json.loads(p_meta.read_text(encoding="utf-8")) if p_meta.exists() else {"corridas": []}
    meta["corridas"] = previo["corridas"] + meta["corridas"]
    p_meta.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
