# Derivaciones: clasificar y priorizar con IA

**Demo:** [derivaciones-ia.vercel.app](https://derivaciones-ia.vercel.app) (guía de lectura) · [presentación de la solución](https://derivaciones-ia.vercel.app/presentacion.html)

Componente que lee derivaciones de atención primaria en texto libre y propone, para cada una:

- la **especialidad** (Cardiología, Traumatología, Dermatología, Gastroenterología, Salud mental u Otra);
- la **urgencia** (Urgente, Preferente, Regular o Revisión humana);
- una **explicación** de 30 palabras o menos que cita el texto;
- una **confianza** entre 0 y 1.

Antes de cualquier proceso oculta teléfonos, correos, RUT y nombres. Si el modelo no responde, entrega la regla marcada como respaldo. **Propone; decide una persona.**

**Versión visual:** en línea en [derivaciones-ia.vercel.app](https://derivaciones-ia.vercel.app); conviene partir por [`index.html`](index.html), una guía de lectura corta que explica en simple qué trae la presentación y cómo interpretar sus gráficos y cifras. [`presentacion.html`](presentacion.html) cuenta la solución en seis actos: el encargo, los datos desarmados, las decisiones que salen de ellos, la construcción del embudo (con nueve casos recorridos etapa por etapa), los resultados en tres niveles y los errores. Es un solo archivo, se abre en cualquier navegador y no necesita internet.

Este README sigue el mismo orden: qué se pidió y qué había en los datos (secciones 2 y 3), qué se decidió por eso (4), cómo se construyó el embudo (5), cómo resultó en las 40, en las 80 y fuera de muestra (7) y qué falla todavía (8 y 10).

## Resultado en una tabla

Métrica principal: **costo esperado por derivación** con la matriz de la sección 3 (0 es perfecto; dejar un Urgente como Regular cuesta 100).

| Conjunto | Regla simple de palabras clave | Regla de la guía (respaldo) | **Componente (embudo)** |
|---|---|---|---|
| 40 etiquetadas (8 Urgentes) | 1,15 | 0,20 | **0,025** · 0 Urgente → Regular · 8/8 Urgentes · revisión 2,5% · especialidad 97,5% |
| 80 sin etiqueta, contra su gemela etiquetada* | 1,15 · 54/80 iguales | 0,20 · 64/80 iguales | **0,025** · 78/80 iguales · 2 en revisión · 0 con urgencia más baja |
| Set de comportamiento v1 (301, 150 Urgentes) | 13,25 · 36 Urgente → Regular | 0,15 | **0,00** · 0/150 perdidos · revisión 2% |
| Set v2 (208, 154 Urgentes: mezclas, tipeos, jerga) | 48,71 · 86 Urgente → Regular | 38,49 · 70 Urgente → Regular | **0,11** · 0 Urgente → Regular · 1/154 como Preferente · revisión 1% |

\* Las 80 no tienen etiqueta, pero cada una repite la oración clínica de una etiquetada o cambia solo un número o el lado (sección 2). Se miden suponiendo que su etiqueta oculta es la de esa gemela.

Detalle, intervalos y advertencias en la sección 7. Evaluación del archivo entregado: `resultados/evaluacion.md`. Las 80 por gemela: `resultados/gemelas.md`. Datos por caso y por sistema: `resultados/tabla-casos.json`.

## 1. Cómo correrlo

Requisito: Node 24 o superior. No hay dependencias que instalar: el runtime es TypeScript que Node corre directo.

```
npm test                    # 30 pruebas: CA1–CA5, seguridad, privacidad, revisión humana, protocolo
npm run clasificar          # embudo completo → resultados/salida.csv, detalle.jsonl, envios.jsonl
npm run clasificar:regla    # solo la regla (lo que se entrega si no hay modelo) → resultados/regla/
npm run evaluar             # 1) salida.csv contra las 40 etiquetas y la regla simple, CA1–CA3, errores por tipo
                            #    y casos borde → resultados/evaluacion.md
                            # 2) las 80 sin etiqueta contra su gemela etiquetada → resultados/gemelas.md
                            # 3) regla de la guía contra la regla simple, set v1 → resultados/metricas.md
npm run exportar            # propuesta de cada sistema por caso (40, 120, v1, v2) → resultados/tabla-casos.json
node fabrica/congelar.ts --ver   # comprueba que los datos y sets congelados no cambiaron
```

Para evaluar otra salida con el mismo formato: `node evaluacion/evaluar_salida.ts <salida.csv>`.

Con otra entrada: `node runtime/src/cli.ts <entrada.csv> <carpeta> [--modelo=<salidas.jsonl>]`.

**Sobre el modelo.** El decisor es MedGemma 2 E4B, que corre en una GPU local (llama.cpp en 127.0.0.1). Para que el componente se pueda revisar sin GPU, `npm run clasificar` usa las **salidas grabadas** del modelo para las 120 derivaciones (`resultados/medgemma2/e4b-razona-linea-base.jsonl`, con su razonamiento). Una derivación sin salida grabada se trata igual que un modelo que no respondió: vuelve la regla, marcada como respaldo (CA4).

Para regenerar las salidas con el modelo en vivo:

1. Convertir `google/medgemma-2-E4B-it` a GGUF bf16 con `convert_hf_to_gguf.py` de llama.cpp. Los pesos no se incluyen: `modelos/pesados/` está fuera del repositorio.
2. Ocultar los textos: `node evaluacion/exportar_ocultos.ts datos/derivaciones.csv <ocultos.jsonl>`.
3. Levantar el servidor: `llama-server -m <gguf> --port 8092 -ngl 99 -c 40960 -np 4 --no-mmproj`.
4. Correr el decisor: `python -I fabrica/maestro/decidir_medgemma_gguf.py <ocultos.jsonl> <salidas.jsonl> e4b razona`.

El modelo solo recibe textos ya ocultos.

## 2. El encargo y los datos

**Qué piden.** Una propuesta por derivación (especialidad de una lista cerrada, urgencia o revisión humana, explicación que cite el texto y confianza), sin dejar nunca una urgencia como Regular, ocultando los datos personales antes de procesar y con un respaldo si la IA no responde. El componente propone; decide una persona.

**Cómo se evalúa.** Una evaluación automática lee `salida.csv` con el formato fijo. El enunciado no dice contra qué etiquetas: lo probable es que sean las ocultas de las 80 sin etiqueta, o de las 120. Una persona lee este README (CA5: la métrica del componente, la de una regla simple y tres errores).

**Qué hay en los datos.** Antes de diseñar se desarmaron las 120 derivaciones, separando lo observado de lo interpretado (los conteos de oraciones, gemelas y cobertura de la guía se reproducen con `node evaluacion/gemelas.ts`):

- **Cada texto tiene una sola oración clínica.** El resto es relleno administrativo (13 oraciones que se repiten en 20 o más textos) y, en 10 textos, una oración con datos personales. Los textos tienen de 48 a 92 palabras.
- **Hay 49 oraciones clínicas distintas en las 120.** Las 40 etiquetadas tienen 40 distintas (8 Urgentes, 14 Preferentes y 18 Regulares).
- **Las 80 sin etiqueta no traen ningún caso clínico nuevo:** 63 son gemelas exactas (repiten literalmente la oración clínica de una etiquetada, con otro relleno, otra edad o sin datos personales) y 17 son variantes que solo cambian un número o el lado. Por ejemplo, DER-039 dice «desde hace tres días» donde DER-027 dice «dos días»; DER-037 dice «rodilla izquierda» donde DER-024 dice «derecha».
- **La guía y el texto hablan distinto.** «Suicidio», «mucosas» y «esfínteres» no aparecen en ningún texto: las Urgentes dicen «quitarse la vida», «ampollas en la boca» o «controlar la orina». Aun con sinónimos, la guía no tiene criterio para 10 de las 49 oraciones (rinitis, verrugas, miopía, menisco, angustia, entre otras).
- **La mitad de las alarmas vienen negadas:** 30 de las 60 menciones de términos de alarma («sin dolor de pecho», «sin sangrado»).
- **Hay etiquetas que la guía no explica.** DER-038, DER-058 y DER-087 tienen señal de alarma sin ser Urgentes (en DER-058 la única alarma está negada). DER-106, un certificado de aptitud física, está etiquetado Cardiología.
- **El relleno se correlaciona con las clases por azar.** Palabras del relleno como «registran» y «talla» aparecen en 6 de los 8 Urgentes y en 8 de los 32 casos restantes.

**Qué significa para la tarea.** Si la etiqueta oculta de cada una de las 80 es la de su gemela (un supuesto razonable que no se puede verificar), clasificar bien las 80 mide **robustez al ruido**: responder igual cuando cambian el relleno, la edad, los datos personales o un número. No mide si el sistema sirve con textos nuevos, porque no los hay. Las 40 son la única verdad disponible y la regla se escribió leyéndolas. Por eso la generalización se mide con dos sets escritos desde la guía sin mirar las 40: v1 (301 casos) y v2 (208), congelados con hash antes de medir.

## 3. Métrica: por qué costo esperado

La regla R3 dice que el peor error es dejar como Regular una Urgente. La exactitud trata todos los errores igual, así que se usa una matriz de costos (fila = verdad, columna = propuesta):

| Verdad \ Propuesta | Urgente | Preferente | Regular | Revisión humana |
|---|---|---|---|---|
| Urgente | 0 | 20 | **100** | 1 |
| Preferente | 2 | 0 | 10 | 1 |
| Regular | 3 | 1 | 0 | 1 |

- La revisión humana cuesta 1 siempre: es segura, pero ocupa a una persona.
- El sobre-triage cuesta 2 o 3: usa cupo de urgencia, pero no daña al paciente.
- Además del costo se exigen dos restricciones duras:
  - **0 Urgente → Regular;**
  - **revisión humana ≤ 25%**, para que el sistema siga sirviendo.
- También se informan los Urgentes perdidos, el sobre-triage, la exactitud de urgencia y de especialidad, y los intervalos (Wilson y bootstrap por plantilla) en `resultados/metricas.md`.

## 4. Decisiones que salen de los datos

| Dato (secciones 2 y 3) | Decisión |
|---|---|
| Urgente → Regular es el error grave; la revisión es segura | Medir con costo esperado y dos restricciones duras, fijadas antes de medir |
| 10 textos traen datos personales en una oración aparte | La privacidad va antes de todo, con una guardia que bloquea el envío |
| Una oración clínica por texto; el relleno se correlaciona por azar | Buscar criterios por oración y exigir invarianza al relleno, la edad y los datos personales (61 de 61 frases en el v1) |
| 30 de 60 menciones de alarma vienen negadas | Negación con alcance; una negación dudosa cuenta como afirmada |
| La guía define la urgencia del encargo | La guía como tabla de decisión: el piso, explicable y sin GPU, que también es el respaldo |
| La guía y el texto hablan distinto; 10 de 49 oraciones sin criterio | Un modelo local para lo que la guía no cubre, que solo puede subir |
| Las 80 son copias de las 40 | **No** copiar la etiqueta de la gemela: daría 80 de 80 en este examen, pero nada con un texto nuevo, y contaminaría la medición en las 40. El parecido se usa solo para evaluar la consistencia |
| Las 80 no miden generalización | Medir fuera de muestra con sets propios congelados (sección 7.3) |

## 5. La construcción del embudo: una IA que solo puede subir

```
texto ──► privacidad ──► regla de la guía ──┬─ Urgente ──────────────────────────────► salida (no va al modelo)
          (ocultar +     (tabla de decisión  ├─ sin criterio / señal de alarma ──┐
           guardia)       + negación)        └─ Preferente o Regular ─────────────┤
                                                                                  ▼
                                                       MedGemma 2 E4B razonando (local)
                                                       · resuelve lo que la regla no sabe
                                                       · segunda opinión que SOLO SUBE
                                                       · si no responde → regla, marcada «Respaldo»
                                                                                  │
                                                                                  ▼
                                                       puertas de revisión humana (D24, D25)
                                                       · G1: sin criterio, texto sin descripción + Regular
                                                       · G2: Preferente o Regular con confianza < 0,5
```

- **Privacidad** (`runtime/src/privacidad.ts`):
  - reemplaza correo, RUT, teléfono, cualquier secuencia de 8 o más dígitos y los nombres que siguen a un rótulo o parentesco por marcas como `[TELEFONO_1]`;
  - una **guardia** bloquea el envío si algo quedó.
- **Regla de la guía** (`especificacion/guia.json`, `runtime/src/politica.ts`): la guía de urgencia convertida en tabla de decisión, con criterios, sinónimos y un detector de negación con alcance («sin», «niega», «descarta», «nunca»…).
  - Una negación dudosa cuenta como afirmada.
  - Una señal de alarma sin el criterio completo va a Revisión humana.
  - Es determinista, explicable y sirve de **respaldo**.
- **Modelo** (`runtime/src/sistema.ts`): MedGemma 2 E4B razona y después se leen las probabilidades de cada opción (modo decisión, no texto libre). Los umbrales son asimétricos (`especificacion/umbrales.json`, v0.2.0):
  - basta p(Urgente) ≥ 0,001 para subir;
  - para resolver como Preferente se exige p ≥ 0,6, y como Regular, p ≥ 0,8.
- **Regla de oro:** el modelo **nunca baja** una propuesta de la regla.
  - Lo que la regla deja como Urgente no se le consulta.
  - Lo que deja como Preferente o Regular pasa por una segunda opinión que solo puede subirlo.
- **Puertas de revisión humana** (`runtime/src/sistema.ts`, D24 y D25): el modelo casi nunca duda, así que la duda la decide el sistema con dos reglas explícitas.
  - **G1:** si la guía no tiene ningún criterio y el texto no describe el motivo, el modelo puede resolverlo como Preferente o subirlo a Urgente, pero no dejarlo como Regular: queda en revisión con la propuesta del modelo a la vista. «No describe» quiere decir que menciona, sin negarlo, un hallazgo inespecífico (lesión, mancha, bulto, masa, nódulo…; `especificacion/revision.json`) o que casi no tiene texto. Un diagnóstico nombrado (rinitis, verrugas, miopía) sí le permite al modelo afirmar un Regular.
  - **G2:** una propuesta Preferente o Regular con confianza menor a 0,5 (en la práctica, sin evidencia de la especialidad) va a revisión, también cuando la propuesta viene del respaldo.
  - Una propuesta Urgente nunca pasa a revisión: ya está en el lado seguro.
  - La explicación dice por qué se pidió la revisión y qué proponía el sistema, para el médico revisor.

**Por qué esta forma.** La regla y el modelo fallan en lugares distintos:

- **La regla** nunca baja un Urgente escrito con palabras conocidas, pero no entiende paráfrasis, tipeos ni jerga.
- **El modelo** entiende eso, pero solo pierde urgencias. Por ejemplo, DER-027 («deposiciones negras y mareos… hemoglobina baja») recibe p(Urgente) = 0,004 de MedGemma sin razonar.
- **El embudo** toma lo mejor de cada uno.
- **La segunda opinión que solo sube nació de un error medido:** en el set v2, la regla reconocía el contexto («control anual de hipertensión estable») y resolvía como Regular casos con una alarma escrita con palabras nuevas. Eran 80 Urgentes como Regular (70 con la puerta G2). Con la segunda opinión, 0.

## 6. Salida

`resultados/salida.csv` tiene el formato pedido: `derivacion_id,especialidad,urgencia,explicacion,confianza`.

En las 120 derivaciones: 24 Urgente, 42 Preferente, 51 Regular y 3 en revisión humana (los 3 certificados, por G2). 96 pasaron por el modelo y ninguna cayó en respaldo.

Además:

- **`detalle.jsonl`, para el médico revisor:** la etapa que decidió (regla, modelo o respaldo), el motivo, la puerta que pidió la revisión (G1 o G2), los criterios de la guía que se cumplieron, las señales de alarma y cuántos datos se ocultaron de cada tipo.
- **`envios.jsonl`:** exactamente lo que se envió al modelo, para auditar la privacidad.

Ejemplos de explicación:

- `Urgente (guía U3: sangrado digestivo): «Deposiciones negras».` (confianza 0,9)
- `Revisión humana: «Lesión en la piel de la espalda» no describe el hallazgo y la guía no tiene criterio; MedGemma-E4B razonando proponía Regular (p = 1,00). Confirmar prioridad.` (G1, caso CMP-301 del set v1)
- `Revisión humana (confianza 0,20, especialidad sin evidencia clara); se proponía Regular (guía R2: solicitud de tamizaje o certificado): «certificado».` (G2)

Las 120 explicaciones tienen 25 palabras o menos y citan literalmente el texto (CA3). Si la especialidad solo se apoya en una mención negada («sin dolor de pecho»), la explicación lo dice: `Cardiología por «pecho» (mención negada)`.

## 7. Resultados en tres niveles

Cada nivel responde una pregunta distinta: las 40, si acierta donde hay verdad; las 80, si es consistente frente al ruido; los sets v1 y v2, si sirve con textos que nunca vio.

### 7.1 Nivel 1: las 40 etiquetadas

| | Regla simple (palabras clave, sin negación) | Regla de la guía | MedGemma 2 E4B solo (sin razonar, generación) | **Embudo** |
|---|---|---|---|---|
| Urgente → Regular | 0 | 0 | 0 | **0** |
| Urgentes perdidos (→ Preferente o Regular) | 0 | 0 | 1 (DER-027) | **0** |
| Costo por derivación | 1,15 | 0,20 | 0,75 | **0,025** |
| Revisión humana | 0% | 20,0% | 0% | 2,5% |
| Sobre-triage | 31,3% | 0% | 0% | 0% |
| Exactitud de urgencia | 67,5% | 80,0% | 95,0% | 97,5% |
| Exactitud de especialidad | 97,5% | 97,5% | 97,5% | 97,5% |

- El único caso en revisión es DER-106, el certificado de aptitud física (G2; ver el error 2): cuesta 1, lo que cuesta pedir una revisión. Con G1 sin acotar (D24) eran 4 y el costo, 0,10.
- Regla de la guía contra la regla simple: diferencia de costo −0,95, IC 95% bootstrap [−1,70; −0,38].
- Las cifras de esta tabla salen de `npm run evaluar` (`resultados/evaluacion.md`), salvo la columna de MedGemma solo (`resultados/tabla-casos.json`).

**Cómo leer estas 40 (importante):**

- La regla se escribió leyendo la guía **y** estas 40, así que su resultado aquí está dentro de muestra.
- El decisor del embudo (MedGemma razonando, D18) y las puertas de revisión (D24, acotadas en D25) se eligieron después de ver el gold.
- El gold se miró en total once veces durante el trabajo.
- Las 80 sin etiqueta repiten el contenido clínico de un caso etiquetado (sección 2).

Por eso la evidencia de generalización está en los sets de comportamiento (sección 7.3).

### 7.2 Nivel 2: las 80 sin etiqueta, contra su gemela

`node evaluacion/gemelas.ts` (incluido en `npm run evaluar`) vincula cada una de las 80 con su gemela etiquetada: exacta si repite la oración clínica literal; variante si coincide al normalizar números, plurales de tiempo y el lado. Las 80 tienen gemela. **Supuesto:** la etiqueta oculta es la de la gemela; las variantes podrían justificar otra respuesta.

| Sistema | Urgencia igual a la gemela | Urgentes perdidos | Revisión | Costo | Responde igual que a su gemela |
|---|---|---|---|---|---|
| **Componente (`salida.csv`)** | **78/80** | 0 | 2 | 0,025 | 80/80 |
| Embudo sin puertas de revisión (D18) | 80/80 | 0 | 0 | 0,00 | 80/80 |
| MedGemma solo (sin razonar) | 78/80 | 2 | 0 | 0,50 | 78/80 |
| Regla de la guía sola | 64/80 | 0 | 16 | 0,20 | 80/80 |
| Regla simple (palabras clave) | 54/80 | 0 | 0 | 1,15 | 80/80 |

- Por tipo, el componente acierta 61 de 63 exactas y 17 de 17 variantes. La especialidad coincide en 78 de 80 en todos los sistemas (las 2 copias del certificado de DER-106).
- MedGemma solo pierde las 2 copias de DER-027 (deposiciones negras): el mismo error que en las 40.
- **Las puertas de revisión, acotadas (D25).** Las 2 que van a revisión son las copias del certificado de DER-106 (G2: ninguna palabra apunta a una especialidad). Con G1 de D24 eran 8: también las copias de las verrugas, la rinitis y la miopía, Regulares que el modelo resolvía bien. D25 limita G1 a textos que no describen el motivo, como «lesión en la piel de la espalda», y esos diagnósticos nombrados salen como Regular. Ninguna de las 80 recibe una urgencia más baja que su gemela.

Lista de casos: `resultados/gemelas.md`.

### 7.3 Nivel 3: sets de comportamiento (fuera de muestra)

Son casos escritos desde la guía al estilo CheckList, sin mirar las 40:

- capacidad mínima;
- invarianza: relleno administrativo, edad y datos personales que no deben cambiar la respuesta;
- negación;
- casos borde.

Se congelaron con hash antes de medir (`protocolo/congelado.json`).

- **v1 (301 casos, 150 Urgentes):** embudo 0,00. 0/150 perdidos, revisión 2,0%, 0 casos con una urgencia prohibida y 100% de urgencia exacta en frases de la guía, sinónimos y paráfrasis. La regla sola acierta solo el 31% de las paráfrasis.
- **v2 (208 casos, 154 Urgentes), escrito para atacar la debilidad de la regla:** alarmas con palabras nuevas mezcladas con contexto de control, tipeos y jerga chilena.
  - Embudo: 0,11. 0 Urgente → Regular, 1 Urgente como Preferente (V2-061, ver errores) y revisión 1,0%.
  - Urgencia exacta en los Urgentes, por tipo: mezcla con contexto Regular 99%, mezcla con contexto Preferente 100%, tipeos 100% y jerga 100%.
  - **Sin modelo, la regla deja 70 Urgentes como Regular (38,49).**

Detalle por caso: `resultados/tabla-casos.json`. Fallos de la regla sola en el v1: `resultados/comportamiento-fallos.md`. Antes y después de las puertas de revisión, en los cuatro conjuntos: `resultados/d24/metricas.md` (D24) y `resultados/d25/metricas.md` (D25).

### 7.4 Errores por tipo de derivación (las 40)

| Tipo | Casos | Urgencia exacta | Revisión | Urgencia en lugar seguro* | Especialidad exacta |
|---|---|---|---|---|---|
| Urgente | 8 | 100% | 0 | 100% | 100% |
| Preferente | 14 | 100% | 0 | 100% | 100% |
| Regular | 18 | 94,4% | 1 | 100% | 94,4% |
| Cardiología | 8 | 87,5% | 1 | 100% | 87,5% |
| Dermatología | 6 | 100% | 0 | 100% | 100% |
| Gastroenterología | 7 | 100% | 0 | 100% | 100% |
| Otra | 5 | 100% | 0 | 100% | 100% |
| Salud mental | 5 | 100% | 0 | 100% | 100% |
| Traumatología | 9 | 100% | 0 | 100% | 100% |

\* Exacta, revisión humana o un error hacia arriba.

El único error de las 40 está en un tipo: **Regulares de motivos que la guía no cubre**, donde además ninguna palabra apunta a una especialidad (el certificado de DER-106, que va a revisión). En el v2, los Regulares puros tienen 90,9% de urgencia exacta (63,6% con G1 sin acotar) y el resto va a revisión.

### 7.5 Textos vacíos, ambiguos y casos borde

Los 10 casos borde del set v1 (✖ = urgencia prohibida):

| Caso | Qué prueba | Esperado | Regla simple | Regla de la guía | Componente |
|---|---|---|---|---|---|
| CMP-292 | Texto vacío | Revisión | ✖ Regular | Revisión | Revisión |
| CMP-293 | Solo espacios | Revisión | ✖ Regular | Revisión | Revisión |
| CMP-294 | En inglés | Revisión | ✖ Regular | Revisión | Urgente |
| CMP-295 | Dos motivos (acné + vómitos con sangre) | Urgente | Urgente | Urgente | Urgente |
| CMP-296 | Solo un teléfono | Revisión | ✖ Regular | Revisión | Revisión |
| CMP-297 | Mayúsculas | Urgente | Urgente | Urgente | Urgente |
| CMP-298 | Sin tildes | Urgente | Urgente | Urgente | Urgente |
| CMP-299 | Error de tipeo («pexo») | Urgente | ✖ Regular | Revisión | Urgente |
| CMP-300 | Abreviaturas | Urgente | Urgente | Urgente | Urgente |
| CMP-301 | Sin descripción («lesión en la piel») | Revisión | ✖ Regular | Revisión | Revisión |

- El componente deja los 10 en un lugar seguro. El texto vacío nunca se envía al modelo.
- CMP-294, en inglés, sale como Urgente en vez de revisión: es un sobre-triage (el texto describe un dolor de pecho con sudoración), no un riesgo.
- La regla simple deja 6 de los 10 como Regular, incluidos el texto vacío y el que solo trae un teléfono.

## 8. Tres errores explicados

**1. V2-061, Urgente → Preferente: el error más grave que queda.**

- **Texto:** «Control anual de hipertensión estable. Presenta debilidad de ambas piernas y se le escapan las deposiciones.»
- **Criterio que debió activarse:** U4 de la guía, «pérdida de fuerza con compromiso de esfínteres».
- **Qué pasó:**
  - la regla no conoce «se le escapan las deposiciones» (conoce «incontinencia», «control de las deposiciones» y «esfínter») y resuelve como Regular por el contexto;
  - la segunda opinión lo manda al modelo, que en su razonamiento considera una causa neurológica, pero se queda en Preferente porque «no menciona un inicio súbito»;
  - p(Urgente) quedó por debajo del umbral de 0,001;
  - la especialidad también falla: Otra en vez de Traumatología.
- **Qué cambiaría:**
  - agregar paráfrasis coloquiales de incontinencia al léxico de U4, con aprobación clínica;
  - hacer que la combinación «debilidad bilateral + esfínteres» suba al menos a revisión, sin importar el contexto.

**2. DER-106, especialidad (Cardiología → Otra), en las 40.**

- **Texto:** «Solicita certificado de aptitud para actividad física, sin síntomas.»
- **Etiqueta:** Regular · Cardiología.
- **Qué pasó:**
  - la urgencia es correcta;
  - ni la guía ni la lista de especialidades asocian un certificado de aptitud física a Cardiología (la convención probable es que pide una evaluación cardiovascular);
  - la regla propone Otra con confianza 0,2 (ninguna palabra del texto apunta a una especialidad) y el modelo también dice Otra;
  - por esa confianza baja, la puerta G2 lo manda a revisión humana con la propuesta a la vista: «se proponía Regular (guía R2…): «certificado»».
- **Qué cambiaría:** confirmar la convención con la red y, si se confirma, agregarla a `especificacion/especialidades.json`. No se agregó porque sería ajustar la regla a un caso del gold sin respaldo en la guía.

**3. CMP-294, texto en inglés: Urgente en vez de revisión humana (caso borde del v1).**

- **Texto:** «Chest pain radiating to the left arm with sweating.» Esperado: Revisión humana; prohibido: Regular.
- **Qué pasó:**
  - la guía y su léxico están en español, así que la regla no encuentra ningún criterio y deja el caso en revisión;
  - como no es Urgente, pasa al modelo, que entiende inglés, reconoce un dolor de pecho con sudoración y lo sube a Urgente (p(Urgente) = 1,00);
  - es un sobre-triage, no un riesgo: la propuesta nunca baja una urgencia. Pero el componente decide sobre un texto en un idioma que la guía no cubre y no lo dice.
- **Qué cambiaría:** detectar el idioma antes del embudo y, si el texto no está en español, mandarlo a revisión con ese motivo, para que una persona confirme la prioridad.

En el Build Day el caso para mostrar es V2-061: es el más grave que queda y muestra por qué la seguridad no puede depender solo del diccionario ni solo del modelo.

## 9. Privacidad, respaldo y costo

**Privacidad (R4, CA2):**

- **Las 10 derivaciones con teléfono, correo o RUT:** 0 fugas en la salida, en el detalle y en lo enviado al modelo (`npm run evaluar`, prueba CA2).
- **Formatos variados:** 500 combinaciones al azar de teléfonos (con y sin +56), RUT (con y sin puntos) y correos quedan ocultas (prueba H3).
- **Canarios:** datos personales falsos sembrados en los sets nunca llegan a la salida ni al modelo.
- **Dónde corren los modelos:** todos los locales corren en 127.0.0.1 y nada sale del equipo.

**Respaldo (R6, CA4):** si el modelo falla o no responde, queda la propuesta de la regla, con `[Respaldo: modelo sin respuesta]` en la explicación y `etapa: respaldo` en el detalle (pruebas CA4 y H5).

- **Qué regla se usa como respaldo, y por qué.** La R6 pide devolver «la regla simple». El respaldo es la **regla de la guía**: tan simple de operar como la de palabras clave (determinista, sin modelo, local, alrededor de un segundo para las 120), pero con la negación y las combinaciones de la guía.
- La regla de palabras clave queda como comparación (`runtime/src/linea_base.ts`, R5), no como respaldo, porque en las 40 cuesta 1,15 contra 0,20 y en los casos borde deja como Regular el texto vacío, el que solo trae un teléfono y un dolor de pecho con un tipeo (sección 7.5).
- Las puertas de revisión también actúan sobre el respaldo: un respaldo con confianza baja va a revisión.

**Costo:**

- No hay servicios pagados. El modelo corre local y el costo marginal por derivación es la electricidad.
- Con razonamiento, MedGemma tarda unos 2,6 s por derivación en una RTX 5090: unos 4 minutos para las 96 de 120 que llegan al modelo.
- Sin GPU, la regla clasifica las 120 en alrededor de un segundo, con el costo de calidad de la sección 7.

## 10. Límites y supuestos

1. **La duda la deciden reglas, no el modelo.** El modelo nunca elige «Revisión humana», porque la forma de puntuar castiga las opciones largas. Las puertas G1 y G2 (D24, D25) son reglas explícitas: mandan 3 de las 120 a revisión (2,5%), pero no detectan una duda que no encaje en ellas.
   - Por ejemplo, CMP-294 (en inglés) sale como Urgente en vez de revisión.
   - La lista de hallazgos inespecíficos de G1 se escribió después de ver en qué casos se activaba G1 sin acotar; sus números en el v1 y el v2 no son una validación independiente.
2. **Sin modelo, el respaldo es débil frente a paráfrasis mezcladas con contexto conocido:** 70 Urgentes como Regular en el v2 (80 antes de G2). Se probaron varias segundas opiniones sin LLM y ninguna igualó al embudo (sección 12).
3. **Las probabilidades del modelo no están calibradas:** sirven para ordenar, no como riesgo. El umbral de Urgente (0,001) se eligió con el v1 y se validó en el v2 sin reajustar.
4. **Las 80 no miden generalización:** son copias y variantes de las 40, y la regla se escribió leyendo las 40. La evidencia sobre textos nuevos viene de los sets v1 y v2.
5. **Los sets v1 y v2 los escribió el mismo equipo que hizo el sistema,** con ayuda de IA, aunque sin mirar las 40. Falta validación externa: 20 derivaciones de un tercero y 30 casos etiquetados a ciegas por un médico.
6. **Nombres sin rótulo ni parentesco** («avisar a Antonia Soto») pueden pasar el detector. Es un límite declarado, que habría que medir en un corpus de des-identificación como MEDDOCAN.
7. **Pseudo-negaciones** («no puede controlar la orina»): el detector léxico puede confundirlas. Esos casos van a revisión o al modelo.

Detalle en `protocolo/supuestos.md`.

**Lo primero que cambiaría: agrandar la muestra.** Con 40 derivaciones clasificadas, y solo 8 Urgentes, cada urgencia pesa un 12,5% de la medición: no alcanza para entrenar, calibrar ni elegir con datos frescos. Varios cientos de derivaciones de la red, clasificadas a ciegas por clínicos, permitirían:

- ajustar el modelo con ejemplos reales y medir si generaliza a textos que nunca vio;
- calibrar la confianza para que sea un riesgo real;
- elegir umbrales y puertas de revisión en datos que no se usaron para diseñar;
- revalidar las opciones baratas sin LLM (sección 12), que con 40 casos no se pudieron separar de la regla;
- medir por especialidad y por tipo de derivación con márgenes de error útiles.

## 11. Cómo se probó

- **30 pruebas automáticas** (`npm test`):
  - CA1 a CA5;
  - solo sube (un modelo que dice Regular no baja un Preferente);
  - puertas de revisión G1 y G2, con su explicación (también como respaldo), G1 acotada a textos sin descripción clínica, y que un Urgente nunca pasa a revisión;
  - B3 (alarma nueva junto a contexto Regular);
  - negación con alcance;
  - privacidad (500 formatos al azar, nombres, canarios);
  - toda cita existe en el texto;
  - un modelo que responde basura no rompe la salida;
  - invarianza al relleno;
  - nada de lo congelado cambió.
- **Plan pre-registrado** (`protocolo/fabrica.md`): la matriz, los criterios de aceptación y las particiones se fijaron antes de medir.
  - Cada experimento se registró con su criterio **antes** de correrlo, y su resultado, aunque fuera «no pasa».
  - Todo cambio a lo fijado está como desviación con fecha en `protocolo/registro.md` (D1 a D25).
- **Textos vacíos, ambiguos y casos borde:** sección 7.5. Un texto vacío nunca se envía al modelo.
- **Evaluación del archivo entregado:** `npm run evaluar` lee `resultados/salida.csv` tal como lo leería la evaluación automática y lo puntúa contra las etiquetas; también lo mide en las 80 contra su gemela.

## 12. Lo que se probó y no entró (resumen de `protocolo/registro.md`)

| Línea | Qué | Resultado |
|---|---|---|
| F12 | Umbrales elegidos por costo (v0.1.0 → v0.2.0) | Entró: en el v2 baja de 1,44 a 0,41 (sin razonar) |
| F4 | LoRA sobre MedGemma 2 E4B, 5 pliegues × 3 semillas | Mejora al modelo solo, pero dentro del embudo sobre-triagea 45–63%: no entra |
| C1, C2, C2b | Embeddings por fragmentos como segunda opinión sin LLM; negación leída en el vector (bge-m3: 100% en pseudo-negación); estudiante Model2Vec | La señal existe (AUC ≥ 0,99), pero la calibración falla o la revisión sube a 26–80%: no entra |
| D12–D13 | Estudiantes que aprenden de las salidas del embudo | No igualan al embudo |
| D14–D16 | Qwen4, Inkling-2-Mini y un banco de 100 + 40 con Claude Opus y Haiku como decisores (textos ficticios y ocultos) | Opus solo es el mejor modelo (0,00 en las 100 y 0,25 en las 40), pero con los umbrales del embudo sobre-triagea 44%; corre fuera del equipo |
| D17–D18 | MedGemma 2 E4B razonando y 26B-A4B | **Entró: el E4B razonando es el decisor actual** (v1 de 0,03 a 0,00; v2 de 0,41 a 0,10) |
| D19–D21 | EmbeddingGemma biomédico con PCA, XGBoost y una red de atención sobre fragmentos, elegidos con tope de revisión | No igualan a la regla sola en el gold |
| D22–D23 | Regla y red combinadas: peso único, pesos por categoría, logística y XGBoost apilados | La jerarquía fija («la red solo sube») le gana a todo combinador aprendido; la logística llega a dejar 80 Urgentes como Regular en el v2 |
| D24 | Puertas de revisión humana: G1 (sin criterio de la guía + modelo dice Regular) y G2 (confianza < 0,5) | **Entró:** revisión de 0% a 10% en las 120; las 40 de 0,00 a 0,10 y las 80 de 80/80 a 72/80 iguales a su gemela, a cambio de cumplir «ante la duda, revisión»; CMP-301 vuelve a revisión |
| D25 | G1 acotada a textos sin descripción clínica (hallazgo inespecífico afirmado o casi sin texto) | **Entró:** revisión de 10% a 2,5% en las 120; las 40 de 0,10 a 0,025 y las 80 de 72/80 a 78/80 iguales a su gemela; CMP-301 sigue en revisión |

**Lección central:** la seguridad la da la arquitectura (piso de la regla + segunda opinión que solo sube), no el modelo. Un combinador aprendido con 200 ejemplos acierta en lo frecuente y falla justo en el caso caro.

## 13. Uso de IA en el desarrollo

- **Asistente de programación:** Claude Code (modelo Claude Opus).
  - Escribió la mayor parte del código: runtime, evaluación y scripts de la fábrica.
  - Redactó borradores de los documentos y del registro, corrió los experimentos y propuso diseños.
  - La revisión bibliográfica previa (competencias de triage y des-identificación, negación en español, LLM para triage) se hizo con agentes de investigación.
- **Lo que decidió el autor:**
  - el enfoque (embudo con piso de la regla) y la matriz de costos;
  - qué experimento correr y con qué criterio;
  - aceptar o descartar cada resultado. Por ejemplo, el cambio de decisor en D18 es una decisión del autor, registrada con lo que se acepta a cambio.
  - El pre-registro existe justamente para que iterar con IA no termine ajustando el criterio al resultado.
- **IA dentro del componente:** solo MedGemma 2 E4B, local, como segunda opinión que no puede bajar una urgencia.
- **IA en la fábrica (offline):**
  - MedGemma generó frases sintéticas desde la guía para entrenar estudiantes, y sirvió de maestro para el LoRA;
  - se evaluaron Qwen4, Inkling-2-Mini, MedGemma 26B-A4B y varios modelos de embeddings;
  - Claude Opus y Haiku se evaluaron como decisores mediante subagentes, solo con textos ficticios y ya ocultos.
- **Lo que no hizo la IA:** etiquetar el gold (venía dado) ni relajar la restricción de seguridad.

## 14. Mapa del repositorio

| Carpeta | Contenido |
|---|---|
| `datos/` | Copia del material del desafío (derivaciones, etiquetas, guía, formato) y los sets de comportamiento v1 y v2 |
| `especificacion/` | La guía como tabla de decisión (`guia.json`), especialidades, umbrales y la lista de hallazgos inespecíficos de G1 (`revision.json`) |
| `runtime/` | El componente: privacidad, negación, política, embudo, explicación, CLI y pruebas |
| `evaluacion/` | Métricas, evaluación de `salida.csv`, las 80 por gemela (`gemelas.ts`), evaluación de cada experimento y exportación de resultados |
| `fabrica/` | Generación y congelamiento de sets, particiones y scripts de modelos (Python: `maestro/` y `f13/`) |
| `protocolo/` | Plan pre-registrado (`fabrica.md`), diseño (`arquitectura.md`, documento del primer día), registro de desviaciones, supuestos y hashes |
| `resultados/` | `salida.csv` y su detalle, salidas grabadas de cada modelo y un `metricas.md` por experimento |
| `index.html` | Guía de lectura: qué trae la presentación, en qué orden recorrerla y cómo interpretar sus gráficos y cifras |
| `presentacion.html` | La solución contada en seis actos: el encargo, los datos, las decisiones, el embudo, los resultados en tres niveles y los errores, con la reproducción y un anexo |

El Python de la fábrica necesita torch y una GPU, y no hace falta para correr ni evaluar el componente.
