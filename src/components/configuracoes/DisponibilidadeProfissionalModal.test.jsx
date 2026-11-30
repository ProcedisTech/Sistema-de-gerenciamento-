import React from "react";
import * as RTL from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DisponibilidadeProfissionalModal from "./DisponibilidadeProfissionalModal";

const { cleanup, fireEvent, render, screen, waitFor } = RTL;
const Janela = DisponibilidadeProfissionalModal;
const esperar = waitFor;

const mocks = vi.hoisted(() => ({
  buscar: vi.fn(),
  atualizar: vi.fn(),
  sucesso: vi.fn(),
  erro: vi.fn(),
  papel: { isDono: true },
}));

vi.mock("../../services/api.js", () => ({
  disponibilidadeApi: {
    buscar: (...args) => mocks.buscar(...args),
    atualizar: (...args) => mocks.atualizar(...args),
  },
  getApiErrorToastMessage: (falha, reserva) => falha?.message || reserva,
}));

vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ isDono: mocks.papel.isDono }),
}));

vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: mocks.sucesso, error: mocks.erro }),
}));

const TEXTO_SALVAR = { name: "Salvar" };
const AVISO_EXCECAO = "Disponibilidade salva (com exceções de atendimento)";

const turno = (diaSemana, horaInicio, horaFim, ativo = true) => ({
  diaSemana,
  horaInicio,
  horaFim,
  ativo,
});
const grade = (...itens) => itens;
const CORPO_SEGUIR = { seguirHorarioClinica: true, turnos: [] };
const MSG_SEM_DIA = [
  "Ative ao menos um dia de atendimento",
  "ou marque 'Seguir o horário da clínica'",
].join(" ");
const semId = (item) => ({ ...item, id: null });
const gravado = (turnos) => ({ seguirHorarioClinica: false, turnos });
const comercial = grade(turno(1, "08:00", "18:00"));

function resposta({ seguir = false, turnos = [], gradeClinica = [] } = {}) {
  return { seguirHorarioClinica: seguir, turnos, gradeClinica };
}

function montar({ estrito = false, roleUserId = "prof-1", ...props } = {}) {
  const aoFechar = props.onClose ?? vi.fn();
  const aoSalvar = props.onSaved ?? vi.fn();
  const Casca = estrito ? React.StrictMode : React.Fragment;
  const tela = render(
    <Casca>
      <Janela
        roleUserId={roleUserId}
        nome={props.nome}
        onClose={aoFechar}
        onSaved={aoSalvar}
      />
    </Casca>,
  );
  return { ...tela, aoFechar, aoSalvar, roleUserId };
}

async function montarPronto(opcoes) {
  const montado = montar(opcoes);
  await screen.findByRole("button", TEXTO_SALVAR);
  return montado;
}

const clicarSalvar = () =>
  fireEvent.click(screen.getByRole("button", TEXTO_SALVAR));
const ultimoCorpo = () => mocks.atualizar.mock.calls.at(-1)[1];

beforeEach(() => {
  mocks.papel.isDono = true;
  mocks.buscar.mockReset().mockResolvedValue(resposta({ seguir: true }));
  mocks.atualizar.mockReset().mockResolvedValue({});
  mocks.sucesso.mockReset();
  mocks.erro.mockReset();
});

afterEach(() => {
  cleanup();
});

describe("abertura", () => {
  it("busca a disponibilidade do profissional e mostra título e nome", async () => {
    await montarPronto({ roleUserId: "prof-9", nome: "Dra. Helena" });
    expect(mocks.buscar).toHaveBeenCalledWith("prof-9");
    expect(
      screen.getByRole("heading", { name: "Disponibilidade do profissional" }),
    ).toBeTruthy();
    expect(screen.getByText("Dra. Helena")).toBeTruthy();
  });

  it("resposta nula abre sem dia ativo e sem seguir a clínica", async () => {
    mocks.buscar.mockResolvedValue(null);
    await montarPronto();
    expect(
      screen.getByRole("switch", { name: "Seguir o horário da clínica" }),
    ).toHaveAttribute("aria-checked", "false");
    clicarSalvar();
    await esperar(() => expect(mocks.erro).toHaveBeenCalled());
    expect(mocks.atualizar).not.toHaveBeenCalled();
  });

  it("as chaves aparecem de segunda a domingo, com o estado de cada dia", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({
        turnos: [turno(1, "08:00", "12:00"), turno(1, "14:00", "18:00")],
      }),
    );
    await montarPronto();
    const nomes = screen
      .getAllByRole("switch")
      .map((chave) => chave.getAttribute("aria-label"));
    const dias = [
      ..."Segunda Terça Quarta Quinta Sexta"
        .split(" ")
        .map((d) => `${d}-feira`),
      "Sábado",
      "Domingo",
    ];
    const esperados = dias.map((dia, i) => `${dia} ${i ? "inativo" : "ativo"}`);
    expect(nomes).toEqual(["Seguir o horário da clínica", ...esperados]);
    expect(
      screen.getByLabelText("Segunda-feira, início do turno 2"),
    ).toHaveValue("14:00");
  });
});

describe("fechar", () => {
  it("o fundo fecha e o clique dentro da janela não fecha", async () => {
    const { aoFechar } = await montarPronto();
    fireEvent.click(
      screen.getByRole("dialog", { name: "Disponibilidade do profissional" }),
    );
    expect(aoFechar).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("disponibilidade-backdrop"));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("Escape no documento fecha", async () => {
    const { aoFechar } = await montarPronto();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("os dois botões de fechar chamam onClose", async () => {
    const { aoFechar } = await montarPronto();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Fechar disponibilidade" }),
    );
    expect(aoFechar).toHaveBeenCalledTimes(2);
  });

  it("a rolagem da página fica travada enquanto aberto e volta ao fechar", async () => {
    document.body.style.overflow = "auto";
    const { unmount } = await montarPronto();
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("auto");
    document.body.style.overflow = "";
  });
});

describe("salvar seguindo a clínica", () => {
  it("grava a flag ligada sem turnos e avisa onSaved antes de onClose", async () => {
    const ordem = [];
    await montarPronto({
      estrito: true,
      onSaved: () => ordem.push("salvou"),
      onClose: () => ordem.push("fechou"),
    });
    clicarSalvar();
    await esperar(() => expect(ordem).toEqual(["salvou", "fechou"]));
    expect(mocks.atualizar).toHaveBeenCalledWith("prof-1", CORPO_SEGUIR);
    expect(mocks.sucesso).toHaveBeenCalledWith("Disponibilidade salva");
  });

  it("mostra o aviso de que segue a clínica e a grade em somente leitura", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({ seguir: true, gradeClinica: comercial }),
    );
    await montarPronto();
    expect(
      screen.getByText("Segue o horário de funcionamento da clínica"),
    ).toBeTruthy();
    expect(screen.getByText("Grade da clínica (somente leitura)")).toBeTruthy();
    clicarSalvar();
    await esperar(() => expect(mocks.atualizar).toHaveBeenCalled());
    expect(ultimoCorpo()).toEqual(CORPO_SEGUIR);
  });
});

describe("salvar com turnos próprios", () => {
  it("lista antiga grava só os turnos ativos, sem id e sem os segundos", async () => {
    mocks.buscar.mockResolvedValue([
      {
        id: "a",
        diaSemana: 1,
        horaInicio: "08:00:00",
        horaFim: "12:00:00",
        ativo: true,
      },
      {
        id: "b",
        diaSemana: 3,
        horaInicio: "13:00:00",
        horaFim: "18:00:00",
        ativo: false,
      },
      {
        id: "c",
        diaSemana: 4,
        horaInicio: "09:00:00",
        horaFim: "11:00:00",
        ativo: true,
      },
    ]);
    await montarPronto();
    clicarSalvar();
    await esperar(() => expect(mocks.atualizar).toHaveBeenCalled());
    expect(ultimoCorpo()).toEqual(
      gravado([
        semId(turno(1, "08:00", "12:00")),
        semId(turno(4, "09:00", "11:00")),
      ]),
    );
  });

  it("ligar domingo e desligar segunda grava os dias novos sem os ids antigos", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({
        turnos: ["x1", "x2"].map((id, i) => ({
          ...turno(i + 1, "09:00", "12:00"),
          id,
        })),
      }),
    );
    await montarPronto();
    fireEvent.click(
      screen.getByRole("switch", { name: "Segunda-feira ativo" }),
    );
    fireEvent.click(screen.getByRole("switch", { name: "Domingo inativo" }));
    clicarSalvar();
    await esperar(() => expect(mocks.atualizar).toHaveBeenCalled());
    const { turnos } = ultimoCorpo();
    expect(turnos.map((t) => t.diaSemana)).toEqual([0, 2]);
    expect(turnos.every((t) => t.id == null)).toBe(true);
  });

  it("adicionar turno duas vezes chega a três turnos no dia", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({ turnos: [turno(1, "08:00", "18:00")] }),
    );
    await montarPronto();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Adicionar turno" })[0],
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Adicionar turno" })[0],
    );
    expect(
      screen.getAllByLabelText(/Segunda-feira, início do turno/),
    ).toHaveLength(3);
  });

  it("com três turnos o botão de adicionar fica travado e o Escape da cópia não fecha a janela", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({
        turnos: [8, 11, 14].map((h) =>
          turno(1, `${h}:00`.padStart(5, "0"), `${h + 2}:00`),
        ),
      }),
    );
    const { aoFechar } = await montarPronto();
    expect(
      screen.getAllByRole("button", { name: "Limite de horários atingido" })[0],
    ).toBeDisabled();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Copiar para todos" })[0],
    );
    const titulo = { name: "Copiar horário para todos os dias" };
    expect(screen.getByRole("heading", titulo)).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("heading", titulo)).toBeNull();
    expect(aoFechar).not.toHaveBeenCalled();
  });

  it("copiar para todos replica o dia nos sete dias", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({ turnos: [turno(1, "08:00", "12:00")] }),
    );
    await montarPronto();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Copiar para todos" })[0],
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirmar cópia" }));
    clicarSalvar();
    await esperar(() => expect(mocks.atualizar).toHaveBeenCalled());
    expect(ultimoCorpo().turnos.map((t) => t.diaSemana)).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
  });
});

describe("regras antes de gravar", () => {
  it("sem nenhum dia ativo pede para ligar um dia ou seguir a clínica", async () => {
    mocks.buscar.mockResolvedValue(resposta());
    await montarPronto();
    clicarSalvar();
    await esperar(() => expect(mocks.erro).toHaveBeenCalledWith(MSG_SEM_DIA));
    expect(mocks.atualizar).not.toHaveBeenCalled();
  });

  it("fim antes do início impede gravar", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({ turnos: [turno(1, "18:00", "08:00")] }),
    );
    await montarPronto();
    clicarSalvar();
    await esperar(() =>
      expect(mocks.erro).toHaveBeenCalledWith(
        "Horário final deve ser depois do horário inicial",
      ),
    );
    expect(mocks.atualizar).not.toHaveBeenCalled();
  });

  it("turnos sobrepostos bloqueiam e, ao encostar um no outro, grava", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({
        turnos: [turno(1, "08:00", "12:00"), turno(1, "11:00", "15:00")],
      }),
    );
    await montarPronto();
    clicarSalvar();
    await esperar(() =>
      expect(mocks.erro).toHaveBeenLastCalledWith(
        "Os turnos de um mesmo dia não podem se sobrepor",
      ),
    );
    expect(mocks.atualizar).not.toHaveBeenCalled();
    fireEvent.change(
      screen.getByLabelText("Segunda-feira, início do turno 2"),
      { target: { value: "12:00" } },
    );
    clicarSalvar();
    await esperar(() => expect(mocks.atualizar).toHaveBeenCalled());
  });
});

describe("turno fora da grade da clínica", () => {
  const foraDaGrade = () =>
    mocks.buscar.mockResolvedValue(
      resposta({
        turnos: [turno(1, "07:00", "12:00")],
        gradeClinica: comercial,
      }),
    );

  it("quem não é Dono recebe o bloqueio e nada é gravado", async () => {
    mocks.papel.isDono = false;
    foraDaGrade();
    await montarPronto({ roleUserId: "colab-1" });
    expect(screen.getByTestId("alerta-turno-fora-1-0")).toBeTruthy();
    expect(screen.getByTestId("bloqueio-clinica-fechada")).toBeTruthy();
    clicarSalvar();
    await esperar(() =>
      expect(mocks.erro).toHaveBeenCalledWith(
        expect.stringContaining(
          "está fora do horário de funcionamento da clínica",
        ),
      ),
    );
    expect(mocks.atualizar).not.toHaveBeenCalled();
  });

  it("o Dono grava o mesmo turno como exceção de atendimento", async () => {
    foraDaGrade();
    await montarPronto({ roleUserId: "dono-1" });
    expect(screen.getByTestId("aviso-excecao-clinica")).toBeTruthy();
    clicarSalvar();
    await esperar(() =>
      expect(mocks.sucesso).toHaveBeenCalledWith(AVISO_EXCECAO),
    );
    expect(mocks.atualizar).toHaveBeenCalledWith(
      "dono-1",
      gravado([semId(turno(1, "07:00", "12:00"))]),
    );
  });

  it("dia que a clínica não abre mostra a faixa de dia fechado e o aviso ao Dono", async () => {
    mocks.buscar.mockResolvedValue(
      resposta({
        turnos: [turno(6, "08:00", "12:00")],
        gradeClinica: comercial,
      }),
    );
    await montarPronto();
    expect(screen.getByTestId("alerta-dia-fechado-6")).toBeTruthy();
    expect(screen.getByTestId("aviso-excecao-clinica")).toHaveTextContent(
      "Aviso: Horário extraordinário",
    );
    clicarSalvar();
    await esperar(() =>
      expect(mocks.sucesso).toHaveBeenCalledWith(AVISO_EXCECAO),
    );
  });

  it("turno que cabe em janelas contíguas da clínica não gera faixa e grava", async () => {
    mocks.papel.isDono = false;
    mocks.buscar.mockResolvedValue(
      resposta({
        turnos: [turno(1, "10:00", "15:00")],
        gradeClinica: [turno(1, "08:00", "12:00"), turno(1, "12:00", "18:00")],
      }),
    );
    await montarPronto({ roleUserId: "colab-2" });
    expect(screen.queryByTestId("bloqueio-clinica-fechada")).toBeNull();
    expect(screen.queryByTestId("aviso-excecao-clinica")).toBeNull();
    clicarSalvar();
    await esperar(() => expect(mocks.atualizar).toHaveBeenCalled());
  });

  it("sem grade da clínica não há desvio e quem não é Dono também grava", async () => {
    mocks.papel.isDono = false;
    mocks.buscar.mockResolvedValue(
      resposta({ turnos: [turno(1, "07:00", "12:00")] }),
    );
    await montarPronto();
    expect(screen.queryByTestId("bloqueio-clinica-fechada")).toBeNull();
    clicarSalvar();
    await esperar(() => expect(mocks.atualizar).toHaveBeenCalled());
    expect(mocks.sucesso).toHaveBeenCalledWith("Disponibilidade salva");
  });
});

describe("durante e depois da gravação", () => {
  it("enquanto grava os botões e o fundo ficam travados, e a falha não chama os callbacks", async () => {
    let falhar;
    mocks.atualizar.mockImplementation(
      () =>
        new Promise((_, rejeitar) => {
          falhar = rejeitar;
        }),
    );
    const { aoFechar, aoSalvar } = await montarPronto();
    clicarSalvar();
    expect(
      await screen.findByRole("button", { name: "Salvando..." }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Fechar" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Fechar disponibilidade" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByTestId("disponibilidade-backdrop"));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(aoFechar).not.toHaveBeenCalled();
    falhar(new Error("Falha ao gravar"));
    await esperar(() =>
      expect(mocks.erro).toHaveBeenCalledWith("Falha ao gravar"),
    );
    expect(aoSalvar).not.toHaveBeenCalled();
    expect(aoFechar).not.toHaveBeenCalled();
    expect(await screen.findByRole("button", { name: "Salvar" })).toBeEnabled();
  });

  it("falha sem mensagem usa o texto padrão de erro ao salvar", async () => {
    mocks.atualizar.mockRejectedValue({});
    await montarPronto();
    clicarSalvar();
    await esperar(() =>
      expect(mocks.erro).toHaveBeenCalledWith("Erro ao salvar"),
    );
  });
});

describe("falha ao carregar", () => {
  it("mostra o alerta, esconde Salvar e Fechar, e Tentar novamente busca de novo", async () => {
    mocks.buscar.mockRejectedValueOnce(new Error("sem rede"));
    mocks.buscar.mockResolvedValueOnce(resposta({ seguir: true }));
    montar();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar a disponibilidade do profissional.",
    );
    expect(mocks.erro).toHaveBeenCalledWith("sem rede");
    expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Fechar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("button", TEXTO_SALVAR)).toBeTruthy();
    expect(mocks.buscar).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
