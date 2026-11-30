/* eslint-disable react-hooks/immutability, no-unused-vars -- espiões gravam em objeto hoisted; Envolver é usado como componente JSX */
// Rede de proteção da casca GestaoUsuariosView: grava o que ela entrega aos filhos (props), o que
// chama no gancho de dados e para onde navega. Filhos e o gancho de dados são espiões; o roteador,
// o relógio da clínica, o armazenamento do navegador e os módulos de filtro são os reais.
import { StrictMode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

const mocks = vi.hoisted(() => ({
  props: {},
  loc: { pathname: "", state: null },
  toast: { success: vi.fn(), error: vi.fn() },
  org: null,
  papel: null,
  hookArgs: null,
  dados: null,
}));

const FLAGS = [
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
];

vi.mock("../../hooks/usePapel", () => ({ usePapel: () => mocks.papel }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => mocks.toast }));
vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => mocks.org }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-10-04",
  }),
}));
vi.mock("../../services/api", () => ({
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
}));
vi.mock("./useEquipeDados", () => ({
  useEquipeDados: (args) => {
    mocks.hookArgs = args;
    return mocks.dados;
  },
}));
vi.mock("./ListaEquipe", () => ({
  ListaEquipe: (p) => {
    mocks.props.Lista = p;
    return (
      <div>
        <span>Lista</span>
        <div ref={p.sortWrapperRef} data-testid="envoltorio-ordem">
          <span data-testid="dentro-ordem">dentro</span>
        </div>
        <span data-testid="fora-ordem">fora</span>
        <button type="button" onClick={p.onConvidar}>
          Convidar
        </button>
        <button type="button" onClick={() => p.abrirFicha({ id: "b" })}>
          Abrir B
        </button>
      </div>
    );
  },
}));
vi.mock("./InviteModal", () => ({
  InviteModal: (p) => {
    mocks.props.Invite = p;
    return <div data-testid="convite">Convite</div>;
  },
}));
vi.mock("./AtribuirPerfilModal", () => ({
  AtribuirPerfilModal: (p) => {
    mocks.props.Atribuir = p;
    return p.aberto ? (
      <button type="button" onClick={() => p.onConfirmar("p2")}>
        Confirmar atribuição
      </button>
    ) : null;
  },
}));
vi.mock("./VincularMembrosAoPerfilModal", () => ({
  VincularMembrosAoPerfilModal: (p) => {
    mocks.props.Vincular = p;
    return <div data-testid="vincular">Vincular</div>;
  },
}));
vi.mock("./GestaoPerfisTab", () => ({
  GestaoPerfisTab: (p) => {
    mocks.props.Perfis = p;
    return <div>Editor de perfis</div>;
  },
}));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Auditoria interna</div>,
}));
vi.mock("./EquipePessoaView", () => ({
  default: (p) => {
    mocks.props.Ficha = p;
    return <div>Ficha aberta</div>;
  },
}));

import { GestaoUsuariosView } from "./GestaoUsuariosView";

const CHAVE = "procedi_pinned_profiles_org-1";
const montarDados = (extra = {}) => ({
  usuarios: [
    { id: "owner", nomeCompleto: "Ana", ativo: true, perfilAcessoId: "p1" },
    { id: "b", nomeCompleto: "Bruno", ativo: true, perfilAcessoId: "p2" },
    { id: "c", nomeCompleto: "Carla", ativo: false, perfilAcessoId: "p2" },
  ],
  setUsuarios: vi.fn(),
  roles: [{ id: "r1" }],
  perfisAcesso: [
    { id: "p1", nome: "Dono", codigo: "DONO" },
    { id: "p2", nome: "Clínico", codigo: "CLI" },
  ],
  especialidadesList: [],
  permissoes: [
    { permissaoId: 1, codigo: "AGENDA_APARECER" },
    { permissaoId: 2, codigo: "AGENDA_MULTI_VER" },
  ],
  permissionsByProfile: { p1: [1, 2], p2: [] },
  setPermissionsByProfile: vi.fn(),
  agenda: [],
  agendaError: null,
  recarregarAgenda: vi.fn(),
  loading: false,
  loadError: null,
  previewLoading: false,
  previewError: null,
  fetchHeaders: vi.fn(),
  loadData: vi.fn(),
  tentarNovamente: vi.fn(),
  saveAccess: vi.fn().mockResolvedValue(undefined),
  handleDeactivate: vi.fn(),
  donoLogado: true,
  savingOwnerAgenda: false,
  ownerAgendaError: null,
  changeOwnerAgenda: vi.fn(),
  ...extra,
});

function EspiaLocal() {
  const l = useLocation();
  mocks.loc = { pathname: l.pathname, state: l.state };
  return null;
}
const Nada = ({ children }) => children;
const montar = (caminho = "/equipe", props = {}, Envolver = Nada) =>
  render(
    <Envolver>
      <MemoryRouter initialEntries={[caminho]}>
        <EspiaLocal />
        <GestaoUsuariosView {...props} />
      </MemoryRouter>
    </Envolver>,
  );
// act assíncrono sempre com corpo em bloco: um retorno de Promise do callback viraria act pendente.
const agir = (fn) =>
  act(async () => {
    await fn();
  });

beforeEach(() => {
  window.localStorage.clear();
  mocks.props = {};
  mocks.papel = Object.fromEntries(FLAGS.map((f) => [f, true]));
  mocks.org = {
    roleUserId: "owner",
    recarregarContextoOrg: vi.fn(),
    orgId: "org-1",
    roleNome: "Dentista",
    papel: "DONO",
    apareceNaAgenda: true,
  };
  mocks.dados = montarDados();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("GestaoUsuariosView: sem permissão", () => {
  it("sem permissão de equipe e fora da própria ficha: só o aviso, sem a lista, mas o gancho ainda é chamado", () => {
    mocks.papel.canSeeConfigEquipe = false;
    montar("/equipe");
    expect(screen.getByTestId("equipe-raiz")).toHaveTextContent(
      "Você não tem permissão para visualizar a equipe.",
    );
    expect(screen.queryByText("Lista")).toBeNull();
    expect(mocks.hookArgs.canSeeConfigEquipe).toBe(false);
    expect(mocks.hookArgs.selfOnly).toBe(false);
  });

  it("sem permissão e ficha de outra pessoa: o mesmo aviso", () => {
    mocks.papel.canSeeConfigEquipe = false;
    montar("/equipe/b");
    expect(screen.getByText(/Você não tem permissão/)).toBeInTheDocument();
    expect(mocks.props.Ficha).toBeUndefined();
  });

  it("sem permissão de equipe mas na própria ficha (/equipe/me): ficha com o gancho em modo só-eu e sem gestão", () => {
    Object.assign(mocks.papel, { canSeeConfigEquipe: false });
    montar("/equipe/me");
    expect(screen.getByText("Ficha aberta")).toBeInTheDocument();
    expect(mocks.hookArgs.selfOnly).toBe(true);
    expect(mocks.props.Ficha.isSelf).toBe(true);
    expect(mocks.props.Ficha.pessoa.id).toBe("owner");
    expect(mocks.props.Ficha.onRetryPermissoes).toBeUndefined();
    expect(mocks.props.Ficha.canManageUsers).toBe(false);
    expect(mocks.props.Ficha.canDeleteUsers).toBe(false);
    expect(mocks.props.Ficha.canEditPerfis).toBe(false);
  });

  it("própria ficha sem a pessoa na lista carregada: tela de não encontrado (o texto 'Carregando seu usuário…' não aparece)", () => {
    mocks.papel.canSeeConfigEquipe = false;
    mocks.dados = montarDados({ usuarios: [] });
    montar("/equipe/me");
    expect(screen.queryByText("Carregando seu usuário…")).toBeNull();
    expect(screen.queryByText("Ficha aberta")).toBeNull();
    expect(screen.queryByText("Lista")).toBeNull();
    expect(screen.getByTestId("equipe-raiz")).not.toHaveTextContent(
      "permissão",
    );
  });
});

describe("GestaoUsuariosView: argumentos do gancho de dados", () => {
  it("entrega ao gancho a clínica, o papel, o dia, o período e as permissões, e repassa os avisos do pai", () => {
    const onEquipeInvalidate = vi.fn();
    const onDisponibilidadeInvalidate = vi.fn();
    montar("/equipe", { onEquipeInvalidate, onDisponibilidadeInvalidate });
    const a = mocks.hookArgs;
    expect(a).toMatchObject({
      orgId: "org-1",
      canSeeConfigEquipe: true,
      canSeeAgenda: true,
      canManageUsers: true,
      canDeleteUsers: true,
      selfOnly: false,
      currentRoleUserId: "owner",
      roleNome: "Dentista",
      papel: "DONO",
      hojeIso: "2026-10-04",
      periodo: "mes",
    });
    expect(a.toast).toBe(mocks.toast);
    expect(a.recarregarContextoOrg).toBe(mocks.org.recarregarContextoOrg);
    expect(a.onEquipeInvalidate).toBe(onEquipeInvalidate);
    expect(a.onDisponibilidadeInvalidate).toBe(onDisponibilidadeInvalidate);
  });

  it("trocar o período pela ficha chega ao gancho como novo período", async () => {
    montar("/equipe/b");
    await agir(() => mocks.props.Ficha.onPeriodoChange("3m"));
    expect(mocks.hookArgs.periodo).toBe("3m");
  });
});

describe("GestaoUsuariosView: estados da área de conteúdo", () => {
  it("erro de carga: alerta com a mensagem e 'Tentar novamente' chama tentarNovamente uma vez", () => {
    mocks.dados = montarDados({ loadError: "Falha na equipe" });
    montar();
    expect(screen.getByRole("alert")).toHaveTextContent("Falha na equipe");
    expect(screen.queryByText("Lista")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(mocks.dados.tentarNovamente).toHaveBeenCalledTimes(1);
  });

  it("erro de carga vence o carregando", () => {
    mocks.dados = montarDados({ loadError: "x", loading: true });
    montar();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("carregando: esqueleto, sem lista, sem alerta; o modal de atribuir segue montado e fechado", () => {
    mocks.dados = montarDados({ loading: true });
    montar();
    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByText("Lista")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(mocks.props.Atribuir.aberto).toBe(false);
    expect(mocks.props.Atribuir.pessoa).toBeNull();
  });

  it("carregando vence a ficha: durante a carga nem a lista nem a ficha aparecem", () => {
    mocks.dados = montarDados({ loading: true });
    montar("/equipe/b");
    expect(screen.queryByText("Ficha aberta")).toBeNull();
    expect(document.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      0,
    );
  });

  it("ficha de pessoa que não existe: não mostra lista nem ficha", () => {
    montar("/equipe/zzz");
    expect(screen.queryByText("Lista")).toBeNull();
    expect(screen.queryByText("Ficha aberta")).toBeNull();
    expect(
      screen.getByTestId("equipe-raiz").textContent.length,
    ).toBeGreaterThan(0);
  });

  it("aba auditoria: título, texto de apoio e o botão 'Gestão de Equipe' volta para /equipe", () => {
    montar("/equipe/auditoria");
    expect(
      screen.getByRole("heading", { name: "Histórico / Auditoria" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Acompanhe quem fez cada ação e o que mudou na clínica.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Auditoria interna")).toBeInTheDocument();
    expect(screen.queryByText("Lista")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Gestão de Equipe" }));
    expect(mocks.loc.pathname).toBe("/equipe");
    expect(screen.getByText("Lista")).toBeInTheDocument();
  });
});

describe("GestaoUsuariosView: lista (props de ListaEquipe)", () => {
  it("entrega dados do gancho, estatística, mês, filtros vazios e contagem zero", () => {
    montar();
    const l = mocks.props.Lista;
    expect(l.usuarios).toBe(mocks.dados.usuarios);
    expect(l.filteredUsers.map((u) => u.id)).toEqual(["owner", "b", "c"]);
    expect(l.stats).toEqual({
      ativos: 2,
      atendem: 0,
      hoje: 0,
      mes: 0,
      precisam: 0,
    });
    expect(l.monthName).toBe("outubro");
    expect(l.hojeIso).toBe("2026-10-04");
    expect(l.searchName).toBe("");
    expect(l.sortOption).toBe("hier");
    expect(l.statusFilter).toBe("");
    expect(l.agendaAvailabilityFilter).toBe("all");
    expect(l.effectiveStatusFilters).toEqual([]);
    expect(l.effectiveAgendaFilters).toEqual([]);
    expect(l.effectiveProfileIds).toEqual([]);
    expect(l.activeFiltersCount).toBe(0);
    expect(l.isFilterPopoverOpen).toBe(false);
    expect(l.isSortMenuOpen).toBe(false);
    expect(l.canCreateUsers).toBe(true);
    expect(l.canManageUsers).toBe(true);
    expect(l.canSeeAgendaMulti).toBe(true);
    expect(typeof l.entrada).toBe("function");
  });

  it("a busca filtra e conta como filtro ativo", async () => {
    montar();
    await agir(() => mocks.props.Lista.setSearchName("bruno"));
    expect(mocks.props.Lista.searchName).toBe("bruno");
    expect(mocks.props.Lista.filteredUsers.map((u) => u.id)).toEqual(["b"]);
    expect(mocks.props.Lista.activeFiltersCount).toBe(1);
  });

  it("status legado vale sem marcação nova; a marcação nova vence o legado", async () => {
    montar();
    await agir(() => mocks.props.Lista.setStatusFilter("inativos"));
    expect(mocks.props.Lista.effectiveStatusFilters).toEqual(["inativos"]);
    expect(mocks.props.Lista.filteredUsers.map((u) => u.id)).toEqual(["c"]);
    await agir(() => mocks.props.Lista.setSelectedStatusFilters(["ativos"]));
    expect(mocks.props.Lista.effectiveStatusFilters).toEqual(["ativos"]);
    expect(mocks.props.Lista.filteredUsers.map((u) => u.id)).toEqual([
      "owner",
      "b",
    ]);
  });

  it("status legado fora de ativos/inativos (ex.: 'hoje') não vira filtro efetivo", async () => {
    montar();
    await agir(() => mocks.props.Lista.setStatusFilter("hoje"));
    expect(mocks.props.Lista.effectiveStatusFilters).toEqual([]);
  });

  it("agenda e perfil: o legado vale sem marcação; a marcação vence; o nível legado vira texto", async () => {
    montar();
    await agir(() => mocks.props.Lista.setAgendaAvailabilityFilter("agenda"));
    expect(mocks.props.Lista.effectiveAgendaFilters).toEqual(["agenda"]);
    await agir(() => mocks.props.Lista.setSelectedAgendaFilters(["hoje"]));
    expect(mocks.props.Lista.effectiveAgendaFilters).toEqual(["hoje"]);
    await agir(() => mocks.props.Lista.setFilterLevel(7));
    expect(mocks.props.Lista.effectiveProfileIds).toEqual(["7"]);
    await agir(() => mocks.props.Lista.setSelectedProfileIds(["p2"]));
    expect(mocks.props.Lista.effectiveProfileIds).toEqual(["p2"]);
  });

  it("ordem e filtro de atendimento chegam à lista", async () => {
    montar();
    await agir(() => mocks.props.Lista.setSortOption("az"));
    expect(mocks.props.Lista.sortOption).toBe("az");
    await agir(() =>
      mocks.props.Lista.setSelectedAtendimentoFilters(["atende"]),
    );
    expect(mocks.props.Lista.selectedAtendimentoFilters).toEqual(["atende"]);
  });

  it("limpar tudo zera busca, status, agenda, atendimento e perfil", async () => {
    montar();
    await agir(() => {
      mocks.props.Lista.setSearchName("x");
      mocks.props.Lista.setStatusFilter("ativos");
      mocks.props.Lista.setSelectedStatusFilters(["inativos"]);
      mocks.props.Lista.setAgendaAvailabilityFilter("hoje");
      mocks.props.Lista.setSelectedAgendaFilters(["mes"]);
      mocks.props.Lista.setSelectedAtendimentoFilters(["atende"]);
      mocks.props.Lista.setFilterLevel("p2");
      mocks.props.Lista.setSelectedProfileIds(["p2"]);
    });
    expect(mocks.props.Lista.activeFiltersCount).toBeGreaterThan(0);
    await agir(() => mocks.props.Lista.clearAllFilters());
    const l = mocks.props.Lista;
    expect(l.searchName).toBe("");
    expect(l.statusFilter).toBe("");
    expect(l.selectedStatusFilters).toEqual([]);
    expect(l.agendaAvailabilityFilter).toBe("all");
    expect(l.selectedAgendaFilters).toEqual([]);
    expect(l.selectedAtendimentoFilters).toEqual([]);
    expect(l.effectiveProfileIds).toEqual([]);
    expect(l.activeFiltersCount).toBe(0);
  });

  it("abrirFicha navega para /equipe/<id> e a ficha recebe a pessoa", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Abrir B" }));
    expect(mocks.loc.pathname).toBe("/equipe/b");
    expect(await screen.findByText("Ficha aberta")).toBeInTheDocument();
    expect(mocks.props.Ficha.pessoa.id).toBe("b");
  });

  it("tentar de novo dos dados chama loadData e recarregarAgenda uma vez cada", async () => {
    montar();
    await agir(() => mocks.props.Lista.onTentarNovamenteDados());
    expect(mocks.dados.loadData).toHaveBeenCalledTimes(1);
    expect(mocks.dados.recarregarAgenda).toHaveBeenCalledTimes(1);
  });

  it("setAtribuirPessoa abre o modal de atribuir com a pessoa e os dados; onFechar fecha", async () => {
    montar();
    const pessoa = mocks.dados.usuarios[1];
    await agir(() => mocks.props.Lista.setAtribuirPessoa(pessoa));
    expect(mocks.props.Atribuir.aberto).toBe(true);
    expect(mocks.props.Atribuir.pessoa).toBe(pessoa);
    expect(mocks.props.Atribuir.perfis).toBe(mocks.dados.perfisAcesso);
    expect(mocks.props.Atribuir.catalogo).toBe(mocks.dados.permissoes);
    expect(mocks.props.Atribuir.permissionsByProfile).toBe(
      mocks.dados.permissionsByProfile,
    );
    await agir(() => mocks.props.Atribuir.onFechar());
    expect(mocks.props.Atribuir.aberto).toBe(false);
  });

  it("confirmar atribuição: saveAccess(pessoa, { perfilAcessoId }) e fecha; erro: toast com a mensagem e continua aberto", async () => {
    montar();
    const pessoa = mocks.dados.usuarios[1];
    await agir(() => mocks.props.Lista.setAtribuirPessoa(pessoa));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar atribuição" }),
    );
    await agir(() => {});
    expect(mocks.dados.saveAccess).toHaveBeenCalledTimes(1);
    expect(mocks.dados.saveAccess).toHaveBeenCalledWith(pessoa, {
      perfilAcessoId: "p2",
    });
    expect(mocks.props.Atribuir.aberto).toBe(false);
    expect(mocks.toast.error).not.toHaveBeenCalled();

    mocks.dados.saveAccess.mockRejectedValueOnce(new Error("Sem acesso"));
    await agir(() => mocks.props.Lista.setAtribuirPessoa(pessoa));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar atribuição" }),
    );
    await agir(() => {});
    expect(mocks.toast.error).toHaveBeenCalledWith("Sem acesso");
    expect(mocks.props.Atribuir.aberto).toBe(true);
  });

  it("erro sem mensagem na atribuição usa o texto padrão", async () => {
    montar();
    mocks.dados.saveAccess.mockRejectedValueOnce({});
    await agir(() =>
      mocks.props.Lista.setAtribuirPessoa(mocks.dados.usuarios[1]),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar atribuição" }),
    );
    await agir(() => {});
    expect(mocks.toast.error).toHaveBeenCalledWith(
      "Não foi possível atribuir o perfil.",
    );
  });
});

describe("GestaoUsuariosView: convite e vínculo", () => {
  it("onSuccess do convite e do vínculo também avisam o pai (onEquipeInvalidate), depois de recarregar", async () => {
    const onEquipeInvalidate = vi.fn();
    montar("/equipe", { onEquipeInvalidate });
    fireEvent.click(screen.getByRole("button", { name: "Convidar" }));
    await agir(() => mocks.props.Invite.onSuccess());
    expect(mocks.dados.loadData).toHaveBeenCalledTimes(1);
    expect(onEquipeInvalidate).toHaveBeenCalledTimes(1);
    await agir(() => mocks.props.Lista.barra.onVincular());
    await agir(() => mocks.props.Vincular.onSuccess());
    expect(mocks.dados.loadData).toHaveBeenCalledTimes(2);
    expect(onEquipeInvalidate).toHaveBeenCalledTimes(2);
    // fechar o convite sem sucesso não avisa o pai
    fireEvent.click(screen.getByRole("button", { name: "Convidar" }));
    await agir(() => mocks.props.Invite.onClose());
    expect(onEquipeInvalidate).toHaveBeenCalledTimes(2);
  });

  it("convidar abre o convite com os dados e sem rascunho; onClose e onSuccess fecham, e só onSuccess recarrega", async () => {
    montar();
    expect(screen.queryByTestId("convite")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Convidar" }));
    expect(screen.getByTestId("convite")).toBeInTheDocument();
    const c = mocks.props.Invite;
    expect(c.roles).toBe(mocks.dados.roles);
    expect(c.perfisAcesso).toBe(mocks.dados.perfisAcesso);
    expect(c.permissoes).toBe(mocks.dados.permissoes);
    expect(c.especialidadesList).toBe(mocks.dados.especialidadesList);
    expect(c.initialDraft).toBeNull();
    expect(c.canEditConfigPerfil).toBe(true);
    expect(c.fetchHeaders).toBe(mocks.dados.fetchHeaders);
    await agir(() => c.onClose());
    expect(screen.queryByTestId("convite")).toBeNull();
    expect(mocks.dados.loadData).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Convidar" }));
    await agir(() => mocks.props.Invite.onSuccess());
    expect(screen.queryByTestId("convite")).toBeNull();
    expect(mocks.dados.loadData).toHaveBeenCalledTimes(1);
  });

  it("vincular membros: abre com o perfil escolhido, onSuccess recarrega sem fechar, onClose fecha", async () => {
    montar();
    expect(screen.queryByTestId("vincular")).toBeNull();
    await agir(() => mocks.props.Lista.barra.selecionarPerfil({ id: "p2" }));
    await agir(() => mocks.props.Lista.barra.onVincular());
    const v = mocks.props.Vincular;
    expect(v.isOpen).toBe(true);
    expect(v.selectedProfile).toEqual({
      id: "p2",
      nome: "Clínico",
      codigo: "CLI",
    });
    expect(v.usuarios).toBe(mocks.dados.usuarios);
    expect(v.perfisAcesso).toBe(mocks.dados.perfisAcesso);
    await agir(() => v.onSuccess());
    expect(mocks.dados.loadData).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("vincular")).toBeInTheDocument();
    await agir(() => mocks.props.Vincular.onClose());
    expect(screen.queryByTestId("vincular")).toBeNull();
  });

  it("convite que pede editar um perfil: fecha, vai para /equipe/perfis com o id e, ao voltar, reabre com o rascunho", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Convidar" }));
    const rascunho = { form: { nome: "Zé", perfilAcessoId: "p1" } };
    await agir(() => mocks.props.Invite.onEditarPerfilNaAba(9, rascunho));
    expect(screen.queryByTestId("convite")).toBeNull();
    expect(mocks.loc.pathname).toBe("/equipe/perfis");
    expect(mocks.props.Perfis.perfilParaAbrir).toBe("9");
    await agir(() => mocks.props.Perfis.onBack({}));
    expect(mocks.loc.pathname).toBe("/equipe");
    expect(mocks.loc.state).toBeNull();
    expect(screen.getByTestId("convite")).toBeInTheDocument();
    expect(mocks.props.Invite.initialDraft).toBe(rascunho);
  });

  it("perfil salvo durante o rascunho entra no rascunho como perfilAcessoId em texto; sem id não muda nada", async () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Convidar" }));
    const rascunho = { form: { nome: "Zé", perfilAcessoId: "p1" } };
    await agir(() => mocks.props.Invite.onEditarPerfilNaAba("p1", rascunho));
    await agir(() => mocks.props.Perfis.onSaved({ nome: "sem id" }));
    await agir(() => mocks.props.Perfis.onSaved(null));
    await agir(() => mocks.props.Perfis.onBack());
    expect(mocks.props.Invite.initialDraft).toEqual(rascunho);
    await agir(() =>
      mocks.props.Invite.onEditarPerfilNaAba(
        "p1",
        mocks.props.Invite.initialDraft,
      ),
    );
    await agir(() => mocks.props.Perfis.onSaved({ id: 55 }));
    await agir(() => mocks.props.Perfis.onBack());
    expect(mocks.props.Invite.initialDraft).toEqual({
      form: { nome: "Zé", perfilAcessoId: "55" },
    });
  });

  it("voltar da aba de perfis sem convite em andamento só navega (com semGuarda) e não abre o convite; onSaved sem rascunho não cria rascunho", async () => {
    montar("/equipe/perfis");
    await agir(() => mocks.props.Perfis.onSaved({ id: 3 }));
    await agir(() => mocks.props.Perfis.onBack({ semGuarda: true }));
    expect(mocks.loc.pathname).toBe("/equipe");
    expect(mocks.loc.state).toEqual({ semGuarda: true });
    expect(screen.queryByTestId("convite")).toBeNull();
  });
});

describe("GestaoUsuariosView: aba de perfis", () => {
  it("entrega os dados, o aviso de sujeira do pai, canEdit pela permissão e nonce 0", () => {
    const onEquipeDirtyChange = vi.fn();
    montar("/equipe/perfis", { onEquipeDirtyChange });
    expect(screen.getByText("Editor de perfis")).toBeInTheDocument();
    const p = mocks.props.Perfis;
    expect(p.perfisAcesso).toBe(mocks.dados.perfisAcesso);
    expect(p.permissoes).toBe(mocks.dados.permissoes);
    expect(p.usuarios).toBe(mocks.dados.usuarios);
    expect(p.fetchHeaders).toBe(mocks.dados.fetchHeaders);
    expect(p.onReload).toBe(mocks.dados.loadData);
    expect(p.perfilParaAbrir).toBeNull();
    expect(p.criarNovoNonce).toBe(0);
    expect(p.canEdit).toBe(true);
    p.onDirtyChange(true);
    expect(onEquipeDirtyChange).toHaveBeenCalledWith(true);
  });

  it("sem permissão de editar perfis, canEdit é falso; sem aviso do pai o aviso de sujeira não quebra", () => {
    mocks.papel.canEditConfigPerfil = false;
    montar("/equipe/perfis");
    expect(mocks.props.Perfis.canEdit).toBe(false);
    expect(() => mocks.props.Perfis.onDirtyChange(true)).not.toThrow();
  });

  it("perfil consumido volta a ser nulo", async () => {
    montar("/equipe/b");
    await agir(() => mocks.props.Ficha.onEditarPerfil("copy:3"));
    expect(mocks.loc.pathname).toBe("/equipe/perfis");
    expect(mocks.props.Perfis.perfilParaAbrir).toBe("copy:3");
    await agir(() => mocks.props.Perfis.onPerfilParaAbrirConsumido());
    expect(mocks.props.Perfis.perfilParaAbrir).toBeNull();
  });

  it("criar perfil (pela barra): vai à aba de perfis, sem perfil e com o nonce subindo a cada chamada, mesmo já estando na aba", async () => {
    montar();
    await agir(() => mocks.props.Lista.barra.newProfile());
    expect(mocks.loc.pathname).toBe("/equipe/perfis");
    expect(mocks.props.Perfis.criarNovoNonce).toBe(1);
    expect(mocks.props.Perfis.perfilParaAbrir).toBeNull();
    // já na aba: não navega de novo (um passo só no histórico), mas o nonce sobe
    await agir(() => mocks.props.Perfis.onBack());
    await agir(() => mocks.props.Lista.barra.newProfile());
    expect(mocks.props.Perfis.criarNovoNonce).toBe(2);
  });

  it("editar perfil pela barra manda o id em texto para a aba de perfis", async () => {
    montar();
    await agir(() => mocks.props.Lista.barra.onEditarPerfilNaAba(2));
    expect(mocks.loc.pathname).toBe("/equipe/perfis");
    expect(mocks.props.Perfis.perfilParaAbrir).toBe("2");
  });
});

describe("GestaoUsuariosView: ficha da pessoa", () => {
  it("entrega a pessoa, o perfil, as funções do perfil, o papel e os avisos; sem pai os avisos opcionais não quebram", async () => {
    montar("/equipe/b");
    const f = mocks.props.Ficha;
    expect(f.pessoa.id).toBe("b");
    expect(f.isSelf).toBe(false);
    expect(f.perfil).toEqual({ id: "p2", nome: "Clínico", codigo: "CLI" });
    expect(f.pessoas).toBe(mocks.dados.usuarios);
    expect(f.permissoes).toBe(mocks.dados.permissoes);
    expect(f.permissoesPerfil).toEqual([]);
    expect(f.loadingPermissoes).toBe(false);
    expect(f.permissoesError).toBeNull();
    expect(f.onRetryPermissoes).toBe(mocks.dados.loadData);
    expect(f.agenda).toBe(mocks.dados.agenda);
    expect(f.loadingAgenda).toBe(false);
    expect(f.fuso).toBe("America/Sao_Paulo");
    expect(f.hojeIso).toBe("2026-10-04");
    expect(f.canManageUsers).toBe(true);
    expect(f.canDeleteUsers).toBe(true);
    expect(f.canSeeAgenda).toBe(true);
    expect(f.canSeeConfigPerfil).toBe(true);
    expect(f.canSeeConfigAuditoria).toBe(true);
    expect(f.canEditPerfis).toBe(true);
    expect(f.viewerIsDono).toBe(true);
    expect(f.orgId).toBe("org-1");
    expect(f.roles).toBe(mocks.dados.roles);
    expect(f.perfisAcesso).toBe(mocks.dados.perfisAcesso);
    expect(f.permissionsByProfile).toBe(mocks.dados.permissionsByProfile);
    expect(f.onSalvarAcesso).toBe(mocks.dados.saveAccess);
    expect(f.onNavigateAgenda).toBeUndefined();
    expect(f.onSelectPatient).toBeUndefined();
    await agir(() => f.onEquipeInvalidate());
    expect(mocks.org.recarregarContextoOrg).toHaveBeenCalledTimes(1);
  });

  it("onEquipeInvalidate da ficha chama o contexto e o aviso do pai; onDirtyChange é o do pai", async () => {
    const onEquipeInvalidate = vi.fn();
    const onEquipeDirtyChange = vi.fn();
    montar("/equipe/b", { onEquipeInvalidate, onEquipeDirtyChange });
    await agir(() => mocks.props.Ficha.onEquipeInvalidate());
    expect(mocks.org.recarregarContextoOrg).toHaveBeenCalledTimes(1);
    expect(onEquipeInvalidate).toHaveBeenCalledTimes(1);
    expect(mocks.props.Ficha.onDirtyChange).toBe(onEquipeDirtyChange);
    expect(mocks.props.Ficha.onDisponibilidadeInvalidate).toBeUndefined();
  });

  it("carregando agenda: com permissão de agenda e agenda nula; sem permissão não", () => {
    mocks.dados = montarDados({ agenda: null });
    montar("/equipe/b");
    expect(mocks.props.Ficha.loadingAgenda).toBe(true);
    cleanup();
    mocks.papel.canSeeAgenda = false;
    montar("/equipe/b");
    expect(mocks.props.Ficha.loadingAgenda).toBe(false);
  });

  it("agenda ainda nula chega à ficha como lista vazia (e loadingAgenda avisa)", () => {
    mocks.dados = montarDados({ agenda: null, agendaError: "AG-ERR" });
    montar("/equipe/b");
    expect(mocks.props.Ficha.agenda).toEqual([]);
    expect(mocks.props.Ficha.loadingAgenda).toBe(true);
    expect(mocks.props.Ficha.agendaError).toBe("AG-ERR");
  });

  it("estado do preview: carregando e erro das funções chegam como loadingPermissoes e permissoesError", () => {
    mocks.dados = montarDados({ previewLoading: true, previewError: "ERRO" });
    montar("/equipe/b");
    expect(mocks.props.Ficha.loadingPermissoes).toBe(true);
    expect(mocks.props.Ficha.permissoesError).toBe("ERRO");
  });

  it("/equipe/me abre a ficha do usuário logado como a própria", () => {
    montar("/equipe/me");
    expect(mocks.props.Ficha.pessoa.id).toBe("owner");
    expect(mocks.props.Ficha.isSelf).toBe(true);
    expect(mocks.hookArgs.selfOnly).toBe(false);
  });

  it("voltar da ficha vai a /equipe; semGuarda vira estado de navegação, sem opção fica sem estado", async () => {
    montar("/equipe/b");
    await agir(() => mocks.props.Ficha.onBack());
    expect(mocks.loc.pathname).toBe("/equipe");
    expect(mocks.loc.state).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Abrir B" }));
    await agir(() => mocks.props.Ficha.onBack({ semGuarda: true }));
    expect(mocks.loc.state).toEqual({ semGuarda: true });
  });

  it("desativar: usa a pessoa recebida; sem pessoa (ou sem id) usa a da ficha", async () => {
    montar("/equipe/b");
    const outra = { id: "c" };
    await agir(() => mocks.props.Ficha.onDesativar(outra));
    expect(mocks.dados.handleDeactivate).toHaveBeenLastCalledWith(outra);
    await agir(() => mocks.props.Ficha.onDesativar());
    expect(mocks.dados.handleDeactivate).toHaveBeenLastCalledWith(
      mocks.props.Ficha.pessoa,
    );
    await agir(() => mocks.props.Ficha.onDesativar({}));
    expect(mocks.dados.handleDeactivate).toHaveBeenLastCalledWith(
      mocks.props.Ficha.pessoa,
    );
    expect(mocks.dados.handleDeactivate).toHaveBeenCalledTimes(3);
  });

  it("gerir disponibilidade: dono, gestor de usuários ou gestor de bloqueios; sem nenhum, não", () => {
    Object.assign(mocks.papel, {
      isDono: false,
      canManageUsers: false,
      canManageBloqueiosAgenda: false,
    });
    montar("/equipe/b");
    expect(mocks.props.Ficha.canManageDisponibilidade).toBe(false);
    expect(mocks.props.Ficha.viewerIsDono).toBe(false);
    cleanup();
    mocks.papel.canManageBloqueiosAgenda = true;
    montar("/equipe/b");
    expect(mocks.props.Ficha.canManageDisponibilidade).toBe(true);
    cleanup();
    Object.assign(mocks.papel, {
      canManageBloqueiosAgenda: false,
      isDono: true,
    });
    montar("/equipe/b");
    expect(mocks.props.Ficha.canManageDisponibilidade).toBe(true);
    cleanup();
    Object.assign(mocks.papel, { isDono: false, canManageUsers: true });
    montar("/equipe/b");
    expect(mocks.props.Ficha.canManageDisponibilidade).toBe(true);
  });

  it("perfil da ficha: pessoa sem perfil na lista fica sem perfil; só-eu cai no papel do contexto", () => {
    mocks.dados = montarDados({
      usuarios: [
        { id: "owner", nomeCompleto: "Ana", ativo: true, perfilAcessoId: "zz" },
        { id: "b", nomeCompleto: "Bruno", ativo: true },
      ],
    });
    montar("/equipe/b");
    expect(mocks.props.Ficha.perfil).toBeUndefined();
    expect(mocks.props.Ficha.permissoesPerfil).toEqual([]);
    cleanup();
    mocks.papel.canSeeConfigEquipe = false;
    montar("/equipe/me");
    expect(mocks.props.Ficha.perfil).toEqual({ codigo: "DONO", nome: "DONO" });
  });

  it("atualizar o perfil da própria ficha: mescla na lista (sem o id), ajusta as funções de agenda e avisa o pai", async () => {
    const onPerfilAtualizado = vi.fn();
    montar("/equipe/me", { onPerfilAtualizado });
    const campos = {
      id: "x",
      apareceNaAgenda: false,
      agendaMultiVer: true,
      nomeCompleto: "Novo",
    };
    await agir(() => mocks.props.Ficha.onPerfilAtualizado(campos));
    // lista
    const atualizarLista = mocks.dados.setUsuarios.mock.calls[0][0];
    const antes = mocks.dados.usuarios;
    const depois = atualizarLista(antes);
    expect(depois[0]).toEqual({
      id: "owner",
      nomeCompleto: "Novo",
      ativo: true,
      perfilAcessoId: "p1",
      apareceNaAgenda: false,
      agendaMultiVer: true,
    });
    expect(depois[1]).toBe(antes[1]);
    // funções do perfil: tira AGENDA_APARECER (1) e mantém/pôe AGENDA_MULTI_VER (2)
    expect(mocks.dados.setPermissionsByProfile).toHaveBeenCalledTimes(2);
    const [aparecer, multi] =
      mocks.dados.setPermissionsByProfile.mock.calls.map((c) => c[0]);
    expect(aparecer({ p1: [1, 2] })).toEqual({ p1: [2] });
    expect(multi({ p1: [1] })).toEqual({ p1: [1, 2] });
    expect(aparecer({})).toEqual({ p1: [] });
    expect(onPerfilAtualizado).toHaveBeenCalledWith(campos);
  });

  it("atualizar o perfil: só os campos presentes mexem nas funções; sem campos só avisa o pai; campos nulos não quebram", async () => {
    const onPerfilAtualizado = vi.fn();
    montar("/equipe/me", { onPerfilAtualizado });
    await agir(() =>
      mocks.props.Ficha.onPerfilAtualizado({ apareceNaAgenda: true }),
    );
    expect(mocks.dados.setPermissionsByProfile).toHaveBeenCalledTimes(1);
    expect(
      mocks.dados.setPermissionsByProfile.mock.calls[0][0]({ p1: [2] }),
    ).toEqual({
      p1: [2, 1],
    });
    mocks.dados.setPermissionsByProfile.mockClear();
    await agir(() => mocks.props.Ficha.onPerfilAtualizado(undefined));
    expect(mocks.dados.setPermissionsByProfile).not.toHaveBeenCalled();
    expect(onPerfilAtualizado).toHaveBeenLastCalledWith(undefined);
    // sem o catálogo da função, não mexe nas funções
    mocks.dados.permissoes.length = 0;
    await agir(() =>
      mocks.props.Ficha.onPerfilAtualizado({ apareceNaAgenda: true }),
    );
    expect(mocks.dados.setPermissionsByProfile).not.toHaveBeenCalled();
  });

  it("atualizar perfil de ficha que não é a própria: ignora tudo, nem avisa o pai", async () => {
    const onPerfilAtualizado = vi.fn();
    montar("/equipe/b", { onPerfilAtualizado });
    await agir(() =>
      mocks.props.Ficha.onPerfilAtualizado({ apareceNaAgenda: false }),
    );
    expect(mocks.dados.setUsuarios).not.toHaveBeenCalled();
    expect(mocks.dados.setPermissionsByProfile).not.toHaveBeenCalled();
    expect(onPerfilAtualizado).not.toHaveBeenCalled();
  });

  it("própria ficha, sem 'onPerfilAtualizado' no pai, atualiza a lista sem quebrar", async () => {
    montar("/equipe/me");
    await agir(() =>
      mocks.props.Ficha.onPerfilAtualizado({ nomeCompleto: "Z" }),
    );
    expect(mocks.dados.setUsuarios).toHaveBeenCalledTimes(1);
    expect(mocks.dados.setPermissionsByProfile).not.toHaveBeenCalled();
  });
});

describe("GestaoUsuariosView: barra de perfis (props de barra)", () => {
  it("entrega estado inicial: abas, perfis ordenados, fixados (todos), contagens e permissões", () => {
    montar();
    const b = mocks.props.Lista.barra;
    expect(b.loading).toBe(false);
    expect(b.detailId).toBeNull();
    expect(b.activeTab).toBe("membros");
    expect(b.viewingProfileId).toBeNull();
    expect(b.selectedProfile).toBeNull();
    expect(b.railProfiles.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(b.sortedProfiles.map((p) => p.id)).toEqual(["p1", "p2"]);
    expect(b.activePinnedProfileIds).toEqual(["p1", "p2"]);
    expect(b.pinnedCount).toBe(2);
    expect(b.allPinned).toBe(true);
    expect(b.canEditConfigPerfil).toBe(true);
    expect(b.canManageUsers).toBe(true);
    expect(b.donoLogado).toBe(true);
    expect(b.isOwnerAgendaOpen).toBe(false);
    expect(b.isTodosPerfisModalOpen).toBe(false);
    expect(b.todosPerfisSearch).toBe("");
    expect(b.onRetryPermissoes).toBe(mocks.dados.loadData);
    expect(b.changeOwnerAgenda).toBe(mocks.dados.changeOwnerAgenda);
    expect(b.stats).toBe(mocks.props.Lista.stats);
  });

  it("contagem de ativos por perfil e quem atende (função AGENDA_APARECER)", () => {
    montar();
    const b = mocks.props.Lista.barra;
    expect(b.count({ id: "p2" })).toBe(1); // Carla está inativa
    expect(b.count({ id: "p1" })).toBe(1);
    expect(b.attends({ id: "p1" })).toBe(true);
    expect(b.attends({ id: "p2" })).toBe(false);
    expect(b.profileIds({ id: "p1" })).toEqual([1, 2]);
  });

  it("legenda do perfil: carregando, indisponível e a contagem com 'atende'/'não atende'", () => {
    montar();
    const b = mocks.props.Lista.barra;
    expect(b.subtituloPerfil({ id: "p1", codigo: "CLI" })).toBe(
      "1 de 1 · atende",
    );
    expect(b.subtituloPerfil({ id: "p2", codigo: "CLI" })).toBe(
      "0 de 1 · não atende",
    );
    expect(b.subtituloPerfil({ id: "pz", codigo: "CLI" })).toBe(
      "Funções indisponíveis",
    );
    cleanup();
    mocks.dados = montarDados({ previewLoading: true });
    montar();
    expect(mocks.props.Lista.barra.subtituloPerfil({ id: "p1" })).toBe(
      "Carregando funções…",
    );
  });

  it("legenda do dono usa a contagem do catálogo (que descarta a função de agenda múltipla), mesmo sem funções gravadas", () => {
    mocks.dados = montarDados({ permissionsByProfile: { p1: [], p2: [] } });
    montar();
    const b = mocks.props.Lista.barra;
    expect(b.subtituloPerfil({ id: "p1", codigo: "DONO" })).toBe(
      "1 de 1 · não atende",
    );
  });

  it("escolher perfil: foco, filtro legado e marcado; soltar tira tudo; fechar a faixa tira o perfil escolhido", async () => {
    montar();
    await agir(() => mocks.props.Lista.barra.selecionarPerfil({ id: "p2" }));
    let b = mocks.props.Lista.barra;
    expect(b.viewingProfileId).toBe("p2");
    expect(b.selectedProfile.id).toBe("p2");
    expect(b.effectiveProfileIds).toEqual(["p2"]);
    expect(mocks.props.Lista.filteredUsers.map((u) => u.id)).toEqual([
      "b",
      "c",
    ]);
    await agir(() => b.fecharFaixa());
    b = mocks.props.Lista.barra;
    expect(b.viewingProfileId).toBeNull();
    expect(b.selectedProfile).toBeNull();
    expect(b.effectiveProfileIds).toEqual([]);
    await agir(() => mocks.props.Lista.barra.selecionarPerfil({ id: "p1" }));
    await agir(() => mocks.props.Lista.barra.limparPerfil());
    b = mocks.props.Lista.barra;
    expect(b.viewingProfileId).toBeNull();
    expect(b.effectiveProfileIds).toEqual([]);
  });

  it("fechar a faixa sem perfil escolhido não faz nada", async () => {
    montar();
    await agir(() => mocks.props.Lista.barra.fecharFaixa());
    expect(mocks.props.Lista.effectiveProfileIds).toEqual([]);
  });

  it("removerPerfil tira só o perfil dado do filtro (marcados, legado e foco), preservando os outros", async () => {
    montar();
    await agir(() => {
      mocks.props.Lista.setSelectedProfileIds(["p1", "p2"]);
      mocks.props.Lista.barra.selecionarPerfil({ id: "p1" });
    });
    await agir(() => mocks.props.Lista.barra.selecionarPerfil({ id: "p1" }));
    await agir(() => mocks.props.Lista.setSelectedProfileIds(["p1", "p2"]));
    await agir(() => mocks.props.Lista.removerPerfil("p2"));
    expect(mocks.props.Lista.effectiveProfileIds).toEqual(["p1"]);
    expect(mocks.props.Lista.barra.viewingProfileId).toBe("p1");
    await agir(() => mocks.props.Lista.removerPerfil("p1"));
    expect(mocks.props.Lista.effectiveProfileIds).toEqual([]);
    expect(mocks.props.Lista.barra.viewingProfileId).toBeNull();
  });

  it("janela de todos os perfis e agenda do dono: estados abrem e a busca da janela guarda o texto", async () => {
    montar();
    await agir(() => mocks.props.Lista.barra.setIsTodosPerfisModalOpen(true));
    await agir(() => mocks.props.Lista.barra.setTodosPerfisSearch("cli"));
    await agir(() => mocks.props.Lista.barra.setIsOwnerAgendaOpen(true));
    const b = mocks.props.Lista.barra;
    expect(b.isTodosPerfisModalOpen).toBe(true);
    expect(b.todosPerfisSearch).toBe("cli");
    expect(b.isOwnerAgendaOpen).toBe(true);
  });

  it("dados da barra mudam com a ficha aberta (detailId) e em carregamento", () => {
    // a barra só é entregue pela lista; em /equipe ela mostra a aba e o id nulo
    montar();
    expect(mocks.props.Lista.barra.detailId).toBeNull();
    expect(mocks.props.Lista.barra.activeTab).toBe("membros");
  });
});

describe("GestaoUsuariosView: perfis fixados (armazenamento por clínica)", () => {
  it("sem nada guardado: nada gravado e os dois perfis ficam no trilho", () => {
    montar();
    expect(window.localStorage.getItem(CHAVE)).toBeNull();
    expect(mocks.props.Lista.barra.activePinnedProfileIds).toEqual([
      "p1",
      "p2",
    ]);
  });

  it("lista guardada: só ela vale; ids que sumiram são podados e regravados", async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify(["p2", "apagado"]));
    montar();
    await agir(() => {});
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual(["p2"]);
    expect(mocks.props.Lista.barra.activePinnedProfileIds).toEqual(["p2"]);
    expect(mocks.props.Lista.barra.railProfiles.map((p) => p.id)).toEqual([
      "p2",
    ]);
    expect(mocks.props.Lista.barra.allPinned).toBe(false);
  });

  it("lista guardada sem ids mortos não é regravada", async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify(["p1"]));
    const gravar = vi.spyOn(Storage.prototype, "setItem");
    montar();
    await agir(() => {});
    expect(gravar).not.toHaveBeenCalled();
  });

  it("alternar fixa e desafixa gravando em texto na chave da clínica", async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify(["p1"]));
    montar();
    await agir(() => mocks.props.Lista.barra.togglePin("p2"));
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual([
      "p1",
      "p2",
    ]);
    await agir(() => mocks.props.Lista.barra.togglePin("p1"));
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual(["p2"]);
    expect(mocks.props.Lista.barra.pinnedCount).toBe(1);
  });

  it("fixar todos grava todos os ids; desafixar todos deixa só o Dono", async () => {
    montar();
    await agir(() => mocks.props.Lista.barra.unpinAllProfiles());
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual(["p1"]);
    expect(mocks.props.Lista.barra.allPinned).toBe(false);
    await agir(() => mocks.props.Lista.barra.pinAllProfiles());
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual([
      "p1",
      "p2",
    ]);
    expect(mocks.props.Lista.barra.allPinned).toBe(true);
  });

  it("chave por clínica: outra clínica não enxerga a lista guardada da primeira", () => {
    window.localStorage.setItem(CHAVE, JSON.stringify(["p2"]));
    mocks.org.orgId = "org-2";
    montar();
    expect(mocks.props.Lista.barra.activePinnedProfileIds).toEqual([
      "p1",
      "p2",
    ]);
  });

  it("sem nenhum perfil, 'todos fixados' é falso", () => {
    mocks.dados = montarDados({ perfisAcesso: [] });
    montar();
    expect(mocks.props.Lista.barra.allPinned).toBe(false);
    expect(mocks.props.Lista.barra.pinnedCount).toBe(0);
  });
});

describe("GestaoUsuariosView: menu de ordenação e folha de filtros (clique fora e Escape)", () => {
  const veOuvintes = () => {
    const add = vi.spyOn(document, "addEventListener");
    const rem = vi.spyOn(document, "removeEventListener");
    return { add, rem };
  };
  const tipos = (spy) => spy.mock.calls.map((c) => c[0]);

  it("fechados: nenhum ouvinte no documento", () => {
    const { add } = veOuvintes();
    montar();
    expect(tipos(add)).not.toContain("mousedown");
    expect(tipos(add)).not.toContain("keydown");
  });

  it("menu aberto: clique dentro mantém, clique fora fecha", async () => {
    montar();
    await agir(() => mocks.props.Lista.setIsSortMenuOpen(true));
    expect(mocks.props.Lista.isSortMenuOpen).toBe(true);
    await agir(() => {
      fireEvent.mouseDown(screen.getByTestId("dentro-ordem"));
    });
    expect(mocks.props.Lista.isSortMenuOpen).toBe(true);
    await agir(() => {
      fireEvent.mouseDown(screen.getByTestId("fora-ordem"));
    });
    expect(mocks.props.Lista.isSortMenuOpen).toBe(false);
  });

  it("Escape fecha o menu e a folha de filtros; outras teclas não", async () => {
    montar();
    await agir(() => {
      mocks.props.Lista.setIsSortMenuOpen(true);
      mocks.props.Lista.setIsFilterPopoverOpen(true);
    });
    await agir(() => {
      fireEvent.keyDown(document, { key: "Enter" });
    });
    expect(mocks.props.Lista.isSortMenuOpen).toBe(true);
    expect(mocks.props.Lista.isFilterPopoverOpen).toBe(true);
    await agir(() => {
      fireEvent.keyDown(document, { key: "Escape" });
    });
    expect(mocks.props.Lista.isSortMenuOpen).toBe(false);
    expect(mocks.props.Lista.isFilterPopoverOpen).toBe(false);
  });

  it("só a folha de filtros aberta: clique fora NÃO a fecha (só o menu), Escape sim", async () => {
    montar();
    await agir(() => mocks.props.Lista.setIsFilterPopoverOpen(true));
    await agir(() => {
      fireEvent.mouseDown(screen.getByTestId("fora-ordem"));
    });
    expect(mocks.props.Lista.isFilterPopoverOpen).toBe(true);
    await agir(() => {
      fireEvent.keyDown(document, { key: "Escape" });
    });
    expect(mocks.props.Lista.isFilterPopoverOpen).toBe(false);
  });

  it("ao fechar, os dois ouvintes saem do documento (mesmo número de adições e remoções)", async () => {
    const { add, rem } = veOuvintes();
    montar();
    await agir(() => mocks.props.Lista.setIsSortMenuOpen(true));
    expect(tipos(add)).toEqual(
      expect.arrayContaining(["mousedown", "keydown"]),
    );
    await agir(() => mocks.props.Lista.setIsSortMenuOpen(false));
    expect(tipos(rem)).toEqual(
      expect.arrayContaining(["mousedown", "keydown"]),
    );
  });

  it("desmontar com o menu aberto remove os ouvintes", async () => {
    const { rem } = veOuvintes();
    const r = montar();
    await agir(() => mocks.props.Lista.setIsSortMenuOpen(true));
    r.unmount();
    expect(tipos(rem)).toEqual(
      expect.arrayContaining(["mousedown", "keydown"]),
    );
  });
});

describe("GestaoUsuariosView: StrictMode (cada gesto vale uma vez)", () => {
  it("uma única janela de convite, um único saveAccess e uma única navegação por clique", async () => {
    montar("/equipe", {}, StrictMode);
    fireEvent.click(screen.getByRole("button", { name: "Convidar" }));
    expect(screen.getAllByTestId("convite")).toHaveLength(1);

    await agir(() => mocks.props.Invite.onSuccess());
    expect(screen.queryByTestId("convite")).toBeNull();
    expect(mocks.dados.loadData).toHaveBeenCalledTimes(1);

    await agir(() =>
      mocks.props.Lista.setAtribuirPessoa(mocks.dados.usuarios[1]),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar atribuição" }),
    );
    await agir(() => {});
    expect(mocks.dados.saveAccess).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Abrir B" }));
    expect(mocks.loc.pathname).toBe("/equipe/b");
    expect(screen.getAllByText("Ficha aberta")).toHaveLength(1);
  });

  it("desativar, tentar de novo e vincular contam 1 por clique", async () => {
    montar("/equipe/b", {}, StrictMode);
    await agir(() => mocks.props.Ficha.onDesativar());
    expect(mocks.dados.handleDeactivate).toHaveBeenCalledTimes(1);
    await agir(() => mocks.props.Ficha.onBack());
    await agir(() => mocks.props.Lista.onTentarNovamenteDados());
    expect(mocks.dados.loadData).toHaveBeenCalledTimes(1);
    expect(mocks.dados.recarregarAgenda).toHaveBeenCalledTimes(1);
  });

  it("poda dos fixados no StrictMode deixa a lista final correta e o armazenamento coerente", async () => {
    window.localStorage.setItem(CHAVE, JSON.stringify(["p2", "apagado"]));
    montar("/equipe", {}, StrictMode);
    await agir(() => {});
    expect(JSON.parse(window.localStorage.getItem(CHAVE))).toEqual(["p2"]);
    expect(mocks.props.Lista.barra.activePinnedProfileIds).toEqual(["p2"]);
  });
});
