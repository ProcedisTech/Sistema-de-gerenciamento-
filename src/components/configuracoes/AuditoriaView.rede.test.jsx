import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const h = vi.hoisted(() => ({
  api: {
    auditoriaApi: { list: vi.fn(), registrarExportacao: vi.fn() },
    equipeApi: { list: vi.fn() },
    clinicaApi: { buscar: vi.fn() },
  },
  papel: { canExportPdf: true },
  toast: { error: vi.fn() },
  pdf: { chamadas: [], opcoes: null, save: vi.fn() },
}));

vi.mock("../../services/api", () => h.api);
vi.mock("../../hooks/usePapel", () => ({ usePapel: () => h.papel }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => h.toast }));
vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));
vi.mock("./PrototypeIcon", () => ({
  PrototypeIcon: ({ name }) => <i data-icone={name} />,
}));
vi.mock("jspdf", () => {
  class FakeJsPDF {
    constructor() {
      this.internal = {
        scaleFactor: 2,
        pageSize: { getWidth: () => 297, getHeight: () => 210 },
      };
    }
    splitTextToSize(t) {
      return [String(t)];
    }
    getNumberOfPages() {
      return 2;
    }
    getLineHeightFactor() {
      return 1.5;
    }
    getTextWidth() {
      return 10;
    }
    save(nome) {
      h.pdf.save(nome);
    }
  }
  for (const m of [
    "setFontSize",
    "setFont",
    "setTextColor",
    "setDrawColor",
    "setFillColor",
    "setLineWidth",
    "line",
    "text",
    "setPage",
    "rect",
    "roundedRect",
  ]) {
    FakeJsPDF.prototype[m] = function (...a) {
      h.pdf.chamadas.push([m, ...a]);
    };
  }
  return { default: FakeJsPDF };
});
vi.mock("jspdf-autotable", () => ({
  default: (doc, opcoes) => {
    h.pdf.opcoes = opcoes;
  },
}));

import { AuditoriaView } from "./AuditoriaView";
import { ACOES_MAP } from "./AuditoriaUtils";

const AGORA = "2026-10-15T15:00:00.000Z";
const reg = (id, extra = {}) => ({
  id,
  criadoEm: AGORA,
  roleUserId: "p1",
  nomeUsuario: "Pessoa A",
  papel: "Gerente",
  perfilAcessoNome: "Administrador",
  acao: "PACIENTE_EDITAR",
  entidade: "PACIENTE",
  descricao: `Desc ${id}`,
  ...extra,
});

function prepara(lista, { total } = {}) {
  h.api.auditoriaApi.list.mockResolvedValue({
    content: lista,
    totalElements: total ?? lista.length,
  });
  h.api.auditoriaApi.registrarExportacao.mockResolvedValue(undefined);
  h.api.equipeApi.list.mockResolvedValue([
    { id: "p1", nomeCompleto: "Pessoa A" },
  ]);
  h.api.clinicaApi.buscar.mockResolvedValue({
    nomeFantasia: "Clínica Aurora",
    cnpj: "11222333000181",
  });
}

async function carrega(props = {}) {
  const r = render(<AuditoriaView {...props} />);
  await waitFor(() =>
    expect(
      screen.queryByRole("status", { name: "Carregando histórico" }),
    ).not.toBeInTheDocument(),
  );
  await waitFor(() => expect(h.api.clinicaApi.buscar).toHaveBeenCalled());
  return r;
}

const linhas = () => screen.queryAllByTestId("audit-linha");
beforeEach(() => {
  vi.clearAllMocks();
  h.papel.canExportPdf = true;
  h.pdf.chamadas = [];
  h.pdf.opcoes = null;
});
afterEach(() => vi.useRealTimers());

describe("AuditoriaView rede - periodo", () => {
  it("cada opcao do periodo filtra pelo instante do registro", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(AGORA));
    const min = 60_000;
    const dia = 24 * 60 * min;
    const idade = [
      30 * min,
      5 * 60 * min,
      26 * 60 * min,
      6 * dia,
      20 * dia,
      40 * dia,
      200 * dia,
      400 * dia,
    ];
    prepara(
      idade.map((ms, i) =>
        reg(`i${i}`, {
          criadoEm: new Date(Date.parse(AGORA) - ms).toISOString(),
          nomeUsuario: `N${i}`,
        }),
      ),
    );
    const user = userEvent.setup({ advanceTimers: () => {} });
    await carrega();
    const contagem = {};
    for (const p of ["", "1h", "hoje", "semana", "mes", "ano", "7", "30"]) {
      await user.selectOptions(screen.getByLabelText("Período"), p);
      contagem[p] = screen.getByText(/\d+ registros encontrados/).textContent;
    }
    expect(contagem).toEqual({
      "": "8 registros encontrados",
      "1h": "1 registros encontrados",
      hoje: "2 registros encontrados",
      semana: "4 registros encontrados",
      mes: "4 registros encontrados",
      ano: "7 registros encontrados",
      7: "4 registros encontrados",
      30: "5 registros encontrados",
    });
  });
});

describe("AuditoriaView rede - icones, busca e filtros", () => {
  it("icone da linha segue o inicio/trecho do rotulo da acao", async () => {
    const achar = (fn) =>
      Object.keys(ACOES_MAP).find((c) => fn(ACOES_MAP[c].label));
    const casos = [
      [achar((l) => l.startsWith("Convite")), "mail"],
      [
        achar(
          (l) =>
            !l.startsWith("Convite") &&
            (l.includes("perfil") || l.startsWith("Perfil")),
        ),
        "shield",
      ],
      [achar((l) => l.startsWith("Acesso") && !l.includes("perfil")), "lock"],
      ["PACIENTE_EDITAR", "pen"],
      ["CODIGO_DESCONHECIDO_XY", "pen"],
    ].filter(([c]) => c);
    expect(casos.length).toBeGreaterThanOrEqual(3);
    prepara(casos.map(([c], i) => reg(`c${i}`, { acao: c })));
    await carrega();
    const obtidos = linhas().map(
      (l) => within(l).getByTestId("audit-ponto").firstChild.dataset.icone,
    );
    expect(obtidos).toEqual(casos.map(([, ic]) => ic));
  });

  it("acao sem rotulo conhecido vira o codigo com espacos; sem codigo, Ação", async () => {
    prepara([
      reg("a", { acao: "CODIGO_DESCONHECIDO_XY" }),
      reg("b", {
        acao: null,
        nomeUsuario: null,
        perfilAcessoNome: null,
        papel: null,
      }),
    ]);
    await carrega();
    expect(linhas().map((l) => l.getAttribute("aria-label"))).toEqual([
      "Ver detalhes: CODIGO DESCONHECIDO XY de Pessoa A",
      "Ver detalhes: Ação de usuário não informado",
    ]);
    expect(screen.getByText("Nome não registrado")).toBeInTheDocument();
    expect(screen.getByText("Perfil não registrado")).toBeInTheDocument();
    const acoes = within(screen.getByLabelText("Ação"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(acoes).toContain("CODIGO DESCONHECIDO XY");
  });

  it("busca procura nos campos listados (ip, agente, motivo, modulo, entidade, perfil, papel, permissao)", async () => {
    prepara([
      reg("1", { nomeUsuario: "Um", ipOrigem: "10.9.8.7" }),
      reg("2", { nomeUsuario: "Dois", userAgent: "AgenteXyz" }),
      reg("3", {
        nomeUsuario: "Tres",
        suspeito: true,
        motivoSuspeita: "MotivoQwe",
      }),
      reg("4", { nomeUsuario: "Quatro", permissaoModulo: "ModuloAsd" }),
      reg("5", {
        nomeUsuario: "Cinco",
        perfilAcessoNome: "PerfilZxc",
        papel: "PapelRty",
      }),
      reg("6", {
        nomeUsuario: "Seis",
        permissaoNome: "PermNome",
        permissaoCodigo: "PERM_COD",
      }),
      reg("7", { nomeUsuario: "Sete", entidade: "EntidadeFgh" }),
    ]);
    await carrega();
    const busca = screen.getByPlaceholderText(
      "Pessoa, ação, perfil, módulo ou IP",
    );
    const quem = async (t) => {
      fireEvent.change(busca, { target: { value: t } });
      return linhas().map((l) => l.getAttribute("aria-label").split(" de ")[1]);
    };
    expect(await quem("10.9.8")).toEqual(["Um"]);
    expect(await quem("agentexyz")).toEqual(["Dois"]);
    expect(await quem("motivoqwe")).toEqual(["Tres"]);
    expect(await quem("moduloasd")).toEqual(["Quatro"]);
    expect(await quem("perfilzxc")).toEqual(["Cinco"]);
    expect(await quem("PapelRty")).toEqual(["Cinco"]);
    expect(await quem("perm_cod")).toEqual(["Seis"]);
    expect(await quem("permnome")).toEqual(["Seis"]);
    expect(await quem("entidadefgh")).toEqual(["Sete"]);
    expect(await quem("editou paciente")).toHaveLength(5);
    expect(await quem("   ")).toHaveLength(5);
  });

  it("responsavel: lista equipe mais quem so aparece no historico; filtra por pessoa", async () => {
    prepara([
      reg("1"),
      reg("2", { roleUserId: "x9", nomeUsuario: "Fora da equipe" }),
      reg("3", { roleUserId: "y8", nomeUsuario: null }),
    ]);
    const user = userEvent.setup();
    await carrega();
    const sel = screen.getByLabelText("Responsável");
    expect(
      within(sel)
        .getAllByRole("option")
        .map((o) => [o.value, o.textContent]),
    ).toEqual([
      ["", "Todas as pessoas"],
      ["p1", "Pessoa A"],
      ["x9", "Fora da equipe"],
      ["y8", "Nome não registrado"],
    ]);
    expect(screen.getAllByTestId("audit-resumo-card")[2]).toHaveTextContent(
      "3",
    );
    await user.selectOptions(sel, "x9");
    expect(linhas()).toHaveLength(1);
    expect(linhas()[0]).toHaveAccessibleName(/Fora da equipe/);
    expect(screen.getAllByTestId("audit-resumo-card")[2]).toHaveTextContent(
      "1",
    );
  });

  it("prop roleUserId define o filtro, muda com a prop e Limpar volta a ela", async () => {
    prepara([
      reg("1"),
      reg("2", { roleUserId: "p2", nomeUsuario: "Pessoa B" }),
    ]);
    const user = userEvent.setup();
    const { rerender } = await carrega({ roleUserId: "p1" });
    expect(screen.getByLabelText("Responsável")).toHaveValue("p1");
    expect(linhas()).toHaveLength(1);
    rerender(<AuditoriaView roleUserId="p2" />);
    expect(screen.getByLabelText("Responsável")).toHaveValue("p2");
    expect(linhas()[0]).toHaveAccessibleName(/Pessoa B/);
    await user.click(screen.getByLabelText("Mostrar apenas ações suspeitas"));
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByLabelText("Responsável")).toHaveValue("p2");
    expect(
      screen.getByLabelText("Mostrar apenas ações suspeitas"),
    ).not.toBeChecked();
    rerender(<AuditoriaView />);
    expect(screen.getByLabelText("Responsável")).toHaveValue("");
  });

  it("trocar a prop roleUserId volta para a pagina 1", async () => {
    const de = (p) =>
      Array.from({ length: 7 }, (_, i) => reg(`${p}-${i}`, { roleUserId: p }));
    prepara([...de("p1"), ...de("p2")]);
    const user = userEvent.setup();
    const { rerender } = await carrega({ roleUserId: "p1" });
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByText("Página 2 de 2")).toBeInTheDocument();
    rerender(<AuditoriaView roleUserId="p2" />);
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument();
  });

  it("Limpar filtros zera busca, periodo, acao, suspeitas, ordem e pagina", async () => {
    prepara(
      Array.from({ length: 7 }, (_, i) => reg(`m${i}`, { suspeito: i === 0 })),
    );
    const user = userEvent.setup();
    await carrega();
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByText("Página 2 de 2")).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Ordenação" }),
      "asc",
    );
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await user.selectOptions(screen.getByLabelText("Ação"), "PACIENTE_EDITAR");
    await user.selectOptions(screen.getByLabelText("Período"), "ano");
    await user.type(
      screen.getByPlaceholderText("Pessoa, ação, perfil, módulo ou IP"),
      "desc",
    );
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByLabelText("Ação")).toHaveValue("");
    expect(screen.getByLabelText("Período")).toHaveValue("");
    expect(
      screen.getByPlaceholderText("Pessoa, ação, perfil, módulo ou IP"),
    ).toHaveValue("");
    expect(screen.getByRole("combobox", { name: "Ordenação" })).toHaveValue(
      "desc",
    );
    expect(screen.getByText("Página 1 de 2")).toBeInTheDocument();
    expect(screen.getByText("7 registros encontrados")).toBeInTheDocument();
  });

  it("falhas de equipe, clinica e historico registram console.error e mostram os avisos", async () => {
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    prepara([reg("1")]);
    h.api.equipeApi.list.mockRejectedValue(new Error("e1"));
    h.api.clinicaApi.buscar.mockRejectedValue(new Error("e2"));
    h.api.auditoriaApi.list.mockRejectedValue(new Error("e3"));
    await carrega();
    expect(erro.mock.calls.map((c) => c[0])).toEqual(
      expect.arrayContaining([
        "Erro ao carregar equipe:",
        "Erro ao carregar clínica:",
        "Erro ao carregar auditoria:",
      ]),
    );
    expect(screen.getByText("Histórico indisponível")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Não foi possível carregar os dados da clínica para o relatório.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Não foi possível carregar a lista da equipe."),
    ).toBeInTheDocument();
    expect(
      screen.getAllByTestId("audit-resumo-card").map((c) => c.textContent),
    ).toEqual([
      "Registros encontrados—",
      "Ações suspeitas—",
      "Pessoas com atividade—",
    ]);
  });
});

describe("AuditoriaView rede - PDF", () => {
  async function geraPdf(lista, total) {
    prepara(lista, { total });
    const user = userEvent.setup();
    await carrega();
    await user.click(screen.getByRole("button", { name: "Exportar / PDF" }));
    await user.click(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    );
    await waitFor(() =>
      expect(h.pdf.save).toHaveBeenCalledWith("relatorio_auditoria.pdf"),
    );
    return h.pdf.opcoes;
  }

  it("celulas do corpo: textos, fallbacks, separador de alteracao e troca de simbolos", async () => {
    const op = await geraPdf([
      reg("1", {
        descricao: "Mudou → valor — “x” • y - Alterado: antes ➜ depois",
        suspeito: true,
        motivoSuspeita: "Fora do horário",
        ipOrigem: "192.0.2.9",
        userAgent: "Navegador",
        permissaoModulo: "Modulo M",
      }),
      reg("2", {
        acao: null,
        nomeUsuario: null,
        perfilAcessoNome: null,
        papel: null,
        descricao: null,
        permissaoDescricao: null,
        isSuspeito: true,
      }),
      reg("3", {
        descricao: "so texto",
        papel: "Gerente",
        perfilAcessoNome: null,
      }),
    ]);
    const [c1, c2, c3] = op.body;
    expect(c1[0]).toMatch(/^15\/10\/2026/);
    expect(c1[0]).toMatch(/\n\nPessoa A\nAdministrador$/);
    expect(c1[1]).toBe(
      'Editou paciente\nModulo M\n\nMudou  ->  valor  -  "x"  |  y\nAlterado: antes  ->  depois',
    );
    expect(c1[2]).toBe(
      "Ação suspeita\nFora do horário\n\nIP: 192.0.2.9\nNavegador",
    );
    expect(c2[0]).toMatch(/\n\nNão registrado\nPerfil não registrado$/);
    expect(c2[1].split("\n")[0]).toBe("Ação");
    expect(c2[1].endsWith("\n\n-")).toBe(true);
    expect(c2[2]).toBe(
      "Ação suspeita\nConferir registro\n\nIP: Não registrado\nDispositivo não registrado",
    );
    expect(c3[0]).toMatch(/\n\nPessoa A\nGerente$/);
    expect(c3[1].endsWith("\n\nso texto")).toBe(true);
    expect(c3[2]).toBe(
      "Sem sinalização\n\nIP: Não registrado\nDispositivo não registrado",
    );
  });

  it("estilos, larguras e topo da tabela e rodape por pagina", async () => {
    const op = await geraPdf([reg("1")], 1);
    const util = 297 - 32;
    expect(op.startY).toBe(44 + 5 + 8);
    expect(op.margin).toEqual({ left: 16, right: 16, top: 57, bottom: 24 });
    expect(op.theme).toBe("plain");
    expect(op.rowPageBreak).toBe("avoid");
    expect(op.styles).toEqual({
      font: "helvetica",
      fontSize: 9,
      cellPadding: 5,
      overflow: "linebreak",
      valign: "top",
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: { bottom: 0.2 },
    });
    expect(op.headStyles).toEqual({
      fillColor: [248, 250, 252],
      textColor: [100, 116, 139],
      fontStyle: "bold",
      fontSize: 8,
      cellPadding: 4,
    });
    expect(op.columnStyles).toEqual({
      0: { cellWidth: util * 0.24 },
      1: { cellWidth: util * 0.43 },
      2: { cellWidth: util * 0.33, fontSize: 8 },
    });
    const c = h.pdf.chamadas;
    const textos = c
      .filter(([m]) => m === "text")
      .map(([, t, x, y, o]) => [t, x, y, o]);
    expect(textos).toContainEqual([
      "Página 1 de 2",
      281,
      201,
      { align: "right" },
    ]);
    expect(textos).toContainEqual([
      "Página 2 de 2",
      281,
      201,
      { align: "right" },
    ]);
    expect(c.filter(([m]) => m === "setPage").map(([, n]) => n)).toEqual([
      1, 2,
    ]);
    expect(
      textos
        .filter(([t]) =>
          String(t).startsWith("Sinalizações de ações suspeitas"),
        )
        .map(([, x, y]) => [x, y]),
    ).toEqual([
      [16, 195],
      [16, 195],
    ]);
    expect(
      textos
        .filter(([t]) => String(t).startsWith("Gerado em: "))
        .map(([, x, y]) => [x, y]),
    ).toEqual([
      [16, 201],
      [16, 201],
    ]);
  });

  it("cabecalho desenhado por pagina: posicoes, contagem, linha e contexto", async () => {
    const op = await geraPdf([reg("1"), reg("2")], 2);
    h.pdf.chamadas = [];
    op.willDrawPage();
    const c = h.pdf.chamadas;
    const texto = (t) =>
      c.find(([m, a]) => m === "text" && (Array.isArray(a) ? a[0] : a) === t);
    expect(texto("HISTÓRICO / AUDITORIA").slice(2)).toEqual([16, 16]);
    expect(texto("Registro de atividades").slice(2)).toEqual([16, 26]);
    expect(texto("CNPJ: 11.222.333/0001-81").slice(2)).toEqual([16, 39]);
    expect(texto("2").slice(2)).toEqual([281, 24, { align: "right" }]);
    expect(texto("registros").slice(2)).toEqual([281, 30, { align: "right" }]);
    expect(c.find(([m]) => m === "line").slice(1)).toEqual([16, 44, 281, 44]);
    expect(
      texto("Todas as sinalizações | Mais recentes primeiro").slice(2),
    ).toEqual([16, 50]);
    expect(c.filter(([m]) => m === "setDrawColor")).toEqual([
      ["setDrawColor", 0, 168, 142],
    ]);
    expect(c.filter(([m]) => m === "setLineWidth")).toEqual([
      ["setLineWidth", 0.5],
    ]);
  });

  it("willDrawCell: ignora cabecalho; no corpo pinta coluna 2 suspeita e esvazia o texto", async () => {
    const op = await geraPdf([reg("1", { suspeito: true }), reg("2")], 2);
    h.pdf.chamadas = [];
    const cab = { text: ["x"], x: 0, y: 0, width: 1, height: 1 };
    op.willDrawCell({
      section: "head",
      cell: cab,
      column: { index: 2 },
      row: { index: 0 },
    });
    expect(cab.text).toEqual(["x"]);
    expect(h.pdf.chamadas).toEqual([]);
    const mk = () => ({ text: ["a", "b"], x: 1, y: 2, width: 30, height: 12 });
    const susp = mk();
    op.willDrawCell({
      section: "body",
      cell: susp,
      column: { index: 2 },
      row: { index: 0 },
    });
    expect(susp.text).toEqual([]);
    expect(h.pdf.chamadas).toEqual([
      ["setFillColor", 255, 241, 242],
      ["rect", 1, 2, 30, 12, "F"],
    ]);
    h.pdf.chamadas = [];
    for (const [col, lin] of [
      [2, 1],
      [0, 0],
      [1, 0],
    ]) {
      const c = mk();
      op.willDrawCell({
        section: "body",
        cell: c,
        column: { index: col },
        row: { index: lin },
      });
      expect(c.text).toEqual([]);
    }
    expect(h.pdf.chamadas).toEqual([]);
  });

  it("didDrawCell redesenha cada trecho: negrito, caixa do modulo, alerta e cor normal", async () => {
    const op = await geraPdf([reg("1", { suspeito: true }), reg("2")], 2);
    const roda = (col, lin, texto, fontSize = 9) => {
      const cell = {
        x: 10,
        y: 20,
        width: 100,
        height: 30,
        text: texto,
        styles: { fontSize },
        padding: (lado) => (lado === "left" ? 4 : 6),
      };
      const dados = {
        section: "body",
        cell,
        column: { index: col },
        row: { index: lin },
      };
      op.willDrawCell(dados);
      h.pdf.chamadas = [];
      op.didDrawCell(dados);
      return h.pdf.chamadas;
    };
    const passo = (9 / 2) * 1.5;
    const cab = { text: ["a"], styles: { fontSize: 9 }, padding: () => 0 };
    h.pdf.chamadas = [];
    op.didDrawCell({
      section: "head",
      cell: cab,
      column: { index: 0 },
      row: { index: 0 },
    });
    expect(h.pdf.chamadas).toEqual([]);
    expect(roda(0, 0, ["data", "", "Nome", "perfil"])).toEqual([
      ["setFont", "helvetica", "normal"],
      ["setFontSize", 9],
      ["setTextColor", 30, 41, 59],
      ["text", "data", 14, 26, { baseline: "top" }],
      ["setFont", "helvetica", "bold"],
      ["setFontSize", 9],
      ["setTextColor", 15, 23, 42],
      ["text", "Nome", 14, 26 + 2 * passo, { baseline: "top" }],
      ["setFont", "helvetica", "normal"],
      ["setFontSize", 9],
      ["setTextColor", 30, 41, 59],
      ["text", "perfil", 14, 26 + 3 * passo, { baseline: "top" }],
    ]);
    expect(roda(1, 0, ["Acao", "Modulo", "", "desc"])).toEqual([
      ["setFont", "helvetica", "bold"],
      ["setFontSize", 9],
      ["setTextColor", 15, 23, 42],
      ["text", "Acao", 14, 26, { baseline: "top" }],
      ["setFont", "helvetica", "bold"],
      ["setFontSize", 9],
      ["setFillColor", 226, 247, 242],
      ["roundedRect", 13, 26 + passo - 0.5, 12, passo + 1, 1, 1, "F"],
      ["setTextColor", 0, 127, 107],
      ["text", "Modulo", 14, 26 + passo, { baseline: "top" }],
      ["setFont", "helvetica", "normal"],
      ["setFontSize", 9],
      ["setTextColor", 30, 41, 59],
      ["text", "desc", 14, 26 + 3 * passo, { baseline: "top" }],
    ]);
    expect(roda(2, 0, ["Ação suspeita"], 8)).toEqual([
      ["setFont", "helvetica", "normal"],
      ["setFontSize", 8],
      ["setTextColor", 153, 27, 27],
      ["text", "Ação suspeita", 14, 26, { baseline: "top" }],
    ]);
    expect(roda(2, 1, ["Sem sinalização"], 8)).toEqual([
      ["setFont", "helvetica", "normal"],
      ["setFontSize", 8],
      ["setTextColor", 30, 41, 59],
      ["text", "Sem sinalização", 14, 26, { baseline: "top" }],
    ]);
    h.pdf.chamadas = [];
    op.didDrawCell({
      section: "body",
      cell: { styles: { fontSize: 9 }, padding: () => 0, x: 0, y: 0 },
      column: { index: 0 },
      row: { index: 0 },
    });
    expect(h.pdf.chamadas).toEqual([]);
  });

  it("modo so suspeitas e ordem asc no contexto do PDF; aviso parcial no topo", async () => {
    prepara([reg("1", { suspeito: true }), reg("2")], { total: 9 });
    const user = userEvent.setup();
    await carrega();
    await user.click(screen.getByLabelText("Mostrar apenas ações suspeitas"));
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Ordenação" }),
      "asc",
    );
    await user.click(screen.getByRole("button", { name: "Exportar / PDF" }));
    await user.click(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    );
    await waitFor(() => expect(h.pdf.save).toHaveBeenCalled());
    h.pdf.chamadas = [];
    h.pdf.opcoes.willDrawPage();
    const textos = h.pdf.chamadas
      .filter(([m]) => m === "text")
      .map(([, t]) => t);
    expect(textos).toContain("Apenas ações suspeitas | Mais antigas primeiro");
    expect(textos).toContainEqual([
      "Mostrando as 2 ações mais recentes de 9 no total.",
    ]);
    expect(h.pdf.opcoes.body).toHaveLength(1);
    expect(h.pdf.opcoes.margin.top).toBe(44 + 5 + 4 + 8);
  });
});
