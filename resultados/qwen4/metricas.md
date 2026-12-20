# D14 · Qwen4-35B-A3B sin razonamiento, sin ajuste, en lugar de MedGemma 2

Pre-registro D14 en `protocolo/registro.md`. Mismo prompt (sha256 `7b7e495b…`), mismas entradas ocultas, mismo modo decisión. 629 casos en 17 min (1,60 s por caso); tokens fuera de los 200 más probables: 119 de 25160.
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad.

| Sistema | Umbrales | Gold (40) | v1 (301) | v2 (208) | Revisión en las 120 | IC 95% de la diferencia contra el embudo con MedGemma (gold · v1 · v2) | Cumple el criterio |
|---|---|---|---|---|---|---|---|
| MedGemma 2 solo (referencia) | — | 0,75 · 1/8 · rev 0,0% · sobre 0,0% · esp 95,0% | 0,72 · 9/150 · rev 0,0% · sobre 0,0% · esp 98,0% | 1,96 · 19/154 · rev 0,0% · sobre 0,0% · esp 91,3% | — | — | — |
| **Embudo con MedGemma 2 (referencia)** | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | 0,03 · 0/150 · rev 1,7% · sobre 3,1% · esp 98,7% | 0,41 · 4/154 · rev 0,0% · sobre 0,0% · esp 94,2% | 0,8% | — | — |
| Qwen4 solo (opción de mayor p) | — | 1,30 · 0/8 · rev 0,0% · sobre 3,1% · esp 90,0% | 0,32 · 2/150 · rev 0,7% · sobre 0,0% · esp 89,6% | 0,21 · 2/154 · rev 0,0% · sobre 0,0% · esp 81,3% | 0,0% | [0,30; 2,35] · [0,06; 0,56] · [-0,72; 0,31] | — |
| Embudo con Qwen4 · umbrales v0.2.0 de MedGemma | U 0.001 · P 0.6 · R 0.8 · esp 0.6/0.6 | 1,77 · 0/8 · rev 0,0% · sobre 75,0% · esp 92,5% | 0,55 · 0/150 · rev 0,7% · sobre 50,0% · esp 93,9% | 0,28 · 0/154 · rev 0,0% · sobre 50,0% · esp 78,4% | 0,0% | [1,27; 2,40] · [0,40; 0,79] · [-0,59; 0,26] | no |
| Embudo con Qwen4 · umbrales por el procedimiento de F12 (gold + conformal v1) | U 0.3 · P 0.4 · R 0.9 · esp 0.6/0.6 | 0,15 · 0/8 · rev 5,0% · sobre 6,3% · esp 97,5% | 0,01 · 0/150 · rev 1,7% · sobre 0,8% · esp 96,0% | 0,01 · 0/154 · rev 0,5% · sobre 0,0% · esp 79,8% | 3,3% | [0,03; 0,33] · [-0,06; 0,00] · [-0,82; -0,09] | no |
| Embudo con Qwen4 · umbrales elegidos solo con el v1 | U 0.5 · P 0.7 · R 0.8 · esp 0.6/0.6 | 0,57 · 0/8 · rev 2,5% · sobre 3,1% · esp 97,5% | 0,00 · 0/150 · rev 2,0% · sobre 0,0% · esp 96,0% | 1,66 · 4/154 (**3 → R**) · rev 1,0% · sobre 0,0% · esp 79,8% | 5,0% | [0,03; 1,35] · [-0,08; 0,01] · [-0,29; 3,01] | no |

Distribución de urgencias en las 120: MedGemma {"Regular":54,"Preferente":41,"Urgente":24,"Revisión humana":1} · umbrales v0.2.0 de MedGemma: {"Urgente":88,"Regular":25,"Preferente":7} · umbrales por el procedimiento de F12 (gold + conformal v1): {"Regular":55,"Preferente":34,"Urgente":27,"Revisión humana":4} · umbrales elegidos solo con el v1: {"Regular":58,"Preferente":31,"Urgente":25,"Revisión humana":6}
