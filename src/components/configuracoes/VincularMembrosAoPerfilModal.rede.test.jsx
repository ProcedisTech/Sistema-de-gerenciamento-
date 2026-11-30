import React, { StrictMode } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { VincularMembrosAoPerfilModal } from "./VincularMembrosAoPerfilModal";

const d = vi.hoisted(() => ({
  update: vi.fn(),
  ok: vi.fn(),
  erro: vi.fn(),
}));
vi.mock("../../services/api", () => ({
  equipeApi: { update: (...a) => d.update(...a) },
  getApiErrorToastMessage: (e, p) => e?.message || p,
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: d.ok, error: d.erro }),
}));

const perfil = { id: "p1", nome: "Recepção" };
const perfis = [
  { id: "p1", nome: "Recepção" },
  { id: "p2", nome: "Clínico" },
];
const us = [
  {
    id: "dono",
    nomeCompleto: "Dona Dono",
    perfilAcessoId: "p2",
    perfilAcessoCodigo: "DONO",
    ativo: true,
  },
  {
    id: "a",
    nomeCompleto: "Ana Lima",
    email: "ana@x.invalid",
    perfilAcessoId: "p1",
    ativo: true,
  },
  {
    id: "b",
    nomeCompleto: "Bruno Dias",
    email: "b@x.invalid",
    perfilAcessoId: "p2",
    ativo: true,
    fotoUrl: "https://x.invalid/b.png",
  },
  {
    id: "c",
    nomeCompleto: "Carla Souza",
    perfilAcessoId: "p2",
    ativo: true,
    apareceNaAgenda: true,
    agendaMultiVer: false,
  },
  { id: "d", usuarioNome: "Davi Login", perfilAcessoId: "p2", ativo: true },
  { id: "i", nomeCompleto: "Inativo", perfilAcessoId: "p2", ativo: false },
];

const props = (x = {}) => ({
  isOpen: true,
  selectedProfile: perfil,
  usuarios: us,
  perfisAcesso: perfis,
  onClose: vi.fn(),
  onSuccess: vi.fn(),
  ...x,
});
const abrir = (x, strict = false) => {
  const p = props(x);
  const el = <VincularMembrosAoPerfilModal {...p} />;
  const r = render(strict ? <StrictMode>{el}</StrictMode> : el);
  return { p, ...r };
};
const marcar = (n) => fireEvent.click(screen.getByLabelText(`Selecionar ${n}`));
const btn = (n) => screen.getByRole("button", { name: n });
const busca = () =>
  screen.getByPlaceholderText("Buscar por nome, e-mail ou perfil...");

beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  d.update.mockResolvedValue({});
});

describe("VincularMembrosAoPerfilModal (rede)", () => {
  it("fechado ou sem perfil: nada renderiza", () => {
    const { rerender } = abrir({ isOpen: false });
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(
      <VincularMembrosAoPerfilModal {...props({ selectedProfile: null })} />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("sem usuarios nem perfisAcesso: lista vazia", () => {
    render(<VincularMembrosAoPerfilModal isOpen selectedProfile={perfil} />);
    expect(
      screen.getByText("Nenhum colaborador encontrado"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marcar todos" })).toBeNull();
  });

  it("dialog acessível, textos fixos e selo", () => {
    abrir();
    const dlg = screen.getByRole("dialog", {
      name: "Adicionar Membros ao Perfil",
      description: "Vincular colaboradores ao perfil Recepção",
    });
    expect(dlg).toHaveAttribute("aria-modal", "true");
    expect(
      screen.getByText(
        "Colaboradores vinculados assumirão todas as permissões deste perfil.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("1 já no perfil")).toBeInTheDocument();
    expect(btn("Fechar")).toBeEnabled();
  });

  it("lista: ordem pt-BR, dono e inativo fora, já vinculado ao fim, rótulos de perfil", () => {
    abrir();
    expect(
      screen.getAllByRole("checkbox").map((c) => c.getAttribute("aria-label")),
    ).toEqual([
      "Selecionar Bruno Dias",
      "Selecionar Carla Souza",
      "Selecionar Davi Login",
      "Selecionar Ana Lima",
    ]);
    expect(screen.queryByText("Dona Dono")).toBeNull();
    expect(screen.queryByText("Inativo")).toBeNull();
    expect(screen.getByText("Já vinculado")).toBeInTheDocument();
    expect(screen.getAllByText("Clínico")).toHaveLength(3);
    const ana = screen.getByLabelText("Selecionar Ana Lima");
    expect(ana).toBeChecked();
    expect(ana).toBeDisabled();
  });

  it("avatar: foto quando fotoUrl, senão iniciais; e-mail ou texto padrão", () => {
    abrir();
    const imgs = document.body.querySelectorAll("img");
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveAttribute("src", "https://x.invalid/b.png");
    expect(imgs[0]).toHaveAttribute("alt", "");
    expect(screen.getByText("CS")).toBeInTheDocument();
    expect(screen.getByText("DL")).toBeInTheDocument();
    expect(screen.getByText("ana@x.invalid")).toBeInTheDocument();
    expect(screen.getAllByText("Sem e-mail cadastrado")).toHaveLength(2);
  });

  it("nome: sem nenhum nome vira 'Pessoa sem nome'; perfil inexistente 'Sem perfil'", () => {
    render(
      <VincularMembrosAoPerfilModal
        isOpen
        selectedProfile={perfil}
        usuarios={[{ id: "z", perfilAcessoId: "nada", ativo: true }]}
        perfisAcesso={perfis}
      />,
    );
    expect(screen.getByText("Pessoa sem nome")).toBeInTheDocument();
    expect(screen.getByText("Sem perfil")).toBeInTheDocument();
  });

  it("busca: nome, perfil, e-mail, sem resultado e limpar", () => {
    abrir();
    expect(screen.queryByRole("button", { name: "Limpar busca" })).toBeNull();
    fireEvent.change(busca(), { target: { value: "  CARLA " } });
    expect(screen.getByText("Carla Souza")).toBeInTheDocument();
    expect(screen.queryByText("Bruno Dias")).toBeNull();
    fireEvent.change(busca(), { target: { value: "recep" } });
    expect(screen.getByText("Ana Lima")).toBeInTheDocument();
    expect(screen.queryByText("Carla Souza")).toBeNull();
    fireEvent.change(busca(), { target: { value: "b@x" } });
    expect(screen.getByText("Bruno Dias")).toBeInTheDocument();
    fireEvent.change(busca(), { target: { value: "zzzz" } });
    expect(
      screen.getByText("Nenhum colaborador encontrado"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Tente buscar por outro termo."),
    ).toBeInTheDocument();
    fireEvent.click(btn("Limpar busca"));
    expect(busca()).toHaveValue("");
    expect(screen.getByText("Bruno Dias")).toBeInTheDocument();
  });

  it("seleção: alternar, contagem, rótulos do botão, marcar e desmarcar todos", () => {
    abrir();
    expect(
      screen.getByText("Nenhum novo membro selecionado"),
    ).toBeInTheDocument();
    expect(btn("Adicionar ao perfil")).toBeDisabled();
    marcar("Bruno Dias");
    expect(screen.getByText("1 selecionado")).toBeInTheDocument();
    expect(btn("Adicionar 1 colaborador")).toBeEnabled();
    marcar("Bruno Dias");
    expect(
      screen.getByText("Nenhum novo membro selecionado"),
    ).toBeInTheDocument();
    marcar("Bruno Dias");
    fireEvent.click(btn("Marcar todos"));
    expect(screen.getByText("3 selecionados")).toBeInTheDocument();
    expect(btn("Adicionar 3 colaboradores")).toBeEnabled();
    fireEvent.click(btn("Desmarcar todos"));
    expect(
      screen.getByText("Nenhum novo membro selecionado"),
    ).toBeInTheDocument();
  });

  it("marcar todos respeita o filtro; sem disponíveis o botão some", () => {
    abrir();
    fireEvent.change(busca(), { target: { value: "bruno" } });
    fireEvent.click(btn("Marcar todos"));
    expect(screen.getByText("1 selecionado")).toBeInTheDocument();
    fireEvent.change(busca(), { target: { value: "ana@x" } });
    expect(
      screen.queryByRole("button", { name: /Marcar todos|Desmarcar todos/ }),
    ).toBeNull();
  });

  it("fechamentos: Escape, X, Cancelar e fundo chamam onClose; clique dentro não", () => {
    const { p } = abrir();
    const dlg = screen.getByRole("dialog");
    fireEvent.click(dlg);
    expect(p.onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(dlg, { key: "Escape" });
    fireEvent.click(btn("Fechar"));
    fireEvent.click(btn("Cancelar"));
    fireEvent.click(dlg.parentElement.firstChild);
    expect(p.onClose).toHaveBeenCalledTimes(4);
  });

  it("sem onClose/onSuccess: fechar e salvar não quebram", async () => {
    render(
      <VincularMembrosAoPerfilModal
        isOpen
        selectedProfile={perfil}
        usuarios={us}
        perfisAcesso={perfis}
      />,
    );
    fireEvent.click(btn("Cancelar"));
    marcar("Bruno Dias");
    fireEvent.click(btn("Adicionar 1 colaborador"));
    await waitFor(() => expect(d.ok).toHaveBeenCalled());
  });

  it("reabrir começa limpo (seleção, busca)", () => {
    const { p, rerender } = abrir();
    marcar("Bruno Dias");
    fireEvent.change(busca(), { target: { value: "bru" } });
    rerender(<VincularMembrosAoPerfilModal {...p} isOpen={false} />);
    rerender(<VincularMembrosAoPerfilModal {...p} isOpen />);
    expect(busca()).toHaveValue("");
    expect(
      screen.getByText("Nenhum novo membro selecionado"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Selecionar Bruno Dias")).not.toBeChecked();
  });

  it("sucesso com 1 (StrictMode): uma chamada, corpo, toast, onSuccess antes de onClose", async () => {
    const ordem = [];
    const onSuccess = vi.fn(() => ordem.push("s"));
    const onClose = vi.fn(() => ordem.push("c"));
    abrir({ onSuccess, onClose }, true);
    marcar("Carla Souza");
    fireEvent.click(btn("Adicionar 1 colaborador"));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(d.update).toHaveBeenCalledTimes(1);
    const [id, corpo] = d.update.mock.calls[0];
    expect(id).toBe("c");
    expect(corpo).toMatchObject({
      id: "c",
      nomeCompleto: "Carla Souza",
      perfilAcessoId: "p1",
      ativo: true,
    });
    expect(corpo.apareceNaAgenda).toBeUndefined();
    expect(corpo.agendaMultiVer).toBeUndefined();
    expect(d.ok).toHaveBeenCalledWith(
      "1 colaborador vinculado a Recepção com sucesso.",
    );
    expect(ordem).toEqual(["s", "c"]);
  });

  it("sucesso com 3: ordem da seleção, usuarioNome vira nomeCompleto, plural", async () => {
    const { p } = abrir();
    marcar("Davi Login");
    marcar("Bruno Dias");
    marcar("Carla Souza");
    fireEvent.click(btn("Adicionar 3 colaboradores"));
    await waitFor(() => expect(p.onClose).toHaveBeenCalledTimes(1));
    expect(d.update.mock.calls.map((c) => c[0])).toEqual(["d", "b", "c"]);
    expect(d.update.mock.calls[0][1]).toMatchObject({
      usuarioNome: "Davi Login",
      nomeCompleto: "Davi Login",
      perfilAcessoId: "p1",
    });
    expect(d.ok).toHaveBeenCalledWith(
      "3 colaboradores vinculados a Recepção com sucesso.",
    );
  });

  it("salvando: botão 'Salvando...', tudo desabilitado, nada fecha, clique repetido ignorado", async () => {
    let soltar;
    d.update.mockReturnValueOnce(new Promise((r) => (soltar = r)));
    const { p } = abrir();
    marcar("Bruno Dias");
    fireEvent.click(btn("Adicionar 1 colaborador"));
    const salvando = await screen.findByRole("button", { name: "Salvando..." });
    expect(salvando).toBeDisabled();
    expect(btn("Fechar")).toBeDisabled();
    expect(btn("Cancelar")).toBeDisabled();
    expect(btn("Marcar todos")).toBeDisabled();
    expect(screen.getByLabelText("Selecionar Carla Souza")).toBeDisabled();
    fireEvent.click(salvando);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    fireEvent.click(screen.getByRole("dialog").parentElement.firstChild);
    expect(p.onClose).not.toHaveBeenCalled();
    expect(d.update).toHaveBeenCalledTimes(1);
    soltar({});
    await waitFor(() => expect(p.onClose).toHaveBeenCalledTimes(1));
  });

  it("erro total: 'Nome: mensagem', não fecha, sem toast, seleção mantida, botão volta", async () => {
    d.update.mockRejectedValueOnce(new Error("Recusado"));
    const { p } = abrir();
    marcar("Bruno Dias");
    fireEvent.click(btn("Adicionar 1 colaborador"));
    expect(await screen.findByText("Bruno Dias: Recusado")).toBeInTheDocument();
    expect(p.onClose).not.toHaveBeenCalled();
    expect(p.onSuccess).not.toHaveBeenCalled();
    expect(d.ok).not.toHaveBeenCalled();
    expect(d.erro).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Selecionar Bruno Dias")).toBeChecked();
    expect(btn("Adicionar 1 colaborador")).toBeEnabled();
  });

  it("erro sem mensagem: 'Falha ao vincular', só o primeiro erro, e nova tentativa limpa o erro", async () => {
    d.update.mockRejectedValueOnce({}).mockRejectedValueOnce({});
    const { p } = abrir();
    marcar("Bruno Dias");
    marcar("Carla Souza");
    fireEvent.click(btn("Adicionar 2 colaboradores"));
    expect(
      await screen.findByText("Bruno Dias: Falha ao vincular"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Carla Souza: Falha/)).toBeNull();
    expect(d.update).toHaveBeenCalledTimes(2);
    fireEvent.click(btn("Adicionar 2 colaboradores"));
    await waitFor(() => expect(p.onClose).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/Falha ao vincular/)).toBeNull();
  });

  it("falha parcial: fecha, conta só os sucessos e não mostra a falha", async () => {
    d.update
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error("Falhou"));
    const { p } = abrir();
    marcar("Bruno Dias");
    marcar("Carla Souza");
    fireEvent.click(btn("Adicionar 2 colaboradores"));
    await waitFor(() => expect(p.onClose).toHaveBeenCalledTimes(1));
    expect(p.onSuccess).toHaveBeenCalledTimes(1);
    expect(d.ok).toHaveBeenCalledWith(
      "1 colaborador vinculado a Recepção com sucesso.",
    );
    expect(d.erro).not.toHaveBeenCalled();
    expect(screen.queryByText(/Falhou/)).toBeNull();
  });
  it("busca sem aria-label próprio; só placeholder", () => {
    abrir();
    expect(busca()).not.toHaveAttribute("aria-label");
    expect(busca()).toHaveAttribute("type", "text");
  });

  it("usuarios ou perfisAcesso nulos (aberto): o original lança erro", () => {
    const quieto = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() =>
      render(
        <VincularMembrosAoPerfilModal
          isOpen
          selectedProfile={perfil}
          usuarios={null}
          perfisAcesso={perfis}
        />,
      ),
    ).toThrow();
    expect(() =>
      render(
        <VincularMembrosAoPerfilModal
          isOpen
          selectedProfile={perfil}
          usuarios={us}
          perfisAcesso={null}
        />,
      ),
    ).toThrow();
    quieto.mockRestore();
  });
});
