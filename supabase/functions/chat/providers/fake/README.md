# Escenarios del proveedor falso

`escenarios.json` define respuestas deterministas por pregunta para que las pruebas (Deno y
Playwright) recorran el flujo completo sin llamar a OpenAI. Lo mantienen B (formato) y C (contenido,
tareas `F3-C1` y `F4-C2`).

## Formato

El archivo sigue `archivoEscenariosFakeSchema` de `contract.ts` (congelado en F2-T1, con las
extensiones opcionales de D-013). Si no lo cumple, el módulo `providers/fake.ts` falla al cargar y
`contract_test.ts` lo detecta.

```json
{
  "version": 1,
  "escenarios": [
    {
      "id": "bienes-estadio-san-marcos",
      "pregunta": "¿Cuántos bienes tiene el Estadio San Marcos?",
      "descripcion": "Texto libre para quien lee",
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
      "dominios": {
        "inventario": {
          "estado": "OK",
          "datos": { "sql": "select ...", "vistas": ["agentes.inventario_bienes"] },
          "mensaje": "...",
          "faltante": null
        }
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
      },
      "demoras_ms": { "dominio_inventario": 200 }
    }
  ]
}
```

Reglas:

- **`id`:** único y estable; sirve para referirse al caso desde Playwright y la evaluación.
- **Coincidencia:** la `pregunta` se compara normalizada (sin espacios extra, minúsculas, NFC) con
  la pregunta del usuario.
- **Un campo por agente:** `eco`, `comunicacion_entrada`, `orquestador`, `dominios.<dominio>`,
  `analista` y `comunicacion_salida`. Cada uno es un sobre completo y se valida con el esquema del
  agente al cargar el archivo. Un agente sin respuesta definida usa la respuesta genérica.
- **Secuencias (extensión, opcional):** `secuencias.<agente>` es una lista de sobres; la llamada _n_
  de ese agente para esa pregunta devuelve el elemento _n_ y el último se repite. Las llaves usan el
  nombre del agente en el flujo (`analista`, `dominio_inventario`, ...). Si existe, manda sobre el
  campo simple. Sirve para probar la regeneración del analista. El campo simple se deja con el
  primer elemento para que el escenario siga siendo válido sin la extensión.
- **Demoras (extensión, opcional):** `demoras_ms.<agente>` simula latencia (pruebas de paralelismo).
- **Fallos simulados:** solo en dobles escritos en código (pruebas Deno), con la forma interna
  `Escenario` de `providers/fake.ts`: un elemento
  `{ "__error__": "salida_invalida" | "negativa" | "incompleta" | "http" | "timeout" }` hace que la
  llamada falle con ese tipo. El archivo compartido no los admite.
- **Validación:** cada salida se valida con el esquema del agente (`contract.ts`). Una salida que no
  lo cumple se trata como `salida_invalida`, igual que con el modelo real.
- **Tokens:** se simulan (≈ caracteres / 4) para que la bitácora y el cálculo de costo se prueben
  igual.
- **SQL:** el SQL de `dominios.*` pasa por el validador real y, en el compose, por la RPC real con
  RLS. Debe usar vistas del catálogo.
