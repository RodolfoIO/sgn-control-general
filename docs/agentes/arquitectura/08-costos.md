# 8. Costos

Supuestos de volumen y tokens, precios de OpenAI, costo por configuración de modelos y cómo mantenerlo bajo. **Precios verificados el 2 de noviembre de 2026** en <https://developers.openai.com/api/docs/pricing>; reverificar antes de comprometer presupuesto.

## Supuestos

- Equipo de 3 personas, duración del curso.
- ~4,000 consultas en total: ~1,000 de evaluación (50 preguntas × ~20 corridas), ~2,700 de pruebas manuales con el modelo real y ~300 a 500 de demo y piloto. Las pruebas automáticas usan el proveedor falso y no cuestan.
- Tokens por consulta (estimados; se miden en la Fase 2 y se corrigen en la Fase 8):

| Paso | Modelo | Entrada / salida (tokens) |
|---|---|---|
| Comunicación (entrada) | `gpt-6-luna` | 1,500 / 300 |
| Orquestador | `gpt-6-luna` | 2,500 / 300 |
| Dominio (SQL) | `gpt-6.1-sol` | 4,000 / 400 |
| Analista | `gpt-6.1-sol` | 3,000 / 500 |
| Comunicación (respuesta) | `gpt-6-luna` | 1,000 / 300 |

Los tokens de razonamiento se cobran como salida y aparecen en `usage.output_tokens_details.reasoning_tokens`. Para contenerlos: `effort: "none"` en comunicación y orquestador, `medium` en dominio y `low` en analista. El margen del 30% cubre razonamiento y reintentos.

## Precios de referencia (por millón de tokens)

| Modelo | Entrada | Entrada en caché | Salida | Uso en el proyecto |
|---|---|---|---|---|
| `gpt-6-luna` | $0.10 | $0.01 | $0.50 | Comunicación y orquestador |
| `gpt-6.1-terra` | $1.00 | $0.05 | $5.00 | Alternativa para dominio y analista |
| `gpt-6.1-sol` | $2.00 | $0.10 | $10.00 | Dominio y analista |
| `gpt-6-astra` | $10.00 | $1.00 | $50.00 | Referencia, no se usa |

Batch API: 50% de descuento en entrada y salida. La API no tiene capa gratuita permanente.

## Costo por configuración (sin contar caché)

| Configuración | Por consulta (base) | Con margen 30% | ~4,000 consultas | Por persona |
|---|---|---|---|---|
| **Luna en comunicación y orquestador, Sol en dominio y analista** (inicial) | ~$0.024 | ~$0.031 | ~$125 | ~$42 |
| Luna en todo excepto Sol en dominio | ~$0.014 | ~$0.018 | ~$70 | ~$23 |
| Luna en comunicación y orquestador, Terra en dominio y analista | ~$0.012 | ~$0.016 | ~$65 | ~$22 |
| Luna en todo | ~$0.002 | ~$0.003 | ~$11 | ~$4 |

Cálculo de la configuración inicial: comunicación $0.0003 + orquestador $0.0004 + dominio $0.012 + analista $0.011 + respuesta $0.00025 ≈ $0.024. La caché de prompts reduce la entrada repetida (catálogo y prompts) hasta 20 veces en Sol 6.1, así que el costo real debería quedar por debajo.

Comparación con la versión anterior (API de Claude, Haiku 5.5 y Sonnet 5.5): ~$120 en la configuración mixta. **El cambio a OpenAI es neutral en costo**; la diferencia está dentro del margen de error de los supuestos.

## Costo por arquitectura (configuración inicial, ~4,000 consultas)

| Concepto | A: OpenAI + propio | A': Azure OpenAI | B: Agents SDK | C: AgentKit |
|---|---|---|---|---|
| Tokens | ~$125 | Según precios de Azure | ~$145 a $180 (estimado: el bucle del SDK suele consumir más tokens; no medido) | Tokens más herramientas hospedadas |
| Gobernanza | Filtros propios (incluidos) | Filtros de contenido incluidos | *Guardrails* del SDK (llamadas extra al modelo) | De la plataforma |
| Cómputo | $0 (Edge Function y entorno local) | $0 | $0 | Según la plataforma |
| Total estimado | ~$125 | A confirmar | ~$145 a $180 | A confirmar |

Solo la fila de tokens de A se deriva de los supuestos; el resto son estimaciones a validar.

## Proyección según volumen (con margen)

| Escenario | Consultas | Luna + Sol | Luna + Terra | Todo Luna |
|---|---|---|---|---|
| Prototipo y demo | 3,000 | ~$93 | ~$49 | ~$8 |
| Piloto con usuarios reales | 10,000 | ~$310 | ~$160 | ~$27 |
| Uso intenso | 30,000 | ~$935 | ~$485 | ~$82 |

## Cargos a evitar

- Bases vectoriales o búsqueda gestionada: el catálogo de esquemas cabe en el prompt.
- Llamadas al modelo en CI o en Playwright: siempre proveedor falso.
- Almacenamiento de estado en OpenAI: `store: false`.
- Herramientas hospedadas de OpenAI (búsqueda web, archivos, intérprete de código): no son necesarias y se cobran aparte.

## Cómo reducir costos

1. Desarrollar con el proveedor falso; usar el modelo real solo para validar prompts, evaluar y demostrar.
2. Limitar filas que llegan al analista y `max_output_tokens` por agente.
3. Ordenar los prompts para la caché (lo estable primero) y medir `cached_tokens` en la bitácora.
4. Batch API para corridas de evaluación masivas (50% de descuento).
5. Presupuesto del proyecto y alertas en la plataforma de OpenAI desde el primer día (avisos a $30 y $100).
6. Consultar si la universidad u OpenAI ofrecen créditos para estudiantes o investigación.

**Presupuesto sugerido:** techo de $150 para el proyecto con la configuración inicial.
