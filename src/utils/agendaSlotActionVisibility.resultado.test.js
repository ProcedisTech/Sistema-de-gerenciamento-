import { describe, expect, it } from "vitest";
import { getAgendaSlotActionVisibility } from "./agendaSlotActionVisibility";

describe("visibilidade do slot", () => {
  it("confirmado mostra anamnese", () => {
    const visivel = getAgendaSlotActionVisibility("confirmado");
    expect(visivel.showAnamnese).toBe(true);
  });

  it("bloqueio confirmado pede remover o bloqueio", () => {
    const visivel = getAgendaSlotActionVisibility("confirmado", {
      tipo: "bloqueio",
    });
    expect(visivel.showRemoverBloqueio).toBe(true);
  });
});
