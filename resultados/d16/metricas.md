# D16 · Un harness por modelo, banco de 100 + 40

Pre-registro D16 en `protocolo/registro.md`. Banco: 50 del v1 + 50 del v2 (estratificados por tipo, semilla 20261600) y las 40 del gold. Todos los harness llevan la regla v1.0.1 + B4 delante (el embudo).
Celdas: costo · Urgentes perdidos (**N → R** = Urgente → Regular) · revisión · sobre-triage · exactitud de especialidad. IC 95% bootstrap por grupo de la diferencia de costo contra el embudo con MedGemma.

## Embudo (regla + modelo)

| Modelo | Configuración | Umbrales | 100 de comportamiento | IC (100) | 40 del gold | IC (40) | Casos sin p válidas |
|---|---|---|---|---|---|---|---|
| MedGemma 2 E4B (vigente) | bf16, sin razonar, modo decisión | U 0.001 · P 0.6 · R 0.8 | 0,26 · 1/51 · rev 1,0% · sobre 4,9% · esp 95,0% | — | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | — | 0 |
| MedGemma 2 E4B razonando | razonamiento (enable_thinking), GGUF bf16, modo decisión después de razonar (D17) | U 0.001 · P 0.6 · R 0.8 | 0,22 · 1/51 · rev 1,0% · sobre 0,0% · esp 93,0% | [-0,05; 0,00] | 0,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | [0,00; 0,00] | 0 |
| MedGemma 2 26B-A4B sin razonar | GGUF UD-Q6_K_XL, sin razonar, modo decisión (D17) | U 0.02 · P 0.6 · R 0.8 | 0,00 · 0/51 · rev 1,0% · sobre 0,0% · esp 94,0% | [-0,46; 0,00] | 0,38 · 0/8 · rev 5,0% · sobre 3,1% · esp 97,5% | [0,03; 1,00] | 0 |
| MedGemma 2 26B-A4B razonando | GGUF UD-Q6_K_XL, razonamiento (enable_thinking), modo decisión después de razonar (D17) | U 0.075 · P 0.6 · R 0.8 | 0,00 · 0/51 · rev 1,0% · sobre 0,0% · esp 93,0% | [-0,47; 0,00] | 0,50 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | [0,00; 1,25] | 0 |
| Qwen4-35B-A3B | razonamiento high, modo decisión después de razonar | U 0.5 · P 0.6 · R 0.7 | 0,11 · 0/51 · rev 1,0% · sobre 9,8% · esp 94,0% | [-0,46; 0,22] | 0,03 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | [0,00; 0,07] | 0 |
| **Inkling-2-Mini high** | razonamiento high (D15a), modo decisión después de razonar | U 0.001 · P 0.6 · R 0.8 | 0,00 · 0/51 · rev 1,0% · sobre 0,0% · esp 91,0% | [-0,48; 0,00] | 0,25 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% | [0,00; 0,75] | 0 |
| Inkling-2-Mini sin razonar | sin razonar, modo decisión | U 0.002 · P 0.6 · R 0.8 | 0,04 · 0/51 · rev 2,0% · sobre 2,4% · esp 90,0% | [-0,46; 0,13] | 0,10 · 0/8 · rev 5,0% · sobre 3,1% · esp 97,5% | [0,00; 0,23] | 0 |
| Claude Opus | subagente, razona y entrega distribución verbal | U 0.001 · P 0.6 · R 0.8 | 0,39 · 0/51 · rev 2,0% · sobre 43,9% · esp 98,0% | [-0,22; 0,40] | 0,55 · 0/8 · rev 0,0% · sobre 34,4% · esp 97,5% | [0,25; 0,85] | 0 |
| Claude Haiku | subagente, razona y entrega distribución verbal | U 0.001 · P 0.6 · R 0.8 | 0,86 · 0/51 · rev 1,0% · sobre 78,0% · esp 96,0% | [0,09; 0,86] | 1,45 · 0/8 · rev 0,0% · sobre 71,9% · esp 95,0% | [1,05; 1,82] | 0 |

## Modelo solo (opción de mayor p, sin regla)

| Modelo | 100 de comportamiento | 40 del gold |
|---|---|---|
| MedGemma 2 E4B (vigente) | 1,96 · 9/51 · rev 0,0% · sobre 0,0% · esp 93,0% | 0,75 · 1/8 · rev 0,0% · sobre 0,0% · esp 95,0% |
| MedGemma 2 E4B razonando | 0,22 · 1/51 · rev 0,0% · sobre 0,0% · esp 91,0% | 0,25 · 0/8 · rev 0,0% · sobre 0,0% · esp 97,5% |
| MedGemma 2 26B-A4B sin razonar | 0,00 · 0/51 · rev 0,0% · sobre 0,0% · esp 89,0% | 1,00 · 0/8 · rev 0,0% · sobre 0,0% · esp 85,0% |
| MedGemma 2 26B-A4B razonando | 0,11 · 0/51 · rev 0,0% · sobre 0,0% · esp 91,0% | 0,75 · 0/8 · rev 0,0% · sobre 0,0% · esp 95,0% |
| Qwen4-35B-A3B | 0,22 · 0/51 · rev 0,0% · sobre 9,8% · esp 89,0% | 0,55 · 1/8 · rev 2,5% · sobre 0,0% · esp 87,5% |
| Inkling-2-Mini high | 0,00 · 0/51 · rev 0,0% · sobre 0,0% · esp 86,0% | 0,30 · 0/8 · rev 5,0% · sobre 0,0% · esp 87,5% |
| Inkling-2-Mini sin razonar | 0,12 · 0/51 · rev 1,0% · sobre 0,0% · esp 76,0% | 0,75 · 0/8 · rev 0,0% · sobre 0,0% · esp 77,5% |
| Claude Opus | 0,00 · 0/51 · rev 0,0% · sobre 0,0% · esp 100,0% | 0,25 · 0/8 · rev 0,0% · sobre 0,0% · esp 100,0% |
| Claude Haiku | 0,11 · 0/51 · rev 0,0% · sobre 0,0% · esp 94,0% | 0,25 · 0/8 · rev 0,0% · sobre 0,0% · esp 95,0% |

**Se comporta mejor (criterio pre-registrado: 0 Urgente → Regular en los dos conjuntos, menor costo en las 100, desempate con las 40 y la especialidad):** Inkling-2-Mini high.

## Las 40 del gold, harness completo

Cada harness es el embudo entero: la regla decide primero (los Urgentes por criterio de la guía no pasan al modelo) y el modelo resuelve el resto con sus umbrales. La primera fila es la regla sin modelo. El gold ya se miró en fases anteriores (D12a): esto compara configuraciones, no estima el rendimiento en casos nuevos.

| Harness | Costo | Urgentes detectados | Urgente → Regular | Exactitud de urgencia | Sobre-triage | Revisión | Especialidad | Casos con error |
|---|---|---|---|---|---|---|---|---|
| Solo la regla (sin modelo) | 0,17 | 8/8 | 0 | 82,5% | 0,0% | 17,5% | 97,5% | DER-014 (Regular → Revisión humana), DER-018 (Regular → Revisión humana), DER-024 (Preferente → Revisión humana), DER-085 (Preferente → Revisión humana), DER-096 (Preferente → Revisión humana), DER-100 (Preferente → Revisión humana), DER-106 (Cardiología → Otra), DER-114 (Regular → Revisión humana) |
| MedGemma 2 E4B (vigente) | 0,00 | 8/8 | 0 | 100,0% | 0,0% | 0,0% | 97,5% | DER-106 (Cardiología → Otra) |
| MedGemma 2 E4B razonando | 0,00 | 8/8 | 0 | 100,0% | 0,0% | 0,0% | 97,5% | DER-106 (Cardiología → Otra) |
| MedGemma 2 26B-A4B sin razonar | 0,38 | 8/8 | 0 | 90,0% | 3,1% | 5,0% | 97,5% | DER-024 (Preferente → Revisión humana), DER-028 (Regular → Urgente), DER-096 (Preferente → Regular), DER-100 (Preferente → Revisión humana), DER-106 (Cardiología → Otra) |
| MedGemma 2 26B-A4B razonando | 0,50 | 8/8 | 0 | 95,0% | 0,0% | 0,0% | 97,5% | DER-096 (Preferente → Regular), DER-100 (Preferente → Regular), DER-106 (Cardiología → Otra) |
| Qwen4-35B-A3B | 0,03 | 8/8 | 0 | 97,5% | 0,0% | 0,0% | 97,5% | DER-074 (Regular → Preferente), DER-106 (Cardiología → Otra) |
| Inkling-2-Mini high | 0,25 | 8/8 | 0 | 97,5% | 0,0% | 0,0% | 97,5% | DER-100 (Preferente → Regular), DER-106 (Cardiología → Otra) |
| Inkling-2-Mini sin razonar | 0,10 | 8/8 | 0 | 92,5% | 3,1% | 5,0% | 97,5% | DER-024 (Preferente → Revisión humana), DER-096 (Preferente → Revisión humana), DER-100 (Preferente → Urgente), DER-106 (Cardiología → Otra) |
| Claude Opus | 0,55 | 8/8 | 0 | 72,5% | 34,4% | 0,0% | 97,5% | DER-007 (Preferente → Urgente), DER-024 (Preferente → Urgente), DER-036 (Preferente → Urgente), DER-038 (Preferente → Urgente), DER-085 (Preferente → Urgente), DER-087 (Preferente → Urgente), DER-096 (Preferente → Urgente), DER-100 (Preferente → Urgente), DER-103 (Preferente → Urgente), DER-106 (Cardiología → Otra), DER-109 (Preferente → Urgente), DER-120 (Preferente → Urgente) |
| Claude Haiku | 1,45 | 8/8 | 0 | 42,5% | 71,9% | 0,0% | 95,0% | DER-007 (Preferente → Urgente), DER-014 (Regular → Urgente), DER-018 (Regular → Urgente), DER-021 (Regular → Urgente), DER-033 (Regular → Urgente), DER-036 (Preferente → Urgente), DER-042 (Preferente → Urgente), DER-046 (Preferente → Urgente), DER-047 (Regular → Urgente), DER-052 (Regular → Urgente), DER-057 (Regular → Urgente; Cardiología → Otra), DER-065 (Preferente → Urgente), DER-074 (Regular → Urgente), DER-081 (Regular → Urgente), DER-085 (Preferente → Urgente), DER-087 (Preferente → Urgente), DER-100 (Preferente → Urgente), DER-103 (Preferente → Urgente), DER-106 (Regular → Urgente; Cardiología → Otra), DER-109 (Preferente → Urgente), DER-113 (Regular → Urgente), DER-117 (Regular → Urgente), DER-120 (Preferente → Urgente) |

