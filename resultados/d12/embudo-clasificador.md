# D12c · Los dos mejores clasificadores en el embudo, con la misma lógica que MedGemma

Pre-registro D12c en `protocolo/registro.md`. El embudo es el del runtime (`aplicarModelo`: la regla primero; el modelo solo sube lo que la regla resolvió y decide lo que la regla no encontró), con las p del clasificador en lugar de las de MedGemma. p(Urgente) = p(Urgente) + p(Revisión humana). Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage.

| Modelo | Umbrales | Gold (40, evaluación final) | Set v1 (301, selección) | Set v2 (208, validación) | Revisión en las 120 | IC 95% de la diferencia de costo contra el embudo (gold · v1 · v2) |
|---|---|---|---|---|---|---|
| **Embudo con MedGemma (referencia)** | v0.2.0 | 0,00 · 0/8 · rev 0,0% · sobre 0,0% | 0,03 · 0/150 · rev 1,7% · sobre 3,1% | 0,41 · 4/154 · rev 0,0% · sobre 0,0% | 0,8% | — |
| e5-small · lightgbm | v0.2.0 (los de MedGemma): U 0.001 · P 0.6 · R 0.8 | 1,45 · 0/8 · rev 0,0% · sobre 75,0% | 1,00 · 0/150 · rev 0,7% · sobre 89,1% | 0,46 · 0/154 · rev 0,0% · sobre 82,5% | 0,0% | [1,07; 1,82] · [0,79; 1,40] · [-0,47; 0,47] |
| e5-small · lightgbm | re-elegidos con el v1: U 0.05 · P 0.7 · R 0.8 | 0,28 · 0/8 · rev 2,5% · sobre 12,5% | 0,45 · 0/150 · rev 1,3% · sobre 40,6% | 2,34 · 12/154 (**2 → R**) · rev 0,5% · sobre 50,0% | 0,8% | [0,05; 0,55] · [0,31; 0,64] · [0,43; 3,64] |
| bge-m3 · mlp | v0.2.0 (los de MedGemma): U 0.001 · P 0.6 · R 0.8 | 2,05 · 0/8 · rev 0,0% · sobre 100,0% | 1,14 · 0/150 · rev 0,7% · sobre 100,0% | 0,57 · 0/154 · rev 0,0% · sobre 100,0% | 0,0% | [1,70; 2,40] · [0,92; 1,55] · [-0,36; 0,60] |
| bge-m3 · mlp | re-elegidos con el v1: U 0.5 · P 0.4 · R 0.8 | 0,30 · 0/8 · rev 7,5% · sobre 12,5% | 0,13 · 0/150 · rev 6,0% · sobre 8,6% | 14,27 · 37/154 (**25 → R**) · rev 7,2% · sobre 15,0% | 11,7% | [0,13; 0,53] · [0,02; 0,21] · [7,27; 20,82] |

El gold se mira por tercera vez (D12, D12b y aquí); no se usó para elegir nada.
