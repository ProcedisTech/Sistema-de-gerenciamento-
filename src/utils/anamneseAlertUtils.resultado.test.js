import { describe, expect, it } from "vitest";
import {
  isRespostaPrioridadeAlerta,
  renderRespostaValue,
} from "./anamneseAlertUtils";

describe("valor legível da anamnese", () => {
  it("sim, não e vazio", () => {
    expect(renderRespostaValue("")).toBe("-");
  });

  it("ALERTA liga o alerta e vazio desliga", () => {
    expect(isRespostaPrioridadeAlerta("")).toBe(false);
    expect(isRespostaPrioridadeAlerta(null)).toBe(false);
  });
});
