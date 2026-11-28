import { describe, expect, it } from "vitest";
import { FichaBuilder } from "./FichaBuilder.jsx";
import { FichasPanel } from "./FichasPanel.jsx";

describe("rede · ficha e painel", () => {
  it("a ficha e o painel são funções", () => {
    expect(typeof FichaBuilder).toBe("function");
    expect(typeof FichasPanel).toBe("function");
  });
});
