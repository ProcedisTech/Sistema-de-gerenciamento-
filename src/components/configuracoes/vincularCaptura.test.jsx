import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VincularMembrosAoPerfilModal } from "./VincularMembrosAoPerfilModal";

const dublês = vi.hoisted(() => ({
  gravarVinculo: vi.fn(),
  aviso: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("../../services/api", () => ({
  equipeApi: { update: (...a) => dublês.gravarVinculo(...a) },
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => dublês.aviso,
}));

const perfil = { id: "perfil-recepcao-1", nome: "Recepção / Secretária" };
const perfisAcesso = [
  { id: "perfil-dono", nome: "Dono" },
  { id: "perfil-recepcao-1", nome: "Recepção / Secretária" },
  { id: "perfil-clinico-1", nome: "Profissional Clínico" },
];
const usuarios = [
  {
    id: "u0",
    nomeCompleto: "Doutor Dono",
    perfilAcessoId: "perfil-dono",
    perfilAcessoCodigo: "DONO",
    ativo: true,
  },
  {
    id: "u1",
    nomeCompleto: "Ana Secretária",
    email: "ana@x.invalid",
    perfilAcessoId: "perfil-recepcao-1",
    ativo: true,
  },
  {
    id: "u2",
    nomeCompleto: "Carlos Clínico",
    email: "carlos@x.invalid",
    perfilAcessoId: "perfil-clinico-1",
    ativo: true,
  },
  {
    id: "u3",
    nomeCompleto: "Bruna Apoio",
    email: "bruna@x.invalid",
    perfilAcessoId: "perfil-que-nao-existe",
    ativo: true,
  },
  {
    id: "u4",
    usuarioNome: "Sem Nome Completo",
    perfilAcessoId: "perfil-clinico-1",
    ativo: true,
  },
  {
    id: "u5",
    nomeCompleto: "Inativo Silva",
    perfilAcessoId: "perfil-clinico-1",
    ativo: false,
  },
];

function abrir(extra = {}) {
  const props = { onClose: vi.fn(), onSuccess: vi.fn(), ...extra };
  render(
    <VincularMembrosAoPerfilModal
      isOpen
      selectedProfile={perfil}
      usuarios={usuarios}
      perfisAcesso={perfisAcesso}
      {...props}
    />,
  );
  return props;
}

const marcar = (nome) =>
  fireEvent.click(screen.getByLabelText(`Selecionar ${nome}`));
const confirmar = (nome) =>
  fireEvent.click(screen.getByRole("button", { name: nome }));
const busca = () =>
  screen.getByPlaceholderText("Buscar por nome, e-mail ou perfil...");

beforeEach(() => {
  vi.clearAllMocks();
  // jsdom não tem matchMedia; o ViewportDialog consulta prefers-reduced-motion.
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  dublês.gravarVinculo.mockResolvedValue({ id: "ok" });
});

describe("Vincular: estados capturados do antigo", () => {
  it("fechado ou sem perfil: nada na tela", () => {
    const { rerender } = render(
      <VincularMembrosAoPerfilModal
        isOpen={false}
        selectedProfile={perfil}
        usuarios={usuarios}
      />,
    );
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    rerender(
      <VincularMembrosAoPerfilModal
        isOpen
        selectedProfile={null}
        usuarios={usuarios}
      />,
    );
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it("acessibilidade: diálogo modal com nome e descrição, foco inicial na janela", async () => {
    abrir();
    const d = screen.getByRole("dialog", {
      name: "Adicionar Membros ao Perfil",
      description: "Vincular colaboradores ao perfil Recepção / Secretária",
    });
    expect(d).toHaveAttribute("aria-modal", "true");
    await waitFor(() => expect(d).toHaveFocus());
    expect(screen.getByRole("button", { name: "Fechar" })).toBeInTheDocument();
  });

  it("lista: elegíveis, ordem, textos curtos, selo, já vinculado e rodapé", async () => {
    abrir();
    expect(
      screen.getByText(
        "Colaboradores vinculados assumirão todas as permissões deste perfil.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("1 já no perfil")).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: "Lista de colaboradores elegíveis" }),
    ).toBeInTheDocument();
    // Disponíveis em ordem alfabética pt-BR, depois quem já está no perfil.
    const rotulos = screen
      .getAllByRole("checkbox")
      .map((c) => c.getAttribute("aria-label"));
    expect(rotulos).toEqual([
      "Selecionar Bruna Apoio",
      "Selecionar Carlos Clínico",
      "Selecionar Sem Nome Completo",
      "Selecionar Ana Secretária",
    ]);
    expect(screen.queryByText("Doutor Dono")).toBeNull();
    expect(screen.queryByText("Inativo Silva")).toBeNull();
    expect(screen.getByText("Sem perfil")).toBeInTheDocument();
    expect(screen.getByText("Sem e-mail cadastrado")).toBeInTheDocument();
    expect(screen.getByText("Já vinculado")).toBeInTheDocument();
    const ana = screen.getByLabelText("Selecionar Ana Secretária");
    expect(ana).toBeChecked();
    expect(ana).toBeDisabled();
    // userEvent respeita o disabled como o navegador (fireEvent dispararia o onChange no jsdom).
    await userEvent.click(ana);
    expect(ana).toBeChecked();
    expect(
      screen.getByText("Nenhum novo membro selecionado"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Adicionar ao perfil" }),
    ).toBeDisabled();
  });

  it("nome exibido: sem nenhum nome, 'Pessoa sem nome'", () => {
    render(
      <VincularMembrosAoPerfilModal
        isOpen
        selectedProfile={perfil}
        usuarios={[{ id: "z", perfilAcessoId: "x", ativo: true }]}
        perfisAcesso={[]}
      />,
    );
    expect(screen.getByText("Pessoa sem nome")).toBeInTheDocument();
  });

  it("busca: por nome, por perfil atual, por e-mail (só já vinculado), sem resultado e limpar", () => {
    abrir();
    expect(screen.queryByRole("button", { name: "Limpar busca" })).toBeNull();
    fireEvent.change(busca(), { target: { value: "carlos" } });
    expect(screen.getByText("Carlos Clínico")).toBeInTheDocument();
    expect(screen.queryByText("Bruna Apoio")).toBeNull();

    fireEvent.change(busca(), { target: { value: "Profissional Clínico" } });
    expect(screen.getByText("Carlos Clínico")).toBeInTheDocument();
    expect(screen.getByText("Sem Nome Completo")).toBeInTheDocument();
    expect(screen.queryByText("Bruna Apoio")).toBeNull();

    fireEvent.change(busca(), { target: { value: "ana@x" } });
    expect(screen.getByText("Ana Secretária")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar todos" })).toBeNull();

    fireEvent.change(busca(), { target: { value: "zzzz" } });
    expect(
      screen.getByText("Nenhum colaborador encontrado"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Tente buscar por outro termo."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Limpar busca" }));
    expect(busca()).toHaveValue("");
    expect(screen.getByText("Bruna Apoio")).toBeInTheDocument();
  });

  it("lista vazia sem elegíveis: só dono e inativo", () => {
    render(
      <VincularMembrosAoPerfilModal
        isOpen
        selectedProfile={perfil}
        usuarios={[usuarios[0], usuarios[5]]}
        perfisAcesso={perfisAcesso}
      />,
    );
    expect(
      screen.getByText("Nenhum colaborador encontrado"),
    ).toBeInTheDocument();
  });

  it("seleção: 1 selecionado, marcar todos, desmarcar todos", () => {
    abrir();
    marcar("Carlos Clínico");
    expect(screen.getByText("1 selecionado")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Adicionar 1 colaborador" }),
    ).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Marcar todos" }));
    expect(screen.getByText("3 selecionados")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Adicionar 3 colaboradores" }),
    ).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Desmarcar todos" }));
    expect(
      screen.getByText("Nenhum novo membro selecionado"),
    ).toBeInTheDocument();
  });

  it("fechamentos: Escape, X, Cancelar e fundo chamam onClose; clique dentro não", () => {
    const { onClose } = abrir();
    const d = screen.getByRole("dialog");
    fireEvent.click(d);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(d, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.click(d.parentElement.firstChild);
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  it("Escape fecha também com o foco na busca (uma vez só)", () => {
    const { onClose } = abrir();
    busca().focus();
    fireEvent.keyDown(busca(), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("salvando: botão 'Salvando...', tudo desabilitado e nada fecha (nem Escape na busca)", async () => {
    let soltar;
    dublês.gravarVinculo.mockReturnValueOnce(new Promise((r) => (soltar = r)));
    const { onClose, onSuccess } = abrir();
    marcar("Carlos Clínico");
    confirmar("Adicionar 1 colaborador");
    const salvando = await screen.findByRole("button", { name: "Salvando..." });
    expect(salvando).toBeDisabled();
    expect(screen.getByRole("button", { name: "Fechar" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(screen.getByLabelText("Selecionar Bruna Apoio")).toBeDisabled();
    const d = screen.getByRole("dialog");
    fireEvent.keyDown(d, { key: "Escape" });
    fireEvent.keyDown(busca(), { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(d.parentElement.firstChild);
    expect(onClose).not.toHaveBeenCalled();
    soltar({});
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("sucesso com 1: uma chamada, toast, onSuccess e depois onClose", async () => {
    const ordem = [];
    const onSuccess = vi.fn(() => ordem.push("onSuccess"));
    const onClose = vi.fn(() => ordem.push("onClose"));
    abrir({ onSuccess, onClose });
    marcar("Carlos Clínico");
    confirmar("Adicionar 1 colaborador");
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(dublês.gravarVinculo).toHaveBeenCalledTimes(1);
    const [id, corpo] = dublês.gravarVinculo.mock.calls[0];
    expect(id).toBe("u2");
    expect(corpo).toMatchObject({
      id: "u2",
      nomeCompleto: "Carlos Clínico",
      email: "carlos@x.invalid",
      perfilAcessoId: "perfil-recepcao-1",
      ativo: true,
    });
    expect(Object.keys(corpo)).toEqual(
      expect.arrayContaining(["apareceNaAgenda", "agendaMultiVer"]),
    );
    expect(corpo.apareceNaAgenda).toBeUndefined();
    expect(corpo.agendaMultiVer).toBeUndefined();
    expect(dublês.aviso.success).toHaveBeenCalledWith(
      "1 colaborador vinculado a Recepção / Secretária com sucesso.",
    );
    expect(ordem).toEqual(["onSuccess", "onClose"]);
  });

  it("sucesso com 3: uma chamada por pessoa, na ordem da seleção, nome de usuário vira nomeCompleto", async () => {
    const { onClose } = abrir();
    marcar("Sem Nome Completo");
    marcar("Bruna Apoio");
    marcar("Carlos Clínico");
    confirmar("Adicionar 3 colaboradores");
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(dublês.gravarVinculo.mock.calls.map((c) => c[0])).toEqual([
      "u4",
      "u3",
      "u2",
    ]);
    expect(dublês.gravarVinculo.mock.calls[0][1]).toMatchObject({
      id: "u4",
      usuarioNome: "Sem Nome Completo",
      nomeCompleto: "Sem Nome Completo",
      perfilAcessoId: "perfil-recepcao-1",
    });
    expect(dublês.aviso.success).toHaveBeenCalledWith(
      "3 colaboradores vinculados a Recepção / Secretária com sucesso.",
    );
  });

  it("erro total: mostra 'Nome: mensagem', não fecha, sem toast, sem papel de alerta, seleção preservada", async () => {
    dublês.gravarVinculo.mockRejectedValueOnce(
      new Error("Servidor recusou o vínculo"),
    );
    const { onClose, onSuccess } = abrir();
    marcar("Carlos Clínico");
    confirmar("Adicionar 1 colaborador");
    expect(
      await screen.findByText("Carlos Clínico: Servidor recusou o vínculo"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(dublês.aviso.success).not.toHaveBeenCalled();
    expect(dublês.aviso.error).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Selecionar Carlos Clínico")).toBeChecked();
    expect(
      screen.getByRole("button", { name: "Adicionar 1 colaborador" }),
    ).toBeEnabled();
  });

  it("erro total sem mensagem: 'Falha ao vincular' e só o PRIMEIRO erro", async () => {
    dublês.gravarVinculo.mockRejectedValue({});
    abrir();
    marcar("Bruna Apoio");
    marcar("Carlos Clínico");
    confirmar("Adicionar 2 colaboradores");
    expect(
      await screen.findByText("Bruna Apoio: Falha ao vincular"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Carlos Clínico: Falha/)).toBeNull();
    expect(dublês.gravarVinculo).toHaveBeenCalledTimes(2);
  });

  // Trava o comportamento de hoje de propósito (a falha some); há um card para mudar isso.
  it("falha parcial: fecha, conta só os sucessos e ESCONDE a falha", async () => {
    dublês.gravarVinculo
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error("Falhou Bruna"));
    const { onClose, onSuccess } = abrir();
    marcar("Carlos Clínico");
    marcar("Bruna Apoio");
    confirmar("Adicionar 2 colaboradores");
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onSuccess).toHaveBeenCalledTimes(1);
    expect(dublês.aviso.success).toHaveBeenCalledWith(
      "1 colaborador vinculado a Recepção / Secretária com sucesso.",
    );
    expect(dublês.aviso.error).not.toHaveBeenCalled();
    expect(screen.queryByText(/Falhou Bruna/)).toBeNull();
  });
});
