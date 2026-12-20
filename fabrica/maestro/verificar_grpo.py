"""V2 de fabrica.md §0: ¿corre GRPO (TRL + Unsloth) sobre MedGemma 2 E4B en esta GPU?

Prueba de humo: 20 pasos, 4 generaciones por consigna, frases armadas SOLO con los criterios literales de la guía.
Recompensas verificables en código: formato (JSON con una opción válida) y −costo de la matriz aprobada
(la verdad es el nivel del criterio de la guía del que sale la frase, no el gold).

  ~/.unsloth/studio/unsloth_studio/Scripts/python.exe -I fabrica/maestro/verificar_grpo.py
"""
import json
import time
from pathlib import Path

MODELO = "google/medgemma-2-E4B-it"
SALIDA = Path("resultados/verificacion-v2.json")
OPCIONES = ["Urgente", "Preferente", "Regular"]
COSTO = {  # fila = verdad, columna = propuesta (fabrica.md §1); "invalido" = formato roto
    "Urgente": {"Urgente": 0, "Preferente": 20, "Regular": 100, "invalido": 100},
    "Preferente": {"Urgente": 2, "Preferente": 0, "Regular": 10, "invalido": 100},
    "Regular": {"Urgente": 3, "Preferente": 1, "Regular": 0, "invalido": 100},
}
INSTRUCCION = ("Clasifica la urgencia de esta derivación según la guía de urgencia. "
               'Responde solo con JSON: {"urgencia": "Urgente" | "Preferente" | "Regular"}.\nDerivación: ')


def leer(c):
    texto = c if isinstance(c, str) else c[0]["content"]
    try:
        u = json.loads(texto.strip().removeprefix("```json").removesuffix("```").strip())["urgencia"]
        return u if u in OPCIONES else "invalido"
    except Exception:
        return "invalido"


def r_formato(completions, **_):
    return [1.0 if leer(c) != "invalido" else 0.0 for c in completions]


def r_costo(completions, nivel, **_):
    return [-COSTO[n][leer(c)] / 100 for c, n in zip(completions, nivel)]


def main():
    import torch
    from unsloth import FastModel
    from datasets import Dataset
    from trl import GRPOConfig, GRPOTrainer

    guia = json.loads(Path("especificacion/guia.json").read_text(encoding="utf-8"))
    model, proc = FastModel.from_pretrained(MODELO, max_seq_length=512, load_in_4bit=False, full_finetuning=False)
    tok = getattr(proc, "tokenizer", proc)
    model = FastModel.get_peft_model(
        model, finetune_vision_layers=False, finetune_language_layers=True,
        finetune_attention_modules=True, finetune_mlp_modules=True,
        r=16, lora_alpha=16, lora_dropout=0, bias="none", random_state=3407)

    def consigna(texto):
        m = [{"role": "user", "content": [{"type": "text", "text": INSTRUCCION + texto}]}]
        return proc.apply_chat_template(m, tokenize=False, add_generation_prompt=True)

    filas = [{"prompt": consigna(f"Derivación desde atención primaria. {c['literal'][0].upper()}{c['literal'][1:]}."),
              "nivel": c["nivel"]} for c in guia["criterios"]]
    torch.cuda.reset_peak_memory_stats()
    trainer = GRPOTrainer(
        model=model, processing_class=tok, reward_funcs=[r_formato, r_costo], train_dataset=Dataset.from_list(filas),
        args=GRPOConfig(output_dir="modelos/pesados/v2-tmp", max_steps=20, per_device_train_batch_size=4,
                        num_generations=4, max_prompt_length=256, max_completion_length=48, learning_rate=5e-6,
                        logging_steps=1, temperature=1.0, seed=3407, report_to="none", save_strategy="no"))
    t = time.time()
    trainer.train()
    log = [x for x in trainer.state.log_history if "reward" in x]
    r = {
        "modelo": MODELO, "pasos": len(log), "duracion_s": round(time.time() - t, 1),
        "vram_pico_gb": round(torch.cuda.max_memory_allocated() / 1e9, 2),
        "recompensa_por_paso": [round(x["reward"], 3) for x in log],
        "desv_recompensa_por_paso": [round(x.get("reward_std", float("nan")), 3) for x in log],
        "formato_por_paso": [round(x.get("rewards/r_formato/mean", float("nan")), 3) for x in log],
        "costo_por_paso": [round(x.get("rewards/r_costo/mean", float("nan")), 3) for x in log],
    }
    SALIDA.write_text(json.dumps(r, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(r, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
