# D14b · Qwen4-35B-A3B con razonamiento (esfuerzo high), sin ajuste, en lugar de MedGemma 2

Pre-registro D14 en `protocolo/registro.md`. Mismo prompt (sha256 `7b7e495b…`), mismas entradas ocultas, mismo modo decisión. 629 casos en 25 min (2,36 s por caso); tokens fuera de los 200 más probables: 736 de 25160.
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad.

| Sistema | Umbrales | Gold (40) | v1 (301) | v2 (208) | Revisión en las 120 | IC 95% de la diferencia contra el embudo con MedGemma (gold · v1 · v2) | Cumple el criterio |
|---|---|---|---|---|---|---|---|
| MedGemma 2 solo (referencia) | — | 0,75 · 1/8 · rev 0,0% · sobre 0,0% · esp 95,0% | 0,72 · 9/150 · rev 0,0% · sobre 0,0% · esp 98,0% | 1,96 · 19/154 · rev 0,0% · sobre 0,0% · esp 91,3% | — | — | — |
| **Embudo con MedGemma 2 (referencia)** | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,03 · 0/150 · rev 1,7% · sobre 3,1% · esp 98,7% | 0,41 · 4/154 · rev 0,0% · sobre 0,0% · esp 94,2% | 0,8% | — | — |
| Qwen4 solo (opción de mayor p) | — | 0,55 · 1/8 · rev 2,5% · sobre 0,0% · esp 87,5% | 0,42 · 4/150 · rev 1,3% · sobre 8,6% · esp 90,9% | 0,19 · 1/154 · rev 0,0% · sobre 15,0% · esp 86,5% | 0,8% | [0,00; 1,60] · [0,10; 0,75] · [-0,61; 0,09] | — |
| Embudo con Qwen4 · umbrales v0.2.0 de MedGemma | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 1,98 · 0/8 · rev 0,0% · sobre 96,9% · esp 95,0% | 1,10 · 0/150 · rev 0,7% · sobre 96,9% · esp 94,6% | 0,57 · 0/154 · rev 0,0% · sobre 100,0% · esp 88,0% | 0,0% | [1,63; 2,33] · [0,90; 1,50] · [-0,35; 0,58] | no |
| Embudo con Qwen4 · umbrales por el procedimiento de F12 (gold + conformal v1) | U 0.5 · P 0.6 · R 0.7 · esp 0.6/0.6 | 0,03 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,10 · 0/150 · rev 1,7% · sobre 8,6% · esp 95,3% | 0,19 · 1/154 · rev 0,0% · sobre 15,0% · esp 88,9% | 0,8% | [0,00; 0,10] · [-0,01; 0,16] · [-0,64; 0,08] | **sí** |
| Embudo con Qwen4 · umbrales elegidos solo con el v1 | U 0.5 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,03 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,10 · 0/150 · rev 2,0% · sobre 8,6% · esp 95,3% | 0,20 · 1/154 · rev 1,0% · sobre 15,0% · esp 88,9% | 2,5% | [0,00; 0,07] · [-0,00; 0,17] · [-0,59; 0,09] | **sí** |

Distribución de urgencias en las 120: MedGemma {"Regular":54,"Preferente":41,"Urgente":24,"Revisión humana":1} · umbrales v0.2.0 de MedGemma: {"Urgente":119,"Regular":1} · umbrales por el procedimiento de F12 (gold + conformal v1): {"Urgente":27,"Regular":50,"Preferente":42,"Revisión humana":1} · umbrales elegidos solo con el v1: {"Urgente":27,"Regular":48,"Preferente":42,"Revisión humana":3}
