import { beforeEach, describe, expect, it, vi } from "vitest";

const chamadas = [];

vi.mock("jspdf", () => {
  class FolhaFalsa {
    constructor() {
      this.internal = {
        pageSize: { getWidth: () => 210, getHeight: () => 297 },
        getNumberOfPages: () => 1,
      };
      chamadas.push({ op: "new" });
    }

    text(valor, x, y) {
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        throw new TypeError("jsPDF.text exige coordenadas x e y numéricas");
      }
      chamadas.push({ op: "text", valor: String(valor) });
    }

    splitTextToSize(valor) {
      return [String(valor)];
    }

    addImage(...args) {
      chamadas.push({ op: "addImage", args });
    }

    save(nome) {
      chamadas.push({ op: "save", nome });
    }

    addPage() {
      chamadas.push({ op: "addPage" });
    }

    setPage() {}
    setFont() {}
    setFontSize() {}
    setTextColor() {}
    setDrawColor() {}
    setFillColor() {}
    setLineWidth() {}
    line() {}
    roundedRect() {}
  }

  return { default: FolhaFalsa };
});

vi.mock("./datasClinica", () => ({
  FUSO_PADRAO: "America/Sao_Paulo",
  hojeDaClinica: () => "2026-11-25",
  formatarInstante: (_valor, _fuso, estilo) =>
    estilo === "data" ? "25/11/2026" : "25/11/2026, 23:44",
}));

const { generateFichaPacientePdf, generateTermoPdf } =
  await import("./pdfGenerator");

const CLINICA = { nome: "Clinica Sol", endereco: "Rua A", telefone: "11" };
const PACIENTE = { nome: "Ana", cpf: "1", telefone: "9" };
const PROFISSIONAL = { nome: "Dra Lua", cpf: "1" };

function textos() {
  return chamadas
    .filter((chamada) => chamada.op === "text")
    .map((chamada) => chamada.valor);
}

describe("generateTermoPdf", () => {
  beforeEach(() => {
    chamadas.length = 0;
  });

  it("abre a folha, grava no fim e repete os textos curtos do termo", async () => {
    await generateTermoPdf({
      titulo: "Termo curto",
      conteudo: "Paragrafo curto.",
      pacienteCtx: PACIENTE,
      clinicaCtx: CLINICA,
      profissionalCtx: PROFISSIONAL,
    });

    expect(chamadas[0].op).toBe("new");
    expect(chamadas.at(-1)).toEqual({
      op: "save",
      nome: "termo_de_consentimento.pdf",
    });
    expect(textos()).toEqual([
      "Clinica Sol",
      "TERMO DE CONSENTIMENTO",
      "Rua A · Contato: 11",
      "Documento clínico",
      "PACIENTE",
      "PROFISSIONAL",
      "Ana — CPF: 1 — Contato: 9",
      "Dra Lua — Registro/CPF: 1",
      "TERMO CURTO",
      "Paragrafo curto.",
      "PACIENTE",
      "Ana",
      "Paciente · CPF: 1",
      "PROFISSIONAL",
      "Dra Lua",
      "Profissional · Registro/CPF: 1",
      "Procedi · Termo de Consentimento Informado",
      "Página 1 de 1",
    ]);
  });

  it("troca título vazio pelo nome do termo e corta a continuação em 50 caracteres", async () => {
    await generateTermoPdf({
      titulo: "",
      conteudo: Array.from({ length: 60 }, (_v, i) => `<p>Linha ${i + 1}</p>`).join(""),
      pacienteCtx: PACIENTE,
      clinicaCtx: CLINICA,
      profissionalCtx: PROFISSIONAL,
    });

    const linhas = textos();
    expect(linhas).toContain("TERMO DE CONSENTIMENTO LGPD");
    expect(linhas).toContain("Procedi · Termo de Consentimento (continuação)");
    expect(linhas).toContain("Página 1 de 2");
    expect(linhas).toContain("Página 2 de 2");
  });

  it("carimba a recusa com a data quando ela vem nos metadados", async () => {
    await generateTermoPdf({
      titulo: "Termo curto",
      conteudo: "Paragrafo curto.",
      metadados: { statusCodigo: "RECUSADO", recusadoEm: "25/11/2026" },
      pacienteCtx: PACIENTE,
      clinicaCtx: CLINICA,
      profissionalCtx: PROFISSIONAL,
      fileName: "recusa.pdf",
    });

    expect(textos()).toContain("RECUSADO PELO PACIENTE — 25/11/2026");
    expect(chamadas.at(-1).nome).toBe("recusa.pdf");
  });
});

describe("generateFichaPacientePdf", () => {
  beforeEach(() => {
    chamadas.length = 0;
  });

  const ficha = {
    clinicaCtx: { nome: "Clinica Sol" },
    pacienteCtx: { nome: "Ana" },
    numeroProntuario: "10",
    estatisticas: {},
    perfilClinico: { alergiasAlimentares: [{ nome: "dipirona" }] },
    historico: [],
    canSeeProntuario: true,
  };

  it("repete a ficha com permissão e esconde alertas e histórico sem ela", () => {
    generateFichaPacientePdf(ficha);
    expect(textos()).toEqual([
      "Clinica Sol",
      "FICHA DO PACIENTE",
      "Nº 10 · emitida em 25/11/2026",
      "NOME COMPLETO",
      "NOME SOCIAL",
      "Ana",
      "—",
      "SEXO",
      "NASCIMENTO",
      "—",
      "—",
      "CPF",
      "TELEFONE",
      "—",
      "—",
      "E-MAIL",
      "ENDEREÇO",
      "—",
      "—",
      "CIDADE / CEP",
      "PROFISSÃO",
      "—",
      "—",
      "EMERGÊNCIA",
      "PACIENTE DESDE",
      "—",
      "—",
      "INDICAÇÃO",
      "—",
      "ATENDIMENTOS",
      "0",
      "DOCUMENTOS",
      "—",
      "REGISTROS FOTOGRÁFICOS",
      "—",
      "ÚLTIMO ATENDIMENTO",
      "—",
      "01",
      "ALERTAS CLÍNICOS",
      "verificar antes de qualquer procedimento",
      "ALERGIAS ALIMENTARES",
      "ALERGIAS MEDICAMENTOSAS",
      "dipirona",
      "—",
      "MEDICAMENTOS EM USO",
      "ANTECEDENTES",
      "—",
      "—",
      "GESTAÇÃO / LACTAÇÃO",
      "—",
      "02",
      "HISTÓRICO DE ATENDIMENTOS",
      "DATA",
      "PROCEDIMENTO",
      "REGIÃO E TÉCNICA",
      "PROFISSIONAL",
      "INTERCORRÊNCIA",
      "Nenhum procedimento registrado",
      "PLANO ATIVO",
      "—",
      "SESSÕES",
      "—",
      "MANUTENÇÃO",
      "—",
      "Responsável técnico · — · —",
      "Paciente · Ana",
      "Nº 10",
      "Documento sigiloso. O titular pode pedir cópia, correção ou portabilidade, conforme a lei de proteção de dados.",
      "Clinica Sol — Gerado em 25/11/2026, 23:44",
      "Página 1 de 1",
    ]);

    chamadas.length = 0;
    generateFichaPacientePdf({ ...ficha, canSeeProntuario: false });
    const semPermissao = textos();
    expect(semPermissao).toContain("FICHA DO PACIENTE");
    expect(semPermissao).toContain("NOME COMPLETO");
    expect(semPermissao).not.toContain("ALERTAS CLÍNICOS");
    expect(semPermissao).not.toContain("HISTÓRICO DE ATENDIMENTOS");
  });

  it("monta o nome do arquivo com a data da clínica e troca o nome vazio por paciente", () => {
    generateFichaPacientePdf({
      ...ficha,
      pacienteCtx: { nome: "Ana Silva/B:x" },
    });
    expect(chamadas.at(-1).nome).toBe("ficha_Ana_SilvaBx_2026-11-25.pdf");

    chamadas.length = 0;
    generateFichaPacientePdf({ ...ficha, pacienteCtx: { nome: "" } });
    expect(chamadas.at(-1).nome).toBe("ficha_paciente_2026-11-25.pdf");
  });

  it("cita o responsável técnico quando a clínica informa nome e registro", () => {
    generateFichaPacientePdf({
      ...ficha,
      canSeeProntuario: false,
      clinicaCtx: {
        nome: "Clinica Sol",
        responsavelTecnicoNome: "Dra Lua",
        responsavelTecnicoRegistro: "CRM 1",
      },
    });
    expect(textos()).toContain("Responsável técnico · Dra Lua · CRM 1");
  });
});
