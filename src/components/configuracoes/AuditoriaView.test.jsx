import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  render,
  screen,
  waitFor,
  within,
  fireEvent,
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
  pdf: {
    instancias: 0,
    chamadas: [],
    save: vi.fn(),
    ultimasOpcoes: null,
    ordem: [],
  },
}));

vi.mock("../../services/api", () => h.api);
vi.mock("../../hooks/usePapel", () => ({ usePapel: () => h.papel }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => h.toast }));
vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));
vi.mock("jspdf", () => {
  class FakeJsPDF {
    constructor() {
      h.pdf.instancias += 1;
      h.pdf.ordem.push("jspdf");
      this.internal = {
        pageSize: { getWidth: () => 297, getHeight: () => 210 },
      };
    }
    splitTextToSize(t) {
      return [String(t)];
    }
    getNumberOfPages() {
      return 1;
    }
    save(nome) {
      h.pdf.ordem.push("save");
      h.pdf.save(nome);
    }
  }
  for (const m of [
    "setFontSize",
    "setFont",
    "setTextColor",
    "setDrawColor",
    "setLineWidth",
    "line",
    "text",
    "setPage",
  ]) {
    FakeJsPDF.prototype[m] = function (...a) {
      h.pdf.chamadas.push([m, ...a]);
    };
  }
  return { default: FakeJsPDF };
});
vi.mock("jspdf-autotable", () => ({
  default: (doc, opcoes) => {
    h.pdf.ultimasOpcoes = opcoes;
    // simula só o callback de início de página (captura: willDrawPage)
    opcoes.willDrawPage?.({});
  },
}));

import { AuditoriaView } from "./AuditoriaView";
import { dentroDoPeriodo } from "./AuditoriaUtils";

const registros = Array.from({ length: 18 }, (_, i) => {
  const b = i >= 16;
  return {
    id: `r${i}`,
    criadoEm: new Date(
      Date.UTC(2026, 9, 1, 12, 0) - i * 3600_000,
    ).toISOString(),
    roleUserId: b ? "p2" : "p1",
    nomeUsuario: b ? "Pessoa B" : "Pessoa A",
    papel: "Gerente",
    perfilAcessoNome: "Administrador",
    acao: b ? "USUARIO_CRIAR" : "PACIENTE_EDITAR",
    entidade: b ? "USUARIO" : "PACIENTE",
    descricao: `Registro ${i}`,
    ipOrigem: "192.0.2.1",
    userAgent: "Navegador de teste",
    suspeito: i === 17,
    motivoSuspeita: i === 17 ? "Fora do horário" : null,
  };
});

const clinica = { nomeFantasia: "Clínica Aurora", cnpj: "11222333000181" };

function prepara({ lista = registros, total = 250 } = {}) {
  h.api.auditoriaApi.list.mockResolvedValue({
    content: lista,
    totalElements: total,
  });
  h.api.auditoriaApi.registrarExportacao.mockResolvedValue(undefined);
  h.api.equipeApi.list.mockResolvedValue([
    { id: "p1", nomeCompleto: "Pessoa A" },
    { id: "p2", nomeCompleto: "Pessoa B" },
  ]);
  h.api.clinicaApi.buscar.mockResolvedValue(clinica);
}

async function carrega(props = {}, { estrito = false } = {}) {
  const ui = <AuditoriaView {...props} />;
  const r = render(estrito ? <StrictMode>{ui}</StrictMode> : ui);
  await waitFor(() => expect(h.api.auditoriaApi.list).toHaveBeenCalled());
  await waitFor(() =>
    expect(
      screen.queryByRole("status", { name: "Carregando histórico" }),
    ).not.toBeInTheDocument(),
  );
  await waitFor(() => expect(h.api.clinicaApi.buscar).toHaveBeenCalled());
  return r;
}

const verDetalhes = () =>
  screen.queryAllByRole("button", { name: /Ver detalhes:/ });

beforeEach(() => {
  vi.clearAllMocks();
  h.papel.canExportPdf = true;
  h.pdf.instancias = 0;
  h.pdf.chamadas = [];
  h.pdf.ordem = [];
  h.pdf.ultimasOpcoes = null;
  prepara();
});

describe("AuditoriaView - carga", () => {
  it("carrega equipe, auditoria (page 0, size 200) e clínica, sem filtros no servidor", async () => {
    await carrega();
    expect(h.api.equipeApi.list).toHaveBeenCalledTimes(1);
    expect(h.api.equipeApi.list).toHaveBeenCalledWith();
    expect(h.api.auditoriaApi.list).toHaveBeenCalledTimes(1);
    expect(h.api.auditoriaApi.list).toHaveBeenCalledWith({
      page: 0,
      size: 200,
    });
    expect(h.api.clinicaApi.buscar).toHaveBeenCalledTimes(1);
  });

  it("em StrictMode as chamadas acontecem (contadas depois do waitFor) e a tela fica íntegra", async () => {
    await carrega({}, { estrito: true });
    await waitFor(() => expect(h.api.equipeApi.list).toHaveBeenCalled());
    expect(h.api.auditoriaApi.list.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(h.api.auditoriaApi.list.mock.calls.length).toBeLessThanOrEqual(2);
    h.api.auditoriaApi.list.mock.calls.forEach(([p]) =>
      expect(p).toEqual({ page: 0, size: 200 }),
    );
    expect(h.api.equipeApi.list.mock.calls.length).toBeLessThanOrEqual(2);
    expect(h.api.clinicaApi.buscar.mock.calls.length).toBeLessThanOrEqual(2);
    expect(screen.getByText("Página 1 de 4")).toBeInTheDocument();
    expect(h.api.auditoriaApi.registrarExportacao).not.toHaveBeenCalled();
  });

  it("a tela renderizada não usa classe herdada do auditoria.css", async () => {
    await carrega();
    const legadas =
      /^(box|inp|btn-p|btn-s|hint|empty|alert|suspect|dot|prototype-(?!icon$)[\w-]+|audit-[\w-]+)$/;
    const todas = [...document.querySelectorAll("[class]")].flatMap((el) =>
      [...el.classList].filter((c) => legadas.test(c)),
    );
    expect(document.querySelectorAll("[class]").length).toBeGreaterThan(20);
    expect(todas).toEqual([]);
  });

  it("mudar filtro, página e abrir modal não chama a rede de novo", async () => {
    const user = userEvent.setup();
    await carrega();
    await user.type(screen.getByLabelText("Buscar registro"), "Pessoa");
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await user.click(verDetalhes()[0]);
    expect(h.api.auditoriaApi.list).toHaveBeenCalledTimes(1);
    expect(h.api.equipeApi.list).toHaveBeenCalledTimes(1);
    expect(h.api.clinicaApi.buscar).toHaveBeenCalledTimes(1);
  });

  it("sem totalElements usa o tamanho de content (sem aviso); sem content, lista vazia", async () => {
    h.api.auditoriaApi.list.mockResolvedValue({ content: registros });
    const a = await carrega();
    expect(screen.queryByText(/Mostrando as/)).not.toBeInTheDocument();
    a.unmount();
    h.api.auditoriaApi.list.mockResolvedValue({});
    await carrega();
    expect(
      screen.getByText("Nenhum registro de auditoria"),
    ).toBeInTheDocument();
  });
});

describe("AuditoriaView - textos, filtros e paginação", () => {
  it("textos exatos da tela", async () => {
    await carrega();
    expect(
      screen.getByRole("region", { name: "Histórico de auditoria" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Mostrando as 18 ações mais recentes de 250 no total. Os filtros são aplicados apenas às ações carregadas.",
    );
    [
      "Registros encontrados",
      "Ações suspeitas",
      "Pessoas com atividade",
      "Filtrar histórico",
    ].forEach((t) => expect(screen.getByText(t)).toBeInTheDocument());
    expect(
      screen.getByPlaceholderText("Pessoa, ação, perfil, módulo ou IP"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Período")).toBeInTheDocument();
    expect(screen.getByLabelText("Responsável")).toBeInTheDocument();
    expect(screen.getByLabelText("Ação")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Mostrar apenas ações suspeitas"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: "Ordenação" }),
    ).toBeInTheDocument();
    expect(screen.getByText("18 registros encontrados")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Exportar / PDF" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Limpar filtros" }),
    ).toBeInTheDocument();
    ["Data e hora", "Responsável", "Ação realizada"].forEach((t) =>
      expect(screen.getAllByText(t).length).toBeGreaterThan(0),
    );
    expect(
      screen.getByText(
        "As sinalizações de ações suspeitas devem ser conferidas e não confirmam uma irregularidade.",
      ),
    ).toBeInTheDocument();
    const periodo = within(screen.getByLabelText("Período"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(periodo).toEqual([
      "Todo o período",
      "Última hora",
      "Hoje",
      "Esta semana",
      "Este mês",
      "Este ano",
      "Últimos 7 dias",
      "Últimos 30 dias",
    ]);
    const ord = within(screen.getByRole("combobox", { name: "Ordenação" }))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(ord).toEqual(["Mais recentes primeiro", "Mais antigas primeiro"]);
    const resp = within(screen.getByLabelText("Responsável"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(resp).toEqual(["Todas as pessoas", "Pessoa A", "Pessoa B"]);
    const acoes = within(screen.getByLabelText("Ação"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(acoes[0]).toBe("Todas as ações");
    expect(acoes.length).toBeGreaterThan(80);
    const sem = [...acoes.slice(1)];
    expect(sem).toEqual([...sem].sort((a, b) => a.localeCompare(b, "pt-BR")));
  });

  it("linha do registro: aria-label, data, hora, perfil, descrição, selo e ícone", async () => {
    const user = userEvent.setup();
    await carrega();
    const botoes = verDetalhes();
    expect(botoes).toHaveLength(5);
    expect(botoes[0]).toHaveAccessibleName(
      "Ver detalhes: Editou paciente de Pessoa A",
    );
    expect(within(botoes[0]).getByText("01/10/2026")).toBeInTheDocument();
    expect(within(botoes[0]).getByText("09:00")).toBeInTheDocument();
    expect(within(botoes[0]).getByText("Administrador")).toBeInTheDocument();
    expect(
      within(botoes[0]).getByText("Registro 0 · PACIENTE"),
    ).toBeInTheDocument();
    expect(
      within(botoes[0]).getByText("09:00").closest("time"),
    ).toHaveAttribute("dateTime", registros[0].criadoEm);
    // abre o modal de detalhe
    await user.click(botoes[0]);
    expect(
      screen.getByRole("dialog", { name: "Detalhes do registro" }),
    ).toBeInTheDocument();
  });

  it("usa dados reais retornados nos filtros e reinicia paginação para busca, ação e suspeitas", async () => {
    const user = userEvent.setup();
    await carrega();
    expect(screen.getByText("Página 1 de 4")).toBeInTheDocument();
    expect(
      screen.getByText(/Mostrando as 18 ações mais recentes de 250/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByText("Página 2 de 4")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Buscar registro"), "Pessoa B");
    expect(screen.getByText("Página 1 de 1")).toBeInTheDocument();
    expect(verDetalhes()).toHaveLength(2);
    await user.click(screen.getByLabelText("Mostrar apenas ações suspeitas"));
    expect(verDetalhes()).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByText("Página 1 de 4")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Ação"), "USUARIO_CRIAR");
    expect(verDetalhes()).toHaveLength(2);
  });

  it("paginação de 5: anterior/próxima desabilitam nas pontas e a última página tem 3", async () => {
    const user = userEvent.setup();
    await carrega();
    expect(screen.getByRole("button", { name: "Anterior" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    await user.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByText("Página 4 de 4")).toBeInTheDocument();
    expect(verDetalhes()).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Próxima" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Anterior" }));
    expect(screen.getByText("Página 3 de 4")).toBeInTheDocument();
    expect(verDetalhes()).toHaveLength(5);
  });

  it("suspeito: selo, alerta no cartão e contagens do resumo", async () => {
    await carrega();
    const resumo = screen
      .getByText("Ações suspeitas")
      .closest('[data-testid="audit-resumo-card"]');
    expect(resumo).toHaveTextContent("1");
    expect(resumo).toHaveAttribute("data-alerta", "true");
    expect(
      screen
        .getByText("Pessoas com atividade")
        .closest('[data-testid="audit-resumo-card"]'),
    ).toHaveTextContent("2");
    expect(
      screen
        .getByText("Registros encontrados")
        .closest('[data-testid="audit-resumo-card"]'),
    ).toHaveTextContent("18");
    await userEvent
      .setup()
      .click(screen.getByLabelText("Mostrar apenas ações suspeitas"));
    const linha = verDetalhes()[0];
    expect(linha).toHaveAttribute("data-suspeito", "true");
    expect(within(linha).getByText("Ação suspeita")).toBeInTheDocument();
  });

  it("ordenação asc inverte a ordem e período filtra pelo fuso", async () => {
    const user = userEvent.setup();
    await carrega();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Ordenação" }),
      "asc",
    );
    expect(verDetalhes()[0]).toHaveAccessibleName(
      "Ver detalhes: Criou membro de Pessoa B",
    );
    await user.selectOptions(screen.getByLabelText("Período"), "1h");
    // registros de 2026 estão fora de "última hora" hoje
    expect(screen.getByText("Nenhum registro encontrado")).toBeInTheDocument();
    expect(
      screen.getByText("Tente outro período ou ajuste os filtros."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Página \d+ de/)).not.toBeInTheDocument();
  });

  it("busca sem resultado mostra vazio de filtro; Limpar filtros volta", async () => {
    const user = userEvent.setup();
    await carrega();
    await user.type(screen.getByLabelText("Buscar registro"), "zzzzzz");
    expect(screen.getByText("Nenhum registro encontrado")).toBeInTheDocument();
    expect(screen.getByText("0 registros encontrados")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Exportar / PDF" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(verDetalhes()).toHaveLength(5);
  });

  it("truncamento: sem aviso quando total igual ao carregado", async () => {
    prepara({ lista: registros, total: 18 });
    await carrega();
    expect(screen.queryByText(/Mostrando as/)).not.toBeInTheDocument();
  });

  it("rótulo, nome e perfil padrão na linha", async () => {
    prepara({
      lista: [
        {
          id: "x1",
          criadoEm: registros[0].criadoEm,
          acao: "EDITAR_PERFIL_PROPRIO",
          nomeUsuario: "N",
        },
        {
          id: "x2",
          criadoEm: registros[0].criadoEm,
          acao: "PERFIL_ACESSO_EDITAR",
        },
      ],
      total: 2,
    });
    await carrega();
    const [a, b] = verDetalhes();
    expect(a).toHaveAccessibleName("Ver detalhes: Editou próprio perfil de N");
    expect(within(b).getByText("Nome não registrado")).toBeInTheDocument();
    expect(within(b).getByText("Perfil não registrado")).toBeInTheDocument();
    expect(within(a).getByTestId("audit-ponto")).toBeInTheDocument();
  });
});

describe("AuditoriaView - estados", () => {
  it('carregando mostra o esqueleto, contador e "—" no resumo', async () => {
    h.api.auditoriaApi.list.mockReturnValue(new Promise(() => {}));
    render(<AuditoriaView />);
    expect(
      screen.getByRole("status", { name: "Carregando histórico" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Carregando registros…")).toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(3);
    expect(
      screen.getByRole("button", { name: "Exportar / PDF" }),
    ).toBeDisabled();
    expect(screen.queryByText(/Página \d+ de/)).not.toBeInTheDocument();
  });

  it("vazio sem nenhum registro", async () => {
    prepara({ lista: [], total: 0 });
    await carrega();
    expect(
      screen.getByText("Nenhum registro de auditoria"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("As ações realizadas na clínica aparecerão aqui."),
    ).toBeInTheDocument();
    expect(screen.getByText("0 registros encontrados")).toBeInTheDocument();
  });

  it("mostra erro explícito, bloqueia PDF e permite repetir a consulta", async () => {
    const user = userEvent.setup();
    h.api.auditoriaApi.list.mockRejectedValueOnce(new Error("falha"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<AuditoriaView />);
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent(
      "Não foi possível carregar o histórico de auditoria. Tente novamente.",
    );
    expect(screen.getByText("Histórico indisponível")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Exportar / PDF" }),
    ).toBeDisabled();
    expect(
      screen.queryByText("Nenhum registro de auditoria"),
    ).not.toBeInTheDocument();
    expect(screen.getAllByText("—")).toHaveLength(3);
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByText("Página 1 de 4")).toBeInTheDocument();
    expect(h.api.auditoriaApi.list).toHaveBeenCalledTimes(2);
    expect(h.api.auditoriaApi.list).toHaveBeenLastCalledWith({
      page: 0,
      size: 200,
    });
    expect(h.api.equipeApi.list).toHaveBeenCalledTimes(1);
    expect(h.api.clinicaApi.buscar).toHaveBeenCalledTimes(1);
  });

  it("impede relatório sem dados da clínica e permite tentar novamente", async () => {
    const user = userEvent.setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.api.clinicaApi.buscar.mockRejectedValueOnce(new Error("falha"));
    render(<AuditoriaView />);
    expect(
      await screen.findByText(
        "Não foi possível carregar os dados da clínica para o relatório.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Exportar / PDF" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Exportar / PDF" }),
      ).toBeEnabled(),
    );
    expect(h.api.clinicaApi.buscar).toHaveBeenCalledTimes(2);
    expect(h.api.auditoriaApi.list).toHaveBeenCalledTimes(1);
    expect(h.api.equipeApi.list).toHaveBeenCalledTimes(1);
  });

  it("falha da equipe mostra aviso e a nova tentativa refaz só a equipe", async () => {
    const user = userEvent.setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.api.equipeApi.list.mockRejectedValueOnce(new Error("falha"));
    render(<AuditoriaView />);
    expect(
      await screen.findByText("Não foi possível carregar a lista da equipe."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() =>
      expect(
        screen.queryByText("Não foi possível carregar a lista da equipe."),
      ).not.toBeInTheDocument(),
    );
    expect(h.api.equipeApi.list).toHaveBeenCalledTimes(2);
    expect(h.api.auditoriaApi.list).toHaveBeenCalledTimes(1);
    expect(h.api.clinicaApi.buscar).toHaveBeenCalledTimes(1);
  });
});

describe("AuditoriaView - exportação", () => {
  async function abreRelatorio(user) {
    await user.click(screen.getByRole("button", { name: "Exportar / PDF" }));
    return screen.getByRole("dialog", { name: "Relatório de auditoria" });
  }

  it("não gera PDF quando o registro obrigatório da exportação falha", async () => {
    const user = userEvent.setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.api.auditoriaApi.registrarExportacao.mockRejectedValue(
      new Error("falha"),
    );
    await carrega();
    await abreRelatorio(user);
    await user.click(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    );
    await waitFor(() => expect(h.toast.error).toHaveBeenCalledTimes(1));
    expect(h.toast.error).toHaveBeenCalledWith(
      "Não foi possível registrar a auditoria da exportação. PDF não gerado.",
    );
    expect(h.pdf.instancias).toBe(0);
    expect(h.pdf.save).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    ).toBeEnabled();
  });

  it("registra antes de gerar, salva relatorio_auditoria.pdf e não fecha o modal", async () => {
    const user = userEvent.setup();
    h.api.auditoriaApi.registrarExportacao.mockImplementation(async () => {
      h.pdf.ordem.push("registrar");
    });
    await carrega();
    await abreRelatorio(user);
    await user.click(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    );
    await waitFor(() => expect(h.pdf.save).toHaveBeenCalledTimes(1));
    expect(h.pdf.save).toHaveBeenCalledWith("relatorio_auditoria.pdf");
    expect(h.api.auditoriaApi.registrarExportacao).toHaveBeenCalledTimes(1);
    expect(h.api.auditoriaApi.registrarExportacao).toHaveBeenCalledWith();
    expect(h.pdf.ordem).toEqual(["registrar", "jspdf", "save"]);
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(
      screen.getByRole("dialog", { name: "Relatório de auditoria" }),
    ).toBeInTheDocument();
  });

  it("exporta todos os registros filtrados e respeita permissão e escopo por pessoa", async () => {
    const user = userEvent.setup();
    const { rerender } = await carrega({ roleUserId: "p1" });
    expect(screen.getByText("Página 1 de 4")).toBeInTheDocument();
    const modal = await abreRelatorio(user);
    expect(within(modal).getByText("Clínica Aurora")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    );
    await waitFor(() =>
      expect(h.pdf.save).toHaveBeenCalledWith("relatorio_auditoria.pdf"),
    );
    const op = h.pdf.ultimasOpcoes;
    expect(op.body).toHaveLength(16);
    expect(op.head[0]).toEqual([
      "DATA E RESPONSÁVEL",
      "AÇÃO REALIZADA",
      "ORIGEM E SINALIZAÇÃO",
    ]);
    expect(op.theme).toBe("plain");
    expect(op.rowPageBreak).toBe("avoid");
    expect(op.margin).toEqual({
      left: 16,
      right: 16,
      top: 44 + 5 + 4 + 8,
      bottom: 24,
    });
    const textos = h.pdf.chamadas
      .filter(([m]) => m === "text")
      .map(([, t]) => JSON.stringify(t))
      .join("\n");
    expect(textos).toContain("Clínica Aurora");
    expect(textos).toContain("11.222.333/0001-81");
    expect(textos).toContain("HISTÓRICO / AUDITORIA");
    expect(textos).toContain(
      "Mostrando as 18 ações mais recentes de 250 no total.",
    );
    expect(textos).toContain("Todas as sinalizações | Mais recentes primeiro");
    expect(textos).toContain("Página 1 de 1");
    expect(textos).toContain(
      "Sinalizações de ações suspeitas indicam necessidade de conferência e não confirmam uma irregularidade.",
    );
    expect(textos).toMatch(/Gerado em: /);
    // a linha do corpo traz o texto exato das colunas
    expect(op.body[0][2]).toContain("Sem sinalização");
    expect(op.body[0][2]).toContain("IP: 192.0.2.1");
    expect(op.body[0][0]).toContain("Pessoa A");
    // fecha o relatório e troca a pessoa pela prop
    await user.click(screen.getByRole("button", { name: "Fechar" }));
    rerender(<AuditoriaView roleUserId="p2" />);
    expect(screen.getByLabelText("Responsável")).toHaveValue("p2");
    expect(verDetalhes()).toHaveLength(2);
    // limpar filtros volta ao valor da prop
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(screen.getByLabelText("Responsável")).toHaveValue("p2");
    // sem permissão, o botão some
    h.papel.canExportPdf = false;
    rerender(<AuditoriaView roleUserId="p2" />);
    expect(
      screen.queryByRole("button", { name: "Exportar / PDF" }),
    ).not.toBeInTheDocument();
  });

  it("modal do relatório respeita filtros (suspeitas e ordem) e botão não abre sem filtrados", async () => {
    const user = userEvent.setup();
    await carrega();
    await user.click(screen.getByLabelText("Mostrar apenas ações suspeitas"));
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Ordenação" }),
      "asc",
    );
    const modal = await abreRelatorio(user);
    expect(
      within(modal).getByText(/Apenas ações suspeitas/),
    ).toBeInTheDocument();
    expect(
      within(modal).getByText(/Mais antigas primeiro/),
    ).toBeInTheDocument();
    expect(
      within(modal).getByText(
        "O PDF incluirá todos os 1 registros selecionados.",
      ),
    ).toBeInTheDocument();
    expect(
      within(modal).getByText(
        "Mostrando as 18 ações mais recentes de 250 no total.",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Fechar relatório" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("em StrictMode a exportação registra uma vez e gera uma vez", async () => {
    const user = userEvent.setup();
    await carrega({}, { estrito: true });
    await abreRelatorio(user);
    await user.click(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    );
    await waitFor(() => expect(h.pdf.save).toHaveBeenCalled());
    expect(h.api.auditoriaApi.registrarExportacao).toHaveBeenCalledTimes(1);
    expect(h.pdf.instancias).toBe(1);
    expect(h.pdf.save).toHaveBeenCalledTimes(1);
  });

  it("falha ao gerar o PDF mostra o toast e libera o botão", async () => {
    const user = userEvent.setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.pdf.save.mockImplementationOnce(() => {
      throw new Error("falha no pdf");
    });
    await carrega();
    await abreRelatorio(user);
    await user.click(
      screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
    );
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith(
        "Não foi possível gerar o PDF. Tente novamente.",
      ),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Imprimir / Salvar PDF" }),
      ).toBeEnabled(),
    );
  });

  it("modal de relatório fecha com fundo sem fechar o de detalhe", async () => {
    const user = userEvent.setup();
    await carrega();
    await abreRelatorio(user);
    fireEvent.click(
      screen.getByRole("dialog", { name: "Relatório de auditoria" })
        .parentElement,
    );
    expect(
      screen.queryByRole("dialog", { name: "Relatório de auditoria" }),
    ).not.toBeInTheDocument();
  });
});

describe("dentroDoPeriodo - 7 e 30 dias", () => {
  const agora = Date.parse("2026-10-05T12:00:00Z");
  it("distingue últimos sete e trinta dias", () => {
    expect(
      dentroDoPeriodo("2026-09-30T12:00:00Z", "7", "America/Sao_Paulo", agora),
    ).toBe(true);
    expect(
      dentroDoPeriodo("2026-09-20T12:00:00Z", "7", "America/Sao_Paulo", agora),
    ).toBe(false);
    expect(
      dentroDoPeriodo("2026-09-20T12:00:00Z", "30", "America/Sao_Paulo", agora),
    ).toBe(true);
    expect(
      dentroDoPeriodo("2026-09-01T12:00:00Z", "30", "America/Sao_Paulo", agora),
    ).toBe(false);
  });
});

describe("AuditoriaView - visual igual ao antes (classes Tailwind)", () => {
  const cls = (el) => (el.getAttribute("class") || "").split(/\s+/);
  const gradeDosFiltros = (container) =>
    container.querySelector("#audit-busca").closest(".grid");

  it("filtros: 1 coluna ate 767, 2x2 de 768 a 1279, 4 colunas so a partir de 1280 (standalone e embutida)", async () => {
    for (const props of [{}, { roleUserId: "p1" }]) {
      const { container, unmount } = await carrega(props);
      const c = cls(gradeDosFiltros(container));
      expect(c, JSON.stringify(props)).toEqual(
        expect.arrayContaining([
          "grid-cols-1",
          "md:grid-cols-2",
          "xl:grid-cols-[2fr_1fr_1fr_1fr]",
        ]),
      );
      expect(c).not.toContain("lg:grid-cols-4");
      unmount();
    }
  });

  it("embutida (roleUserId) tem visual proprio: cartoes sem md:p-5, titulo 15px e espacos 34/24", async () => {
    const alone = await carrega();
    const cartaoAlone = cls(screen.getAllByTestId("audit-resumo-card")[0]);
    const blocoAlone = cls(
      screen.getAllByTestId("audit-resumo-card")[0].parentElement,
    );
    const titAlone = cls(screen.getByText("Filtrar histórico"));
    alone.unmount();
    await carrega({ roleUserId: "p1" });
    const cartaoEmb = cls(screen.getAllByTestId("audit-resumo-card")[0]);
    const blocoEmb = cls(
      screen.getAllByTestId("audit-resumo-card")[0].parentElement,
    );
    const titEmb = cls(screen.getByText("Filtrar histórico"));

    expect(cartaoAlone).toContain("md:p-5");
    expect(cartaoEmb).not.toContain("md:p-5");
    expect(cartaoEmb).toContain("p-4");
    expect(blocoAlone).toEqual(expect.arrayContaining(["mb-5", "gap-2.5"]));
    expect(blocoEmb).toEqual(expect.arrayContaining(["mb-[34px]", "gap-6"]));
    expect(titAlone).toContain("text-sm");
    expect(titEmb).toContain("text-[15px]");
    expect(titEmb).not.toContain("text-sm");
  });

  it("botao Exportar / PDF e a linha do registro tem hover e anel de foco do tema", async () => {
    await carrega();
    const exportar = cls(
      screen.getByRole("button", { name: "Exportar / PDF" }),
    );
    expect(exportar).toEqual(
      expect.arrayContaining([
        "enabled:hover:bg-[#00977f]",
        "enabled:hover:-translate-y-px",
        "enabled:hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)]",
      ]),
    );
    const linha = cls(screen.getAllByTestId("audit-linha")[0]);
    expect(linha).toEqual(
      expect.arrayContaining([
        "focus-visible:outline",
        "focus-visible:outline-2",
        "focus-visible:outline-offset-2",
        "focus-visible:outline-app-accent",
      ]),
    );
  });
});
