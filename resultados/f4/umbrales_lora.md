# D8 · Umbrales re-elegidos para el LoRA (análisis secundario, no pre-registrado)

Procedimiento de F12 aplicado a las probabilidades del LoRA de F4, por semilla. Se compara contra el embudo vigente (MedGemma sin ajuste, umbrales v0.2.0). El set v2 no se usó para elegir. **No cambia el veredicto pre-registrado de F4.**

| Semilla | Umbrales elegidos | Conjunto | Urgente → Regular | Urgentes perdidas | Costo (vigente → LoRA) | IC 95% de la diferencia | Revisión | Sobre-triage (vigente → LoRA) | Cae en lo prohibido |
|---|---|---|---|---|---|---|---|---|---|
| 1 | U 0.02 · P 0.4 · R 0.8 · esp 0.6/0.6 (gold 0.02, conformal 0.5) | Gold (fuera de pliegue) | 0 | 0/8 | 0,00 → 0,00 | [0,00; 0,00] | 0,0% | 0,0% → 0,0% | 0 |
| 1 | U 0.02 · P 0.4 · R 0.8 · esp 0.6/0.6 (gold 0.02, conformal 0.5) | Set v1 | 0 | 0/150 | 0,03 → 0,05 | [0,00; 0,06] | 1,7% | 3,1% → 5,5% | 1 |
| 1 | U 0.02 · P 0.4 · R 0.8 · esp 0.6/0.6 (gold 0.02, conformal 0.5) | Set v2 (validación) | 0 | 0/154 | 0,41 → 0,01 | [-0,81; -0,07] | 0,0% | 0,0% → 2,5% | 1 |
| 2 | U 0.02 · P 0.5 · R 0.8 · esp 0.6/0.6 (gold 0.02, conformal 0.5) | Gold (fuera de pliegue) | 0 | 0/8 | 0,00 → 0,00 | [0,00; 0,00] | 0,0% | 0,0% → 0,0% | 0 |
| 2 | U 0.02 · P 0.5 · R 0.8 · esp 0.6/0.6 (gold 0.02, conformal 0.5) | Set v1 | 0 | 0/150 | 0,03 → 0,04 | [0,00; 0,06] | 1,7% | 3,1% → 4,7% | 1 |
| 2 | U 0.02 · P 0.5 · R 0.8 · esp 0.6/0.6 (gold 0.02, conformal 0.5) | Set v2 (validación) | 0 | 0/154 | 0,41 → 0,02 | [-0,89; -0,04] | 0,0% | 0,0% → 5,0% | 1 |
| 3 | U 0.005 · P 0.5 · R 0.8 · esp 0.6/0.6 (gold 0.005, conformal 0.5) | Gold (fuera de pliegue) | 0 | 0/8 | 0,00 → 0,00 | [0,00; 0,00] | 0,0% | 0,0% → 0,0% | 0 |
| 3 | U 0.005 · P 0.5 · R 0.8 · esp 0.6/0.6 (gold 0.005, conformal 0.5) | Set v1 | 0 | 0/150 | 0,03 → 0,24 | [0,12; 0,37] | 2,0% | 3,1% → 19,5% | 6 |
| 3 | U 0.005 · P 0.5 · R 0.8 · esp 0.6/0.6 (gold 0.005, conformal 0.5) | Set v2 (validación) | 0 | 0/154 | 0,41 → 0,21 | [-0,67; 0,20] | 0,0% | 0,0% → 35,0% | 1 |
