// Agente de dominio Inventario (tarea F4-B4, [núcleo]). Es la PLANTILLA para Ingresos (F4-A5)
// y Eventos (F4-C1): toda la lógica vive en `agents/comun/agente-dominio.ts`; un dominio solo
// aporta su `prompt.md` (regenerar `prompt.ts` con agents/generar_prompts.ts) y esta línea.

import { crearAgenteDominio } from "../comun/agente-dominio.ts";
import { PROMPT_DOMINIO_INVENTARIO } from "./prompt.ts";

export const agenteInventario = crearAgenteDominio("inventario", PROMPT_DOMINIO_INVENTARIO);
