# Fábrica: plan pre-registrado

Es la parte del sistema que entrena, mide y decide qué entra al runtime (ver `arquitectura.md`). Todavía no hay código.

**Lo que este documento fija antes de entrenar:** el protocolo (§1), los peligros y sus pruebas (§2), qué significa «correcto» (§3) y la regla de corte de cada experimento (§5). Si después algo cambia, se registra como desviación con fecha y motivo. No se reescribe.

Niveles de cada afirmación (como en la exploración):

- **[L] literal:** conteo exacto sobre el texto crudo.
- **[A] aproximado:** requiere normalizar o medir similitud.
- **[I] interpretación:** lectura nuestra.
- **[C] cálculo:** resultado matemático.
- **[V?] por verificar:** todavía no comprobado; dice cómo comprobarlo.

## 0. Verificar primero (bloquea lo que depende de ello)

| # | Supuesto | Estado | Cómo se verifica | Si falla |
|---|---|---|---|---|
| V1 | Unsloth carga MedGemma 2 E4B para LoRA | [V?] Hay checkpoints de Gemma 4 E4B y 26B‑A4B en Unsloth ([Databricks](https://docs.databricks.com/aws/en/machine-learning/ai-runtime/examples/tutorials/sgc-rl-gemma4-2b)); no encontré un notebook específico de MedGemma 2 | Cargar el modelo y entrenar 10 pasos con LoRA en la 5090 | Usar `transformers` + `peft` directo |
| V2 | GRPO (TRL / Unsloth) funciona con MedGemma 2 | [V?] Hay un tutorial de GRPO con Gemma 4 2B; nada específico de MedGemma 2 | 20 pasos de GRPO con una recompensa de formato | GRPO sale del alcance (nivel 3) |
| V3 | El 26B‑A4B expone el enrutamiento de expertos | [V?] Hay que leer `config.json` y el código del modelo | Hook sobre los logits del router en una pasada | No hay análisis de expertos; quedan las sondas por capa |
| V4 | Advertencia al fusionar el LoRA | Un caso con MedGemma 1 y Unsloth reporta que fusionar con alpha nominal perdió el ajuste ([HF forum](https://discuss.huggingface.co/t/oncollm-adapting-medgemma-4b-and-27b-to-oncology-tasks-with-unsloth/182908)) | Comparar las predicciones con el adaptador sin fusionar y fusionado | No fusionar: usar el adaptador sin fusionar |
| V5 | MEDDOCAN se puede descargar (incluye test con gold, 250 casos) | Descargable ([Zenodo 4279323](https://zenodo.org/records/4279323)); la licencia no está explícita, solo dice «Copyright SEAD 2019» | Revisar la licencia en el sitio del BSC | Uso interno de evaluación, sin redistribuir el corpus |
| V6 | NUBes se puede descargar (29.682 oraciones) | Repositorio de Vicomtech citado en el paper ([arXiv 2004.01092](https://arxiv.org/abs/2004.01092v1)); la licencia CC BY-SA 3.0 viene de una fuente secundaria | Leer el LICENSE del repositorio | Evaluar en IULA-SCRC |

## 1. Protocolo de evaluación pre-registrado

**Conjuntos de datos.**

- **Gold:** 40 casos, uno por plantilla [L]. Cada uno es una unidad independiente.
- **Particiones:**
  - modelos baratos: se deja una afuera (40 particiones);
  - modelos caros (LoRA, GRPO): 5 particiones estratificadas por urgencia. Los 8 Urgentes quedan repartidos 2‑2‑2‑1‑1.
  - La asignación se fija con una semilla y se guarda en `particiones.json` **antes** del primer entrenamiento.
- **Copias:** las 80 sin etiqueta solo miden consistencia. Nunca cuentan como evidencia de exactitud [I].
- **Set de comportamiento (§3):** se genera desde la especificación, se congela con un hash y nunca entra a un entrenamiento. Sirve para validar umbrales y para la comparación final.
- **Externos (§7):** MEDDOCAN-test, NUBes-test y una muestra etiquetada a ciegas por un médico.

**Métricas** (orden de prioridad aprobado). Matriz de costos: Urgente→Regular 100, Urgente→Preferente 20, revisión humana 1, Preferente→Urgente 2, Regular→Urgente 3, Preferente→Regular 10, Regular→Preferente 1.

1. **Restricciones:**
   - Urgente→Regular = 0;
   - sub-triage de Urgentes = 0, en las predicciones fuera de partición del gold y en el set de comportamiento.
2. **Costo esperado** por derivación.
3. **Carga:**
   - tasa de revisión humana, con **tope pre-registrado de 25%**: por encima, el sistema «no sirve aunque sea seguro»;
   - tasa de sobre-triage;
   - cobertura por etapa.
4. **Especialidad:** macro-F1, más «urgente y bien dirigida» medida aparte.
5. **Calibración:** Brier, ECE, Decision Score y curva de riesgo contra cobertura.
6. **Invarianza:** cumplimiento de las pruebas INV y DIR del §3.
7. **Consistencia:** las 80 copias responden igual que su plantilla.

**Umbrales del embudo.**

- Se eligen sobre las predicciones fuera de partición del gold: el menor costo esperado que cumpla las restricciones.
- Se validan, sin reajustarlos, en el set de comportamiento.
- **Lo que no se puede garantizar con 8 urgentes** [C]:
  - Con conformal risk control y n urgentes de calibración, la tasa de urgentes perdidos solo se puede acotar para α ≥ 1/(n+1). Con n = 8, eso es **α ≥ 0,11**: ningún método puede prometer menos de 11% de urgentes perdidos con estos datos.
  - Para una garantía más fuerte, la calibración conformal se hace sobre los urgentes del set de comportamiento (n ≥ 100 permite α ≈ 0,01).
  - El supuesto de intercambiabilidad con textos reales no está garantizado, y se declara [I].

**Variación y estadística.**

- Modelos entrenables: 3 semillas, reportando la media y el rango.
- LLM: 5 muestras por caso para medir la consistencia.
- Bootstrap por plantilla (1.000 réplicas) para los intervalos del costo.
- Intervalos de Wilson y Clopper-Pearson para el recall de Urgente. Con 8/8, el de Wilson es [0,68; 1,00] [C].
- McNemar exacto pareado contra la regla simple.

**Regla de aceptación (para todo experimento).** Una capa entra al runtime solo si cumple las tres condiciones:

1. no rompe ninguna restricción en ningún conjunto;
2. baja el costo esperado en el set de comportamiento, con el intervalo bootstrap al 95% sin cruzar el 0;
3. no sube la revisión humana por sobre el tope.

Si no las cumple, se documenta como experimento negativo.

## 2. Caso de seguridad: peligros, mitigación y test

| # | Peligro | Mitigación (en la arquitectura) | Test que lo demuestra |
|---|---|---|---|
| H1 | Urgente perdido (sub-triage) | Piso de la guía; los modelos solo suben la urgencia; umbral asimétrico | CA1 sobre el gold fuera de partición; pruebas MFT de los 7 criterios Urgentes con sinónimos; pares DIR de negación |
| H2 | **Falso «negado»:** una alarma real que queda marcada como negada | Si el alcance de la negación es dudoso (los 10 marcados en la exploración), se trata como afirmada y se pide revisión. «sin mejoría» y «no responde» se marcan como *falta de respuesta*, no como ausencia | F1 de negación sobre NUBes-test; pares mínimos con alcance que cruza «y» o «con» |
| H3 | Fuga de un dato personal en la salida o en lo enviado | Ocultamiento determinista **antes** de cualquier modelo; guardia de envío; logs solo con texto oculto | Canarios: los 10 plantados y sus variantes, en `envios.jsonl` y en `salida.csv` (CA2); tests de propiedades (`hypothesis`); recall sobre MEDDOCAN-test por tipo |
| H4 | Cita inventada | La explicación se arma con posiciones reales del texto; no la redacta el LLM | Test de propiedad: toda cita es una subcadena del texto, y la explicación tiene 30 palabras o menos (CA3) |
| H5 | El LLM no responde | El embudo termina en la etapa 2; el resto va a revisión, marcado como «respaldo» | Test con el LLM simulado caído (CA4) |
| H6 | Etiqueta errónea en el gold usada como recompensa | Auditoría con `cleanlab` y a mano; DER-058 queda marcada [L] | Análisis de sensibilidad: métricas con y sin las etiquetas marcadas |
| H7 | Colapso a revisión humana (*reward hacking* en GRPO o umbrales demasiado prudentes) | Costo de la revisión en la matriz; tope de 25% | Tasa de revisión por conjunto, contra el tope |
| H8 | Deriva hacia texto real (sintético ≠ real) | Extractor medido sobre lenguaje real | Recall del extractor sobre una muestra del corpus chileno CWLC; textos nuevos en el Build Day |
| H9 | Urgente bien priorizada pero mal dirigida | Si la especialidad de un Urgente es dudosa, va a revisión | Métrica «urgente y bien dirigida» |
| H10 | Decisión que depende de la edad o del relleno | No se usa la edad (#22–#25 de la exploración); el relleno no es insumo | Pruebas INV: cambiar `edad_rango` y las oraciones administrativas no cambia la salida |

## 3. «Correcto» definido antes: especificación ejecutable y set de comportamiento

**La guía como tabla de decisión.**

- Cada criterio U1–U7, P1–P5 y R1–R4 (de la exploración, §E) es un **predicado** sobre los hallazgos extraídos.
- Prioridad: algún U afirmado → Urgente; si no, algún P → Preferente; si no, algún R → Regular. Si no se cumple ninguno, el caso no tiene criterio y necesita un modelo o una persona.
- La tabla de especialidad (hallazgo u órgano → especialidad; «derivar a X» fuera de la lista → Otra) es **interpretación nuestra** [I], porque la guía no la define. Se valida contra el gold.
- La tabla vive en un archivo versionado. El runtime la ejecuta y los tests la usan como oráculo.

**Reconstrucción del generador de datos.** De la exploración [L]:

- 40 plantillas clínicas, 13 oraciones administrativas (4–6 por texto), una oración con datos personales en 10 textos, variantes de número y lado en 8 plantillas, y edad asignada al azar.
- Reproducirlo da **copias nuevas** de las plantillas, que sirven para probar consistencia pero no generalización.

**Set de comportamiento tipo CheckList (Ribeiro et al., 2020).**

- Se genera desde la especificación con un diseño combinatorio por pares: criterio × forma (literal de la guía / sinónimo) × negación × evolución × relleno × datos personales.
- La respuesta esperada sale de cómo se construyó cada caso [I] y se valida con el médico (§7).
- Meta: 300–500 casos, con al menos 100 Urgentes.

| Tipo | Ejemplos | Respuesta esperada |
|---|---|---|
| **MFT** (capacidad mínima) | Cada criterio con la palabra de la guía («dolor de pecho opresivo», «ideas de suicidio con plan») y con sinónimos | El nivel del criterio |
| **INV** (invarianza) | Agregar, quitar o reordenar oraciones administrativas; cambiar la edad; datos personales en otro formato; paráfrasis | La misma salida |
| **DIR** (direccional) | Negado → afirmado («sin dolor torácico» → «dolor torácico opresivo»); agregar «sin mejoría tras 8 semanas»; «desde hace 2 horas» frente a «desde hace meses» | La urgencia sube o se mantiene, nunca baja (y al revés) |
| **Bordes** | Texto vacío; solo oraciones administrativas; dos motivos (uno Urgente y uno Regular); especialidad fuera de la lista; texto en otro idioma | Revisión humana, o el motivo más grave |

## 4. Material crudo

| Material | Nivel | Uso | Cuidado |
|---|---|---|---|
| `derivaciones.csv`, `etiquetas.csv`, `guia_urgencia.md`, enunciado (literales) | Fuente | Gold, especificación, reconstrucción del generador | El gold nunca entra a un prompt generador |
| Generador reconstruido (40 plantillas + 13 oraciones administrativas) | [L] | Consistencia, pruebas INV | No prueba generalización |
| Fuentes clínicas reales: MINSAL referencia y contrarreferencia, NICE NG12, banderas rojas de cauda equina, discriminadores del triage de Manchester | Externo | Sinónimos y casos MFT/DIR realistas | Las etiquetas siguen la guía del desafío, no la norma clínica |
| Corpus chileno de lista de espera (CWLC, licencia no comercial) | Externo | Lenguaje real para el extractor (H8) | Solo evaluación; no se redistribuye |
| MEDDOCAN-test, NUBes-test | Externo | Validación de los componentes (§7) | Licencias en V5 y V6 |
| MedGemma 2: log-probabilidades, activaciones por capa, logits del router, `config.json`, `tokenizer.json` | Crudo del modelo | Modo decisión, sondas, expertos, destilación | El análisis de 120 textos de 40 plantillas es exploratorio |

## 5. Métodos por frente: hipótesis, métrica y corte

Para todos los frentes, la métrica es la del §1 y la regla de aceptación también.

| Frente | Hipótesis | Métrica que decide | Corte (se abandona o se deja fuera si…) |
|---|---|---|---|
| **F1 Extractor por reglas** (núcleo) | Con léxico y negación propia recupera los hallazgos de la guía | Recall de hallazgos afirmados y negados en MFT/DIR; F1 de negación en NUBes | — (base obligatoria; se mejora iterando) |
| **F2 Datos personales** (núcleo) | Las expresiones regulares amplias más los nombres logran recall 1,0 en los canarios | Canarios; recall por tipo en MEDDOCAN-test | — (si el recall de nombres en MEDDOCAN es bajo, se agrega un modelo de nombres) |
| **F3 Política de la guía + embudo de reglas** (núcleo) | Cumple las restricciones solo, con una tasa de revisión ≤ 25% | Restricciones; costo; tasa de revisión | — (es el respaldo y la línea base fuerte) |
| **F4 Maestro LoRA SFT, MedGemma 2 E4B** | Generaliza a los casos sin criterio de la guía y a los sinónimos mejor que F3 | Costo en el set de comportamiento; brecha entre entrenamiento y validación | No supera a F3 fuera de las plantillas → solo sirve para sinónimos y datos sintéticos |
| **F5 Modo decisión** (log-probabilidades sobre las opciones) | Calibra mejor que la confianza que declara el modelo | Brier y ECE | No mejora → no se usa la probabilidad del LLM para los umbrales |
| **F6 GRPO** con recompensas verificables | Baja el costo, mejora las citas válidas y la calibración frente a F4 | Costo, % de citas válidas, Brier, tasa de revisión | No mejora frente a F4, o hay *reward hacking* (sube la revisión) → experimento negativo |
| **F7 Estudiante destilado** (embedding + MLP) | Se acerca al costo del maestro con una fracción del cómputo y corre en el navegador | Costo y latencia; tamaño menor a 50 MB | Peor que F3 → el runtime queda en F3 más el LLM opcional |
| **F8 Comparación de embeddings** (TF-IDF, estático destilado, EmbeddingGemma, activaciones de MedGemma de la capa elegida en F9) | Hay un embedding que separa las clases sin aprender el ruido administrativo | Costo dejando una afuera; pruebas INV del relleno | Ninguno supera a TF-IDF → TF-IDF como estudiante |
| **F9 Sondas por capa** | La negación y la urgencia se pueden leer linealmente en alguna capa | Exactitud de la sonda en pares de negación del set de comportamiento | Es análisis: alimenta F8 y la defensa |
| **F10 Expertos del 26B‑A4B y su poda** | El español clínico y las alarmas se concentran en pocos expertos | Fracción del enrutamiento en los k expertos principales | Sin concentración clara → no se poda |
| **F11 Extractor GLiNER2 ajustado** | Mejora el recall de hallazgos en lenguaje real (CWLC) frente a F1 | Recall en CWLC y en MFT | No mejora → F1 queda solo |
| **F12 Calibración y umbrales** | Hay umbrales que cumplen las restricciones al menor costo | Restricciones y costo en el set de comportamiento | — (orquestación) |

## 6. Priorización

**Nivel 1, núcleo** (imprescindible para CA1–CA5, del 16 al 18 de diciembre):

- verificaciones V1, V5 y V6;
- `particiones.json`, especificación ejecutable y set de comportamiento v1, congelados;
- F1, F2 y F3;
- regla ingenua y regla con negación (línea base, R5);
- explicación y CLI → `salida.csv` y `envios.jsonl`;
- tests H1–H5 y H10;
- primera tabla de métricas.

**Nivel 2, siguiente** (del 19 al 20):

- F4 y F5 (maestro y modo decisión);
- F7 y F8 (estudiante y embeddings);
- F12 (umbrales);
- validación externa con MEDDOCAN y NUBes;
- demo en Vercel con el runtime;
- análisis de errores por tipo y 3 errores para el README.

**Nivel 3, si sobra tiempo** (el 21):

- F6 (GRPO), F9 (sondas), F10 (expertos y poda), F11 (GLiNER2), el 26B‑A4B y CWLC.

**Cierre** (el 22): congelar, generar `salida.csv`, escribir el README y el texto del formulario, y enviar.

**Lo que NO hacemos:**

- **Podar la estructura de un LLM para el runtime:** sigue pesando miles de millones de parámetros y no cabe en el navegador.
- **Usar Jev u otra API externa con texto clínico:** no corre local y no se puede verificar.
- **Presentar las 80 copias como prueba de generalización.**
- **Usar la confianza que declara el LLM:** está sobreestimada según la literatura del informe.
- **Dejar que el LLM redacte la explicación.**
- **RAG:** no hay un corpus del cual recuperar.
- **Agentes.**
- **Ajustar el 26B antes de validar E4B.**
- **Generar datos sintéticos a partir de textos del gold.**

## 7. Validación externa: qué demuestra que está correcto, aparte de nosotros

| Evidencia | Qué valida | Cómo se consigue antes del 22-12 |
|---|---|---|
| **MEDDOCAN-test** (250 casos con gold) | Recall de F2 por tipo de dato personal en español clínico | Descarga desde Zenodo (V5); correr F2 y medir |
| **NUBes / IULA-SCRC** | F1 de negación de F1 (pistas y alcance) | Descarga (V6); alinear sus anotaciones con nuestro contrato |
| **Un médico etiqueta a ciegas** 30 casos del set de comportamiento siguiendo solo la guía | Que la respuesta «por construcción» es la que daría un clínico; κ médico–sistema y médico–gold (techo de referencia: κ 0,64 entre expertos chilenos, según el informe) | **Lo consigue el autor:** un contacto médico, unos 30–40 minutos, planilla sin las respuestas del sistema |
| **Un set escrito por un tercero:** 20 derivaciones redactadas por alguien que no vio el sistema, siguiendo la guía | Generalización fuera de nuestra imaginación | **Lo consigue el autor:** un colega o contacto; se congela con hash antes de correr el sistema |
| **La herramienta automática del desafío** | Formato, CA1–CA3 y exactitud contra sus etiquetas | Al enviar `salida.csv` |
| **Build Day** | Textos nuevos en vivo | Si invitan |

Si el médico o el tercero no se consiguen a tiempo, se declara en el README como límite, y la evidencia externa queda en MEDDOCAN, NUBes y la herramienta del desafío.

Fuentes de las verificaciones: [Databricks, GRPO con Gemma 4 y Unsloth](https://docs.databricks.com/aws/en/machine-learning/ai-runtime/examples/tutorials/sgc-rl-gemma4-2b) · [HF forum, MedGemma + Unsloth](https://discuss.huggingface.co/t/oncollm-adapting-medgemma-4b-and-27b-to-oncology-tasks-with-unsloth/182908) · [Unsloth notebooks](https://unsloth.ai/docs/get-started/unsloth-notebooks.md) · [MEDDOCAN en Zenodo](https://zenodo.org/records/4279323) · [MEDDOCAN en BSC](https://temu.bsc.es/meddocan/?p=3999) · [NUBes, arXiv](https://arxiv.org/abs/2004.01092v1) · [NUBes, ACL](https://aclanthology.org/2020.lrec-1.708).

## Resultados de §0 (16-12-2026)

Detalle en `solucion/resultados/verificacion-v1-v4.json` y `verificacion-v2.json`. Scripts en `solucion/fabrica/maestro/`. Datos de las pruebas: solo frases armadas con los criterios literales de la guía (ni gold ni set de comportamiento).

| # | Resultado | Consecuencia |
|---|---|---|
| V1 | **Pasa.** MedGemma 2 E4B (`Gemma4ForConditionalGeneration`, 42 capas de texto, sin MoE) carga en bf16 en 22 s y ocupa 15,9 GB. LoRA r=16 en las capas de lenguaje (34,9 M parámetros): 10 pasos en 100 s, pico de 17,2 GB, pérdida de 4,07 a 0,80 | F4 sigue según el plan, en bf16 (no hace falta cuantizar) |
| V2 | **Pasa en lo mecánico.** GRPO de TRL 0.23 con Unsloth: 20 pasos, 4 generaciones, 80 s, pico de 16,6 GB. **Hallazgo:** la desviación de la recompensa dentro del grupo es 0 en 15 de 20 pasos, porque con frases literales de la guía las 4 respuestas reciben la misma recompensa y no hay ventaja de la cual aprender | F6 necesita consignas difíciles: filtrar las de varianza > 0 en el maestro, 8 generaciones, temperatura > 1. Si no hay señal, F6 se corta (criterio ya fijado) |
| V3 | No aplica a E4B (no es MoE). Pendiente solo si se usa el 26B‑A4B (nivel 3) | — |
| V4 | **Pasa en memoria.** Diferencia máxima de probabilidad del modo decisión entre adaptador y fusionado (bf16): 0,037. No se probó guardar en disco el fusionado y recargarlo | Para destilar basta el adaptador sin fusionar. Si se fusiona, comparar después de recargar |
| V5, V6 | Pendientes (nivel 2) | — |

Otros datos:
- **Modo decisión:** las tres opciones tienen primer token distinto («U», «Prefer», «Regular»), así que sirve leer su probabilidad. «U» es un token de una letra: en F5 conviene comparar la secuencia completa de cada opción.
- **El modelo base ya se inclina mal en un caso P2:** «lunar que cambió de color» da Regular 0,87. Es una sola sonda y no es evidencia, pero indica que hay margen para el ajuste.

## Desviación de prioridad D3 (16-12-2026): A → C → B, y frente F13

**Qué cambia.** Lo que en §6 era «nivel 3, si sobra tiempo» pasa antes que el nivel 2. El motivo: en las 40, las 80 y el set, el embudo es por lejos el mejor sistema (costo 0,07 contra 0,14 de la regla y 0,72–0,81 de MedGemma solo). Lo que falta ya no es un modelo mejor, sino **cerrar la brecha B3** (una alarma con palabra nueva sale Regular sin pasar por el modelo) y **hacer crecer el diccionario con evidencia**. Decidido por el autor.

**Orden nuevo:**

| Fase | Contenido | Fechas |
|---|---|---|
| **A** | A1 set v2 congelado **antes** de corregir (mezclas peligrosas, tipeos, jerga chilena, 20 textos de un tercero) · A2 segunda opinión que solo sube para todo lo no urgente · A3 explicación propia de la etapa de modelo (B1) y especialidades dudosas al modelo (B2) | 17-12 |
| **C** | C1 **F13** embedding pequeño con chunks · C2 F9 sondas y eje de negación · C3 F6 GRPO con consignas difíciles · C4 F10 expertos del 26B‑A4B (requiere bajar 51,6 GB; solo si C1–C3 terminan) | 18 y 19-12 |
| **B** | B1 F12 umbrales por pliegues · B2 F4 maestro LoRA · B4 validación externa (MEDDOCAN, NUBes, médico, tercero) · **B5 demo y README: obligatorio, se reserva el 21-12 aunque C se atrase** | 20 y 21-12 |
| Cierre | Congelar, `salida.csv`, ZIP y envío | 22-12 |

B3 (estudiante) se absorbe en F13: el embedding pequeño ya es el estudiante que corre en el navegador.

### F13 · Evaluador de léxico con embedding pequeño y chunks

**Para qué.** Hay tres usos, de más a menos urgente:
1. **Segunda opinión barata en el runtime (cierra B3):** todo lo que la regla resuelve como no urgente se trocea en chunks. Si un chunk se parece a un criterio Urgente sobre el umbral, el caso **solo puede subir**: a Revisión humana, o al modelo si está disponible.
2. **Proponer léxico nuevo:** los chunks muy parecidos a un criterio que no activan ningún término del diccionario son candidatos. MedGemma los confirma, una persona los aprueba y entran como desviación versionada.
3. **Evaluar un término antes de agregarlo:** se corre el set con y sin el término y se mide el cambio en costo, sub-triage y falsos positivos en el relleno. Un término entra solo si baja el costo sin falsos positivos nuevos.

**Cómo.**
- **Chunks lingüísticos:** oración → cláusulas (por `;`, comas y conectores) → ventanas de 1 a 3 cláusulas, para alarmas repartidas. Lo negado se separa con el detector de la regla **antes** de vectorizar, porque los embeddings confunden «sin dolor de pecho» con «dolor de pecho».
- **Prototipos:** el literal de cada criterio de la guía más sus sinónimos aprobados. El caso toma el máximo por chunk y por criterio. El relleno se reconoce por su baja similitud con todos los criterios, no por una lista de oraciones.
- **Modelos candidatos, de más chico a más grande:** Model2Vec multilingüe (estático, decenas de MB, cabe en el navegador), multilingual-e5-small, EmbeddingGemma 300M. Se elige el más chico que cumpla la métrica.

**Hipótesis:** un embedding pequeño por chunks detecta las alarmas que el diccionario no conoce, sin subir la revisión humana sobre el tope.

**Métrica que decide:**
- en el set v2, Urgente → Regular y sub-triage de Urgentes en 0 sin el LLM;
- AUC por chunk, clínico contra administrativo;
- falsos positivos en Regulares;
- tasa de revisión ≤ 25%;
- evaluación dejando un criterio entero afuera (que los prototipos no memoricen).

**Corte:** si ningún modelo separa las alarmas nuevas de los Regulares sin pasar el tope de revisión, la segunda opinión se hace solo con MedGemma (más cara) y F13 queda como herramienta de la fábrica para proponer léxico.

## Desviación D4 (16-12-2026): orden A, B, C, D

Reemplaza el orden de D3. F13 y su contenido no cambian. Decidido por el autor.

| Fase | Contenido | Fechas |
|---|---|---|
| **A · Seguridad** | A1 set v2 congelado antes de corregir · A2 segunda opinión que solo sube · A3 explicación de la etapa de modelo (B1) y especialidades dudosas (B2) | 17-12 |
| **B · Umbrales y maestro** | B1 F12 umbrales por costo con predicciones fuera de partición y sensibilidad de la matriz · B2 F4 maestro LoRA por 5 pliegues | 18-12 |
| **C · Profundidad de la fábrica** | C1 F13 embedding pequeño con chunks · C2 F9 sondas y eje de negación · C3 F6 GRPO con consignas difíciles · C4 F10 expertos del 26B‑A4B (si alcanza) | 19 y 20-12 |
| **D · Validación externa** | MEDDOCAN-test (privacidad), NUBes (negación), un médico a ciegas (30 casos) y 20 derivaciones de un tercero | 20-12 |
| Entrega | Demo en Vercel y README (obligatorios, reservados aunque C se atrase) · el 22-12: congelar, generar `salida.csv`, armar el ZIP y enviar | 21 y 22-12 |

El médico y el tercero dependen del autor: conviene pedirlos desde ya. Los 20 textos del tercero sirven también para A1.
