import { describe, expect, it } from "vitest";
import {
  ANAMNESE_STYLE,
  CARD_DOT_CLASSES,
  COLOR_CLASSES,
  SECAO_STYLE,
} from "./alertaSeveridadeStyle.js";

describe("rede · cores do alerta", () => {
  it("alimentar âmbar, princípio ativo roxo, medicamento azul e antecedente vermelho", () => {
    expect(SECAO_STYLE.alergias.color).toBe("amber");
    expect(SECAO_STYLE.alergiasPrincipioAtivo.color).toBe("purple");
    expect(SECAO_STYLE.medicamentos.color).toBe("blue");
    expect(SECAO_STYLE.antecedentes.color).toBe("red");
    expect(COLOR_CLASSES.amber).toBe(
      "border-amber-200 bg-amber-50 text-amber-800",
    );
    expect(COLOR_CLASSES.purple).toBe(
      "border-purple-200 bg-purple-50 text-purple-700",
    );
    expect(COLOR_CLASSES.blue).toBe("border-blue-200 bg-blue-50 text-blue-700");
    expect(COLOR_CLASSES.red).toBe("border-red-200 bg-red-50 text-red-700");
    expect(CARD_DOT_CLASSES.amber).toBe("bg-amber-500");
    expect(CARD_DOT_CLASSES.purple).toBe("bg-purple-500");
    expect(CARD_DOT_CLASSES.blue).toBe("bg-blue-500");
    expect(CARD_DOT_CLASSES.red).toBe("bg-red-500");
  });

  it("anamnese usa vermelho e o ícone de alerta", () => {
    expect(ANAMNESE_STYLE.color).toBe("red");
    expect(ANAMNESE_STYLE.Icon).toBeTruthy();
  });
});
