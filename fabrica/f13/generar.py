"""C2b · Frases de entrenamiento para el estudiante, generadas por MedGemma 2 E4B sin ajuste (pre-registro D11).

Prompts fijos por criterio de la guía (literal de especificacion/guia.json) y polaridad, más frases administrativas.
Muestreo: temperatura 1,0, top-p 0,95, semillas 1 y 2. No se usa ningún texto del gold ni de los sets.
Salida: resultados/f13/generadas-crudas.jsonl (las frases pasan por ocultar() en fabrica/f13/estudiante_datos.ts).
  ~/.unsloth/studio/unsloth_studio/Scripts/python.exe -I fabrica/f13/generar.py
"""
import json
import re
import time
from pathlib import Path

MODELO = "google/medgemma-2-E4B-it"
ESTILO = ("como las escribiría un médico de atención primaria en Chile en una derivación a especialista. "
          "Varía las palabras: usa sinónimos, el lenguaje que usaría el paciente, abreviaturas y algún error de tipeo ocasional. "
          "Una frase por línea, sin numerar y sin comentarios.")
AFIRMA = "Escribe 30 frases cortas y distintas, que describan a un paciente que presenta: «{lit}», " + ESTILO
NIEGA = ("Escribe 30 frases cortas y distintas, que dejen claro que el paciente NO presenta: «{lit}» "
         "(por ejemplo, porque consulta por otra cosa), " + ESTILO)
ADMIN = ("Escribe 30 frases cortas y distintas del contenido administrativo de una derivación desde atención primaria en Chile "
         "(situación social, logística, documentos, contacto), sin mencionar síntomas ni enfermedades. "
         "Una frase por línea, sin numerar y sin comentarios.")
SEMILLAS = [1, 2]


def main():
    import torch
    from unsloth import FastModel
    guia = json.loads(Path("especificacion/guia.json").read_text(encoding="utf-8"))
    tareas = [(c["id"], c["nivel"], "afirmada", AFIRMA.format(lit=c["literal"])) for c in guia["criterios"]]
    tareas += [(c["id"], c["nivel"], "negada", NIEGA.format(lit=c["literal"])) for c in guia["criterios"]]
    tareas += [("ADM", "Administrativa", "administrativa", ADMIN)]
    t0 = time.time()
    model, proc = FastModel.from_pretrained(MODELO, max_seq_length=2048, load_in_4bit=False, full_finetuning=False)
    FastModel.for_inference(model)
    tok = getattr(proc, "tokenizer", proc)
    tok.padding_side = "left"
    plantilla = lambda p: proc.apply_chat_template([{"role": "user", "content": [{"type": "text", "text": p}]}],
                                                   tokenize=False, add_generation_prompt=True)
    filas = []
    for semilla in SEMILLAS:
        torch.manual_seed(semilla)
        for i in range(0, len(tareas), 12):
            lote = tareas[i:i + 12]
            enc = tok([plantilla(t[3]) for t in lote], return_tensors="pt", padding=True, add_special_tokens=False).to(model.device)
            out = model.generate(**enc, max_new_tokens=1000, do_sample=True, temperature=1.0, top_p=0.95)
            for t, o in zip(lote, out[:, enc["input_ids"].shape[1]:]):
                texto = tok.decode(o, skip_special_tokens=True)
                for linea in texto.splitlines():
                    f = re.sub(r"^\s*(?:[-*•]|\d+[.)])\s*", "", linea).strip().strip('"«»')
                    if 3 <= len(f.split()) <= 40:
                        filas.append({"criterio": t[0], "nivel": t[1], "polaridad": t[2], "semilla": semilla, "texto": f})
            print(f"semilla {semilla}: {min(i + 12, len(tareas))}/{len(tareas)} · {len(filas)} frases · {time.time() - t0:.0f} s", flush=True)
    vistos, unicas = set(), []
    for f in filas:
        k = f["texto"].lower()
        if k not in vistos:
            vistos.add(k)
            unicas.append(f)
    Path("resultados/f13/generadas-crudas.jsonl").write_text("\n".join(json.dumps(f, ensure_ascii=False) for f in unicas) + "\n", encoding="utf-8")
    print(f"{len(unicas)} frases únicas de {len(filas)} · {time.time() - t0:.0f} s")


if __name__ == "__main__":
    main()
