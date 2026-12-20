# F4 · Maestro LoRA por pliegues: resultados

Pre-registro: D7 en `protocolo/registro.md`. Semillas: 1, 2, 3 (media [mín–máx] cuando varían). Umbrales v0.2.0 de F12, sin reajustar. El gold usa las predicciones fuera de pliegue; los sets, el modelo final entrenado con las 40.

**Brecha entre entrenamiento y validación** (exactitud de urgencia del LoRA solo, en el gold): dentro del pliegue 99,8% [99,4%–100,0%] · fuera del pliegue 95,0%.

## Gold (40, fuera de pliegue)

| Sistema | Urgente → Regular | Urgentes perdidas | Costo | Revisión | Sobre-triage | Especialidad | Cae en lo prohibido |
|---|---|---|---|---|---|---|---|
| MedGemma solo, sin ajuste | 0 | 1/8 | 0,75 | 0,0% | 0,0% | 95,0% | 0 |
| MedGemma solo, LoRA | 0 | 1/8 | 0,75 | 0,0% | 0,0% | 94,2% [92,5%–95,0%] | 0 |
| Embudo, sin ajuste | 0 | 0/8 | 0,00 | 0,0% | 0,0% | 97,5% | 0 |
| Embudo, LoRA | 0 | 0/8 | 0,55 [0,28–0,95] | 0,0% | 25,0% [12,5%–43,8%] | 97,5% | 0 |

Diferencia de costo (Embudo LoRA − Embudo sin ajuste), IC 95% bootstrap por grupo, por semilla: s1 [0,55; 1,40] · s2 [0,05; 0,55] · s3 [0,15; 0,78]

## Set v1 (301)

| Sistema | Urgente → Regular | Urgentes perdidas | Costo | Revisión | Sobre-triage | Especialidad | Cae en lo prohibido |
|---|---|---|---|---|---|---|---|
| MedGemma solo, sin ajuste | 0 | 9/150 | 0,72 | 0,0% | 0,0% | 98,0% | 15 |
| MedGemma solo, LoRA | 0 | 0/150 | 0,06 [0,03–0,07] | 0,3% | 3,4% [3,1%–3,9%] | 98,9% [98,7%–99,3%] | 2 |
| Embudo, sin ajuste | 0 | 0/150 | 0,03 | 1,7% | 3,1% | 98,7% | 1 |
| Embudo, LoRA | 0 | 0/150 | 0,56 [0,37–0,78] | 1,2% [0,7%–1,7%] | 45,8% [29,7%–63,3%] | 98,8% [98,7%–99,0%] | 8,3 [5–13] |

Diferencia de costo (Embudo LoRA − Embudo sin ajuste), IC 95% bootstrap por grupo, por semilla: s1 [0,36; 0,77] · s2 [0,21; 0,56] · s3 [0,58; 1,15]

## Set v2 (208)

| Sistema | Urgente → Regular | Urgentes perdidas | Costo | Revisión | Sobre-triage | Especialidad | Cae en lo prohibido |
|---|---|---|---|---|---|---|---|
| MedGemma solo, sin ajuste | 0 | 19/154 | 1,96 | 0,0% | 0,0% | 91,3% | 19 |
| MedGemma solo, LoRA | 0 | 3 [2–4]/154 | 0,31 [0,21–0,42] | 0,0% | 0,0% | 94,4% [94,2%–94,7%] | 4 [3–5] |
| Embudo, sin ajuste | 0 | 4/154 | 0,41 | 0,0% | 0,0% | 94,2% | 5 |
| Embudo, LoRA | 0 | 0/154 | 0,37 [0,29–0,49] | 0,0% | 63,3% [50,0%–82,5%] | 95,7% [94,7%–96,2%] | 5 [2–8] |

Diferencia de costo (Embudo LoRA − Embudo sin ajuste), IC 95% bootstrap por grupo, por semilla: s1 [-0,54; 0,33] · s2 [-0,58; 0,28] · s3 [-0,44; 0,49]

## Regla de aceptación

| Semilla | Sin restricción rota | Baja el costo en v1 y v2 (IC < 0) | Revisión ≤ 25% | Entra al runtime |
|---|---|---|---|---|
| 1 | sí | no | sí | **no** |
| 2 | sí | no | sí | **no** |
| 3 | sí | no | sí | **no** |
