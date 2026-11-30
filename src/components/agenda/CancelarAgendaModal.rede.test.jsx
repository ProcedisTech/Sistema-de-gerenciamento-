import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import CancelarAgendaModal from "./CancelarAgendaModal.jsx";
import { usePapel } from "../../hooks/usePapel.js";
import { motivosCancelamentoApi } from "../../services/api.js";

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: vi.fn() }));
vi.mock("../../services/api.js", () => ({
  motivosCancelamentoApi: { listar: vi.fn() },
  getApiErrorToastMessage: (_e, fallback) => fallback,
}));

const MOTIVOS = [
  {
    motivoCancelamentoId: "m1",
    codigo: "paciente",
    nome: "Paciente desistiu",
    ativo: true,
  },
  {
    motivoCancelamentoId: "m2",
    codigo: "OUTRO",
    nome: "Outro motivo",
    ativo: true,
  },
  { motivoCancelamentoId: "m3", codigo: "x", nome: "Inativo", ativo: false },
];

function abrir(props, papel = { canDeleteAgenda: true }) {
  usePapel.mockReturnValue(papel);
  return render(
    <CancelarAgendaModal onClose={vi.fn()} onConfirm={vi.fn()} {...props} />,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  motivosCancelamentoApi.listar.mockResolvedValue(MOTIVOS);
});

describe("CancelarAgendaModal (rede)", () => {
  it("sem permissao de apagar agenda nao desenha nada", async () => {
    const { container } = abrir({}, { canDeleteAgenda: false });
    await act(async () => {});
    expect(container.innerHTML).toBe("");
  });

  it("papel sem a chave canDeleteAgenda desenha o modal", async () => {
    abrir({}, {});
    expect(screen.getByText("Cancelar agendamento")).toBeTruthy();
    await screen.findByText("Paciente desistiu");
  });

  it("carrega motivos ativos e mostra Carregando antes", async () => {
    abrir({});
    expect(screen.getByText("Carregando motivos…")).toBeTruthy();
    await screen.findByText("Paciente desistiu");
    expect(screen.getByText("Outro motivo")).toBeTruthy();
    expect(screen.queryByText("Inativo")).toBeNull();
    expect(screen.queryByText("Carregando motivos…")).toBeNull();
  });

  it("falha ao carregar mostra mensagem", async () => {
    motivosCancelamentoApi.listar.mockRejectedValue(new Error("x"));
    abrir({});
    await screen.findByText(
      "Não foi possível carregar os motivos de cancelamento.",
    );
  });

  it("confirmar so habilita com motivo; OUTRO exige texto", async () => {
    abrir({});
    await screen.findByText("Paciente desistiu");
    const confirmar = screen.getByText("Confirmar cancelamento");
    expect(confirmar.disabled).toBe(true);
    fireEvent.click(screen.getByLabelText("Outro motivo"));
    expect(screen.getByText("Descreva o motivo *")).toBeTruthy();
    expect(confirmar.disabled).toBe(true);
    fireEvent.change(
      screen.getByPlaceholderText("Explique o motivo do cancelamento"),
      { target: { value: "  porque sim  " } },
    );
    expect(confirmar.disabled).toBe(false);
    expect(screen.getByText("14/500")).toBeTruthy();
  });

  it("confirmar chama onConfirm com motivo, texto aparado e retornos", async () => {
    const onConfirm = vi.fn();
    const retornos = [{ id: "r1", data: "2026-12-01", horaInicio: "10:00" }];
    abrir({ onConfirm, retornosVinculados: retornos });
    await screen.findByText("Paciente desistiu");
    expect(screen.getByText("Retorno vinculado detectado")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Paciente desistiu"));
    fireEvent.change(
      screen.getByPlaceholderText("Detalhes adicionais para a clínica"),
      { target: { value: " obs " } },
    );
    fireEvent.click(screen.getByText("Confirmar cancelamento"));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm.mock.calls[0][0]).toEqual({
      motivoCancelamentoId: "m1",
      motivoCancelamentoTexto: "obs",
      cancelarRetornos: retornos,
    });
  });

  it("desmarcar o retorno manda lista vazia e texto vazio vira undefined", async () => {
    const onConfirm = vi.fn();
    abrir({ onConfirm, retornosVinculados: [{ id: "r1" }, { id: "r2" }] });
    await screen.findByText("Paciente desistiu");
    expect(
      screen.getByText("Cancelar também os retornos com o mesmo motivo"),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByLabelText("Paciente desistiu"));
    fireEvent.click(screen.getByText("Confirmar cancelamento"));
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm.mock.calls[0][0]).toEqual({
      motivoCancelamentoId: "m1",
      motivoCancelamentoTexto: undefined,
      cancelarRetornos: [],
    });
  });

  it("Voltar e X chamam onClose; isSubmitting trava e troca o rotulo", async () => {
    const onClose = vi.fn();
    const { container } = abrir({ onClose, isSubmitting: true });
    await screen.findByText("Paciente desistiu");
    expect(screen.getByText("Cancelando...")).toBeTruthy();
    expect(screen.getByText("Voltar").disabled).toBe(true);
    fireEvent.click(container.querySelector("h2 + button"));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
