// Auditoria refeita, onda 1 (só tela): paginação real, dia, ícone, filtros em chips,
// números clicáveis, detalhe ao lado, "Para conferir" recolhido, exportar tudo e selo.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";

const h = vi.hoisted(() => ({
  api: {
    auditoriaApi: { list: vi.fn(), registrarExportacao: vi.fn() },
    equipeApi: { list: vi.fn() },
    clinicaApi: { buscar: vi.fn() },
  },
  papel: { canExportPdf: true },
  toast: { error: vi.fn() },
  csv: vi.fn(),
  pdf: vi.fn(),
}));

vi.mock("../../services/api", () => h.api);
vi.mock("../../hooks/usePapel", () => ({ usePapel: () => h.papel }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => h.toast }));
vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));
vi.mock("./auditoriaExportar", async (orig) => ({
  ...(await orig()),
  baixarCsv: (...a) => h.csv(...a),
  gerarRelatorioPdf: (...a) => h.pdf(...a),
}));

import { AuditoriaView } from "./AuditoriaView";

const agora = Date.now();
const HOJE = new Date(agora - 60 * 1000).toISOString();
const ONTEM = new Date(agora - 26 * 3600 * 1000).toISOString();
const reg = (id, extra = {}) => ({
  id,
  criadoEm: HOJE,
  roleUserId: "p1",
  nomeUsuario: "Ana Souza",
  perfilAcessoNome: "Recepção",
  acao: "EDITAR_PACIENTE",
  entidade: "Paciente",
  descricao: `Desc ${id}`,
  ...extra,
});

// Responde conforme os filtros pedidos: suspeito -> só sinalizadas; page -> fatia.
function servidor(todas, { total } = {}) {
  h.api.auditoriaApi.list.mockImplementation(async (o = {}) => {
    let l = todas;
    if (o.suspeito) l = l.filter((r) => r.suspeito);
    if (o.roleUserId) l = l.filter((r) => r.roleUserId === o.roleUserId);
    const size = o.size ?? 20;
    const page = o.page ?? 0;
    return {
      content: l.slice(page * size, (page + 1) * size),
      totalElements: total ?? l.length,
      totalPages: Math.ceil(l.length / size),
    };
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  h.papel.canExportPdf = true;
  h.api.auditoriaApi.registrarExportacao.mockResolvedValue(undefined);
  h.api.equipeApi.list.mockResolvedValue([{ id: "p1", nomeCompleto: "Ana Souza" }]);
  h.api.clinicaApi.buscar.mockResolvedValue({ nomeFantasia: "Clínica", cnpj: "" });
});

async function monta(props = {}) {
  const r = render(<AuditoriaView {...props} />);
  await waitFor(() =>
    expect(screen.queryByRole("status", { name: "Carregando histórico" })).toBeNull(),
  );
  return r;
}
const linhas = () => screen.queryAllByTestId("audit-linha");
const chamadas = () => h.api.auditoriaApi.list.mock.calls.map((c) => c[0]);

describe("AuditoriaView · onda 1", () => {
  it("pede 30 por vez ao servidor e separa a lista por dia", async () => {
    servidor([reg("a"), reg("b", { criadoEm: ONTEM })]);
    await monta();
    expect(chamadas()).toContainEqual({ page: 0, size: 30 });
    const dias = screen.getAllByTestId("audit-dia").map((d) => d.textContent);
    expect(dias[0]).toMatch(/^Hoje/);
    expect(dias[1]).toMatch(/^Ontem/);
    expect(linhas()).toHaveLength(2);
  });

  it("carregar mais pede a página seguinte e soma na lista", async () => {
    const todas = Array.from({ length: 45 }, (_, i) => reg(`r${i}`));
    servidor(todas);
    await monta();
    expect(linhas()).toHaveLength(30);
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais 30" }));
    await waitFor(() => expect(linhas()).toHaveLength(45));
    expect(chamadas()).toContainEqual({ page: 1, size: 30 });
    expect(screen.getByText(/Fim da lista · 45 ações/)).toBeInTheDocument();
  });

  it("ícone e nome por tipo; código fora do mapa não aparece com sublinhado", async () => {
    servidor([
      reg("a", { acao: "CANCELAR_AGENDA" }),
      reg("b", { acao: "ACAO_NOVA_QUALQUER" }),
    ]);
    await monta();
    const tipos = screen.getAllByTestId("audit-tipo").map((t) => t.dataset.tipo);
    expect(tipos).toEqual(expect.arrayContaining(["exc"]));
    expect(screen.queryByText(/_/)).toBeNull();
  });

  it("número 'Excluiu ou cancelou' filtra e vira chip; tirar o chip volta", async () => {
    servidor([reg("a", { acao: "CANCELAR_AGENDA" }), reg("b")]);
    await monta();
    fireEvent.click(screen.getByRole("button", { name: /Excluiu ou cancelou/ }));
    expect(linhas()).toHaveLength(1);
    const chip = screen.getByTestId("audit-chip");
    expect(chip).toHaveTextContent("Excluiu ou cancelou");
    fireEvent.click(within(chip).getByRole("button"));
    expect(linhas()).toHaveLength(2);
  });

  it("'Para conferir' (número e filtro) vai ao servidor com suspeito=true", async () => {
    servidor([reg("a", { suspeito: true }), reg("b")]);
    await monta();
    fireEvent.click(screen.getByRole("button", { name: /^Para conferir$/ }));
    await waitFor(() => expect(linhas()).toHaveLength(1));
    expect(chamadas()).toContainEqual({ suspeito: true, page: 0, size: 30 });
  });

  it("faixa 'Para conferir' abre recolhida e mostra ao pedir", async () => {
    servidor([reg("a", { suspeito: true, motivoSuspeita: "Fora do horário" })]);
    await monta();
    const faixa = await screen.findByRole("region", { name: "Para conferir" });
    expect(within(faixa).getByText(/Para conferir · 1/)).toBeInTheDocument();
    expect(within(faixa).queryByRole("button", { name: "Ver detalhes" })).toBeNull();
    fireEvent.click(within(faixa).getByRole("button", { name: /Mostrar/ }));
    fireEvent.click(within(faixa).getByRole("button", { name: "Ver detalhes" }));
    expect(screen.getByTestId("audit-detalhe")).toHaveTextContent("Fora do horário");
  });

  it("detalhe ao lado começa pelo que mudou e navega para a mais antiga", async () => {
    servidor([
      reg("a", {
        dadosAntigos: '{"nome":"Maria"}',
        dadosNovos: '{"nome":"Maria Lima"}',
      }),
      reg("b", { acao: "CRIAR_PACIENTE" }),
    ]);
    await monta();
    fireEvent.click(linhas()[0]);
    const painel = screen.getByTestId("audit-detalhe");
    expect(within(painel).getByRole("region", { name: "O que mudou" })).toHaveTextContent(
      "Maria Lima",
    );
    expect(within(painel).getByText("Dados técnicos (para o suporte)")).toBeInTheDocument();
    fireEvent.click(within(painel).getByRole("button", { name: /Mais antiga/ }));
    expect(screen.getByTestId("audit-detalhe")).toHaveTextContent("Criou paciente");
    fireEvent.click(screen.getByRole("button", { name: "Fechar detalhe" }));
    expect(screen.queryByTestId("audit-detalhe")).toBeNull();
  });

  it("selo sem prazo de guarda", async () => {
    servidor([reg("a")]);
    await monta();
    const selo = screen.getByTestId("audit-selo");
    expect(selo).toHaveTextContent("Não pode ser editado nem apagado");
    expect(selo.textContent).not.toMatch(/anos/);
  });

  it("exportar busca todas as páginas do filtro, registra e gera a planilha", async () => {
    const todas = Array.from({ length: 150 }, (_, i) => reg(`r${i}`));
    servidor(todas);
    await monta();
    fireEvent.click(screen.getByRole("button", { name: "Exportar" }));
    fireEvent.click(screen.getByRole("button", { name: /Planilha/ }));
    await waitFor(() => expect(h.csv).toHaveBeenCalled());
    expect(h.api.auditoriaApi.registrarExportacao).toHaveBeenCalled();
    expect(h.csv.mock.calls[0][0]).toHaveLength(150);
    expect(chamadas()).toContainEqual({ page: 1, size: 100 });
  });

  it("sem registrar a exportação, nada é exportado", async () => {
    servidor([reg("a")]);
    h.api.auditoriaApi.registrarExportacao.mockRejectedValue(new Error("x"));
    await monta();
    fireEvent.click(screen.getByRole("button", { name: "Exportar" }));
    fireEvent.click(screen.getByRole("button", { name: /PDF/ }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalled());
    expect(h.pdf).not.toHaveBeenCalled();
  });

  it("sem permissão de exportar não mostra o botão", async () => {
    h.papel.canExportPdf = false;
    servidor([reg("a")]);
    await monta();
    expect(screen.queryByRole("button", { name: "Exportar" })).toBeNull();
  });

  it("dentro da ficha da pessoa: filtra pela pessoa no servidor e esconde o seletor", async () => {
    servidor([reg("a"), reg("b", { roleUserId: "p2" })]);
    await monta({ roleUserId: "p1" });
    expect(chamadas()).toContainEqual({ roleUserId: "p1", page: 0, size: 30 });
    expect(screen.queryByRole("combobox", { name: "Pessoa" })).toBeNull();
    expect(linhas()).toHaveLength(1);
  });

  it("busca vai ao servidor depois de uma pausa", async () => {
    servidor([reg("a")]);
    await monta();
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar na auditoria" }), {
      target: { value: "ana" },
    });
    await waitFor(() =>
      expect(chamadas()).toContainEqual({ search: "ana", page: 0, size: 30 }),
    );
  });

  it("falha mostra o erro e tentar de novo pede outra vez", async () => {
    h.api.auditoriaApi.list.mockRejectedValue(new Error("x"));
    await monta();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar o histórico",
    );
    servidor([reg("a")]);
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(linhas()).toHaveLength(1));
  });

  it("sem nenhum registro mostra o vazio", async () => {
    servidor([]);
    await monta();
    expect(screen.getByText("Nenhum registro de auditoria")).toBeInTheDocument();
  });
});
