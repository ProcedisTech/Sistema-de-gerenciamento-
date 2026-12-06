import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HorarioClinicaPanel } from "./HorarioClinicaPanel.jsx";

const api = vi.hoisted(() => ({ buscar: vi.fn(), atualizar: vi.fn() }));
const avisos = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const papel = vi.hoisted(() => ({ isDono: true }));
const org = vi.hoisted(() => ({ orgId: "org-1" }));

vi.mock("../../services/api.js", () => ({
  organizacoesHorariosApi: {
    buscar: (...a) => api.buscar(...a),
    atualizar: (...a) => api.atualizar(...a),
  },
  getApiErrorToastMessage: (erro, reserva) => erro?.message || reserva,
}));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ isDono: papel.isDono }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: avisos.success, error: avisos.error }),
}));
vi.mock("../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgId: org.orgId }),
}));

const item = (diaSemana, horaInicio, horaFim, extra = {}) => ({
  id: `h${diaSemana}${horaInicio}`,
  diaSemana,
  horaInicio,
  horaFim,
  ativo: true,
  ...extra,
});
const salvar = () => screen.getByRole("button", { name: "Salvar" });
const tempo = (dia, quem, n = 1) =>
  screen.getByLabelText(`${dia}, ${quem} do turno ${n}`);
function clicarProps(botao) {
  const chave = Object.keys(botao).find((n) => n.startsWith("__reactProps"));
  botao[chave].onClick();
}

beforeEach(() => {
  papel.isDono = true;
  org.orgId = "org-1";
  api.buscar.mockReset().mockResolvedValue([]);
  api.atualizar.mockReset().mockResolvedValue({});
  avisos.success.mockReset();
  avisos.error.mockReset();
});
afterEach(() => cleanup());

describe("HorarioClinicaPanel: rede de caracterizacao", () => {
  it("enquanto carrega nao mostra Salvar nem dias; depois mostra titulo e texto de ajuda", async () => {
    let soltar;
    api.buscar.mockReturnValue(new Promise((r) => (soltar = r)));
    render(<HorarioClinicaPanel />);
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      "Horários de funcionamento",
    );
    await act(async () => soltar([]));
    expect(await screen.findByRole("button", { name: "Salvar" })).toBeTruthy();
    expect(screen.getAllByRole("switch")).toHaveLength(7);
    expect(
      screen.getByText(/Dias desligados aparecem como Fechado\./).textContent
        .length,
    ).toBe(96);
  });

  it("Dono nao ve a faixa de aviso; Salvar sem alteracao fica desabilitado e cinza", async () => {
    render(<HorarioClinicaPanel />);
    await screen.findByRole("button", { name: "Salvar" });
    expect(screen.queryByRole("status")).toBeNull();
    expect(salvar()).toBeDisabled();
    expect(salvar().hasAttribute("title")).toBe(false);
    // barra fixa (06/12): Salvar apagado por disabled, mesma cor da barra do perfil de acesso
    expect(salvar().className).toContain("disabled:cursor-not-allowed");
    expect(screen.queryByText("Alterações não salvas")).toBeNull();
  });

  it("nao-Dono ve a faixa com os dois textos e Salvar nunca habilita", async () => {
    papel.isDono = false;
    api.buscar.mockResolvedValue([item(1, "08:00:00", "12:00:00")]);
    render(<HorarioClinicaPanel />);
    const faixa = await screen.findByRole("status");
    expect(faixa.querySelectorAll("p")).toHaveLength(2);
    expect(faixa.textContent).toContain("Exclusivo do Dono");
    expect(faixa.textContent).toContain(
      "Apenas o Dono da clínica pode alterar os horários gerais de funcionamento.",
    );
    await screen.findByRole("switch", { name: "Segunda-feira ativo" });
    fireEvent.click(
      screen.getByRole("switch", { name: "Terça-feira inativo" }),
    );
    expect(salvar()).toBeDisabled();
    expect(salvar().className).toContain("disabled:cursor-not-allowed");
  });

  it("ignora itens inativos, nulos e fora de 0..6; corta segundos e mostra turnos do servidor", async () => {
    api.buscar.mockResolvedValue([
      item(0, "09:00:00", "10:00:00", { ativo: false }),
      null,
      item(7, "08:00", "09:00"),
      item(-1, "08:00", "09:00"),
      item(1.5, "08:00", "09:00"),
      item("3", "13:30:45", "17:15:10"),
      item(3, "08:00", "12:00"),
    ]);
    render(<HorarioClinicaPanel />);
    await screen.findByRole("switch", { name: "Quarta-feira ativo" });
    expect(
      screen.getByRole("switch", { name: "Domingo inativo" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("switch", { name: "Segunda-feira inativo" }),
    ).toBeTruthy();
    expect(tempo("Quarta-feira", "início", 1).value).toBe("13:30");
    expect(tempo("Quarta-feira", "fim", 1).value).toBe("17:15");
    expect(tempo("Quarta-feira", "início", 2).value).toBe("08:00");
    expect(salvar()).toBeDisabled();
  });

  it("falha de carga: alerta com texto, Salvar travado, aviso com fallback e nova busca ao tentar de novo", async () => {
    api.buscar.mockRejectedValueOnce({});
    api.buscar.mockResolvedValueOnce([item(2, "08:00", "09:00")]);
    render(<HorarioClinicaPanel />);
    const alerta = await screen.findByTestId("horario-clinica-load-error");
    expect(alerta.getAttribute("role")).toBe("alert");
    expect(alerta.textContent).toBe(
      "Não foi possível carregar os horários de funcionamento da clínica.Tentar novamente",
    );
    expect(avisos.error).toHaveBeenCalledWith("Erro ao carregar configurações");
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(salvar()).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await screen.findByRole("switch", { name: "Terça-feira ativo" });
    expect(api.buscar).toHaveBeenCalledTimes(2);
    expect(api.buscar).toHaveBeenLastCalledWith("org-1");
    expect(screen.queryByTestId("horario-clinica-load-error")).toBeNull();
  });

  it("sem organizacao nao busca; salvar nao chama o servidor mas avisa e invalida", async () => {
    org.orgId = null;
    const invalida = vi.fn();
    render(<HorarioClinicaPanel onDisponibilidadeInvalidate={invalida} />);
    await screen.findByRole("switch", { name: "Segunda-feira inativo" });
    expect(api.buscar).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("switch", { name: "Segunda-feira inativo" }),
    );
    await waitFor(() => expect(salvar()).toBeEnabled());
    fireEvent.click(salvar());
    await waitFor(() =>
      expect(avisos.success).toHaveBeenCalledWith("Configurações salvas"),
    );
    expect(api.atualizar).not.toHaveBeenCalled();
    expect(invalida).toHaveBeenCalledWith({ scope: "all" });
    expect(screen.queryByText("Alterações não salvas")).toBeNull();
  });

  it("editar horario habilita Salvar verde com aviso de nao salvo; PUT leva dias ordenados sem id e sem inativos", async () => {
    api.buscar.mockResolvedValue([
      item(5, "14:00:00", "18:00:00"),
      item(2, "08:00:00", "12:00:00"),
      item(2, "13:00:00", "17:00:00"),
    ]);
    render(<HorarioClinicaPanel />);
    await screen.findByRole("switch", { name: "Terça-feira ativo" });
    fireEvent.change(tempo("Terça-feira", "fim", 2), {
      target: { value: "18:30" },
    });
    await waitFor(() => expect(salvar()).toBeEnabled());
    // barra fixa (06/12): só Cancelar e Salvar, sem texto de estado
    expect(screen.queryByText("Alterações não salvas")).toBeNull();
    expect(salvar().className).toContain("bg-app-accent");
    fireEvent.click(salvar());
    await waitFor(() => expect(api.atualizar).toHaveBeenCalledTimes(1));
    expect(api.atualizar).toHaveBeenCalledWith("org-1", [
      { diaSemana: 2, horaInicio: "08:00", horaFim: "12:00" },
      { diaSemana: 2, horaInicio: "13:00", horaFim: "18:30" },
      { diaSemana: 5, horaInicio: "14:00", horaFim: "18:00" },
    ]);
    await waitFor(() =>
      expect(screen.queryByText("Alterações não salvas")).toBeNull(),
    );
    expect(salvar()).toBeDisabled();
  });

  it("enquanto salva mostra Salvando... e trava o botao", async () => {
    api.buscar.mockResolvedValue([item(1, "08:00", "12:00")]);
    let fim;
    api.atualizar.mockReturnValue(new Promise((r) => (fim = r)));
    render(<HorarioClinicaPanel />);
    await screen.findByRole("switch", { name: "Segunda-feira ativo" });
    fireEvent.click(
      screen.getByRole("switch", { name: "Terça-feira inativo" }),
    );
    await waitFor(() => expect(salvar()).toBeEnabled());
    fireEvent.click(salvar());
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Salvando..." }),
      ).toBeDisabled(),
    );
    expect(screen.queryByText("Alterações não salvas")).toBeNull();
    await act(async () => fim({}));
    await waitFor(() => expect(salvar()).toBeDisabled());
  });

  it("falha ao salvar sem mensagem usa o texto padrao e nao invalida", async () => {
    api.buscar.mockResolvedValue([item(1, "08:00", "12:00")]);
    api.atualizar.mockRejectedValue({});
    const invalida = vi.fn();
    render(<HorarioClinicaPanel onDisponibilidadeInvalidate={invalida} />);
    await screen.findByRole("switch", { name: "Segunda-feira ativo" });
    fireEvent.click(
      screen.getByRole("switch", { name: "Terça-feira inativo" }),
    );
    await waitFor(() => expect(salvar()).toBeEnabled());
    fireEvent.click(salvar());
    await waitFor(() =>
      expect(avisos.error).toHaveBeenCalledWith("Erro ao salvar"),
    );
    expect(invalida).not.toHaveBeenCalled();
    expect(avisos.success).not.toHaveBeenCalled();
  });

  it("horario final igual ou antes do inicial: Salvar trava e a chamada direta so avisa", async () => {
    api.buscar.mockResolvedValue([item(1, "10:00", "09:00")]);
    render(<HorarioClinicaPanel />);
    await screen.findByRole("switch", { name: "Segunda-feira ativo" });
    expect(salvar()).toBeDisabled();
    clicarProps(salvar());
    expect(avisos.error).toHaveBeenCalledWith(
      "Horário final deve ser depois do horário inicial",
    );
    expect(api.atualizar).not.toHaveBeenCalled();
    fireEvent.change(tempo("Segunda-feira", "fim"), {
      target: { value: "10:00" },
    });
    clicarProps(salvar());
    expect(avisos.error).toHaveBeenCalledTimes(2);
    fireEvent.change(tempo("Segunda-feira", "fim"), {
      target: { value: "11:00" },
    });
    await waitFor(() => expect(salvar()).toBeEnabled());
  });

  it("turnos sobrepostos no mesmo dia: Salvar trava e a chamada direta avisa a sobreposicao", async () => {
    api.buscar.mockResolvedValue([
      item(4, "08:00", "12:00"),
      item(4, "11:00", "15:00"),
    ]);
    render(<HorarioClinicaPanel />);
    await screen.findByRole("switch", { name: "Quinta-feira ativo" });
    expect(salvar()).toBeDisabled();
    clicarProps(salvar());
    expect(avisos.error).toHaveBeenCalledWith(
      "Existem turnos sobrepostos no mesmo dia — corrija antes de salvar",
    );
    expect(api.atualizar).not.toHaveBeenCalled();
  });

  it("dia desligado com turno invalido nao conta como erro", async () => {
    api.buscar.mockResolvedValue([item(1, "08:00", "12:00")]);
    render(<HorarioClinicaPanel />);
    await screen.findByRole("switch", { name: "Segunda-feira ativo" });
    fireEvent.change(tempo("Segunda-feira", "fim"), {
      target: { value: "07:00" },
    });
    expect(salvar()).toBeDisabled();
    fireEvent.click(
      screen.getByRole("switch", { name: "Segunda-feira ativo" }),
    );
    await waitFor(() => expect(salvar()).toBeEnabled());
    fireEvent.click(salvar());
    await waitFor(() =>
      expect(api.atualizar).toHaveBeenCalledWith("org-1", []),
    );
  });

  it("ficar sujo bloqueia o fechamento da aba (beforeunload); limpo, nao", async () => {
    api.buscar.mockResolvedValue([item(1, "08:00", "12:00")]);
    const onDirtyChange = vi.fn();
    const { unmount } = render(
      <HorarioClinicaPanel onDirtyChange={onDirtyChange} />,
    );
    await screen.findByRole("switch", { name: "Segunda-feira ativo" });
    const limpo = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(limpo);
    expect(limpo.defaultPrevented).toBe(false);
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    fireEvent.click(
      screen.getByRole("switch", { name: "Terça-feira inativo" }),
    );
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
    const sujo = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(sujo);
    expect(sujo.defaultPrevented).toBe(true);
    unmount();
    const depois = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(depois);
    expect(depois.defaultPrevented).toBe(false);
  });

  it("desfazer a edicao volta a ficar limpo", async () => {
    api.buscar.mockResolvedValue([item(1, "08:00", "12:00")]);
    const onDirtyChange = vi.fn();
    render(<HorarioClinicaPanel onDirtyChange={onDirtyChange} />);
    await screen.findByRole("switch", { name: "Segunda-feira ativo" });
    fireEvent.change(tempo("Segunda-feira", "fim"), {
      target: { value: "13:00" },
    });
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
    fireEvent.change(tempo("Segunda-feira", "fim"), {
      target: { value: "12:00" },
    });
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
    expect(salvar()).toBeDisabled();
  });
});
