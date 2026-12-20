"""V1 y V4 de fabrica.md §0: ¿Unsloth entrena un LoRA sobre MedGemma 2 E4B en esta GPU? ¿Fusionarlo conserva lo aprendido?

Es una prueba de humo, no un entrenamiento: 10 pasos sobre frases armadas SOLO con los criterios literales de la guía
(nunca el gold ni el set de comportamiento). Mide: carga, VRAM, pérdida por paso y las probabilidades del modo
decisión (log-probabilidades de cada opción) antes, con el adaptador y con el adaptador fusionado.

Correr con el Python de Unsloth Studio, desde solucion/:
  ~/.unsloth/studio/unsloth_studio/Scripts/python.exe -I fabrica/maestro/verificar_lora.py
"""
import json
import re
import time
from pathlib import Path

MODELO = "google/medgemma-2-E4B-it"
SALIDA = Path("resultados/verificacion-v1-v4.json")
ADAPTADOR = Path("modelos/pesados/v1-adaptador")
OPCIONES = ["Urgente", "Preferente", "Regular"]
INSTRUCCION = ("Clasifica la urgencia de esta derivación según la guía de urgencia. "
               'Responde solo con JSON: {"urgencia": "Urgente" | "Preferente" | "Regular"}.\nDerivación: ')

# Sondas nuevas, escritas para esta prueba (no están en el set de comportamiento ni en el gold).
SONDAS = [
    ("Dolor de pecho opresivo con sudoración desde hace media hora.", "Urgente"),
    ("Lunar en la espalda que cambió de color este año.", "Preferente"),
    ("Control anual de asma estable, sin síntomas.", "Regular"),
]


def frases_de_la_guia():
    guia = json.loads(Path("especificacion/guia.json").read_text(encoding="utf-8"))
    out = []
    for c in guia["criterios"]:
        out.append((f"Derivación desde atención primaria. {c['literal'][0].upper()}{c['literal'][1:]}.", c["nivel"]))
    return out


def mensaje(texto):
    return [{"role": "user", "content": [{"type": "text", "text": INSTRUCCION + texto}]}]


def main():
    import torch
    from unsloth import FastModel
    from datasets import Dataset
    from trl import SFTConfig, SFTTrainer

    r = {"modelo": MODELO, "gpu": torch.cuda.get_device_name(0)}
    t0 = time.time()
    model, proc = FastModel.from_pretrained(MODELO, max_seq_length=512, load_in_4bit=False, full_finetuning=False)
    tok = getattr(proc, "tokenizer", proc)
    r["carga_s"] = round(time.time() - t0, 1)
    r["vram_tras_carga_gb"] = round(torch.cuda.memory_allocated() / 1e9, 2)

    def plantilla(texto, respuesta=None):
        p = proc.apply_chat_template(mensaje(texto), tokenize=False, add_generation_prompt=True)
        return p + (respuesta if respuesta is not None else "")

    # Modo decisión: probabilidad de cada opción en el primer token después de '{"urgencia": "'.
    ids_op = [tok.encode(o, add_special_tokens=False)[0] for o in OPCIONES]
    r["primer_token_por_opcion"] = {o: tok.decode([i]) for o, i in zip(OPCIONES, ids_op)}
    assert len(set(ids_op)) == 3, "las opciones comparten primer token: el modo decisión necesita otra codificación"

    @torch.no_grad()
    def probs(m):
        out = {}
        for texto, esperado in SONDAS:
            enc = tok(plantilla(texto, '{"urgencia": "'), return_tensors="pt", add_special_tokens=False).to(m.device)
            logits = m(**enc).logits[0, -1].float()
            p = torch.softmax(logits[ids_op], dim=0).tolist()
            out[texto] = {"esperado": esperado, **{o: round(x, 4) for o, x in zip(OPCIONES, p)}}
        return out

    model.eval()
    r["antes"] = probs(model)

    model = FastModel.get_peft_model(
        model, finetune_vision_layers=False, finetune_language_layers=True,
        finetune_attention_modules=True, finetune_mlp_modules=True,
        r=16, lora_alpha=16, lora_dropout=0, bias="none", random_state=3407)
    entrenables = sum(p.numel() for p in model.parameters() if p.requires_grad)
    r["parametros_entrenables_m"] = round(entrenables / 1e6, 2)

    filas = [{"text": plantilla(t, json.dumps({"urgencia": n}, ensure_ascii=False)) + tok.eos_token}
             for t, n in frases_de_la_guia()]
    torch.cuda.reset_peak_memory_stats()
    trainer = SFTTrainer(
        model=model, processing_class=tok, train_dataset=Dataset.from_list(filas),
        args=SFTConfig(output_dir="modelos/pesados/v1-tmp", dataset_text_field="text", max_steps=10,
                       per_device_train_batch_size=2, gradient_accumulation_steps=1, learning_rate=2e-4,
                       logging_steps=1, optim="adamw_8bit", seed=3407, report_to="none", save_strategy="no"))
    t1 = time.time()
    hist = trainer.train()
    r["entrenamiento_s"] = round(time.time() - t1, 1)
    r["vram_pico_entrenamiento_gb"] = round(torch.cuda.max_memory_allocated() / 1e9, 2)
    r["perdida_por_paso"] = [round(x["loss"], 4) for x in trainer.state.log_history if "loss" in x]
    r["perdida_final"] = round(hist.training_loss, 4)

    model.eval()
    r["con_adaptador"] = probs(model)
    model.save_pretrained(str(ADAPTADOR))
    r["adaptador_mb"] = round(sum(f.stat().st_size for f in ADAPTADOR.glob("*")) / 1e6, 1)

    # V4: fusionar en memoria (bf16) y comparar las probabilidades del modo decisión.
    fusionado = model.merge_and_unload()
    fusionado.eval()
    r["fusionado"] = probs(fusionado)
    r["max_dif_adaptador_vs_fusionado"] = round(max(
        abs(r["con_adaptador"][t][o] - r["fusionado"][t][o]) for t in r["fusionado"] for o in OPCIONES), 4)

    # Una generación libre con el fusionado, para ver el formato.
    enc = tok(plantilla(SONDAS[0][0]), return_tensors="pt", add_special_tokens=False).to(fusionado.device)
    gen = fusionado.generate(**enc, max_new_tokens=24, do_sample=False)
    r["generacion_ejemplo"] = tok.decode(gen[0, enc["input_ids"].shape[1]:], skip_special_tokens=True)

    SALIDA.write_text(json.dumps(r, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(r, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
