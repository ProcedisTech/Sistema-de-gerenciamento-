import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AuditoriaDetailsModal } from "./AuditoriaDetailsModal";

vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));

const base = {
  id: "a1",
  criadoEm: "2026-10-01T00:30:00Z",
  nomeUsuario: "Pessoa A",
  acao: "PACIENTE_EDITAR",
  entidade: "PACIENTE",
  descricao: "Paciente Maria",
};

const mostrar = (registro) => {
  const onClose = vi.fn();
  const r = render(
    <AuditoriaDetailsModal registro={registro} onClose={onClose} />,
  );
  return { onClose, ...r };
};

describe("AuditoriaDetailsModal rede - alterações", () => {
  it("só entram campos que mudaram, de qualquer um dos lados, com rótulo de camel e snake", () => {
    mostrar({
      ...base,
      dadosAntigos:
        '{"nome_completo":"A","cpf":"1","so_antes":"x","ativo":true}',
      dadosNovos: '{"nomeCompleto":"B","cpf":"1","soDepois":"y","ativo":true}',
    });
    expect(screen.getByText("4 campos alterados")).toBeInTheDocument();
    expect(screen.getAllByText("Nome Completo")).toHaveLength(2);
    expect(screen.queryByText("CPF")).not.toBeInTheDocument();
    expect(screen.queryByText("Status")).not.toBeInTheDocument();
    expect(screen.getByText("So antes")).toBeInTheDocument();
    expect(screen.getByText("So Depois")).toBeInTheDocument();
  });

  it("listas em texto JSON também são estrutura: comparam por posição", () => {
    mostrar({ ...base, dadosAntigos: "[1]", dadosNovos: "[1,2]" });
    expect(screen.getByText("1 campos alterados")).toBeInTheDocument();
    expect(screen.getByText("Não informado")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("objetos iguais não geram campos nem bloco bruto vazio de campos", () => {
    mostrar({
      ...base,
      dadosAntigos: '{"nome":"A"}',
      dadosNovos: '{"nome":"A"}',
    });
    expect(screen.queryByText("Alterações detalhadas")).not.toBeInTheDocument();
    expect(screen.getAllByText("Antes")).toHaveLength(1);
    expect(screen.getAllByText("Depois")).toHaveLength(1);
  });

  it("sem dados brutos nem diferença na descrição não mostra Antes/Depois", () => {
    mostrar({ ...base, dadosAntigos: null, dadosNovos: null });
    expect(screen.queryByText("Antes")).not.toBeInTheDocument();
    expect(screen.queryByText("Alterações detalhadas")).not.toBeInTheDocument();
  });

  it("resumo corta no primeiro marcador da lista, não no mais à esquerda", () => {
    mostrar({
      ...base,
      dadosAntigos: null,
      dadosNovos: null,
      descricao: "Inicio (Nome alterado de 'a' para 'b') meio — Alterado: fim",
    });
    expect(
      screen.getByText("Inicio (Nome alterado de 'a' para 'b') meio"),
    ).toBeInTheDocument();
  });

  it("marcador com hífen simples e descrição vazia", () => {
    const a = mostrar({
      ...base,
      dadosAntigos: null,
      dadosNovos: null,
      descricao: "Resumo - Alterado: Campo ('1' -> '2')",
    });
    expect(screen.getByText("Resumo")).toBeInTheDocument();
    expect(screen.getByText("1 campos alterados")).toBeInTheDocument();
    a.unmount();
    mostrar({
      ...base,
      descricao: "",
      permissaoDescricao: "Descrição da permissão",
    });
    expect(screen.getByText("Descrição da permissão")).toBeInTheDocument();
  });

  it("nome do campo na descrição depois de Alterado: fica só o último pedaço", () => {
    mostrar({
      ...base,
      dadosAntigos: null,
      dadosNovos: null,
      descricao:
        "Editou — Alterado: Telefone ('1' -> '2'), Bairro ('3' -> '4')",
    });
    expect(screen.getByText("Telefone")).toBeInTheDocument();
    expect(screen.getByText("Bairro")).toBeInTheDocument();
  });
});

describe("AuditoriaDetailsModal rede - foco e teclado", () => {
  it("Tab no último volta ao primeiro, Shift+Tab no diálogo vai ao último, desabilitado é ignorado", () => {
    const { onClose } = mostrar(base);
    const dialogo = screen.getByRole("dialog");
    const primeiro = screen.getByRole("button", { name: "Fechar" });
    const ultimo = screen.getByRole("button", { name: "Fechar detalhes" });
    ultimo.focus();
    const tab = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(true);
    expect(primeiro).toHaveFocus();
    dialogo.focus();
    const volta = new KeyboardEvent("keydown", {
      key: "Tab",
      shiftKey: true,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(volta);
    expect(volta.defaultPrevented).toBe(true);
    expect(ultimo).toHaveFocus();
    primeiro.disabled = true;
    ultimo.focus();
    const meio = new KeyboardEvent("keydown", {
      key: "Tab",
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(meio);
    expect(primeiro).toBeDisabled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("outras teclas passam; Escape impede o padrão e fecha uma vez", () => {
    const { onClose } = mostrar(base);
    const outra = new KeyboardEvent("keydown", {
      key: "a",
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(outra);
    expect(outra.defaultPrevented).toBe(false);
    const esc = new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(esc);
    expect(esc.defaultPrevented).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("rolagem original do fundo é restaurada ao fechar e Escape depois não chama mais", () => {
    document.body.style.overflow = "scroll";
    const { onClose, unmount } = mostrar(base);
    expect(document.body.style.overflow).toBe("hidden");
    unmount();
    expect(document.body.style.overflow).toBe("scroll");
    document.body.style.overflow = "";
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe("AuditoriaDetailsModal rede - rótulo de chave desconhecida", () => {
  it("sem espaço sobrando nas pontas: inicial maiúscula e sublinhado nas bordas", () => {
    mostrar({
      ...base,
      dadosAntigos: '{"QtdItens":1,"_marca_":1,"__duplo__nome":1}',
      dadosNovos: '{"QtdItens":2,"_marca_":2,"__duplo__nome":2}',
    });
    const exato = { normalizer: (t) => t };
    for (const rotulo of ["Qtd Itens", "Marca", "Duplo  nome"]) {
      expect(screen.getAllByText(rotulo, exato)).toHaveLength(1);
    }
  });
});
