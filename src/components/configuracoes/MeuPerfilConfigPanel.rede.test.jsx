// Rede (caixa-preta) do MeuPerfilConfigPanel: o filho EquipePessoaView e trocado por um espiao de props.
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

const m = vi.hoisted(() => ({
  org: null,
  acc: null,
  hoje: "2026-10-08",
  views: [],
  perfil: vi.fn(),
  cat: vi.fn(),
  rng: vi.fn(),
}));
vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => m.org }));
vi.mock("../../hooks/usePapel", async (importOriginal) => ({
  ...(await importOriginal()),
  usePapel: () => m.acc,
}));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({
    pronto: true,
    fuso: "America/Sao_Paulo",
    hojeIso: m.hoje,
  }),
}));
vi.mock("./EquipePessoaView", () => {
  const Espiao = (p) => {
    m.views.push(p);
    return <div data-testid="view" />;
  };
  return { default: Espiao, EquipePessoaView: Espiao };
});
vi.mock("../../services/api", () => ({
  perfilApi: { buscar: (...a) => m.perfil(...a) },
  permissoesApi: { list: (...a) => m.cat(...a) },
  agendasApi: { byRange: (...a) => m.rng(...a) },
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
}));
import { MeuPerfilConfigPanel } from "./MeuPerfilConfigPanel";

const CADASTRO = {
  id: "u",
  nomeCompleto: "Ana Souza",
  cargoNome: "DENTISTA",
  perfilAcessoNome: "Dentista",
};
const FUNCAO = {
  permissaoId: "pv",
  codigo: "PACIENTE_VER",
  modulo: "Pacientes",
};
const FUNCAO_OUTRA = {
  permissaoId: "ag",
  codigo: "AGENDA_VER",
  modulo: "Agenda",
};
const ultima = () => m.views.at(-1);
const montar = (props = {}, strict = false) => {
  const el = <MeuPerfilConfigPanel {...props} />;
  return render(strict ? <React.StrictMode>{el}</React.StrictMode> : el);
};
const pronta = async () => {
  await screen.findByTestId("view");
  await waitFor(() => expect(ultima().loadingAgenda).toBe(false));
};
const carga = () =>
  screen.queryByRole("status", { name: "Carregando meu perfil" });
const pendente = () => new Promise(() => {});

beforeEach(() => {
  m.hoje = "2026-10-08";
  m.views.length = 0;
  m.org = {
    recarregarContextoOrg: vi.fn(),
    orgId: "org-a",
    roleUserId: "self-role",
    roleNome: "DENTISTA",
    perfilNome: "Dentista",
    papel: "PROFISSIONAL_CLINICO",
    apareceNaAgenda: true,
    permissoes: ["PACIENTE_VER"],
  };
  m.acc = {
    canSeeAgenda: true,
    canManageUsers: false,
    canManageBloqueiosAgenda: false,
    isDono: false,
    canSeeConfigAuditoria: true,
  };
  m.perfil.mockReset().mockResolvedValue(CADASTRO);
  m.cat.mockReset().mockResolvedValue([FUNCAO, FUNCAO_OUTRA]);
  m.rng.mockReset().mockResolvedValue([{ id: "ag-1" }]);
});

describe("MeuPerfilConfigPanel rede: carga e pedidos", () => {
  it("sem vinculo: esqueleto acessivel e nenhuma busca", () => {
    m.org.roleUserId = "";
    montar();
    const s = carga();
    expect(s).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByTestId("view")).toBeNull();
    for (const b of [m.perfil, m.cat, m.rng]) expect(b).not.toHaveBeenCalled();
  });

  it("enquanto o cadastro nao chega: esqueleto; chegando, so a ficha", async () => {
    let liberar;
    m.perfil.mockReturnValue(new Promise((ok) => (liberar = ok)));
    montar();
    expect(carga()).toBeInTheDocument();
    expect(screen.queryByTestId("view")).toBeNull();
    liberar(CADASTRO);
    await screen.findByTestId("view");
    expect(carga()).toBeNull();
  });

  it("pedidos saem com sinal; a agenda vai do mes do dia ate o fim do mes, so do proprio vinculo e sem cancelados", async () => {
    montar();
    await pronta();
    expect(m.perfil).toHaveBeenCalledTimes(1);
    expect(m.perfil.mock.calls[0]).toHaveLength(1);
    expect(m.perfil.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);
    expect(m.cat).toHaveBeenCalledTimes(1);
    expect(m.cat.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);
    expect(m.rng).toHaveBeenCalledTimes(1);
    const [de, ate, opts] = m.rng.mock.calls[0];
    expect([de, ate]).toEqual(["2026-10-01", "2026-10-31"]);
    expect(opts.signal).toBeInstanceOf(AbortSignal);
    expect(opts.profissionalRoleUserId).toBe("self-role");
    expect(opts.excluirCancelado).toBe(true);
  });

  it("periodo 3m e ano mudam so o inicio; virada de ano e bissexto", async () => {
    m.hoje = "2028-02-10";
    montar();
    await pronta();
    expect(m.rng.mock.calls[0].slice(0, 2)).toEqual([
      "2028-02-01",
      "2028-02-29",
    ]);
    act(() => ultima().onPeriodoChange("3m"));
    await waitFor(() => expect(m.rng).toHaveBeenCalledTimes(2));
    expect(m.rng.mock.calls[1].slice(0, 2)).toEqual([
      "2027-12-01",
      "2028-02-29",
    ]);
    act(() => ultima().onPeriodoChange("ano"));
    await waitFor(() => expect(m.rng).toHaveBeenCalledTimes(3));
    expect(m.rng.mock.calls[2].slice(0, 2)).toEqual([
      "2028-01-01",
      "2028-02-29",
    ]);
    expect(m.perfil).toHaveBeenCalledTimes(1);
  });

  it("sem canSeeAgenda a agenda nao e buscada e a tela nao fica carregando agenda", async () => {
    m.acc.canSeeAgenda = false;
    montar();
    await screen.findByTestId("view");
    await waitFor(() => expect(ultima().loadingPermissoes).toBe(false));
    expect(m.rng).not.toHaveBeenCalled();
    expect(ultima().loadingAgenda).toBe(false);
    expect(ultima().agenda).toEqual([]);
    expect(ultima().canSeeAgenda).toBe(false);
  });

  it("agenda lenta: loadingAgenda true e lista vazia ate chegar", async () => {
    m.rng.mockReturnValue(pendente());
    montar();
    await screen.findByTestId("view");
    expect(ultima().loadingAgenda).toBe(true);
    expect(ultima().agenda).toEqual([]);
    expect(ultima().agendaError).toBeUndefined();
  });

  it("resposta paginada ({content}) vira lista", async () => {
    m.rng.mockResolvedValue({ content: [{ id: "a" }, { id: "b" }] });
    m.cat.mockResolvedValue({ content: [FUNCAO] });
    montar();
    await waitFor(() => expect(ultima()?.agenda).toHaveLength(2));
    expect(ultima().permissoes).toEqual([FUNCAO]);
  });
});

describe("MeuPerfilConfigPanel rede: erros", () => {
  it("erro no cadastro: so o alerta e 'Tentar novamente', que refaz as tres leituras", async () => {
    m.perfil.mockRejectedValueOnce(new Error(""));
    montar();
    const alerta = await screen.findByRole("alert");
    expect(alerta).toHaveTextContent("Não foi possível carregar seu cadastro.");
    expect(screen.queryByTestId("view")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await screen.findByTestId("view");
    expect(m.perfil).toHaveBeenCalledTimes(2);
    expect(m.cat).toHaveBeenCalledTimes(2);
  });

  it("erro no cadastro usa a mensagem do servidor quando existe", async () => {
    m.perfil.mockRejectedValueOnce(new Error("Cadastro fora do ar"));
    montar();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cadastro fora do ar",
    );
  });

  it("erro nas funcoes: ficha segue, permissoesError chega e loadingPermissoes cai", async () => {
    m.cat.mockRejectedValue(new Error(""));
    montar();
    await waitFor(() =>
      expect(ultima()?.permissoesError).toBe(
        "Não foi possível carregar as funções.",
      ),
    );
    expect(ultima().loadingPermissoes).toBe(false);
    expect(ultima().permissoes).toEqual([]);
    expect(ultima().permissoesPerfil).toEqual([]);
    ultima().onRetryPermissoes();
    await waitFor(() => expect(m.cat).toHaveBeenCalledTimes(2));
  });

  it("erro na agenda: agendaError com texto padrao ou do servidor, agenda vazia", async () => {
    m.rng.mockRejectedValue(new Error(""));
    montar();
    await waitFor(() =>
      expect(ultima()?.agendaError).toBe("Não foi possível carregar a agenda."),
    );
    expect(ultima().loadingAgenda).toBe(false);
    expect(ultima().agenda).toEqual([]);
  });

  it("enquanto as funcoes carregam, loadingPermissoes e true", async () => {
    m.cat.mockReturnValue(pendente());
    montar();
    await screen.findByTestId("view");
    expect(ultima().loadingPermissoes).toBe(true);
  });
});

describe("MeuPerfilConfigPanel rede: props do filho", () => {
  it("conjunto completo no caminho de sucesso", async () => {
    montar({ onBackToHub: vi.fn() });
    await pronta();
    const p = ultima();
    expect(Object.keys(p).sort()).toEqual(
      [
        "isSelf",
        "pessoa",
        "perfil",
        "orgId",
        "fuso",
        "hojeIso",
        "permissoes",
        "permissoesPerfil",
        "loadingPermissoes",
        "permissoesError",
        "onRetryPermissoes",
        "agenda",
        "loadingAgenda",
        "agendaError",
        "onPeriodoChange",
        "canManageUsers",
        "canDeleteUsers",
        "canSeeAgenda",
        "canSeeConfigAuditoria",
        "canManageDisponibilidade",
        "onBack",
        "backLabel",
        "hideBreadcrumb",
        "onNavigateAgenda",
        "onSelectPatient",
        "onDisponibilidadeInvalidate",
        "onEquipeInvalidate",
        "onPerfilAtualizado",
      ].sort(),
    );
    expect(p).toMatchObject({
      isSelf: true,
      orgId: "org-a",
      fuso: "America/Sao_Paulo",
      hojeIso: "2026-10-08",
      perfil: { codigo: "PROFISSIONAL_CLINICO", nome: "Dentista" },
      loadingPermissoes: false,
      loadingAgenda: false,
      canManageUsers: false,
      canDeleteUsers: false,
      canSeeAgenda: true,
      canSeeConfigAuditoria: true,
      canManageDisponibilidade: false,
      backLabel: "Configurações",
      hideBreadcrumb: false,
      agenda: [{ id: "ag-1" }],
      permissoes: [FUNCAO, FUNCAO_OUTRA],
    });
    expect(p.permissoesError).toBeUndefined();
    expect(p.agendaError).toBeUndefined();
  });

  it("permissoesPerfil: so as funcoes do catalogo que o contexto tem", async () => {
    montar();
    await pronta();
    expect(ultima().permissoesPerfil).toEqual(["pv"]);
  });

  it("pessoa: id do vinculo, usuarioId do cadastro, perfil e cargo do cadastro", async () => {
    m.perfil.mockResolvedValue({
      ...CADASTRO,
      cargoNome: "ENDODONTISTA",
      perfilAcessoNome: "Perfil X",
      apareceNaAgenda: false,
      agendaMultiVer: true,
    });
    montar();
    await pronta();
    expect(ultima().pessoa).toMatchObject({
      id: "self-role",
      usuarioId: "u",
      nomeCompleto: "Ana Souza",
      roleName: "ENDODONTISTA",
      perfilAcessoCodigo: "PROFISSIONAL_CLINICO",
      perfilAcessoNome: "Perfil X",
      apareceNaAgenda: false,
      agendaMultiVer: true,
    });
    expect(ultima().perfil).toEqual({
      codigo: "PROFISSIONAL_CLINICO",
      nome: "Perfil X",
    });
  });

  it("pessoa: sem cargo/perfil/aparece/multiver no cadastro, vale o contexto", async () => {
    m.perfil.mockResolvedValue({ id: "u", nomeCompleto: "Ana" });
    m.org.permissoes = ["AGENDA_MULTI_VER"];
    m.org.apareceNaAgenda = false;
    montar();
    await pronta();
    expect(ultima().pessoa).toMatchObject({
      roleName: "DENTISTA",
      perfilAcessoNome: "Dentista",
      apareceNaAgenda: false,
      agendaMultiVer: true,
    });
  });

  it("nome tecnico CST_ nunca vai para a tela: cargo vira vazio e perfil vira 'Perfil Personalizado'", async () => {
    m.perfil.mockResolvedValue({
      id: "u",
      nomeCompleto: "Ana",
      cargoNome: "CST_cargo",
      perfilAcessoNome: "cst_perfil",
    });
    m.org.papel = "CST_123";
    montar();
    await pronta();
    expect(ultima().pessoa.roleName).toBe("");
    expect(ultima().pessoa.perfilAcessoNome).toBe("Perfil Personalizado");
    expect(ultima().perfil.nome).toBe("Perfil Personalizado");
    expect(ultima().pessoa.perfilAcessoCodigo).toBe("CST_123");
  });

  it("nome tecnico CST_ com papel normal mostra o papel como nome do perfil", async () => {
    m.perfil.mockResolvedValue({
      id: "u",
      nomeCompleto: "Ana",
      perfilAcessoNome: "CST_9",
    });
    montar();
    await pronta();
    expect(ultima().pessoa.perfilAcessoNome).toBe("PROFISSIONAL_CLINICO");
  });

  it.each([
    ["isDono", { isDono: true }],
    ["canManageUsers", { canManageUsers: true }],
    ["canManageBloqueiosAgenda", { canManageBloqueiosAgenda: true }],
  ])("canManageDisponibilidade liga com %s", async (_n, extra) => {
    Object.assign(m.acc, extra);
    montar();
    await pronta();
    expect(ultima().canManageDisponibilidade).toBe(true);
    expect(ultima().canDeleteUsers).toBe(false);
  });

  it("sem onBackToHub: sem onBack e migalha escondida; sem callbacks opcionais nada quebra", async () => {
    montar();
    await pronta();
    const p = ultima();
    expect(p.onBack).toBeUndefined();
    expect(p.hideBreadcrumb).toBe(true);
    expect(p.backLabel).toBe("Configurações");
    expect(p.onDisponibilidadeInvalidate).toBeUndefined();
    expect(() => {
      p.onNavigateAgenda({ x: 1 });
      p.onEquipeInvalidate("a");
      p.onPerfilAtualizado({ nomeCompleto: "Z" });
    }).not.toThrow();
  });
});

describe("MeuPerfilConfigPanel rede: callbacks", () => {
  it("onBack chama onBackToHub uma vez (StrictMode)", async () => {
    const onBackToHub = vi.fn();
    montar({ onBackToHub }, true);
    await pronta();
    ultima().onBack();
    expect(onBackToHub).toHaveBeenCalledTimes(1);
  });

  it("onSelectPatient e onDisponibilidadeInvalidate sao repassados como vieram", async () => {
    const props = {
      onSelectPatient: vi.fn(),
      onDisponibilidadeInvalidate: vi.fn(),
    };
    montar(props);
    await pronta();
    expect(ultima().onSelectPatient).toBe(props.onSelectPatient);
    expect(ultima().onDisponibilidadeInvalidate).toBe(
      props.onDisponibilidadeInvalidate,
    );
  });

  it("onNavigateAgenda repassa o alvo e injeta onAgendaSaved, que recarrega cadastro, funcoes e agenda", async () => {
    const onNavigateAgenda = vi.fn();
    montar({ onNavigateAgenda });
    await pronta();
    ultima().onNavigateAgenda({ dia: "x" });
    expect(onNavigateAgenda).toHaveBeenCalledTimes(1);
    const [alvo, extra] = onNavigateAgenda.mock.calls[0];
    expect(alvo).toEqual({ dia: "x" });
    expect(Object.keys(extra)).toEqual(["onAgendaSaved"]);
    act(() => extra.onAgendaSaved());
    await waitFor(() => expect(m.rng).toHaveBeenCalledTimes(2));
    expect(m.perfil).toHaveBeenCalledTimes(2);
    expect(m.cat).toHaveBeenCalledTimes(2);
  });

  it("onEquipeInvalidate recarrega o contexto e avisa o pai sem argumentos, uma vez", async () => {
    const onEquipeInvalidate = vi.fn();
    montar({ onEquipeInvalidate }, true);
    await pronta();
    ultima().onEquipeInvalidate("a", "b");
    expect(m.org.recarregarContextoOrg).toHaveBeenCalledTimes(1);
    expect(onEquipeInvalidate).toHaveBeenCalledTimes(1);
    expect(onEquipeInvalidate).toHaveBeenCalledWith();
  });

  it("onPerfilAtualizado mescla na ficha, remove o id e avisa o pai uma vez", async () => {
    const onPerfilAtualizado = vi.fn();
    montar({ onPerfilAtualizado }, true);
    await pronta();
    act(() =>
      ultima().onPerfilAtualizado({
        id: "outro",
        nomeCompleto: "Ana Nova",
        fotoUrl: "f.webp",
      }),
    );
    expect(ultima().pessoa).toMatchObject({
      id: "self-role",
      usuarioId: "u",
      nomeCompleto: "Ana Nova",
      fotoUrl: "f.webp",
    });
    expect(onPerfilAtualizado).toHaveBeenCalledTimes(1);
    expect(onPerfilAtualizado).toHaveBeenCalledWith({
      nomeCompleto: "Ana Nova",
      fotoUrl: "f.webp",
    });
  });
});

describe("MeuPerfilConfigPanel rede: troca de escopo", () => {
  it("trocar a clinica aborta a leitura antiga, busca de novo e ignora a resposta atrasada", async () => {
    let antigo;
    m.perfil.mockReturnValueOnce(new Promise((ok) => (antigo = ok)));
    const v = montar();
    const sinal = m.perfil.mock.calls[0][0].signal;
    m.org = { ...m.org, orgId: "org-b" };
    m.perfil.mockResolvedValue({ ...CADASTRO, nomeCompleto: "Na clinica B" });
    v.rerender(<MeuPerfilConfigPanel />);
    await waitFor(() =>
      expect(ultima()?.pessoa?.nomeCompleto).toBe("Na clinica B"),
    );
    expect(sinal.aborted).toBe(true);
    expect(ultima().orgId).toBe("org-b");
    antigo(CADASTRO);
    await Promise.resolve();
    expect(ultima().pessoa.nomeCompleto).toBe("Na clinica B");
  });

  it("vinculo que aparece depois dispara as buscas", async () => {
    m.org.roleUserId = "";
    const v = montar();
    expect(carga()).toBeInTheDocument();
    m.org = { ...m.org, roleUserId: "self-role" };
    v.rerender(<MeuPerfilConfigPanel />);
    await screen.findByTestId("view");
    expect(m.perfil).toHaveBeenCalledTimes(1);
  });
});
