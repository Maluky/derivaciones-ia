# D23 · Regla y red combinadas por categoría

Pre-registro D23 en `protocolo/registro.md`. Para correrlo (después de D22): `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d23_apilamiento.py` y `node evaluacion/evaluar_d23.ts`.

Entradas: la categoría de la regla y las probabilidades de la red de D21. En los tres combinadores, si la regla dice Urgente, queda Urgente.

- **M1, pesos por categoría:** p = w_c · p_regla(c) + (1 − w_c) · p_red. Configuración = pesos de Preferente / Regular / alarma / sin criterio.
- **M2, logística apilada:** categoría, log p_red y su interacción. Configuración = C.
- **M3, XGBoost apilado:** categoría y p_red. Configuración = profundidad / árboles.

## 1. Validación cruzada anidada en el set de D20a (200; 40 Urgentes)

| Sistema | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Sobre-triage | Cumple | Configuración por pliegue | Final (200) |
|---|---|---|---|---|---|---|---|---|
| M1 pesos por categoría **(elegido)** | 0,67 | 0 | 0 | 19,5% | 3,1% | sí | 0,25 / 0 / 1 / 0 · 0,75 / 0 / 1 / 0 · 0,25 / 0 / 1 / 0 · 0,5 / 0 / 1 / 0 · 1 / 0 / 1 / 0 | 1 / 0 / 1 / 0 |
| M2 logística apilada | 0,62 | 1 | 0 | 29,5% | 0,0% | no | 10* · 10* · 1 · 10* · 10* | 10 |
| M3 XGBoost apilado | 0,85 | 2 | 0 | 22,5% | 2,5% | sí | 3 / 150* · 2 / 150* · 3 / 150 · 3 / 150* · 2 / 150* | 2 / 150 |
| Referencia: Red sola (w = 0 de D22) | 0,88 | 1 | 0 | 20,5% | 3,1% | sí | — | — |
| Referencia: Jerarquía de D12 (la red solo sube) | 0,61 | 0 | 0 | 14,0% | 3,1% | sí | — | — |

\* En ese pliegue ninguna configuración cumplió los requisitos internos y se usó la de menor revisión.

## 2. Las 40 del gold (evaluación final)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 0,17 | 8/8 | 0 | 17,5% | 0,0% | 97,5% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,00 | 8/8 | 0 | 0,0% | 0,0% | 97,5% |
| Red de D21 en el embudo (jerarquía D12: solo sube) | 0,25 | 8/8 | 0 | 7,5% | 6,3% | 97,5% |
| **M1 pesos por categoría (elegido)** | 0,30 | 8/8 | 0 | 12,5% | 6,3% | 97,5% |
| M2 logística apilada | 0,20 | 8/8 | 0 | 12,5% | 3,1% | 97,5% |
| M3 XGBoost apilado | 0,28 | 8/8 | 0 | 15,0% | 3,1% | 97,5% |

Errores de M1 pesos por categoría en el gold: DER-024 (Preferente → Revisión humana) · DER-057 (Regular → Revisión humana) · DER-058 (Regular → Revisión humana) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-085 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-119 (Regular → Urgente)

Errores de M2 logística apilada en el gold: DER-014 (Regular → Revisión humana) · DER-018 (Regular → Revisión humana) · DER-024 (Preferente → Revisión humana) · DER-085 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-114 (Regular → Preferente)

Errores de M3 XGBoost apilado en el gold: DER-014 (Regular → Revisión humana) · DER-018 (Regular → Preferente) · DER-024 (Preferente → Revisión humana) · DER-046 (Preferente → Revisión humana) · DER-057 (Regular → Revisión humana) · DER-074 (Regular → Preferente) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-114 (Regular → Preferente) · DER-119 (Regular → Revisión humana)

## 3. Set v2 (208, se informa sin decidir)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 43,54 | 54/154 | 80 | 23,1% | 0,0% | 49,0% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,10 | 153/154 | 0 | 0,0% | 0,0% | 88,9% |
| Red de D21 en el embudo (jerarquía D12: solo sube) | 0,24 | 153/154 | 0 | 3,4% | 15,0% | 91,3% |
| **M1 pesos por categoría (elegido)** | 2,21 | 134/154 | 0 | 7,2% | 10,0% | 88,0% |
| M2 logística apilada | 43,42 | 54/154 | 80 | 8,2% | 5,0% | 71,2% |
| M3 XGBoost apilado | 0,81 | 152/154 | 0 | 53,8% | 7,5% | 71,6% |
