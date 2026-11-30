import React from "react";
import * as tela from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HorarioSemanaEditor } from "./HorarioSemanaEditor.jsx";

const T = (horaInicio, horaFim) => ({ horaInicio, horaFim });
function semana(sobre = {}) {
  return Array.from(
    { length: 7 },
    (_, i) => sobre[i] ?? { ativo: false, turnos: [T("08:00", "18:00")] },
  );
}
function montar(props) {
  const onChange = vi.fn();
  tela.render(<HorarioSemanaEditor onChange={onChange} {...props} />);
  return onChange;
}

afterEach(() => tela.cleanup());

describe("editor de semana: rede de caracterizacao", () => {
  it("todos desmarcados mostra vazio e o botao de horario comercial", () => {
    const onChange = montar({ diasConfig: semana() });
    expect(tela.screen.getByText("Nenhum dia configurado")).toBeTruthy();
    const botao = tela.screen.getByRole("button", { name: /Usar hor/ });
    tela.fireEvent.click(botao);
    const r = onChange.mock.calls[0][0];
    expect(r).toHaveLength(7);
    expect(r.map((d) => d.ativo)).toEqual([
      false,
      true,
      true,
      true,
      true,
      true,
      false,
    ]);
    expect(r[1].turnos).toEqual([T("08:00", "18:00")]);
    expect(r[0].turnos).toEqual([]);
  });

  it("com dia ativo nao mostra vazio; switch pelo rotulo", () => {
    montar({
      diasConfig: semana({ 2: { ativo: true, turnos: [T("09:00", "12:00")] } }),
    });
    expect(tela.screen.queryByText("Nenhum dia configurado")).toBeNull();
    expect(
      tela.screen
        .getByRole("switch", { name: "Terça-feira ativo" })
        .getAttribute("aria-checked"),
    ).toBe("true");
    expect(
      tela.screen
        .getByRole("switch", { name: "Domingo inativo" })
        .getAttribute("aria-checked"),
    ).toBe("false");
    expect(tela.screen.getAllByRole("switch")).toHaveLength(7);
  });

  it("ligar dia mantem turnos; dia sem turnos recebe 08-18; desligar so zera ativo", () => {
    const dias = semana({
      1: { ativo: false, turnos: [T("10:00", "11:00")] },
      2: { ativo: false, turnos: [] },
      3: { ativo: true, turnos: [T("07:00", "09:00")] },
    });
    const onChange = montar({ diasConfig: dias });
    tela.fireEvent.click(
      tela.screen.getByRole("switch", { name: "Segunda-feira inativo" }),
    );
    expect(onChange.mock.calls[0][0][1]).toEqual({
      ativo: true,
      turnos: [T("10:00", "11:00")],
    });
    tela.fireEvent.click(
      tela.screen.getByRole("switch", { name: "Terça-feira inativo" }),
    );
    expect(onChange.mock.calls[1][0][2]).toEqual({
      ativo: true,
      turnos: [T("08:00", "18:00")],
    });
    tela.fireEvent.click(
      tela.screen.getByRole("switch", { name: "Quarta-feira ativo" }),
    );
    expect(onChange.mock.calls[2][0][3]).toEqual({
      ativo: false,
      turnos: [T("07:00", "09:00")],
    });
    expect(onChange.mock.calls[2][0][0]).toBe(dias[0]);
  });

  it("editar hora de inicio e fim chama onChange com o turno trocado", () => {
    const dias = semana({
      1: { ativo: true, turnos: [T("08:00", "12:00"), T("13:00", "18:00")] },
    });
    const onChange = montar({ diasConfig: dias });
    const ini = tela.screen.getByLabelText("Segunda-feira, início do turno 2");
    expect(ini.value).toBe("13:00");
    tela.fireEvent.change(ini, { target: { value: "14:00" } });
    expect(onChange.mock.calls[0][0][1].turnos).toEqual([
      T("08:00", "12:00"),
      T("14:00", "18:00"),
    ]);
    const fim = tela.screen.getByLabelText("Segunda-feira, fim do turno 1");
    tela.fireEvent.change(fim, { target: { value: "11:30" } });
    expect(onChange.mock.calls[1][0][1].turnos[0]).toEqual(T("08:00", "11:30"));
  });

  it("rotulos de turno: sem rotulo com 1, Tarde e Turno 3 com 3", () => {
    const um = semana({ 1: { ativo: true, turnos: [T("08:00", "12:00")] } });
    const { unmount } = tela.render(
      <HorarioSemanaEditor diasConfig={um} onChange={() => {}} />,
    );
    expect(tela.screen.queryByText("Tarde")).toBeNull();
    unmount();
    const tres = semana({
      1: {
        ativo: true,
        turnos: [T("06:00", "08:00"), T("09:00", "12:00"), T("13:00", "18:00")],
      },
    });
    tela.render(<HorarioSemanaEditor diasConfig={tres} onChange={() => {}} />);
    expect(tela.screen.getByText("Tarde")).toBeTruthy();
    expect(tela.screen.getByText("Turno 3")).toBeTruthy();
    expect(tela.screen.getAllByTitle("Remover turno")).toHaveLength(3);
  });

  it("remover turno tira so o indicado", () => {
    const dias = semana({
      1: { ativo: true, turnos: [T("08:00", "12:00"), T("13:00", "18:00")] },
    });
    const onChange = montar({ diasConfig: dias });
    tela.fireEvent.click(tela.screen.getAllByTitle("Remover turno")[0]);
    expect(onChange.mock.calls[0][0][1].turnos).toEqual([T("13:00", "18:00")]);
  });

  it("um turno unico: registra se o botao remover aparece", () => {
    montar({
      diasConfig: semana({ 1: { ativo: true, turnos: [T("08:00", "12:00")] } }),
    });
    expect(tela.screen.queryAllByTitle("Remover turno")).toHaveLength(0);
  });

  it("adicionar turno acrescenta um; maxTurnos trava", () => {
    const dias = semana({ 1: { ativo: true, turnos: [T("08:00", "12:00")] } });
    const onChange = montar({ diasConfig: dias });
    tela.fireEvent.click(
      tela.screen.getAllByRole("button", { name: "Adicionar turno" })[0],
    );
    expect(onChange.mock.calls[0][0][1].turnos).toHaveLength(2);
    tela.cleanup();
    const travado = montar({ diasConfig: dias, maxTurnos: 1 });
    const b = tela.screen.getByRole("button", {
      name: "Limite de horários atingido",
    });
    expect(b.disabled).toBe(true);
    expect(b.getAttribute("title")).toBe("Limite de horários atingido");
    tela.fireEvent.click(b);
    expect(travado).not.toHaveBeenCalled();
  });

  it("fim antes do inicio e turnos sobrepostos mostram o alerta certo", () => {
    const dias = semana({
      1: { ativo: true, turnos: [T("10:00", "09:00")] },
      2: { ativo: true, turnos: [T("08:00", "12:00"), T("11:00", "15:00")] },
    });
    montar({ diasConfig: dias });
    expect(tela.screen.getAllByText(/^Hor.rio final deve ser/)).toHaveLength(1);
    expect(tela.screen.getAllByText("Turnos sobrepostos")).toHaveLength(1);
    expect(tela.screen.getAllByText(/^Este turno se sobrep/)).toHaveLength(2);
  });

  it("copiar para todos: abre modal, cancelar fecha, confirmar replica o dia", () => {
    const dias = semana({
      1: { ativo: true, turnos: [T("09:00", "13:00")] },
      4: { ativo: true, turnos: [T("01:00", "02:00")] },
    });
    const onChange = montar({ diasConfig: dias });
    expect(tela.screen.queryByRole("dialog")).toBeNull();
    tela.fireEvent.click(
      tela.screen.getAllByRole("button", { name: /Copiar para todos/ })[0],
    );
    const modal = tela.screen.getByRole("dialog");
    expect(modal.getAttribute("aria-labelledby")).toBe("copiar-modal-title");
    expect(tela.screen.getByRole("heading", { level: 2 }).id).toBe(
      "copiar-modal-title",
    );
    expect(modal.querySelector("strong").textContent).toBe("Segunda-feira");
    expect(modal.querySelector("p").textContent.length).toBeGreaterThan(100);
    tela.fireEvent.click(tela.screen.getByRole("button", { name: "Cancelar" }));
    expect(tela.screen.queryByRole("dialog")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    tela.fireEvent.click(
      tela.screen.getAllByRole("button", { name: /Copiar para todos/ })[0],
    );
    tela.fireEvent.click(
      tela.screen.getByRole("button", { name: /^Confirmar c/ }),
    );
    const r = onChange.mock.calls[0][0];
    expect(r[1]).toBe(dias[1]);
    for (const i of [0, 2, 3, 4, 5, 6]) {
      expect(r[i]).toEqual({ ativo: true, turnos: [T("09:00", "13:00")] });
    }
    expect(r[4].turnos[0]).not.toBe(dias[1].turnos[0]);
    expect(tela.screen.queryByRole("dialog")).toBeNull();
  });

  it("Escape fecha o modal sem chamar onChange", () => {
    const dias = semana({ 1: { ativo: true, turnos: [T("09:00", "13:00")] } });
    const onChange = montar({ diasConfig: dias });
    tela.fireEvent.click(
      tela.screen.getAllByRole("button", { name: /Copiar para todos/ })[0],
    );
    expect(tela.screen.getByRole("dialog")).toBeTruthy();
    tela.fireEvent.keyDown(window, { key: "Escape" });
    expect(tela.screen.queryByRole("dialog")).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("clicar no fundo do modal fecha", () => {
    const dias = semana({ 1: { ativo: true, turnos: [T("09:00", "13:00")] } });
    montar({ diasConfig: dias });
    tela.fireEvent.click(
      tela.screen.getAllByRole("button", { name: /Copiar para todos/ })[0],
    );
    tela.fireEvent.click(
      tela.screen.getByRole("dialog").querySelector('[aria-hidden="true"]'),
    );
    expect(tela.screen.queryByRole("dialog")).toBeNull();
  });

  it("desabilitado: switch, horas e acoes nao disparam onChange", () => {
    const dias = semana({ 1: { ativo: true, turnos: [T("08:00", "12:00")] } });
    const onChange = montar({ diasConfig: dias, disabled: true });
    expect(
      tela.screen.getByRole("switch", { name: "Segunda-feira ativo" }).disabled,
    ).toBe(true);
    const ini = tela.screen.getByLabelText("Segunda-feira, início do turno 1");
    expect(ini.disabled).toBe(true);
    tela.fireEvent.change(ini, { target: { value: "09:00" } });
    expect(
      tela.screen.queryAllByRole("button", { name: "Adicionar turno" }),
    ).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("sem gradeClinica nao ha status; grade vazia nao marca fechado", () => {
    const dias = semana({ 1: { ativo: true, turnos: [T("08:00", "12:00")] } });
    montar({ diasConfig: dias });
    expect(tela.screen.queryByTestId("clinica-status-1")).toBeNull();
    tela.cleanup();
    montar({ diasConfig: dias, gradeClinica: [] });
    expect(tela.screen.queryByTestId("clinica-status-1")).toBeNull();
  });

  it("grade com dois periodos: status lista ambos; turno fora alerta", () => {
    const dias = semana({
      1: { ativo: true, turnos: [T("08:00", "12:00")] },
      2: { ativo: true, turnos: [T("11:00", "15:00")] },
    });
    const grade = [
      { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00", ativo: true },
      { diaSemana: 1, horaInicio: "14:00", horaFim: "18:00", ativo: true },
      { diaSemana: 2, horaInicio: "08:00", horaFim: "12:00", ativo: true },
      { diaSemana: 3, horaInicio: "08:00", horaFim: "12:00", ativo: false },
    ];
    montar({ diasConfig: dias, gradeClinica: grade });
    expect(tela.screen.getByTestId("clinica-status-1").textContent).toContain(
      "08:00 - 12:00, 14:00 - 18:00",
    );
    expect(tela.screen.queryByTestId("alerta-turno-fora-1-0")).toBeNull();
    expect(tela.screen.getByTestId("alerta-turno-fora-2-0")).toBeTruthy();
    expect(tela.screen.getByTestId("clinica-status-3").textContent).toBe(
      "Clínica fechada",
    );
  });
});
