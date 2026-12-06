import { describe, expect, it } from "vitest";
import { SENHA_MINIMA, validarConvite } from "./validacaoConvite";

const erroDaSenha = (senha) =>
  validarConvite({ form: { nome: "", email: "", cpf: "", senha }, hojeIso: "2026-12-06" }).senha;

describe("convite: senha mínima de 6 (regra do sistema, Johnn 06/12)", () => {
  it("6 caracteres passa e 5 não", () => {
    expect(SENHA_MINIMA).toBe(6);
    expect(erroDaSenha("abc123")).toBeUndefined();
    expect(erroDaSenha("abc12")).toBe("A senha deve ter no mínimo 6 caracteres.");
  });
});
