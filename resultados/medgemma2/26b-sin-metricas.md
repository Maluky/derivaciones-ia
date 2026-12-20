# D17 · MedGemma 2 26B-A4B sin razonar, sin ajuste, en lugar de MedGemma 2

Pre-registro D17 en `protocolo/registro.md`. Mismo prompt (sha256 `7b7e495b…`), mismas entradas ocultas, mismo modo decisión. 629 casos en 19 min (1,86 s por caso); tokens fuera de los 200 más probables: 367 de 23273.
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad.

| Sistema | Umbrales | Gold (40) | v1 (301) | v2 (208) | Revisión en las 120 | IC 95% de la diferencia contra el embudo con MedGemma (gold · v1 · v2) | Cumple el criterio |
|---|---|---|---|---|---|---|---|
| MedGemma 2 solo (referencia) | — | 0,75 · 1/8 · rev 0,0% · sobre 0,0% · esp 95,0% | 0,72 · 9/150 · rev 0,0% · sobre 0,0% · esp 98,0% | 1,96 · 19/154 · rev 0,0% · sobre 0,0% · esp 91,3% | — | — | — |
| **Embudo con MedGemma 2 (referencia)** | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,03 · 0/150 · rev 1,7% · sobre 3,1% · esp 98,7% | 0,41 · 4/154 · rev 0,0% · sobre 0,0% · esp 94,2% | 0,8% | — | — |
| MedGemma 2 26B-A4B sin razonar solo (opción de mayor p) | — | 1,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 85,0% | 0,07 · 0/150 · rev 0,3% · sobre 0,0% · esp 88,9% | 0,00 · 0/154 · rev 0,0% · sobre 0,0% · esp 89,4% | 0,0% | [0,00; 2,00] · [-0,06; 0,23] · [-0,82; -0,10] | — |
| Embudo con MedGemma 2 26B-A4B sin razonar · umbrales v0.2.0 de MedGemma | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 1,00 · 0/8 · rev 2,5% · sobre 46,9% · esp 97,5% | 0,37 · 0/150 · rev 0,7% · sobre 30,5% · esp 95,6% | 0,14 · 0/154 · rev 0,0% · sobre 25,0% · esp 91,3% | 2,5% | [0,63; 1,43] · [0,19; 0,59] · [-0,71; 0,10] | no |
| Embudo con MedGemma 2 26B-A4B sin razonar · umbrales por el procedimiento de F12 (gold + conformal v1) | U 0.03 · P 0.6 · R 0.95 · esp 0.6/0.6 | 0,07 · 0/8 · rev 7,5% · sobre 0,0% · esp 97,5% | 0,00 · 0/150 · rev 1,3% · sobre 0,0% · esp 96,3% | 0,00 · 0/154 · rev 0,0% · sobre 0,0% · esp 91,3% | 5,8% | [0,00; 0,17] · [-0,08; 0,00] · [-0,82; -0,10] | **sí** |
| Embudo con MedGemma 2 26B-A4B sin razonar · umbrales elegidos solo con el v1 | U 0.02 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,38 · 0/8 · rev 5,0% · sobre 3,1% · esp 97,5% | 0,00 · 0/150 · rev 1,3% · sobre 0,0% · esp 96,3% | 0,00 · 0/154 · rev 0,0% · sobre 0,0% · esp 91,3% | 3,3% | [0,03; 1,00] · [-0,08; 0,00] · [-0,82; -0,10] | no |

Distribución de urgencias en las 120: MedGemma {"Regular":54,"Preferente":41,"Urgente":24,"Revisión humana":1} · umbrales v0.2.0 de MedGemma: {"Regular":27,"Urgente":67,"Preferente":23,"Revisión humana":3} · umbrales por el procedimiento de F12 (gold + conformal v1): {"Regular":55,"Preferente":34,"Urgente":24,"Revisión humana":7} · umbrales elegidos solo con el v1: {"Regular":56,"Urgente":26,"Preferente":34,"Revisión humana":4}
