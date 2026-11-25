import React, { StrictMode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RelatoAcompanhamentoModal } from "./RelatoAcompanhamentoModal.jsx";

vi.mock("../../services/api.js", () => ({
  buscarRelatoPorSessao: vi.fn(),
  criarRelatoAcompanhamento: vi.fn(),
  atualizarRelatoAcompanhamento: vi.fn(),
  getApiErrorDetail: vi.fn(),
}));
vi.mock("../../hooks/usePapel.js", async (orig) => ({
  ...(await orig()),
  usePapel: vi.fn(),
}));

import {
  atualizarRelatoAcompanhamento,
  buscarRelatoPorSessao,
  criarRelatoAcompanhamento,
  getApiErrorDetail,
} from "../../services/api.js";
import { PERMISSOES, usePapel } from "../../hooks/usePapel.js";

const SESSAO = "abcdef1234567890";
const RELATO = {
  relatoAcompanhamentoId: "r-9",
  evolucao: "Melhora",
  reacoes: "Nada",
  observacoes: "Ok",
  podeProsseguir: true,
};

function papel(...codigos) {
  usePapel.mockReturnValue({ hasPerm: (c) => codigos.includes(c) });
}
function props(extra = {}) {
  return {
    isOpen: true,
    onClose: vi.fn(),
    procedimentoFeitoId: SESSAO,
    pacienteId: "pac-1",
    procedures: [],
    onConfirmProsseguir: vi.fn(),
    onAjustarPlano: vi.fn(),
    ...extra,
  };
}
function abrir(extra = {}, { estrito = false } = {}) {
  const p = props(extra);
  const el = <RelatoAcompanhamentoModal {...p} />;
  const r = render(estrito ? <StrictMode>{el}</StrictMode> : el);
  const reabrir = (novo) => {
    const q = { ...p, ...novo };
    r.rerender(
      estrito ? (
        <StrictMode>
          <RelatoAcompanhamentoModal {...q} />
        </StrictMode>
      ) : (
        <RelatoAcompanhamentoModal {...q} />
      ),
    );
    return q;
  };
  return { ...r, props: p, reabrir };
}
function adiado() {
  let ok;
  let falha;
  const promessa = new Promise((res, rej) => {
    ok = res;
    falha = rej;
  });
  return { promessa, ok, falha };
}
const erro404 = () => Object.assign(new Error("nf"), { status: 404 });
const opcoesDe = () =>
  [...screen.getByLabelText("Procedimento da sessão").options].map((o) => [
    o.value,
    o.text,
  ]);
const evo = () => screen.getByLabelText("Evolução desde a última sessão");

describe("RelatoAcompanhamentoModal (comportamento)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getApiErrorDetail.mockReturnValue("");
    buscarRelatoPorSessao.mockRejectedValue(erro404());
    papel(PERMISSOES.PRONTUARIO_EDITAR);
  });

  describe("opcoes do seletor", () => {
    it("descarta item sem id ou sem nome e apara o nome; opcao vazia primeiro", async () => {
      abrir({
        procedimentoFeitoId: "",
        procedures: [
          { id: "a", procedimentoNome: "  Botox  " },
          { id: "b", nome: "Peeling" },
          { id: "c" },
          { id: "d", nome: "   " },
          { nome: "Sem id" },
          { id: "", nome: "Id vazio" },
          null,
        ],
      });
      expect(opcoesDe()).toEqual([
        ["", "Selecione o procedimento..."],
        ["a", "Botox"],
        ["b", "Peeling"],
      ]);
      expect(screen.getByLabelText("Procedimento da sessão")).toHaveValue("");
    });

    it("aceita ids alternativos (procedimentoFeitoId, procedimentoId) e id 0", () => {
      abrir({
        procedimentoFeitoId: null,
        procedures: [
          { procedimentoFeitoId: "pf-1", nome: "Alt1" },
          { procedimentoId: "pi-1", nome: "Alt2" },
          { id: 0, nome: "Zero" },
        ],
      });
      expect(opcoesDe()).toEqual([
        ["", "Selecione o procedimento..."],
        ["pf-1", "Alt1"],
        ["pi-1", "Alt2"],
        ["0", "Zero"],
      ]);
    });

    it("nome vazio em procedimentoNome nao cai para nome (usa ??)", () => {
      abrir({
        procedimentoFeitoId: undefined,
        procedures: [{ id: "x", procedimentoNome: "", nome: "Alt" }],
      });
      expect(opcoesDe()).toEqual([["", "Selecione o procedimento..."]]);
    });

    it.each([[undefined], [null], ["texto"], [{}]])(
      "procedures nao-lista (%s) deixa so a opcao vazia",
      (procs) => {
        abrir({ procedimentoFeitoId: "", procedures: procs });
        expect(opcoesDe()).toEqual([["", "Selecione o procedimento..."]]);
      },
    );

    it("item sem id (ou com id vazio) nunca vira opcao", () => {
      abrir({
        procedimentoFeitoId: "",
        procedures: [
          { nome: "Sem id" },
          { id: "", nome: "Id vazio" },
          { id: "ok", nome: "Com id" },
        ],
      });
      expect(opcoesDe()).toEqual([
        ["", "Selecione o procedimento..."],
        ["ok", "Com id"],
      ]);
    });

    it("seletor so aparece sem sessao informada", async () => {
      abrir({ procedures: [{ id: "a", nome: "A" }] });
      await screen.findByRole("button", { name: "Salvar relato" });
      expect(screen.queryByLabelText("Procedimento da sessão")).toBeNull();
    });

    it("escolher procedimento busca com o id e usa o id no payload", async () => {
      criarRelatoAcompanhamento.mockResolvedValue(null);
      abrir({
        procedimentoFeitoId: "",
        procedures: [{ id: "p-2", nome: "Peeling" }],
      });
      await userEvent.selectOptions(
        screen.getByLabelText("Procedimento da sessão"),
        "p-2",
      );
      await waitFor(() =>
        expect(buscarRelatoPorSessao).toHaveBeenCalledWith("p-2"),
      );
      await userEvent.click(
        await screen.findByRole("button", { name: "Salvar relato" }),
      );
      expect(criarRelatoAcompanhamento).toHaveBeenCalledWith({
        procedimentoFeitoId: "p-2",
        pacienteId: "pac-1",
        evolucao: "",
        reacoes: "",
        observacoes: "",
        podeProsseguir: false,
      });
    });

    it("trocar o procedimento limpa o aviso anterior", async () => {
      abrir({
        procedimentoFeitoId: "",
        procedures: [{ id: "p-2", nome: "Peeling" }],
      });
      fireEvent.submit(screen.getByLabelText("Observações gerais").form);
      expect(
        await screen.findByText("Selecione o procedimento"),
      ).toBeInTheDocument();
      await userEvent.selectOptions(
        screen.getByLabelText("Procedimento da sessão"),
        "p-2",
      );
      expect(screen.queryByText("Selecione o procedimento")).toBeNull();
    });
  });

  describe("Escape e fechar", () => {
    it("fechado: Escape nao chama onClose", async () => {
      const { props: p } = abrir({ isOpen: false });
      await userEvent.keyboard("{Escape}");
      expect(p.onClose).not.toHaveBeenCalled();
    });

    it("aberto: so Escape fecha, sem argumento; outra tecla nao", async () => {
      const { props: p } = abrir();
      await screen.findByRole("button", { name: "Salvar relato" });
      await userEvent.keyboard("a");
      await userEvent.keyboard("{Enter}");
      expect(p.onClose).not.toHaveBeenCalled();
      await userEvent.keyboard("{Escape}");
      expect(p.onClose).toHaveBeenCalledTimes(1);
      expect(p.onClose).toHaveBeenLastCalledWith();
    });

    it("botao Fechar chama onClose sem argumento", async () => {
      const { props: p } = abrir();
      await screen.findByRole("button", { name: "Salvar relato" });
      await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
      expect(p.onClose).toHaveBeenCalledTimes(1);
      expect(p.onClose).toHaveBeenLastCalledWith();
    });

    it("ao fechar (isOpen false) e ao desmontar, Escape deixa de ouvir", async () => {
      const a = abrir();
      await screen.findByRole("button", { name: "Salvar relato" });
      a.reabrir({ isOpen: false });
      await userEvent.keyboard("{Escape}");
      expect(a.props.onClose).not.toHaveBeenCalled();
      a.reabrir({ isOpen: true });
      a.unmount();
      await userEvent.keyboard("{Escape}");
      expect(a.props.onClose).not.toHaveBeenCalled();
    });

    it("trocar onClose passa a chamar o novo, nunca dois", async () => {
      const a = abrir();
      await screen.findByRole("button", { name: "Salvar relato" });
      const novo = vi.fn();
      a.reabrir({ onClose: novo });
      await userEvent.keyboard("{Escape}");
      expect(novo).toHaveBeenCalledTimes(1);
      expect(a.props.onClose).not.toHaveBeenCalled();
    });

    it("sem onClose, Escape/X/fundo nao quebram", async () => {
      abrir({ onClose: undefined });
      await screen.findByRole("button", { name: "Salvar relato" });
      await userEvent.keyboard("{Escape}");
      await userEvent.click(screen.getByRole("button", { name: "Fechar" }));
      fireEvent.mouseDown(screen.getByRole("dialog"));
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });

  describe("carga ao abrir", () => {
    it("preenche o formulario com o relato (ao editar) e cartoes em leitura", async () => {
      buscarRelatoPorSessao.mockResolvedValue(RELATO);
      abrir();
      expect(await screen.findByText("Melhora")).toBeInTheDocument();
      expect(screen.getByText("Nada")).toBeInTheDocument();
      expect(screen.getByText("Ok")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Editar" }));
      expect(evo()).toHaveValue("Melhora");
      expect(screen.getByLabelText("Reações ou intercorrências")).toHaveValue(
        "Nada",
      );
      expect(screen.getByLabelText("Observações gerais")).toHaveValue("Ok");
      expect(screen.getByRole("switch")).toHaveAttribute(
        "aria-checked",
        "true",
      );
      expect(screen.getByText("Apto para próxima sessão")).toBeInTheDocument();
    });

    it("campos nao-texto da resposta viram vazio", async () => {
      buscarRelatoPorSessao.mockResolvedValue({
        ...RELATO,
        evolucao: null,
        reacoes: 5,
        observacoes: undefined,
        podeProsseguir: 0,
      });
      abrir();
      await screen.findByText("Não");
      expect(screen.getAllByText("—")).toHaveLength(3);
      await userEvent.click(screen.getByRole("button", { name: "Editar" }));
      expect(evo()).toHaveValue("");
      expect(screen.getByText("Necessita ajuste no plano")).toBeInTheDocument();
    });

    it("zera o formulario ao abrir de novo (digitado e modo edicao somem)", async () => {
      const a = abrir();
      await userEvent.type(
        await screen.findByLabelText("Evolução desde a última sessão"),
        "rascunho",
      );
      await userEvent.click(screen.getByRole("switch"));
      a.reabrir({ isOpen: false });
      expect(screen.queryByRole("dialog")).toBeNull();
      a.reabrir({ isOpen: true });
      await waitFor(() =>
        expect(buscarRelatoPorSessao).toHaveBeenCalledTimes(2),
      );
      expect(
        await screen.findByLabelText("Evolução desde a última sessão"),
      ).toHaveValue("");
      expect(screen.getByRole("switch")).toHaveAttribute(
        "aria-checked",
        "false",
      );
    });

    it("reabrir: relato antigo nao aparece e erro/sucesso somem", async () => {
      buscarRelatoPorSessao.mockResolvedValueOnce(RELATO);
      const a = abrir();
      await screen.findByText("Melhora");
      a.reabrir({ isOpen: false });
      const d = adiado();
      buscarRelatoPorSessao.mockReturnValueOnce(d.promessa);
      a.reabrir({ isOpen: true });
      expect(
        await screen.findByText("Carregando relato..."),
      ).toBeInTheDocument();
      expect(screen.queryByText("Melhora")).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Prosseguir para Execução" }),
      ).toBeNull();
      await act(async () => d.falha(erro404()));
      expect(
        await screen.findByRole("button", { name: "Salvar relato" }),
      ).toBeEnabled();
      expect(screen.queryByText("Melhora")).toBeNull();
    });

    it("reabrir apaga o erro e o sucesso da abertura anterior", async () => {
      buscarRelatoPorSessao.mockRejectedValueOnce(
        Object.assign(new Error("Boom"), { status: 500 }),
      );
      const a = abrir();
      expect(await screen.findByText("Boom")).toBeInTheDocument();
      a.reabrir({ isOpen: false });
      a.reabrir({ isOpen: true });
      await screen.findByRole("button", { name: "Salvar relato" });
      expect(screen.queryByText("Boom")).toBeNull();

      criarRelatoAcompanhamento.mockResolvedValue(RELATO);
      await userEvent.click(
        screen.getByRole("button", { name: "Salvar relato" }),
      );
      expect(
        await screen.findByText("Relato salvo com sucesso."),
      ).toBeInTheDocument();
      a.reabrir({ isOpen: false });
      a.reabrir({ isOpen: true });
      await screen.findByRole("button", { name: "Salvar relato" });
      expect(screen.queryByText("Relato salvo com sucesso.")).toBeNull();
    });

    it("404 e silencioso: sem aviso, formulario vazio, sem rodape", async () => {
      abrir();
      await screen.findByRole("button", { name: "Salvar relato" });
      expect(screen.queryByRole("alert")).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Prosseguir para Execução" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Ajustar Plano" }),
      ).toBeNull();
      expect(screen.queryByText("Carregando relato...")).toBeNull();
    });

    it("outro erro (status 500) mostra a mensagem num alerta e libera o formulario", async () => {
      buscarRelatoPorSessao.mockRejectedValue(
        Object.assign(new Error("Boom"), { status: 500 }),
      );
      abrir();
      expect(await screen.findByRole("alert")).toHaveTextContent("Boom");
      expect(
        screen.getByRole("button", { name: "Salvar relato" }),
      ).toBeEnabled();
      expect(screen.queryByText("Carregando relato...")).toBeNull();
    });

    it("sem sessao ou sem paciente nao busca e nao fica carregando", async () => {
      abrir({ procedimentoFeitoId: null });
      abrir({ pacienteId: "" });
      expect(buscarRelatoPorSessao).not.toHaveBeenCalled();
      expect(screen.queryByText("Carregando relato...")).toBeNull();
    });

    it("resposta atrasada de outra sessao e ignorada (A chega depois de B)", async () => {
      const A = adiado();
      const B = adiado();
      buscarRelatoPorSessao.mockImplementation((id) =>
        id === "sa" ? A.promessa : B.promessa,
      );
      const a = abrir({ procedimentoFeitoId: "sa" });
      await waitFor(() =>
        expect(buscarRelatoPorSessao).toHaveBeenCalledWith("sa"),
      );
      a.reabrir({ procedimentoFeitoId: "sb" });
      await waitFor(() =>
        expect(buscarRelatoPorSessao).toHaveBeenCalledWith("sb"),
      );
      await act(async () => B.ok({ ...RELATO, evolucao: "DoB" }));
      await act(async () => A.ok({ ...RELATO, evolucao: "DoA" }));
      expect(await screen.findByText("DoB")).toBeInTheDocument();
      expect(screen.queryByText("DoA")).toBeNull();
      expect(screen.getByText("Sessão #sb")).toBeInTheDocument();
    });

    it("erro atrasado de sessao antiga nao suja a nova", async () => {
      const A = adiado();
      buscarRelatoPorSessao.mockImplementation((id) =>
        id === "sa" ? A.promessa : Promise.reject(erro404()),
      );
      const a = abrir({ procedimentoFeitoId: "sa" });
      await waitFor(() =>
        expect(buscarRelatoPorSessao).toHaveBeenCalledWith("sa"),
      );
      a.reabrir({ procedimentoFeitoId: "sb" });
      await screen.findByRole("button", { name: "Salvar relato" });
      await act(async () => A.falha(new Error("tarde")));
      expect(screen.queryByText("tarde")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("resposta que chega depois de fechar nao reaparece ao reabrir", async () => {
      const A = adiado();
      buscarRelatoPorSessao.mockReturnValueOnce(A.promessa);
      const a = abrir();
      await waitFor(() =>
        expect(buscarRelatoPorSessao).toHaveBeenCalledTimes(1),
      );
      a.reabrir({ isOpen: false });
      await act(async () => A.ok(RELATO));
      const B = adiado();
      buscarRelatoPorSessao.mockReturnValueOnce(B.promessa);
      a.reabrir({ isOpen: true });
      expect(
        await screen.findByText("Carregando relato..."),
      ).toBeInTheDocument();
      expect(screen.queryByText("Melhora")).toBeNull();
      await act(async () => B.falha(erro404()));
      expect(
        await screen.findByRole("button", { name: "Salvar relato" }),
      ).toBeInTheDocument();
      expect(screen.queryByText("Melhora")).toBeNull();
    });

    it("resposta depois de desmontar nao gera erro de console", async () => {
      const spy = vi.spyOn(console, "error").mockImplementation(() => {});
      const A = adiado();
      buscarRelatoPorSessao.mockReturnValueOnce(A.promessa);
      const a = abrir();
      await waitFor(() =>
        expect(buscarRelatoPorSessao).toHaveBeenCalledTimes(1),
      );
      a.unmount();
      await act(async () => A.ok(RELATO));
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    });

    it("mostra Carregando enquanto espera e esconde Salvar", async () => {
      const A = adiado();
      buscarRelatoPorSessao.mockReturnValueOnce(A.promessa);
      abrir();
      expect(screen.getByText("Carregando relato...")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Salvar relato" }),
      ).toBeNull();
      expect(screen.queryByLabelText("Observações gerais")).toBeNull();
      await act(async () => A.ok(RELATO));
      expect(screen.queryByText("Carregando relato...")).toBeNull();
    });
  });

  describe("StrictMode", () => {
    it("carga com 404: uma tela final so, sem aviso, depois do waitFor", async () => {
      abrir({}, { estrito: true });
      await waitFor(() => expect(buscarRelatoPorSessao).toHaveBeenCalled());
      expect(
        await screen.findByRole("button", { name: "Salvar relato" }),
      ).toBeEnabled();
      expect(screen.queryByText("Carregando relato...")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
      buscarRelatoPorSessao.mock.calls.forEach((c) =>
        expect(c).toEqual([SESSAO]),
      );
    });

    it("relato existente: leitura, rodape e Prosseguir uma unica vez", async () => {
      buscarRelatoPorSessao.mockResolvedValue(RELATO);
      const { props: p } = abrir({}, { estrito: true });
      expect(await screen.findByText("Melhora")).toBeInTheDocument();
      await waitFor(() => expect(buscarRelatoPorSessao).toHaveBeenCalled());
      expect(
        screen.getAllByRole("button", { name: "Prosseguir para Execução" }),
      ).toHaveLength(1);
      await userEvent.click(
        screen.getByRole("button", { name: "Prosseguir para Execução" }),
      );
      expect(p.onConfirmProsseguir).toHaveBeenCalledTimes(1);
    });

    it("criar relato: uma unica chamada de criar e payload correto", async () => {
      criarRelatoAcompanhamento.mockResolvedValue({
        ...RELATO,
        relatoAcompanhamentoId: "r-1",
      });
      abrir({}, { estrito: true });
      await userEvent.type(
        await screen.findByLabelText("Evolução desde a última sessão"),
        "E",
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Salvar relato" }),
      );
      await waitFor(() =>
        expect(criarRelatoAcompanhamento).toHaveBeenCalledTimes(1),
      );
      expect(criarRelatoAcompanhamento).toHaveBeenCalledWith({
        procedimentoFeitoId: SESSAO,
        pacienteId: "pac-1",
        evolucao: "E",
        reacoes: "",
        observacoes: "",
        podeProsseguir: false,
      });
      expect(
        await screen.findByText("Relato salvo com sucesso."),
      ).toBeInTheDocument();
    });

    it("Escape fecha uma vez so", async () => {
      const { props: p } = abrir({}, { estrito: true });
      await screen.findByRole("button", { name: "Salvar relato" });
      await userEvent.keyboard("{Escape}");
      expect(p.onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("salvar e cancelar", () => {
    it("payload converte ids em texto", async () => {
      criarRelatoAcompanhamento.mockResolvedValue(null);
      abrir({ procedimentoFeitoId: 12345678901, pacienteId: 77 });
      await userEvent.click(
        await screen.findByRole("button", { name: "Salvar relato" }),
      );
      expect(criarRelatoAcompanhamento).toHaveBeenCalledWith({
        procedimentoFeitoId: "12345678901",
        pacienteId: "77",
        evolucao: "",
        reacoes: "",
        observacoes: "",
        podeProsseguir: false,
      });
      expect(buscarRelatoPorSessao).toHaveBeenCalledWith("12345678901");
      expect(screen.getByText("Sessão #12345678")).toBeInTheDocument();
    });

    it("resposta nao-objeto no salvar: usa o que foi digitado", async () => {
      criarRelatoAcompanhamento.mockResolvedValue("ok");
      abrir();
      await userEvent.type(
        await screen.findByLabelText("Observações gerais"),
        "Digitado",
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Salvar relato" }),
      );
      expect(await screen.findByText("Digitado")).toBeInTheDocument();
      expect(screen.getByText("Relato salvo com sucesso.")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Ajustar Plano" }),
      ).toBeInTheDocument();
    });

    it("depois de criar, salvar de novo atualiza com o id devolvido", async () => {
      criarRelatoAcompanhamento.mockResolvedValue({
        ...RELATO,
        relatoAcompanhamentoId: "novo-1",
      });
      atualizarRelatoAcompanhamento.mockResolvedValue({
        ...RELATO,
        relatoAcompanhamentoId: "novo-1",
      });
      abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Salvar relato" }),
      );
      await userEvent.click(
        await screen.findByRole("button", { name: "Editar" }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Salvar relato" }),
      );
      expect(atualizarRelatoAcompanhamento).toHaveBeenCalledWith(
        "novo-1",
        expect.objectContaining({ procedimentoFeitoId: SESSAO }),
      );
      expect(criarRelatoAcompanhamento).toHaveBeenCalledTimes(1);
    });

    it("sem PRONTUARIO_EDITAR o submit nao chama a API nem muda o aviso (sessao vazia)", async () => {
      papel();
      abrir({ procedimentoFeitoId: "", procedures: [] });
      fireEvent.submit(screen.getByLabelText("Observações gerais").form);
      expect(screen.queryByText("Selecione o procedimento")).toBeNull();
      expect(criarRelatoAcompanhamento).not.toHaveBeenCalled();
    });

    it("com sessao mas sem paciente: submit mostra a frase de sessao invalida", async () => {
      abrir({ pacienteId: null });
      fireEvent.submit(
        (await screen.findByLabelText("Observações gerais")).form,
      );
      expect(
        await screen.findByText(
          "Sessão inválida para salvar o acompanhamento.",
        ),
      ).toBeInTheDocument();
      expect(criarRelatoAcompanhamento).not.toHaveBeenCalled();
    });

    it("enquanto salva: Salvar desabilitado, campos so-leitura, segundo submit ignorado", async () => {
      const S = adiado();
      criarRelatoAcompanhamento.mockReturnValueOnce(S.promessa);
      abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Salvar relato" }),
      );
      expect(
        screen.getByRole("button", { name: "Salvar relato" }),
      ).toBeDisabled();
      expect(evo()).toHaveAttribute("readonly");
      expect(screen.getByRole("switch")).toBeDisabled();
      fireEvent.submit(evo().form);
      expect(criarRelatoAcompanhamento).toHaveBeenCalledTimes(1);
      await act(async () => S.ok(RELATO));
      expect(
        await screen.findByText("Relato salvo com sucesso."),
      ).toBeInTheDocument();
    });

    it("cancelar edicao descarta o digitado e volta ao relato original", async () => {
      buscarRelatoPorSessao.mockResolvedValue(RELATO);
      abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Editar" }),
      );
      await userEvent.clear(evo());
      await userEvent.type(evo(), "Mudei");
      await userEvent.click(screen.getByRole("switch"));
      await userEvent.click(
        screen.getByRole("button", { name: "Cancelar edição" }),
      );
      expect(screen.getByText("Melhora")).toBeInTheDocument();
      expect(screen.getByText("Sim")).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Editar" }));
      expect(evo()).toHaveValue("Melhora");
      expect(screen.getByRole("switch")).toHaveAttribute(
        "aria-checked",
        "true",
      );
    });

    it("cancelar edicao limpa o erro de salvar", async () => {
      buscarRelatoPorSessao.mockResolvedValue(RELATO);
      atualizarRelatoAcompanhamento.mockRejectedValue(new Error("Falhou"));
      abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Editar" }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Salvar relato" }),
      );
      expect(await screen.findByText("Falhou")).toBeInTheDocument();
      await userEvent.click(
        screen.getByRole("button", { name: "Cancelar edição" }),
      );
      expect(screen.queryByText("Falhou")).toBeNull();
    });

    it("Cancelar edicao so existe com relato salvo e so com permissao", async () => {
      abrir();
      await screen.findByRole("button", { name: "Salvar relato" });
      expect(
        screen.queryByRole("button", { name: "Cancelar edição" }),
      ).toBeNull();
    });

    it("Editar mantem o aviso de sucesso anterior (como no ultimo commit)", async () => {
      criarRelatoAcompanhamento.mockResolvedValue(RELATO);
      abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Salvar relato" }),
      );
      expect(
        await screen.findByText("Relato salvo com sucesso."),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Editar" }));
      expect(screen.getByText("Relato salvo com sucesso.")).toBeInTheDocument();
    });

    it("novo envio limpa o sucesso anterior", async () => {
      criarRelatoAcompanhamento.mockResolvedValue(RELATO);
      atualizarRelatoAcompanhamento.mockRejectedValue(new Error("Falhou 2"));
      abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Salvar relato" }),
      );
      await screen.findByText("Relato salvo com sucesso.");
      await userEvent.click(screen.getByRole("button", { name: "Editar" }));
      await userEvent.click(
        screen.getByRole("button", { name: "Salvar relato" }),
      );
      expect(await screen.findByText("Falhou 2")).toBeInTheDocument();
      expect(screen.queryByText("Relato salvo com sucesso.")).toBeNull();
    });
  });

  describe("leitura e rodape", () => {
    it("texto so com espacos nao vira traco; texto nao e aparado (como no ultimo commit)", async () => {
      buscarRelatoPorSessao.mockResolvedValue({
        ...RELATO,
        evolucao: "  Texto  ",
        reacoes: "   ",
        observacoes: "",
      });
      abrir();
      await screen.findByText("Sim");
      expect(screen.getAllByText("—")).toHaveLength(1);
      const cartao = screen.getByText(
        "Evolução desde a última sessão",
      ).nextElementSibling;
      expect(cartao.textContent).toBe("  Texto  ");
    });

    it("apto: so Prosseguir (aciona so onConfirmProsseguir), sem Ajustar", async () => {
      buscarRelatoPorSessao.mockResolvedValue(RELATO);
      const { props: p } = abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Prosseguir para Execução" }),
      );
      expect(p.onConfirmProsseguir).toHaveBeenCalledTimes(1);
      expect(p.onAjustarPlano).not.toHaveBeenCalled();
      expect(
        screen.queryByRole("button", { name: "Ajustar Plano" }),
      ).toBeNull();
    });

    it("nao apto: so Ajustar Plano (aciona so onAjustarPlano), sem Prosseguir", async () => {
      buscarRelatoPorSessao.mockResolvedValue({
        ...RELATO,
        podeProsseguir: false,
      });
      const { props: p } = abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Ajustar Plano" }),
      );
      expect(p.onAjustarPlano).toHaveBeenCalledTimes(1);
      expect(p.onConfirmProsseguir).not.toHaveBeenCalled();
      expect(
        screen.queryByRole("button", { name: "Prosseguir para Execução" }),
      ).toBeNull();
    });

    it("rodape continua no modo edicao e some ao trocar para sessao sem relato", async () => {
      buscarRelatoPorSessao.mockImplementation((id) =>
        id === SESSAO ? Promise.resolve(RELATO) : Promise.reject(erro404()),
      );
      const a = abrir();
      await userEvent.click(
        await screen.findByRole("button", { name: "Editar" }),
      );
      expect(
        screen.getByRole("button", { name: "Prosseguir para Execução" }),
      ).toBeInTheDocument();
      a.reabrir({ procedimentoFeitoId: "outra" });
      await screen.findByRole("button", { name: "Salvar relato" });
      expect(
        screen.queryByRole("button", { name: "Prosseguir para Execução" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Cancelar edição" }),
      ).toBeNull();
    });

    it("sem permissao: relato novo so leitura, sem Salvar/Cancelar/Editar, rodape do relato segue", async () => {
      papel();
      buscarRelatoPorSessao.mockResolvedValue({
        ...RELATO,
        podeProsseguir: false,
      });
      abrir();
      await screen.findByRole("button", { name: "Ajustar Plano" });
      ["Editar", "Salvar relato", "Cancelar edição"].forEach((n) =>
        expect(screen.queryByRole("button", { name: n })).toBeNull(),
      );
    });

    it("textos fixos da tela", async () => {
      buscarRelatoPorSessao.mockResolvedValue(RELATO);
      abrir();
      await screen.findByText("Melhora");
      expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
      expect(
        screen.getByRole("dialog", { name: "Relato de acompanhamento" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Paciente apto para próxima sessão"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Evolução desde a última sessão"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Reações ou intercorrências"),
      ).toBeInTheDocument();
      expect(screen.getByText("Observações gerais")).toBeInTheDocument();
    });
  });
});
