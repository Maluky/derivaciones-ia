# D19 · PCA explicativo (biomed)

Ajustado con el embedding medio de los fragmentos de las 200 frases. Varianza explicada por los 10 componentes: 46.0%.

Correlación de Spearman de cada componente con las características con nombre, con la urgencia (U = 0, P = 1, R = 2) y con cada especialidad (1 si es esa). Fragmentos: los de una cláusula (n = 1) de las 200.


## PC1 · 10.7% de la varianza

- Correlaciones más fuertes: n_fragmentos -0.70; esp_Otra -0.51; s_regular_afirm -0.48; esp_Gastroenterología -0.34
- Valores altos: «Dolor de pecho opresivo» · «Dolor opresivo en el pecho» · «Dolor toracico opresivo»
- Valores bajos: «Derivación emitida por el equipo de atención primaria tras la evaluación en consulta.» · «Paciente en control en el centro de salud familiar desde hace varios años.» · «Se entrega copia de la interconsulta al paciente.»

## PC2 · 6.4% de la varianza

- Correlaciones más fuertes: urgencia (U→R) +0.48; margen_urgente_afirm -0.46; s_urgente_afirm -0.43; n_fragmentos -0.41
- Valores altos: «Control de artrosis de rodilla estable.» · «Control de psoriasis estable» · «Dolor de hombro sin mejoría tras ocho semanas de kinesiología.»
- Valores bajos: «Se conversó» · «con la persona» · «que no quiere seguir viviendo»

## PC3 · 5.7% de la varianza

- Correlaciones más fuertes: margen_urgente_afirm -0.41; esp_Cardiología -0.39; s_urgente_afirm -0.34; urgencia (U→R) +0.33
- Valores altos: «Control de hipertensión estable» · «Control de ansiedad estable» · «Control de psoriasis estable»
- Valores bajos: «Síncope precedido de palpitaciones rápidas ayer en la tarde.» · «Derivación emitida por el equipo de atención primaria tras la evaluación en consulta.» · «Fractura expuesta de antebrazo tras caída de altura.»

## PC4 · 4.4% de la varianza

- Correlaciones más fuertes: es Cardiología +0.61; esp_Cardiología +0.57; es Gastroenterología -0.35; es Traumatología -0.30
- Valores altos: «Hipertensión sin control pese a tres fármacos.» · «Hipertensión no controlada» · «Síncope precedido de palpitaciones rápidas ayer en la tarde.»
- Valores bajos: «Disfagia progresiva desde hace un mes.» · «que creció en los últimos meses» · «Dificultad progresiva para tragar sólidos.»

## PC5 · 3.7% de la varianza

- Correlaciones más fuertes: es Traumatología +0.39; frac_negados -0.39; esp_Traumatología +0.39; s_regular_afirm +0.28
- Valores altos: «Fractura expuesta de tibia» · «Control de artrosis de rodilla estable.» · «Dolor de rodilla persistente»
- Valores bajos: «Disfagia progresiva desde hace un mes.» · «que cambió de forma en los últimos meses.» · «Síncope precedido de palpitaciones rápidas ayer en la tarde.»

## PC6 · 3.5% de la varianza

- Correlaciones más fuertes: esp_Dermatología -0.43; es Dermatología -0.36; es Salud mental +0.34; esp_Salud mental +0.24
- Valores altos: «Consulta por antecedente familiar de cáncer de colon» · «Ideas de suicidio» · «Consulta por antecedente familiar de infarto»
- Valores bajos: «derivar a oftalmología.» · «ampollas en los labios» · «extendidas por la piel.»

## PC7 · 3.3% de la varianza

- Correlaciones más fuertes: frac_negados +0.34; es Gastroenterología -0.33; es Traumatología +0.28; s_urgente_negado +0.21
- Valores altos: «Dolor de hombro sin mejoría tras ocho semanas de kinesiología.» · «Dolor de rodilla persistente» · «Acné leve en la cara.»
- Valores bajos: «Sangre abundante en las deposiciones» · «Sangrado digestivo» · «Solicita colonoscopía de tamizaje.»

## PC8 · 2.8% de la varianza

- Correlaciones más fuertes: esp_Gastroenterología +0.37; esp_Otra +0.26; es Gastroenterología +0.25; n_fragmentos +0.19
- Valores altos: «Acné leve en la cara.» · «Consulta por antecedente familiar de cáncer de colon» · «Solicita colonoscopía de tamizaje.»
- Valores bajos: «que cambió de forma en los últimos meses.» · «que creció en los últimos meses» · «que mejora»

## PC9 · 2.8% de la varianza

- Correlaciones más fuertes: es Dermatología -0.37; s_preferente_afirm +0.34; esp_Dermatología -0.30; es Traumatología +0.26
- Valores altos: «Dificultad progresiva para tragar sólidos.» · «Hipertensión sin control pese a tres fármacos.» · «Disfagia progresiva desde hace un mes.»
- Valores bajos: «Acné leve en la cara.» · «Nevus» · «Lunar»

## PC10 · 2.6% de la varianza

- Correlaciones más fuertes: esp_Salud mental -0.28; es Otra -0.26; frac_negados +0.20; es Salud mental -0.19
- Valores altos: «Lumbago de tres meses» · «Solicita colonoscopía de tamizaje.» · «sin otros hallazgos relevantes para esta consulta.»
- Valores bajos: «Dificultad progresiva para tragar sólidos.» · «derivar a otorrinolaringología.» · «La persona prefiere ser contactada por el centro para coordinar la hora.»
