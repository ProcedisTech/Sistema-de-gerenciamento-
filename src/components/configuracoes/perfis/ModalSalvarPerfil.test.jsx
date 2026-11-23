import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ModalSalvarPerfil } from "./ModalSalvarPerfil";

afterEach(cleanup);

function montar(props = {}) {
  const fn = {
    onOpcao: vi.fn(),
    onNome: vi.fn(),
    onDescricao: vi.fn(),
    onConfirmar: vi.fn(),
    onFechar: vi.fn(),
  };
  const base = {
    aberto: true,
    perfilNome: "Recepção",
    membros: ["Pessoa0", "Pessoa1"],
    padraoBloqueado: false,
    opcao: "atualizar",
    nomeNovo: "Recepção (Personalizado)",
    descricaoNovo: "",
    nomeRepetido: false,
    salvando: false,
    ...fn,
    ...props,
  };
  return { ...render(<ModalSalvarPerfil {...base} />), fn };
}
const texto = () => document.body.textContent.replace(/\s+/g, " ");

describe("textos da captura", () => {
  it("fechado não desenha nada", () => {
    montar({ aberto: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("existente: título, subtítulo, opções, membros e botões", () => {
    montar();
    const t = texto();
    expect(t).toContain("Salvar Alterações do Perfil");
    expect(t).toContain(
      "Você fez alterações no perfil Recepção. Como deseja aplicar?",
    );
    expect(t).toContain("Atualizar o perfil existente (Recepção)");
    expect(t).toContain("Utilizado por 2 colaboradores: Pessoa0, Pessoa1");
    expect(t).toContain("Criar um novo perfil com as edições feitas");
    expect(screen.getByRole("button", { name: "Fechar" })).toHaveAttribute(
      "title",
      "Fechar modal",
    );
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "Confirmar e salvar" }),
    ).toBeEnabled();
    expect(screen.queryByLabelText("Nome do novo perfil *")).toBeNull();
  });

  it("1 colaborador no singular", () => {
    montar({ membros: ["Pessoa0"] });
    expect(texto()).toContain("Utilizado por 1 colaborador: Pessoa0");
  });

  it("opção novo: campos, placeholders (nome aprovado) e rótulos", () => {
    montar({ opcao: "novo", descricaoNovo: "x" });
    const nome = screen.getByLabelText("Nome do novo perfil *");
    expect(nome).toHaveAttribute(
      "placeholder",
      "Ex: Atendimento Avançado, Médico Plantonista...",
    );
    expect(nome).toHaveValue("Recepção (Personalizado)");
    const desc = screen.getByLabelText("Descrição (opcional)");
    expect(desc).toHaveAttribute(
      "placeholder",
      "Breve descrição da função deste perfil",
    );
    expect(desc).toHaveValue("x");
  });

  it("nome repetido: mostra o aviso e bloqueia Confirmar", () => {
    montar({ opcao: "novo", nomeRepetido: true });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Já existe um perfil com este nome nesta clínica.",
    );
    expect(
      screen.getByRole("button", { name: "Confirmar e salvar" }),
    ).toBeDisabled();
  });

  it("nome vazio na opção novo bloqueia Confirmar", () => {
    montar({ opcao: "novo", nomeNovo: "  " });
    expect(
      screen.getByRole("button", { name: "Confirmar e salvar" }),
    ).toBeDisabled();
  });

  it("padrão bloqueado: selo 'Bloqueado' e opção de atualizar não clica", () => {
    const { fn } = montar({
      padraoBloqueado: true,
      opcao: "novo",
      perfilNome: "Recepção / Secretária",
    });
    expect(texto()).toContain(
      "Atualizar modelo padrão (Recepção / Secretária)",
    );
    expect(texto()).toContain("Bloqueado");
    fireEvent.click(
      screen.getByRole("button", { name: /Atualizar modelo padrão/ }),
    );
    expect(fn.onOpcao).not.toHaveBeenCalled();
  });

  it("salvando: 'Salvando…' e botões travados", () => {
    montar({ salvando: true });
    expect(screen.getByRole("button", { name: "Salvando…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Fechar" })).toBeDisabled();
  });

  it("escolher a outra opção e confirmar chama os callbacks", () => {
    const { fn } = montar();
    fireEvent.click(
      screen.getByRole("button", { name: /Criar um novo perfil/ }),
    );
    expect(fn.onOpcao).toHaveBeenCalledWith("novo");
    fireEvent.click(screen.getByRole("button", { name: "Confirmar e salvar" }));
    expect(fn.onConfirmar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(fn.onFechar).toHaveBeenCalledTimes(1);
  });
});

// Textos em que o código novo difere da captura do antigo (viram teste verde quando corrigidos).
describe("divergências conhecidas da captura (it.fails)", () => {
  it("descrição da opção existente termina em 'vinculados a ele.'", () => {
    montar();
    expect(texto()).toContain(
      "passarão a valer para todos os colaboradores vinculados a ele.",
    );
  });

  it("descrição da opção novo termina em 'com estas permissões específicas.'", () => {
    montar();
    expect(texto()).toContain(
      "cria um novo perfil de acesso na clínica com estas permissões específicas.",
    );
  });

  it("padrão bloqueado: 'Modelos prontos do sistema são protegidos...' (sem 'Os')", () => {
    montar({ padraoBloqueado: true, opcao: "novo" });
    expect(texto()).toContain(
      "Modelos prontos do sistema são protegidos e não podem ser alterados diretamente. Crie um novo perfil abaixo.",
    );
  });

  it("padrão bloqueado continua mostrando 'Utilizado por N colaborador: nomes'", () => {
    montar({ padraoBloqueado: true, opcao: "novo", membros: ["Pessoa0"] });
    expect(texto()).toContain("Utilizado por 1 colaborador: Pessoa0");
  });
});

describe("janela de diálogo", () => {
  it("é anunciada como diálogo modal com nome acessível", () => {
    montar();
    const d = screen.getByRole("dialog", {
      name: "Salvar Alterações do Perfil",
    });
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(document.body.contains(d)).toBe(true);
    expect(d.parentElement.parentElement).toBe(document.body);
  });

  it("o foco entra na opção marcada ao abrir", () => {
    montar();
    expect(
      screen.getByRole("button", { name: /Atualizar o perfil existente/ }),
    ).toHaveFocus();
  });

  it("com padrão bloqueado, o foco entra na opção de criar", () => {
    montar({ padraoBloqueado: true, opcao: "novo" });
    expect(
      screen.getByRole("button", { name: /Criar um novo perfil/ }),
    ).toHaveFocus();
  });

  it("Escape fecha", () => {
    const { fn } = montar();
    fireEvent.keyDown(document.activeElement, { key: "Escape" });
    expect(fn.onFechar).toHaveBeenCalledTimes(1);
  });

  it("Escape fecha também com o foco dentro do campo de nome", () => {
    const { fn } = montar({ opcao: "novo" });
    const campo = screen.getByLabelText("Nome do novo perfil *");
    campo.focus();
    fireEvent.keyDown(campo, { key: "Escape" });
    expect(fn.onFechar).toHaveBeenCalledTimes(1);
  });

  it("Escape não fecha enquanto salva", () => {
    const { fn } = montar({ salvando: true });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(fn.onFechar).not.toHaveBeenCalled();
  });

  it("fundo escuro fecha; durante o salvar, não", () => {
    const { fn, rerender } = montar();
    const fundo = screen.getByRole("dialog").parentElement;
    fireEvent.mouseDown(fundo);
    expect(fn.onFechar).toHaveBeenCalledTimes(1);
    rerender(
      <ModalSalvarPerfil
        aberto
        perfilNome="Recepção"
        opcao="atualizar"
        nomeNovo=""
        descricaoNovo=""
        salvando
        onFechar={fn.onFechar}
      />,
    );
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement);
    expect(fn.onFechar).toHaveBeenCalledTimes(1);
  });

  it("foco preso: Tab do último volta ao primeiro; Shift+Tab do primeiro vai ao último", () => {
    montar();
    const fechar = screen.getByRole("button", { name: "Fechar" });
    const confirmar = screen.getByRole("button", {
      name: "Confirmar e salvar",
    });
    confirmar.focus();
    fireEvent.keyDown(confirmar, { key: "Tab" });
    expect(fechar).toHaveFocus();
    fireEvent.keyDown(fechar, { key: "Tab", shiftKey: true });
    expect(confirmar).toHaveFocus();
  });

  it("foco fora da janela volta para dentro no Tab", () => {
    montar();
    const fora = document.createElement("button");
    document.body.appendChild(fora);
    fora.focus();
    fireEvent.keyDown(fora, { key: "Tab" });
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(
      true,
    );
    fora.remove();
  });
});
