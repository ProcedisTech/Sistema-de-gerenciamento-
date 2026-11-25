import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import PreviaAcessoView from "./PreviaAcessoView";
import { PreviaAcessoProvider } from "../../contexts/PreviaAcessoContext";
import EquipePessoaView from "./EquipePessoaView";
import fixtures from "../../test/fixtures/equipePrototype.json";

const api = vi.hoisted(() => {
  const [buscar, get, list] = [vi.fn(), vi.fn(), vi.fn()];
  return { buscar, get, list };
});
vi.mock("../../services/api", () => {
  const listas = { inativos: api.list, listInativos: api.list, list: api.list };
  return {
    pacientesApi: { ...listas, get: api.get },
    disponibilidadeApi: { atualizar: vi.fn(), buscar: api.buscar },
    equipeApi: { get: api.get, update: vi.fn() },
    getOrgId: () => "test-org",
    authHeadersForFetch: async () => ({ Authorization: "Bearer x" }),
    getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
  };
});
vi.mock("../../contexts/useToast.js", () => {
  const aviso = { success: vi.fn(), error: vi.fn() };
  return { useToast: () => aviso };
});
vi.mock("./AuditoriaView", () => {
  return { AuditoriaView: () => <p>Histórico</p> };
});
vi.mock("./UsuarioCadastroModal", () => {
  return { default: () => null };
});

beforeEach(() => {
  api.buscar.mockResolvedValue([]);
  api.get.mockResolvedValue({});
  api.list.mockResolvedValue([]);
});
afterEach(() => {
  vi.clearAllMocks();
  cleanup();
});

const CATALOGO = fixtures.catalog;
const bruno = {
  id: "role-bruno",
  ativo: true,
  apareceNaAgenda: true,
  perfilAcessoId: "recepcao",
  roleName: "SECRETARIA",
  nomeCompleto: "Bruno Silva",
};
const RECEPCAO = { id: "recepcao", nome: "Recepção", codigo: "RECEPCAO" };
const fichaBase = {
  pessoa: bruno,
  perfil: RECEPCAO,
  orgId: "org-a",
  roles: [{ id: "role-sec", nome: "SECRETARIA" }],
  hojeIso: "2026-10-05",
  agenda: [],
  canManageUsers: true,
  canSeeAgenda: true,
  viewerIsDono: true,
  permissoes: CATALOGO,
  permissoesPerfil: ["agenda:VER", "AGENDA_CRIAR"],
};
const montarFicha = (alteracoes = {}) =>
  render(
    <MemoryRouter>
      <PreviaAcessoProvider>
        <EquipePessoaView {...fichaBase} {...alteracoes} />
      </PreviaAcessoProvider>
    </MemoryRouter>,
  );
// sinal positivo: o botão do hero "Cadastro" já está na tela antes de afirmar ausência
const heroPronto = () =>
  screen.getByRole("button", { name: "Abrir cadastro do usuário" });
const tituloDaPrevia = () =>
  screen.queryByRole("heading", { name: "O Procedi de Bruno" });
const botaoVerComo = () =>
  screen.getByRole("button", { name: "Ver como Bruno" });

describe("PreviaAcessoView", () => {
  it("lista o menu sem Gestão de Equipe, os botões do topo e o N de M", () => {
    const deAgenda = CATALOGO.filter(
      (p) => p.codigo.startsWith("AGENDA_") && p.codigo !== "AGENDA_APARECER",
    );
    render(
      <PreviaAcessoView
        catalogo={CATALOGO}
        codigos={["AGENDA_VER", "AGENDA_CRIAR"]}
        nome="Bruno"
        perfil="Recepção"
      />,
    );
    expect(tituloDaPrevia()).toBeInTheDocument();
    expect(screen.getByText("No menu")).toBeInTheDocument();
    expect(screen.getByText("Agenda", { selector: "li" })).toBeInTheDocument();
    expect(screen.queryByText("Gestão de Equipe")).not.toBeInTheDocument();
    expect(screen.getByText("Botões do topo")).toBeInTheDocument();
    expect(screen.getByText("Não aparece para Bruno")).toBeInTheDocument();
    expect(screen.getByTestId("previa-area-agenda")).toHaveTextContent(
      `2 de ${deAgenda.length}`,
    );
  });
});

describe("Ver como na EquipePessoaView", () => {
  it("o Dono vê o botão numa pessoa com perfil, clica e a prévia abre", () => {
    montarFicha();
    heroPronto();
    fireEvent.click(botaoVerComo());
    expect(tituloDaPrevia()).toBeInTheDocument();
    expect(screen.getByText("No menu")).toBeInTheDocument();
    expect(
      screen.queryByText("Gestão de Equipe", { selector: "li" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Sair da prévia" }));
    expect(tituloDaPrevia()).not.toBeInTheDocument();
  });

  it.each([
    ["viewer não-Dono", { viewerIsDono: false }],
    ["a própria pessoa", { isSelf: true }],
    [
      "pessoa sem perfil",
      { pessoa: { ...bruno, perfilAcessoId: null }, perfil: undefined },
    ],
    ["pessoa Dono", { perfil: { id: "dono", nome: "Dono", codigo: "DONO" } }],
  ])("o botão não aparece para %s", (_caso, alteracoes) => {
    montarFicha(alteracoes);
    heroPronto();
    expect(
      screen.queryByRole("button", { name: /^Ver (o sistema )?como/ }),
    ).toBeNull();
  });

  it("enquanto as permissões carregam o botão fica desabilitado", () => {
    montarFicha({ loadingPermissoes: true });
    expect(botaoVerComo()).toBeDisabled();
  });
});
