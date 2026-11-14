# Escenarios del proveedor falso

`escenarios.json` define respuestas deterministas por pregunta para que las pruebas (Deno y
Playwright) recorran el flujo completo sin llamar a OpenAI. Lo mantienen B (formato) y C (contenido,
tareas `F3-C1` y `F4-C2`).

## Formato

```json
{
  "version": 1,
  "escenarios": [
    {
      "pregunta": "¿Cuántos bienes tiene el Estadio San Marcos?",
      "descripcion": "Texto libre para quien lee",
      "respuestas": {
        "comunicacion_entrada": {
          "estado": "OK",
          "datos": { "en_alcance": true, "motivo": "...", "pregunta_normalizada": "..." },
          "mensaje": "...",
          "faltante": null
        },
        "orquestador": {
          "estado": "OK",
          "datos": { "dominios": ["inventario"], "requiere_analisis": true },
          "mensaje": "...",
          "faltante": null
        },
        "dominio_inventario": {
          "estado": "OK",
          "datos": { "sql": "select ...", "vistas": ["agentes.inventario_bienes"] },
          "mensaje": "...",
          "faltante": null
        },
        "analista": {
          "estado": "OK",
          "datos": { "respuesta": "...", "cifras_usadas": [143] },
          "mensaje": "...",
          "faltante": null
        },
        "comunicacion_salida": {
          "estado": "OK",
          "datos": { "respuesta_formateada": "..." },
          "mensaje": "...",
          "faltante": null
        }
      },
      "demoras_ms": { "dominio_inventario": 200 }
    }
  ]
}
```

Reglas:

- **Coincidencia:** la `pregunta` se compara normalizada (sin espacios extra, minúsculas, NFC) con
  la pregunta del usuario.
- **Llaves de `respuestas`:** el nombre del agente (`eco`, `comunicacion_entrada`, `orquestador`,
  `dominio_<dominio>`, `analista`, `comunicacion_salida`). Un agente sin respuesta definida usa la
  respuesta genérica.
- **Secuencias:** si el valor es una lista, la llamada _n_ de ese agente para esa pregunta devuelve
  el elemento _n_ y el último se repite. Sirve para probar reintentos (primera salida inválida,
  segunda válida) o la regeneración del analista.
- **Fallos simulados:** un elemento
  `{ "__error__": "salida_invalida" | "negativa" | "incompleta" | "http" | "timeout" }` hace que la
  llamada falle con ese tipo.
- **Validación:** cada salida se valida con el esquema del agente (`contract.ts`). Una salida que no
  lo cumple se trata como `salida_invalida`, igual que con el modelo real.
- **Tokens:** se simulan (≈ caracteres / 4) para que la bitácora y el cálculo de costo se prueben
  igual.
- **SQL:** el SQL de `dominio_*` pasa por el validador real y, en el compose, por la RPC real con
  RLS. Debe usar vistas del catálogo.
