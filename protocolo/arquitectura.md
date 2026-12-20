# Arquitectura del sistema: problema 6

Consolida lo conversado después de `estrategia.md` y reemplaza su sección 3. Es un diseño: todavía no hay código. Cada componente entra al sistema **solo si mejora una métrica de la sección 4**. Lo que no la mejora queda documentado como experimento.

## 1. Principios

1. **Es un sistema, no un modelo.** Las capas tienen contratos y cada pieza se puede reemplazar sin tocar el resto.
2. **La seguridad la da la arquitectura.**
   - El piso de urgencia de la guía y la asimetría del embudo no dependen de que un modelo acierte.
   - Los modelos pueden subir la urgencia o pedir revisión. **Nunca bajarla.**
3. **Primero lo barato.** Las etapas van de menor a mayor costo. Cada una resuelve lo que puede con confianza y pasa el resto.
4. **Hay dos mundos.**
   - **Runtime:** navegador o CLI, sin MedGemma, sin servicios pagados.
   - **Fábrica:** fuera de línea, en la RTX 5090, con MedGemma 2. Ahí se entrenan, destilan y evalúan los modelos.
5. **Higiene de datos.**
   - El gold (40) nunca entra a un prompt generador ni al entrenamiento de la capa que se está evaluando.
   - Lo sintético se marca como tal.
   - Lo que sabemos de la estructura de la muestra se usa para evaluar, no como insumo (regla 4 de la exploración).
6. **La persona decide (R7).** El sistema propone, explica y dice por qué pide revisión. La decisión humana queda registrada y vuelve a la fábrica.

## 2. Vista general

```
┌──────────────────── RUNTIME (navegador vía Vercel, o CLI; sin MedGemma) ────────────────────┐
│ 1 PRIVACIDAD   ocultar datos (regex teléfono/correo/RUT + nombres) → guardia de envío         │
│                → registro de auditoría solo con texto oculto                                  │
│ 2 COMPRENSIÓN  extractores con un contrato común:                                             │
│                hallazgo · estado (afirmado/negado/incierto) · evolución · cifra ·             │
│                especialidad nombrada · tipo de solicitud · posición en el texto               │
│                (reglas | GLiNER2 ajustado | LLM opcional)                                     │
│ 3 DECISIÓN     cada decisor entrega una distribución sobre opciones cerradas:                 │
│                política de la guía · estudiante destilado (embedding + MLP) · NLI/GLiClass ·  │
│                LLM en modo decisión (opcional)                                                │
│ 4 EMBUDO       piso de la guía → umbrales asimétricos por costo → revisión humana             │
│ 5 SALIDA       especialidad · urgencia · explicación con cita verificada (≤ 30 palabras) ·    │
│                confianza · motivo de la revisión · hallazgos para el médico                   │
└───────────────────────────────────────────┬───────────────────────────────────────────────────┘
                                            │  la persona decide → decisión registrada
┌──────────────────── FÁBRICA (offline, RTX 5090) ◄───────────────────────────────────────────┐
│ 6 DATOS        gold 40 · copias 80 (consistencia) · sintético desde la guía · set de robustez │
│ 7 MAESTRO      MedGemma 2 + LoRA/SFT (Unsloth) → + GRPO con recompensas verificables         │
│ 8 ANÁLISIS     sondas por capa · enrutamiento de expertos (MoE) · poda de expertos           │
│ 9 ESTUDIANTES  destilación → embedding + MLP · GLiNER2 · exportados a ONNX/JSON              │
│ 10 EVALUACIÓN  costo · restricciones · ablación · invarianza · errores por tipo · versiones  │
└────────────────────────────────────────────────────────────────────────────────────────────┘
```

## 3. Componentes

### 3.1 Privacidad (núcleo, determinista)

- **Detección:** patrones amplios, con más formatos que los de la muestra.
  - Teléfono con y sin +56, con y sin espacios.
  - RUT con y sin puntos. **El dígito verificador no se valida**: en los datos todos son inválidos a propósito.
  - Correo con cualquier dominio.
  - Nombres después de «Paciente», más una lista de nombres y apellidos chilenos frecuentes.
- **Reemplazo:** marcas irreversibles numeradas por documento, como `[TELEFONO_1]`.
- **Guardia de envío:** nada sale hacia un modelo si después de ocultar queda algo con forma de identificador.
- **Prueba (CA2):** un test canario busca los 10 datos plantados y sus variantes en el registro de envíos y en `salida.csv`.

### 3.2 Comprensión: extracción no interpretativa

Todos los extractores usan el mismo **contrato**. El extractor por reglas siempre está disponible; los demás se comparan contra él (E8).

```json
{"hallazgo": "dolor torácico", "estado": "afirmado", "evolucion": "desde hace 2 horas",
 "cifra": null, "inicio": 37, "fin": 51, "fuente": "reglas|gliner2|llm"}
```

- **Reglas:** léxico en español, ampliado con sinónimos que propone el LLM y revisa una persona.
  - Negación con disparadores propios (no hay paquetes con reglas en español).
  - Los 10 alcances dudosos de la exploración llevan tratamiento explícito. «sin mejoría» y «no responde» se marcan como **falta de respuesta**, no como ausencia.
- **GLiNER2 ajustado:** extractor pequeño y entrenable, que corre en CPU.
- **LLM:** el mismo esquema JSON, y cada posición en el texto se valida contra el original.

### 3.3 Decisión: modelos de decisión

Cada decisor entrega **probabilidades sobre la lista cerrada**, no texto libre. Esa es la idea de los «modelos de decisión» llevada a modelos locales.

- **Política de la guía** sobre los hallazgos afirmados → **piso de urgencia**. Es determinista: probabilidad 1 si se cumple un criterio.
- **Estudiante destilado:** embedding chico más un MLP calibrado. Lo entrena el maestro (3.6). Corre en el navegador.
- **NLI o GLiClass:** cada criterio de la guía funciona como hipótesis. Es un voto extra sobre los criterios Urgentes.
- **LLM en modo decisión** (opcional en runtime): las probabilidades salen de los tokens de cada opción, no de la confianza que declara el modelo.

### 3.4 Embudo con prioridad en las urgencias

```
etapa 0  privacidad                                    costo ≈ 0
etapa 1  reglas + piso de la guía                       costo ≈ 0      → resuelve los casos claros
etapa 2  embedding + estudiante                         costo bajo     → resuelve si p ≥ umbral₂
etapa 3  LLM en modo decisión (si está disponible)      costo alto     → resuelve si p ≥ umbral₃ y no contradice el piso
etapa 4  revisión humana                                costo = minutos de médico
```

- **Umbrales asimétricos:**
  - Para **bajar** a Regular se exige mucha confianza.
  - Para **subir** a Urgente basta poca: el sobre-triage es barato.
- **Cómo se eligen:** dejando una afuera en las 40, con la restricción de recall de Urgente = 100% y al menor costo. Se validan en el set de robustez.
- **Si falla el LLM:** el embudo termina en la etapa 2 y lo que queda va a revisión humana, marcado como «respaldo» (CA4).

### 3.5 Salida y explicación

- **Explicación:** se arma con las citas verificadas, no la genera el LLM. Ejemplo: «Urgente: «deposiciones negras» + «hemoglobina baja» (guía U3)». Tiene 30 palabras o menos por construcción y se verifica en un test (CA3).
- **Confianza:** sale del acuerdo entre decisores y de la probabilidad calibrada, no de lo que el modelo dice de sí mismo.
- **Para el médico revisor:** los hallazgos, el motivo de la revisión y qué etapa la pidió.

### 3.6 Fábrica: maestro, refuerzo, análisis y destilación

**Maestro: MedGemma 2 + LoRA con Unsloth.**

- Primero **E4B**, que itera rápido; el **26B‑A4B** (MoE) solo si E4B no alcanza o para el análisis de expertos.
- Sobreajustar es aceptable **si se mide**: el maestro se evalúa dejando una plantilla afuera, y la brecha con su desempeño en entrenamiento se reporta.
- El LoRA no se puede pasar a otra red: está atado a las capas de MedGemma. **Lo que pasa al runtime es su conocimiento, por destilación.**

**Refuerzo con recompensas verificables (RLVR / GRPO, con Unsloth).** El problema tiene recompensas que se verifican en código, y varias **no necesitan etiquetas**:

| Recompensa | ¿Necesita etiqueta? | Qué enseña |
|---|---|---|
| −costo de la matriz (sección 4) | sí (gold, solo en entrenamiento) | La asimetría: perder un urgente cuesta 100 |
| Cita literal que existe en el texto | no | No inventar evidencia (CA3) |
| Formato y opción de la lista cerrada | no | Salida válida |
| ≤ 30 palabras, sin datos personales | no | CA2 y CA3 |
| Coherencia con el piso de la guía (nunca por debajo) | no | La regla de seguridad |
| −Brier sobre la probabilidad declarada | sí | Calibración (la idea de RLCD de Jev, hecha local) |

- Como las recompensas sin etiqueta no dependen del gold, **GRPO puede entrenar con las 80 copias y con el sintético**, y la recompensa de costo usa solo las etiquetadas de cada partición.
- **Riesgos:**
  - el modelo puede aprender a satisfacer la recompensa en vez de la tarea (*reward hacking*), por ejemplo mandando todo a revisión. Se controla con el costo de la revisión en la matriz;
  - con 40 etiquetas, el sobreajuste se mide igual que en el SFT.

**Análisis interno de MedGemma: neuronas y expertos.**

- **Sondas por capa:** se pasan el gold, el sintético y el set de robustez por el modelo, y en cada capa se entrena un clasificador lineal para urgencia, especialidad y **negación**.
  - Resultado útil: **en qué capa se codifica cada cosa**, que es la mejor capa para extraer embeddings para el estudiante.
- **Enrutamiento de expertos** (solo en 26B‑A4B; E4B no es MoE): se registra qué expertos se activan por token y por clase.
  - Pregunta: ¿hay expertos que se activan con el español clínico o con las alarmas?
- **Poda de expertos:** se quitan los expertos que casi no se usan con este dominio y se «cura» con destilación.
  - Da un MedGemma más chico para español médico, pero sigue siendo de miles de millones de parámetros: le sirve a la fábrica, no al navegador.
- **Cautela:** 120 textos que salen de 40 plantillas son un corpus mínimo y repetitivo para estadísticas de activación. El análisis se hace también sobre el sintético y el set de robustez, y sus conclusiones se marcan como exploratorias.

**Destilación al estudiante.**

- El maestro etiqueta, con probabilidades, las 120 y el corpus sintético generado **desde la guía y la lista de especialidades, nunca desde los textos del gold**.
- El estudiante, embedding más MLP, aprende a imitar esas probabilidades.
- Candidatos de embedding: estáticos destilados (Model2Vec, 5–30 MB, con vocabulario podado a español clínico), EmbeddingGemma y activaciones de MedGemma de la capa elegida por las sondas, este último solo como maestro.

## 4. Métricas y modelo de costos

### 4.1 Costo del error (matriz aprobada)

| Verdad \ Propuesta | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| **Urgente** | 0 | 20 | **100** | 1 |
| **Preferente** | 2 | 0 | 10 | 1 |
| **Regular** | 3 | 1 | 0 | 1 |

Se declara en el README y se hace un análisis de sensibilidad: ¿cambia la elección de sistema si 100 pasa a 50 o a 500?

### 4.2 Métricas, en orden de prioridad

1. **Restricciones:**
   - Urgente→Regular = 0;
   - recall de Urgente = 100% en las 40 y en el set de robustez, con su intervalo. Con 8 casos, 8/8 da Wilson [0,68; 1,00], y eso se dice.
2. **Costo esperado del error** por derivación.
3. **Carga y eficiencia:**
   - tasa de revisión humana;
   - tasa de sobre-triage;
   - cobertura automática por etapa.
4. **Especialidad:** macro-F1, más «urgente y bien dirigida» medida aparte.
5. **Calibración:** Brier, Decision Score de Artificial Analysis (50 × (1 + c − (p − c)²)) y curva de riesgo contra cobertura.
6. **Invarianza:** misma decisión ante paráfrasis, oraciones administrativas reordenadas y opciones reordenadas. La negación invertida debe **cambiar** la decisión.
7. **Consistencia:** misma respuesta en las 80 copias que en su plantilla.

### 4.3 Costo de cómputo (aparte del costo del error)

| Etapa | Recurso | Costo por derivación (a medir) |
|---|---|---|
| Reglas | CPU, µs | ≈ 0 |
| Embedding estático + MLP | CPU o navegador, ms | ≈ 0 |
| Embedding transformer (EmbeddingGemma) | CPU o GPU, ms | ≈ 0 local; o precio por millón de tokens si fuera una API |
| LLM local (MedGemma) | GPU, s | energía + latencia |
| LLM vía API | USD por token | precio × tokens (estimado) |
| Revisión humana | minutos de médico | el costo dominante en la realidad |

**Costo del sistema** = Σ (fracción que llega a cada etapa × costo de la etapa) + costo esperado del error. Se reporta con el costo de cómputo y el costo del error separados, más la curva que los cruza: cuánto error se evita por cada peso o minuto adicional.

## 5. Experimentos

Cada uno tiene una hipótesis y una regla para decidir si entra al sistema.

| # | Experimento | Entra al runtime si… |
|---|---|---|
| E1 | Regla ingenua vs. regla con negación vs. política de la guía | Siempre (base obligatoria); se reporta la mejora de cada paso |
| E2 | Embeddings: TF-IDF · estático destilado · EmbeddingGemma · activaciones de MedGemma (+ regresión logística o MLP, dejando una afuera) | Baja el costo sin romper las restricciones |
| E3 | SetFit con las 40 | Igual que E2 |
| E4 | Maestro: LoRA SFT en E4B vs. 26B; brecha entre entrenamiento y validación dejando una afuera | Es maestro, no entra al runtime; se elige el de menor costo en validación |
| E5 | GRPO con recompensas verificables sobre el mejor maestro | Mejora costo, calibración o citas válidas frente a E4 |
| E6 | Destilación al estudiante (sintético desde la guía) | El estudiante se acerca al maestro en costo con una fracción del cómputo |
| E7 | Sondas por capa, enrutamiento de expertos, poda de expertos | Análisis; alimenta E2 (qué capa usar) y la defensa |
| E8 | Extractor: reglas vs. GLiNER2 ajustado vs. LLM | Mejora el recall de hallazgos afirmados y negados en el set de robustez |
| E9 | Embudo: umbrales por costo; curva de riesgo contra cobertura | Siempre: es la orquestación |
| E10 | Invarianza y robustez (paráfrasis, negación invertida, datos personales variantes, vacíos, ambiguos) | Es una prueba, no un componente |

## 6. Datos

| Conjunto | Uso | Nunca |
|---|---|---|
| Gold 40 | Evaluación dejando una afuera; recompensa de costo en GRPO (solo dentro de cada partición) | En prompts de generación sintética |
| Copias 80 | Consistencia; recompensas sin etiqueta en GRPO | Como evidencia de generalización |
| Sintético desde la guía | Entrenar y destilar; ampliar el léxico | Mezclado con el gold ni reportado como gold |
| Set de robustez (propio) | Invarianza, negación, datos personales, vacíos y ambiguos; validación de umbrales | En entrenamiento |
| Decisiones humanas (Build Day) | Ciclo de aprendizaje: vuelven a la fábrica | — |

## 7. Entregables y estructura

```
solucion/
  runtime/            TypeScript: privacidad, extractor, política, embudo, explicación (una sola fuente)
    cli/              node → salida.csv, envios.jsonl
    web/              demo en Vercel: todo en el navegador, nada sale del equipo
  fabrica/            Python: LoRA/GRPO con Unsloth, sondas, destilación, exportación ONNX/JSON
  modelos/            estudiante exportado (< 50 MB, apto para el ZIP)
  evaluacion/         métricas, ablación, invarianza, errores por tipo
  resultados/         salida.csv · metricas.md · ablacion.md · envios.jsonl · tests
  README.md           decisiones, resultados, límites, privacidad, costo, uso de IA, horas
```

- **ZIP o repositorio:** para leer; el código no se ejecuta.
- **Demo:** URL de Vercel con nombre neutro (la revisión es ciega).
- **Paridad:** un test comprueba que la demo y la línea de comandos dan la misma salida.

## 8. Supuestos y pendientes

- **MedGemma 2 en Unsloth:** está por verificar que el 26B‑A4B (MoE) sea compatible con LoRA y GRPO en Unsloth. E4B debería serlo.
- **Arquitectura interna de MedGemma 2:** el número de expertos del 26B‑A4B y su configuración están por leer en la ficha del modelo antes de E7.
- **GLiNER2, GLiClass, SetFit, Model2Vec y EmbeddingGemma:** hay que confirmar las versiones disponibles y si aceptan español antes de E2, E3 y E8.
- **La matriz de costos es una propuesta nuestra:** se declara como tal y se acompaña con el análisis de sensibilidad.
