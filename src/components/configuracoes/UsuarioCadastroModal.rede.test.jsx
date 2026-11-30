// Rede de proteção (caixa-preta) do UsuarioCadastroModal: o painel filho é um
// dublê que registra as props recebidas e aciona os callbacks da casca.
import React from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const painel = vi.hoisted(() => ({ props: [], montagens: 0 }));

vi.mock("./PerfilProfissionalPanel", async () => {
  const React = await import("react");
  function PainelFalso(props) {
    painel.props.push(props);
    const [assinatura, setAssinatura] = React.useState(false);
    const [semBotao, setSemBotao] = React.useState(false);
    const abrir = (vazio) => {
      setSemBotao(vazio);
      setAssinatura(true);
      props.onSignatureOpenChange(true);
    };
    const fechar = () => {
      setAssinatura(false);
      props.onSignatureOpenChange(false);
    };
    return (
      <div data-testid="painel" data-readonly={String(props.readOnly)}>
        <button type="button" onClick={() => props.onBusyChange(true)}>
          falso ocupar
        </button>
        <button type="button" onClick={() => props.onBusyChange(false)}>
          falso liberar
        </button>
        <button type="button" onClick={() => abrir(false)}>
          falso assinar
        </button>
        <button type="button" onClick={() => abrir(true)}>
          falso assinar vazio
        </button>
        <button type="button" onClick={() => props.onCancel()}>
          falso cancelar
        </button>
        <button
          type="button"
          onClick={() => props.onPerfilAtualizado?.({ id: "x" })}
        >
          falso salvar
        </button>
        <button type="button" onClick={() => props.onMediaAtualizada?.("m")}>
          falso midia
        </button>
        <button type="button" onClick={() => props.onAlterarAcesso?.("a")}>
          falso acesso
        </button>
        {assinatura ? (
          <div
            data-signature-dialog=""
            tabIndex={-1}
            role="dialog"
            aria-label="Assinatura falsa"
          >
            {semBotao ? null : (
              <>
                <button type="button" aria-label="Fechar" onClick={fechar}>
                  x
                </button>
                <button type="button">Confirmar falso</button>
              </>
            )}
          </div>
        ) : null}
      </div>
    );
  }
  return { default: PainelFalso, PerfilProfissionalPanel: PainelFalso };
});

import UsuarioCadastroModal from "./UsuarioCadastroModal";

let aoFechar;
let origem;

const ultimas = () => painel.props.at(-1);
const abrir = (extras = {}, envolver = (x) => x) =>
  render(envolver(<UsuarioCadastroModal onClose={aoFechar} {...extras} />));
const botao = (name) => screen.getByRole("button", { name });
const ocupar = () => fireEvent.click(botao("falso ocupar"));
const assinar = () => fireEvent.click(botao("falso assinar"));
const dialogoAssinatura = () =>
  document.querySelector("[data-signature-dialog]");
const alvos = (area) =>
  [
    ...area.querySelectorAll(
      'button, input:not([type="hidden"]), select, textarea, a[href], [tabindex="0"]',
    ),
  ].filter((el) => !el.disabled && !el.closest(".sr-only"));

beforeEach(() => {
  painel.props = [];
  aoFechar = vi.fn();
  document.body.style.overflow = "auto";
  origem = document.body.appendChild(document.createElement("button"));
  origem.focus();
});

afterEach(() => {
  cleanup();
  origem.remove();
  document.body.style.overflow = "";
});

describe("UsuarioCadastroModal (rede)", () => {
  describe("renderização e props aos filhos", () => {
    it("usuário em leitura: título, subtítulo, Editar, atributos e props do painel", () => {
      const aoAcesso = vi.fn();
      const aoSalvar = vi.fn();
      const aoMidia = vi.fn();
      const pessoa = { id: "p1", nomeCompleto: "Ana" };
      abrir({
        pessoa,
        canManageUsers: true,
        onAlterarAcesso: aoAcesso,
        onSaved: aoSalvar,
        onMediaAtualizada: aoMidia,
      });
      const janela = screen.getByRole("dialog", {
        name: "Cadastro do Usuário",
      });
      expect(janela).toHaveAttribute("tabindex", "-1");
      expect(janela).toHaveAttribute("aria-busy", "false");
      expect(janela).toHaveAttribute("aria-labelledby");
      expect(janela.getAttribute("aria-modal")).toBe("true");
      expect(janela.getAttribute("aria-labelledby")).toBe(
        screen.getByRole("heading", { level: 2 }).id,
      );
      expect(
        screen.getByText("Visualização dos dados cadastrais"),
      ).toBeInTheDocument();
      expect(botao("Editar")).toBeEnabled();
      const fundo = botao("Fechar cadastro pelo fundo");
      expect(fundo).toHaveAttribute("tabindex", "-1");
      expect(fundo).toBeEnabled();
      expect(botao("Fechar cadastro do usuário")).toBeEnabled();
      const p = ultimas();
      expect(p.readOnly).toBe(true);
      expect(p.colaborador).toBe(pessoa);
      expect(p.modal).toBe(true);
      expect(p.isSelf).toBe(true);
      expect(p.canManageUsers).toBe(true);
      expect(p.onAlterarAcesso).toBe(aoAcesso);
      expect(p.onPerfilAtualizado).toBe(aoSalvar);
      expect(p.onMediaAtualizada).toBe(aoMidia);
      expect(Object.keys(p).sort()).toEqual([
        "canManageUsers",
        "colaborador",
        "isSelf",
        "modal",
        "onAlterarAcesso",
        "onBusyChange",
        "onCancel",
        "onMediaAtualizada",
        "onPerfilAtualizado",
        "onSignatureOpenChange",
        "readOnly",
      ]);
      fireEvent.click(botao("falso acesso"));
      fireEvent.click(botao("falso salvar"));
      fireEvent.click(botao("falso midia"));
      expect(aoAcesso).toHaveBeenCalledWith("a");
      expect(aoSalvar).toHaveBeenCalledWith({ id: "x" });
      expect(aoMidia).toHaveBeenCalledWith("m");
    });

    it("vazio: sem pessoa nem props, usa os padrões", () => {
      render(<UsuarioCadastroModal />);
      expect(
        screen.getByRole("dialog", { name: "Cadastro do Usuário" }),
      ).toBeInTheDocument();
      const p = ultimas();
      expect(p.readOnly).toBe(true);
      expect(p.isSelf).toBe(true);
      expect(p.canManageUsers).toBe(false);
      expect(p.colaborador ?? null).toBeNull();
      // sem onClose: Escape e fundo não quebram
      fireEvent.keyDown(document, { key: "Escape" });
      fireEvent.click(botao("Fechar cadastro pelo fundo"));
    });

    it("Editar -> título e subtítulo de edição, painel liberado; Cancelar volta à leitura", () => {
      abrir();
      fireEvent.click(botao("Editar"));
      expect(
        screen.getByRole("dialog", { name: "Editar Cadastro" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Atualize seus dados pessoais e de contato"),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
      expect(ultimas().readOnly).toBe(false);
      fireEvent.click(botao("falso cancelar"));
      expect(
        screen.getByRole("dialog", { name: "Cadastro do Usuário" }),
      ).toBeInTheDocument();
      expect(ultimas().readOnly).toBe(true);
      expect(botao("Editar")).toBeInTheDocument();
    });

    it("sem permissão de edição (colaborador): sem Editar, painel sempre só leitura", () => {
      abrir({
        isSelf: false,
        pessoa: { nomeCompleto: "Dra. Camila", usuarioNome: "cam" },
      });
      expect(
        screen.getByRole("dialog", { name: "Cadastro do Colaborador" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Visualização dos dados cadastrais de Dra. Camila"),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
      expect(ultimas().readOnly).toBe(true);
      expect(ultimas().isSelf).toBe(false);
    });

    it("colaborador só com usuarioNome e sem nada: nome alternativo e 'colaborador'", () => {
      const { unmount } = abrir({
        isSelf: false,
        pessoa: { usuarioNome: "cam" },
      });
      expect(
        screen.getByText("Visualização dos dados cadastrais de cam"),
      ).toBeInTheDocument();
      unmount();
      abrir({ isSelf: false });
      expect(
        screen.getByText("Visualização dos dados cadastrais de colaborador"),
      ).toBeInTheDocument();
    });
  });

  describe("carregando (gravando)", () => {
    it("ocupado: aria-busy, botões desabilitados, fundo e fechar não fecham", () => {
      abrir();
      ocupar();
      expect(screen.getByRole("dialog")).toHaveAttribute("aria-busy", "true");
      expect(botao("Editar")).toBeDisabled();
      expect(botao("Fechar cadastro pelo fundo")).toBeDisabled();
      expect(botao("Fechar cadastro do usuário")).toBeDisabled();
      fireEvent.click(botao("Fechar cadastro do usuário"));
      fireEvent.click(botao("Fechar cadastro pelo fundo"));
      expect(aoFechar).not.toHaveBeenCalled();
      fireEvent.click(botao("falso liberar"));
      expect(screen.getByRole("dialog")).toHaveAttribute("aria-busy", "false");
      fireEvent.click(botao("Fechar cadastro do usuário"));
      expect(aoFechar).toHaveBeenCalledTimes(1);
    });

    it("Escape ocupado é consumido sem fechar; livre fecha com preventDefault e stopPropagation", () => {
      abrir();
      const antes = vi.fn();
      window.addEventListener("keydown", antes);
      ocupar();
      const ev1 = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(ev1);
      expect(ev1.defaultPrevented).toBe(true);
      expect(aoFechar).not.toHaveBeenCalled();
      expect(antes).not.toHaveBeenCalled();
      fireEvent.click(botao("falso liberar"));
      const ev2 = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(ev2);
      expect(ev2.defaultPrevented).toBe(true);
      expect(aoFechar).toHaveBeenCalledTimes(1);
      window.removeEventListener("keydown", antes);
    });

    it("teclas que não são Tab nem Escape são ignoradas", () => {
      abrir();
      const ev = new KeyboardEvent("keydown", {
        key: "a",
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(false);
      expect(aoFechar).not.toHaveBeenCalled();
    });
  });

  describe("efeito do ouvinte (vivo) e do teclado", () => {
    it("o ouvinte lê o onClose atual sem se reinscrever", () => {
      const { rerender } = abrir();
      const novo = vi.fn();
      rerender(<UsuarioCadastroModal onClose={novo} />);
      fireEvent.keyDown(document, { key: "Escape" });
      expect(aoFechar).not.toHaveBeenCalled();
      expect(novo).toHaveBeenCalledTimes(1);
    });

    it("trava a rolagem; ao desmontar devolve a rolagem, o foco e remove o ouvinte", () => {
      const { unmount } = abrir();
      expect(document.body.style.overflow).toBe("hidden");
      unmount();
      expect(document.body.style.overflow).toBe("auto");
      expect(document.activeElement).toBe(origem);
      fireEvent.keyDown(document, { key: "Escape" });
      expect(aoFechar).not.toHaveBeenCalled();
    });

    it("não devolve o foco se quem o tinha saiu do documento", () => {
      const { unmount } = abrir();
      origem.remove();
      unmount();
      expect(document.activeElement).toBe(document.body);
      document.body.appendChild(origem);
    });

    it("Tab prende no fim e no começo da janela (inclui foco fora da janela)", () => {
      abrir();
      const janela = screen.getByRole("dialog");
      const lista = alvos(janela);
      lista.at(-1).focus();
      let ev = new KeyboardEvent("keydown", {
        key: "Tab",
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(lista[0]);
      lista[0].focus();
      ev = new KeyboardEvent("keydown", {
        key: "Tab",
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(ev);
      expect(document.activeElement).toBe(lista.at(-1));
      janela.focus();
      fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
      expect(document.activeElement).toBe(lista.at(-1));
      origem.focus();
      fireEvent.keyDown(document, { key: "Tab" });
      expect(document.activeElement).toBe(lista[0]);
    });

    it("Tab no meio da janela não é interceptado", () => {
      abrir();
      const lista = alvos(screen.getByRole("dialog"));
      lista[1].focus();
      const ev = new KeyboardEvent("keydown", {
        key: "Tab",
        bubbles: true,
        cancelable: true,
      });
      document.dispatchEvent(ev);
      expect(ev.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(lista[1]);
    });

    it("conteúdo sr-only e desabilitado fica fora dos alvos do Tab", () => {
      abrir();
      ocupar();
      const janela = screen.getByRole("dialog");
      const lista = alvos(janela);
      expect(lista).not.toContain(botao("Fechar cadastro do usuário"));
      lista.at(-1).focus();
      fireEvent.keyDown(document, { key: "Tab" });
      expect(document.activeElement).toBe(lista[0]);
    });
  });

  describe("assinatura aberta", () => {
    it("recebe o foco; Tab prende na assinatura; Escape clica no Fechar dela e o foco volta ao diálogo", () => {
      abrir();
      assinar();
      const area = dialogoAssinatura();
      expect(area).not.toBeNull();
      const dentro = alvos(area);
      expect(document.activeElement).toBe(dentro[0]);
      dentro.at(-1).focus();
      fireEvent.keyDown(document, { key: "Tab" });
      expect(document.activeElement).toBe(dentro[0]);
      fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
      expect(document.activeElement).toBe(dentro.at(-1));
      // fundo e fechar da casca ficam sem efeito enquanto assina
      fireEvent.click(botao("Fechar cadastro pelo fundo"));
      fireEvent.click(botao("Fechar cadastro do usuário"));
      expect(aoFechar).not.toHaveBeenCalled();
      const ev = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        document.dispatchEvent(ev);
      });
      expect(ev.defaultPrevented).toBe(true);
      expect(dialogoAssinatura()).toBeNull();
      expect(aoFechar).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(
        screen.getByRole("dialog", { name: "Cadastro do Usuário" }),
      );
      // depois de fechar, Escape volta a fechar o cadastro
      fireEvent.keyDown(document, { key: "Escape" });
      expect(aoFechar).toHaveBeenCalledTimes(1);
    });

    it("assinatura sem botões: Tab leva o foco à própria área; Escape sem Fechar não quebra", () => {
      abrir();
      fireEvent.click(botao("falso assinar vazio"));
      const area = dialogoAssinatura();
      expect(alvos(area)).toHaveLength(0);
      origem.focus();
      fireEvent.keyDown(document, { key: "Tab" });
      expect(document.activeElement).toBe(area);
      fireEvent.keyDown(document, { key: "Escape" });
      expect(aoFechar).not.toHaveBeenCalled();
    });

    it("Tab sem nenhuma assinatura montada, mas marcada como aberta, não quebra", () => {
      abrir();
      assinar();
      dialogoAssinatura().remove();
      expect(() => fireEvent.keyDown(document, { key: "Tab" })).not.toThrow();
    });
  });

  describe("StrictMode: clique conta 1", () => {
    const estrito = (x) => <React.StrictMode>{x}</React.StrictMode>;

    it("fundo fecha uma vez e Escape fecha uma vez", () => {
      abrir({}, estrito);
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      fireEvent.click(botao("Fechar cadastro pelo fundo"));
      expect(aoFechar).toHaveBeenCalledTimes(1);
      fireEvent.keyDown(document, { key: "Escape" });
      expect(aoFechar).toHaveBeenCalledTimes(2);
    });

    it("botão fechar conta 1; Editar vira edição uma vez; rolagem trava e devolve", () => {
      const { unmount } = abrir({}, estrito);
      expect(document.body.style.overflow).toBe("hidden");
      fireEvent.click(botao("Fechar cadastro do usuário"));
      expect(aoFechar).toHaveBeenCalledTimes(1);
      fireEvent.click(botao("Editar"));
      expect(
        screen.getAllByRole("dialog", { name: "Editar Cadastro" }),
      ).toHaveLength(1);
      unmount();
      expect(document.body.style.overflow).toBe("auto");
      expect(document.activeElement).toBe(origem);
    });

    it("assinatura sob StrictMode: foco e Escape fecham só a assinatura, 1 vez", () => {
      abrir({}, estrito);
      assinar();
      expect(document.activeElement).toBe(alvos(dialogoAssinatura())[0]);
      fireEvent.keyDown(document, { key: "Escape" });
      expect(dialogoAssinatura()).toBeNull();
      expect(aoFechar).not.toHaveBeenCalled();
    });
  });
});
