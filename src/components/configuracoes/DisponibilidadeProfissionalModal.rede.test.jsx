import React, { StrictMode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import DisponibilidadeProfissionalModal from "./DisponibilidadeProfissionalModal";

const api = vi.hoisted(() => ({ buscar: vi.fn(), atualizar: vi.fn() }));
const avisos = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const papel = vi.hoisted(() => ({ isDono: true }));
const filhos = vi.hoisted(() => ({ editor: vi.fn(), chave: vi.fn() }));
const erroApi = vi.hoisted(() => vi.fn((e, reserva) => e?.message || reserva));

vi.mock("../../services/api.js", () => ({
  disponibilidadeApi: {
    buscar: (...a) => api.buscar(...a),
    atualizar: (...a) => api.atualizar(...a),
  },
  getApiErrorToastMessage: (...a) => erroApi(...a),
}));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ isDono: papel.isDono }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: avisos.success, error: avisos.error }),
}));
vi.mock("./HorarioSemanaEditor.jsx", async (importar) => {
  const real = await importar();
  return {
    ...real,
    HorarioSemanaEditor: (props) => {
      filhos.editor(props);
      return real.HorarioSemanaEditor(props);
    },
  };
});
vi.mock("../shared/Switch.jsx", async (importar) => {
  const real = await importar();
  return {
    ...real,
    Switch: (props) => {
      filhos.chave(props);
      return real.Switch(props);
    },
  };
});

const MSG_FORA = "está fora do horário de funcionamento da clínica";

function grade(...itens) {
  return itens.map(([dia, ini, fim, ativo = true]) => ({
    diaSemana: dia,
    horaInicio: ini,
    horaFim: fim,
    ativo,
  }));
}
function turno(dia, ini, fim) {
  return { diaSemana: dia, horaInicio: ini, horaFim: fim, ativo: true };
}
function abrir(extra = {}) {
  const onClose = "onClose" in extra ? extra.onClose : vi.fn();
  const onSaved = "onSaved" in extra ? extra.onSaved : vi.fn();
  const Moldura = extra.estrito ? StrictMode : React.Fragment;
  const view = render(
    <Moldura>
      <DisponibilidadeProfissionalModal
        roleUserId={extra.roleUserId || "u-7"}
        nome={extra.nome}
        onClose={onClose}
        onSaved={onSaved}
      />
    </Moldura>,
  );
  return { ...view, onClose, onSaved };
}
async function pronto() {
  return screen.findByRole("button", { name: "Salvar" });
}
async function salvar() {
  fireEvent.click(await pronto());
}

beforeEach(() => {
  papel.isDono = true;
  api.buscar.mockReset().mockResolvedValue({
    seguirHorarioClinica: true,
    turnos: [],
    gradeClinica: [],
  });
  api.atualizar.mockReset().mockResolvedValue({});
  avisos.success.mockReset();
  avisos.error.mockReset();
  filhos.editor.mockReset();
  filhos.chave.mockReset();
  erroApi.mockClear();
});
afterEach(() => {
  document.body.style.overflow = "";
});

describe("DisponibilidadeProfissionalModal rede (caixa-preta do original)", () => {
  describe("estrutura, carregando e erro", () => {
    it("carregando: dialogo no corpo da pagina com atributos medidos e sem rodape", async () => {
      api.buscar.mockImplementation(() => new Promise(() => {}));
      abrir({ nome: "Ana" });
      const dialogo = screen.getByRole("dialog", {
        name: "Disponibilidade do profissional",
      });
      expect(dialogo).toHaveAttribute("aria-modal", "true");
      expect(dialogo).toHaveAttribute("tabindex", "-1");
      expect(dialogo.parentElement).toBe(
        screen.getByTestId("disponibilidade-backdrop"),
      );
      expect(screen.getByTestId("disponibilidade-backdrop").parentElement).toBe(
        document.body,
      );
      expect(
        screen.getByRole("heading", {
          name: "Disponibilidade do profissional",
        }),
      ).toBeInTheDocument();
      expect(screen.getByText("Ana")).toBeInTheDocument();
      const fechar = screen.getByRole("button", {
        name: "Fechar disponibilidade",
      });
      expect(fechar).toHaveAttribute("type", "button");
      expect(fechar).toHaveAttribute("data-acao", "fechar-janela");
      expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
      expect(screen.queryByRole("switch")).toBeNull();
    });

    it("sem nome nao mostra o subtitulo", async () => {
      abrir();
      await pronto();
      expect(dialogoTexto()).not.toContain("undefined");
      expect(
        screen.getByRole("dialog").querySelectorAll("p.text-slate-500").length,
      ).toBe(0);
    });

    it("busca a disponibilidade do profissional com 1 argumento", async () => {
      abrir({ roleUserId: "prof-3" });
      await pronto();
      expect(api.buscar).toHaveBeenCalledTimes(1);
      expect(api.buscar.mock.calls[0]).toEqual(["prof-3"]);
    });

    it("StrictMode: a busca roda 2 vezes (medido) e a tela chega ao Salvar", async () => {
      abrir({ estrito: true });
      await pronto();
      expect(api.buscar.mock.calls.length).toBe(2);
    });

    it("erro: alerta com testid, texto, botao de tentar de novo, toast e sem rodape", async () => {
      api.buscar.mockRejectedValue(new Error("boom"));
      abrir();
      const alerta = await screen.findByRole("alert");
      expect(alerta).toHaveAttribute("data-testid", "disp-modal-load-error");
      expect(
        screen.getByText(
          "Não foi possível carregar a disponibilidade do profissional.",
        ),
      ).toBeInTheDocument();
      const tentar = screen.getByRole("button", { name: "Tentar novamente" });
      expect(tentar).toHaveAttribute("data-acao", "repetir-busca");
      expect(tentar).toHaveAttribute("type", "button");
      expect(avisos.error).toHaveBeenCalledWith("boom");
      expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Fechar" })).toBeNull();
      expect(screen.queryByRole("switch")).toBeNull();
      // marca oculta que o original deixa no estado de erro, logo depois do alerta
      const marca = alerta.nextElementSibling;
      expect(marca.tagName).toBe("SPAN");
      expect(marca).toHaveClass("hidden");
    });

    it("erro sem mensagem usa o texto de reserva do carregamento", async () => {
      api.buscar.mockRejectedValue({});
      abrir();
      await screen.findByRole("alert");
      expect(erroApi).toHaveBeenCalledWith(
        {},
        "Erro ao carregar disponibilidade",
      );
      expect(avisos.error).toHaveBeenCalledWith(
        "Erro ao carregar disponibilidade",
      );
    });

    it("Tentar novamente busca de novo e, se der certo, mostra o formulario", async () => {
      api.buscar.mockRejectedValueOnce(new Error("boom"));
      abrir();
      await screen.findByRole("alert");
      fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
      await pronto();
      expect(api.buscar).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("salvar nao faz nada enquanto o estado esta em erro (botao some)", async () => {
      api.buscar.mockRejectedValue(new Error("boom"));
      abrir();
      await screen.findByRole("alert");
      expect(api.atualizar).not.toHaveBeenCalled();
    });
  });

  describe("chegada dos dados (lerChegada)", () => {
    it("resposta nula: nao segue a clinica, nenhum dia ativo", async () => {
      api.buscar.mockResolvedValue(null);
      abrir();
      await pronto();
      expect(
        screen.getByRole("switch", { name: "Seguir o horário da clínica" }),
      ).toHaveAttribute("aria-checked", "false");
      await salvar();
      await waitFor(() =>
        expect(avisos.error).toHaveBeenCalledWith(
          "Ative ao menos um dia de atendimento ou marque 'Seguir o horário da clínica'",
        ),
      );
      expect(api.atualizar).not.toHaveBeenCalled();
    });

    it("lista pura: tambem nao segue a clinica e carrega os turnos", async () => {
      api.buscar.mockResolvedValue([
        {
          diaSemana: 2,
          horaInicio: "09:00:00",
          horaFim: "11:00:00",
          ativo: true,
        },
      ]);
      abrir();
      await pronto();
      expect(
        screen.getByRole("switch", { name: "Seguir o horário da clínica" }),
      ).toHaveAttribute("aria-checked", "false");
      expect(
        screen.getByRole("switch", { name: "Terça-feira ativo" }),
      ).toBeInTheDocument();
      expect(
        screen.getByLabelText("Terça-feira, início do turno 1"),
      ).toHaveValue("09:00");
    });

    it("objeto sem o campo seguir assume seguir verdadeiro; seguir falso respeita", async () => {
      api.buscar.mockResolvedValue({ turnos: [], gradeClinica: [] });
      const a = abrir();
      await pronto();
      expect(
        screen.getByRole("switch", { name: "Seguir o horário da clínica" }),
      ).toHaveAttribute("aria-checked", "true");
      a.unmount();
      api.buscar.mockResolvedValue({
        seguirHorarioClinica: false,
        turnos: [turno(1, "08:00", "12:00")],
        gradeClinica: [],
      });
      abrir();
      await waitFor(() =>
        expect(
          screen.getByRole("switch", { name: "Seguir o horário da clínica" }),
        ).toHaveAttribute("aria-checked", "false"),
      );
    });

    it("turnos e grade que nao sao lista sao tratados como vazios", async () => {
      api.buscar.mockResolvedValue({
        seguirHorarioClinica: true,
        turnos: "x",
        gradeClinica: { a: 1 },
      });
      abrir();
      await pronto();
      await salvar();
      await waitFor(() =>
        expect(api.atualizar).toHaveBeenCalledWith("u-7", {
          seguirHorarioClinica: true,
          turnos: [],
        }),
      );
    });
  });

  describe("seguir o horario da clinica", () => {
    it("mostra os textos, a grade somente leitura e passa os props medidos aos filhos", async () => {
      api.buscar.mockResolvedValue({
        seguirHorarioClinica: true,
        turnos: [],
        gradeClinica: grade([1, "08:00:00", "12:00:00"]),
      });
      abrir();
      await pronto();
      expect(
        screen.getByText("Seguir o horário da clínica", { selector: "p" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Herda automaticamente os dias e horários gerais de funcionamento da organização.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Segue o horário de funcionamento da clínica"),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Este profissional tem sua agenda guiada pela grade geral da clínica. Se desejar definir dias ou turnos exclusivos, desligue o switch acima.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Grade da clínica (somente leitura)"),
      ).toBeInTheDocument();
      const p = filhos.editor.mock.calls.at(-1)[0];
      expect(p.disabled).toBe(true);
      expect(p.maxTurnos).toBe(3);
      expect(p.ordemDias).toEqual([1, 2, 3, 4, 5, 6, 0]);
      expect(p.diasConfig[1].ativo).toBe(true);
      expect(p.diasConfig[1].turnos[0]).toMatchObject({
        horaInicio: "08:00",
        horaFim: "12:00",
      });
      expect(typeof p.onChange).toBe("function");
      p.onChange([]); // somente leitura: o retorno do editor nao muda a tela
      expect(
        screen.getByLabelText("Segunda-feira, início do turno 1"),
      ).toBeDisabled();
      expect(screen.queryByTestId("aviso-excecao-clinica")).toBeNull();
      expect(screen.queryByTestId("bloqueio-clinica-fechada")).toBeNull();
    });

    it("o interruptor de seguir recebe checked/onChange/disabled e desliga a grade da clinica", async () => {
      abrir();
      await pronto();
      const chave = screen.getByRole("switch", {
        name: "Seguir o horário da clínica",
      });
      const p =
        filhos.chave.mock.calls.find(
          (c) =>
            c[0]["aria-label"] === "Seguir o horário da clínica" ||
            c[0].ariaLabel === "Seguir o horário da clínica",
        )?.[0] ?? filhos.chave.mock.calls[0][0];
      expect(p.checked).toBe(true);
      expect(typeof p.onChange).toBe("function");
      expect(p.disabled).toBe(false);
      fireEvent.click(chave);
      expect(chave).toHaveAttribute("aria-checked", "false");
      expect(
        screen.getByText(
          "Configure os intervalos fixos de atendimento da semana para este profissional.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.queryByText("Grade da clínica (somente leitura)"),
      ).toBeNull();
    });

    it("salvar seguindo: PUT medido, aviso simples, onSaved sem argumentos e depois onClose", async () => {
      const ordem = [];
      const { onClose, onSaved } = abrir({
        onSaved: vi.fn(() => ordem.push("saved")),
        onClose: vi.fn(() => ordem.push("close")),
      });
      await salvar();
      await waitFor(() => expect(onSaved).toHaveBeenCalled());
      expect(api.atualizar).toHaveBeenCalledTimes(1);
      expect(api.atualizar.mock.calls[0]).toEqual([
        "u-7",
        { seguirHorarioClinica: true, turnos: [] },
      ]);
      expect(avisos.success).toHaveBeenCalledWith("Disponibilidade salva");
      expect(onSaved.mock.calls[0]).toEqual([]);
      await waitFor(() => expect(onClose).toHaveBeenCalled());
      expect(ordem).toEqual(["saved", "close"]);
    });

    it("sem onSaved e sem onClose o salvar nao quebra", async () => {
      abrir({ onSaved: undefined, onClose: undefined });
      await salvar();
      await waitFor(() =>
        expect(avisos.success).toHaveBeenCalledWith("Disponibilidade salva"),
      );
    });

    it("StrictMode: um clique em Salvar grava 1 vez", async () => {
      abrir({ estrito: true });
      await salvar();
      await waitFor(() => expect(avisos.success).toHaveBeenCalled());
      expect(api.atualizar).toHaveBeenCalledTimes(1);
    });
  });

  describe("horarios proprios e validacoes do salvar", () => {
    function proprio(turnos, gradeClinica = []) {
      api.buscar.mockResolvedValue({
        seguirHorarioClinica: false,
        turnos,
        gradeClinica,
      });
    }

    it("grava a carga plana com id nulo, so dos dias ativos, e passa os props ao editor", async () => {
      proprio([
        turno(1, "08:00:00", "12:00:00"),
        turno(1, "14:00:00", "18:00:00"),
        turno(5, "09:00", "10:00"),
      ]);
      abrir();
      await pronto();
      const p = filhos.editor.mock.calls.at(-1)[0];
      expect(p.disabled).toBe(false);
      expect(p.maxTurnos).toBe(3);
      expect(p.ordemDias).toEqual([1, 2, 3, 4, 5, 6, 0]);
      expect(typeof p.onChange).toBe("function");
      expect(p.gradeClinica).toEqual([]);
      await salvar();
      await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
      expect(api.atualizar.mock.calls[0][1]).toEqual({
        seguirHorarioClinica: false,
        turnos: [
          {
            id: null,
            diaSemana: 1,
            horaInicio: "08:00",
            horaFim: "12:00",
            ativo: true,
          },
          {
            id: null,
            diaSemana: 1,
            horaInicio: "14:00",
            horaFim: "18:00",
            ativo: true,
          },
          {
            id: null,
            diaSemana: 5,
            horaInicio: "09:00",
            horaFim: "10:00",
            ativo: true,
          },
        ],
      });
      expect(avisos.success).toHaveBeenCalledWith("Disponibilidade salva");
    });

    it("sem nenhum dia ativo: recusa com a mensagem e nao grava", async () => {
      proprio([]);
      abrir();
      await salvar();
      await waitFor(() =>
        expect(avisos.error).toHaveBeenCalledWith(
          "Ative ao menos um dia de atendimento ou marque 'Seguir o horário da clínica'",
        ),
      );
      expect(api.atualizar).not.toHaveBeenCalled();
      expect(avisos.success).not.toHaveBeenCalled();
    });

    it("hora final igual ou antes da inicial: recusa", async () => {
      proprio([turno(2, "10:00", "10:00")]);
      abrir();
      await salvar();
      await waitFor(() =>
        expect(avisos.error).toHaveBeenCalledWith(
          "Horário final deve ser depois do horário inicial",
        ),
      );
      expect(api.atualizar).not.toHaveBeenCalled();
    });

    it("turnos sobrepostos no mesmo dia: recusa", async () => {
      proprio([turno(2, "08:00", "12:00"), turno(2, "11:00", "15:00")]);
      abrir();
      await salvar();
      await waitFor(() =>
        expect(avisos.error).toHaveBeenCalledWith(
          "Os turnos de um mesmo dia não podem se sobrepor",
        ),
      );
      expect(api.atualizar).not.toHaveBeenCalled();
    });

    it("turnos encostados (12:00 com 12:00) nao sao sobreposicao", async () => {
      proprio([turno(2, "08:00", "12:00"), turno(2, "12:00", "15:00")]);
      abrir();
      await salvar();
      await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
      expect(avisos.error).not.toHaveBeenCalled();
    });

    it("mais de 3 turnos no dia: recusa", async () => {
      proprio([
        turno(3, "06:00", "07:00"),
        turno(3, "08:00", "09:00"),
        turno(3, "10:00", "11:00"),
        turno(3, "12:00", "13:00"),
      ]);
      abrir();
      await salvar();
      await waitFor(() =>
        expect(avisos.error).toHaveBeenCalledWith(
          "Configure até três turnos por dia",
        ),
      );
      expect(api.atualizar).not.toHaveBeenCalled();
    });

    it("so a primeira regra que falha aparece (toast unico)", async () => {
      proprio([turno(2, "10:00", "09:00"), turno(2, "09:30", "09:45")]);
      abrir();
      await salvar();
      await waitFor(() => expect(avisos.error).toHaveBeenCalledTimes(1));
      expect(avisos.error).toHaveBeenCalledWith(
        "Horário final deve ser depois do horário inicial",
      );
    });

    it("com seguir ligado as regras nao se aplicam", async () => {
      api.buscar.mockResolvedValue({
        seguirHorarioClinica: true,
        turnos: [turno(2, "10:00", "09:00")],
        gradeClinica: [],
      });
      abrir();
      await salvar();
      await waitFor(() =>
        expect(api.atualizar).toHaveBeenCalledWith("u-7", {
          seguirHorarioClinica: true,
          turnos: [],
        }),
      );
    });

    it("onChange do editor atualiza os dias e o corpo gravado", async () => {
      proprio([turno(1, "08:00", "12:00")]);
      abrir();
      await pronto();
      fireEvent.click(
        screen.getByRole("switch", { name: "Segunda-feira ativo" }),
      );
      fireEvent.click(screen.getByRole("switch", { name: "Domingo inativo" }));
      await salvar();
      await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
      expect(
        api.atualizar.mock.calls[0][1].turnos.map((t) => t.diaSemana),
      ).toEqual([0]);
      expect(api.atualizar.mock.calls[0][1].turnos[0].id).toBeNull();
    });
  });

  describe("desvio do horario da clinica", () => {
    function proprio(turnos, gradeClinica) {
      api.buscar.mockResolvedValue({
        seguirHorarioClinica: false,
        turnos,
        gradeClinica,
      });
    }

    it("nao-Dono com turno fora da janela: bloqueio visivel, toast com a frase do Dono e nao grava", async () => {
      papel.isDono = false;
      proprio([turno(1, "07:00", "12:00")], grade([1, "08:00", "12:00"]));
      abrir();
      await pronto();
      expect(
        screen.getByTestId("bloqueio-clinica-fechada"),
      ).toBeInTheDocument();
      expect(screen.getByText("Bloqueio de horário")).toBeInTheDocument();
      expect(
        screen.getByText(
          `O horário 07:00 - 12:00 ${MSG_FORA}. Apenas o Dono pode definir exceções.`,
        ),
      ).toBeInTheDocument();
      await salvar();
      await waitFor(() =>
        expect(avisos.error).toHaveBeenCalledWith(
          `O horário 07:00 - 12:00 ${MSG_FORA}. Apenas o Dono pode definir exceções.`,
        ),
      );
      expect(api.atualizar).not.toHaveBeenCalled();
    });

    it("Dono: faixa de aviso sem a frase do Dono, grava e avisa das excecoes", async () => {
      proprio([turno(1, "07:00", "12:00")], grade([1, "08:00", "12:00"]));
      abrir();
      await pronto();
      const faixa = screen.getByTestId("aviso-excecao-clinica");
      expect(faixa).toBeInTheDocument();
      expect(
        screen.getByText(
          "Aviso: Horário extraordinário (clínica fechada ou fora do expediente)",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(`O horário 07:00 - 12:00 ${MSG_FORA}.`),
      ).toBeInTheDocument();
      expect(faixa.textContent).toContain(
        'Como você é Dono da organização, estes horários serão registrados e salvos como "exceções de atendimento".',
      );
      expect(screen.queryByTestId("bloqueio-clinica-fechada")).toBeNull();
      await salvar();
      await waitFor(() =>
        expect(avisos.success).toHaveBeenCalledWith(
          "Disponibilidade salva (com exceções de atendimento)",
        ),
      );
      expect(api.atualizar).toHaveBeenCalledTimes(1);
    });

    it("dia em que a clinica nao funciona: mensagem com o nome do dia", async () => {
      papel.isDono = false;
      proprio([turno(2, "09:00", "10:00")], grade([1, "08:00", "12:00"]));
      abrir();
      await pronto();
      expect(
        screen.getByText(
          "A clínica não funciona no dia selecionado (Terça-feira). Apenas o Dono pode definir exceções.",
        ),
      ).toBeInTheDocument();
    });

    it("domingo (dia 0) usa o nome Domingo", async () => {
      papel.isDono = false;
      proprio([turno(0, "09:00", "10:00")], grade([1, "08:00", "12:00"]));
      abrir();
      await pronto();
      expect(
        screen.getByText(
          "A clínica não funciona no dia selecionado (Domingo). Apenas o Dono pode definir exceções.",
        ),
      ).toBeInTheDocument();
    });

    it("turnos dentro de janelas contiguas (08-12 e 12-18) cabem como uma so", async () => {
      papel.isDono = false;
      proprio(
        [turno(1, "08:00", "18:00")],
        grade([1, "08:00", "12:00"], [1, "12:00", "18:00"]),
      );
      abrir();
      await salvar();
      await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
      expect(screen.queryByTestId("bloqueio-clinica-fechada")).toBeNull();
    });

    it("itens inativos da grade sao ignorados e horas faltantes viram 08:00-18:00", async () => {
      papel.isDono = false;
      proprio(
        [turno(1, "08:00", "18:00")],
        [
          { diaSemana: 1, horaInicio: null, horaFim: null, ativo: true },
          { diaSemana: 2, horaInicio: "08:00", horaFim: "12:00", ativo: false },
        ],
      );
      abrir();
      await salvar();
      await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
      expect(avisos.error).not.toHaveBeenCalled();
    });

    it("grade vazia: nenhum desvio, nao-Dono grava", async () => {
      papel.isDono = false;
      proprio([turno(1, "03:00", "04:00")], []);
      abrir();
      await salvar();
      await waitFor(() => expect(api.atualizar).toHaveBeenCalled());
      expect(screen.queryByTestId("bloqueio-clinica-fechada")).toBeNull();
      expect(avisos.success).toHaveBeenCalledWith("Disponibilidade salva");
    });

    it("com seguir ligado nao ha faixa nem desvio, mesmo com turnos fora da grade", async () => {
      api.buscar.mockResolvedValue({
        seguirHorarioClinica: true,
        turnos: [turno(1, "03:00", "04:00")],
        gradeClinica: grade([1, "08:00", "12:00"]),
      });
      abrir();
      await pronto();
      expect(screen.queryByTestId("aviso-excecao-clinica")).toBeNull();
      expect(screen.queryByTestId("bloqueio-clinica-fechada")).toBeNull();
      await salvar();
      await waitFor(() =>
        expect(avisos.success).toHaveBeenCalledWith("Disponibilidade salva"),
      );
    });

    it("Dono com seguir ligado e desvio ainda assim recebe o aviso simples", async () => {
      api.buscar.mockResolvedValue({
        seguirHorarioClinica: true,
        turnos: [turno(1, "03:00", "04:00")],
        gradeClinica: grade([1, "08:00", "12:00"]),
      });
      abrir();
      await salvar();
      await waitFor(() =>
        expect(avisos.success).toHaveBeenCalledWith("Disponibilidade salva"),
      );
    });
  });

  describe("gravando", () => {
    it("durante a gravacao: Salvando..., trava Salvar/Fechar/X/interruptor, ignora fundo e Escape", async () => {
      let rejeitar;
      api.atualizar.mockImplementation(
        () =>
          new Promise((_, falha) => {
            rejeitar = falha;
          }),
      );
      const { onClose, onSaved } = abrir();
      await salvar();
      const salvando = await screen.findByRole("button", {
        name: "Salvando...",
      });
      expect(salvando).toBeDisabled();
      expect(screen.getByRole("button", { name: "Fechar" })).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Fechar disponibilidade" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("switch", { name: "Seguir o horário da clínica" }),
      ).toBeDisabled();
      expect(filhos.chave.mock.calls.at(-1)[0].disabled).toBe(true);
      fireEvent.click(screen.getByTestId("disponibilidade-backdrop"));
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).not.toHaveBeenCalled();
      await act(async () => {
        rejeitar(new Error("Falha ao gravar"));
      });
      await waitFor(() =>
        expect(avisos.error).toHaveBeenCalledWith("Falha ao gravar"),
      );
      expect(onSaved).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Salvar" }),
        ).not.toBeDisabled(),
      );
    });

    it("falha sem mensagem usa a reserva Erro ao salvar", async () => {
      api.atualizar.mockRejectedValue({});
      abrir();
      await salvar();
      await waitFor(() =>
        expect(avisos.error).toHaveBeenCalledWith("Erro ao salvar"),
      );
      expect(erroApi).toHaveBeenCalledWith({}, "Erro ao salvar");
    });

    it("segundo clique enquanto grava nao dispara outra gravacao", async () => {
      let liberar;
      api.atualizar.mockImplementation(
        () =>
          new Promise((r) => {
            liberar = r;
          }),
      );
      abrir();
      await salvar();
      const salvando = await screen.findByRole("button", {
        name: "Salvando...",
      });
      fireEvent.click(salvando);
      expect(api.atualizar).toHaveBeenCalledTimes(1);
      await act(async () => {
        liberar({});
      });
    });

    it("salvar ainda carregando nao grava", async () => {
      api.buscar.mockImplementation(() => new Promise(() => {}));
      abrir();
      expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
      expect(api.atualizar).not.toHaveBeenCalled();
    });
  });

  describe("fechar, foco e rolagem", () => {
    it("X entrega o evento do clique ao onClose; Fechar tambem", async () => {
      const { onClose } = abrir();
      await pronto();
      fireEvent.click(
        screen.getByRole("button", { name: "Fechar disponibilidade" }),
      );
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onClose.mock.calls[0][0].type).toBe("click");
      fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
      expect(onClose).toHaveBeenCalledTimes(2);
      expect(onClose.mock.calls[1][0].type).toBe("click");
    });

    it("fundo fecha sem argumentos; clique dentro nao fecha", async () => {
      const { onClose } = abrir();
      await pronto();
      fireEvent.click(screen.getByRole("dialog"));
      expect(onClose).not.toHaveBeenCalled();
      fireEvent.click(screen.getByTestId("disponibilidade-backdrop"));
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onClose.mock.calls[0]).toEqual([]);
    });

    it("Escape fecha sem argumentos; outras teclas nao", async () => {
      const { onClose } = abrir();
      await pronto();
      fireEvent.keyDown(document, { key: "Enter" });
      expect(onClose).not.toHaveBeenCalled();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onClose.mock.calls[0]).toEqual([]);
    });

    it("sem onClose o fundo e o Escape nao quebram", async () => {
      abrir({ onClose: undefined });
      await pronto();
      fireEvent.click(screen.getByTestId("disponibilidade-backdrop"));
      fireEvent.keyDown(document, { key: "Escape" });
    });

    it("trava a rolagem da pagina ao abrir, foca o dialogo e restaura tudo ao fechar", async () => {
      const botao = document.createElement("button");
      document.body.appendChild(botao);
      botao.focus();
      document.body.style.overflow = "scroll";
      const { unmount } = abrir();
      expect(document.body.style.overflow).toBe("hidden");
      expect(screen.getByRole("dialog")).toHaveFocus();
      unmount();
      expect(document.body.style.overflow).toBe("scroll");
      expect(botao).toHaveFocus();
      botao.remove();
    });

    it("depois de desmontar o Escape nao chama mais o onClose", async () => {
      const { onClose, unmount } = abrir();
      await pronto();
      unmount();
      fireEvent.keyDown(document, { key: "Escape" });
      expect(onClose).not.toHaveBeenCalled();
    });
  });
});

function dialogoTexto() {
  return screen.getByRole("dialog").textContent;
}
