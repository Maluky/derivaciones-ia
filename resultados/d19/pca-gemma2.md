# D19 · PCA explicativo (gemma2)

Ajustado con el embedding medio de los fragmentos de las 200 frases. Varianza explicada por los 10 componentes: 49.6%.

Correlación de Spearman de cada componente con las características con nombre, con la urgencia (U = 0, P = 1, R = 2) y con cada especialidad (1 si es esa). Fragmentos: los de una cláusula (n = 1) de las 200.


## PC1 · 12.2% de la varianza

- Correlaciones más fuertes: s_regular_afirm -0.59; urgencia (U→R) -0.51; s_urgente_afirm +0.45; n_fragmentos -0.39
- Valores altos: «Dolor opresivo en el pecho» · «Dolor de pecho opresivo» · «Dolor toracico opresivo»
- Valores bajos: «Se solicita evaluación por especialista según disponibilidad.» · «Derivación emitida por el equipo de atención primaria tras la evaluación en consulta.» · «Se solicita evaluación por el especialista según los criterios de la red.»

## PC2 · 7.6% de la varianza

- Correlaciones más fuertes: n_fragmentos +0.61; esp_Salud mental +0.42; margen_urgente_afirm +0.38; frac_negados -0.32
- Valores altos: «La persona prefiere ser contactada por el centro para coordinar la hora.» · «Se conversó» · «y puede asistir a una cita en horario de tarde.»
- Valores bajos: «Antecedentes quirúrgicos sin relevancia para esta consulta.» · «sin otros síntomas.» · «sin síntomas.»

## PC3 · 5.6% de la varianza

- Correlaciones más fuertes: esp_Cardiología -0.29; s_regular_afirm +0.25; s_preferente_afirm +0.25; margen_urgente_afirm -0.22
- Valores altos: «Control de ansiedad estable» · «Control de hipertensión estable» · «Control de diabetes estable»
- Valores bajos: «Antecedentes quirúrgicos sin relevancia para esta consulta.» · «Derivación emitida por el equipo de atención primaria tras la evaluación en consulta.» · «Se entrega copia de la interconsulta al paciente.»

## PC4 · 4.8% de la varianza

- Correlaciones más fuertes: frac_negados -0.48; s_urgente_afirm +0.34; s_urgente_negado -0.32; margen_urgente_afirm +0.32
- Valores altos: «Dolor torácico opresivo en reposo» · «Dolor opresivo en el pecho» · «Presión arterial»
- Valores bajos: «que cambió de forma en los últimos meses.» · «que limita la marcha desde hace dos meses.» · «Disfagia progresiva desde hace un mes.»

## PC5 · 4.2% de la varianza

- Correlaciones más fuertes: frac_negados +0.60; s_urgente_negado +0.57; es Cardiología +0.32; es Salud mental +0.24
- Valores altos: «No tiene alergias conocidas a medicamentos.» · «Hipertensión sin control pese a tres fármacos.» · «sin síntomas.»
- Valores bajos: «Disfagia progresiva desde hace un mes.» · «que creció en los últimos meses» · «que cambió de forma en los últimos meses.»

## PC6 · 3.3% de la varianza

- Correlaciones más fuertes: esp_Cardiología +0.32; s_preferente_afirm +0.31; esp_Traumatología +0.29; es Gastroenterología -0.26
- Valores altos: «Se adjuntan los exámenes de laboratorio recientes» · «Hipertensión sin control pese a tres fármacos.» · «Síncope precedido de palpitaciones rápidas ayer en la tarde.»
- Valores bajos: «Ideas de suicidio» · «que no quiere seguir viviendo» · «Ideación suicida»

## PC7 · 3.2% de la varianza

- Correlaciones más fuertes: esp_Dermatología +0.39; esp_Gastroenterología -0.31; es Dermatología +0.28; es Gastroenterología -0.25
- Valores altos: «Ideación suicida» · «Ideas de suicidio» · «y ya pensó cómo hacerlo.»
- Valores bajos: «Paciente en control en el centro de salud familiar desde hace varios años.» · «Disfagia progresiva desde hace un mes.» · «con dolor abdominal.»

## PC8 · 3.0% de la varianza

- Correlaciones más fuertes: esp_Dermatología -0.42; es Dermatología -0.31; urgencia (U→R) -0.28; s_preferente_afirm +0.22
- Valores altos: «Hipertensión sin control pese a tres fármacos.» · «y sintió el corazón muy acelerado antes de caer.» · «que limita la marcha desde hace dos meses.»
- Valores bajos: «Acné leve en la cara.» · «Nevus» · «con crema.»

## PC9 · 2.9% de la varianza

- Correlaciones más fuertes: es Traumatología +0.44; es Gastroenterología -0.39; esp_Traumatología +0.31; esp_Gastroenterología -0.16
- Valores altos: «Dolor de hombro sin mejoría tras ocho semanas de kinesiología.» · «Dolor de rodilla persistente» · «Dolor de cadera»
- Valores bajos: «Solicita colonoscopía de tamizaje.» · «con vómitos desde la mañana.» · «Sangrado digestivo»

## PC10 · 2.7% de la varianza

- Correlaciones más fuertes: es Traumatología -0.38; es Cardiología +0.26; esp_Traumatología -0.22; margen_urgente_afirm -0.20
- Valores altos: «Síncope precedido de palpitaciones rápidas ayer en la tarde.» · «La persona prefiere ser contactada por el centro para coordinar la hora.» · «Control de ansiedad estable»
- Valores bajos: «Fractura expuesta de tibia» · «con su familia» · «con herida en la pierna»
