import { describe, expect, it } from "vitest";
import { mapAgendaDtoToDashboardRow } from "./agendaDashboardMapping";

const base = {
  id: "ag-1",
  dataAgendamento: "2026-10-20",
  horaInicio: "09:00:00",
  horaFim: "10:00:00",
};

describe("mapAgendaDtoToDashboardRow: profissional original", () => {
  it.each([
    [undefined, ""],
    [null, ""],
    ["", ""],
    ["ru-orig", "ru-orig"],
    [0, "0"],
    [42, "42"],
    ["  espaco ", "  espaco "],
    [false, "false"],
  ])("roleUserId original %j vira %j", (entrada, esperado) => {
    const linha = mapAgendaDtoToDashboardRow({
      ...base,
      profissionalOriginalRoleUserId: entrada,
    });
    expect(linha.profissionalOriginalRoleUserId).toBe(esperado);
  });

  it("nao mistura com o profissional atual nem com o nome original", () => {
    const linha = mapAgendaDtoToDashboardRow({
      ...base,
      profissionalRoleUserId: 7,
      roleUserId: 9,
      profissionalOriginalRoleUserId: 3,
      profissionalOriginalNome: "Dra. Ana",
    });
    expect(linha.profissionalOriginalRoleUserId).toBe("3");
    expect(linha.profissionalRoleUserId).toBe("7");
    expect(linha.profissionalOriginalNome).toBe("Dra. Ana");
  });

  it("sem id devolve nulo", () => {
    expect(
      mapAgendaDtoToDashboardRow({ profissionalOriginalRoleUserId: "x" }),
    ).toBeNull();
  });
});
