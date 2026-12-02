import { describe, expect, it } from "vitest";
import { toLocalInputDate } from "@/lib/handleDate";

describe("toLocalInputDate", () => {
  it("formatea el día local sin desplazarlo por la zona horaria", () => {
    // 23:30 local en Guatemala (UTC-6) ya es el día siguiente en UTC; el input
    // de fecha debe seguir mostrando el día local.
    const date = new Date(2026, 11, 2, 23, 30, 0);

    expect(toLocalInputDate(date)).toBe("2026-12-02");
  });

  it("rellena con ceros el mes y el día", () => {
    expect(toLocalInputDate(new Date(2026, 0, 5, 8, 0, 0))).toBe("2026-01-05");
  });
});
