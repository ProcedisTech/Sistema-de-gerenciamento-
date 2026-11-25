import { StrictMode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  disponibilidadeBuscar: vi.fn(),
  listInativos: vi.fn(),
  listar: vi.fn(),
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  disponibilidadeApi: { buscar: mocks.disponibilidadeBuscar },
  equipeApi: { get: vi.fn(), update: vi.fn() },
  pacientesApi: { listInativos: mocks.listInativos, list: mocks.listar },
  authHeadersForFetch: vi.fn(async () => ({})),
  getApiErrorToastMessage: (err, fallback) => err?.message || fallback,
  getOrgId: vi.fn(() => "org-1"),
  setOrgId: vi.fn(),
}));
vi.mock("./gestaoUsuariosUtils", () => ({
  formatCargoLabel: (nome) => nome || "",
  criarPerfilComPermissoes: vi.fn(),
  atualizarPermissoesDoPerfil: vi.fn(),
}));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: {
    auth: {
      getSession: mocks.getSession,
      signInWithPassword: mocks.signInWithPassword,
    },
  },
}));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => null }));
vi.mock("./DisponibilidadeProfissionalModal", () => ({ default: () => null }));
vi.mock("./PreviaAcessoView", () => ({ default: () => null }));
// A aba Acesso e a barra Salvar são de outro arquivo: aqui só prova que o contrato com a casca
// (hook de acesso, modais, rascunho sujo) funciona em StrictMode.
vi.mock("./EquipePessoaAcesso", () => ({
  default: ({ acesso }) => (
    <button type="button" onClick={() => acesso.handleSelectDraftPerfil("2")}>
      Trocar perfil de teste
    </button>
  ),
  BarraSalvarAcesso: ({ tab, sujoAcesso, acesso }) =>
    tab === "acesso" && sujoAcesso ? (
      <button type="button" onClick={acesso.handleSalvarAcessoClick}>
        Salvar acesso
      </button>
    ) : null,
}));

import EquipePessoaView from "./EquipePessoaView";

const pessoa = {
  id: "p1",
  nomeCompleto: "Bruno Silva",
  roleId: "r1",
  roleName: "Esteticista",
  perfilAcessoId: "1",
  perfilAcessoNome: "Atendimento",
  ativo: true,
  apareceNaAgenda: true,
  email: "bruno@clinica.test",
};
const catalogo = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    nome: "Ver agenda",
    moduloCodigo: "agenda",
  },
  {
    permissaoId: 2,
    codigo: "PACIENTE_VER",
    nome: "Ver pacientes",
    moduloCodigo: "pacientes",
  },
  {
    permissaoId: 3,
    codigo: "AGENDA_APARECER",
    nome: "Aparecer na agenda",
    moduloCodigo: "agenda",
  },
];
const perfis = [
  {
    id: "1",
    nome: "Atendimento",
    codigo: "PROFISSIONAL_CLINICO",
    organizacaoSaudeId: "org-1",
  },
  {
    id: "2",
    nome: "Recepção",
    codigo: "SECRETARIA",
    organizacaoSaudeId: "org-1",
  },
];

function montar(extra = {}) {
  const props = {
    pessoa,
    orgId: "org-1",
    hojeIso: "2026-11-23",
    perfil: perfis[0],
    perfisAcesso: perfis,
    permissoes: catalogo,
    permissoesPerfil: [1],
    canManageUsers: true,
    canDeleteUsers: true,
    canSeeAgenda: true,
    canSeeConfigAuditoria: true,
    canEditPerfis: false,
    fetchHeaders: async () => ({}),
    onSalvarAcesso: vi.fn().mockResolvedValue(undefined),
    onDesativar: vi.fn().mockResolvedValue(undefined),
    ...extra,
  };
  render(
    <StrictMode>
      <EquipePessoaView {...props} />
    </StrictMode>,
  );
  return props;
}

beforeEach(() => {
  mocks.disponibilidadeBuscar.mockReset().mockResolvedValue([]);
  mocks.listInativos.mockReset().mockResolvedValue([]);
  mocks.listar.mockReset().mockResolvedValue([]);
  mocks.getSession.mockReset().mockResolvedValue({
    data: { session: { user: { email: "dono@clinica.test" } } },
  });
  mocks.signInWithPassword.mockReset().mockResolvedValue({ error: null });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => [2] }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function abrirAbaAcesso() {
  fireEvent.click(screen.getByRole("tab", { name: "Acesso" }));
  await screen.findByText("Trocar perfil de teste");
}

describe("EquipePessoaView em StrictMode", () => {
  it("monta, carrega pacientes e horários e mostra o topo e as seis abas", async () => {
    montar();
    expect(
      await screen.findByRole("heading", { name: /Bruno Silva/ }),
    ).toBeTruthy();
    expect(screen.getAllByRole("tab").map((a) => a.textContent)).toEqual([
      "Visão geral",
      "Agenda",
      "Atendimentos",
      "Pacientes",
      "Acesso",
      "Histórico",
    ]);
    await waitFor(() => expect(mocks.disponibilidadeBuscar).toHaveBeenCalled());
    await waitFor(() =>
      expect(mocks.listInativos).toHaveBeenCalledWith({ size: 500 }),
    );
    expect(mocks.listar).toHaveBeenCalledWith({ size: 500 });
    expect(
      screen
        .getByRole("tab", { name: "Visão geral" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("a ficha monta o topo e não repete as chamadas de API depois de assentar", async () => {
    montar();
    expect(await screen.findByTestId("ficha-hero")).toBeTruthy();
    expect(screen.getByTestId("ficha-nome").textContent).toContain("Bruno");
    await waitFor(() => expect(mocks.disponibilidadeBuscar).toHaveBeenCalled());
    await waitFor(() => expect(mocks.listInativos).toHaveBeenCalled());
    await act(async () => {});
    const buscas = mocks.disponibilidadeBuscar.mock.calls.length;
    const inativos = mocks.listInativos.mock.calls.length;
    // StrictMode dobra o efeito no máximo uma vez: nunca em laço
    expect(buscas).toBeLessThanOrEqual(2);
    expect(inativos).toBeLessThanOrEqual(2);
    await act(async () => {});
    expect(mocks.disponibilidadeBuscar).toHaveBeenCalledTimes(buscas);
    expect(mocks.listInativos).toHaveBeenCalledTimes(inativos);
  });

  it("salva o acesso uma vez por clique", async () => {
    const props = montar();
    await abrirAbaAcesso();
    fireEvent.click(screen.getByText("Trocar perfil de teste"));
    const salvar = await screen.findByRole("button", { name: "Salvar acesso" });
    fireEvent.click(salvar);
    await waitFor(() => expect(props.onSalvarAcesso).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(props.onSalvarAcesso).toHaveBeenCalledTimes(1);
    const [alvo, corpo] = props.onSalvarAcesso.mock.calls[0];
    expect(alvo.id).toBe("p1");
    expect(corpo).toEqual({ roleId: "r1", perfilAcessoId: "2" });
  });

  it("trocar de aba com acesso não salvo pede confirmação e Continuar editando mantém a aba", async () => {
    montar();
    await abrirAbaAcesso();
    fireEvent.click(screen.getByText("Trocar perfil de teste"));
    await screen.findByRole("button", { name: "Salvar acesso" });
    fireEvent.click(screen.getByRole("tab", { name: "Agenda" }));
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
    expect(screen.getByText("Sair sem salvar?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Continuar editando" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(
      screen.getByRole("tab", { name: "Acesso" }).getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("inativar com a senha certa chama onDesativar uma vez", async () => {
    const props = montar();
    fireEvent.click(
      screen.getByRole("button", { name: "Inativar colaborador" }),
    );
    expect(await screen.findByText("Inativar colaborador?")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Sua senha *"), {
      target: { value: "segredo-de-teste" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Desativar Bruno/ }));
    await waitFor(() => expect(props.onDesativar).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(props.onDesativar).toHaveBeenCalledTimes(1);
    expect(props.onDesativar.mock.calls[0]).toHaveLength(1);
    expect(mocks.signInWithPassword).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByText("Inativar colaborador?")).toBeNull(),
    );
  });

  it("inativar com a senha errada mostra o erro e não chama onDesativar", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: new Error("invalid") });
    const props = montar();
    fireEvent.click(
      screen.getByRole("button", { name: "Inativar colaborador" }),
    );
    await screen.findByText("Inativar colaborador?");
    fireEvent.click(screen.getByRole("button", { name: /Desativar Bruno/ }));
    expect(
      await screen.findByText("Informe sua senha para confirmar a inativação."),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Sua senha *"), {
      target: { value: "errada" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Desativar Bruno/ }));
    expect(
      await screen.findByText("Senha incorreta. Verifique e tente novamente."),
    ).toBeTruthy();
    expect(props.onDesativar).not.toHaveBeenCalled();
  });
});
