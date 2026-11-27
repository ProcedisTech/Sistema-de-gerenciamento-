import { describe, expect, it } from "vitest";
import { maskCPF as mascaraDoBarril } from "./index.js";
import { maskCPF as mascaraDoModulo } from "./formatters.js";

describe("barril de formatadores", () => {
  it("entrega a máscara de CPF igual à do módulo", () => {
    const digitos = "52998224725";
    expect(mascaraDoBarril(digitos)).toBe(mascaraDoModulo(digitos));
    expect(mascaraDoBarril(digitos)).toBe("529.982.247-25");
  });
});
