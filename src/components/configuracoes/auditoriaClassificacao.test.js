import { describe, expect, it } from "vitest";
import {
  aparelhoDe,
  areaDoRegistro,
  nomeDaAcao,
  tipoDaAcao,
} from "./auditoriaClassificacao";

describe("auditoriaClassificacao", () => {
  it.each([
    ["CRIAR_PACIENTE", "cri"],
    ["PACIENTE_EDITAR", "alt"],
    ["CANCELAR_AGENDA", "exc"],
    ["DESATIVAR_USUARIO", "exc"],
    ["LISTAR_GALERIA", "ver"],
    ["BAIXAR_FICHA_PACIENTE", "bai"],
    ["EXPORTAR_RELATORIO_AUDITORIA", "bai"],
    ["ASSINAR_TERMO", "ass"],
    ["HUB_TERMOS_VER", "ass"],
    ["SISTEMA", "leg"],
    [null, "leg"],
  ])("tipo de %s = %s", (codigo, tipo) => {
    expect(tipoDaAcao(codigo)).toBe(tipo);
  });

  it.each([
    [{ acao: "CRIAR_FICHA_ANAMNESE" }, "ana"],
    [{ acao: "BAIXAR_FICHA_PACIENTE" }, "pac"],
    [{ acao: "EDITAR_PERFIL_CLINICO" }, "ate"],
    [{ acao: "EDITAR_PERFIL_ACESSO" }, "eqp"],
    [{ acao: "CRIAR_PROCEDIMENTO_CATALOGO" }, "est"],
    [{ acao: "TROCAR_PROFISSIONAL_AGENDA" }, "age"],
    [{ acao: "REMOVER_ITEM_PLANO" }, "pla"],
    [{ acao: "EDITAR_HORARIO_CLINICA" }, "cli"],
    [{ acao: "X", entidade: "Paciente" }, "pac"],
    [{}, "sis"],
  ])("área de %j = %s", (reg, area) => {
    expect(areaDoRegistro(reg)).toBe(area);
  });

  it("nome: o do mapa ou montado em português, nunca o código cru", () => {
    expect(nomeDaAcao("CANCELAR_AGENDA")).toBe("Cancelou agenda");
    expect(nomeDaAcao("CRIAR_COISA_NOVA")).toBe("Criou coisa nova");
    expect(nomeDaAcao("ALGO_SEM_VERBO")).toBe("Algo sem verbo");
    expect(nomeDaAcao(null)).toBe("Ação no sistema");
  });

  it("aparelho a partir do navegador", () => {
    expect(
      aparelhoDe(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
      ),
    ).toEqual({ texto: "Safari no iPhone", celular: true });
    expect(
      aparelhoDe(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      ).texto,
    ).toBe("Chrome no Windows");
    expect(aparelhoDe("").texto).toBe("Aparelho não registrado");
  });
});
