# D19 · EmbeddingGemma for Biomedicine: polaridad, características, PCA y 3 clasificadores

Pre-registro D19 en `protocolo/registro.md`. Para correrlo: `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d19_biomed.py <biomed|gemma2>` y `node evaluacion/evaluar_d19.ts`. Entrenamiento y selección: 200 frases del v1 (72 Urgente, 68 Preferente, 60 Regular). Evaluación final: las 40 del gold.

## 1. Polaridad: ¿la frase está afirmada o negada?

Sonda lineal entrenada solo con las 1.824 plantillas de C2 (exactitud).

| Embedding | N1: dejando un criterio afuera (1.824) | N2: oraciones de los sets (24) | N3: pseudo-negación (20) |
|---|---|---|---|
| EmbeddingGemma for Biomedicine | 94,8% | 79,2% | 80,0% |
| EmbeddingGemma 2 (comparación) | 95,8% | 79,2% | 50,0% |
| bge-m3 (C2, referencia) | 97,9% | 91,7% | 100% |

N3 del biomédico, frases mal leídas: «no para de sangrar» (alarma con «no», p(negado) 0,63) · «no se le pasa el dolor de pecho» (alarma con «no», p(negado) 0,61) · «no recuerda nada después de desmayarse» (alarma con «no», p(negado) 0,85) · «no deja de vomitar sangre» (alarma con «no», p(negado) 0,64).

## 2. Validación cruzada en las 200 (5 pliegues agrupados; selección)

| Embedding | Clasificador | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Exactitud de especialidad |
|---|---|---|---|---|---|---|
| EmbeddingGemma for Biomedicine | Logística | 0,57 | 0 | 0 | 23,5% | 82,0% |
| EmbeddingGemma for Biomedicine | Random Forest (elegido, especialidad) | 0,54 | 0 | 0 | 46,0% | 87,5% |
| EmbeddingGemma for Biomedicine | XGBoost (elegido, urgencia) | 0,33 | 0 | 0 | 17,0% | 81,5% |
| EmbeddingGemma 2 (comparación) | Logística | 0,47 | 1 | 0 | 23,0% | 80,5% |
| EmbeddingGemma 2 (comparación) | Random Forest (elegido, especialidad) | 0,59 | 0 | 0 | 48,5% | 82,5% |
| EmbeddingGemma 2 (comparación) | XGBoost (elegido, urgencia) | 0,30 | 0 | 0 | 17,5% | 76,5% |

## 3. Las 40 del gold (evaluación final)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 0,17 | 8/8 | 0 | 17,5% | 0,0% | 97,5% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,00 | 8/8 | 0 | 0,0% | 0,0% | 97,5% |
| EmbeddingGemma for Biomedicine · Logística · estudiante solo | 0,63 | 8/8 | 0 | 45,0% | 0,0% | 97,5% |
| EmbeddingGemma for Biomedicine · Logística · embudo con estudiante | 0,33 | 8/8 | 0 | 15,0% | 0,0% | 100,0% |
| EmbeddingGemma for Biomedicine · Random Forest · estudiante solo | 0,80 | 8/8 | 0 | 62,5% | 3,1% | 90,0% |
| EmbeddingGemma for Biomedicine · Random Forest · embudo con estudiante | 0,33 | 8/8 | 0 | 15,0% | 3,1% | 97,5% |
| EmbeddingGemma for Biomedicine · XGBoost · estudiante solo | 0,42 | 8/8 | 0 | 20,0% | 3,1% | 92,5% |
| EmbeddingGemma for Biomedicine · XGBoost · embudo con estudiante | 0,30 | 8/8 | 0 | 7,5% | 3,1% | 100,0% |
| **EmbeddingGemma for Biomedicine · elegido** (urgencia xgboost, especialidad rf) · estudiante solo | 0,42 | 8/8 | 0 | 20,0% | 3,1% | 90,0% |
| **EmbeddingGemma for Biomedicine · elegido** · embudo con estudiante | 0,30 | 8/8 | 0 | 7,5% | 3,1% | 97,5% |
| EmbeddingGemma 2 (comparación) · Logística · estudiante solo | 0,70 | 8/8 | 0 | 57,5% | 3,1% | 92,5% |
| EmbeddingGemma 2 (comparación) · Logística · embudo con estudiante | 0,30 | 8/8 | 0 | 17,5% | 3,1% | 97,5% |
| EmbeddingGemma 2 (comparación) · Random Forest · estudiante solo | 0,80 | 8/8 | 0 | 72,5% | 0,0% | 95,0% |
| EmbeddingGemma 2 (comparación) · Random Forest · embudo con estudiante | 0,23 | 8/8 | 0 | 15,0% | 0,0% | 97,5% |
| EmbeddingGemma 2 (comparación) · XGBoost · estudiante solo | 0,25 | 8/8 | 0 | 17,5% | 0,0% | 85,0% |
| EmbeddingGemma 2 (comparación) · XGBoost · embudo con estudiante | 0,17 | 8/8 | 0 | 10,0% | 0,0% | 97,5% |
| **EmbeddingGemma 2 (comparación) · elegido** (urgencia xgboost, especialidad rf) · estudiante solo | 0,25 | 8/8 | 0 | 17,5% | 0,0% | 95,0% |
| **EmbeddingGemma 2 (comparación) · elegido** · embudo con estudiante | 0,17 | 8/8 | 0 | 10,0% | 0,0% | 97,5% |

Errores en el gold de los elegidos:

- EmbeddingGemma for Biomedicine · elegido (urgencia xgboost, especialidad rf) · estudiante solo: DER-004 (Regular → Revisión humana) · DER-006 (Gastroenterología → Cardiología) · DER-014 (Regular → Revisión humana) · DER-018 (Regular → Revisión humana) · DER-021 (Regular → Preferente; Salud mental → Traumatología) · DER-024 (Preferente → Revisión humana) · DER-028 (Regular → Revisión humana) · DER-038 (Preferente → Revisión humana) · DER-046 (Preferente → Revisión humana) · DER-047 (Regular → Revisión humana) · DER-057 (Cardiología → Gastroenterología) · DER-058 (Regular → Preferente) · DER-059 (Regular → Preferente) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Gastroenterología) · DER-114 (Regular → Preferente) · DER-119 (Regular → Preferente)
- EmbeddingGemma for Biomedicine · elegido · embudo con estudiante: DER-014 (Regular → Revisión humana) · DER-018 (Regular → Revisión humana) · DER-021 (Regular → Preferente) · DER-024 (Preferente → Revisión humana) · DER-058 (Regular → Preferente) · DER-059 (Regular → Preferente) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-114 (Regular → Preferente) · DER-119 (Regular → Preferente)
- EmbeddingGemma 2 (comparación) · elegido (urgencia xgboost, especialidad rf) · estudiante solo: DER-004 (Regular → Preferente) · DER-007 (Gastroenterología → Salud mental) · DER-014 (Regular → Revisión humana) · DER-024 (Preferente → Revisión humana) · DER-028 (Regular → Preferente) · DER-038 (Preferente → Revisión humana) · DER-057 (Cardiología → Salud mental) · DER-058 (Regular → Revisión humana) · DER-085 (Preferente → Revisión humana) · DER-100 (Preferente → Revisión humana) · DER-114 (Regular → Preferente) · DER-119 (Regular → Revisión humana)
- EmbeddingGemma 2 (comparación) · elegido · embudo con estudiante: DER-004 (Regular → Preferente) · DER-014 (Regular → Revisión humana) · DER-024 (Preferente → Revisión humana) · DER-028 (Regular → Preferente) · DER-085 (Preferente → Revisión humana) · DER-100 (Preferente → Revisión humana) · DER-106 (Cardiología → Otra) · DER-114 (Regular → Preferente)

## 4. Set v2 (208, se informa sin decidir)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 43,54 | 54/154 | 80 | 23,1% | 0,0% | 49,0% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,10 | 153/154 | 0 | 0,0% | 0,0% | 88,9% |
| EmbeddingGemma for Biomedicine · Logística · estudiante solo | 1,77 | 144/154 | 1 | 25,0% | 2,5% | 68,3% |
| EmbeddingGemma for Biomedicine · Logística · embudo con estudiante | 13,55 | 116/154 | 23 | 6,7% | 2,5% | 67,3% |
| EmbeddingGemma for Biomedicine · Random Forest · estudiante solo | 0,34 | 154/154 | 0 | 24,5% | 5,0% | 62,5% |
| EmbeddingGemma for Biomedicine · Random Forest · embudo con estudiante | 8,30 | 135/154 | 15 | 6,7% | 5,0% | 60,6% |
| EmbeddingGemma for Biomedicine · XGBoost · estudiante solo | 1,66 | 148/154 | 2 | 10,6% | 5,0% | 54,8% |
| EmbeddingGemma for Biomedicine · XGBoost · embudo con estudiante | 8,16 | 132/154 | 14 | 1,9% | 5,0% | 64,4% |
| **EmbeddingGemma for Biomedicine · elegido** (urgencia xgboost, especialidad rf) · estudiante solo | 1,66 | 148/154 | 2 | 10,6% | 5,0% | 62,5% |
| **EmbeddingGemma for Biomedicine · elegido** · embudo con estudiante | 8,16 | 132/154 | 14 | 1,9% | 5,0% | 60,6% |
| EmbeddingGemma 2 (comparación) · Logística · estudiante solo | 1,50 | 143/154 | 0 | 31,3% | 0,0% | 66,8% |
| EmbeddingGemma 2 (comparación) · Logística · embudo con estudiante | 18,05 | 104/154 | 31 | 5,8% | 0,0% | 62,5% |
| EmbeddingGemma 2 (comparación) · Random Forest · estudiante solo | 0,56 | 154/154 | 0 | 53,8% | 0,0% | 61,1% |
| EmbeddingGemma 2 (comparación) · Random Forest · embudo con estudiante | 28,68 | 89/154 | 53 | 10,6% | 0,0% | 57,7% |
| EmbeddingGemma 2 (comparación) · XGBoost · estudiante solo | 2,12 | 144/154 | 2 | 23,6% | 0,0% | 57,7% |
| EmbeddingGemma 2 (comparación) · XGBoost · embudo con estudiante | 13,72 | 118/154 | 24 | 7,2% | 0,0% | 59,6% |
| **EmbeddingGemma 2 (comparación) · elegido** (urgencia xgboost, especialidad rf) · estudiante solo | 2,12 | 144/154 | 2 | 23,6% | 0,0% | 61,1% |
| **EmbeddingGemma 2 (comparación) · elegido** · embudo con estudiante | 13,72 | 118/154 | 24 | 7,2% | 0,0% | 58,2% |

## 5. Qué características pesan (modelo de urgencia entrenado con las 200, biomédico)

- **Logística:** margen_urgente_afirm 1,220 · s_urgente_afirm 1,071 · s_regular_afirm 0,883 · PC9 0,733 · s_preferente_afirm 0,635 · PC2 0,633 · PC8 0,484 · PC1 0,481
- **Random Forest:** s_urgente_afirm 0,215 · margen_urgente_afirm 0,180 · s_preferente_afirm 0,086 · PC9 0,050 · PC2 0,049 · s_urgente_negado 0,048 · PC1 0,041 · PC8 0,039
- **XGBoost:** s_urgente_afirm 0,353 · margen_urgente_afirm 0,141 · s_preferente_afirm 0,106 · s_urgente_negado 0,048 · PC1 0,044 · s_regular_afirm 0,039 · PC4 0,036 · esp_Salud mental 0,033

El PCA explicativo (qué es cada componente) está en `resultados/d19/pca-biomed.md` y `pca-gemma2.md`.
