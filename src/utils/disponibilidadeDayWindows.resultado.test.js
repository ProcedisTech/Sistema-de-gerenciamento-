import { describe, expect, it } from "vitest";
import { getDayWindowsForIso } from "./disponibilidadeDayWindows";

describe("getDayWindowsForIso", () => {
  it("sem data ou sem grade devolve janela vazia", () => {
    const grade = [
      { diaSemana: 1, horaInicio: "09:00", horaFim: "12:00", ativo: true },
    ];
    expect(getDayWindowsForIso("", grade)).toEqual([]);
    expect(getDayWindowsForIso("2026-09-21", null)).toEqual([]);
    expect(getDayWindowsForIso("2026-09-21", [])).toEqual([]);
  });
});
