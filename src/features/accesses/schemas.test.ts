import { describe, expect, it } from "vitest";

import {
  accesoFormSchema,
  toAccesoFormInput,
  toAccesoFormValues,
} from "@/features/accesses/schemas";

const validValues = {
  nombre: "  Control   interno  ",
  enlace: "https://example.com/control",
  coordinacion: "  Subgerencia   de Gestión  ",
  etiquetas: ["  Finanzas ", "finanzas", "Operaciones"],
  roles_autorizados: ["Admin", "admin", "Usuario"],
  areas_autorizadas: ["Área   Central", "área central"],
};

describe("accesoFormSchema", () => {
  it("acepta enlaces HTTP y HTTPS", () => {
    expect(
      accesoFormSchema.safeParse({
        ...validValues,
        enlace: "http://intranet.local/control",
      }).success,
    ).toBe(true);
    expect(accesoFormSchema.safeParse(validValues).success).toBe(true);
  });

  it("rechaza protocolos peligrosos o enlaces sin esquema", () => {
    expect(
      accesoFormSchema.safeParse({
        ...validValues,
        enlace: "javascript:alert(1)",
      }).success,
    ).toBe(false);
    expect(
      accesoFormSchema.safeParse({
        ...validValues,
        enlace: "intranet.local/control",
      }).success,
    ).toBe(false);
  });

  it("rechaza más de 20 etiquetas únicas", () => {
    const result = accesoFormSchema.safeParse({
      ...validValues,
      etiquetas: Array.from({ length: 21 }, (_, index) => `etiqueta ${index}`),
    });

    expect(result.success).toBe(false);
  });

  it("no cuenta etiquetas duplicadas para el límite", () => {
    const result = accesoFormSchema.safeParse({
      ...validValues,
      etiquetas: [
        ...Array.from({ length: 20 }, (_, index) => `etiqueta ${index}`),
        "Etiqueta 0",
      ],
    });

    expect(result.success).toBe(true);
  });

  it("normaliza espacios antes de medir longitudes", () => {
    expect(
      accesoFormSchema.safeParse({
        ...validValues,
        nombre: `${" ".repeat(300)}${"a".repeat(160)}${" ".repeat(300)}`,
      }).success,
    ).toBe(true);
    expect(
      accesoFormSchema.safeParse({
        ...validValues,
        nombre: "a".repeat(161),
      }).success,
    ).toBe(false);
    expect(
      accesoFormSchema.safeParse({ ...validValues, nombre: "  a   b  " })
        .success,
    ).toBe(true);
  });

  it("normaliza Unicode y elimina caracteres invisibles", () => {
    const parsed = accesoFormSchema.parse({
      ...validValues,
      nombre: "Control\u200B interno",
      coordinacion: "Gestio\u0301n   Central",
    });

    expect(parsed.nombre).toBe("Control interno");
    expect(parsed.coordinacion).toBe("Gestión Central");
  });

  it("rechaza roles o áreas con valores vacíos", () => {
    expect(
      accesoFormSchema.safeParse({
        ...validValues,
        roles_autorizados: ["   "],
      }).success,
    ).toBe(false);
    expect(
      accesoFormSchema.safeParse({
        ...validValues,
        areas_autorizadas: [""],
      }).success,
    ).toBe(false);
  });
});

describe("toAccesoFormInput", () => {
  it("normaliza espacios y deduplica etiquetas, roles y áreas", () => {
    const parsed = accesoFormSchema.parse(validValues);

    expect(toAccesoFormInput(parsed, null)).toEqual({
      id: null,
      nombre: "Control interno",
      enlace: "https://example.com/control",
      coordinacion: "Subgerencia de Gestión",
      etiquetas: ["Finanzas", "Operaciones"],
      roles_autorizados: ["Admin", "Usuario"],
      areas_autorizadas: ["Área Central"],
    });
  });
});

describe("toAccesoFormValues", () => {
  it("normaliza valores heredados y los deduplica", () => {
    const values = toAccesoFormValues({
      id: "1",
      nombre: "  Control  ",
      enlace: "https://example.com",
      coordinacion: "  Gestión  ",
      etiquetas: ["Finanzas", "finanzas"],
      roles_autorizados: ["Admin", "admin"],
      areas_autorizadas: ["Área Central", "área central"],
      actualizado_at: null,
    });

    expect(values).toEqual({
      nombre: "Control",
      enlace: "https://example.com",
      coordinacion: "Gestión",
      etiquetas: ["Finanzas"],
      roles_autorizados: ["Admin"],
      areas_autorizadas: ["Área Central"],
    });
  });
});
