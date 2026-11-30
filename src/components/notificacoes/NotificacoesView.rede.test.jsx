import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import "@testing-library/jest-dom";
import NotificacoesView from "./NotificacoesView.jsx";

const api = vi.hoisted(() => ({
  contarNaoLidas: vi.fn(),
  listar: vi.fn(),
  marcarLida: vi.fn(),
  marcarTodasLidas: vi.fn(),
  deletar: vi.fn(),
  limparLidas: vi.fn(),
}));
const toastError = vi.hoisted(() => vi.fn());
vi.mock("../../services/api.js", () => ({ notificacoesApi: api }));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ error: toastError }),
}));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

const agora = () => new Date().toISOString();
const N = (id, tipo, extra = {}) => ({
  id,
  tipo,
  lida: false,
  criadoEm: agora(),
  payload: {},
  ...extra,
});

const montar = async (items, props = {}) => {
  api.contarNaoLidas.mockResolvedValue({
    count: items.filter((i) => !i.lida).length,
  });
  api.listar.mockResolvedValue({ content: items });
  const r = render(<NotificacoesView {...props} />);
  await waitFor(() => expect(api.listar).toHaveBeenCalled());
  await waitFor(() => expect(document.querySelector("h1")).not.toBeNull());
  await waitFor(() =>
    expect(
      document.querySelector("[aria-label='Excluir notificação']"),
    ).not.toBeNull(),
  );
  return r;
};

describe("rede · NotificacoesView", () => {
  beforeEach(() => {
    Object.values(api).forEach((f) => f.mockReset());
    toastError.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it("pede contagem e página 0 de 100", async () => {
    await montar([N("1", "agenda_cancelada")]);
    expect(api.listar).toHaveBeenCalledWith({ page: 0, size: 100 });
    expect(api.contarNaoLidas).toHaveBeenCalledTimes(1);
  });

  it("ícone e cor por tipo, inclusive transferência e tipo desconhecido", async () => {
    await montar(
      [
        "SUGESTAO_PROCEDIMENTO",
        "paciente_confirmou",
        "paciente_recusou",
        "paciente_sem_resposta",
        "agenda_cancelada",
        "agenda_reagendada",
        "agenda_profissional_transferido",
        "zzz",
      ].map((t, i) => N(String(i), t)),
    );
    const icones = [
      ...document.querySelectorAll("span[aria-hidden='true']"),
    ].filter((s) => s.querySelector("svg"));
    const resumo = icones.map((sp) => {
      const svg = sp.querySelector("svg");
      return `${sp.className.replace(/.*rounded-xl /, "")}|${svg
        .getAttribute("class")
        .split(" ")
        .find((c) => c.startsWith("lucide-") && c !== "lucide")}`;
    });
    expect(resumo).toMatchInlineSnapshot(`
      [
        "text-[#00a88e] bg-teal-50|lucide-stethoscope",
        "text-emerald-600 bg-emerald-50|lucide-circle-check",
        "text-red-600 bg-red-50|lucide-circle-x",
        "text-amber-600 bg-amber-50|lucide-circle-question-mark",
        "text-red-600 bg-red-50|lucide-calendar-x2",
        "text-blue-600 bg-blue-50|lucide-calendar-clock",
        "text-amber-700 bg-amber-50|lucide-arrow-left-right",
        "text-[#64748b] bg-[#f1f5f9]|lucide-circle-question-mark",
      ]
    `);
  });

  it("motivo aparece como Motivo: ... só quando existe (payload objeto ou texto JSON)", async () => {
    await montar([
      N("1", "agenda_cancelada", { payload: { motivo: "  Faltou luz " } }),
      N("2", "agenda_cancelada", {
        payload: JSON.stringify({ motivo: "Doente" }),
      }),
      N("3", "agenda_cancelada", { payload: { motivo: "   " } }),
      N("4", "agenda_cancelada", { payload: "{ruim" }),
    ]);
    const m = screen.getAllByText(/^Motivo:/);
    expect(m[0].getAttributeNames()).toEqual(["class"]);
    expect(m[0].previousElementSibling.tagName).toBe("P");
    expect(m[0].nextElementSibling.textContent).toBe("agora há pouco");
    expect(m.map((e) => e.textContent)).toEqual([
      "Motivo: Faltou luz",
      "Motivo: Doente",
    ]);
    expect([
      m[0].tagName,
      m[0].className,
      m[0].parentElement.tagName,
      m[0].parentElement.className,
    ]).toMatchInlineSnapshot(`
      [
        "SPAN",
        "inline-flex items-center gap-1 rounded-md border border-amber-200/70 bg-amber-50 px-2 py-0.5 text-[11.5px] font-medium text-amber-800",
        "DIV",
        "min-w-0 flex-1",
      ]
    `);
  });

  it("clicar no card não lido marca lida e vai ao catálogo ou à agenda", async () => {
    const cat = vi.fn();
    const ag = vi.fn();
    const mudou = vi.fn();
    api.marcarLida.mockResolvedValue({});
    await montar(
      [
        N("1", "SUGESTAO_PROCEDIMENTO", {
          payload: { nomeSugerido: "Peeling" },
        }),
        N("2", "agenda_cancelada", { lida: true }),
      ],
      {
        onNavigateToCatalogo: cat,
        onNavigateToAgenda: ag,
        onNotificacoesChanged: mudou,
      },
    );
    fireEvent.click(screen.getByText("Sugestão de procedimento: Peeling"));
    await waitFor(() => expect(cat).toHaveBeenCalledTimes(1));
    expect(api.marcarLida).toHaveBeenCalledWith("1");
    expect(mudou).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("Agendamento cancelado"));
    await waitFor(() => expect(ag).toHaveBeenCalledTimes(1));
    expect(api.marcarLida).toHaveBeenCalledTimes(1);
  });

  it("falha ao marcar como lida: aviso e não navega", async () => {
    const cat = vi.fn();
    api.marcarLida.mockRejectedValue(new Error("x"));
    await montar([N("1", "SUGESTAO_PROCEDIMENTO")], {
      onNavigateToCatalogo: cat,
    });
    fireEvent.click(screen.getByText("Sugestão de procedimento no catálogo"));
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Erro ao marcar como lida"),
    );
    expect(cat).not.toHaveBeenCalled();
  });

  it("excluir por clique e por teclado; falha devolve o item", async () => {
    api.deletar.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("x"));
    const mudou = vi.fn();
    await montar(
      [
        N("1", "agenda_cancelada", { payload: { pacienteNome: "Ana" } }),
        N("2", "agenda_cancelada", { payload: { pacienteNome: "Bia" } }),
      ],
      { onNotificacoesChanged: mudou },
    );
    const excluir = () =>
      screen.getAllByRole("button", { name: "Excluir notificação" });
    fireEvent.click(excluir()[0]);
    await waitFor(() => expect(api.deletar).toHaveBeenCalledWith("1"));
    await waitFor(() =>
      expect(screen.queryByText(/Ana/)).not.toBeInTheDocument(),
    );
    expect(mudou).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(excluir()[0], { key: "Enter" });
    await waitFor(() =>
      expect(toastError).toHaveBeenCalledWith("Erro ao excluir notificação"),
    );
    expect(screen.getByText(/Bia/)).toBeInTheDocument();
    expect(api.marcarLida).not.toHaveBeenCalled();
  });

  it("limpar lidas pede confirmação; marcar todas como lidas", async () => {
    api.marcarTodasLidas.mockResolvedValue({});
    api.limparLidas.mockResolvedValue({});
    const conf = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    await montar([
      N("1", "agenda_cancelada"),
      N("2", "agenda_cancelada", { lida: true }),
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Limpar lidas" }));
    expect(conf).toHaveBeenCalledWith(
      "Remover todas as notificações lidas? Esta ação não pode ser desfeita.",
    );
    expect(api.limparLidas).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Limpar lidas" }));
    await waitFor(() => expect(api.limparLidas).toHaveBeenCalledTimes(1));
    fireEvent.click(
      screen.getByRole("button", { name: "Marcar todas como lidas" }),
    );
    await waitFor(() => expect(api.marcarTodasLidas).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Marcar todas como lidas" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("filtros por chip com contagem", async () => {
    await montar([
      N("1", "agenda_cancelada"),
      N("2", "SUGESTAO_PROCEDIMENTO"),
      N("3", "paciente_confirmou"),
    ]);
    for (const n of [
      "Todas (3)",
      "Sugestões (1)",
      "Confirmações (1)",
      "Agenda (1)",
    ]) {
      expect(screen.getByRole("button", { name: n })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: "Agenda (1)" }));
    expect(
      screen.getAllByRole("button", { name: "Excluir notificação" }),
    ).toHaveLength(1);
  });

  it("falha ao carregar mostra erro e tenta de novo", async () => {
    api.contarNaoLidas.mockRejectedValueOnce(new Error("x"));
    api.listar.mockResolvedValue({ content: [] });
    render(<NotificacoesView onVoltar={() => {}} />);
    expect(
      await screen.findByText("Não foi possível carregar as notificações."),
    ).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith("Erro ao carregar notificações");
    api.contarNaoLidas.mockResolvedValue({ count: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(
      await screen.findByText("Nenhuma notificação neste filtro"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Voltar/ })).toBeInTheDocument();
  });
});
