# D17 · MedGemma 2 26B-A4B razonando, sin ajuste, en lugar de MedGemma 2

Pre-registro D17 en `protocolo/registro.md`. Mismo prompt (sha256 `7b7e495b…`), mismas entradas ocultas, mismo modo decisión. 629 casos en 32 min (3,07 s por caso); tokens fuera de los 200 más probables: 1080 de 23273.
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad.

| Sistema | Umbrales | Gold (40) | v1 (301) | v2 (208) | Revisión en las 120 | IC 95% de la diferencia contra el embudo con MedGemma (gold · v1 · v2) | Cumple el criterio |
|---|---|---|---|---|---|---|---|
| MedGemma 2 solo (referencia) | — | 0,75 · 1/8 · rev 0,0% · sobre 0,0% · esp 95,0% | 0,72 · 9/150 · rev 0,0% · sobre 0,0% · esp 98,0% | 1,96 · 19/154 · rev 0,0% · sobre 0,0% · esp 91,3% | — | — | — |
| **Embudo con MedGemma 2 (referencia)** | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,03 · 0/150 · rev 1,7% · sobre 3,1% · esp 98,7% | 0,41 · 4/154 · rev 0,0% · sobre 0,0% · esp 94,2% | 0,8% | — | — |
| MedGemma 2 26B-A4B razonando solo (opción de mayor p) | — | 0,75 · 0/8 · rev 0,0% · sobre 0,0% · esp 95,0% | 0,04 · 0/150 · rev 1,0% · sobre 0,0% · esp 94,3% | 0,00 · 0/154 · rev 0,0% · sobre 0,0% · esp 89,4% | 0,0% | [0,00; 1,75] · [-0,06; 0,10] · [-0,82; -0,10] | — |
| Embudo con MedGemma 2 26B-A4B razonando · umbrales v0.2.0 de MedGemma | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 1,55 · 0/8 · rev 0,0% · sobre 71,9% · esp 95,0% | 0,91 · 0/150 · rev 1,0% · sobre 76,6% · esp 95,6% | 0,49 · 0/154 · rev 0,0% · sobre 82,5% · esp 89,4% | 0,0% | [1,15; 1,98] · [0,68; 1,28] · [-0,44; 0,51] | no |
| Embudo con MedGemma 2 26B-A4B razonando · umbrales por el procedimiento de F12 (gold + conformal v1) | U 0.03 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,50 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,03 · 0/150 · rev 1,7% · sobre 2,3% · esp 96,3% | 0,03 · 0/154 · rev 0,0% · sobre 5,0% · esp 89,9% | 0,0% | [0,00; 1,25] · [-0,06; 0,06] · [-0,82; -0,04] | **sí** |
| Embudo con MedGemma 2 26B-A4B razonando · umbrales elegidos solo con el v1 | U 0.075 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,50 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,00 · 0/150 · rev 1,7% · sobre 0,0% · esp 96,3% | 0,00 · 0/154 · rev 0,0% · sobre 0,0% · esp 89,9% | 0,0% | [0,00; 1,25] · [-0,08; 0,00] · [-0,82; -0,10] | **sí** |

Distribución de urgencias en las 120: MedGemma {"Regular":54,"Preferente":41,"Urgente":24,"Revisión humana":1} · umbrales v0.2.0 de MedGemma: {"Urgente":94,"Preferente":21,"Regular":5} · umbrales por el procedimiento de F12 (gold + conformal v1): {"Regular":59,"Preferente":36,"Urgente":25} · umbrales elegidos solo con el v1: {"Regular":60,"Preferente":36,"Urgente":24}
