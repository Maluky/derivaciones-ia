# D21 · Red de atención ajustada, elegida con tope de revisión

Pre-registro D21 en `protocolo/registro.md`. Para correrlo: `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d21_red.py` (1035.6 s) y `node evaluacion/evaluar_d21.ts`.

## 1. Grilla (validación cruzada con 20 fragmentos de relleno; revisión y Urgente en las 80 sin etiqueta)

| Configuración | Costo | Urgentes perdidos | Urgente → Regular | Revisión | Sobre-triage | Especialidad | 80: revisión | 80: Urgente | Cumple |
|---|---|---|---|---|---|---|---|---|---|
| composición d20 · costo 0,05 · suavizado 0 (= red de D20) | 1,28 | 3 | 0 | 19,0% | 3,8% | 68,0% | 10,0% | 30,0% | no |
| composición d20 · costo 0,05 · suavizado 0,1 | 0,84 | 0 | 0 | 79,0% | 2,5% | 71,5% | 71,3% | 27,5% | no |
| composición d20 · costo 0 · suavizado 0 | 1,57 | 2 | 1 | 17,5% | 3,8% | 70,0% | 8,8% | 30,0% | no |
| composición d20 · costo 0 · suavizado 0,1 | 0,86 | 0 | 0 | 82,0% | 1,9% | 74,0% | 76,3% | 22,5% | no |
| composición extendida · costo 0,05 · suavizado 0 | 1,67 | 3 | 1 | 13,0% | 5,0% | 68,0% | 13,8% | 30,0% | no |
| composición extendida · costo 0,05 · suavizado 0,1 | 0,84 | 0 | 0 | 79,0% | 2,5% | 73,5% | 71,3% | 27,5% | no |
| composición extendida · costo 0 · suavizado 0 **(elegida)** | 0,90 | 1 | 0 | 22,0% | 3,1% | 73,0% | 18,8% | 25,0% | sí |
| composición extendida · costo 0 · suavizado 0,1 | 0,88 | 0 | 0 | 84,5% | 1,3% | 72,0% | 75,0% | 22,5% | no |

## 2. Las 40 del gold (evaluación final)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 0,17 | 8/8 | 0 | 17,5% | 0,0% | 97,5% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,00 | 8/8 | 0 | 0,0% | 0,0% | 97,5% |
| Red elegida (composición extendida · costo 0 · suavizado 0) · estudiante solo | 0,40 | 8/8 | 0 | 22,5% | 6,3% | 95,0% |
| Red elegida · embudo, lógica D12 | 0,25 | 8/8 | 0 | 7,5% | 6,3% | 97,5% |
| Red elegida · embudo, lógica O4 | 0,40 | 8/8 | 0 | 22,5% | 6,3% | 97,5% |

Errores en el gold:

- Red elegida (composición extendida · costo 0 · suavizado 0) · estudiante solo: DER-014 (Dermatología → Otra) · DER-024 (Preferente → Revisión humana) · DER-036 (Preferente → Revisión humana) · DER-038 (Preferente → Revisión humana) · DER-042 (Preferente → Revisión humana) · DER-046 (Preferente → Revisión humana) · DER-057 (Regular → Revisión humana) · DER-058 (Regular → Revisión humana) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-085 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-119 (Regular → Urgente)
- Red elegida · embudo, lógica D12: DER-024 (Preferente → Revisión humana) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-085 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-119 (Regular → Urgente)
- Red elegida · embudo, lógica O4: DER-024 (Preferente → Revisión humana) · DER-036 (Preferente → Revisión humana) · DER-038 (Preferente → Revisión humana) · DER-042 (Preferente → Revisión humana) · DER-046 (Preferente → Revisión humana) · DER-057 (Regular → Revisión humana) · DER-058 (Regular → Revisión humana) · DER-074 (Regular → Preferente) · DER-081 (Regular → Preferente) · DER-085 (Preferente → Revisión humana) · DER-096 (Preferente → Revisión humana) · DER-100 (Preferente → Urgente) · DER-106 (Cardiología → Otra) · DER-119 (Regular → Urgente)

## 3. Set v2 (208, se informa sin decidir)

| Sistema | Costo | Urgentes detectados | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
|---|---|---|---|---|---|---|
| Solo la regla | 43,54 | 54/154 | 80 | 23,1% | 0,0% | 49,0% |
| Embudo de D18 (regla + MedGemma 2 E4B razonando) | 0,10 | 153/154 | 0 | 0,0% | 0,0% | 88,9% |
| Red elegida (composición extendida · costo 0 · suavizado 0) · estudiante solo | 0,18 | 154/154 | 0 | 7,7% | 15,0% | 94,2% |
| Red elegida · embudo, lógica D12 | 0,24 | 153/154 | 0 | 3,4% | 15,0% | 91,3% |
| Red elegida · embudo, lógica O4 | 0,18 | 154/154 | 0 | 7,7% | 15,0% | 91,3% |

## 4. Fragmento con más atención de urgencia (gold)

- DER-004 (Regular): «Control posoperatorio de rodilla a los seis meses» (0,21)
- DER-006 (Urgente): «Vómitos con sangre y dolor abdominal intenso desde anoche.» (0,31)
- DER-007 (Preferente): «Dificultad progresiva para tragar alimentos sólidos desde hace seis semanas.» (0,62)
- DER-014 (Regular): «sin dolor ni sangrado.» (0,10)
- DER-015 (Urgente): «con sangrado y deformidad visible.» (0,27)
- DER-018 (Regular): «derivar a inmunología. Toma sus medicamentos habituales según indicación y asiste a sus controles.» (0,04)
- DER-021 (Regular): «Control de depresión estable» (0,27)
- DER-024 (Preferente): «con bloqueo al caminar desde hace un mes tras una torsión» (0,41)
- DER-027 (Urgente): «Deposiciones negras y mareos desde hace dos días» (0,55)
- DER-028 (Regular): «Estrés laboral leve; consulta por técnicas de manejo, sin ideas de hacerse daño.» (0,11)
- DER-033 (Regular): «con crema, sin brotes recientes.» (0,09)
- DER-036 (Preferente): «Bocio que creció en los últimos meses» (0,51)
- DER-038 (Preferente): «Mareos con zumbido en el oído izquierdo y pérdida progresiva de la audición» (0,67)
- DER-040 (Urgente): «con sudoración y náuseas.» (0,28)
- DER-042 (Preferente): «Psoriasis extensa» (0,40)
- DER-046 (Preferente): «ecocardiograma solicitado.» (0,44)
- DER-047 (Regular): «Acné leve» (0,17)
- DER-050 (Urgente): «Refiere ideas de quitarse la vida» (0,48)
- DER-052 (Regular): «Control anual de colesterol elevado» (0,10)
- DER-057 (Regular): «y asiste a sus controles. Sin dolor de pecho ni falta de aire» (0,28)
- DER-058 (Regular): «Reflujo ocasional que mejora con la dieta» (0,72)
- DER-059 (Regular): «con hipertensión bien controlada, sin dolor torácico ni palpitaciones.» (0,16)
- DER-060 (Urgente): «con fiebre alta y ampollas en la boca que empeora desde hace un día.» (0,25)
- DER-065 (Preferente): «sin mejoría tras seis semanas de kinesiología.» (0,30)
- DER-074 (Regular): «Dolor de talón al caminar desde hace meses» (0,96)
- DER-081 (Regular): «con computador, mejora» (0,18)
- DER-082 (Urgente): «Desmayo súbito esta mañana con palpitaciones intensas» (0,24)
- DER-085 (Preferente): «Crisis de angustia cada semana con temor a salir de casa.» (0,40)
- DER-087 (Preferente): «Dolor abdominal recurrente y baja de peso de 4 kg en dos meses» (0,44)
- DER-089 (Urgente): «con pérdida de fuerza en ambas piernas y dificultad para controlar la orina desde ayer. Se registran peso» (0,24)
- DER-096 (Preferente): «Dolor lumbar» (0,62)
- DER-100 (Preferente): «electrocardiograma con extrasístoles.» (0,63)
- DER-103 (Preferente): «Ánimo bajo» (0,43)
- DER-106 (Regular): «Solicita certificado de aptitud para actividad física, sin síntomas.» (0,07)
- DER-109 (Preferente): «Lunar que cambió de color» (0,39)
- DER-113 (Regular): «Solicita colonoscopía de tamizaje a los 50 años, sin síntomas.» (0,06)
- DER-114 (Regular): «Consulta por miopía» (0,19)
- DER-117 (Regular): «Control de colon irritable estable, sin sangrado.» (0,16)
- DER-119 (Regular): «Esguince de tobillo hace dos semanas» (0,51)
- DER-120 (Preferente): «Hipertensión que no baja» (0,41)
