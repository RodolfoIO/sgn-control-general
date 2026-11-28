// Agente de dominio Ingresos (tarea F4-A5). Misma firma y plantilla que Inventario: toda la
// lógica vive en `agents/comun/agente-dominio.ts`; este dominio solo aporta su `prompt.md`
// (regenerar `prompt.ts` con agents/generar_prompts.ts).

import { crearAgenteDominio } from "../comun/agente-dominio.ts";
import { PROMPT_DOMINIO_INGRESOS } from "./prompt.ts";

export const agenteIngresos = crearAgenteDominio("ingresos", PROMPT_DOMINIO_INGRESOS);
