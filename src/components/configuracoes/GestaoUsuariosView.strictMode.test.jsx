// A lista de equipe montada dentro de React.StrictMode: a equipe carrega uma vez por montagem
// efetiva (o StrictMode monta o efeito duas vezes), as pessoas aparecem e o filtro funciona.
import { StrictMode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { screen, waitFor, within } from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn() },
  org: { roleUserId: "owner", recarregarContextoOrg: vi.fn(), orgId: "org-1" },
  relogio: { fuso: "America/Sao_Paulo", hojeIso: "2026-10-04" },
  papel: Object.fromEntries(
    [
      "isDono",
      "canSeeConfigEquipe",
      "canCreateUsers",
      "canManageUsers",
      "canDeleteUsers",
      "canSeeConfigPerfil",
      "canEditConfigPerfil",
      "canSeeConfigAuditoria",
      "canSeeAgenda",
      "canSeeAgendaMulti",
      "canManageBloqueiosAgenda",
    ].map((flag) => [flag, true]),
  ),
  byRange: vi.fn(),
}));

vi.mock("../../hooks/usePapel", () => ({ usePapel: () => mocks.papel }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => mocks.toast }));
vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => mocks.org }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => mocks.relogio,
}));
vi.mock("../../services/api", () => ({
  authHeadersForFetch: async () => ({}),
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
  agendasApi: { byRange: mocks.byRange },
  equipeApi: { update: vi.fn() },
  perfilApi: { buscar: vi.fn() },
}));
vi.mock("./InviteModal", () => ({
  InviteModal: () => <div>Convite aberto</div>,
}));
vi.mock("./EquipePessoaView", () => ({
  default: () => <div>Ficha aberta</div>,
}));
vi.mock("./GestaoPerfisTab", () => ({
  GestaoPerfisTab: () => <div>Editor de perfis</div>,
}));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Auditoria</div>,
}));

import { GestaoUsuariosView } from "./GestaoUsuariosView";

const respostas = {
  "/api/v1/equipe": [
    {
      id: "owner",
      usuarioId: "u1",
      roleId: "r1",
      nomeCompleto: "Ana Dono",
      email: "ana@clinica.com",
      ativo: true,
      apareceNaAgenda: true,
      perfilAcessoId: "p-dono",
      perfilAcessoCodigo: "DONO",
    },
    {
      id: "bruno",
      usuarioId: "u2",
      roleId: "r2",
      nomeCompleto: "Bruno Silva",
      email: "bruno@clinica.com",
      ativo: true,
      apareceNaAgenda: true,
      perfilAcessoId: "p-cli",
      perfilAcessoCodigo: "PROFISSIONAL_CLINICO",
    },
  ],
  "/api/v1/dimensoes/roles": [{ id: "r1", nome: "DENTISTA" }],
  "/api/v1/perfis-acesso": [
    { id: "p-dono", nome: "Dono", codigo: "DONO" },
    { id: "p-cli", nome: "Clínico", codigo: "PROFISSIONAL_CLINICO" },
  ],
  "/api/v1/dimensoes/especialidades": [],
  "/api/v1/permissoes": [
    {
      permissaoId: 1,
      codigo: "AGENDA_VER",
      nome: "Ver agenda",
      modulo: "Agenda",
    },
  ],
};

let fetchMock;
const chamadasA = (fim) =>
  fetchMock.mock.calls.filter(([url]) => String(url).endsWith(fim));

beforeEach(() => {
  window.localStorage.clear();
  mocks.byRange.mockResolvedValue([]);
  fetchMock = vi.fn(async (url) => {
    const caminho = Object.keys(respostas).find((c) => String(url).endsWith(c));
    const corpo = caminho
      ? respostas[caminho]
      : /\/permissoes$/.test(String(url))
        ? [1]
        : [];
    return { ok: true, json: async () => corpo };
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const montar = () =>
  render(
    <StrictMode>
      <MemoryRouter initialEntries={["/equipe"]}>
        <GestaoUsuariosView />
      </MemoryRouter>
    </StrictMode>,
  );

describe("GestaoUsuariosView em StrictMode", () => {
  it("carrega a equipe uma vez e mostra as pessoas", async () => {
    montar();
    expect(await screen.findByText("Bruno Silva")).toBeTruthy();
    expect(screen.getByText("Ana Dono")).toBeTruthy();
    for (const caminho of Object.keys(respostas)) {
      expect(chamadasA(caminho), caminho).toHaveLength(1);
    }
    // as funções de cada perfil também saem uma vez por perfil
    // essas chamadas saem depois da equipe aparecer: espera chegarem, depois reconfere o "exatamente 1"
    await waitFor(() => {
      expect(
        chamadasA("/api/v1/perfis-acesso/p-dono/permissoes").length,
      ).toBeGreaterThan(0);
      expect(
        chamadasA("/api/v1/perfis-acesso/p-cli/permissoes").length,
      ).toBeGreaterThan(0);
    });
    expect(chamadasA("/api/v1/perfis-acesso/p-dono/permissoes")).toHaveLength(
      1,
    );
    expect(chamadasA("/api/v1/perfis-acesso/p-cli/permissoes")).toHaveLength(1);
  });

  it("a barra de perfis e os cartões montam no StrictMode e, depois de esperar as cargas, cada chamada saiu uma vez", async () => {
    montar();
    // espera as cargas chegarem antes de contar (as funções por perfil saem depois da equipe)
    await waitFor(() => {
      expect(screen.getByTestId("trilho-perfis")).toBeInTheDocument();
      expect(
        chamadasA("/api/v1/perfis-acesso/p-dono/permissoes"),
      ).not.toHaveLength(0);
      expect(
        chamadasA("/api/v1/perfis-acesso/p-cli/permissoes"),
      ).not.toHaveLength(0);
    });
    expect(
      within(screen.getByTestId("kpis")).getAllByTestId("kpi"),
    ).toHaveLength(5);
    // "Toda a equipe" + os dois perfis, no trilho e nas etiquetas
    expect(
      within(screen.getByTestId("trilho-perfis")).getAllByTestId(
        "item-trilho-perfil",
      ),
    ).toHaveLength(3);
    expect(
      within(screen.getByTestId("barra-chips-perfis")).getAllByTestId(
        "chip-perfil",
      ),
    ).toHaveLength(3);
    for (const caminho of [
      ...Object.keys(respostas),
      "/api/v1/perfis-acesso/p-dono/permissoes",
      "/api/v1/perfis-acesso/p-cli/permissoes",
    ]) {
      expect(chamadasA(caminho), caminho).toHaveLength(1);
    }
  });

  it("a busca filtra a lista", async () => {
    montar();
    await screen.findByText("Bruno Silva");
    fireEvent.change(screen.getByLabelText("Buscar pessoa"), {
      target: { value: "bruno" },
    });
    await waitFor(() => expect(screen.queryByText("Ana Dono")).toBeNull());
    expect(screen.getByText("Bruno Silva")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Buscar pessoa"), {
      target: { value: "zzz" },
    });
    expect(await screen.findByText("Nenhuma pessoa encontrada")).toBeTruthy();
  });

  it("escolher um perfil abre a faixa e a janela de todos os perfis abre e fecha", async () => {
    montar();
    await screen.findByText("Bruno Silva");
    fireEvent.click(screen.getAllByRole("button", { name: /Clínico/ })[0]);
    expect(await screen.findByText("Adicionar membros")).toBeTruthy();
    expect(screen.getByText("Usar como base")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Todos os perfis (2)" }),
    );
    expect(await screen.findByText("Todos os perfis de acesso")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pronto" }));
    await waitFor(() =>
      expect(screen.queryByText("Todos os perfis de acesso")).toBeNull(),
    );
  });
});
