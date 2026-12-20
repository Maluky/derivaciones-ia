# D22 · Regla y red de atención ponderadas

Pre-registro D22 en `protocolo/registro.md`. Para correrlo: `node fabrica/f13/d22_regla.ts`, `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d21_red.py oof`, `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d22_ponderado.py` y `node evaluacion/evaluar_d22.ts`.

p = w · p_regla + (1 − w) · p_red; si la regla dice Urgente, queda Urgente.

## 1. La regla como probabilidad (tabla con las 200 del set de D20a, Laplace +1)

| Categoría de la regla | n | p(Urgente) | p(Preferente) | p(Regular) |
|---|---|---|---|---|
| Urgente | 25 | 0,93 | 0,04 | 0,04 |
| Preferente | 31 | 0,03 | 0,94 | 0,03 |
| Regular | 32 | 0,03 | 0,03 | 0,94 |
| Revisión/alarma | 6 | 0,78 | 0,11 | 0,11 |
| Revisión/sin criterio | 106 | 0,09 | 0,37 | 0,54 |

## 2. Peso w (validación cruzada con relleno en el set de D20a)

| w | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Sobre-triage | Cumple |
|---|---|---|---|---|---|---|
| 0 **(elegido)** | 0,88 | 1 | 0 | 20,5% | 3,1% | sí |
| 0,1 | 0,57 | 0 | 0 | 43,0% | 3,1% | no |
| 0,2 | 0,60 | 0 | 0 | 48,5% | 2,5% | no |
| 0,3 | 0,69 | 0 | 0 | 60,0% | 1,9% | no |
| 0,4 | 0,71 | 0 | 0 | 66,5% | 0,6% | no |
| 0,5 | 0,74 | 0 | 0 | 74,5% | 0,0% | no |
| 0,6 | 0,74 | 0 | 0 | 74,0% | 0,0% | no |
| 0,7 | 0,73 | 0 | 0 | 73,5% | 0,0% | no |
| 0,8 | 0,72 | 0 | 0 | 72,5% | 0,0% | no |
| 0,9 | 0,72 | 0 | 0 | 72,0% | 0,0% | no |
| 1 | 0,69 | 0 | 0 | 69,0% | 0,0% | no |

## 3. Las 40 del gold (evaluación final)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 0,17 | 8/8 | 0 | 17,5% | 0,0% | 97,5% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,00 | 8/8 | 0 | 0,0% | 0,0% | 97,5% |
| Red de D21 en el embudo (lógica D12: solo sube) | 0,25 | 8/8 | 0 | 7,5% | 6,3% | 97,5% |
| **Ponderado, w = 0** (piso de Urgente de la regla; decide la red) | 0,40 | 8/8 | 0 | 22,5% | 6,3% | 97,5% |

Errores del ponderado en el gold: DER-024 (Preferente → Revisión humana) · DER-036 (Preferente → Revisión humana) · DER-038 (Preferente → Revisión humana) · DER-042 (Preferente → Revisión humana) · DER-046 (Preferente → Revisión humana) · DER-057 (Regular → Revisión humana) · DER-058 (Regular → Revisión humana) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-085 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-119 (Regular → Urgente)

## 4. Set v2 (208, se informa sin decidir)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 43,54 | 54/154 | 80 | 23,1% | 0,0% | 49,0% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,10 | 153/154 | 0 | 0,0% | 0,0% | 88,9% |
| Red de D21 en el embudo (lógica D12: solo sube) | 0,24 | 153/154 | 0 | 3,4% | 15,0% | 91,3% |
| **Ponderado, w = 0** (piso de Urgente de la regla; decide la red) | 0,18 | 154/154 | 0 | 7,7% | 15,0% | 91,3% |
