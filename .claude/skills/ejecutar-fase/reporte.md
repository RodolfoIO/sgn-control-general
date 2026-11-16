# Plantillas de reporte

## Reporte final (en la conversación)

```markdown
## Fase <N> · <carril o tarea> · rama `<rama>`

**Resultado:** <terminado | terminado parcialmente | bloqueado> — <una frase>

### Tareas
| Tarea | Estado | Commits | Notas |
|---|---|---|---|
| F<N>-<X><n> | hecha / pendiente persona / bloqueada | `abc1234` | ... |

### Pruebas
| Capa | Comando | Resultado |
|---|---|---|
| pgTAP | `npm run test:db` | 12/12 |
| Deno | `npm run test:functions` | 34/34 |
| Vitest | `npm run test` | 8/8 |
| Playwright | `npm run test:e2e` | 5/5 (reporte en playwright-report/) |

### Validación
- Lint y build: ...
- Seguridad: ...
- Revisión independiente: <n> hallazgos, <n> corregidos, <n> descartados (por qué)

### Criterios de aceptación
- [x] ... (evidencia)
- [ ] ... (no verificable por el agente: lo verifica <carril/persona>)

### Pendiente para una persona
- Tareas [núcleo] o [humano]: ...
- Completar en `uso-ia.md`: "Qué se modificó a mano" y "Revisó".

### Siguiente paso sugerido
...
```

## Descripción del PR

```markdown
## Qué cambia
<comportamiento nuevo, en 2 a 4 frases>

Tareas: F<N>-<X><n>, ...
Fase: docs/agentes/fases/fase-<NN>-*.md

## Configuración requerida
<migraciones nuevas, variables, permisos; "ninguna" si aplica>

## Evidencia
- [ ] `npm run lint` y `npm run build`
- [ ] `npm run test:all` (resultados)
- [ ] Criterios de aceptación verificados (lista)
- [ ] Capturas de UI (si aplica)

## Uso de IA
<herramienta, tipo de uso, qué se revisó a mano> — registrado en docs/agentes/uso-ia.md

Revisor de otro carril: <A|B|C>
```
