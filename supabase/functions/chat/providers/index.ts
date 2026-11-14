// Fábrica del proveedor. Único lugar que decide entre `fake` y `openai`.

import { type LectorEntorno, nombreProveedor } from "../config.ts";
import { crearProveedorFake } from "./fake.ts";
import { crearProveedorOpenAI } from "./openai.ts";
import type { LLMProvider } from "./types.ts";

export function crearProveedor(env: LectorEntorno): LLMProvider {
  if (nombreProveedor(env) === "openai") {
    const apiKey = env("OPENAI_API_KEY");
    if (!apiKey) {
      throw new Error("LLM_PROVIDER=openai requiere OPENAI_API_KEY (en .env.docker o secrets)");
    }
    return crearProveedorOpenAI({ apiKey });
  }
  return crearProveedorFake();
}
