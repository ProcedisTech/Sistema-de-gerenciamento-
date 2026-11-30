import React from "react";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlanosTab } from "./PlanosTab.jsx";

const h = vi.hoisted(() => ({ modalProps: [], toast: null }));

vi.mock("../../services/api.js", () => ({
  planejamentosApi: {
    listarPorPaciente: vi.fn(),
    detalhe: vi.fn(),
    atualizarItem: vi.fn(),
    adicionarItem: vi.fn(),
    removerItem: vi.fn(),
    alterarStatus: vi.fn(),
    criar: vi.fn(),
    salvar: vi.fn(),
  },
  procedimentosApi: { byPaciente: vi.fn().mockResolvedValue([]) },
  pacientesGaleriaApi: { list: vi.fn().mockResolvedValue([]) },
  pacientesApi: {
    get: vi.fn().mockResolvedValue({ id: "pac-1", nome: "Paciente Teste" }),
  },
  termosApi: { resolver: vi.fn().mockResolvedValue({ faltantes: [] }) },
  getApiErrorDetail: (e) => e?.detalheApi || "",
}));

vi.mock("../../hooks/useProcedimentosOptions.js", () => ({
  useProcedimentosOptions: () => ({
    options: [
      { id: "cat-1", nomeProcedimento: "Botox Testa", valorPadrao: 1200 },
      {
        id: "cat-2",
        nomeProcedimento: "Preenchimento Labial",
        valorPadrao: 1800,
      },
    ],
    loading: false,
  }),
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ canSeeOrcamentos: true, canEditPrecosOrcados: true }),
}));

vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

vi.mock("../../contexts/useToast.js", () => ({ useToast: () => h.toast }));

vi.mock("./PlanoItemEditModal.jsx", () => ({
  PlanoItemEditModal: (props) => {
    h.modalProps.push(props);
    return null;
  },
}));

const { planejamentosApi } = await import("../../services/api.js");

const ID_PLANO = "00000000-0000-0000-0000-000000000001";
const ID_A = "11111111-1111-1111-1111-111111111111";
const ID_B = "22222222-2222-2222-2222-222222222222";

const plano = {
  id: ID_PLANO,
  planejamentoId: ID_PLANO,
  statusCodigo: "ativo",
  statusNome: "Em andamento",
  observacao: "Protocolo",
  itens: [
    {
      id: ID_A,
      planejamentoItemId: ID_A,
      catalogoProcedimentoSaudeId: "cat-1",
      catalogoNome: "Botox Testa",
      valorOrcado: 1200,
      dataPlanejada: null,
      statusItem: null,
    },
    {
      id: ID_B,
      planejamentoItemId: ID_B,
      catalogoProcedimentoSaudeId: "cat-2",
      catalogoNome: "Preenchimento Labial",
      valorOrcado: 1800,
      dataPlanejada: null,
      statusItem: null,
    },
  ],
};

const paciente = { id: "pac-1", nome: "Paciente Teste" };

async function esperar(ms = 50) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

function montar(props = {}) {
  return render(
    <PlanosTab
      variant="profile"
      pacienteId="pac-1"
      paciente={paciente}
      roleUserId="ru-1"
      {...props}
    />,
  );
}

describe("PlanosTab · lote 41 · rede das ações do componente", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.modalProps.length = 0;
    h.toast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn(),
    };
    planejamentosApi.listarPorPaciente.mockResolvedValue([plano]);
    planejamentosApi.detalhe.mockResolvedValue(plano);
    planejamentosApi.salvar.mockResolvedValue(plano);
    planejamentosApi.criar.mockResolvedValue({ planejamentoId: ID_PLANO });
    if (!window.matchMedia) {
      window.matchMedia = vi.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));
    }
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('perfil: não mostra "Novo plano"', async () => {
    montar();
    await esperar(60);
    expect(screen.queryByRole("button", { name: /novo plano/i })).toBeNull();
  });

  it('consulta: mostra "Novo plano" e o clique chama criar uma vez', async () => {
    montar({ variant: "consulta" });
    await esperar(60);
    fireEvent.click(screen.getByRole("button", { name: /novo plano/i }));
    await esperar(60);
    expect(planejamentosApi.criar).toHaveBeenCalledTimes(1);
  });

  it("consulta: erro 409 ao criar avisa por toast.error", async () => {
    const e409 = Object.assign(new Error("x"), {
      status: 409,
      detalheApi: "Já existe plano ativo.",
    });
    planejamentosApi.criar.mockRejectedValue(e409);
    montar({ variant: "consulta" });
    await esperar(60);
    fireEvent.click(screen.getByRole("button", { name: /novo plano/i }));
    await esperar(60);
    expect(h.toast.error).toHaveBeenCalledWith("Já existe plano ativo.");
  });

  it("consulta: erro comum ao criar mostra a mensagem na tela, sem toast", async () => {
    planejamentosApi.criar.mockRejectedValue(
      Object.assign(new Error("boom"), { status: 500 }),
    );
    montar({ variant: "consulta" });
    await esperar(60);
    fireEvent.click(screen.getByRole("button", { name: /novo plano/i }));
    await esperar(60);
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(screen.getByText("boom")).toBeTruthy();
  });

  it('perfil: "Iniciar" do item chama onStartAttendance com paciente e lote de um item', async () => {
    const onStart = vi.fn();
    montar({ onStartAttendance: onStart });
    await esperar(60);
    fireEvent.click(screen.getAllByTitle("Iniciar atendimento")[0]);
    await esperar(60);
    expect(onStart).toHaveBeenCalledTimes(1);
    const [pac, dados] = onStart.mock.calls[0];
    expect(pac).toBe(paciente);
    expect(dados).toMatchObject({
      procedimentoNome: "Botox Testa",
      catalogoProcedimentoSaudeId: "cat-1",
      planejamentoItemId: ID_A,
      tipoProcedimentoCodigo: "",
      isAgendaRetorno: false,
      fromAgendaSlot: false,
      agendaId: null,
    });
    expect(dados.lote).toHaveLength(1);
    expect(dados).not.toHaveProperty("procedimentoFeitoOrigemId");
  });

  it('perfil: sem onStartAttendance o "Iniciar" não quebra', async () => {
    montar();
    await esperar(60);
    fireEvent.click(screen.getAllByTitle("Iniciar atendimento")[0]);
    await esperar(60);
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it('perfil: "Iniciar selecionados" manda os dois itens no lote e limpa a seleção', async () => {
    const onStart = vi.fn();
    montar({ onStartAttendance: onStart });
    await esperar(60);
    const sel = screen.getAllByLabelText("Selecionar procedimento");
    fireEvent.click(sel[0]);
    fireEvent.click(sel[1]);
    await esperar(30);
    fireEvent.click(
      screen.getByRole("button", { name: /iniciar selecionados/i }),
    );
    await esperar(60);
    expect(onStart).toHaveBeenCalledTimes(1);
    const [pac, dados] = onStart.mock.calls[0];
    expect(pac).toBe(paciente);
    expect(dados.lote).toHaveLength(2);
    expect(dados.lote.map((l) => l.planejamentoItemId).sort()).toEqual([
      ID_A,
      ID_B,
    ]);
    expect(dados.isAgendaRetorno).toBe(false);
    expect(
      screen.queryByRole("button", { name: /iniciar selecionados/i }),
    ).toBeNull();
  });

  it("perfil: agendar em lote sem onAgendarItem avisa por toast.error", async () => {
    montar();
    await esperar(60);
    fireEvent.click(screen.getAllByLabelText("Selecionar procedimento")[0]);
    await esperar(30);
    fireEvent.click(screen.getByRole("button", { name: /agendar juntos/i }));
    await esperar(30);
    fireEvent.click(screen.getByText("Amanhã"));
    await esperar(60);
    expect(h.toast.error).toHaveBeenCalledWith(
      "Agendamento de plano não disponível nesta visualização.",
    );
    expect(planejamentosApi.salvar).not.toHaveBeenCalled();
  });

  it('perfil: agendar em lote com "Em 7 dias" entrega ao onAgendarItem dois itens com data', async () => {
    const onAgendar = vi.fn();
    montar({ onAgendarItem: onAgendar });
    await esperar(60);
    const sel = screen.getAllByLabelText("Selecionar procedimento");
    fireEvent.click(sel[0]);
    fireEvent.click(sel[1]);
    await esperar(30);
    fireEvent.click(screen.getByRole("button", { name: /agendar juntos/i }));
    await esperar(30);
    fireEvent.click(screen.getByText("Em 7 dias"));
    await esperar(60);
    expect(onAgendar).toHaveBeenCalledTimes(1);
    const itens = onAgendar.mock.calls[0][0];
    expect(itens).toHaveLength(2);
    expect(
      itens.every((i) => /^\d{4}-\d{2}-\d{2}$/.test(i.dataPlanejada)),
    ).toBe(true);
    expect(typeof onAgendar.mock.calls[0][1]).toBe("function");
  });

  it('consulta: "Iniciar" do item chama onSelectProcedimentoParaConsulta, não onStartAttendance', async () => {
    const onSel = vi.fn();
    const onStart = vi.fn();
    montar({
      variant: "consulta",
      onSelectProcedimentoParaConsulta: onSel,
      onStartAttendance: onStart,
    });
    await esperar(80);
    const botoes = screen.queryAllByTitle("Iniciar atendimento");
    expect(botoes.length).toBeGreaterThan(0);
    fireEvent.click(botoes[0]);
    await esperar(60);
    expect(onSel).toHaveBeenCalledTimes(1);
    expect(onSel.mock.calls[0][0]).toMatchObject({
      catalogoProcedimentoSaudeId: "cat-1",
    });
    expect(onStart).not.toHaveBeenCalled();
  });

  it("modal de edição: recebe as props do componente e fecha sem aviso quando nada mudou", async () => {
    montar();
    await esperar(60);
    const p = h.modalProps[h.modalProps.length - 1];
    expect(p.open).toBe(false);
    expect(p.catalogoLoading).toBe(false);
    expect(p.catalogoOptions).toHaveLength(2);
    expect(typeof p.onClose).toBe("function");
    expect(typeof p.onSave).toBe("function");
    expect(Object.keys(p).sort()).toMatchInlineSnapshot(`
      [
        "canEditPreco",
        "catalogoLoading",
        "catalogoOptions",
        "item",
        "mutating",
        "onClose",
        "onSave",
        "open",
      ]
    `);
    act(() => p.onClose());
    expect(h.toast.info).not.toHaveBeenCalled();
  });
});
