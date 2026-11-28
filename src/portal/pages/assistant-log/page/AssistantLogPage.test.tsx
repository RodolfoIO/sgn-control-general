import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/supabase/client", () => ({
  supabase: { rpc, auth: { getSession: vi.fn() } },
}));

import { AdministrationRoute } from "@/auth/AdministrationRoute";
import { mapDetalle } from "@/mappers/agents/bitacora.mapper";
import { useAuthStore, type AuthUser } from "@/store/auth.store";
import AssistantLogPage from "./AssistantLogPage";

const consulta = {
  trace_id: "3102fb79-9782-4bca-8049-b5feeea2a77c",
  inicio: "2026-11-28T06:01:38Z",
  duracion_ms: 214,
  usuario_nombre: "Persona de Prueba",
  usuario_correo: "persona@sgn.test",
  pregunta: "¿Cuántos bienes hay?",
  estado: "OK",
  pasos: 2,
  tokens_entrada: 30,
  tokens_salida: 12,
  proveedores: ["fake"],
  util: false,
  comentario: "No coincide",
  valoraciones: 1,
};

const listado = (consultas = [consulta]) => ({
  resumen: {
    total: consultas.length,
    utiles: 0,
    no_utiles: consultas.length,
    p50_ms: 214,
    p95_ms: 1500,
    tokens_entrada: 30,
    tokens_salida: 12,
    usd_estimado: null,
    por_estado: consultas.length ? { OK: consultas.length } : {},
  },
  consultas,
});

const paso = (id: number, agente: string, extra: Record<string, unknown> = {}) => ({
  id,
  agente,
  proveedor: "fake",
  modelo: "gpt-6.1-sol",
  esfuerzo: null,
  inicio: consulta.inicio,
  duracion_ms: 10,
  estado: "OK",
  entrada: "{}",
  salida: "{}",
  herramientas: null,
  tokens_entrada: 1,
  tokens_cache: 0,
  tokens_salida: 1,
  tokens_razonamiento: 0,
  error: null,
  ...extra,
});

const pasos = [
  paso(1, "dominio_inventario", { herramientas: { sql: "select count(*) from agentes.inventario_bienes", filas: 1 } }),
  paso(2, "comunicacion_salida", { salida: '{"respuesta":"Hay 800 bienes."}' }),
];

const renderizar = () => {
  const cliente = new QueryClient();
  const usuario = userEvent.setup();
  render(
    <QueryClientProvider client={cliente}>
      <AssistantLogPage />
    </QueryClientProvider>,
  );
  return usuario;
};

beforeEach(() => {
  rpc.mockReset();
  rpc.mockImplementation((nombre: string) =>
    Promise.resolve({ data: nombre === "agentes_bitacora_detalle" ? pasos : listado(), error: null }),
  );
});

describe("AssistantLogPage", () => {
  it("muestra el resumen, la consulta y avisa que el proveedor es simulado", async () => {
    renderizar();
    const fila = await screen.findByTestId("bitacora-fila");
    expect(within(fila).getByText("¿Cuántos bienes hay?")).toBeInTheDocument();
    expect(within(fila).getByText("Persona de Prueba")).toBeInTheDocument();
    expect(within(fila).getByRole("img", { name: "No útil" })).toBeInTheDocument();
    expect(screen.getByTestId("bitacora-total")).toHaveTextContent("1");
    expect(screen.getByTestId("bitacora-costo")).toHaveTextContent("Sin gasto");
    expect(screen.getByTestId("bitacora-aviso-simulado")).toBeInTheDocument();
  });

  it("abre el detalle con la respuesta, la valoración y el SQL ejecutado", async () => {
    const usuario = renderizar();
    await usuario.click(await screen.findByRole("button", { name: /Ver detalle/ }));

    const detalle = await screen.findByTestId("bitacora-detalle");
    expect(await within(detalle).findByTestId("bitacora-respuesta")).toHaveTextContent("Hay 800 bienes.");
    expect(within(detalle).getByText("select count(*) from agentes.inventario_bienes")).toBeInTheDocument();
    expect(within(detalle).getByText("No útil: No coincide")).toBeInTheDocument();
    expect(within(detalle).getAllByTestId("bitacora-paso")).toHaveLength(2);
    expect(rpc).toHaveBeenCalledWith("agentes_bitacora_detalle", { p_trace_id: consulta.trace_id });
  });

  it("envía los filtros a la base, con el día final incluido", async () => {
    const usuario = renderizar();
    await screen.findByTestId("bitacora-fila");

    await usuario.type(screen.getByLabelText("Desde"), "2026-11-01");
    await usuario.type(screen.getByLabelText("Hasta"), "2026-11-30");
    await usuario.selectOptions(screen.getByLabelText("Resultado"), "ESCALAR");
    await usuario.selectOptions(screen.getByLabelText("Valoración"), "no_util");
    await usuario.type(screen.getByLabelText("Buscar"), "  bienes ");
    await usuario.click(screen.getByRole("button", { name: "Filtrar" }));

    await vi.waitFor(() =>
      expect(rpc).toHaveBeenLastCalledWith("agentes_bitacora_consultas", {
        p_desde: new Date("2026-11-01T00:00:00").toISOString(),
        p_hasta: new Date("2026-12-01T00:00:00").toISOString(),
        p_estado: "ESCALAR",
        p_texto: "bienes",
        p_valoracion: "no_util",
        p_limite: 20,
        p_desplazamiento: 0,
      }),
    );
  });

  it("indica cuando no hay consultas", async () => {
    rpc.mockResolvedValue({ data: listado([]), error: null });
    renderizar();
    expect(await screen.findByTestId("bitacora-vacia")).toBeInTheDocument();
  });

  it("explica la falta de permiso que responde la base", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "42501" } });
    renderizar();
    expect(await screen.findByRole("alert")).toHaveTextContent("Solo administración puede consultar la bitácora.");
  });
});

describe("mapDetalle", () => {
  it("toma el motivo del corte e ignora salidas recortadas", () => {
    const detalle = mapDetalle([
      paso(1, "analista", { salida: '{"respuesta":"recort…' }),
      paso(2, "flujo", { salida: '{"motivo":"verificador: cifras no encontradas"}', herramientas: "otra cosa" }),
    ]);
    expect(detalle.respuesta).toBeNull();
    expect(detalle.motivo).toBe("verificador: cifras no encontradas");
    expect(detalle.pasos[1].consulta).toBeNull();
  });
});

describe("mapDetalle: verificador de cifras", () => {
  it("marca el paso que rechazó las cifras aunque su estado sea OK", () => {
    const detalle = mapDetalle([
      paso(1, "verificador", { salida: '{"verificacion":{"ok":false,"no_encontradas":[135]}}' }),
      paso(2, "verificador", { salida: '{"verificacion":{"ok":true,"no_encontradas":[]}}' }),
    ]);
    expect(detalle.pasos.map((p) => p.cifrasRechazadas)).toEqual([true, false]);
  });
});

describe("AdministrationRoute", () => {
  const entrarComo = (rol: string) => {
    useAuthStore.setState({ user: { rol } as AuthUser });
    render(<AdministrationRoute><p>contenido reservado</p></AdministrationRoute>);
  };

  it.each(["heroe", "admin", " Admin "])("deja pasar a %s", (rol) => {
    entrarComo(rol);
    expect(screen.getByText("contenido reservado")).toBeInTheDocument();
  });

  it.each(["tecnico", "director regional"])("bloquea a %s", (rol) => {
    entrarComo(rol);
    expect(screen.getByRole("heading", { name: "Acceso denegado" })).toBeInTheDocument();
    expect(screen.queryByText("contenido reservado")).not.toBeInTheDocument();
  });
});
