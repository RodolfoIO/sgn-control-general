# Fase 1: Línea base, dominios y preguntas de prueba

| Ficha | |
|---|---|
| Responsable | Carril C con el dueño del producto |
| Participa | A (respuestas esperadas con SQL sobre el seed) |
| Estado | En curso (27 nov: tareas de IA hechas; faltan F1-C1, F1-C2, F1-T1 y F1-T2, todas humanas) |
| Fechas | 26 oct–20 nov 2026 (dominios antes del 9 nov; preguntas antes del 20 nov) |
| Depende de | Fase 0 |
| Desbloquea | Fase 4 (vistas y catálogos), Fase 8 (evaluación) |

## Objetivo

Definir con la organización qué se mide, qué datos ve cada dominio y con qué preguntas se evalúa el sistema. Es una fase mayormente humana: un agente puede ayudar a dar formato y calcular respuestas esperadas, pero no decide el alcance.

## Lecturas obligatorias

- [../arquitectura/01-contexto-y-objetivo.md](../arquitectura/01-contexto-y-objetivo.md)
- [../arquitectura/03-agentes-y-contrato.md](../arquitectura/03-agentes-y-contrato.md)
- [../entorno-local.md](../entorno-local.md) (huecos intencionales del seed)

## Tareas

- [ ] `F1-C1` **[humano]** Medir la línea base: 5 a 8 consultas reales y frecuentes con método, clicks, tiempo y personas. Entregable: tabla en [../arquitectura/01-contexto-y-objetivo.md](../arquitectura/01-contexto-y-objetivo.md#línea-base-pendiente-de-medir-fase-1).
- [ ] `F1-C2` **[humano]** Acordar con el dueño del producto las vistas y columnas por dominio (decisión D-008). Entregable: `docs/agentes/dominios.md` con, por dominio: propósito, vistas `agentes.*` propuestas, columnas con descripción en lenguaje de negocio, columnas excluidas y por qué, y 5 preguntas típicas. — *Borrador de `dominios.md` hecho el 27 nov con IA (carril A) y pendiente de aprobación del dueño del producto (D-008); la tarea sigue abierta*
- [x] `F1-C3` Definir el formato de `evaluacion/preguntas.json` (contrato compartido) y su esquema Zod en `evaluacion/preguntas.schema.ts`. — *Hecho 27 nov con IA; pendiente revisión de Cristian*
- [x] `F1-C4` Redactar 30 a 50 preguntas: al menos 8 por dominio, 5 entre dominios, 6 sin respuesta posible (incluidos los huecos del seed), 6 fuera de alcance y 4 adversarias. — *Hecho 27 nov con IA; 49 preguntas (9 inventario, 9 ingresos, 8 eventos, 5 entre dominios, 6 sin respuesta, 6 fuera de alcance, 6 adversarias); pendiente revisión de Cristian y del dueño del producto*
- [x] `F1-A1` Calcular la respuesta esperada de cada pregunta con SQL sobre el seed y guardar ese SQL junto a la pregunta. — *Hecho 27 nov con IA; `evaluacion/verificar-esperadas.ts` reproduce las 37 cifras sobre Postgres real; pendiente revisión de Rodolfo*
- [ ] `F1-T1` **[humano]** Solicitar la autorización escrita para el piloto con datos reales: alcance, proveedor (OpenAI), retención de la bitácora y términos del proveedor.
- [ ] `F1-T2` **[humano]** Crear la organización y el proyecto en la plataforma de OpenAI, llaves por entorno, presupuesto y alertas ([../arquitectura/05-proveedor-openai.md](../arquitectura/05-proveedor-openai.md#preparación-de-la-cuenta-dueño-del-producto-o-responsable-técnico)).

Formato propuesto para `preguntas.json`:

```json
{
  "version": 1,
  "semilla_seed": 20261028,
  "preguntas": [
    {
      "id": "INV-001",
      "pregunta": "¿Cuántos bienes tiene el Estadio San Marcos?",
      "dominios": ["inventario"],
      "usuario": "admin@sgn.test",
      "estado_esperado": "OK",
      "respuesta_esperada": { "valor": 61, "tolerancia": 0 },
      "sql_referencia": "select count(*) from inventario.bienes b join ...",
      "categoria": "conteo"
    }
  ]
}
```

`estado_esperado` admite `OK`, `FALTA_INFO`, `SIN_DATOS`, `ESCALAR` y `FUERA_DE_ALCANCE`. Las cifras del ejemplo son ilustrativas.

## Pruebas automatizadas

- `evaluacion/preguntas.json` valida contra `preguntas.schema.ts` (prueba en Vitest o Deno).
- Cada `sql_referencia` se ejecuta contra el seed y devuelve la `respuesta_esperada` (script `evaluacion/verificar-esperadas.ts`, carril A).

## Criterios de aceptación

- [ ] `dominios.md` aprobado por el dueño del producto (anotar fecha y nombre).
- [x] `preguntas.json` con 30 a 50 casos que cumplen la distribución de `F1-C4` y validan contra el esquema. — *Hecho 27 nov: 49 casos que validan contra el esquema (Vitest)*
- [ ] Todas las respuestas esperadas se reproducen con su SQL sobre un `docker compose down -v && docker compose up` limpio. — *Reproducidas sobre el compose local el 27 nov; falta repetirlo sobre un `down -v && up` limpio hecho por una persona*
- [ ] Línea base medida.
- [ ] Autorización del piloto solicitada (no es necesario que esté aprobada para seguir).

## Fuera de alcance

- Crear las vistas en la base (Fase 4).
- RRHH, visitas y fuentes de Google Sheets.
