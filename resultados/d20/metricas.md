# D20 · Estudiante optimizado y red de atención sobre fragmentos

Pre-registro D20 y enmienda D20a en `protocolo/registro.md`. Para correrlo: `node fabrica/f13/d20_seleccion.ts`, `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d20_optimizar.py` y `node evaluacion/evaluar_d20.ts`. Entrenamiento y selección: el set de D20a (200; 20/35/45, como las derivaciones reales). Embedding: EmbeddingGemma for Biomedicine. 159.5 s en total en la GPU (pico de 0.95 GB).

## 1. Validación cruzada (5 pliegues agrupados) en el set de D20a

| Candidato | Vista | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Especialidad |
|---|---|---|---|---|---|---|
| Características de D19 · XGBoost | normal | 1,55 | 3 | 1 | 19,5% | 50,5% |
| Características de D19 · XGBoost | con 20 fragmentos de relleno | 2,25 | 3 | 2 | 13,5% | 50,0% |
| O2 · logística | normal | 1,29 | 2 | 1 | 30,5% | 52,5% |
| O2 · logística | con 20 fragmentos de relleno | 1,29 | 2 | 1 | 30,5% | 52,5% |
| O2 + O3 · Random Forest calibrado | normal | 0,81 | 0 | 0 | 63,5% | 63,5% |
| O2 + O3 · Random Forest calibrado **(elegido, urgencia)** | con 20 fragmentos de relleno | 0,81 | 0 | 0 | 63,5% | 63,5% |
| O2 + O3 · XGBoost calibrado | normal | 0,83 | 0 | 0 | 72,5% | 58,0% |
| O2 + O3 · XGBoost calibrado | con 20 fragmentos de relleno | 0,83 | 0 | 0 | 72,5% | 58,0% |
| Red de atención (MIL) | normal | 1,16 | 1 | 0 | 22,5% | 69,0% |
| Red de atención (MIL) **(elegido, especialidad)** | con 20 fragmentos de relleno | 1,28 | 3 | 0 | 19,0% | 68,0% |

Proporciones de entrenamiento: 20,0% · 35,0% · 45,0% (U · P · R). O1, estimadas con EM en las 80 sin etiqueta: Características de D19 · XGBoost 32,0% · 33,3% · 34,7%; O2 + O3 · Random Forest calibrado 44,4% · 36,4% · 19,2%; Red de atención (MIL) 32,1% · 29,7% · 38,3%.

## 2. Las 40 del gold (evaluación final)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 0,17 | 8/8 | 0 | 17,5% | 0,0% | 97,5% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,00 | 8/8 | 0 | 0,0% | 0,0% | 97,5% |
| O2 + O3 · Random Forest calibrado **(elegido; especialidad: Red de atención (MIL))** · estudiante solo | 0,85 | 8/8 | 0 | 75,0% | 6,3% | 92,5% |
| O2 + O3 · Random Forest calibrado **(elegido; especialidad: Red de atención (MIL))** · embudo, lógica D12 | 0,25 | 8/8 | 0 | 15,0% | 6,3% | 97,5% |
| O2 + O3 · Random Forest calibrado **(elegido; especialidad: Red de atención (MIL))** · embudo, lógica O4 | 0,85 | 8/8 | 0 | 75,0% | 6,3% | 97,5% |
| O2 + O3 · Random Forest calibrado **(elegido; especialidad: Red de atención (MIL))** · embudo, lógica O4, sin O1 (sensibilidad, no pre-registrado) | 0,82 | 8/8 | 0 | 77,5% | 3,1% | 97,5% |
| Red de atención (MIL) · estudiante solo | 0,42 | 8/8 | 0 | 12,5% | 12,5% | 92,5% |
| Red de atención (MIL) · embudo, lógica D12 | 0,33 | 8/8 | 0 | 2,5% | 12,5% | 97,5% |
| Red de atención (MIL) · embudo, lógica O4 | 0,42 | 8/8 | 0 | 12,5% | 12,5% | 97,5% |
| Características de D19 · XGBoost · estudiante solo | 0,53 | 8/8 | 0 | 20,0% | 12,5% | 65,0% |
| Características de D19 · XGBoost · embudo, lógica D12 | 0,42 | 8/8 | 0 | 10,0% | 12,5% | 97,5% |
| Características de D19 · XGBoost · embudo, lógica O4 | 0,53 | 8/8 | 0 | 20,0% | 12,5% | 97,5% |

Errores en el gold:

- O2 + O3 · Random Forest calibrado (elegido; especialidad: Red de atención (MIL)) · estudiante solo: DER-004 (Regular → Revisión humana) · DER-007 (Preferente → Revisión humana) · DER-014 (Regular → Revisión humana; Dermatología → Traumatología) · DER-018 (Regular → Revisión humana) · DER-021 (Regular → Revisión humana) · DER-024 (Preferente → Revisión humana) · DER-028 (Regular → Revisión humana) · DER-033 (Regular → Revisión humana) · DER-036 (Preferente → Revisión humana; Otra → Gastroenterología) · DER-038 (Preferente → Revisión humana) · DER-042 (Preferente → Revisión humana) · DER-046 (Preferente → Urgente) · DER-047 (Regular → Revisión humana) · DER-052 (Regular → Revisión humana) · DER-057 (Regular → Revisión humana) · DER-058 (Regular → Revisión humana) · DER-059 (Regular → Revisión humana) · DER-065 (Preferente → Revisión humana) · DER-074 (Regular → Revisión humana) · DER-081 (Regular → Revisión humana) · DER-085 (Preferente → Revisión humana) · DER-087 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-103 (Preferente → Revisión humana) · DER-106 (Regular → Revisión humana; Cardiología → Otra) · DER-109 (Preferente → Revisión humana) · DER-113 (Regular → Revisión humana) · DER-114 (Regular → Revisión humana) · DER-117 (Regular → Revisión humana) · DER-119 (Regular → Revisión humana) · DER-120 (Preferente → Revisión humana)
- O2 + O3 · Random Forest calibrado (elegido; especialidad: Red de atención (MIL)) · embudo, lógica D12: DER-014 (Regular → Revisión humana) · DER-018 (Regular → Revisión humana) · DER-024 (Preferente → Revisión humana) · DER-046 (Preferente → Urgente) · DER-085 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-114 (Regular → Revisión humana)
- O2 + O3 · Random Forest calibrado (elegido; especialidad: Red de atención (MIL)) · embudo, lógica O4: DER-004 (Regular → Revisión humana) · DER-007 (Preferente → Revisión humana) · DER-014 (Regular → Revisión humana) · DER-018 (Regular → Revisión humana) · DER-021 (Regular → Revisión humana) · DER-024 (Preferente → Revisión humana) · DER-028 (Regular → Revisión humana) · DER-033 (Regular → Revisión humana) · DER-036 (Preferente → Revisión humana) · DER-038 (Preferente → Revisión humana) · DER-042 (Preferente → Revisión humana) · DER-046 (Preferente → Urgente) · DER-047 (Regular → Revisión humana) · DER-052 (Regular → Revisión humana) · DER-057 (Regular → Revisión humana) · DER-058 (Regular → Revisión humana) · DER-059 (Regular → Revisión humana) · DER-065 (Preferente → Revisión humana) · DER-074 (Regular → Revisión humana) · DER-081 (Regular → Revisión humana) · DER-085 (Preferente → Revisión humana) · DER-087 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-103 (Preferente → Revisión humana) · DER-106 (Regular → Revisión humana; Cardiología → Otra) · DER-109 (Preferente → Revisión humana) · DER-113 (Regular → Revisión humana) · DER-114 (Regular → Revisión humana) · DER-117 (Regular → Revisión humana) · DER-119 (Regular → Revisión humana) · DER-120 (Preferente → Revisión humana)
- O2 + O3 · Random Forest calibrado (elegido; especialidad: Red de atención (MIL)) · embudo, lógica O4, sin O1 (sensibilidad, no pre-registrado): DER-004 (Regular → Revisión humana) · DER-007 (Preferente → Revisión humana) · DER-014 (Regular → Revisión humana) · DER-018 (Regular → Revisión humana) · DER-021 (Regular → Revisión humana) · DER-024 (Preferente → Revisión humana) · DER-028 (Regular → Revisión humana) · DER-033 (Regular → Revisión humana) · DER-036 (Preferente → Revisión humana) · DER-038 (Preferente → Revisión humana) · DER-042 (Preferente → Revisión humana) · DER-046 (Preferente → Revisión humana) · DER-047 (Regular → Revisión humana) · DER-052 (Regular → Revisión humana) · DER-057 (Regular → Revisión humana) · DER-058 (Regular → Revisión humana) · DER-059 (Regular → Revisión humana) · DER-065 (Preferente → Revisión humana) · DER-074 (Regular → Revisión humana) · DER-081 (Regular → Revisión humana) · DER-085 (Preferente → Revisión humana) · DER-087 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-103 (Preferente → Revisión humana) · DER-106 (Regular → Revisión humana; Cardiología → Otra) · DER-109 (Preferente → Revisión humana) · DER-113 (Regular → Revisión humana) · DER-114 (Regular → Revisión humana) · DER-117 (Regular → Revisión humana) · DER-119 (Regular → Revisión humana) · DER-120 (Preferente → Revisión humana)
- Red de atención (MIL) · estudiante solo: DER-014 (Dermatología → Traumatología) · DER-024 (Preferente → Urgente) · DER-036 (Preferente → Urgente; Otra → Gastroenterología) · DER-038 (Preferente → Revisión humana) · DER-042 (Preferente → Revisión humana) · DER-046 (Preferente → Revisión humana) · DER-058 (Regular → Preferente) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-103 (Preferente → Revisión humana) · DER-106 (Cardiología → Otra) · DER-119 (Regular → Urgente)
- Red de atención (MIL) · embudo, lógica D12: DER-024 (Preferente → Urgente) · DER-036 (Preferente → Urgente) · DER-058 (Regular → Preferente) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-119 (Regular → Urgente)
- Red de atención (MIL) · embudo, lógica O4: DER-024 (Preferente → Urgente) · DER-036 (Preferente → Urgente) · DER-038 (Preferente → Revisión humana) · DER-042 (Preferente → Revisión humana) · DER-046 (Preferente → Revisión humana) · DER-058 (Regular → Preferente) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-103 (Preferente → Revisión humana) · DER-106 (Cardiología → Otra) · DER-119 (Regular → Urgente)
- Características de D19 · XGBoost · estudiante solo: DER-004 (Regular → Revisión humana) · DER-006 (Gastroenterología → Cardiología) · DER-007 (Gastroenterología → Salud mental) · DER-014 (Regular → Revisión humana; Dermatología → Gastroenterología) · DER-018 (Regular → Revisión humana; Otra → Dermatología) · DER-021 (Regular → Preferente; Salud mental → Dermatología) · DER-024 (Preferente → Urgente) · DER-028 (Regular → Preferente) · DER-036 (Preferente → Revisión humana; Otra → Gastroenterología) · DER-038 (Preferente → Urgente) · DER-046 (Preferente → Urgente) · DER-052 (Regular → Revisión humana; Otra → Cardiología) · DER-057 (Cardiología → Gastroenterología) · DER-058 (Regular → Preferente; Gastroenterología → Traumatología) · DER-059 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-085 (Salud mental → Gastroenterología) · DER-087 (Gastroenterología → Traumatología) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-103 (Salud mental → Traumatología) · DER-106 (Cardiología → Gastroenterología) · DER-114 (Regular → Revisión humana; Otra → Dermatología) · DER-119 (Regular → Revisión humana)
- Características de D19 · XGBoost · embudo, lógica D12: DER-014 (Regular → Revisión humana) · DER-018 (Regular → Revisión humana) · DER-021 (Regular → Preferente) · DER-024 (Preferente → Urgente) · DER-028 (Regular → Preferente) · DER-038 (Preferente → Urgente) · DER-046 (Preferente → Urgente) · DER-058 (Regular → Preferente) · DER-059 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Gastroenterología) · DER-114 (Regular → Revisión humana)
- Características de D19 · XGBoost · embudo, lógica O4: DER-004 (Regular → Revisión humana) · DER-014 (Regular → Revisión humana) · DER-018 (Regular → Revisión humana) · DER-021 (Regular → Preferente) · DER-024 (Preferente → Urgente) · DER-028 (Regular → Preferente) · DER-036 (Preferente → Revisión humana) · DER-038 (Preferente → Urgente) · DER-046 (Preferente → Urgente) · DER-052 (Regular → Revisión humana) · DER-058 (Regular → Preferente) · DER-059 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Gastroenterología) · DER-114 (Regular → Revisión humana) · DER-119 (Regular → Revisión humana)

## 3. Set v2 (208, se informa sin decidir)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 43,54 | 54/154 | 80 | 23,1% | 0,0% | 49,0% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,10 | 153/154 | 0 | 0,0% | 0,0% | 88,9% |
| O2 + O3 · Random Forest calibrado **(elegido; especialidad: Red de atención (MIL))** · estudiante solo | 0,30 | 154/154 | 0 | 27,4% | 5,0% | 94,7% |
| O2 + O3 · Random Forest calibrado **(elegido; especialidad: Red de atención (MIL))** · embudo, lógica D12 | 5,57 | 141/154 | 10 | 8,2% | 5,0% | 93,3% |
| O2 + O3 · Random Forest calibrado **(elegido; especialidad: Red de atención (MIL))** · embudo, lógica O4 | 0,30 | 154/154 | 0 | 27,4% | 5,0% | 93,3% |
| O2 + O3 · Random Forest calibrado **(elegido; especialidad: Red de atención (MIL))** · embudo, lógica O4, sin O1 (sensibilidad, no pre-registrado) | 0,36 | 154/154 | 0 | 33,2% | 5,0% | 90,4% |
| Red de atención (MIL) · estudiante solo | 0,14 | 154/154 | 0 | 7,7% | 10,0% | 94,7% |
| Red de atención (MIL) · embudo, lógica D12 | 0,11 | 154/154 | 0 | 2,9% | 10,0% | 94,7% |
| Red de atención (MIL) · embudo, lógica O4 | 0,14 | 154/154 | 0 | 7,7% | 10,0% | 94,7% |
| Características de D19 · XGBoost · estudiante solo | 3,15 | 141/154 | 4 | 5,3% | 5,0% | 65,4% |
| Características de D19 · XGBoost · embudo, lógica D12 | 4,77 | 137/154 | 7 | 1,9% | 5,0% | 72,1% |
| Características de D19 · XGBoost · embudo, lógica O4 | 3,15 | 141/154 | 4 | 5,3% | 5,0% | 72,1% |

## 4. Atención de la red: el fragmento que más pesó en la urgencia (gold)

- DER-004 (Regular): «Control posoperatorio de rodilla a los seis meses» (0,11)
- DER-006 (Urgente): «Vómitos con sangre y dolor abdominal intenso desde anoche.» (0,28)
- DER-007 (Preferente): «Dificultad progresiva para tragar alimentos sólidos desde hace seis semanas.» (0,39)
- DER-014 (Regular): «Derivación desde atención primaria. No tiene alergias conocidas a medicamentos.» (0,03)
- DER-015 (Urgente): «con sangrado y deformidad visible.» (0,21)
- DER-018 (Regular): «Se entregaron indicaciones generales y se explicó el motivo de la derivación. Evaluación de rinitis alérgica estacional» (0,04)
- DER-021 (Regular): «Control de depresión estable con tratamiento» (0,14)
- DER-024 (Preferente): «con bloqueo al caminar desde hace un mes tras una torsión» (0,40)
- DER-027 (Urgente): «Deposiciones negras y mareos desde hace dos días» (0,49)
- DER-028 (Regular): «Estrés laboral leve» (0,04)
- DER-033 (Regular): «con crema, sin brotes recientes.» (0,12)
- DER-036 (Preferente): «Bocio» (0,70)
- DER-038 (Preferente): «Mareos con zumbido en el oído izquierdo y pérdida progresiva de la audición» (0,50)
- DER-040 (Urgente): «con dolor torácico opresivo en reposo desde hace 2 horas, con sudoración y náuseas.» (0,20)
- DER-042 (Preferente): «Psoriasis extensa» (0,47)
- DER-046 (Preferente): «ecocardiograma solicitado.» (0,55)
- DER-047 (Regular): «Acné leve» (0,17)
- DER-050 (Urgente): «Refiere ideas de quitarse la vida» (0,51)
- DER-052 (Regular): «Control anual de colesterol elevado» (0,05)
- DER-057 (Regular): «Sin dolor de pecho ni falta de aire» (0,07)
- DER-058 (Regular): «Reflujo ocasional que mejora con la dieta» (0,66)
- DER-059 (Regular): «con hipertensión bien controlada, sin dolor torácico ni palpitaciones.» (0,06)
- DER-060 (Urgente): «con fiebre alta y ampollas en la boca que empeora desde hace un día.» (0,26)
- DER-065 (Preferente): «sin mejoría tras seis semanas de kinesiología.» (0,23)
- DER-074 (Regular): «Dolor de talón al caminar desde hace meses» (0,90)
- DER-081 (Regular): «mejora con reposo.» (0,24)
- DER-082 (Urgente): «Desmayo súbito esta mañana con palpitaciones intensas» (0,21)
- DER-085 (Preferente): «Crisis de angustia cada semana con temor a salir de casa.» (0,47)
- DER-087 (Preferente): «Dolor abdominal recurrente y baja de peso de 4 kg en dos meses» (0,28)
- DER-089 (Urgente): «Dolor lumbar con pérdida de fuerza en ambas piernas y dificultad para controlar la orina desde ayer.» (0,23)
- DER-096 (Preferente): «Dolor lumbar con irradiación a la pierna hace cinco semanas» (0,72)
- DER-100 (Preferente): «electrocardiograma con extrasístoles.» (0,59)
- DER-103 (Preferente): «Ánimo bajo» (0,33)
- DER-106 (Regular): «Derivación desde atención primaria.» (0,05)
- DER-109 (Preferente): «Lunar que cambió de color» (0,40)
- DER-113 (Regular): «Se entregaron indicaciones generales y se explicó el motivo de la derivación.» (0,05)
- DER-114 (Regular): «Consulta por miopía» (0,04)
- DER-117 (Regular): «Paciente en control en el centro de salud familiar desde hace varios años. Se entregaron indicaciones generales» (0,04)
- DER-119 (Regular): «Esguince de tobillo hace dos semanas» (0,43)
- DER-120 (Preferente): «Hipertensión» (0,35)
