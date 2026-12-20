# D14c · Qwen4-35B-A3B con razonamiento (esfuerzo xhigh), sin ajuste, en lugar de MedGemma 2

Pre-registro D14 en `protocolo/registro.md`. Mismo prompt (sha256 `7b7e495b…`), mismas entradas ocultas, mismo modo decisión. 629 casos en 25 min (2,37 s por caso); tokens fuera de los 200 más probables: 690 de 25160.
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad.

| Sistema | Umbrales | Gold (40) | v1 (301) | v2 (208) | Revisión en las 120 | IC 95% de la diferencia contra el embudo con MedGemma (gold · v1 · v2) | Cumple el criterio |
|---|---|---|---|---|---|---|---|
| MedGemma 2 solo (referencia) | — | 0,75 · 1/8 · rev 0,0% · sobre 0,0% · esp 95,0% | 0,72 · 9/150 · rev 0,0% · sobre 0,0% · esp 98,0% | 1,96 · 19/154 · rev 0,0% · sobre 0,0% · esp 91,3% | — | — | — |
| **Embudo con MedGemma 2 (referencia)** | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,03 · 0/150 · rev 1,7% · sobre 3,1% · esp 98,7% | 0,41 · 4/154 · rev 0,0% · sobre 0,0% · esp 94,2% | 0,8% | — | — |
| Qwen4 solo (opción de mayor p) | — | 0,15 · 0/8 · rev 0,0% · sobre 6,3% · esp 95,0% | 0,75 · 8/150 · rev 1,3% · sobre 14,8% · esp 89,6% | 0,16 · 0/154 · rev 1,0% · sobre 25,0% · esp 83,2% | 0,0% | [0,00; 0,38] · [0,34; 1,07] · [-0,70; 0,13] | — |
| Embudo con Qwen4 · umbrales v0.2.0 de MedGemma | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 1,95 · 0/8 · rev 0,0% · sobre 93,8% · esp 95,0% | 1,09 · 0/150 · rev 0,7% · sobre 95,3% · esp 94,9% | 0,57 · 0/154 · rev 0,0% · sobre 100,0% · esp 85,6% | 0,0% | [1,60; 2,30] · [0,87; 1,49] · [-0,35; 0,58] | no |
| Embudo con Qwen4 · umbrales por el procedimiento de F12 (gold + conformal v1) | U 0.3 · P 0.6 · R 0.5 · esp 0.6/0.6 | 0,68 · 0/8 · rev 0,0% · sobre 28,1% · esp 95,0% | 0,26 · 0/150 · rev 2,0% · sobre 21,1% · esp 95,3% | 0,18 · 0/154 · rev 0,5% · sobre 30,0% · esp 87,0% | 0,0% | [0,30; 1,05] · [0,13; 0,40] · [-0,72; 0,13] | no |
| Embudo con Qwen4 · umbrales elegidos solo con el v1 | U 0.5 · P 0.7 · R 0.8 · esp 0.6/0.6 | 0,17 · 0/8 · rev 2,5% · sobre 6,3% · esp 97,5% | 0,17 · 0/150 · rev 3,0% · sobre 14,1% · esp 95,3% | 0,17 · 0/154 · rev 2,4% · sobre 25,0% · esp 87,0% | 2,5% | [0,00; 0,40] · [0,06; 0,28] · [-0,70; 0,13] | no |

Distribución de urgencias en las 120: MedGemma {"Regular":54,"Preferente":41,"Urgente":24,"Revisión humana":1} · umbrales v0.2.0 de MedGemma: {"Urgente":116,"Preferente":4} · umbrales por el procedimiento de F12 (gold + conformal v1): {"Urgente":53,"Regular":30,"Preferente":37} · umbrales elegidos solo con el v1: {"Urgente":41,"Revisión humana":3,"Regular":38,"Preferente":38}
