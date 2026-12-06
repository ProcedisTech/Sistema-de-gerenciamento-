import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import * as U from "./AuditoriaUtils.jsx";

const DF = "America/Sao_Paulo";
// Qui 01/10/2026 00:30 UTC = Qua 30/09 21:30 em Brasilia.
const AGORA = Date.parse("2026-10-01T00:30:00Z");

const digital = (x) =>
  createHash("sha1").update(JSON.stringify(x)).digest("hex").slice(0, 12);

describe("rede - AuditoriaUtils: exports e mapas", () => {
  it("mantem a lista de exports", () => {
    expect(Object.keys(U).sort()).toEqual(
      [
        "ACOES_MAP",
        "BADGE_CORES",
        "auditReportClinic",
        "dentroDoPeriodo",
        "formatData",
        "formatarEntidade",
        "getIconForEntidade",
        "rotuloDaAcao",
      ].sort(),
    );
  });

  it("ACOES_MAP: contagem, impressao digital e forma de cada entrada", () => {
    const entradas = Object.entries(U.ACOES_MAP);
    expect(entradas).toHaveLength(136);
    expect(digital(U.ACOES_MAP)).toBe("131295be067d");
    entradas.forEach(([, v]) => {
      expect(Object.keys(v).sort()).toEqual(["cor", "label"]);
      expect(Object.keys(U.BADGE_CORES)).toContain(v.cor);
    });
  });

  it("amostras do ACOES_MAP", () => {
    expect(U.ACOES_MAP.PACIENTE_CRIAR).toEqual({
      label: "Criou paciente",
      cor: "green",
    });
    expect(U.ACOES_MAP.CANCELAR_AGENDA.cor).toBe("red");
    expect(U.ACOES_MAP.REAGENDAR_AGENDA.cor).toBe("purple");
    expect(U.ACOES_MAP.EDITAR_PERFIL_CLINICO.cor).toBe("blue");
  });

  it("BADGE_CORES: 4 cores e impressao digital", () => {
    expect(Object.keys(U.BADGE_CORES)).toEqual([
      "green",
      "blue",
      "red",
      "purple",
    ]);
    expect(digital(U.BADGE_CORES)).toBe("510f52b4db56");
  });
});

describe("rede - AuditoriaUtils: textos", () => {
  it("rotuloDaAcao: mapa, codigo desconhecido, vazio", () => {
    expect(U.rotuloDaAcao("CRIAR_NOTA")).toBe("Criou nota");
    expect(U.rotuloDaAcao("X_Y")).toBe("X Y");
    expect(U.rotuloDaAcao("")).toBe("Ação");
    expect(U.rotuloDaAcao(null)).toBe("Ação");
    expect(U.rotuloDaAcao(undefined)).toBe("Ação");
  });

  it("formatarEntidade", () => {
    expect(U.formatarEntidade("clinica")).toBe("Clínica");
    expect(U.formatarEntidade("Clínica")).toBe("Clínica");
    expect(U.formatarEntidade("PACIENTE")).toBe("PACIENTE");
    expect(U.formatarEntidade("agenda_x")).toBe("Agenda X");
    expect(U.formatarEntidade("a b")).toBe("A B");
    expect(U.formatarEntidade("")).toBe("-");
    expect(U.formatarEntidade(null)).toBe("-");
  });

  it("formatData: vazio e instante", () => {
    expect(U.formatData("", DF)).toBe("-");
    expect(U.formatData(undefined, DF)).toBe("-");
    expect(U.formatData("2026-10-01T00:30:00Z", DF)).toBe("30/09/2026, 21:30");
  });
});

describe("rede - AuditoriaUtils: icone por entidade", () => {
  const icone = (ent) =>
    renderToStaticMarkup(U.getIconForEntidade(ent)).match(/lucide-[a-z-]+/)[0];

  it("escolhe o icone e ignora caixa e acento", () => {
    expect(icone("paciente")).toBe("lucide-user");
    expect(icone("PACIENTE")).toBe("lucide-user");
    expect(icone("Agenda")).toBe("lucide-calendar");
    expect(icone("agendamento")).toBe("lucide-calendar");
    expect(icone("procedimento")).toBe("lucide-activity");
    expect(icone("Clínica")).toBe("lucide-file-text");
    expect(icone("x")).toBe("lucide-file-text");
    expect(icone(null)).toBe("lucide-file-text");
  });

  it("tamanho 16", () => {
    expect(renderToStaticMarkup(U.getIconForEntidade("paciente"))).toContain(
      'width="16"',
    );
  });
});

describe("rede - AuditoriaUtils: dados da clinica para o relatorio", () => {
  it("nome: fantasia, depois nome, depois razao social; CNPJ formatado", () => {
    expect(
      U.auditReportClinic({
        cnpj: "12345678000190",
        nomeFantasia: "F",
        nome: "N",
        razaoSocial: "R",
      }),
    ).toEqual({ nome: "F", cnpj: "12.345.678/0001-90" });
    expect(U.auditReportClinic({ nome: "N", razaoSocial: "R" }).nome).toBe("N");
    expect(U.auditReportClinic({ razaoSocial: "R" }).nome).toBe("R");
  });

  it("sem dados: textos padrao", () => {
    const padrao = {
      nome: "Nome da clínica não cadastrado",
      cnpj: "Não cadastrado",
    };
    expect(U.auditReportClinic(null)).toEqual(padrao);
    expect(U.auditReportClinic(undefined)).toEqual(padrao);
    expect(U.auditReportClinic({})).toEqual(padrao);
    expect(U.auditReportClinic({ nome: "N", cnpj: "" })).toEqual({
      nome: "N",
      cnpj: "Não cadastrado",
    });
  });
});

describe("rede - AuditoriaUtils: dentroDoPeriodo", () => {
  const dentro = (iso, periodo) => U.dentroDoPeriodo(iso, periodo, DF, AGORA);

  it("sem periodo ou periodo desconhecido aceita tudo", () => {
    expect(dentro("2020-01-01T00:00:00Z", "")).toBe(true);
    expect(dentro("2020-01-01T00:00:00Z", undefined)).toBe(true);
    expect(dentro("2020-01-01T00:00:00Z", "qualquer")).toBe(true);
  });

  it("instante invalido nao entra", () => {
    expect(dentro("lixo", "1h")).toBe(false);
    expect(dentro("lixo", "hoje")).toBe(false);
  });

  it("janelas moveis: 1h, semana, 7 e 30", () => {
    expect(dentro("2026-09-30T23:30:00Z", "1h")).toBe(true);
    expect(dentro("2026-09-30T23:29:00Z", "1h")).toBe(false);
    expect(dentro("2026-09-24T00:31:00Z", "semana")).toBe(true);
    expect(dentro("2026-09-24T00:29:00Z", "semana")).toBe(false);
    expect(dentro("2026-09-24T00:31:00Z", "7")).toBe(true);
    expect(dentro("2026-09-24T00:29:00Z", "7")).toBe(false);
    expect(dentro("2026-09-01T00:31:00Z", "30")).toBe(true);
    expect(dentro("2026-08-31T00:29:00Z", "30")).toBe(false);
  });

  it("calendario da clinica: hoje, mes e ano", () => {
    expect(dentro("2026-09-30T03:00:00Z", "hoje")).toBe(true);
    expect(dentro("2026-09-30T02:59:00Z", "hoje")).toBe(false);
    expect(dentro("2026-09-01T03:00:00Z", "mes")).toBe(true);
    expect(dentro("2026-09-01T02:59:00Z", "mes")).toBe(false);
    expect(dentro("2026-01-01T03:00:00Z", "ano")).toBe(true);
    expect(dentro("2026-01-01T02:59:00Z", "ano")).toBe(false);
  });

  it("agora padrao e o relogio real", () => {
    expect(U.dentroDoPeriodo(new Date().toISOString(), "1h", DF)).toBe(true);
  });
});
