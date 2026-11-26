import { describe, expect, it } from "vitest";
import { LGPD_TEMPLATE_BRUTO } from "./lgpdConsentText";

describe("LGPD_TEMPLATE_BRUTO", () => {
  it("traz os dois tokens e quatro seções numeradas", () => {
    expect(LGPD_TEMPLATE_BRUTO).toContain("[NOME DO PACIENTE]");
    expect(LGPD_TEMPLATE_BRUTO).toContain("[CPF DO PACIENTE]");
    expect(LGPD_TEMPLATE_BRUTO).toMatch(/1\./);
    expect(LGPD_TEMPLATE_BRUTO).toMatch(/2\./);
    expect(LGPD_TEMPLATE_BRUTO).toMatch(/3\./);
    expect(LGPD_TEMPLATE_BRUTO).toMatch(/4\./);
  });

  it("cobre coleta, finalidade, guarda, direitos e o aceite, sem exigir a frase antiga", () => {
    const texto = LGPD_TEMPLATE_BRUTO.toLowerCase();
    expect(texto).toContain("dados pessoais");
    expect(texto).toContain("dados sensíveis");
    expect(texto).toContain("lei de proteção de dados");
    expect(texto).toContain("cadastro");
    expect(texto).toContain("saúde");
    expect(texto).toContain("fotografia de evolução");
    expect(texto).toContain("avaliação");
    expect(texto).toContain("agenda");
    expect(texto).toContain("documentos");
    expect(texto).toContain("acompanhamento");
    expect(texto).toContain("sistema da clínica");
    expect(texto).toContain("opera");
    expect(texto).toContain("venda");
    expect(texto).toContain("acesso");
    expect(texto).toContain("correção");
    expect(texto).toContain("anonimização");
    expect(texto).toContain("eliminação");
    expect(texto).toContain("revogar");
    expect(texto).toContain("exigida por lei");
    expect(texto).toContain("aceito este termo");
  });
});
