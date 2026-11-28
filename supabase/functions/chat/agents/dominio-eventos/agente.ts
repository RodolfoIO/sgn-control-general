// Agente de dominio Eventos (tarea F4-C1). Misma firma y plantilla que Inventario: toda la
// lógica vive en `agents/comun/agente-dominio.ts`; este dominio solo aporta su `prompt.md`
// (regenerar `prompt.ts` con agents/generar_prompts.ts).

import { crearAgenteDominio } from "../comun/agente-dominio.ts";
import { PROMPT_DOMINIO_EVENTOS } from "./prompt.ts";

export const agenteEventos = crearAgenteDominio("eventos", PROMPT_DOMINIO_EVENTOS);
