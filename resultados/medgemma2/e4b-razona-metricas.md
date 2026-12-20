# D17 · MedGemma 2 E4B razonando, sin ajuste, en lugar de MedGemma 2

Pre-registro D17 en `protocolo/registro.md`. Mismo prompt (sha256 `7b7e495b…`), mismas entradas ocultas, mismo modo decisión. 629 casos en 27 min (2,60 s por caso); tokens fuera de los 200 más probables: 1834 de 23273.
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad.

| Sistema | Umbrales | Gold (40) | v1 (301) | v2 (208) | Revisión en las 120 | IC 95% de la diferencia contra el embudo con MedGemma (gold · v1 · v2) | Cumple el criterio |
|---|---|---|---|---|---|---|---|
| MedGemma 2 solo (referencia) | — | 0,75 · 1/8 · rev 0,0% · sobre 0,0% · esp 95,0% | 0,72 · 9/150 · rev 0,0% · sobre 0,0% · esp 98,0% | 1,96 · 19/154 · rev 0,0% · sobre 0,0% · esp 91,3% | — | — | — |
| **Embudo con MedGemma 2 (referencia)** | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,03 · 0/150 · rev 1,7% · sobre 3,1% · esp 98,7% | 0,41 · 4/154 · rev 0,0% · sobre 0,0% · esp 94,2% | 0,8% | — | — |
| MedGemma 2 E4B razonando solo (opción de mayor p) | — | 0,25 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,07 · 0/150 · rev 1,0% · sobre 0,0% · esp 92,6% | 0,10 · 1/154 · rev 0,0% · sobre 0,0% · esp 87,0% | 0,0% | [0,00; 0,75] · [-0,05; 0,19] · [-0,72; 0,00] | — |
| Embudo con MedGemma 2 E4B razonando · umbrales v0.2.0 de MedGemma | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,00 · 0/150 · rev 1,7% · sobre 0,0% · esp 95,6% | 0,10 · 1/154 · rev 0,0% · sobre 0,0% · esp 88,9% | 0,0% | [0,00; 0,00] · [-0,08; 0,00] · [-0,72; 0,00] | **sí** |
| Embudo con MedGemma 2 E4B razonando · umbrales por el procedimiento de F12 (gold + conformal v1) | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,00 · 0/150 · rev 1,7% · sobre 0,0% · esp 95,6% | 0,10 · 1/154 · rev 0,0% · sobre 0,0% · esp 88,9% | 0,0% | [0,00; 0,00] · [-0,08; 0,00] · [-0,72; 0,00] | **sí** |
| Embudo con MedGemma 2 E4B razonando · umbrales elegidos solo con el v1 | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,00 · 0/150 · rev 1,7% · sobre 0,0% · esp 95,6% | 0,10 · 1/154 · rev 0,0% · sobre 0,0% · esp 88,9% | 0,0% | [0,00; 0,00] · [-0,08; 0,00] · [-0,62; 0,00] | **sí** |

Distribución de urgencias en las 120: MedGemma {"Regular":54,"Preferente":41,"Urgente":24,"Revisión humana":1} · umbrales v0.2.0 de MedGemma: {"Regular":54,"Preferente":42,"Urgente":24} · umbrales por el procedimiento de F12 (gold + conformal v1): {"Regular":54,"Preferente":42,"Urgente":24} · umbrales elegidos solo con el v1: {"Regular":54,"Preferente":42,"Urgente":24}
