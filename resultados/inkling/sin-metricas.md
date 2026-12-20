# D15 · Inkling-2-Mini sin razonar, sin ajuste, en lugar de MedGemma 2

Pre-registro D15 en `protocolo/registro.md`. Mismo prompt (sha256 `7b7e495b…`), mismas entradas ocultas, mismo modo decisión. 629 casos en 12 min (1,16 s por caso); tokens fuera de los 200 más probables: 114 de 20128.
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad.

| Sistema | Umbrales | Gold (40) | v1 (301) | v2 (208) | Revisión en las 120 | IC 95% de la diferencia contra el embudo con MedGemma (gold · v1 · v2) | Cumple el criterio |
|---|---|---|---|---|---|---|---|
| MedGemma 2 solo (referencia) | — | 0,75 · 1/8 · rev 0,0% · sobre 0,0% · esp 95,0% | 0,72 · 9/150 · rev 0,0% · sobre 0,0% · esp 98,0% | 1,96 · 19/154 · rev 0,0% · sobre 0,0% · esp 91,3% | — | — | — |
| **Embudo con MedGemma 2 (referencia)** | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,03 · 0/150 · rev 1,7% · sobre 3,1% · esp 98,7% | 0,41 · 4/154 · rev 0,0% · sobre 0,0% · esp 94,2% | 0,8% | — | — |
| Inkling solo (opción de mayor p) | — | 0,75 · 0/8 · rev 0,0% · sobre 0,0% · esp 77,5% | 0,26 · 0/150 · rev 1,3% · sobre 0,0% · esp 78,1% | 0,02 · 0/154 · rev 1,4% · sobre 0,0% · esp 83,2% | 0,8% | [0,00; 1,75] · [-0,03; 0,65] · [-0,82; -0,07] | — |
| Embudo con Inkling · umbrales v0.2.0 de MedGemma | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,10 · 0/8 · rev 5,0% · sobre 3,1% · esp 97,5% | 0,03 · 0/150 · rev 2,0% · sobre 3,1% · esp 93,3% | 0,04 · 0/154 · rev 1,0% · sobre 5,0% · esp 87,0% | 4,2% | [0,00; 0,23] · [-0,03; 0,03] · [-0,80; -0,03] | **sí** |
| Embudo con Inkling · umbrales por el procedimiento de F12 (gold + conformal v1) | U 0.005 · P 0.4 · R 0.9 · esp 0.6/0.6 | 0,05 · 0/8 · rev 5,0% · sobre 0,0% · esp 97,5% | 0,00 · 0/150 · rev 2,3% · sobre 0,0% · esp 93,9% | 0,03 · 0/154 · rev 1,0% · sobre 2,5% · esp 87,0% | 3,3% | [0,00; 0,13] · [-0,08; 0,00] · [-0,82; -0,06] | **sí** |
| Embudo con Inkling · umbrales elegidos solo con el v1 | U 0.002 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,10 · 0/8 · rev 5,0% · sobre 3,1% · esp 97,5% | 0,00 · 0/150 · rev 2,0% · sobre 0,0% · esp 93,9% | 0,04 · 0/154 · rev 1,0% · sobre 5,0% · esp 87,0% | 4,2% | [0,00; 0,25] · [-0,08; 0,00] · [-0,81; -0,02] | **sí** |

Distribución de urgencias en las 120: MedGemma {"Regular":54,"Preferente":41,"Urgente":24,"Revisión humana":1} · umbrales v0.2.0 de MedGemma: {"Regular":54,"Preferente":35,"Urgente":26,"Revisión humana":5} · umbrales por el procedimiento de F12 (gold + conformal v1): {"Regular":54,"Preferente":38,"Urgente":24,"Revisión humana":4} · umbrales elegidos solo con el v1: {"Regular":54,"Preferente":36,"Urgente":25,"Revisión humana":5}
