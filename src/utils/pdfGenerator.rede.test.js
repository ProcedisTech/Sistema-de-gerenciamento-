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
  hojeDaClinica: (fuso) => `2026-11-25@${fuso}`,
  formatarInstante: (_valor, _fuso, estilo) =>
    estilo === "data" ? "25/11/2026" : "25/11/2026, 23:44",
}));

const { generateFichaPacientePdf, generateTermoPdf } =
  await import("./pdfGenerator");

const textos = () =>
  chamadas.filter((c) => c.op === "text").map((c) => c.valor);
const salvou = () => chamadas.filter((c) => c.op === "save").map((c) => c.nome);

beforeEach(() => {
  chamadas.length = 0;
});

const ficha = (extra = {}) => ({
  clinicaCtx: { nome: "Clinica Sol" },
  pacienteCtx: { nome: "Ana" },
  numeroProntuario: "10",
  estatisticas: {},
  perfilClinico: {},
  historico: [],
  canSeeProntuario: false,
  ...extra,
});

describe("generateFichaPacientePdf (rede)", () => {
  it("sem nome pedido, grava ficha_<nome>_<dia da clinica no fuso>.pdf", () => {
    generateFichaPacientePdf(ficha());
    expect(salvou()).toEqual(["ficha_Ana_2026-11-25@America/Sao_Paulo.pdf"]);
  });

  it("usa o fuso informado e o nome pedido quando existe", () => {
    generateFichaPacientePdf(ficha({ fuso: "America/Manaus" }));
    expect(salvou()).toEqual(["ficha_Ana_2026-11-25@America/Manaus.pdf"]);
    chamadas.length = 0;
    generateFichaPacientePdf(ficha({ fileName: "minha.pdf" }));
    expect(salvou()).toEqual(["minha.pdf"]);
  });

  it("tira caracteres reservados, junta espacos com sublinhado e cai em 'paciente'", () => {
    generateFichaPacientePdf(
      ficha({ pacienteCtx: { nome: '  A/b:c*?"<>|  d  e ' } }),
    );
    expect(salvou()[0]).toBe("ficha_Abc_d_e_2026-11-25@America/Sao_Paulo.pdf");
    chamadas.length = 0;
    generateFichaPacientePdf(ficha({ pacienteCtx: { nome: "/:*" } }));
    expect(salvou()[0]).toBe("ficha_paciente_2026-11-25@America/Sao_Paulo.pdf");
    chamadas.length = 0;
    generateFichaPacientePdf(ficha({ pacienteCtx: undefined }));
    expect(salvou()[0]).toBe("ficha_paciente_2026-11-25@America/Sao_Paulo.pdf");
  });

  it("usa nomeCompleto quando nao ha nome e devolve a folha", () => {
    const doc = generateFichaPacientePdf(
      ficha({ pacienteCtx: { nomeCompleto: "Bia Souza" } }),
    );
    expect(salvou()[0]).toBe(
      "ficha_Bia_Souza_2026-11-25@America/Sao_Paulo.pdf",
    );
    expect(textos()).toContain("Bia Souza");
    expect(typeof doc.save).toBe("function");
  });

  it("abre uma unica folha e grava no fim", () => {
    generateFichaPacientePdf(ficha());
    expect(chamadas[0]).toEqual({ op: "new" });
    expect(chamadas.filter((c) => c.op === "new")).toHaveLength(1);
    expect(chamadas.at(-1).op).toBe("save");
  });
});

describe("generateTermoPdf (rede)", () => {
  const base = {
    titulo: "Termo",
    conteudo: "<p>Ola&nbsp;<b>mundo</b></p>",
    pacienteCtx: { nome: "Ana" },
    clinicaCtx: { nome: "Clinica Sol" },
    profissionalCtx: { nome: "Dra Lua", crm: "CRM9" },
  };

  it("tira o HTML do conteudo e usa CRM quando nao ha CPF", async () => {
    await generateTermoPdf(base);
    expect(textos()).toContain("Ola mundo");
    expect(textos()).toContain("Profissional · Registro/CPF: CRM9");
  });

  it("carimbo de recusa: flag recusado, so statusCodigo e ausencia de recusa", async () => {
    await generateTermoPdf({ ...base, metadados: { recusado: true } });
    expect(textos()).toContain("RECUSADO PELO PACIENTE");
    chamadas.length = 0;
    await generateTermoPdf({
      ...base,
      metadados: { statusCodigo: "RECUSADO" },
    });
    expect(textos()).toContain("RECUSADO PELO PACIENTE");
    chamadas.length = 0;
    await generateTermoPdf({
      ...base,
      metadados: { statusCodigo: "ASSINADO" },
    });
    expect(textos().some((t) => t.startsWith("RECUSADO"))).toBe(false);
  });

  it("devolve a folha e grava com o nome padrao", async () => {
    const doc = await generateTermoPdf(base);
    expect(typeof doc.save).toBe("function");
    expect(salvou()).toEqual(["termo_de_consentimento.pdf"]);
  });
});
