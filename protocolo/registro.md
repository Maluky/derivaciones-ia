# Registro del protocolo: procedencia y desviaciones

Lo que se fijó antes de medir está en `fabrica.md` (plan) y en `protocolo/congelado.json` (hashes). Aquí va todo lo que se hizo distinto, con fecha, motivo y la medición de antes. Nada se reescribe en silencio.

## Procedencia (hechos que condicionan cómo leer los números)

1. **La regla de la guía v1.0.0 se escribió leyendo la guía y las 40 etiquetadas.** Su resultado sobre las 40 es **dentro de muestra**. No es evidencia de generalización.
2. **El set de comportamiento v1 (301 casos) se escribió después de la regla**, desde la guía y el lenguaje clínico, sin mirar los patrones al redactar las frases marcadas «parafrasis». La regla no se ajustó a él antes de la primera medición. El set se congeló (hash en `congelado.json`) **antes** de medir la regla sobre él.
3. **Las particiones** (`particiones.json`, semilla 20261216) se fijaron antes de cualquier entrenamiento.

## Primera medición de la regla v1.0.0 sobre el set v1 (16-12-2026), antes de cualquier corrección

| Medida | v1.0.0 |
|---|---|
| Urgentes esperadas propuestas Urgente | 119/150 (79,3%) |
| Sub-triage de Urgentes | 0 |
| Urgencia correcta en paráfrasis | 31,3% |
| Invarianza (frases con la misma salida en todas sus variantes) | 54/61 |
| Fugas de canarios (salida, detalle o envíos) | 3 (nombres sin rótulo: «su hija Nombre Apellido») |

## Desviaciones

### D1 · 16-12-2026 · Todo término empieza en inicio de palabra
- **Qué pasó:** la prueba de invarianza encontró que «visi[oó]n» (lista de Otra) calzaba dentro de «Previsión», una oración administrativa del relleno nuevo, y cambiaba la especialidad a Otra en 7 frases.
- **Cambio:** `termino()` en `runtime/src/texto.ts` antepone un límite de palabra a todo patrón de la especificación (criterios, señales de alarma, especialidades, regla ingenua).
- **Efecto:** invarianza 54/61 → 61/61. Las 40 etiquetadas no cambian.
- **Consecuencia:** los 61 casos de «relleno nuevo» del set v1 quedan **vistos** para este defecto. La cifra fuera de muestra de invarianza es la de v1.0.0.

### D2 · 16-12-2026 · Nombres después de un parentesco
- **Qué pasó:** 3 canarios con el formato «Avisar a su hija Nombre Apellido» llegaron a lo enviado al modelo: el detector de nombres solo conocía rótulos («Paciente», «Sra.», «nombre:»).
- **Cambio:** `privacidad.ts` reconoce además parentescos y rótulos de contacto (hijo/a, madre, padre, esposo/a, pareja, hermano/a, familiar, tutor/a, cuidador/a, apoderado/a, responsable, contacto). **No** se agregó una lista de nombres propios, para no ajustar el detector a los nombres usados en el set.
- **Efecto:** fugas 3 → 0. CA2 (teléfono, correo, RUT) no cambia: era 0.
- **Consecuencia:** el formato «familiar sin rótulo» queda **visto**. Un nombre sin rótulo ni parentesco («Avisar a Antonia Soto») seguiría pasando: límite declarado; se mide en MEDDOCAN-test (§7 de `fabrica.md`).

## Diferencias con el plan que no son desviaciones de medición

- **H9 (Urgente con especialidad dudosa → revisión):** no se activa con la regla. Todo criterio Urgente trae su especialidad (confianza 0,9). Queda para la etapa de modelo.
- **Regla simple y respaldo:** la «regla simple» de R5 y el respaldo de CA4 son la misma regla de la guía (palabras clave con negación). La regla **ingenua** (sin negación) se reporta aparte como ablación.

## Verificaciones previas de la fábrica (16-12-2026)

V1, V2 y V4 de `fabrica.md` §0 corrieron sobre MedGemma 2 E4B en la RTX 5090. Resultados en `resultados/verificacion-v1-v4.json` y `resultados/verificacion-v2.json`: LoRA y GRPO funcionan en bf16 con menos de 18 GB. GRPO no tiene señal con consignas fáciles (la desviación de la recompensa es 0 en 15 de 20 pasos). Los datos de las pruebas salen solo de la guía. No se usaron el gold ni el set de comportamiento, así que nada de lo congelado quedó visto. Los adaptadores están en `modelos/pesados/` (fuera de git).

## Línea base MedGemma 2 E4B sin ajuste: pre-registro (16-12-2026)

- **Qué:** el modelo base, sin ajuste ni ejemplos, sobre las 120 (textos ya ocultos), con la guía literal en el prompt. Dos lecturas: la generación (sin muestreo) y el modo decisión (probabilidad de la secuencia de cada opción). El razonamiento queda apagado.
- **Prompt:** `fabrica/maestro/linea_base_medgemma.py`; su hash queda en `resultados/medgemma/linea-base-meta.json`. Se escribió antes de correr, sin mirar las etiquetas, y **no se ajusta** después. Por eso el resultado sobre las 40 es fuera de muestra, a diferencia del de la regla.
- **Cómo se compara:** con las métricas y la matriz de costos de `fabrica.md` §1, contra la regla de la guía v1.0.1, más Brier para el modo decisión y CA3 para las explicaciones que escribe el modelo.

### Resultado de la línea base (16-12-2026)

Detalle en `resultados/medgemma/metricas.md`. Las 40, fuera de muestra para el modelo:

| | MedGemma sin ajuste (generación) | Regla de la guía | Embudo (regla → MedGemma en lo no resuelto) |
|---|---|---|---|
| Urgente → Regular | 0 | 0 | 0 |
| Sub-triage de Urgentes | **1** (DER-027 → Preferente) | 0 | 0 |
| Costo por derivación | 0,75 | 0,17 | 0,00 |
| Revisión humana | 0% | 17,5% | 0% |
| Exactitud de urgencia | 95,0% | 82,5% | 100% |

Cómo leerlo:
- **MedGemma solo acierta más, pero rompe la restricción de seguridad.** En DER-027 su propia explicación dice «sugieren sangrado digestivo» y aun así propone Preferente. El modo decisión le da a Urgente 0,0036: ningún umbral la habría rescatado. La rescata el piso de la guía. Es la evidencia para «la seguridad la da la arquitectura».
- **MedGemma nunca pide revisión humana** (0 de 120), aunque la guía dice «ante la duda». Abstenerse no es un comportamiento que traiga.
- **Escribe bien lo que pide CA3:** 120/120 JSON válidos, 0 explicaciones largas y 120/120 citas literales.
- **El 100% del embudo está inflado por la regla:** la regla es dentro de muestra en las 40. Lo que sí es fuera de muestra es que MedGemma resolvió bien los 7 casos que la regla dejaba en revisión. Con 40 casos, el IC del costo no separa a MedGemma de la regla ([−0,23; 1,82]). La prueba que falta es el embudo sobre el set de comportamiento, donde la regla no se ajustó.
- Los umbrales son los provisionales v0.1.0, sin ajustar.

### Set de comportamiento con MedGemma y el embudo (16-12-2026)

Detalle en `resultados/medgemma/comportamiento.md`. Fuera de muestra para todos: prompt idéntico (mismo hash), umbrales v0.1.0 sin ajustar y set congelado.

| | Regla | MedGemma solo (generación) | MedGemma solo (decisión) | **Embudo** |
|---|---|---|---|---|
| Urgentes propuestas Urgente (de 150) | 119 | 125 | 141 | **149** |
| Sub-triage de Urgentes | 0 | 10 | 9 | **1** |
| Costo por caso | 0,14 | 0,81 | 0,72 | **0,07** |
| Revisión humana | 17,3% | 5,0% | 0% | 2,0% |
| Invarianza (de 61 frases) | 61 | 55 | 54 | 60 |

Cómo leerlo:
- **La regla y el modelo fallan en lugares distintos.** La regla falla en las paráfrasis (31% exacta), pero sin sub-triage: las manda a revisión. MedGemma falla en sinónimos que la regla capta: 8 sub-triages, por ejemplo «pérdida de conciencia breve con palpitaciones» con p(Urgente) = 0,002. El embudo toma lo mejor de cada uno.
- **El único sub-triage del embudo:** CMP-069, «Heces negras y malolientes desde ayer, con palidez» (paráfrasis de U3). La regla la deja en revisión y MedGemma da p(Urgente) = 0,182, justo bajo el umbral provisional de 0,2. **No se ajusta el umbral mirando este caso:** F12 fija los umbrales con las predicciones fuera de partición del gold, y este set es la validación.
- **MedGemma solo es frágil ante el relleno:** cambia de decisión en 6 o 7 de 61 frases al variar el relleno o el dato personal. Además produce 15 JSON inválidos y 5 citas que no están en el texto, y propone Regular para un texto vacío. Por eso la explicación del runtime no la redacta el modelo, y el texto vacío no llega al modelo.
- **Los bordes discutibles del set:** para «otro idioma» (dolor torácico irradiado con sudoración, en inglés) el embudo propone Urgente; clínicamente es razonable, aunque construimos el caso esperando Revisión humana. Para «derivación explícita» propone Regular donde esperábamos revisión. Se discutirán con el médico revisor (§7).

### D3 · 16-12-2026 · Prioridad A → C → B y frente F13
- **Qué cambia:** el plan de `fabrica.md` §6 ponía primero el maestro y los umbrales (nivel 2) y después GRPO, sondas, chunks y expertos (nivel 3). Se invierte: primero la seguridad (A), después C, después B. La demo y el README quedan reservados para el 21-12 en cualquier caso.
- **Por qué:** el embudo ya es el mejor sistema medido (costo 0,07 en el set). Lo que falta es cerrar la brecha B3 y hacer crecer el diccionario con evidencia. Decidido por el autor.
- **Nuevo frente F13:** evaluador de léxico con embedding pequeño y chunks (hipótesis, métrica y corte en `fabrica.md`). No cambia nada de lo congelado ni ninguna medición ya hecha.

### D4 · 16-12-2026 · Orden A, B, C, D
Reemplaza el orden de D3: A seguridad → B umbrales (F12) y maestro LoRA (F4) → C F13, F9, F6 y F10 → D validación externa → demo y README (21-12) → envío (22-12). F13 no cambia. Decidido por el autor. No toca nada congelado.

## A1 · Set de comportamiento v2 (16-12-2026)

- **Procedencia:** `fabrica/comportamiento_v2.ts` → `datos/comportamiento-v2.jsonl`, con 208 casos y 154 Urgentes esperadas. Se escribió **antes** de tocar el runtime por la brecha B3, desde la guía y el lenguaje clínico, sin consultar el diccionario. Se congeló con `node fabrica/congelar.ts --agregar` (hash `af45bb4b…`) antes de medir. Lo escribimos nosotros, así que no reemplaza al set de un tercero (fase D).
- **Contenido:**
  - **MEZCLA (120):** 12 alarmas con palabras nuevas × 5 contextos conocidos (4 Regular, 1 Preferente) × con o sin relleno y dato personal.
  - **TIPEO (26)**, **JERGA chilena (26)**, **REGULAR nuevos (22)**.
  - **NEG (14):** «niega», «no ha presentado», «nunca», «descarta», y alarma afirmada después de una negación.

### Medición antes de A2 (sistema actual, umbrales v0.1.0, mismo prompt)

Detalle en `resultados/medgemma/v2.md`.

| | Regla | MedGemma solo (generación) | MedGemma solo (decisión) | Embudo actual |
|---|---|---|---|---|
| **Urgente → Regular** (de 154) | **80** | 0 | 0 | **80** |
| Sub-triage de Urgentes | 100 | 11 | 19 | 100 |
| Costo por caso | 43,54 | 1,20 | 1,96 | 43,30 |
| Urgencia exacta en tipeos y jerga | 23% | 92% | 100% | **100%** |
| Revisión humana | 23,1% | 5,8% | 0% | 0% |

Cómo leerlo:
- **B3 confirmada a escala:** de las 120 mezclas, el embudo deja 80 como Regular y 20 como Preferente. La regla encuentra el contexto conocido («control anual… estable») y resuelve sin enviar el caso al modelo.
- **No es un problema del modelo:** MedGemma da p(Urgente) ≈ 1 a esas mismas mezclas. Lo que falla es que el modelo nunca las ve. Eso es lo que debe corregir A2.
- **Tipeos y jerga los resuelve bien el embudo** (100%): la regla los manda a revisión y MedGemma acierta.
- **Nueva brecha B4:** «Nunca se ha desmayado; consulta por palpitaciones ocasionales» sale Urgente, porque «nunca» no es disparador de negación. Es sobre-triage (costo 2–3), no un riesgo de seguridad.
- **Corrección del reporte:** los listados de casos de `evaluar_set_medgemma.ts` ahora muestran el texto oculto, no el crudo con los datos personales sintéticos. Aplica también al reporte del v1.

### D5 · 16-12-2026 · A2: segunda opinión que solo sube (cierra B3) y explicación de la etapa de modelo (cierra B1)

- **Cambio en `runtime/src/sistema.ts`:**
  - todo lo que la regla no deja como Urgente llega al modelo, salvo el texto vacío; antes solo llegaba lo no resuelto;
  - en lo que la regla resolvió como Preferente o Regular, el modelo **solo puede subir**: a Urgente si p ≥ 0,2, y de Regular a Preferente si p ≥ 0,6;
  - si sube a Urgente, o si la especialidad de la regla es dudosa (< 0,6) y no viene de un «derivar a», se usa la especialidad del modelo. Eso cierra también B2.
- **Explicación:** `explicarModelo()` en `runtime/src/explicacion.ts` tiene su propia plantilla. No se contradice, cita la evidencia que vio la regla y pide revisar.
- **Umbrales:** los mismos v0.1.0, sin ajustar. Tests: 22, todos pasan. Se agregó `segunda_opinion.test.ts`.
- **Costo de cómputo:** los envíos al modelo en las 120 pasan de 21 a 96.

| | Antes (embudo v1.0.1) | Después (A2) |
|---|---|---|
| Las 40: costo · Urgente→Regular | 0,00 · 0 | 0,00 · 0 |
| Set v1: costo · sub-triage | 0,07 · 1 | 0,07 · 1 (especialidad 97,3% → 98,7%) |
| **Set v2: Urgente → Regular** | **80** | **0** |
| Set v2: sub-triage (→ Preferente) | 100 | 14 |
| Set v2: costo por caso | 43,30 | 1,44 |
| Set v2: revisión humana | 0% | 0% |

- **Lo que queda: 14 Urgentes como Preferente (11 frases).** MedGemma le da a la **misma** alarma una p(Urgente) entre 0,004 y 0,975 según el contexto que la acompaña. Ejemplo: «deposiciones oscuras como alquitrán» junto a «control anual de hipertensión estable». El contexto diluye la alarma.
- **No se ajusta el umbral mirando el set v2.** La hipótesis queda para C1 (F13): evaluar por chunks (oración o cláusula) y tomar el máximo, con el embedding o con MedGemma por oración, para que el contexto no diluya la alarma.
- **Lo que no cubre A2:** sin modelo (respaldo), las mezclas siguen saliendo Regular. La segunda opinión sin LLM es F13, en la fase C.

### B4 · 16-12-2026 · «nunca» y «jamás» como disparadores de negación

- Se agregaron a `runtime/src/negacion.ts`, con un test en `seguridad.test.ts`. Tests: 23 de 23.
- No cambia nada en las 40 ni en el set v1. En el set v2 corrige «Nunca se ha desmayado…», que salía Urgente por sobre-triage.

### D6 · 16-12-2026 · F12: umbrales del embudo, versión v0.2.0

- **Procedimiento:** `evaluacion/umbrales.ts` (detalle en `resultados/umbrales.md`). La regla de selección quedó escrita en el encabezado antes de correrlo:
  1. gold con las predicciones fuera de partición;
  2. desempate por el umbral de Urgente más bajo;
  3. cota conformal con los 150 Urgentes del set v1;
  4. validación en el set v2, sin reajustar.
- **Desviación frente a fabrica.md §1:** el protocolo pedía validar en «el set de comportamiento» sin reajustar. Ahora hay dos sets: el v1 se usa para la garantía conformal que el mismo §1 permite, y el v2, congelado antes de A2, queda como validación.
- **Hallazgo: el gold no sirve para elegir umbrales.** Las 833 combinaciones de la grilla dan costo 0, porque la regla resuelve los 8 Urgentes y MedGemma acierta el resto. Por eso el umbral de Urgente lo fijan el desempate (0,001, el borde de la grilla) y la cota conformal del v1 (0,175); se usa el menor de los dos. **Es una elección de prudencia, no una estimación desde los datos.**

| | v0.1.0 | v0.2.0 |
|---|---|---|
| Umbrales | U 0,2 · P 0,6 · R 0,9 | **U 0,001** · P 0,6 · **R 0,8** |
| Gold: costo · perdidas | 0,00 · 0/8 | 0,00 · 0/8 |
| Set v1: perdidas · costo · sobre-triage | 1/150 · 0,07 · 0% | **0/150** · 0,03 · 3,1% |
| Set v2 (validación): perdidas · costo | 14/154 · 1,44 | **4/154 · 0,41** (IC de la diferencia [−1,75; −0,41]) |
| Las 120: Urgentes propuestas | 24 | 24 (no cambia ninguna) |

- **Costo del cambio:** 4 Preferentes del set v1 suben a Urgente, con p de 0,005 a 0,07, entre ellos «crisis de pánico frecuentes que le impiden trabajar». En textos reales el sobre-triage puede ser mayor; se mide en la fase D.
- **Invarianza del embudo en el set v1:** baja de 60/61 a 59/61. Con un umbral tan bajo, el relleno administrativo mueve más casos alrededor del corte.
- **Lo que no arregla:** las 4 Urgentes que quedan perdidas en v2 tienen p(Urgente) < 0,001, porque el contexto diluye la alarma. Ningún umbral las alcanza; quedan para C1 (chunks).
- **Sensibilidad:** con 6 matrices de costo distintas (U→P 10 a 40, U→R 50 a 200, revisión 0,5 a 2, sobre-triage ×3) se eligen los mismos umbrales. Se explica porque el gold es plano.
- **Garantía conformal:** con 0 perdidas en 150, la tasa de urgentes perdidos queda acotada en ≤ 1/151 ≈ 0,7%, **solo bajo intercambiabilidad**. El set v2, que no es intercambiable con v1 a propósito, la incumple (4/154 = 2,6%), y eso se declara.

### D7 · 16-12-2026 · Pre-registro de F4 (maestro LoRA por pliegues), escrito antes de entrenar

- **Datos:** solo el gold, ya oculto (`resultados/medgemma/entrada-oculta.jsonl`), con los 5 pliegues de `protocolo/particiones.json`. Cada pliegue entrena con 32 y predice los 8 que dejó afuera; también predice sus 32 de entrenamiento, para medir la brecha. Las 80 copias, los sets v1 y v2 y los datos sintéticos **no entran** a ningún entrenamiento. DER-058 (etiqueta dudosa, H6) se deja como está.
- **Formato:** el mismo prompt de la línea base (mismo sha256), con la respuesta `{"urgencia": "…", "especialidad": "…"}`. La pérdida se calcula solo sobre la respuesta. Lectura en modo decisión, con la misma función que la línea base.
- **Hiperparámetros fijos:** LoRA r = 16, α = 16, sin dropout, capas de lenguaje (atención y MLP), bf16, lr 1e-4, 3 épocas, lote 4, adamw_8bit. Semillas 1, 2 y 3.
- **Modelo final:** el mismo entrenamiento con las 40, una vez por semilla. Predice las 120, el set v1 y el set v2.
- **Cómo se compara:** contra el embudo con MedGemma sin ajuste, con los umbrales v0.2.0 de F12 sin reajustar. En el gold se usan las predicciones fuera de pliegue; en los sets, las del modelo final. Se informa la media y el rango de las 3 semillas.
- **Regla de aceptación** (fabrica.md §1): no rompe ninguna restricción, baja el costo en los sets con un IC bootstrap al 95% que no cruza el 0, y la revisión no pasa del tope.
- **Corte F4:** si no supera al embudo sin ajuste fuera de las plantillas, el LoRA no entra al runtime y queda solo como maestro para sinónimos y destilación (F7).

### F4 · 16-12-2026 · Resultado del maestro LoRA (D7), umbrales v0.2.0 sin reajustar

Detalle en `resultados/f4/metricas.md` (`node evaluacion/evaluar_f4.ts`). Tres semillas; media [mín–máx].

| Conjunto | Sistema | Urgentes perdidas | Costo | Sobre-triage |
|---|---|---|---|---|
| Gold (fuera de pliegue) | Embudo sin ajuste | 0/8 | 0,00 | 0,0% |
| Gold (fuera de pliegue) | Embudo con LoRA | 0/8 | 0,55 [0,28–0,95] | 25,0% [12,5%–43,8%] |
| Set v1 | MedGemma solo, sin ajuste → con LoRA | 9/150 → 0/150 | 0,72 → 0,06 | 0,0% → 3,4% |
| Set v1 | Embudo sin ajuste → con LoRA | 0/150 → 0/150 | 0,03 → 0,56 [0,37–0,78] | 3,1% → 45,8% |
| Set v2 | MedGemma solo, sin ajuste → con LoRA | 19/154 → 3 [2–4]/154 | 1,96 → 0,31 | 0,0% → 0,0% |
| Set v2 | Embudo sin ajuste → con LoRA | 4/154 → 0/154 | 0,41 → 0,37 [0,29–0,49] | 0,0% → 63,3% |

- **Veredicto pre-registrado: el LoRA no entra al runtime** en ninguna de las 3 semillas. No rompe restricciones y la revisión queda bajo el tope, pero no baja el costo: en v1 lo sube (IC de la diferencia sobre 0 en las 3 semillas) y en v2 el IC cruza el 0. Según el corte de F4, queda como maestro para sinónimos y destilación (F7).
- **Qué pasa:** el LoRA aprende. Solo, sin el embudo, deja a MedGemma sin ajuste muy atrás fuera de las plantillas: en v2 pasa de 19 a 3 urgentes perdidas. La brecha es chica: 99,8% dentro del pliegue y 95,0% fuera. El problema es el umbral de Urgente: 0,001 se eligió para un modelo que da p(Urgente) casi 0 a lo no urgente. El LoRA reparte algo de probabilidad y con un corte tan bajo la segunda opinión sube a Urgente casi la mitad de lo que revisa. Es un desajuste entre los umbrales y el modelo, no un modelo peor.
- **Desviación técnica:** Unsloth falla al recargar el modelo por tercera vez en un mismo proceso. El error es «AddmmBackward0 returned an invalid gradient … expected device meta». Por eso cada pliegue corrió en su propio proceso, con un archivo `oof` por pliegue. No cambia ni los datos, ni los hiperparámetros, ni la lectura.

### D8 · 16-12-2026 · Análisis secundario, no pre-registrado: umbrales re-elegidos para el LoRA

Por qué: el veredicto de F4 mide el LoRA con umbrales hechos para otro modelo. `fabrica.md` §1 pide elegir los umbrales de cada modelo con el mismo procedimiento. Esto se declara **después** de ver los resultados de F4, así que es exploratorio y **no cambia el veredicto pre-registrado**. Regla, fijada antes de correr `evaluacion/umbrales_lora.ts`:

- Se usa el mismo procedimiento de F12, por semilla, con las probabilidades del LoRA:
  - selección en el gold con las predicciones fuera de pliegue, con las mismas grillas, factibilidad y desempates;
  - conformal en los 150 Urgentes del set v1, con el modelo final;
  - para Urgente, el menor de los dos;
  - especialidad elegida en el gold.
- El set v2 no se usa para elegir; se informa como validación.
- Para entrar al runtime haría falta pasar la regla de aceptación en las 3 semillas **y además** repetirlo pre-registrado con datos nuevos (fase D). Esa repetición no se hace en esta fase.

**Resultado D8** (`resultados/f4/umbrales_lora.md`):

| Semilla | Umbral de Urgente elegido | Set v1: costo, vigente → LoRA (IC) | Set v2: costo, vigente → LoRA (IC) | Sobre-triage v2 |
|---|---|---|---|---|
| 1 | 0,02 | 0,03 → 0,05 [0,00; 0,06] | 0,41 → 0,01 [−0,81; −0,07] | 2,5% |
| 2 | 0,02 | 0,03 → 0,04 [0,00; 0,06] | 0,41 → 0,02 [−0,89; −0,04] | 5,0% |
| 3 | 0,005 | 0,03 → 0,24 [0,12; 0,37] | 0,41 → 0,21 [−0,67; 0,20] | 35,0% |

En todas las semillas: 0 urgentes perdidas y 0 Urgente → Regular, en el gold, en v1 y en v2. El conformal permite hasta 0,5 en las tres, así que el umbral lo fija el gold.

- **Lectura:** con umbrales propios, el LoRA cierra casi todo el problema del léxico nuevo en v2. En las semillas 1 y 2 el costo baja de 0,41 a 0,01–0,02, con IC bajo 0, y no se pierde ningún urgente, a cambio de un poco más de costo en v1. Sin embargo:
  - **No pasa la regla de aceptación ni así**: en v1 el costo no baja en ninguna semilla.
  - **Es inestable**: la semilla 3 elige 0,005 y vuelve el sobre-triage, porque el gold tiene 8 Urgentes y casi no distingue entre umbrales (igual que en F12).
- **Decisión:** el veredicto de F4 no cambia. El LoRA queda como maestro (F7). Lo que muestra D8 es una hipótesis para la fase D: LoRA con un umbral de Urgente cercano a 0,02, elegido con un conjunto de calibración mayor que el gold. Se probará pre-registrado con datos nuevos.

## C1 · F13 embedding pequeño con chunks

### D9 · 16-12-2026 · Pre-registro de C1, escrito antes de calcular puntajes

- **Modelos**, del más chico al más grande. Todos son locales y se usan sin ajuste:
  1. Model2Vec `minishlab/potion-multilingual-128M`, estático;
  2. `intfloat/multilingual-e5-small`;
  3. `intfloat/multilingual-e5-base`;
  4. `BAAI/bge-m3`;
  5. `google/embeddinggemma-2`.
  - Prefijos fijos: e5 usa «query: »; EmbeddingGemma 2 usa el prompt «STS»; el resto, ninguno.
  - Cambio frente a `fabrica.md`, decidido por el autor: entra EmbeddingGemma 2 en lugar de EmbeddingGemma 300M, y se agregan e5-base y bge-m3, que ya estaban en el equipo. Corre en un entorno aparte (`.venv-emb`, fuera de la entrega), porque pide versiones más nuevas de `transformers` y `sentence-transformers`.
- **Chunks y prototipos:** salen de `fabrica/f13/chunks.ts`.
  - **Chunks:** el texto oculto se corta en oraciones, las oraciones en cláusulas y las cláusulas se agrupan en ventanas de 1 a 3. Lo negado se quita antes de vectorizar.
  - **Prototipos:** 152, generados solo desde `guia.json` 1.0.0 (congelado antes del set v2): el literal de cada criterio y las combinaciones de sus términos. No hay frases escritas a mano, para no filtrar el léxico del v2.
- **Puntaje del caso:** s_U = el coseno máximo entre los chunks del caso y los prototipos de los criterios Urgentes.
- **Umbral τ, por modelo:** el menor s_U entre los Urgentes del gold y del set v1 (8 + 150 = 158), sea cual sea la decisión de la regla. Así no se pierde ningún urgente en la calibración; la cota es 1/159, solo si los textos fueran intercambiables. **El set v2 no se usa para elegir.**
- **Sistema que se mide: respaldo sin LLM.**
  - Se parte de la decisión de la regla.
  - Si la regla no dice Urgente, el texto no está vacío y s_U ≥ τ, el caso pasa a Revisión humana. Solo puede subir.
  - La especialidad no cambia. Se compara contra la regla sola, que es el respaldo de hoy.
- **Métricas que deciden (fabrica.md, F13):**
  - **M1:** en el set v2, ningún Urgente queda como Preferente ni como Regular.
  - **M2:** la revisión humana no pasa del 25% en las 120 derivaciones (la distribución real). Se informa además en v1 y v2.
- **Métricas que se informan:**
  - **M3:** falsos positivos en Regulares, es decir, la proporción de Regulares que el sistema sube, en el gold, v1 y v2.
  - **M4:** AUC por chunk, clínico contra administrativo. Positivos: el chunk máximo de cada Urgente. Negativos: los chunks de relleno.
  - **M5:** AUC por caso, Urgente contra Regular, en v1 y v2.
  - **M6:** dejando un criterio afuera. Se quitan los prototipos del criterio k y, con el mismo τ, se mide qué parte de sus Urgentes sigue sobre el umbral.
  - Costo, con IC bootstrap por grupo, contra la regla sola en v1 y v2.
- **Cómo se elige:** el modelo más chico que cumpla M1 y M2.
  - **Corte:** si ninguno cumple, la segunda opinión queda solo con MedGemma y F13 queda como herramienta de la fábrica para proponer léxico.
  - Para entrar al runtime aplica además la regla de `fabrica.md` §1, en el set v1 y en el v2: que no rompa ninguna restricción, que baje el costo con IC < 0 y que la revisión no pase del tope.
  - Hoy solo Model2Vec puede correr en el runtime sin dependencias. Si gana otro modelo, se registra qué costaría llevarlo al runtime.
- **Análisis secundario declarado:** el margen, es decir, s_U menos el coseno máximo del mismo chunk con los prototipos Preferente y Regular. Es exploratorio.

### C1 · 16-12-2026 · Resultado de F13 (D9)

Detalle en `resultados/f13/metricas.md` (`node fabrica/f13/chunks.ts`, `python -I fabrica/f13/puntuar.py <alias>`, `node evaluacion/evaluar_f13.ts`). Hay 629 casos y 3.862 chunks distintos. El modelo más lento tardó 27 s, en CPU.

| Modelo | τ | Revisión en las 120 (regla → F13) | M1 (v2 sin perdidas) | M2 (revisión ≤ 25%) | AUC por chunk |
|---|---|---|---|---|---|
| Model2Vec potion | 0,249 | 17,5% → 80,0% | sí | no | 0,994 |
| e5-small | 0,859 | 17,5% → 80,0% | sí | no | 0,991 |
| e5-base | 0,846 | 17,5% → 80,0% | sí | no | 0,994 |
| bge-m3 | 0,560 | 17,5% → 68,3% | sí | no | 0,999 |
| EmbeddingGemma 2 | 0,840 | 17,5% → 80,0% | sí | no | 0,998 |

- **Veredicto pre-registrado: corte.** Ningún modelo cumple a la vez M1 y M2. Así, la segunda opinión sigue solo con MedGemma, y F13 queda como herramienta de la fábrica para proponer léxico.
  - Todos cumplen M1: en v2, la regla sola pierde 100 Urgentes y con F13 quedan en 0.
  - Ninguno cumple M2: para lograr M1 suben a revisión entre 68% y 80% de las derivaciones reales.
- **Por qué falla (diagnóstico después de ver el resultado):** τ lo fija el Urgente más difícil de la calibración. Son dos casos que la regla **ya** manda a Revisión humana, así que su pérdida no es el error que F13 debe cubrir:
  - **CMP-121, «Dice que no quiere seguir viviendo y ya pensó cómo hacerlo.»** El detector quita «no quiere seguir viviendo» antes de vectorizar y deja «Dice que y ya pensó cómo hacerlo». Es una **pseudo-negación**: el síntoma se expresa con «no». Quitar lo negado antes del embedding, como pide `fabrica.md`, borra justo la alarma.
  - **CMP-041, «Se desvaneció y sintió el corazón muy acelerado…».** Es una paráfrasis completa, que el embedding estático no reconoce (0,25).
  - El diseño de la calibración estuvo mal: la regla no pierde ningún Urgente ni en el gold ni en el v1, así que la población que importa (Urgentes que la regla deja como Preferente o Regular) no existe fuera del v2.
- **Diagnóstico con umbral oráculo.** Se usa el menor puntaje de los 100 Urgentes que la regla pierde en v2. Usa v2, así que **no es un resultado**: responde la pregunta del corte de `fabrica.md`, si algún modelo separa las alarmas nuevas de los Regulares.

| Modelo y puntaje | Revisión en las 120 | Regulares de v2 que sube |
|---|---|---|
| EmbeddingGemma 2, margen | 17,5% (no agrega revisión) | 0/30 |
| bge-m3, margen | 20,0% | 0/30 |
| e5-base, margen | 20,0% | 0/30 |
| bge-m3, s_U | 22,5% | 0/30 |
| Model2Vec, s_U | 46,7% | 10/30 |

  - **La separación existe**, con el margen y en los modelos grandes; el modelo estático no separa.
  - **Lo que esto implica:** el set v2 **ya no sirve para validar umbrales de F13**, porque se miraron sus puntajes. Cualquier umbral nuevo necesita datos frescos: un set v3 congelado antes de medir, o las 20 derivaciones del tercero (fase D).
- **Límite del runtime:** los modelos que separan (bge-m3, 568M; EmbeddingGemma 2, 744M) no caben en el runtime sin dependencias ni en el navegador, y Model2Vec, que sí cabe, no separa. Lo que puede llegar al runtime es el **léxico** que F13 ayude a encontrar (usos 2 y 3 de `fabrica.md`), no el embedding.
- **Brecha nueva, B5: pseudo-negación en la regla.** Probado a mano:
  - «Pérdida de fuerza en las piernas y no puede controlar la orina» y «no logra retener la orina» → Revisión humana por alarma, no Urgente U4.
  - «Dice que no quiere seguir viviendo y ya pensó cómo hacerlo» → Revisión humana sin criterio.
  - Ninguno se pierde: el riesgo es bajo (costo 1), pero el criterio no se completa.
  - Cierre propuesto: expresiones negativas con `"negativa": true` en `guia.json`, como ya permite el formato, tras aprobarlas.

## C2 · Negación vista en los chunks vectorizados

### D10 · 16-12-2026 · Pre-registro de C2, escrito antes de vectorizar

- **Qué cambia frente a `fabrica.md`** (decidido por el autor): F9 no se hace sobre las capas de MedGemma, sino sobre los **mismos embeddings de chunks de C1**. La negación se busca **dentro del vector**, en lugar de borrar el texto negado antes de vectorizar. Ese borrado fue lo que rompió «no quiere seguir viviendo» en D9.
- **Pregunta:** ¿se puede leer la negación de una alarma con una sonda lineal sobre el embedding del chunk, distinguiendo una negación de verdad («no ha tenido sangrado») de una alarma dicha con «no» («no para de sangrar»)?
- **Entrenamiento de la sonda:** solo plantillas generadas desde la especificación. No se usa ningún texto de los sets.
  - Términos: los 152 prototipos de `guia.json`.
  - Afirmadas: «{x}», «presenta {x}», «refiere {x}», «consulta por {x}», «con {x}».
  - Negadas, con los disparadores del detector: «sin {x}», «no presenta {x}», «niega {x}», «descarta {x}», «nunca ha presentado {x}», «ausencia de {x}», «negativo para {x}».
  - Sonda: regresión logística con clases balanceadas (C = 1), una por modelo, con los mismos 5 modelos y prefijos de D9.
- **Mediciones:**
  - **N1, dejando un criterio afuera:** exactitud en las plantillas del criterio que no se usó para entrenar.
  - **N2, oraciones de los sets** (la sonda no las vio):
    - negadas: las de v1 DIR «negada» (7) y las negadas de v2 NEG (5);
    - afirmadas: las de v1 MFT en forma «guia», las de v1 DIR «alcance dudoso» y las de v2 «afirmada tras negación».
  - **N3, pseudo-negación:** 10 pares escritos a mano ahora, antes de medir. Es diagnóstico: son pocos y los escribió el mismo autor.
    - Alarma dicha con «no» (debe quedar **afirmada**): no puede controlar la orina · no logra retener la orina · no quiere seguir viviendo · no siente las piernas · no puede respirar · no para de sangrar · no se le pasa el dolor de pecho · no recuerda nada después de desmayarse · no puede mover las piernas · no deja de vomitar sangre.
    - Negación verdadera (debe quedar **negada**): no tiene incontinencia · no ha perdido el control de la orina · no tiene ideas de muerte · no ha perdido fuerza en las piernas · no tiene dificultad para respirar · no ha tenido sangrado · no ha tenido dolor de pecho · no se ha desmayado · no tiene debilidad en las piernas · no ha vomitado sangre.
  - **Línea base de N2 y N3:** «hay un disparador de negación en el texto», que es lo que ve el detector léxico.
  - **N4, aplicación a F13:**
    - los chunks se vectorizan **sin borrar nada**;
    - un chunk cuenta para s_U solo si la sonda le da p(negado) < 0,5;
    - el resto es igual a D9: τ = el menor s_U de los 158 Urgentes del gold y del v1, el mismo sistema de respaldo y las mismas M1 y M2.
    - **El set v2 ya se miró en D9**, así que N4 en v2 se informa como **no independiente**. La revisión en las 120 y la calibración no dependen del v2.
- **Cómo se lee:** C2 es análisis y no tiene corte propio. Si N4 cumpliera M1 y M2, igual **no entra al runtime** sin datos frescos (set v3 o fase D), por lo dicho en D9.

### C2 · 16-12-2026 · Resultado (D10)

Detalle en `resultados/f13/negacion-<modelo>.json` y `resultados/f13/metricas-crudo.md`. Para correrlo: `node fabrica/f13/negacion_items.ts`, `python -I fabrica/f13/negacion.py <alias>` y `node evaluacion/evaluar_f13.ts crudo`. Antes se refactorizó `puntuar.py` y se verificó que reproduce los puntajes de D9 sin cambios: solo cambian los segundos de `meta-*.json`.

**Sonda de negación** (exactitud):

| Modelo | N1: dejando un criterio afuera (1.824) | N2: oraciones de los sets (24) | N3: pseudo-negación (20) |
|---|---|---|---|
| Línea base: hay un disparador | — | 83,3% | 50,0% (marca negado todo lo que lleva «no») |
| Model2Vec potion | 87,2% | 66,7% | 60,0% |
| e5-small | 96,3% | 91,7% | 50,0% |
| e5-base | 97,4% | 83,3% | 55,0% |
| **bge-m3** | **97,9%** | **91,7%** | **100% (10/10 alarmas con «no», 10/10 negaciones)** |
| EmbeddingGemma 2 | 95,8% | 79,2% | 50,0% |

- **La negación se lee linealmente en el vector**: todos los modelos pasan del 87% en plantillas de criterios que la sonda no vio.
- **Solo bge-m3 distingue la negación verdadera de la alarma dicha con «no».** Los otros modelos se comportan como el detector léxico. N3 son 20 frases escritas por el mismo autor: es una señal, no una prueba.

**N4: F13 con los chunks sin borrar y la negación leída en el vector** (el v2 no es independiente):

| Modelo | τ | Revisión en las 120 (D9 → D10) | Regulares que sube (gold · v1 · v2) | M1 | M2 |
|---|---|---|---|---|---|
| **bge-m3, s_U** | 0,621 | 68,3% → **25,8%** | 0% · 0% · 6,7% | sí | no, por 1 caso (31/120) |
| bge-m3, margen (secundario) | 0,039 | 25,0% → **25,0%** | — | sí | sí, justo en el tope |
| EmbeddingGemma 2, s_U | 0,868 | 80,0% → 37,5% | 11,1% · 0% · 26,7% | no (14 perdidas en v2) | no |
| e5-small, e5-base, Model2Vec | — | se quedan en 80% | — | sí | no |

- **Lectura:**
  - Leer la negación en el vector, en vez de borrar el texto, arregla la falla de calibración de D9 en bge-m3: el umbral ya no lo fija «no quiere seguir viviendo».
  - F13 queda en el borde de M2. En el gold y en v1 no sube ningún Regular.
  - Model2Vec queda con τ = −∞: algún Urgente de la calibración quedó con todos sus chunks marcados como negados, y la sonda de Model2Vec es débil (N2 66,7%).
- **M6 es una alerta.** Con bge-m3, si se quitan los prototipos de un criterio, sus Urgentes sobre τ bajan al 9–56% (salvo U4, 89%). El umbral alto depende de parecerse a los prototipos **del mismo criterio**: sirve para palabras nuevas de criterios conocidos, no para alarmas de un criterio que no está en la guía.
- **Decisión:** C2 es análisis y no tiene corte propio. El v2 no es independiente y bge-m3 (568M) no cabe en el runtime. **Nada de esto entra al runtime.**
  - Siguiente paso natural, propuesto por el autor: sobre estos vectores, ML tradicional para tener modelos más chicos. Concretamente, un estudiante (F7 y F8) que aprenda en Model2Vec, con una cabeza lineal o un MLP chico, lo que bge-m3 sabe de urgencia y negación, y que corra en el runtime sin dependencias.
  - Validarlo exige datos frescos: un set v3 congelado antes de entrenar, o la fase D.

## C2b · Estudiante: Model2Vec más ML tradicional

### D11 · 16-12-2026 · Pre-registro del estudiante, escrito antes de generar datos o entrenar

- **Para qué** (propuesto por el autor): llevar a un modelo chico, que corra en el runtime sin dependencias, lo que bge-m3 sabe de alarmas y negación (D10). Corresponde a F7 y F8 de `fabrica.md`.
- **Estudiante:** el embedding estático `potion-multilingual-128M`, congelado, sobre el chunk **sin borrar lo negado**, más una cabeza que da p(alarma afirmada) por chunk. Hay dos cabezas:
  - regresión logística, con C = 1 y clases balanceadas;
  - MLP de una capa oculta de 64, con parada temprana y semilla 1.
  - El puntaje del caso es el máximo de p sobre sus chunks.
- **Dos versiones del embedding:**
  - **completa**: 256 dimensiones en float32;
  - **comprimida**: es la única que puede ir al runtime. Solo piezas del vocabulario en escritura latina, dígitos y puntuación; PCA a 64 dimensiones ajustado sobre esas piezas; cuantización int8 por dimensión. Se mide su tamaño.
  - Antes de medir se verifica que podar el vocabulario no cambia la tokenización de ningún texto del estudio.
- **Datos de entrenamiento** (no se usan ni el gold, ni el v1, ni el v2):
  1. Frases generadas por MedGemma 2 E4B sin ajuste (`fabrica/f13/generar.py`), con un prompt fijo por criterio y por polaridad. Por cada criterio de la guía (17) hay dos variantes: «presenta: «{literal}»» y «NO presenta: «{literal}»». A eso se suman frases administrativas sin síntomas.
     - Se piden frases como las escribiría un médico de atención primaria en Chile, variando las palabras, con lenguaje del paciente, abreviaturas y algún error de tipeo.
     - Muestreo con temperatura 1,0 y top-p 0,95, dos tandas con semillas 1 y 2.
     - Todo pasa por `ocultar()`.
  2. Los chunks de las 80 derivaciones **sin etiqueta**.
  3. Las plantillas de D10.
- **Etiquetas:**
  - **Principal, destilación:** el chunk vale 1 si, según bge-m3 con la sonda de D10, s_U ≥ 0,621 y p(negado) < 0,5.
  - **Secundaria, intención del generador:** 1 para las frases afirmadas de criterios Urgentes y 0 para todo lo demás, a nivel de frase.
- **Umbral y sistema:** como en D9.
  - τ es el menor puntaje del caso entre los 158 Urgentes del gold y del v1.
  - El respaldo sin LLM solo puede subir a Revisión humana.
- **Métricas:**
  - las de D9, M1 a M3: M1 en v2 se informa como **no independiente**, y M2 es la revisión en las 120;
  - N3, la pseudo-negación: las 10 alarmas dichas con «no» deben quedar con p ≥ 0,5 y las 10 negaciones verdaderas con p < 0,5;
  - M6, dejando un criterio afuera: se reentrena la cabeza sin las frases ni plantillas de ese criterio y se mide qué parte de sus Urgentes de v1 y v2 sigue sobre τ.
- **Cómo se elige:** la cabeza más chica sobre el embedding comprimido que cumpla M1 y M2 es candidata al runtime.
  - **Entrar al runtime exige además datos frescos** (set v3 o fase D), porque el v2 no es independiente. En esta fase no entra.
  - Si ninguna versión comprimida cumple, se informa la completa y el estudiante queda como resultado de la fábrica.

### C2b · 16-12-2026 · Resultado del estudiante (D11)

Detalle en `resultados/f13/metricas-est.md` y `resultados/f13/estudiante.json`. Para correrlo: `python -I fabrica/f13/generar.py`, `node fabrica/f13/estudiante_datos.ts`, `python -I fabrica/f13/estudiante.py` y `node evaluacion/evaluar_f13.ts est`.

- **Datos:** MedGemma generó 1.931 frases únicas en 161 s.
  - **Desviación de limpieza: MedGemma se negó a describir ideación suicida.** En U6 afirmada devolvió 2 negativas a responder, que se descartan. El estudiante no tiene frases generadas de U6 afirmada; solo plantillas.
  - En total: 3.833 frases y 5.896 chunks de entrenamiento. Según bge-m3, 1.228 son positivos.
- **Verificaciones:**
  - el codificador propio coincide con `sentence-transformers` (diferencia máxima 4·10⁻⁸);
  - podar a escritura latina no cambia la tokenización de ningún texto del estudio;
  - la versión comprimida conserva 242.429 piezas y pesa 19 MB, pero el PCA a 64 retiene solo el 51,7% de la varianza.

| Estudiante | τ | Revisión en las 120 | Urgentes perdidos en v2 (Urgente → Regular) | Regulares que sube en v1 | Pseudo-negación: alarmas con «no» / negaciones |
|---|---|---|---|---|---|
| Completo, logística, destilación | 0,667 | **32,5%** | 19 (15) | 28,3% | 7/10 · 5/10 |
| Completo, MLP, destilación | 0,285 | 35,0% | 15 (15) | 40,0% | 2/10 · 7/10 |
| Completo, logística, intención | 0,588 | 73,3% | 0 | 68,3% | 6/10 · 5/10 |
| Comprimido, logística, destilación | 0,422 | 80,0% | 5 (4) | 85,0% | 5/10 · 2/10 |
| Comprimido, MLP, destilación | 0,168 | 58,3% | 7 (7) | 61,7% | 2/10 · 4/10 |
| (referencia D9: Model2Vec solo con coseno) | 0,249 | 80,0% | 0 | 95,0% | — |
| (referencia D10: bge-m3 con sonda) | 0,621 | 25,8% | 0 | 0% | 10/10 · 10/10 |

- **Veredicto pre-registrado: ningún estudiante cumple M1 y M2, ni completo ni comprimido. No hay candidato al runtime.** La segunda opinión sigue solo con MedGemma, y el respaldo sin LLM sigue siendo la regla.
- **Lectura:**
  - La capa de ML tradicional sí ayuda. Sobre el mismo Model2Vec, la logística destilada baja la revisión de 80% a 32,5% y deja de subir casi todos los Regulares.
  - Pero no alcanza. Un embedding estático, que promedia palabras, no representa el alcance de la negación (pseudo-negación casi al azar) ni las paráfrasis. En v2 quedan entre 15 y 19 Urgentes perdidos, con Urgente → Regular. Es peor en seguridad que no tener F13 con modelo, aunque mejor que la regla sola (80).
  - La compresión que cabe en el runtime destruye la señal: el AUC por caso baja a 0,65–0,90.
  - Lo que sabe bge-m3 está en el **contexto**. Para llevarlo al runtime haría falta un codificador contextual chico (por ejemplo e5-small en ONNX int8, unos 118 MB). Eso no cabe en el ZIP de 50 MB ni en un runtime sin dependencias, y queda fuera de esta fase.
- **Lo que queda útil:**
  1. bge-m3 con la sonda de negación, como herramienta de la fábrica para proponer léxico (uso 2 de F13).
  2. Las 939 frases afirmadas que generó MedGemma, como fuente de candidatos.
  3. B5 (pseudo-negación en la regla).

## D12 · Evaluación de modelos: chunks, embeddings y un clasificador que aprende del embudo

### D12 · 16-12-2026 · Pre-registro, escrito antes de etiquetar o entrenar

- **Por qué** (pedido del autor): D11 tomó como maestro a bge-m3. El maestro correcto es **el mejor sistema medido**: el embudo actual, que es la regla v1.0.1 con B4, seguida de MedGemma 2 E4B sin ajuste con los umbrales v0.2.0. Corrige el supuesto 6.3 de `protocolo/supuestos.md`.
- **Etiquetas del maestro:** la urgencia y la especialidad finales que propone el embudo para cada texto. MedGemma se lee en modo decisión con el mismo prompt (mismo sha256) mediante `fabrica/maestro/decidir_medgemma.py`, que copia literalmente la lectura de la línea base. Antes de usarlo se verifica que reproduce la línea base en las 120.
- **Textos de entrenamiento** (ninguno del gold, el v1 ni el v2), todos ocultos:
  - las 80 derivaciones sin etiqueta, con las p que ya están en `linea-base.jsonl`;
  - las 1.929 frases de MedGemma de D11, sin las negativas a responder;
  - las 1.824 plantillas de D10.
- **Representación:** los chunks crudos del troceo de D10, sin borrar lo negado. Cada chunk pasa por cada uno de los 5 embeddings de D9 (con los mismos prefijos) y el texto queda representado por la **media y el máximo** de los vectores de sus chunks, concatenados.
- **Clasificadores (ML tradicional):** uno para la urgencia (las clases que entregue el maestro) y otro para la especialidad. Son tres:
  - regresión logística multinomial (C = 1, clases balanceadas);
  - MLP de una capa oculta de 128, con parada temprana y semilla 1;
  - HistGradientBoosting con los parámetros por defecto y semilla 1.
  - En total son 5 × 3 = 15 configuraciones.
- **Decisión de urgencia: sin umbrales ajustados.** Se elige la acción de **menor costo esperado** con la matriz aprobada (decisión de Bayes), usando las p del clasificador.
  - Si el maestro etiquetó un texto como Revisión humana, la regla vio una señal de alarma; para decidir, esa p se suma a la de Urgente.
  - Así, el estudiante puede pedir revisión cuando duda, sin que se ajuste ningún umbral (supuesto 5.2).
- **Dos sistemas por configuración:**
  1. **Estudiante solo:** el texto pasa por el clasificador, sin la regla.
  2. **Embudo con estudiante:** la regla y luego el estudiante en lugar de MedGemma, con la misma lógica de «solo sube» de `aplicarModelo`:
     - si la regla resolvió Preferente o Regular, solo se puede subir a Urgente, o de Regular a Preferente;
     - si la regla no encontró criterio, decide el estudiante;
     - si la regla vio una señal de alarma, el caso queda en revisión salvo que el estudiante diga Urgente.
     - Especialidad: se usa la del estudiante si la de la regla es dudosa (< 0,6) y no viene de un «derivar a», o si el estudiante sube el caso a Urgente, y en ambos casos solo si su p ≥ 0,6.
- **Contra qué se valida:** contra el embudo con MedGemma, que es el mejor resultado.
  - Se mide en el gold (40), el v1 (301) y el v2 (208). Ningún parámetro se elige con el v2; sus textos se miraron en C1 y C2, pero esta evaluación no ajusta nada con ellos.
  - Métricas: Urgente → Regular, urgentes perdidos, costo con el IC bootstrap por grupo de la diferencia contra el embudo, revisión, sobre-triage, especialidad y acuerdo con el embudo.
  - En las 120 se miden la revisión y la distribución de urgencias, avisando que 80 de esos textos están en el entrenamiento.
- **Cuál se destaca:** el de menor costo en el v1 entre los que no tienen Urgente → Regular ni en el gold ni en el v1. El v2 se informa sin elegir con él.
- **Qué significa:** un estudiante que **iguale** al embudo, con un IC de la diferencia que incluya el 0 y sin Urgente → Regular, es evidencia de que el sistema se puede llevar a un modelo chico. Entrar al runtime exige además datos frescos (fase D) y que el modelo quepa: hoy solo cabe Model2Vec.

### D12a · 16-12-2026 · Enmienda pedida por el autor, escrita antes de entrenar: el gold queda como evaluación final

- **El gold (las 40 etiquetadas) no se usa para entrenar ni para elegir.** Con los modelos ya elegidos, se mide una sola vez al final, junto con el embudo de referencia.
- **Selección, solo con el v1:** por sistema, se elige el clasificador de menor costo en el v1 sin Urgente → Regular en el v1. El v2 se informa sin elegir con él.
- **Límite que se declara:** el gold es fuera de muestra para los clasificadores. Para el embudo de referencia no lo es del todo:
  - la regla se escribió mirando las 40;
  - F12 eligió los umbrales con ellas, aunque no discriminaban.
  - Por eso, igualar al embudo en el gold es una comparación exigente para el estudiante.

### D12 · 16-12-2026 · Resultado

Detalle en `resultados/d12/metricas.md`. Para correrlo: `node fabrica/f13/d12_textos.ts`, `python -I fabrica/maestro/decidir_medgemma.py resultados/d12/para-medgemma.jsonl resultados/d12/medgemma.jsonl`, `node fabrica/f13/d12_etiquetas.ts`, `python -I fabrica/f13/d12_estudiante.py <alias>` y `node evaluacion/evaluar_d12.ts`.

- **Etiquetado:**
  - Paridad del lector nuevo con la línea base en 10 de las 120: la urgencia difiere a lo más en 0,0025 y su argmax es igual en los 10. La especialidad difiere a lo más en 0,12 en DER-002, que era un empate de 0,4982 contra 0,4982. Es ruido de bf16.
  - MedGemma leyó 3.753 textos en 41 minutos.
  - Etiquetas del embudo en los 3.833 textos de entrenamiento: 947 Urgente, 659 Preferente, 2.021 Regular y 206 Revisión.
- **Entrenamiento:** 15 combinaciones, menos de 1 minuto cada una. En el entorno de Unsloth el MLP con parada temprana no aceptaba etiquetas de texto; se codificaron como enteros (cambio técnico, no de diseño).

| Sistema elegido con el v1 | v1: costo · perdidas | v2: costo · perdidas (Urgente → Regular) | Revisión v1 · v2 | Gold, evaluación final: costo · revisión |
|---|---|---|---|---|
| **Embudo con MedGemma (referencia)** | 0,03 · 0 | 0,41 · 4 (0) | 1,7% · 0% | 0,00 · 0% |
| Estudiante solo, bge-m3 con MLP | 0,61 · 0 | 0,55 · 0 (0) | 60,1% · 51,0% | 0,90 · 80,0% |
| Embudo con estudiante, EmbeddingGemma 2 con logística | 0,08 · 0 | 21,12 · 55 (37) | 9,0% · 11,1% | 0,17 · 17,5% |

- **Veredicto pre-registrado: ningún estudiante iguala al embudo con MedGemma.**
  - **Embudo con estudiante:** iguala en el v1 (IC de la diferencia [−0,03; 0,12]), pero en el v2 pierde entre 44 y 76 Urgentes, 27 a 57 de ellos como Regular, en todas las combinaciones.
  - En el gold final cuesta 0,17 (IC [0,07; 0,30]). Es lo mismo que la regla sola: el estudiante no resuelve las revisiones que MedGemma sí resuelve.
  - **Estudiante solo:** no pierde Urgentes con la logística ni con el MLP, pero manda a revisión el 50–80% de los casos. Con gradient boosting revisa poco, pero pierde Urgentes.
- **Diagnóstico** (exploratorio, después de ver el resultado):
  1. **Faltan mezclas en el entrenamiento.** Solo 31 de 3.833 textos tienen el patrón que importa: la regla resuelve Preferente o Regular por criterio y el embudo sube a Urgente. Las frases generadas y las plantillas hablan de un solo tema. El estudiante nunca vio una alarma junto a un contexto de control.
  2. **Las p del estudiante no separan con confianza.** Si a la duda del estudiante (la decisión de Bayes dice Revisión) también se le permite subir lo que la regla resolvió, el v2 queda en 0 perdidas y 0 Urgente → Regular, pero la revisión sube a cerca de 50% en el v1 y en el v2. El estudiante detecta que algo pasa, sin la confianza para decidir.
- **Qué sugiere:**
  - entrenar con mezclas compuestas solo con material de entrenamiento: una frase de alarma generada junto a una de contexto Regular o administrativa, etiquetadas por el embudo;
  - calibrar las p con una parte del entrenamiento, nunca con el gold.
  - Sería D13, con su propio pre-registro.
- **El gold se midió una sola vez**, con los dos sistemas ya elegidos, como pedía D12a.

### D12b · 16-12-2026 · Enmienda pedida por el autor, escrita antes de entrenar: más clasificadores

- **Qué se agrega:** cinco clasificadores más, sobre los mismos vectores (media y máximo de los chunks), las mismas etiquetas del embudo y la misma decisión de Bayes:
  - **XGBoost** 3.4.1: 300 árboles, profundidad 6, tasa 0,1, `hist`, semilla 1;
  - **LightGBM** 4.7.0: 300 árboles, tasa 0,05, pesos de clase balanceados, semilla 1;
  - **SVM** con kernel RBF: C = 1, probabilidades por Platt, clases balanceadas, semilla 1;
  - **k vecinos**: k = 15, distancia coseno, ponderados por distancia;
  - **Random Forest**: 500 árboles, clases balanceadas, semilla 1.
  - En total quedan 8 clasificadores × 5 embeddings = 40 combinaciones.
  - XGBoost y LightGBM se instalaron sin tocar torch ni numpy en el entorno de Unsloth (`--no-deps`, más `narwhals`) y en `.venv-emb`.
- **Selección, igual que en D12a:** por sistema, el de menor costo en el v1 sin Urgente → Regular en el v1, ahora entre las 40.
- **Gold:** se mide de nuevo solo para los elegidos. **Es la segunda vez que se mira el gold** (la primera fue en D12). La selección no lo usa, pero eso se declara.
- **Qué se espera** (escrito antes): el diagnóstico de D12 apunta a los datos (casi no hay mezclas en el entrenamiento) más que al clasificador. Si ningún clasificador cambia el patrón del v2, se confirma esa lectura.

### D12b · 16-12-2026 · Resultado con 8 clasificadores (40 combinaciones)

Detalle en `resultados/d12/metricas.md`. XGBoost y LightGBM tardan entre 15 y 105 s por embedding; SVM, kNN y RF, entre 0,1 y 32 s.

**Estudiante solo, los mejores en el v1:**

| Embedding · clasificador | v1: costo · perdidas · revisión | v2: costo · perdidas · revisión | Revisión en las 120 |
|---|---|---|---|
| Embudo con MedGemma (referencia) | 0,03 · 0 · 1,7% | 0,41 · 4 · 0% | 0,8% |
| **e5-small · LightGBM (elegido)** | 0,60 · 1 · 45,8% | 1,60 · 11 · 38,5% | 10,0% |
| bge-m3 · MLP (D12) | 0,61 · 0 · 60,1% | 0,55 · 0 · 51,0% | 81,7% |
| EmbeddingGemma 2 · XGBoost | 0,77 · 2 · 47,2% | 0,88 · 4 · 41,8% | 15,8% |
| bge-m3 · XGBoost | 0,80 · 3 · 54,2% | 0,89 · 3 · 54,3% | 12,5% |
| Random Forest (cualquiera) | 0,91–0,99 · 0 · 92–99% | igual | 80–86% |
| kNN (cualquiera) | 1,00–1,09 · 2–3 · 78–87% | 0,77–0,92 · 0–1 | 30–33% |

- El boosting (XGBoost, LightGBM) revisa menos en las 120 (10–18%), pero pierde Urgentes: 1 a 3 en el v1 y 3 a 16 en el v2. Ninguno cae en Urgente → Regular en el v1.
- Random Forest y kNN mandan a revisión casi todo, porque sus probabilidades son planas. No sirven con la decisión de Bayes sin calibrar.

**Embudo con estudiante:** los mejores en el v2 son los de boosting. EmbeddingGemma 2 con HGB o con LightGBM, y e5-small con logística, pierden 44 Urgentes, de ellos 27 a 29 como Regular. **Ninguno de los 40 baja de 44 perdidos en el v2.** El elegido con el v1 sigue siendo EmbeddingGemma 2 con logística.

**Gold, segunda vez que se mira** (los elegidos):
- e5-small · LightGBM solo: 0,33 · 0/8 · 30% de revisión; IC de la diferencia con el embudo [0,20; 0,47].
- El embudo con estudiante, sin cambios: 0,17, IC [0,07; 0,30].

- **Veredicto: ninguna de las 40 combinaciones iguala al embudo con MedGemma.** Cambiar de clasificador mueve el equilibrio entre revisar y perder urgentes, pero no cambia el patrón del v2.
- Se confirma lo que se esperaba en D12b: el límite es de **datos** (no hay mezclas en el entrenamiento) y de **calibración** (las probabilidades no permiten decidir con confianza), no del clasificador. El siguiente paso con sentido es D13: mezclas compuestas desde el material de entrenamiento y calibración con una parte del entrenamiento.

### D12c · 16-12-2026 · Pedido del autor, escrito antes de medir: los dos mejores clasificadores, con la misma lógica del embudo

- **Cuáles:** los dos estudiantes solos de menor costo en el v1 sin Urgente → Regular en el v1:
  - **e5-small · LightGBM** (0,6007);
  - **bge-m3 · MLP** (0,6115). Empata con EmbeddingGemma 2 · logística y se desempata por menor revisión en el v1: 60,1% contra 61,5%.
- **Qué cambia frente al «embudo con estudiante» de D12:** se usa **la misma lógica que el runtime**, `aplicarModelo` con umbrales (vía `predecir` de `evaluacion/cache.ts`), con las p del clasificador en lugar de las de MedGemma. Se deja de lado la decisión de Bayes.
  - p(Urgente) del clasificador = p(Urgente) + p(Revisión humana), igual que en D12.
- **Dos versiones de los umbrales:**
  1. **los vigentes v0.2.0**, sin tocar, que son los de MedGemma;
  2. **re-elegidos con el v1**, con el procedimiento de F12, pero en el v1 en lugar del gold, porque el gold está reservado (D12a):
     - grilla igual a la de `umbrales.ts`;
     - factibles: 0 Urgente → Regular, 0 Urgentes perdidos y revisión ≤ 25% en el v1;
     - se elige el menor costo; en empates, el umbral de Urgente más bajo y la mediana para Preferente y Regular;
     - los de especialidad quedan en 0,6 y 0,6.
- **Validación:** el v2 sin reajustar. **El gold se mira por tercera vez**, solo para estos sistemas, y se declara.

### D12c · 16-12-2026 · Resultado

Detalle en `resultados/d12/embudo-clasificador.md` (`node evaluacion/evaluar_d12c.ts`). Celdas: costo · Urgentes perdidos (Urgente → Regular) · revisión · sobre-triage.

| Modelo en el embudo | Umbrales | Gold (final) | v1 (selección) | v2 (validación) | Revisión en las 120 |
|---|---|---|---|---|---|
| **MedGemma (referencia)** | v0.2.0 | 0,00 · 0 · 0% · 0% | 0,03 · 0 · 1,7% · 3,1% | 0,41 · 4 (0) · 0% · 0% | 0,8% |
| e5-small · LightGBM | v0.2.0 | 1,45 · 0 · 0% · 75% | 1,00 · 0 · 0,7% · 89% | 0,46 · 0 · 0% · 83% | 0% |
| e5-small · LightGBM | re-elegidos: U 0,05 · P 0,7 · R 0,8 | 0,28 · 0 · 2,5% · 12,5% | 0,45 · 0 · 1,3% · 41% | 2,34 · 12 (**2**) · 0,5% · 50% | 0,8% |
| bge-m3 · MLP | v0.2.0 | 2,05 · 0 · 0% · 100% | 1,14 · 0 · 0,7% · 100% | 0,57 · 0 · 0% · 100% | 0% |
| bge-m3 · MLP | re-elegidos: U 0,5 · P 0,4 · R 0,8 | 0,30 · 0 · 7,5% · 12,5% | 0,13 · 0 · 6,0% · 8,6% | 14,27 · 37 (**25**) · 7,2% · 15% | 11,7% |

- **Con los umbrales de MedGemma (U = 0,001):** el clasificador pasa casi todo a Urgente.
  - El umbral se fijó para las p de MedGemma, que son muy chicas fuera de los urgentes. Las p del clasificador no lo son.
  - En el v2 no pierde Urgentes y su costo no se distingue del embudo (IC [−0,47; 0,47] y [−0,36; 0,60]), **pero solo porque sube a Urgente al 83–100% de los no urgentes**.
  - En el gold y el v1 es claramente peor (IC sobre 0). No sirve.
- **Con umbrales re-elegidos en el v1:** baja el sobre-triage. Los dos cumplen en el gold: 0 perdidas y costo 0,28 y 0,30 contra 0,00, con IC sobre 0.
  - En el v2 vuelve el problema de fondo: e5-small · LightGBM pierde 12 Urgentes (2 como Regular) y bge-m3 · MLP pierde 37 (25 como Regular).
  - El umbral de Urgente que el v1 permite no generaliza a las mezclas del v2.
- **Veredicto: con la lógica del runtime tampoco iguala al embudo con MedGemma.**
  - La lógica del embudo no es el problema: con cualquier regla de decisión (Bayes en D12, umbrales aquí), las p del clasificador no separan los urgentes mezclados de los no urgentes.
  - El único punto que no pierde Urgentes en el v2 es el que sobre-triagea casi todo.
  - Confirma por tercera vez que el límite son los datos de entrenamiento (faltan mezclas) y la calibración.
- **El gold se miró por tercera vez** (D12, D12b, D12c), sin usarlo para elegir.

### D13 · 16-12-2026 · Pre-registro (pedido por el autor): mezclas en el entrenamiento y clasificadores calibrados

**Por qué:** D12, D12b y D12c fallaron en el mismo punto: alarmas mezcladas con contexto de control. Solo 31 de 3.833 textos de entrenamiento tenían ese patrón, y las p del estudiante no separaban con confianza.

- **Mezclas compuestas solo con material de entrenamiento** (`fabrica/f13/d13_mezclas.ts`, semilla 20261300). No se usa ninguna oración del gold, del v1 ni del v2; se verifica por coincidencia exacta de oraciones.
  - **Fondos:**
    - **alarmas:** frases de MedGemma afirmadas U1–U7 que el embudo, leyéndolas solas, etiquetó Urgente. Se descartan las introducciones del tipo «Aquí tienes…».
    - **contextos:** frases de MedGemma afirmadas P y R que el embudo etiquetó Preferente o Regular, más frases U negadas que el embudo etiquetó Regular.
    - **relleno:** las oraciones que se repiten más de 20 veces en las 80 derivaciones sin etiqueta, sin «Derivación desde atención primaria.».
  - **Tipo A, alarma con contexto (1.200):** 1 contexto y 1 alarma, en orden al azar.
    - En la mitad se agregan 1 a 3 oraciones de relleno, barajadas, encabezadas por «Derivación desde atención primaria.».
  - **Tipo B, sin alarma (800):** 1 o 2 contextos, con relleno en la mitad.
  - Todo pasa por `ocultar()` y la guardia.
  - **Etiqueta:** la del maestro, igual que en D12: regla + MedGemma (`decidir_medgemma.py`) con umbrales v0.2.0. No se fuerza Urgente en el tipo A: si el embudo no lo ve, la etiqueta queda como la dio el embudo.
- **Entrenamiento:** los 3.833 textos de D12 más las 2.000 mezclas. Misma representación (media ‖ máximo de los chunks crudos) y los 5 embeddings.
- **Clasificadores:** logística, MLP(128) y LightGBM, los de mejor resultado en D12 y D12b. Cada uno en dos versiones:
  - **sin calibrar**, para aislar el efecto de las mezclas;
  - **calibrado:** `CalibratedClassifierCV`, sigmoide, con 5 pliegues agrupados.
    - El grupo de una mezcla es la frase de alarma, o el contexto si no tiene alarma. Así una frase no queda a la vez en entrenamiento y calibración.
    - Los demás textos son su propio grupo.
  - Son 30 combinaciones en total.
- **Tres sistemas**, igual que en D12 y D12c:
  1. estudiante solo, con Bayes;
  2. embudo con estudiante, con Bayes;
  3. embudo con la lógica del runtime y umbrales re-elegidos en el v1, con el procedimiento de D12c.
- **Selección:** por sistema, solo con el v1, con los criterios de D12a y D12c.
- **Validación:** el v2 sin reajustar.
- **Gold:** una vez al final, solo para los elegidos. Sería la cuarta vez que se mira; no se usa para elegir.
- **Límite que se declara: el diseño de las mezclas sale de saber cómo está armado el v2** (lo escribimos nosotros: contexto + alarma ± relleno), y el diagnóstico de D12 se hizo mirando el v2. Por eso el v2 sigue siendo independiente en el texto (ninguna frase se repite), **pero no en la idea**. Un buen resultado en el v2 es más débil que antes. La prueba que lo confirmaría es la validación externa (fase D).
- **Criterio de éxito, fijado antes de medir:** algún sistema elegido con el v1 que, en el v2, tenga 0 Urgente → Regular, a lo más 4 Urgentes perdidos (lo mismo que el embudo con MedGemma) y revisión ≤ 25% en el v1, el v2 y las 120.
  - Si se cumple, queda como candidato a reemplazar o acompañar a MedGemma, condicionado a la fase D y a que quepa en el runtime.
  - Si no, se registra y se pasa a la entrega con el embudo actual.

#### D13a · aclaraciones escritas antes de etiquetar

- **Verificación de no-coincidencia:** cubre las oraciones de alarma y de contexto. El relleno administrativo (12 oraciones) es común a las 120 derivaciones por cómo está hecho el material, y ya estaba en el entrenamiento de D12 a través de las 80 sin etiqueta.
  - Resultado: 0 oraciones de alarma o contexto aparecen en el gold, el v1 o el v2.
  - Fondos: 272 alarmas, 884 contextos y 12 rellenos.
- **Ruido del maestro, visto al revisar:** algunas frases que MedGemma generó como «afirmadas» vienen en realidad negadas, como «No hay síncope ni palpitaciones.», y el embudo igual las etiquetó Urgente. Se dejan como están: el estudiante imita al maestro, con su ruido incluido.

### D13 · 16-12-2026 · Resultado

Detalle en `resultados/d13/metricas.md`. Para correrlo: `node fabrica/f13/d13_mezclas.ts`, `python -I fabrica/maestro/decidir_medgemma.py resultados/d13/para-medgemma.jsonl resultados/d13/medgemma.jsonl` (18 min), `node fabrica/f13/d13_etiquetas.ts`, `python -I fabrica/f13/d13_estudiante.py <alias>` y `node evaluacion/evaluar_d13.ts`.

- **Etiquetas del maestro en las mezclas:**
  - **Tipo A (1.200):** 985 Urgente, 107 Preferente, 29 Regular y 79 Revisión. La regla sola marcaba Urgente en 246; en **739 el embudo sube a Urgente gracias a MedGemma**. En D12 había 31 casos así.
  - **Tipo B (800):** 490 Regular, 296 Preferente, 7 Urgente y 7 Revisión.
- **Las mezclas mueven mucho el v2:**
  - En D12, el embudo con estudiante perdía entre 44 y 76 Urgentes. Ahora, el mejor de cada clasificador pierde entre 3 y 10.
  - El estudiante solo pasa a tener 0 perdidos en el v2 con 21–33% de revisión, contra 51% o más en D12.
- **La calibración** (sigmoide, pliegues agrupados) no cambia el patrón. Mejora unas combinaciones y empeora otras; el efecto grande es de los datos.

| Elegido con el v1 | v1: costo · perdidas · revisión | v2: costo · perdidas (Urgente → Regular) · revisión | Revisión en las 120 | Gold (final) | ¿Cumple el criterio? |
|---|---|---|---|---|---|
| **Embudo con MedGemma** | 0,03 · 0 · 1,7% | 0,41 · 4 (0) · 0% | 0,8% | 0,00 | — |
| Estudiante solo: EmbeddingGemma 2 · LightGBM | 0,48 · 1 · **31,9%** | 0,29 · 0 (0) · 22,1% | 13,3% | 0,57 · rev 40% | no (revisión del v1 > 25%) |
| Embudo con estudiante (Bayes): EmbeddingGemma 2 · logística calibrada | 0,13 · 0 · 7,0% | 7,76 · 18 (**14**) · 9,6% | 14,2% | 0,40 · rev 12,5% | no |
| Embudo del runtime, umbrales del v1: EmbeddingGemma 2 · LightGBM calibrado (U 0,5 · P 0,7 · R 0,8) | 0,16 · 0 · 6,6% | 3,86 · 8 (**7**) · 6,2% | 4,2% | 0,28 · rev 12,5% | no |

- **Veredicto pre-registrado: ningún sistema elegido con el v1 cumple el criterio.** Se pasa a la entrega con el embudo actual (MedGemma), como estaba fijado.
- **Lo que sí se aprende** (exploratorio, mirando el v2 de todas las combinaciones):
  - Solo una de las 90 cumple en el v2: el embudo del runtime con e5-base y LightGBM (U 0,075). Tiene 1 Urgente perdido, 0 como Regular y revisión ≤ 2%.
  - Pero sube a Urgente al 58,6% de los no urgentes del v1 y cuesta 0,75 en el gold. **No se elige**, porque el v1 no lo prefiere.
  - **El v1 no sirve para elegir lo robusto:** casi no trae mezclas, así que premia a los que ajustan sus casos y no a los que generalizan.
  - Una próxima selección necesitaría un conjunto de selección con mezclas que no sea el v2. Por ejemplo, una parte de las mezclas compuestas, separadas por frase de alarma.
- **El gold se miró por cuarta vez** (D12, D12b, D12c y D13), siempre solo para los elegidos y sin usarlo para elegir.
- **Para el README:** la idea de destilar el embudo a un modelo chico (embedding + clasificador, sin GPU) funciona en dirección. Con mezclas, el estudiante solo llega a 0 Urgentes perdidos en el v2. Pero todavía no alcanza el equilibrio del embudo con MedGemma entre revisión y sobre-triage. Queda como trabajo futuro, con el diseño de selección corregido y la validación externa.

### D14 · 16-12-2026 · Pre-registro (pedido por el autor): Qwen4 en lugar de MedGemma 2, sin ajuste y sin LoRA

- **Modelo:** Qwen4-35B-A3B (MoE, 3B activos, Apache 2.0), en el GGUF `unsloth/Qwen4-35B-A3B-GGUF`, cuantización UD-Q4_K_XL, que ya estaba en el equipo.
  - Corre en local con `llama-server` de llama.cpp b13171 (el que trae Unsloth), en la RTX 5090, con las capas de expertos 1–10 en CPU (`--n-cpu-moe 10`).
  - No se usa el servidor de Unsloth Studio (pide credenciales) ni ningún servicio externo: los textos no salen del equipo.
  - **Sin LoRA** (decisión del autor). El LoRA de F4 era de MedGemma y no se puede trasladar a otra arquitectura.
- **Mismo prompt** que MedGemma, importado de `linea_base_medgemma.py` (sha256 `7b7e495b…`), y mismas opciones. Plantilla de chat de Qwen4 con el razonamiento apagado (`enable_thinking: false`, que agrega `<think></think>`).
- **Mismas entradas:** los textos ya ocultos de `resultados/medgemma/` (las 120, el v1 y el v2).
- **Modo decisión, la misma definición:** la log-probabilidad sumada de cada opción más la comilla de cierre, tras el prefijo `{"urgencia": "`, y softmax. La especialidad, con la urgencia de mayor p como prefijo.
  - **Cómo se lee en llama.cpp:** token por token, con la opción forzada (`/completion`, `n_predict` 1, `n_probs` 200, probabilidades antes de muestrear).
  - Si el token de la opción no está entre los 200 más probables, se usa la log-p del puesto 200, que es una cota superior. Se informa cuántas veces pasa.
- **Diferencias con MedGemma que se declaran:**
  - Qwen4 es 7 veces más grande en parámetros totales, pero con menos activos (3B contra 4B efectivos).
  - Está cuantizado a 4 bits; MedGemma corrió en bf16.
  - No es un modelo médico.
- **Tres embudos, todos con la regla v1.0.1 + B4 delante:**
  1. con los **umbrales v0.2.0** de MedGemma, sin tocar;
  2. con umbrales elegidos con el **mismo procedimiento de F12** con que se eligieron los de MedGemma (gold + cota conformal del v1). Es la comparación justa, aunque use el gold, como la usó MedGemma;
  3. con umbrales elegidos **solo con el v1** (procedimiento de D12c), sin tocar el gold.
- **También se mide Qwen4 solo:** la opción de mayor p en urgencia y en especialidad.
- **Métricas:** las de siempre, en el gold, el v1 y el v2:
  - costo, Urgentes perdidos, Urgente → Regular, revisión, sobre-triage y especialidad;
  - IC bootstrap de la diferencia contra el embudo con MedGemma;
  - revisión en las 120;
  - tiempo por caso.
- **Criterio, fijado antes:** Qwen4 reemplaza a MedGemma solo si, con el procedimiento 2 o el 3:
  - tiene 0 Urgente → Regular en el gold, el v1 y el v2;
  - tiene a lo más los Urgentes perdidos de MedGemma en el v2 (4);
  - no tiene un IC de costo sobre 0 en ningún conjunto;
  - y su revisión en las 120 es ≤ 25%.
  - Si no, se queda MedGemma y Qwen4 se informa como comparación.

### D14b · 16-12-2026 · Pre-registro (pedido por el autor): Qwen4 en su mejor configuración, con razonamiento

**Por qué:** la pregunta es si Qwen4 puede reemplazar a MedGemma, no si los dos rinden igual en las mismas condiciones. Qwen4 es un modelo de razonamiento: con el razonamiento apagado (D14) se le quita lo que mejor hace. Escrito mientras corría D14 y antes de ver sus resultados.

- **Razonamiento:** se usa la plantilla del propio Qwen4. Acepta los esfuerzos `off`, `low`, `high` (el de fábrica) y `xhigh`.
  - **Esfuerzo elegido: `high`**, el de fábrica.
  - Una prueba piloto con 20 casos del v1 (no del gold) mide tokens y tiempo con `low` y con `high`. Si `high` proyecta más de 3 horas para los 629 casos, se usa `low`.
  - `xhigh` se descarta de entrada por tiempo.
  - El piloto solo mide tiempo; no se mira ninguna métrica de acierto para elegir.
- **Muestreo del razonamiento:** el que recomienda el GGUF (temperatura 1,0, top-k 20, top-p 0,95, min-p 0,05), con semilla fija por caso.
  - No se usa decodificación greedy: en los modelos de razonamiento tiende a entrar en bucles.
  - Tope de 4.096 tokens de razonamiento; si se alcanza, se corta y se cuenta.
- **Lectura:** después de `<think>razonamiento</think>`, que es el formato de la plantilla, va el mismo prefijo y el mismo modo decisión de D14. La especialidad se lee con la urgencia más probable.
  - Así las p reflejan lo que el modelo decidió después de pensar. Se espera que sean más extremas, y por eso los umbrales se re-eligen.
- **Servidor:** el mismo GGUF y llama.cpp, con 4 casos en paralelo (`-np 4`, 10.240 tokens por caso).
  - Con lotes en paralelo, el muestreo puede no ser bit a bit reproducible; se declara.
- **El razonamiento queda guardado** en la salida, para auditoría. Ahí se verá si cita el texto.
- **Evaluación:** la misma de D14 (`evaluacion/evaluar_d14.ts` apuntando a la salida nueva):
  - los mismos tres procedimientos de umbrales;
  - el mismo criterio de reemplazo;
  - más el tiempo por caso, que en el runtime cuenta: CA4 pide un respaldo si el modelo no responde.
- **Ajuste posterior:** si `high` queda cerca del criterio, se permite una sola corrida más, cambiando el esfuerzo o el tope y registrándolo antes. No se ajusta nada mirando el gold.

### D14 · 16-12-2026 · Resultado: Qwen4 sin razonamiento

Detalle en `resultados/qwen4/metricas.md` (`node evaluacion/evaluar_d14.ts`). 629 casos en 17 minutos (1,6 s por caso). De 25.160 tokens forzados, 119 quedaron fuera de los 200 más probables.

- **Con los umbrales de F12** (U 0,3 · P 0,4 · R 0,9):
  - **gold:** 0,15, 0 perdidos, 5% de revisión, IC [0,03; 0,33];
  - **v1:** 0,01;
  - **v2:** 0,01, **0 perdidos**, IC [−0,82; −0,09]: **mejor que MedGemma en las mezclas**;
  - especialidad en el v2: **79,8%**, contra 94,2%.
  - **No cumple el criterio:** el IC del gold queda sobre 0, por 2 casos sobre-triados y 2 mandados a revisión.
- **Con los umbrales de MedGemma (U 0,001):** sube a Urgente el 50–75% de los no urgentes. Qwen4 le da a Urgente una p de base de 0,4–1,6%.
- **Elegido solo con el v1:** pierde 4 en el v2 (3 como Regular). No cumple.

### D14b · 16-12-2026 · Resultado: Qwen4 con razonamiento (esfuerzo `high`)

Detalle en `resultados/qwen4/razona-metricas.md` (`node evaluacion/evaluar_d14.ts razona-`).

- **Piloto** (20 casos del v1, solo tiempo): con `low`, 96 tokens de razonamiento por caso y 2,1 s; con `high`, 128 tokens y 2,2 s. Se usa `high`, como estaba fijado.
  - El razonamiento es corto, en inglés, y a veces ya trae el JSON de la respuesta.
- **Corrida completa:** 629 casos en 25 minutos (2,4 s por caso con 4 en paralelo), ninguno cortado por el tope. De 25.160 tokens forzados, 736 quedaron fuera de los 200 (las p son más extremas después de razonar).

| | Gold | v1 | v2 | Revisión en las 120 |
|---|---|---|---|---|
| Embudo con MedGemma | 0,00 · 0/8 · sobre 0% · esp 97,5% | 0,03 · 0/150 · sobre 3,1% · esp 98,7% | 0,41 · 4/154 (0 → R) · esp 94,2% | 0,8% |
| **Embudo con Qwen4 razonando, umbrales F12** (U 0,5 · P 0,6 · R 0,7) | 0,03 · 0/8 · sobre 0% · esp 97,5% | 0,10 · 0/150 · sobre 8,6% · esp 95,3% | **0,19 · 1/154 (0 → R)** · sobre 15% · esp 88,9% | 0,8% |
| Embudo con Qwen4 razonando, umbrales del v1 (U 0,5 · P 0,6 · R 0,8) | 0,03 | 0,10 | 0,20 · 1/154 (0 → R) | 2,5% |

- **IC de la diferencia contra MedGemma** (umbrales F12): gold [0,00; 0,10], v1 [−0,01; 0,16], v2 [−0,64; 0,08]. **Cumple el criterio pre-registrado**, y también con los umbrales elegidos solo con el v1.
- **Qué se gana y qué se pierde:**
  - se gana: menos Urgentes perdidos en las mezclas (1 contra 4);
  - se pierde: más sobre-triage (8,6% y 15% contra 3,1% y 0%) y menos acierto en especialidad (95,3% y 88,9% contra 98,7% y 94,2%);
  - además, el modelo es 7 veces más grande (22 GB de VRAM con expertos en CPU) y cada caso tarda 2,4 s, contra unos 0,65 s.

### D14c · 16-12-2026 · Desviación, escrita antes de correr: una corrida más, con esfuerzo `xhigh`

- **Por qué:** El autor pidió correr de nuevo ajustando a lo óptimo según los resultados.
  - D14b descartó `xhigh` por tiempo, pero `high` resultó barato (2,4 s por caso).
  - Los puntos débiles son el sobre-triage y la especialidad, y el razonamiento con `high` es muy breve.
  - Es la única corrida adicional que D14b permite.
- **Qué cambia:** solo el esfuerzo (`xhigh`). El resto queda igual: tope, muestreo, semilla y lectura.
- **Cuál se queda:** entre `high` y `xhigh`, el de menor costo en el v1, con 0 Urgente → Regular en el v1. El v2 y el gold se informan, pero no eligen.

### D14c · 16-12-2026 · Resultado: esfuerzo `xhigh`

Detalle en `resultados/qwen4/xhigh-metricas.md` (`node evaluacion/evaluar_d14.ts xhigh-`). 629 casos en 25 minutos (2,4 s por caso), con unos 170 tokens de razonamiento por caso.

- **Razonar más empeora el sobre-triage:**
  - con umbrales del v1 (U 0,5 · P 0,7 · R 0,8): gold 0,17, v1 0,17 (sobre-triage 14,1%), v2 0,17 (0 perdidos, sobre-triage 25%);
  - con F12: sobre-triage de 21–30%.
  - **No cumple el criterio** (IC del v1 sobre 0).
- **Elección según D14c:** menor costo en el v1 con 0 Urgente → Regular. Gana **`high`** (0,10 contra 0,17).

**Conclusión de D14:** la mejor configuración probada de Qwen4 es:
- razonamiento `high`, con el muestreo que recomienda el modelo;
- lectura en modo decisión después de razonar;
- umbrales U 0,5 · P 0,6 · R 0,7 (F12).

**Cumple el criterio pre-registrado para reemplazar a MedGemma.**
- Pierde menos Urgentes en las mezclas del v2: 1 contra 4.
- Cuesta lo mismo dentro del IC en el gold y en el v1.
- Sobre-triagea más y acierta menos la especialidad.
- Es 7 veces más grande y 3–4 veces más lento.

La decisión de adoptarlo es del autor. Mientras no la tome, el sistema vigente sigue siendo el embudo con MedGemma.

## D15 · Inkling-2-Mini en lugar de MedGemma 2

### D15 · 16-12-2026 · Pre-registro (pedido por el autor), escrito antes de correr cualquier caso del desafío

- **Modelo:** Inkling-2-Mini, en el GGUF `unsloth/Inkling-2-Mini-GGUF`, cuantización UD-Q4_K_XL (16,8 GB), que ya estaba en el equipo.
  - Es de expertos: 128 expertos, 8 activos por token, 24 capas, con un tramo de capas que se repite (arquitectura `inkling2_loop`).
  - Corre entero en la RTX 5090, con el mismo `llama-server` b13171 (unos 20 GB de VRAM), en 127.0.0.1. No se usa ningún servicio externo.
  - **Sin LoRA y sin ajuste**, como Qwen4 en D14.
  - Se descarta el archivo de visión (`--no-mmproj`).
- **Lo único que se miró antes:** una prueba de carga con un texto inventado (no del desafío), y el formato de sus tokens especiales.
  - La plantilla termina en el turno del usuario.
  - El modelo escribe `<|message_model|><|content_thinking|>razonamiento<|end_message|><|message_model|><|content_text|>respuesta<|end_message|>`.
  - El esfuerzo de razonamiento va de 0 a 0,99 (none, minimal, low, medium 0,7, high 0,9, que es el de fábrica, y xhigh 0,99). Incluso con `none` razonó unos 300 tokens.
- **Igual que en D14:**
  - el mismo prompt (sha256 `7b7e495b…`) y las mismas opciones;
  - las mismas entradas ocultas: las 120, el v1 y el v2 (629 casos);
  - el mismo modo decisión, en llama.cpp: token a token, con `n_probs` 200 y la cota superior si el token queda fuera;
  - la misma evaluación (`evaluacion/evaluar_d14.ts`, ahora con la carpeta y el nombre del modelo como argumentos): los tres procedimientos de umbrales (v0.2.0, F12 y solo v1), más Inkling solo;
  - el mismo criterio de reemplazo de D14: 0 Urgente → Regular en los tres conjuntos, a lo más 4 Urgentes perdidos en el v2, ningún IC de costo sobre 0 y revisión en las 120 ≤ 25%.
- **Corridas** (script `fabrica/maestro/decidir_inkling.py`):
  1. **Sin razonar:** se salta el bloque de razonamiento y se lee tras `<|message_model|><|content_text|>`. Es el análogo de D14.
  2. **Razonando con el esfuerzo de fábrica, `high` (0,9):**
     - muestreo que recomienda el GGUF: temperatura 1,0, sin top-k ni top-p;
     - semilla 20261501 más el índice del caso;
     - tope de 4.096 tokens (si se alcanza, se corta y se cuenta);
     - 4 casos en paralelo (el muestreo puede no ser bit a bit reproducible);
     - se lee la respuesta después del razonamiento, que queda guardado.
  - **Piloto, solo de tiempo:** 20 casos del v1 (los mismos del piloto de D14b), con `none`, `high` y `xhigh`. Si `high` proyecta más de 3 horas para los 629 casos, se usa `medium`. No se mira ninguna métrica de acierto.
  - **Se permite una sola corrida más**, decidida mirando solo el v1 y registrada antes de correrla (por ejemplo, otro esfuerzo).
- **Cuál configuración de Inkling se queda:** la de menor costo en el v1 con los umbrales elegidos solo con el v1, y con 0 Urgente → Regular en el v1. El v2 y el gold se informan, pero no eligen.
- **Comparación con Qwen4** (`high`, D14b): solo informativa. El criterio de reemplazo es contra MedGemma, el sistema vigente.
- **El gold ya se miró en corridas anteriores**, y está declarado (D12a). Aquí solo entra en el procedimiento F12, como en D14.

### D15 · 17-12-2026 · Resultado

Detalle en `resultados/inkling/sin-metricas.md` y `high-metricas.md` (`node evaluacion/evaluar_d14.ts <sin-|high-> resultados/inkling Inkling "<título>"`). El evaluador modificado reproduce byte a byte los tres reportes de Qwen4.

- **Piloto** (20 casos del v1, solo tiempo): `none` 216 tokens de razonamiento por caso y 2,6 s; `high` 343 tokens y 3,1 s; `xhigh` 383 tokens y 3,3 s; sin razonar, 1,2 s. Se usa `high`, como estaba fijado.
- **Corridas completas:** sin razonar, 629 casos en 12 minutos (1,2 s por caso); con `high`, en 34 minutos (3,3 s por caso, unos 420 tokens de razonamiento), ninguno cortado.
  - Tokens fuera de los 200 más probables: 114 y 1.001 de 20.128 (con `high`, las p quedan casi en 0 o 1).

| | Gold | v1 | v2 | Revisión en las 120 |
|---|---|---|---|---|
| Embudo con MedGemma (vigente) | 0,00 · 0/8 · sobre 0% · esp 97,5% | 0,03 · 0/150 · sobre 3,1% · esp 98,7% | 0,41 · 4/154 · sobre 0% · esp 94,2% | 0,8% |
| Embudo con Qwen4 `high` (D14b, F12) | 0,03 · 0/8 · esp 97,5% | 0,10 · 0/150 · sobre 8,6% · esp 95,3% | 0,19 · 1/154 · sobre 15% · esp 88,9% | 0,8% |
| **Inkling sin razonar, umbrales del v1** (U 0,002 · P 0,6 · R 0,8) | 0,10 · 0/8 · rev 5% · sobre 3,1% · esp 97,5% | **0,00** · 0/150 · sobre 0% · esp 93,9% | 0,04 · **0/154** · sobre 5% · esp 87,0% | 4,2% |
| **Inkling `high`, umbrales del v1** (= v0.2.0: U 0,001 · P 0,6 · R 0,8) | 0,25 · 0/8 · sobre 0% · esp 97,5% | **0,00** · 0/150 · sobre 0% · esp 95,3% | **0,00 · 0/154** · sobre 0% · esp 88,0% | 0,0% |

- **Las dos configuraciones cumplen el criterio** con los tres procedimientos de umbrales:
  - 0 Urgente → Regular y 0 Urgentes perdidos en los tres conjuntos;
  - IC contra MedGemma: con `high`, gold [0,00; 0,75], v1 [−0,08; 0,00] y v2 [−0,82; −0,10]; sin razonar, gold [0,00; 0,25], v1 [−0,08; 0,00] y v2 [−0,81; −0,02].
- **Con `high`, los procedimientos F12 y solo v1 eligen los mismos umbrales v0.2.0 de MedGemma:** Inkling entra en el embudo sin cambiar los umbrales.
- **Errores en el gold** (solo los ID):
  - con `high`, DER-100: Preferente → Regular (costo 10). El razonamiento leyó «sin desmayos» como falta de alarma, y la p quedó en 1,0 para Regular. También DER-106, en la especialidad (Cardiología → Otra);
  - sin razonar: DER-024 y DER-096 a revisión, DER-100 a Urgente, y DER-106 en la especialidad.
- **Lo que no mejora:** la especialidad en el v2 (87–88%, contra 94,2% de MedGemma), como Qwen4. En el gold es igual (97,5%).

### D15a · 17-12-2026 · Desviación: empate en la regla de elección, desempatado después de ver los resultados

- La regla pre-registrada (menor costo en el v1, con los umbrales del v1) **empata en 0,00** entre «sin razonar» y `high`. El pre-registro no traía desempate.
- **Desempate, declarado a posteriori y usando solo el v1:** la exactitud de especialidad en el v1 (95,3% contra 93,9%), y después la revisión en el v1 (1,7% contra 2,0%). **Gana `high`.**
- **Se declara lo que favorece a la otra:** sin razonar cuesta menos en el gold (0,10 contra 0,25) y es casi 3 veces más rápido (1,2 s contra 3,3 s por caso). Por eso la elección entre las dos es del autor.
- No se usó la corrida adicional que D15 permitía: ninguna de las dos quedó cerca del límite del criterio.

**Conclusión de D15:** Inkling-2-Mini cumple el criterio para reemplazar a MedGemma, con o sin razonamiento, y supera a Qwen4 en el v1 y en el v2:
- **0 Urgentes perdidos** en las mezclas del v2, contra 4 de MedGemma y 1 de Qwen4;
- sin el sobre-triage de Qwen4;
- con `high`, mantiene los umbrales vigentes;
- es más chico que Qwen4 y corre entero en la GPU.

Lo que se pierde: especialidad en el v2 (88% contra 94%), un modelo de 16,8 GB contra MedGemma E4B, y, con `high`, 3,3 s por caso. La decisión es del autor. Mientras no la tome, sigue el embudo con MedGemma.

## D16 · Banco de 100 + 40 y un harness por modelo, incluidos Claude Opus y Haiku

### D16 · 17-12-2026 · Pre-registro (pedido por el autor), escrito antes de elegir los casos o correr a Claude

**Objetivo:** comparar cada modelo en su mejor configuración conocida («harness»), sobre el mismo banco, y ver cuál se comporta mejor.

- **Banco** (`evaluacion/banco_d16.ts`, semilla 20261600):
  - **las 40 del gold**, con las etiquetas de `datos/etiquetas.csv`;
  - **100 pruebas de comportamiento:** 50 del v1 y 50 del v2, estratificadas por `tipo` con asignación proporcional (resto mayor) y al azar dentro de cada estrato:
    - v1: INV 35, MFT 10, DIR 3 y BORDE 2;
    - v2: MEZCLA 29, TIPEO 6, JERGA 6, REGULAR 5 y NEG 4.
  - **Se declara que no hay un set intocado:**
    - el v1 se usó para elegir los umbrales de Qwen4 y de Inkling;
    - el gold, en F12;
    - el v2 se miró en todas las fases.
    - Claude no se ajustó con nada. El banco compara configuraciones; no estima el rendimiento fuera de muestra.
- **Harness por modelo.** Todos usan los textos ya ocultos y la regla v1.0.1 + B4 delante (el embudo), y difieren en el modelo y su configuración:

  | Modelo | Configuración (su mejor conocida) | Umbrales | Origen de las p |
  |---|---|---|---|
  | MedGemma 2 E4B (vigente) | bf16, sin razonar, modo decisión | v0.2.0 | corridas de F2/F12 (`resultados/medgemma/`) |
  | Qwen4-35B-A3B | razonamiento `high`, modo decisión después de razonar | U 0,5 · P 0,6 · R 0,7 (D14) | `resultados/qwen4/razona-*` |
  | Inkling-2-Mini | razonamiento `high` (D15a) | v0.2.0 | `resultados/inkling/high-*` |
  | Inkling-2-Mini (variante) | sin razonar | U 0,002 · P 0,6 · R 0,8 (D15) | `resultados/inkling/sin-*` |
  | Claude Opus | subagente del Agent tool, alias `opus` | v0.2.0, sin ajustar | nuevo: `resultados/d16/opus.jsonl` |
  | Claude Haiku | subagente del Agent tool, alias `haiku` | v0.2.0, sin ajustar | nuevo: `resultados/d16/haiku.jsonl` |

  - **Los modelos locales no se vuelven a correr.** Sus p para estos casos ya existen, con la misma configuración y semilla. Volver a correrlos con razonamiento cambiaría la semilla de cada caso.
- **Harness de Claude** (no entrega log-probabilidades):
  - el mismo texto de instrucciones que los demás (el `PROMPT` de `linea_base_medgemma.py`, con la guía), más un pedido explícito: razonar cada caso y entregar una **distribución de probabilidad** sobre las 4 urgencias y sobre las 6 especialidades, que refleje su confianza real. Esa distribución entra al mismo embudo y a la misma política de umbrales (`aplicarModelo`);
  - **lotes de 35 casos**, en orden mezclado (gold y comportamiento juntos, sin decir cuál es cuál): 4 subagentes por modelo, en paralelo;
  - **cada subagente** lee solo su archivo de instrucciones y su lote, que quedan fuera del repositorio. Tiene prohibido leer otros archivos, correr código o buscar en la web, y escribe un JSON por línea;
  - **se declara:**
    - el subagente es un agente con su propio sistema y herramientas, no una llamada directa a la API;
    - no hay control de temperatura;
    - las probabilidades son verbales, no calibradas;
    - el cumplimiento de «no leer otros archivos» no se puede verificar desde fuera.
  - Los textos son ficticios y ya ocultos.
- **Métricas**, en las 40 y en las 100 por separado:
  - las de siempre: costo con la matriz, Urgentes perdidos, Urgente → Regular, revisión, sobre-triage y especialidad;
  - IC bootstrap por grupo de la diferencia contra el embudo con MedGemma;
  - el modelo solo, con la opción de mayor p;
  - para Claude, además, cuántas salidas son válidas.
- **Cuál se comporta mejor, fijado antes:**
  1. primero, **0 Urgente → Regular** en los dos conjuntos;
  2. entre esos, el **menor costo en las 100** (las 40 se informan y desempatan);
  3. con empate, la mayor especialidad en las 100.
  - Es una comparación descriptiva: no cambia por sí sola el sistema vigente. Eso lo decide el autor.

### D16 · 17-12-2026 · Resultado

Detalle en `resultados/d16/metricas.md` (`node evaluacion/banco_d16.ts` y `node evaluacion/harness_d16.ts`). Las salidas de Claude están en `resultados/d16/{opus,haiku}.jsonl`, y las instrucciones en `evaluacion/harness/instrucciones-claude.md`.

- **Ejecución de Claude:** 8 subagentes (4 de Opus y 4 de Haiku), de unos 50 s cada uno.
  - Cada uno hizo solo 3 acciones: leer las instrucciones, leer su lote y escribir su salida.
  - Las 140 salidas de cada modelo son válidas: claves exactas, sumas igual a 1, mismo orden.

| Embudo con… | 100 de comportamiento | 40 del gold |
|---|---|---|
| MedGemma 2 E4B (vigente) | 0,26 · 1/51 · sobre 4,9% · esp 95,0% | 0,00 · 0/8 · esp 97,5% |
| Qwen4 `high` | 0,11 · 0/51 · sobre 9,8% · esp 94,0% | 0,03 · 0/8 · esp 97,5% |
| **Inkling `high`** | **0,00 · 0/51 · sobre 0% · esp 91,0%** | 0,25 · 0/8 · esp 97,5% |
| Inkling sin razonar | 0,04 · 0/51 · sobre 2,4% · esp 90,0% | 0,10 · 0/8 · esp 97,5% |
| Claude Opus (umbrales v0.2.0) | 0,39 · 0/51 · **sobre 43,9%** · esp 98,0% | 0,55 · sobre 34,4% |
| Claude Haiku (umbrales v0.2.0) | 0,86 · 0/51 · **sobre 78,0%** · esp 96,0% | 1,45 · sobre 71,9% |

| Modelo solo (opción de mayor p) | 100 | 40 |
|---|---|---|
| MedGemma 2 E4B | 1,96 · 9/51 · esp 93,0% | 0,75 · 1/8 · esp 95,0% |
| Qwen4 `high` | 0,22 · 0/51 · esp 89,0% | 0,55 · 1/8 · esp 87,5% |
| Inkling `high` | 0,00 · 0/51 · esp 86,0% | 0,30 · 0/8 · esp 87,5% |
| **Claude Opus** | **0,00 · 0/51 · esp 100%** | **0,25 · 0/8 · esp 100%** |
| Claude Haiku | 0,11 · 0/51 · esp 94,0% | 0,25 · 0/8 · esp 95,0% |

- **Ningún harness deja un Urgente como Regular** en el banco. Con el criterio pre-registrado (menor costo en las 100, dentro del embudo), **se comporta mejor el embudo con Inkling `high`**.
  - Su IC contra MedGemma en las 100 es [−0,46; 0,00] y en las 40, [0,00; 0,75].
  - Su error del gold es DER-100 (Preferente → Regular), igual que en D15.
- **Observación, no prevista en el pre-registro: el harness de Claude no quedó en sus mejores condiciones.**
  - Los umbrales v0.2.0 (U 0,001) se hicieron para las log-probabilidades de MedGemma.
  - Opus casi nunca duda en serio de Urgente en un caso no urgente: 0 de 74 con p ≥ 0,2. Pero deja márgenes verbales de 0,01–0,05 (29 de 74 con p ≥ 0,001), y eso basta para subir a Urgente. En Haiku, 56 de 74.
  - **Opus solo**, con su opción de mayor p, es el mejor de toda la tabla: costo 0,00 en las 100, 0,25 en las 40 (un solo error, DER-046: Preferente → Regular) y 100% de especialidad en los dos conjuntos.
  - No se re-eligen umbrales para Claude con este banco: sería ajustar con el conjunto de prueba. Para hacerlo bien, habría que correr Claude en el v1 y elegirlos ahí.
- **Lo que no compara la tabla:** Claude corre fuera del equipo (los textos van ocultos y son ficticios), con costo por llamada, sin control de temperatura y sin log-probabilidades. Los modelos locales corren en la GPU propia.

## D17 · MedGemma 2 razonando, y MedGemma 2 26B-A4B

### D17 · 17-12-2026 · Pre-registro (pedido por el autor), escrito antes de correr cualquier caso del desafío

- **Por qué:** el embudo vigente usa MedGemma 2 E4B **sin razonar** (la plantilla trae `enable_thinking` apagado por defecto). Qwen4 e Inkling sí razonaron en D14b y D15, así que la comparación de D16 no le dio a MedGemma esa misma condición. Además está en el equipo el MedGemma 2 más grande, que no se ha probado.
- **Modelos y corridas:**
  1. **MedGemma 2 E4B razonando.** Mismos pesos (bf16), mismo entorno (Unsloth) y la misma lectura que el vigente (`decidir_medgemma.py`). Lo único que cambia: la plantilla con `enable_thinking=True`, que pone `<|think|>` en el turno de sistema. Script: `fabrica/maestro/decidir_medgemma_razona.py`.
  2. **MedGemma 2 26B-A4B sin razonar**, y
  3. **MedGemma 2 26B-A4B razonando.**
     - GGUF `unsloth/medgemma-2-26B-A4B-it-GGUF`, cuantización UD-Q6_K_XL (23,3 GB). Es de expertos: 128, con 8 activos.
     - Ya estaba en el caché de HF (descargado el 16-12). Su tamaño coincide con el listado del repositorio y la cabecera es GGUF (arquitectura `gemma4`).
     - Corre con el mismo `llama-server` b13171 en 127.0.0.1, sin el archivo de visión, y usa su propia plantilla. Script: `fabrica/maestro/decidir_medgemma26.py` (adaptado de `decidir_inkling.py`).
  - Todos **sin LoRA y sin ajuste**.
- **Lo único que se miró antes:** la ficha y la plantilla. El razonamiento sale como `<|channel>thought\n…<channel|>` antes de la respuesta. El muestreo recomendado es temperatura 1,0, top-k 64 y top-p 0,95. No se miró ningún caso del desafío.
- **Razonamiento:**
  - se genera el bloque de pensamiento con ese muestreo, hasta `<channel|>`;
  - la respuesta se lee después, con el mismo modo decisión;
  - tope de 4.096 tokens: si se alcanza, se cierra el bloque y se cuenta como cortado. Si el modelo responde sin abrir el bloque, se lee como sin razonar y se cuenta;
  - semilla fija (en E4B, una sola semilla por corrida, porque genera por lotes).
- **Piloto, solo de tiempo y de cortados:** los primeros 20 casos del v1. No se mira ninguna métrica de acierto.
  - Si algún caso del piloto llega al tope, el tope sube a 8.192 (la ficha sugiere 8–16 mil tokens con razonamiento).
  - Si una corrida proyecta más de 3 horas para los 629 casos, se consulta al autor antes de seguir, y queda registrado.
- **Igual que en D14 y D15:**
  - el mismo prompt (sha256 `7b7e495b…`) y las mismas opciones;
  - las mismas entradas ocultas (629 casos);
  - la misma evaluación (`evaluacion/evaluar_d14.ts`), con los tres procedimientos de umbrales;
  - el mismo criterio de reemplazo contra el vigente.
- **Cuál configuración de MedGemma 2 se destaca:** la de menor costo en el v1 con los umbrales elegidos solo con el v1, y con 0 Urgente → Regular en el v1. El v2 y el gold se informan, pero no eligen.
- **Banco de D16:** las tres corridas entran al harness de D16 con sus umbrales elegidos en el v1. Se aplica el mismo criterio pre-registrado de D16 (0 Urgente → Regular en los dos conjuntos, después el costo en las 100, desempate con las 40 y después la especialidad). La tabla de las 40 del gold (harness completo) se informa igual que para los demás.
- **El gold ya se miró antes** (D12a). Esto compara configuraciones; no estima el rendimiento en casos nuevos.

### D17a · 17-12-2026 · Desviación: el E4B razonando corre en llama.cpp, no en transformers

- **Qué pasó:** con transformers (Unsloth, por lotes de 8), el piloto tardó 308 s en los primeros 8 casos, unos 650 tokens de razonamiento por caso. Después la GPU quedó al 0% con la memoria llena. Eso proyectaba más de 6 horas para los 629 casos. Se detuvo sin mirar ninguna p.
- **Cambio:**
  - el E4B se convirtió en el equipo a GGUF bf16, con el `convert_hf_to_gguf.py` de llama.cpp b13171 (15 GB, en `modelos/pesados/gguf/`, fuera de git);
  - corre con el mismo script que el 26B, `fabrica/maestro/decidir_medgemma_gguf.py`, que reemplaza a los dos scripts nombrados en el pre-registro;
  - el resto queda igual (prompt, muestreo, tope, piloto y lectura).
  - Plantilla de llama.cpp: no incluye `<bos>`, porque llama.cpp lo agrega al tokenizar. Se antepone, como en el vigente.
- **Chequeo de que la conversión no cambia el modelo:** el E4B «sin razonar» en el GGUF contra el vigente (transformers), en los 120 textos. No se miran etiquetas.
  - Misma urgencia más probable en 120 de 120 y misma especialidad en 119 de 120.
  - Diferencia máxima de p de urgencia: mediana 0,0000, p90 0,0033, máximo 0,086. Ningún caso cruza distinto el umbral de Urgente (0,001).
- **Piloto** (20 casos del v1, solo tiempo): 2,4 s por caso, de 490 a 989 tokens de razonamiento (mediana 599), ninguno cortado ni sin pensar. El tope se queda en 4.096.

### D17 · 17-12-2026 · Resultado

Detalle en `resultados/medgemma2/{e4b-razona,26b-sin,26b-razona}-metricas.md` (`node evaluacion/evaluar_d14.ts <prefijo> resultados/medgemma2 "<modelo>" "<título>"`) y en el banco, en `resultados/d16/metricas.md` (`node evaluacion/harness_d16.ts`).

- **Plantilla del 26B:** sin razonar, la plantilla del propio GGUF cierra el turno del modelo con un bloque de pensamiento vacío (`<|channel>thought\n<channel|>`); la del E4B no lo hace. Se respetó la de cada modelo, como estaba fijado.
- **Corridas completas** (629 casos), todas en 127.0.0.1:
  - E4B razonando: 27 min (2,6 s por caso), 1 caso cortado en el v1 y ninguno sin pensar.
  - 26B sin razonar: 20 min (1,9 s por caso).
  - 26B razonando: 32 min (3,1 s por caso), ninguno cortado.
  - Piloto del 26B (20 casos del v1): de 493 a 767 tokens de razonamiento. El tope se quedó en 4.096.
- **Umbrales elegidos solo con el v1:** E4B razonando, los v0.2.0 (U 0,001); 26B sin razonar, U 0,02; 26B razonando, U 0,075. En los tres, P 0,6 y R 0,8.

| Embudo con | Gold (40) | v1 (301) | v2 (208) | Cumple el criterio de D14 |
|---|---|---|---|---|
| MedGemma 2 E4B, vigente | 0,00 | 0,03 | 0,41 · 4/154 perdidos | — |
| E4B razonando | 0,00 | 0,00 | 0,10 · 1/154 perdido | sí |
| 26B sin razonar | 0,38 · IC [0,03; 1,00] | 0,00 | 0,00 | no (IC del gold sobre 0) |
| 26B razonando | 0,50 · IC [0,00; 1,25] | 0,00 | 0,00 | sí |

- **Cuál configuración de MedGemma 2 se destaca:** las tres empatan en 0,00 en el v1, y el pre-registro no fijó un desempate. No se elige una a posteriori: decide el criterio de D16 en el banco, que estaba fijado.
- **Banco de D16** (embudo; detalle en `resultados/d16/metricas.md`):
  - E4B razonando: 0,22 en las 100 (pierde 1 Urgente de 51 hacia Preferente; sobre-triage 0%, contra 4,9% del vigente) y **0,00 en las 40** (100% de exactitud de urgencia, solo falla la especialidad de DER-106).
  - 26B sin razonar: 0,00 en las 100 y 0,38 en las 40.
  - 26B razonando: 0,00 en las 100 y 0,50 en las 40.
  - **Por el criterio de D16 sigue ganando Inkling-2-Mini `high`:** empata en 0,00 en las 100 con los dos 26B y desempata con el costo en las 40 (0,25 contra 0,38 y 0,50).
- **Lectura:** razonar mejora a MedGemma E4B en el v1 y en el v2 sin empeorar el gold. El 26B es mejor en los conjuntos de comportamiento, pero en el gold pasa Preferentes a Regular (DER-096 y DER-100).

## D18 · MedGemma 2 E4B razonando queda en el embudo

### D18 · 17-12-2026 · Decisión del autor, después de ver D15, D16 y D17

- **Qué cambia:** el decisor del embudo pasa de MedGemma 2 E4B sin razonar a **MedGemma 2 E4B razonando** (D17: GGUF bf16 en llama.cpp, `enable_thinking`, modo decisión después de razonar). Siguen los umbrales v0.2.0 (U 0,001, P 0,6, R 0,8, especialidad 0,6/0,6), que son los que D17 eligió para esta configuración usando solo el v1. Se mantienen la regla como primera etapa y como respaldo si el modelo no responde (CA4), y la segunda opinión que solo puede subir.
- **No es lo que daba el criterio pre-registrado de D16**, que elegía Inkling-2-Mini `high` (0,00 en las 100 y 0,25 en las 40). El autor prefirió el E4B razonando por estas razones:
  - es el mismo modelo que el embudo vigente, solo que razonando;
  - tiene costo 0,00 en las 40 del gold, con 100% de exactitud de urgencia;
  - baja el costo en el v1 de 0,03 a 0,00 y en el v2 de 0,41 a 0,10 (de 4 a 1 Urgentes perdidos de 154);
  - deja el sobre-triage en 0%.

  Lo que se acepta a cambio:
  - en las 100 del banco de D16 cuesta 0,22 frente a 0,00, y pierde 1 Urgente de 51 hacia Preferente;
  - en el v2 pierde V2-061 (Urgente → Preferente).

  Como la elección se hizo después de ver el gold, su resultado en las 40 ya no es una estimación sin sesgo (ver D12a).
- **Dónde está:** `evaluacion/exportar_resultados.ts` arma el embudo de `resultados/tabla-casos.json` con `resultados/medgemma2/e4b-razona-*.jsonl`. Las columnas de MedGemma sin razonar (generación y decisión) siguen ahí como referencia. Las evaluaciones anteriores (`evaluacion/cache.ts`, D12 a D17) no se tocan: su «MedGemma vigente» es el E4B sin razonar con el que se compararon.
- **Verificación:** con el cambio, `tabla-casos.json` solo cambia en las columnas del embudo.
  - Gold: costo 0,00 antes y después; cambia un caso sin etiqueta (DER-049: Revisión humana → Preferente).
  - Cambian 16 casos del v1 (0 de 150 Urgentes perdidos) y 30 del v2 (1 de 154 perdido, V2-061 → Preferente).
- **Costo de operación:** unos 2,6 s por caso en la RTX 5090 (D17), contra menos de 1 s sin razonar. El razonamiento se guarda en el jsonl de cada corrida, junto a los textos ocultos que lo produjeron.

### D18a · 17-12-2026 · Descartado sin correr: Kumo-Labs Tabular Language Predictor (NVIDIA)

Se revisaron el blog, la ficha, el código (`NVIDIA/structured-data-models`) y el paper (arXiv 2612.11190). No se descargó ni se probó, por estas razones:

- **No lee el texto de los ejemplos etiquetados.** En las filas de contexto, las columnas de texto libre se descartan (`x_context.drop_stypes(Stype.text)`). El texto solo entra en la fila que se clasifica, y lo lee Nemotron 3 Nano 4B. Con derivaciones en texto libre, aprendería solo de columnas ya procesadas, que es lo que ya cubre la línea C1/C2.
- **No hay evidencia en español ni en dominio clínico.** Solo se compara contra sus propias piezas y contra LLM de 4B, no contra XGBoost ni TabPFN.
- **Otros límites:** clasifica en un máximo de 8 clases y no tiene opción de abstención ni calibración.
- **Costo de probarlo:** 8,93 GB de descarga y `transformers` ≥ 5.15, que no es la versión del entorno de la fábrica (5.5.4).

## D19 · EmbeddingGemma for Biomedicine: polaridad, características y PCA explicativo para ML tradicional

### D19 · 18-12-2026 · Pre-registro (pedido por el autor), escrito antes de vectorizar con el modelo nuevo

- **Por qué:** `google/embeddinggemma-biomed` (publicado el 17-12-2026) es EmbeddingGemma 2 con un ajuste biomédico y clínico. El autor pidió usarlo para leer si cada frase está **afirmada o negada**, sacarle **varias características**, agregar un **PCA explicativo** y entrenar **3 clasificadores, uno de ellos XGBoost**. La prueba se hace con 200 frases y la evaluación final con las 40 del gold.
- **Modelo y entorno:**
  - Modo solo texto (`vision_config` y `audio_config` en None), bf16, en la GPU.
  - Corre en un entorno aparte, `.venv-emb-gpu`, fuera de la entrega. Es una copia de `.venv-emb` con torch 2.14.1+cu130 en lugar de la versión para CPU.
  - Prefijo: «Classification» (`task: classification | query: `), el que la ficha recomienda para clasificar.
  - Como comparación, el mismo pipeline con EmbeddingGemma 2 y su prefijo de D9 («STS»). Es secundario y no se usa para elegir.
- **Las 200 frases** (entrenamiento y selección), del set v1, con semilla 20261900:
  - todos los Preferente (68) y todos los Regular (60);
  - 72 Urgentes, repartidos por turnos entre los criterios U para que estén todos.
  - Quedan fuera los casos sin urgencia esperada y los de Revisión humana esperada.
- **Fragmentos:** los de C1 (`resultados/f13/chunks.jsonl`), sin borrar lo negado (el campo «crudo»), igual que en C2.
- **Polaridad** (¿la frase está afirmada o negada?):
  - es una sonda lineal (regresión logística, clases balanceadas, C = 1) entrenada solo con las 1.824 plantillas de C2, que salen de la especificación;
  - se mide igual que en C2: N1 (dejando un criterio afuera), N2 (24 oraciones de los sets) y N3 (20 pares de pseudo-negación), contra los resultados de C2.
- **Características por texto** (todas con nombre, salvo el PCA):
  - fracción de fragmentos negados y número de fragmentos;
  - para cada nivel (Urgente, Preferente, Regular): el coseno máximo de los fragmentos **afirmados** con los prototipos de ese nivel;
  - el mismo coseno de Urgente, pero en los fragmentos **negados** (alarma negada);
  - el margen de Urgente en los afirmados (coseno con Urgentes menos el mayor con Preferentes y Regulares);
  - para cada una de las 6 especialidades: el coseno máximo de los afirmados con un prototipo armado con los términos de `especialidades.json` (los patrones pasados a palabras);
  - **PCA:** 10 componentes del embedding medio de los fragmentos del texto, ajustados solo con las 200.
- **Qué hace explicativo al PCA:** para cada componente se informan:
  - la varianza que explica;
  - los 3 fragmentos de entrenamiento con el valor más alto y los 3 con el más bajo;
  - la correlación de Spearman con cada característica con nombre y con la urgencia y la especialidad de las 200.
  - Con eso se le pone nombre a cada componente, y se escribe después de verlo.
- **Clasificadores:** regresión logística (con estandarización, clases balanceadas), Random Forest (500 árboles, clases balanceadas, semilla 1) y **XGBoost** (300 árboles, profundidad 3, tasa 0,1, semilla 1). Cada uno con un modelo para la urgencia (U, P, R) y otro para la especialidad (6).
- **Decisión de urgencia:** la de menor costo esperado con la matriz aprobada, con Revisión humana como acción posible (decisión de Bayes, como en D12). No se ajusta ningún umbral.
- **Selección, solo con las 200:** validación cruzada de 5 pliegues agrupados por `grupo`.
  - Urgencia: el de menor costo fuera del pliegue; empata el que tenga menos Urgente → Regular.
  - Especialidad: el de mayor exactitud.
- **Evaluación final en las 40 del gold**, con los modelos entrenados en las 200. Se informan los 3 clasificadores, y el elegido queda marcado:
  - **estudiante solo**;
  - **embudo con estudiante:** la regla y después el estudiante, con la lógica de D12 (solo sube).
  - Comparación: la regla sola (0,17) y el embudo de D18 (0,00).
  - Es la quinta vez que se mira el gold, y no se usa para elegir.
- **Se informa, sin decidir:** el set v2 completo (208), fuera de las 200. Sus textos ya se miraron en C1, C2 y D13, y su diseño inspiró las mezclas de D13.
- **Cómo se lee:**
  - es una prueba chica: 200 frases y 8 Urgentes en el gold;
  - si el embudo con estudiante no tiene Urgente → Regular en el gold y su costo es menor o igual al de la regla sola, el pipeline queda como candidato para la fase D;
  - el embudo de D18 no cambia, y nada entra al runtime, por tamaño.

### D19 · 18-12-2026 · Resultado

Detalle en `resultados/d19/metricas.md`, `pca-biomed.md` y `pca-gemma2.md`. Para correrlo: `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d19_biomed.py <biomed|gemma2>` y `node evaluacion/evaluar_d19.ts`.

- **GPU:** el modelo carga en 1,8 s y usa 0,5 GB de VRAM en modo solo texto. Cada corrida completa (3.404 fragmentos, sonda, PCA, 3 clasificadores con validación cruzada) toma unos 12 s.
- **Control:** EmbeddingGemma 2 en este pipeline reproduce exactamente la sonda de C2 (95,8%, 79,2% y 50,0%).
- **Polaridad** (N1 · N2 · N3):

  | Embedding | N1 | N2 | N3 |
  |---|---|---|---|
  | Biomédico | 94,9% | 79,2% | 80,0% |
  | EmbeddingGemma 2 | 95,8% | 79,2% | 50,0% |
  | bge-m3 (C2, referencia) | 97,9% | 91,7% | 100% |

  El biomédico distingue mejor que EmbeddingGemma 2 una alarma dicha con «no» de una negación verdadera, aunque menos que bge-m3. N3 son 20 frases escritas por el autor: es una señal.
- **Selección con las 200** (validación cruzada agrupada): con los dos embeddings se elige XGBoost para la urgencia y Random Forest para la especialidad.
  - Biomédico: costo 0,33, 0 Urgentes perdidos y 17,0% de revisión.
  - EmbeddingGemma 2: costo 0,30, con los mismos 0 perdidos y 17,5% de revisión.
- **Las 40 del gold (evaluación final):**

  | Sistema | Costo | Urgente → Regular | Revisión | Especialidad |
  |---|---|---|---|---|
  | Regla sola | 0,17 | 0 | 17,5% | 97,5% |
  | Embudo de D18 | 0,00 | 0 | 0,0% | 97,5% |
  | Biomédico elegido, estudiante solo | 0,42 | 0 | 20,0% | 90,0% |
  | **Biomédico elegido, embudo con estudiante** | **0,30** | 0 | 7,5% | 97,5% |
  | EmbeddingGemma 2 elegido, estudiante solo | 0,25 | 0 | 17,5% | 95,0% |
  | EmbeddingGemma 2 elegido, embudo con estudiante | 0,17 | 0 | 10,0% | 97,5% |

  - Todos detectan los 8 Urgentes y ninguno deja un Urgente como Regular.
  - El embudo con el estudiante biomédico baja la revisión de 17,5% a 7,5%, pero sube 9 Regulares a Preferente y lleva DER-100 a Urgente.
- **Veredicto pre-registrado:** el biomédico **no cumple**, porque su costo en el gold (0,30) supera al de la regla sola (0,17). EmbeddingGemma 2 lo iguala (0,17), pero es la comparación y no se elige con el gold. El embudo de D18 no cambia y nada entra al runtime.
- **Set v2** (se informa sin decidir; no es independiente en la idea):
  - **El estudiante solo detecta casi todos los Urgentes con solo 200 frases.** Con el biomédico y Random Forest detecta 154 de 154, con costo 0,34 y 24,5% de revisión. D13 necesitó 5.833 textos para llegar a 0,29 con 22,1%.
  - **El embudo con estudiante empeora en el v2:** según la configuración, el costo va de 8 a 29 y deja entre 14 y 53 Urgentes como Regular. Cuando la regla ya resolvió Preferente o Regular, la lógica de D12 solo acepta del estudiante un «Urgente». Si el estudiante duda y pide revisión, esa duda se pierde y gana la regla. Es una falla de diseño de esa lógica, vista después de medir; no se corrige aquí.
  - Biomédico contra EmbeddingGemma 2, estudiante solo: mejor con Random Forest (0,34 contra 0,56) y con XGBoost (1,66 contra 2,12), y peor con la logística (1,77 contra 1,50).
- **Qué pesa en el modelo de urgencia:** las características con nombre, no el PCA.
  - En XGBoost: similitud con Urgentes en lo afirmado (0,35), margen de Urgente (0,14), similitud con Preferentes (0,11) y alarma negada (0,05).
  - En la logística: margen y similitud de Urgente, y después la similitud con Regulares.
  - **La polaridad aporta por separado de la similitud:** la alarma negada pesa aparte.
- **Nombres de los componentes del PCA** (biomédico), puestos después de verlos:
  - PC1 (10,7%): frase clínica corta contra texto administrativo;
  - PC2 (6,4%): control estable contra alarma (correlación de +0,48 con la urgencia);
  - PC3: control estable contra evento agudo;
  - PC4: cardiovascular contra digestivo (+0,61 con Cardiología);
  - PC5: traumatología;
  - PC6: salud mental y antecedentes contra piel;
  - PC7: dolor musculoesquelético persistente contra sangrado digestivo;
  - PC8: tamizaje o control programado contra algo que cambia con el tiempo;
  - PC9: lo progresivo (disfagia, hipertensión) contra lesiones de piel;
  - PC10: sin una lectura clara.
  - Los 10 componentes explican el 46% de la varianza.
- **Lectura:** el embedding biomédico lee mejor la pseudo-negación, y con 200 frases el estudiante solo ya generaliza en el v2. Pero en el gold no mejora a la regla, y EmbeddingGemma 2 rinde igual o mejor. Lo que más rinde de esta prueba es el diseño de las características (polaridad + similitud con los criterios de la guía), que se puede llevar a cualquier embedding.

## D20 · Optimizar el estudiante de D19 y una red neuronal de atención sobre fragmentos

### D20 · 18-12-2026 · Pre-registro (pedido por el autor), escrito antes de correr

- **Diagnóstico de D19, sin usar etiquetas nuevas:**
  1. **Cambio de proporciones.** Las 200 están casi balanceadas (36% Urgente, 34% Preferente, 30% Regular). La decisión de Bayes supone que el caso real viene con esas mismas proporciones, y en las derivaciones reales hay más Regulares. En el gold, la mayoría de los errores fueron Regular → Preferente.
  2. **Relleno administrativo.** Las derivaciones largas tienen el doble de fragmentos de relleno que las 200 (19,7 contra 10,6 por texto). El embedding medio y el PCA (PC1 es «clínico contra administrativo») cambian aunque lo clínico no cambie.
  3. **La lógica del embudo con estudiante** de D12 descarta la revisión que pide el estudiante cuando la regla ya resolvió Preferente o Regular.

  Advertencia: el punto 1 se notó al ver los errores de D19 en el gold. Por eso **el gold de D20 no es una estimación sin sesgo** (es la sexta vez que se mira), y lo mismo vale para el v2.
- **Mejoras fijadas de antemano** (no se eligen con datos; se aplican a todos los candidatos):
  - **O1, corrección de proporciones:** las proporciones reales se estiman con el algoritmo EM de Saerens et al. (2002) sobre las 80 derivaciones **sin etiqueta**, usando las probabilidades de cada modelo. Después las probabilidades se ajustan por el cociente entre esas proporciones y las del entrenamiento, antes de la decisión de Bayes. Solo se aplica a la evaluación final, porque en la validación cruzada las proporciones son las mismas que en el entrenamiento.
  - **O2, solo lo clínico:** las características y el embedding medio del PCA se calculan solo con los fragmentos que no son relleno (marca `relleno` de `chunks.ts`). Se quita `n_fragmentos`.
  - **O3, calibración:** los árboles pasan por `CalibratedClassifierCV` (sigmoide, 3 pliegues dentro del entrenamiento). La logística no se toca.
  - **O4, lógica del embudo v2:** igual a la de D12, salvo que si la regla resolvió Preferente o Regular y el estudiante pide Revisión humana, el caso queda en revisión. Se informa junto a la lógica de D12.
- **Red neuronal: atención sobre los fragmentos** (aprendizaje de múltiples instancias, *gated attention MIL*, Ilse et al. 2018). Cada derivación es una bolsa de fragmentos.
  - **Entrada por fragmento:** el embedding biomédico congelado, reducido por una capa lineal de 768 a 32. A eso se suman 11 características con nombre del fragmento: p(negado) de la sonda; similitud con los prototipos Urgente, Preferente y Regular; margen de Urgente; y similitud con cada especialidad.
  - **Codificador:** MLP de 43 a 32, con GELU y dropout 0,3.
  - **Agregación:** dos atenciones con compuerta, una para la urgencia y otra para la especialidad, más un máximo por dimensión. Para cada cabeza, la bolsa queda como [suma ponderada por la atención ‖ máximo].
  - **Cabezas:** urgencia (3) y especialidad (6).
  - **Pérdida:** entropía cruzada de urgencia + 0,05 × costo esperado con la matriz aprobada + entropía cruzada de especialidad.
  - **Entrenamiento:** AdamW (tasa 3e-3, weight decay 1e-2), 120 épocas, lotes de 16, sin parada temprana. Es un ensamble de 5 semillas (promedio de probabilidades).
  - **Aumento de datos en cada época** (solo con textos de entrenamiento y relleno de las 80 sin etiqueta):
    - **relleno:** a cada bolsa se le agregan de 0 a 20 fragmentos de relleno al azar;
    - **composición:** con probabilidad 0,3 se le agregan los fragmentos clínicos de otra frase de menor urgencia y de otro grupo. La etiqueta queda en la de mayor urgencia, como en la guía (basta un criterio). La especialidad no cambia.
  - **Por qué podría funcionar:**
    - la urgencia depende del fragmento más alarmante, no del promedio, y la atención y el máximo lo representan sin que el relleno lo diluya;
    - la similitud con los prototipos de la guía y la polaridad entran como conocimiento previo, lo que importa con solo 200 ejemplos;
    - la pérdida usa la matriz de costos;
    - el aumento de datos ataca los dos cambios conocidos: más relleno en el gold y mezclas en el v2;
    - la atención señala qué fragmento decidió, que sirve para explicar.
  - **Riesgo:** sobreajuste con 200 ejemplos. Se mitiga con dimensiones chicas, dropout, weight decay y el ensamble.
- **Candidatos:**
  - la línea base de D19 (biomédico, XGBoost);
  - los árboles y la logística con O2 y O3 (3 clasificadores);
  - la red.
  - Todos con el embedding biomédico.
- **Selección, solo con las 200:** validación cruzada de 5 pliegues agrupados por `grupo`, en dos vistas:
  - normal;
  - **con relleno:** a cada frase de prueba se le agregan 20 fragmentos de relleno de las 80 sin etiqueta (semilla fija), que es lo más cercano a una derivación real que se puede armar sin etiquetas.
  - Para la urgencia se elige el menor costo en la vista con relleno; si empatan, el que tenga menos Urgente → Regular y después menos revisión. Para la especialidad se elige la mayor exactitud en la vista con relleno.
- **Evaluación final en las 40 del gold:** el elegido, el mejor de los árboles y la red, como estudiante solo y como embudo con estudiante (lógicas D12 y O4), todos con O1. Se compara contra la regla sola (0,17), el embudo de D18 (0,00) y D19 (0,30).
- **Se informa, sin decidir:** el set v2.
- **Cómo se lee:** igual que en D19. Un embudo con estudiante que no tenga Urgente → Regular en el gold y cueste lo mismo o menos que la regla sola queda como candidato para la fase D. El embudo de D18 no cambia.

### D20a · 18-12-2026 · Enmienda pedida por el autor, escrita antes de ver ningún resultado de D20: un set de selección bien distribuido

La primera corrida de D20 se detuvo sin leer su salida. El autor pidió analizar el set de selección y armar uno bien distribuido. El análisis completo está en `resultados/d20/analisis-seleccion.md` (`node fabrica/f13/d20_seleccion.ts`).

- **Lo que muestra el análisis de las 200 de D19:**
  - **Pocas unidades independientes:** son solo 61 casos clínicos distintos. Cada uno aparece en 4 o 5 variantes que cambian el relleno.
  - **Proporciones balanceadas** (36/34/30), cuando las reales son 20% Urgente, 35% Preferente y 45% Regular. Las reales salen de las 80 sin etiqueta con el embudo de D18, y coinciden con el gold.
  - **Sesgo de redacción:** los 60 Regulares usan las palabras literales de la guía, mientras que los Urgentes vienen con sinónimos y paráfrasis. El modelo puede aprender que la redacción libre indica urgencia.
  - **Ningún ejemplo negado**, ningún Regular con redacción libre, y el criterio P3 con un solo grupo.
- **Hallazgo sobre el material: 49 de las 80 derivaciones sin etiqueta tienen exactamente el mismo contenido clínico que un caso del gold** (el 94% de sus oraciones clínicas aparece en el gold). El generador reutiliza viñetas y cambia el relleno.
  - Por eso **las 80 no entran al set de selección**. Solo se usan como referencia de proporciones, como fuente de relleno y para el EM de O1, que no usa etiquetas.
  - **Esto afecta a resultados anteriores:** D11, D12 y D13 entrenaron con esas 80, así que sus resultados en el gold son optimistas. No se corrigen; queda anotado para el README.
- **Set nuevo de 200** (`resultados/d20/seleccion.jsonl`, semilla 20262001). Ningún texto viene del gold ni del v2.
  - **Del v1:** una variante por grupo (la de «relleno de la muestra» cuando existe). Entran todos los Preferentes y Regulares, y los Urgentes por turnos entre los criterios hasta la cuota.
  - **Frases de MedGemma de D11:** solo las que el maestro etiquetó igual que la intención con que se generaron. Una frase afirmada U, P o R debe tener esa urgencia; una frase negada debe quedar como Regular. Con ellas se completan las cuotas: Urgentes afirmadas; Preferentes afirmadas; y Regulares, la mitad negadas y la mitad afirmadas.
  - **Muestreo por déficit de especialidad:** en cada paso se elige la especialidad más alejada de la distribución real y, dentro de ella, el criterio menos usado.
  - **Resultado:**
    - urgencia 20/35/45, igual que la real;
    - especialidad cercana a la real (Cardiología 17%, Traumatología 23%, Dermatología 14%, Gastroenterología 19%, Salud mental 11%, Otra 18%; la real: 18, 23, 15, 18, 13 y 15);
    - 94 grupos independientes como mínimo (las frases de MedGemma se agrupan por criterio, para no subestimar la dependencia);
    - los tres niveles traen sinónimos y redacción libre, hay 38 Regulares negados y todos los criterios están cubiertos;
    - ningún texto repite el contenido clínico del gold. Uno del v1 repite el de un caso del v2, que solo se informa.
  - **Límite:** los textos son más cortos que una derivación real (22,5 palabras contra 63,5). El aumento con relleno de la red y la característica O2 (solo lo clínico) apuntan justamente a eso.
- **Qué cambia en D20:** el set de entrenamiento y selección pasa a ser este. Las proporciones de entrenamiento de O1 pasan a ser 20/35/45. El grupo de la validación cruzada es el grupo del v1 o el criterio de origen de la frase de MedGemma. Todo lo demás de D20 queda igual.

### D20 · 18-12-2026 · Resultado

Detalle en `resultados/d20/metricas.md` y `analisis-seleccion.md`. Para correrlo: `node fabrica/f13/d20_seleccion.ts`, `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d20_optimizar.py` (160 s en la GPU, pico de 0,95 GB) y `node evaluacion/evaluar_d20.ts`.

- **Validación cruzada en el set de D20a** (vista con relleno):

  | Candidato | Costo | Urgente → Regular | Revisión | Especialidad |
  |---|---|---|---|---|
  | Características de D19 · XGBoost | 2,25 | 2 | 13,5% | 50,0% |
  | O2 · logística | 1,29 | 1 | 30,5% | 52,5% |
  | **O2 + O3 · Random Forest calibrado (elegido para la urgencia)** | **0,81** | 0 | **63,5%** | 63,5% |
  | O2 + O3 · XGBoost calibrado | 0,83 | 0 | 72,5% | 58,0% |
  | **Red de atención (elegida para la especialidad)** | 1,28 | 0 | 19,0% | **68,0%** |

  - El set nuevo es más difícil que el de D19 (los costos pasan de 0,3 a entre 0,8 y 2,3): es más variado y trae negaciones y Regulares con redacción libre.
  - **O2 cumple lo que buscaba:** con O2 el relleno ya no mueve el resultado, y las características de D19 empeoran de 1,55 a 2,25 cuando se agrega relleno.
  - **La regla de selección premió la abstención.** Como la revisión cuesta 1, el menor costo lo consigue mandando el 63,5% a revisión. La regla pre-registrada no tenía tope de revisión (D13 sí lo tenía). No se cambia la elección.
- **O1 no funcionó como se esperaba:** el EM estimó proporciones muy distintas de las de D18 (20/35/45). Con el Random Forest dio 44% Urgente y con la red, 32/30/38. Con modelos poco calibrados el EM no es confiable. En el elegido, sacar O1 cambia poco el gold (0,85 contra 0,82; es una prueba de sensibilidad, no pre-registrada).
- **Las 40 del gold (evaluación final):**

  | Sistema | Costo | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
  |---|---|---|---|---|---|
  | Regla sola | 0,17 | 0 | 17,5% | 0% | 97,5% |
  | Embudo de D18 | 0,00 | 0 | 0% | 0% | 97,5% |
  | Elegido (Random Forest), embudo D12 | 0,25 | 0 | 15,0% | 6,3% | 97,5% |
  | Elegido (Random Forest), estudiante solo / embudo O4 | 0,85 | 0 | 75,0% | 6,3% | 92,5% / 97,5% |
  | **Red de atención, embudo D12** | 0,33 | 0 | **2,5%** | 12,5% | 97,5% |
  | Red de atención, estudiante solo | 0,42 | 0 | 12,5% | 12,5% | 92,5% |
  | Características de D19, embudo D12 | 0,42 | 0 | 10,0% | 12,5% | 97,5% |

  - Todos detectan los 8 Urgentes y ninguno deja un Urgente como Regular.
  - **Veredicto pre-registrado: no cumple.** Ningún embudo con estudiante iguala a la regla sola (0,17). El embudo de D18 no cambia y nada entra al runtime.
  - Los errores de la red en el gold son de sobre-triage: Preferente → Urgente (DER-024, DER-036 «Bocio», DER-100), Regular → Preferente (DER-058, DER-074, DER-081) y DER-119, un esguince de tobillo, que pasa de Regular a Urgente.
- **Set v2** (se informa sin decidir; no es independiente en la idea):
  - **La red de atención en el embudo D12 cuesta 0,11, detecta 154/154 Urgentes y manda a revisión solo el 2,9%.** Es casi igual al embudo de D18 con MedGemma (0,10, 153/154), y lo supera en especialidad (94,7% contra 88,9%). Pero sube a Urgente el 10% de los no urgentes, contra el 0% de D18.
  - El Random Forest elegido logra 0,30 en el v2, pero con 27% de revisión.
  - O4 arregla lo que se vio en D19: con el Random Forest, el embudo pasa de 5,57 (lógica D12) a 0,30 (lógica O4) en el v2. En el gold empeora, porque la revisión del estudiante es excesiva.
- **La atención de la red es legible:** en los Urgentes del gold apunta al fragmento clínico que decide, por ejemplo «Vómitos con sangre y dolor abdominal intenso desde anoche.» (DER-006), «Refiere ideas de quitarse la vida» (DER-050) y «Deposiciones negras y mareos desde hace dos días» (DER-027). En los Regulares se reparte en pesos bajos. Sirve como cita para la explicación (CA3).
- **Lectura:**
  - de lo que se probó, la red de atención sobre fragmentos es lo más prometedor: generaliza a las mezclas del v2 casi como MedGemma, con poca revisión y mejor especialidad, y explica con el fragmento que pesó;
  - su falla es el sobre-triage en derivaciones reales (el costo 2 o 3 de subir de nivel), que tiene que ver con que se entrenó con textos más cortos que las derivaciones reales;
  - para seguir hacen falta datos frescos (fase D) y una regla de selección con tope de revisión. Sin datos nuevos, cualquier ajuste más se elegiría mirando el gold o el v2.

## D21 · Red de atención ajustada, elegida con tope de revisión

### D21 · 18-12-2026 · Pre-registro (pedido por el autor), escrito antes de correr

- **Por qué:** en D20, la regla de selección no tenía tope de revisión y premió la abstención (el elegido mandaba el 63,5% a revisión). La red de atención fue lo más prometedor, pero sobre-triagea en las derivaciones reales.
- **Hipótesis del sobre-triage, razonada sin mirar casos nuevos:**
  1. **La composición solo agrega fragmentos de menor urgencia a una frase más urgente.** La red nunca ve una bolsa larga que siga siendo Regular. Una derivación real trae unos 4 fragmentos clínicos, y la red puede haber aprendido que «más texto clínico» significa «más urgente».
  2. **El término de costo esperado de la pérdida empuja hacia Urgente.** Perder un Urgente cuesta 20 o 100, y además la decisión de Bayes ya aplica la matriz. El costo se cuenta dos veces.
  3. **Sobreconfianza con 200 ejemplos.**
- **Grilla de la red** (2 × 2 × 2 = 8 configuraciones). Todo lo demás queda igual a D20: arquitectura, embedding biomédico, set de D20a, 120 épocas y ensamble de 5 semillas.
  - **Composición:** como en D20, o **extendida**, que además permite componer con frases de la misma urgencia de otro grupo (la etiqueta no cambia). Con probabilidad 0,5 se agrega 1 frase y con 0,5 se agregan 2.
  - **Peso del costo en la pérdida:** 0,05 (D20) o 0.
  - **Suavizado de etiquetas:** 0 o 0,1.
- **Sin O1:** las proporciones del set de D20a ya son las reales, y en D20 el EM resultó poco confiable.
- **Regla de selección, solo con la validación cruzada** (5 pliegues agrupados, vista con 20 fragmentos de relleno). Se miden también el sobre-triage y la revisión en las 80 sin etiqueta, que no usa etiquetas.
  1. **Requisitos:** 0 Urgente → Regular, a lo más 2 Urgentes perdidos de 40, y **revisión ≤ 25%** tanto en la validación cruzada como en las 80 sin etiqueta.
  2. Entre los que cumplen, el de menor costo; si empatan, el de menor sobre-triage.
  3. **Si ninguno cumple:** se registra y no se evalúa en el gold.
  - Los candidatos de D20 se incluyen con sus números ya medidos: ninguno de los árboles cumple el tope, y la red de D20 es la configuración (composición D20, costo 0,05, suavizado 0).
- **Evaluación final en las 40 del gold** (séptima vez que se mira; no es una estimación sin sesgo): solo la configuración elegida, como estudiante solo y como embudo (lógicas D12 y O4). Se compara contra la regla sola (0,17), el embudo de D18 (0,00) y la red de D20 (0,33).
- **Se informa, sin decidir:** el v2.
- **Cómo se lee:** igual que en D19 y D20. Un embudo con la red que no tenga Urgente → Regular en el gold y cueste 0,17 o menos queda como candidato para la fase D. El embudo de D18 no cambia.

### D21 · 18-12-2026 · Resultado

Detalle en `resultados/d21/metricas.md`. Para correrlo: `../.venv-emb-gpu/Scripts/python.exe -I fabrica/f13/d21_red.py` (17 min en la GPU) y `node evaluacion/evaluar_d21.ts`.

- **Grilla** (validación cruzada con relleno; la revisión en las 80 sin etiqueta va entre paréntesis):
  - **Solo una de las 8 configuraciones cumple los requisitos: composición extendida, sin término de costo y sin suavizado.** Tiene costo 0,90, 1 Urgente perdido de 40, 0 Urgente → Regular, revisión de 22,0% (18,8%), sobre-triage de 3,1% y especialidad de 73,0%.
  - **La red de D20** (composición D20, costo 0,05) no cumple, porque pierde 3 Urgentes. Su costo es 1,28.
  - **El suavizado de etiquetas hace que la red se abstenga:** con 0,1 manda a revisión entre el 79% y el 85% en todas las combinaciones. Al aplanar las probabilidades, la decisión de Bayes elige revisión. El tope pre-registrado las descarta, que era su objetivo.
  - **Lo que pesa de las hipótesis:** sacar el término de costo solo empeora con la composición D20 (1,57). Con la composición extendida mejora (de 1,67 a 0,90). Las hipótesis 1 y 2 sirven juntas, no por separado.
- **Las 40 del gold (evaluación final):**

  | Sistema | Costo | Urgente → Regular | Revisión | Sobre-triage | Especialidad |
  |---|---|---|---|---|---|
  | Regla sola | 0,17 | 0 | 17,5% | 0% | 97,5% |
  | Embudo de D18 | 0,00 | 0 | 0% | 0% | 97,5% |
  | Red de D20, embudo D12 | 0,33 | 0 | 2,5% | 12,5% | 97,5% |
  | **Red de D21, embudo D12** | **0,25** | 0 | 7,5% | **6,3%** | 97,5% |
  | Red de D21, estudiante solo / embudo O4 | 0,40 | 0 | 22,5% | 6,3% | 95,0% / 97,5% |

  - Detecta los 8 Urgentes y no deja ningún Urgente como Regular. Frente a D20, baja el sobre-triage del 12,5% al 6,3% y el costo de 0,33 a 0,25.
  - Errores que quedan:
    - DER-100 (Preferente → Urgente) y DER-119, un esguince, de Regular a Urgente;
    - DER-074 y DER-081, de Regular a Preferente;
    - DER-024, DER-085 y DER-096, de Preferente a revisión;
    - la especialidad de DER-106.
  - **Veredicto pre-registrado: no cumple**, porque 0,25 es más que lo que cuesta la regla sola (0,17). Con 40 casos, la diferencia equivale a 3 errores leves, pero no se cumplió el umbral fijado. El embudo de D18 no cambia.
- **Set v2** (se informa sin decidir): estudiante solo 0,18 (154/154, revisión 7,7%) y embudo D12 0,24 (153/154). El sobre-triage sube al 15%, contra el 10% de la red de D20. La configuración que baja el sobre-triage en las derivaciones reales lo sube en las mezclas del v2.
- **Lectura:**
  - con el tope de revisión, la selección deja de premiar la abstención y elige una red que mejora a la de D20 en el gold;
  - el estudiante sigue sin alcanzar a la regla sola en las derivaciones reales, y queda lejos del embudo con MedGemma;
  - lo que queda es sobre-triage en casos de borde (extrasístoles, esguince). Con 200 frases cortas no se puede separar mejor sin datos frescos.
  - Con D19, D20 y D21 se cierra la línea del estudiante con embeddings hasta la fase D.

## D22 · Regla y red de atención combinadas con un peso ponderado

### D22 · 18-12-2026 · Pre-registro (pedido por el autor), escrito antes de correr

- **Idea:** en lugar de que la red solo pueda subir lo que la regla resolvió (lógica de D12), las dos opinan con un peso. La probabilidad final de urgencia es **p = w · p_regla + (1 − w) · p_red**, y se decide con Bayes y la matriz aprobada (Revisión humana es una acción posible).
- **La regla como probabilidad:** la salida de la regla se lleva a una de 5 categorías:
  - Urgente, Preferente o Regular resuelto;
  - Revisión por señal de alarma;
  - Revisión sin criterio.

  p_regla(urgencia | categoría) es la distribución de las urgencias verdaderas de esa categoría en el entrenamiento, con suavizado de Laplace (+1). Es decir, la regla calibrada con datos.
- **Piso de seguridad, como en todos los embudos:** si la regla dice Urgente, queda Urgente y no se pondera. La red nunca puede bajar un Urgente de la guía.
- **Especialidad:** la misma regla de D12 (la de la regla, salvo que sea dudosa y la red esté segura).
- **Red:** la elegida en D21 (composición extendida, sin término de costo, sin suavizado), sin cambios. Para la validación cruzada se vuelve a entrenar con los mismos pliegues y semillas de D21, guardando las probabilidades fuera del pliegue en la vista con relleno.
- **Peso:** w ∈ {0; 0,1; …; 1}, elegido solo con la validación cruzada en el set de D20a. En cada pliegue, la tabla de la regla se calcula solo con los pliegues de entrenamiento. Se aplican los requisitos de D21:
  - 0 Urgente → Regular, a lo más 2 Urgentes perdidos de 40 y revisión ≤ 25%;
  - entre los que cumplen, el de menor costo; si empatan, el de menor sobre-triage y después el de mayor w (más peso a la regla, que es más simple de auditar);
  - si ninguno cumple, no se evalúa en el gold.
- **Evaluación final en las 40 del gold** (octava vez que se mira): la tabla de la regla se calcula con las 200 y la red es la de D21 entrenada con las 200. Se compara contra la regla sola (0,17), el embudo de D18 (0,00) y la red de D21 en el embudo (0,25). El v2 se informa sin decidir.
- **Cómo se lee:** igual que antes. Si cuesta 0,17 o menos en el gold y no deja ningún Urgente como Regular, queda como candidato para la fase D. El embudo de D18 no cambia.

### D22 · 18-12-2026 · Resultado

Detalle en `resultados/d22/metricas.md`. La red vuelta a entrenar para la validación cruzada reproduce exactamente la de D21 (0,895; 1 perdido; 22,0% de revisión).

- **La regla como probabilidad** (con las 200):
  - cuando resuelve, acierta en un 93-94% (Urgente 0,93; Preferente 0,94; Regular 0,94);
  - con señal de alarma, 0,78 de Urgente;
  - **sin criterio, que es el 53% del set (106 de 200), queda casi plana:** 0,09 Urgente, 0,37 Preferente y 0,54 Regular.
- **Peso w en la validación cruzada:** con w = 0 el costo es 0,88 y la revisión 20,5%. **Con cualquier w > 0 la revisión salta al 43-75%.** El costo baja (0,58 con w = 0,1) porque la revisión cuesta 1, pero ninguno cumple el tope.
  - **Por qué:** cuando la regla no encuentra criterio, su probabilidad es casi plana, y promediarla con la red aplana también la mezcla. Con probabilidades planas, la acción de menor costo esperado es Revisión humana. Un peso lineal único no distingue entre «la regla sabe» y «la regla no sabe».
  - **Se elige w = 0:** la regla queda solo como piso de Urgente y la red decide el resto.
- **Las 40 del gold:**

  | Sistema | Costo | Urgente → Regular | Revisión | Sobre-triage |
  |---|---|---|---|---|
  | Regla sola | 0,17 | 0 | 17,5% | 0% |
  | Embudo de D18 | 0,00 | 0 | 0% | 0% |
  | Red de D21 en el embudo (lógica D12: solo sube) | 0,25 | 0 | 7,5% | 6,3% |
  | **Ponderado, w = 0** | **0,40** | 0 | 22,5% | 6,3% |

- **Veredicto pre-registrado: no cumple.** El embudo de D18 no cambia.
- **Set v2:** 0,18, con 154/154 Urgentes y 7,7% de revisión. Es mejor que el embudo con lógica D12 (0,24), pero con el mismo sobre-triage del 15%.
- **Lectura:**
  - en las derivaciones reales, lo que mejor combina la regla y la red sigue siendo la jerarquía de D12: la regla decide lo que resuelve y la red solo puede subir o resolver lo que la regla no sabe;
  - un promedio con un solo peso pierde esa información, porque la confianza de la regla depende de la categoría;
  - si se quisiera seguir, lo natural sería un peso **por categoría** (apilamiento: una logística sobre la categoría de la regla y las probabilidades de la red). Pero cada iteración más se evaluaría en un gold que ya se miró ocho veces.

## D23 · Regla y red combinadas por categoría: pesos por categoría, logística y XGBoost

### D23 · 18-12-2026 · Pre-registro (pedido por el autor), escrito antes de correr

- **Pedido:** probar los pesos por categoría que quedaron como siguiente paso en D22, y dos modelos más. Se interpreta «dos modelos más» como dos combinadores más de la regla y la red (no como redes base nuevas): una logística y un XGBoost apilados.
- **Entradas, iguales para los tres:** la categoría de la regla (las 5 de D22) y las probabilidades de urgencia de la red de D21 fuera del pliegue (`resultados/d22/oof-red.json`). Sin texto ni características nuevas.
- **Piso de seguridad en los tres:** si la regla dice Urgente, queda Urgente. Decisión con Bayes y la matriz aprobada. Especialidad como en D12.
- **Combinadores:**
  - **M1, pesos por categoría:** p = w_c · p_regla(c) + (1 − w_c) · p_red, con un peso por categoría de la regla (Preferente, Regular, alarma y sin criterio; la categoría Urgente tiene el piso). w_c ∈ {0; 0,25; 0,5; 0,75; 1}: 625 combinaciones. La tabla de la regla es la de D22 (Laplace +1, solo con los datos de entrenamiento).
  - **M2, logística multinomial apilada:** variables = categoría en one-hot, log p_red (recortada en 1e-6) y su interacción con la categoría (una pendiente por categoría), estandarizadas. C ∈ {0,1; 1; 10}.
  - **M3, XGBoost apilado:** variables = categoría en one-hot y p_red. Profundidad ∈ {2, 3} × árboles ∈ {50, 150}, tasa 0,1, semilla fija.
- **Validación cruzada anidada** (porque M1 elige entre 625 combinaciones): los pliegues externos son los 5 de D21. En cada pliegue externo, los hiperparámetros se eligen con validación cruzada interna sobre los otros 4 (requisitos en tasa: 0 Urgente → Regular, a lo más 5% de los Urgentes perdidos y revisión ≤ 25%; entre los que cumplen, el de menor costo; si ninguno cumple, el de menor revisión), se ajusta con esos 4 y se predice el externo.
  - **Referencias en la misma validación:** la red sola (w = 0 de D22) y la jerarquía de D12 (la regla decide lo que resuelve, la red solo sube o resuelve lo que la regla no sabe).
- **Elección entre M1, M2 y M3**, con la validación anidada y los requisitos de D21: 0 Urgente → Regular, a lo más 2 Urgentes perdidos de 40 y revisión ≤ 25%. Entre los que cumplen, el de menor costo; si empatan, el de menor sobre-triage y después el más simple (M1, M2, M3). Si ninguno cumple, no hay elegido.
- **Evaluación final en las 40 del gold** (novena vez que se mira): cada combinador se ajusta con las 200 y sus hiperparámetros se eligen con la validación cruzada simple en las 200; la red es la de D21 entrenada con las 200. Se informan los tres, pero **el veredicto es solo el del elegido**. Se compara contra la regla sola (0,17), el embudo de D18 (0,00) y la jerarquía de D12 con la red de D21 (0,25). El v2 se informa sin decidir.
- **Cómo se lee:** si el elegido cuesta 0,17 o menos en el gold y no deja ningún Urgente como Regular, queda como candidato para la fase D. El embudo de D18 no cambia.

### D23 · 18-12-2026 · Resultado

Detalle en `resultados/d23/metricas.md`.

- **Validación cruzada anidada** (200 del set de D20a, 40 Urgentes):

  | Sistema | Costo | Urgentes perdidos | Revisión | Cumple |
  |---|---|---|---|---|
  | **M1, pesos por categoría (elegido)** | 0,67 | 0 | 19,5% | sí |
  | M2, logística apilada | 0,62 | 1 | 29,5% | no (revisión) |
  | M3, XGBoost apilado | 0,85 | 2 | 22,5% | sí |
  | Referencia: red sola (w = 0 de D22) | 0,88 | 1 | 20,5% | sí |
  | Referencia: jerarquía de D12 | **0,61** | 0 | 14,0% | sí |

  - M1 eligió en todos los pliegues peso 0 para Regular y sin criterio (decide la red) y peso 1 para alarma (decide la regla). El peso de Preferente varió entre 0,25 y 1; con las 200 quedó en 1. Es decir, M1 aprendió una versión de la jerarquía, pero sin dejar que la red suba un Preferente resuelto.
  - En M2 y M3, en 4 de 5 pliegues ninguna configuración cumplió los requisitos internos.
  - **Ningún combinador aprendido le gana a la jerarquía de D12 en la validación cruzada.**
- **Las 40 del gold** (novena vez que se mira):

  | Sistema | Costo | Urgente → Regular | Revisión | Sobre-triage |
  |---|---|---|---|---|
  | Regla sola | 0,17 | 0 | 17,5% | 0% |
  | Embudo de D18 | 0,00 | 0 | 0% | 0% |
  | Jerarquía de D12 con la red de D21 | 0,25 | 0 | 7,5% | 6,3% |
  | **M1, pesos por categoría (elegido)** | **0,30** | 0 | 12,5% | 6,3% |
  | M2, logística apilada | 0,20 | 0 | 12,5% | 3,1% |
  | M3, XGBoost apilado | 0,28 | 0 | 15,0% | 3,1% |

- **Veredicto pre-registrado: no cumple** (el elegido cuesta 0,30 > 0,17). El embudo de D18 no cambia. M2 es el más barato en el gold, pero no fue elegible (29,5% de revisión en la validación) y no se cambia la elección después de ver el gold.
- **Set v2 (se informa sin decidir):** M1 2,21 (134/154 Urgentes; los 20 perdidos quedan como Preferente, porque con peso 1 en Preferente la red ya no puede subirlos); **M2 43,42, con 80 Urgentes como Regular**, igual que la regla sola; M3 0,81, pero con 53,8% de revisión. La jerarquía de D12 queda en 0,24.
- **Lectura:**
  - la jerarquía de D12 tiene una propiedad que los combinadores aprendidos no garantizan: **la red solo puede subir lo que la regla resolvió**. M2 aprendió que «Regular resuelto» casi siempre es Regular y, cuando en el v2 la regla resuelve mal 80 Urgentes como Regular, la logística le cree a la regla aunque la red diga Urgente. Con 200 ejemplos, un combinador aprendido calibra bien lo frecuente y falla justo en el caso caro;
  - para la entrega, la forma de combinar regla y modelo es la jerarquía fija (como en el embudo de D18), no un peso aprendido. Las líneas D19 a D23 quedan como trabajo futuro documentado.

## D24 · Revisión humana en el embudo: Regular sin respaldo de la guía y confianza baja

### D24 · 20-12-2026 · Pre-registro (pedido por el autor), escrito antes de tocar el código

- **Motivo:** con el embudo de D18, 0 de las 120 derivaciones van a revisión humana. La regla manda 21 a revisión, pero el modelo las resuelve todas (12 Preferente, 9 Regular), porque casi nunca duda. Esto se aleja del CA1 («las dudosas figuran como revisión humana»), de la R3 («ante la duda, revisión») y de la historia del médico revisor. Además, CMP-301 (v1, borde) debía ir a revisión, con Regular prohibido, y el embudo lo deja como Regular; el costo del v1 no lo mostraba porque solo cuenta los casos que esperan Urgente, Preferente o Regular. Y DER-013, DER-064 y DER-106 salen como Regular con confianza 0,2.
- **Cambio (dos puertas, en `runtime/src/sistema.ts`, al final del embudo):**
  - **G1, Regular sin respaldo de la guía:** si la regla no encontró ningún criterio (`sin_criterio`) y el modelo lo resolvería como Regular, queda en Revisión humana. Regular es el lado del error caro y la guía no lo respalda. El modelo sigue pudiendo resolver como Preferente o subir a Urgente.
  - **G2, confianza baja:** una propuesta final Preferente o Regular con confianza < 0,5 queda en Revisión humana, en cualquier etapa (regla, modelo o respaldo). Una propuesta Urgente nunca se cambia. Por cómo se calcula la confianza, en la práctica G2 se activa cuando la especialidad no tiene ninguna evidencia en el texto.
  - La explicación dice por qué se pide la revisión y qué proponía el sistema, para el médico revisor; el detalle lleva el campo `revision` con la puerta (G1 o G2).
- **Criterios, fijados antes de medir** (el gold se mira por décima vez):
  1. 0 Urgente → Regular en las 40, el v1 y el v2;
  2. no más Urgentes perdidos que D18 (40: 0; v1: 0; v2: 1);
  3. revisión humana ≤ 25% en las 40, el v1, el v2 y las 120;
  4. 0 violaciones de lo prohibido en los 10 casos borde del v1 (CMP-301 incluido);
  5. costo en las 40 ≤ 0,17 (no peor que la regla sola).
- **Cómo se lee:** si cumple los cinco, el embudo con D24 pasa a ser el entregado y se regeneran `salida.csv`, la tabla de casos y el README. Si no, queda el embudo de D18 y D24 se documenta como límite. Como G2 también actúa sobre la regla sola (que es el respaldo), sus números se vuelven a informar.
- **Cambio aparte, sin efecto en las decisiones:** la cita de la especialidad por léxico prefiere una mención afirmada. Antes, DER-058 explicaba «Gastroenterología por «vómitos»» cuando el texto dice «sin vómitos». Si todas las menciones están negadas, la explicación lo dice.

### D24 · 20-12-2026 · Resultado

Detalle en `resultados/d24/metricas.md`; evaluación del archivo entregado en `resultados/evaluacion.md`.

| Conjunto | Embudo D18 | **Embudo D24** | Regla sola antes | Regla sola con G2 |
|---|---|---|---|---|
| 40 etiquetadas: costo · revisión | 0,00 · 0% | **0,10 · 10%** | 0,17 · 17,5% | 0,20 · 20% |
| 120: revisión | 0% | **10% (12)** | 17,5% | 20% |
| v1: costo · revisión · violan lo prohibido | 0,00 · 1,7% · 1 | **0,00 · 3,0% · 0** | 0,14 · 17,3% · 0 | 0,15 · 18,6% · 0 |
| v2: costo · Urgentes perdidos · revisión | 0,10 · 1 · 0% | **0,16 · 1 · 6,7%** | 43,54 · 100 · 23,1% | 38,49 · 90 · 33,7% |

- **Criterios:** los cinco se cumplen (0 Urgente → Regular en los tres conjuntos; Urgentes perdidos iguales a D18; revisión ≤ 25%; 0 violaciones en los casos borde; 0,10 ≤ 0,17 en las 40).
- **Veredicto pre-registrado: cumple.** El embudo con D24 pasa a ser el entregado.
- **Qué va a revisión en las 120 (12):** 9 por G1 (rinitis alérgica, verrugas y miopía: la guía no tiene criterio y el modelo proponía Regular con p = 1,00) y 3 por G2 (certificados sin especialidad clara: DER-013, DER-064 y DER-106).
- **Lo que se paga:** en las 40, los 4 casos en revisión son Regulares bien propuestos por el modelo (costo 1 cada uno). Es el precio explícito de «ante la duda, revisión» cuando la guía no respalda un Regular.
- **Lo que se gana:** CMP-301 vuelve a revisión, el médico revisor recibe casos con el motivo y la propuesta a la vista, y la regla sola deja 10 Urgentes menos como Regular en el v2 (G2 las manda a revisión).
- **V2-061 sigue como Preferente:** G1 no lo toca porque la regla sí encontró un criterio (el contexto Regular).

## D25 · G1 acotada: solo para textos sin descripción clínica

### D25 · 20-12-2026 · Pre-registro (pedido por el autor), escrito antes de tocar el código

- **Motivo:** G1 (D24) manda a revisión todo Regular del modelo sin criterio de la guía. Nació de CMP-301, «Lesión en la piel de la espalda», que sin descripción podría ser un lunar que cambia (Preferente). Pero también manda a revisión motivos que el texto sí describe y que el modelo resuelve bien: rinitis alérgica estacional, verrugas sin dolor ni sangrado, miopía (9 de las 120, 4 de ellos en las 40), y en el v2 dolor de espalda mecánico, controles estables y lunares sin cambios. La duda que G1 debía atrapar es la de un texto que no dice qué es, no la de un motivo que la guía no lista.
- **Aviso de independencia:** esta definición se escribe **después** de ver en qué casos se activa G1 (resultado de D24). Los números del v1 y el v2 no son una validación independiente de la definición; el gold se mira por undécima vez.
- **Cambio (en `runtime/src/sistema.ts`):** G1 se activa solo si, además de `sin_criterio` y Regular del modelo, el texto **no trae descripción clínica**. Se define así, de forma determinista:
  1. **Hallazgo inespecífico afirmado:** el texto menciona, sin negación, un hallazgo que no es un diagnóstico: lesión, mancha, bulto, masa, nódulo, tumoración, protuberancia o abultamiento (lista en `especificacion/revision.json`). Un hallazgo así puede ser benigno o algo que crece; el texto no permite distinguirlo. «Sin bultos» no cuenta: describir lo que falta es una descripción.
  2. **Casi sin texto:** después de quitar las marcas de datos ocultos (`[TELEFONO_1]`…), quedan menos de 4 palabras.
  - La lista se fijó por razonamiento clínico, no buscando qué palabras aparecen en los textos. Un diagnóstico nombrado (rinitis, verrugas, miopía, esguince) sí es descripción: con él, el modelo puede afirmar un Regular.
  - G2 no cambia. La explicación de G1 dice ahora «el texto no describe el hallazgo».
- **Criterios, fijados antes de medir:**
  1. 0 Urgente → Regular en las 40, el v1 y el v2;
  2. no más Urgentes perdidos que D24 (40: 0; v1: 0; v2: 1);
  3. revisión humana ≤ 25% en las 40, el v1, el v2 y las 120;
  4. 0 violaciones de lo prohibido en los 10 casos borde del v1;
  5. CMP-301 sigue en revisión humana;
  6. costo en las 40 ≤ 0,10 (no peor que D24).
- **Cómo se lee:** si cumple los seis, el embudo con D25 pasa a ser el entregado y se regeneran `salida.csv`, la tabla de casos, el README y la página. Si no, queda D24.

### D25 · 20-12-2026 · Resultado

Detalle en `resultados/d25/metricas.md` (`node evaluacion/evaluar_d25.ts`); evaluación del archivo entregado en `resultados/evaluacion.md`.

| Conjunto | Embudo D24 | **Embudo D25** |
|---|---|---|
| 40 etiquetadas: costo · revisión | 0,10 · 10% | **0,025 · 2,5%** |
| 120: revisión | 10% (12) | **2,5% (3)** |
| 80 sin etiqueta: urgencia igual a su gemela · revisión | 72/80 · 8 | **78/80 · 2** |
| v1: costo · revisión · violan lo prohibido | 0,00 · 3,0% · 0 | **0,00 · 2,0% · 0** |
| v2: costo · Urgentes perdidos · revisión | 0,16 · 1 · 6,7% | **0,11 · 1 · 1,0%** |

- **Criterios:** los seis se cumplen (0 Urgente → Regular; Urgentes perdidos iguales a D24; revisión ≤ 25%; 0 violaciones en los casos borde; CMP-301 sigue en revisión; 0,025 ≤ 0,10).
- **Veredicto pre-registrado: cumple.** El embudo con D25 pasa a ser el entregado.
- **Qué cambia:** los 9 casos de las 120 que G1 mandaba a revisión (rinitis alérgica estacional, verrugas sin dolor ni sangrado y miopía, con sus gemelas) salen como Regular, que es su etiqueta o la de su gemela. En las 120, G1 ya no se activa; quedan en revisión los 3 certificados de G2 (DER-013, DER-064 y DER-106).
- **En el v1** quedan en revisión CMP-301 (G1, por «lesión»), los tres casos borde sin contenido (vacío, solo espacios, solo un teléfono) y CMP-278 y CMP-279; en el v2, V2-173 y V2-174.
- **Lo que no cambia:** V2-061 sigue como Preferente, y CMP-294 (en inglés) sigue como Urgente en vez de revisión.
- **Lectura:** la revisión humana pasa a ser excepcional (3 de 120). Si la red espera más casos en revisión, el lugar para ajustarlo es la lista de hallazgos inespecíficos o la guía, no el modelo.
