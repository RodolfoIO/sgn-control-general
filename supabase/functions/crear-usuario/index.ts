import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const allowedOrigins = new Set([
  "https://sgn-control-general.netlify.app",
  "http://127.0.0.1:5173",
  "http://localhost:5173",
]);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/i;
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type Payload = {
  email?: unknown;
  password?: unknown;
  rol_id?: unknown;
  area_id?: unknown;
};

const bearerToken = (request: Request) => {
  const [scheme, token] = (request.headers.get("authorization") ?? "")
    .trim()
    .split(/\s+/);
  return scheme?.toLowerCase() === "bearer" && token ? token : null;
};

const corsHeaders = (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": allowedOrigins.has(origin)
      ? origin
      : "https://sgn-control-general.netlify.app",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
};

const json = (
  request: Request,
  body: Record<string, unknown>,
  status = 200,
) =>
  Response.json(body, {
    status,
    headers: corsHeaders(request),
  });

const isAdministrator = (role: string | null | undefined) =>
  ["admin", "heroe"].includes(
    (role ?? "").trim().toLocaleLowerCase("es"),
  );

const parsePayload = async (request: Request) => {
  const payload = (await request.json()) as Payload;
  if (
    typeof payload.email !== "string" ||
    !emailPattern.test(payload.email) ||
    typeof payload.password !== "string" ||
    payload.password.length < 6 ||
    typeof payload.rol_id !== "string" ||
    !uuidPattern.test(payload.rol_id) ||
    typeof payload.area_id !== "string" ||
    !uuidPattern.test(payload.area_id)
  ) {
    return null;
  }

  return {
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    rol_id: payload.rol_id,
    area_id: payload.area_id,
  };
};

const handler = async (request: Request) => {
  const token = bearerToken(request);
  if (!token) {
    return json(request, { error: "No fue posible validar la sesión." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json(
      request,
      { error: "La función no está configurada correctamente." },
      500,
    );
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false },
    global: {
      headers: { Authorization: `Bearer ${token}` },
    },
  });
  const { data: authData, error: authError } =
    await userClient.auth.getUser(token);
  if (authError || !authData.user) {
    return json(request, { error: "No fue posible validar la sesión." }, 401);
  }

  const { data: profile, error: profileError } = await userClient
    .from("vw_perfil")
    .select("rol")
    .eq("user_id", authData.user.id)
    .maybeSingle();
  if (profileError || !isAdministrator(profile?.rol)) {
    return json(
      request,
      { error: "No tiene permiso para administrar usuarios." },
      403,
    );
  }

  let payload: Awaited<ReturnType<typeof parsePayload>>;
  try {
    payload = await parsePayload(request);
  } catch {
    return json(request, { error: "La solicitud no es válida." }, 400);
  }
  if (!payload) {
    return json(
      request,
      {
        error:
          "Correo, contraseña, rol y área son obligatorios y deben ser válidos.",
      },
      400,
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
  const { data, error } = await adminClient.auth.admin.createUser({
    email: payload.email,
    password: payload.password,
    email_confirm: true,
    user_metadata: {
      rol_id: payload.rol_id,
      area_id: payload.area_id,
    },
  });
  if (error) {
    return json(request, { error: error.message }, 400);
  }

  return json(request, { success: true, user: data.user });
};

export default {
  fetch: (request: Request) => {
    if (request.method === "OPTIONS") {
      return new Response("ok", { headers: corsHeaders(request) });
    }
    if (request.method !== "POST") {
      return json(request, { error: "Método no permitido." }, 405);
    }
    return handler(request);
  },
};
