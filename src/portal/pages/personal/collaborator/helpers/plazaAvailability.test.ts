import { describe, expect, it } from "vitest";
import type { PlazaDisponibleFecha } from "@/interfaces/personal/jobPositionEmpoyee";
import { getPlazaOptionLabel } from "./plazaAvailability";

const basePlaza: PlazaDisponibleFecha = {
  id: "plaza-1",
  puesto: "Administrador de instalación",
  instalacion: "Palacio de los Deportes",
  instalacion_id: "instalacion-1",
  es_regional: false,
  es_activo: true,
  disponible: true,
  ocupante_id: null,
  ocupante_nombres: null,
  ocupante_apellidos: null,
  ocupante_fecha_inicio: null,
  proximo_ocupante_id: null,
  proximo_ocupante_nombres: null,
  proximo_ocupante_apellidos: null,
  proxima_fecha_inicio: null,
};

describe("getPlazaOptionLabel", () => {
  it("muestra solo el puesto cuando la plaza está libre y sin próxima ocupación", () => {
    expect(getPlazaOptionLabel(basePlaza)).toBe(
      "Administrador de instalación",
    );
  });

  it("indica la próxima ocupación cuando la plaza está libre hoy", () => {
    const label = getPlazaOptionLabel({
      ...basePlaza,
      proxima_fecha_inicio: "2026-12-15",
    });

    expect(label).toContain("próxima ocupación");
    expect(label).toContain("diciembre");
  });

  it("identifica al ocupante de una plaza no disponible", () => {
    const label = getPlazaOptionLabel({
      ...basePlaza,
      disponible: false,
      ocupante_nombres: "Ana María",
      ocupante_apellidos: "López",
    });

    expect(label).toBe(
      "Administrador de instalación · ocupada por Ana María López",
    );
  });

  it("marca la plaza como ocupada aunque no se conozca el ocupante", () => {
    expect(
      getPlazaOptionLabel({
        ...basePlaza,
        disponible: false,
      }),
    ).toBe("Administrador de instalación · ocupada");
  });
});
