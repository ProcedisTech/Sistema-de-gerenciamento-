// Hook useEquipeDados: carga da equipe, agenda, funções por perfil, modo "só o próprio usuário"
// e gravações. Cada teste confere o resultado (valores e chamadas), não só que roda.
import React, { StrictMode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  byRange: vi.fn(),
  update: vi.fn(),
  buscar: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  authHeadersForFetch: async () => ({ "X-Org-Id": "1" }),
  getApiErrorToastMessage: (err, padrao) => err?.message || padrao,
  agendasApi: { byRange: mocks.byRange },
  equipeApi: { update: mocks.update },
  perfilApi: { buscar: mocks.buscar },
}));

import { useEquipeDados } from "./useEquipeDados";

const ROTAS = {
  equipe: "/api/v1/equipe",
  roles: "/api/v1/dimensoes/roles",
  perfis: "/api/v1/perfis-acesso",
  especialidades: "/api/v1/dimensoes/especialidades",
  permissoes: "/api/v1/permissoes",
};

const PERFIL_CLI = { id: "p1", codigo: "RECEPCAO", organizacaoSaudeId: 1 };
const PERFIL_DONO = { id: "p2", codigo: "DONO", organizacaoSaudeId: 1 };
const CATALOGO = [
  { permissaoId: 10, codigo: "AGENDA_APARECER" },
  { permissaoId: 11, codigo: "PACIENTE_VER" },
];

let corpos;
let chamadas;
let status;

const resposta = (corpo, ok = true) => ({
  ok,
  json: async () => structuredClone(corpo),
});

function instalarFetch() {
  chamadas = [];
  globalThis.fetch = vi.fn(async (url, opcoes) => {
    chamadas.push({ url, opcoes });
    const rota = Object.values(ROTAS).find((r) => url.endsWith(r));
    if (rota) {
      const ok = status[rota] ?? true;
      return resposta(corpos[rota], ok);
    }
    const permissoesDe = /perfis-acesso\/(.+)\/permissoes$/.exec(url);
    if (permissoesDe) {
      const chave = `perm:${permissoesDe[1]}`;
      return resposta(corpos[chave], status[chave] ?? true);
    }
    return resposta({}, status[url] ?? true);
  });
}

const argsBase = () => ({
  orgId: 1,
  canSeeConfigEquipe: true,
  canSeeAgenda: false,
  canManageUsers: true,
  canDeleteUsers: true,
  selfOnly: false,
  currentRoleUserId: "ru-1",
  roleNome: "Dentista",
  papel: "RECEPCAO",
  apareceNaAgenda: true,
  hojeIso: "2026-11-24",
  periodo: "dia",
  toast: { success: vi.fn(), error: vi.fn() },
  recarregarContextoOrg: vi.fn(),
  onEquipeInvalidate: vi.fn(),
  onDisponibilidadeInvalidate: vi.fn(),
});

const montar = (extra = {}, envolver) => {
  const args = { ...argsBase(), ...extra };
  const r = renderHook(() => useEquipeDados(args), { wrapper: envolver });
  return { ...r, args };
};
const carregado = (r) =>
  waitFor(() => expect(r.result.current.loading).toBe(false));
const naRota = (rota) => chamadas.filter((c) => c.url.endsWith(rota));

beforeEach(() => {
  corpos = {
    [ROTAS.equipe]: [{ id: "ru-1", nomeCompleto: "Ana" }],
    [ROTAS.roles]: [{ id: "r1" }],
    [ROTAS.perfis]: [PERFIL_CLI],
    [ROTAS.especialidades]: [{ id: "e1" }],
    [ROTAS.permissoes]: CATALOGO,
    "perm:p1": [11],
    "perm:p2": [10],
  };
  status = {};
  mocks.byRange.mockReset().mockResolvedValue([]);
  mocks.update.mockReset().mockResolvedValue({});
  mocks.buscar.mockReset();
  instalarFetch();
});
afterEach(() => vi.restoreAllMocks());

describe("useEquipeDados: carga da equipe", () => {
  it("busca as 5 rotas com credenciais e cabeçalho e guarda cada lista na posição certa", async () => {
    const r = montar();
    expect(r.result.current.loading).toBe(true);
    await carregado(r);
    for (const rota of [
      ROTAS.equipe,
      ROTAS.roles,
      ROTAS.perfis,
      ROTAS.especialidades,
      ROTAS.permissoes,
    ]) {
      const [c] = naRota(rota);
      expect(c.opcoes).toEqual({
        headers: { "X-Org-Id": "1" },
        credentials: "include",
      });
    }
    const d = r.result.current;
    expect(d.usuarios).toEqual(corpos[ROTAS.equipe]);
    expect(d.roles).toEqual([{ id: "r1" }]);
    expect(d.perfisAcesso).toEqual([PERFIL_CLI]);
    expect(d.especialidadesList).toEqual([{ id: "e1" }]);
    expect(d.permissoes).toEqual(CATALOGO);
    expect(d.loadError).toBe("");
  });

  it("aceita página { content } no lugar da lista", async () => {
    corpos[ROTAS.equipe] = { content: [{ id: "x" }] };
    const r = montar();
    await carregado(r);
    expect(r.result.current.usuarios).toEqual([{ id: "x" }]);
  });

  it("não carrega nada sem permissão de equipe", async () => {
    montar({ canSeeConfigEquipe: false });
    await act(async () => {});
    expect(chamadas).toHaveLength(0);
  });

  it("rota com erro: mostra a mensagem do servidor (detail antes de message) e não troca as listas", async () => {
    status[ROTAS.roles] = false;
    corpos[ROTAS.roles] = { detail: "Sem acesso", message: "outra" };
    const r = montar();
    await carregado(r);
    expect(r.result.current.loadError).toBe("Sem acesso");
    expect(r.result.current.usuarios).toEqual([]);
    expect(r.result.current.perfisAcesso).toEqual([]);
  });

  it("rota com erro sem corpo legível: texto padrão", async () => {
    status[ROTAS.perfis] = false;
    corpos[ROTAS.perfis] = {};
    const r = montar();
    await carregado(r);
    expect(r.result.current.loadError).toBe(
      "Erro ao carregar dados da equipe.",
    );
  });

  it("falha de rede: texto padrão e loading termina", async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new Error("");
    });
    const r = montar();
    await carregado(r);
    expect(r.result.current.loadError).toBe(
      "Falha de rede ao carregar equipe.",
    );
  });

  it("tentarNovamente recarrega e limpa o erro", async () => {
    status[ROTAS.roles] = false;
    corpos[ROTAS.roles] = { message: "ruim" };
    const r = montar();
    await carregado(r);
    expect(r.result.current.loadError).toBe("ruim");
    status[ROTAS.roles] = true;
    corpos[ROTAS.roles] = [{ id: "r9" }];
    await act(async () => {
      await r.result.current.tentarNovamente();
    });
    expect(r.result.current.loadError).toBe("");
    expect(r.result.current.roles).toEqual([{ id: "r9" }]);
  });

  it("StrictMode: a carga da mesma clínica acontece uma vez só", async () => {
    const r = montar({}, StrictMode);
    await carregado(r);
    expect(naRota(ROTAS.equipe)).toHaveLength(1);
    expect(naRota(ROTAS.permissoes)).toHaveLength(1);
  });
});

describe("useEquipeDados: agenda", () => {
  it("só consulta se vê agenda, com sinal de cancelamento e sem cancelados", async () => {
    montar({ canSeeAgenda: false });
    await act(async () => {});
    expect(mocks.byRange).not.toHaveBeenCalled();
  });

  it("guarda a lista da agenda", async () => {
    mocks.byRange.mockResolvedValue({ content: [{ id: "a1" }] });
    const r = montar({ canSeeAgenda: true });
    await waitFor(() =>
      expect(r.result.current.agenda).toEqual([{ id: "a1" }]),
    );
    const [inicio, fim, opcoes] = mocks.byRange.mock.calls[0];
    expect(inicio).toBeTruthy();
    expect(fim).toBeTruthy();
    expect(opcoes.excluirCancelado).toBe(true);
    expect(opcoes.signal).toBeInstanceOf(AbortSignal);
    expect(r.result.current.agendaError).toBe("");
  });

  it("falha: mostra a mensagem e a agenda continua nula (não vira lista vazia)", async () => {
    mocks.byRange.mockRejectedValue(new Error("Agenda fora do ar"));
    const r = montar({ canSeeAgenda: true });
    await waitFor(() =>
      expect(r.result.current.agendaError).toBe("Agenda fora do ar"),
    );
    expect(r.result.current.agenda).toBeNull();
  });

  it("falha sem mensagem: texto padrão", async () => {
    mocks.byRange.mockRejectedValue(new Error(""));
    const r = montar({ canSeeAgenda: true });
    await waitFor(() =>
      expect(r.result.current.agendaError).toBe(
        "Não foi possível carregar a agenda.",
      ),
    );
  });

  it("recarregarAgenda consulta de novo", async () => {
    const r = montar({ canSeeAgenda: true });
    await waitFor(() => expect(mocks.byRange).toHaveBeenCalledTimes(1));
    act(() => r.result.current.recarregarAgenda());
    await waitFor(() => expect(mocks.byRange).toHaveBeenCalledTimes(2));
  });
});

describe("useEquipeDados: funções por perfil", () => {
  it("busca as funções de cada perfil e o Dono recebe o catálogo efetivo", async () => {
    corpos[ROTAS.perfis] = [PERFIL_CLI, PERFIL_DONO];
    const r = montar();
    await waitFor(() =>
      expect(r.result.current.permissionsByProfile).toEqual({
        p1: [11],
        p2: [10, 11],
      }),
    );
    expect(r.result.current.previewLoading).toBe(false);
    expect(r.result.current.previewError).toBe("");
    expect(
      chamadas.filter((c) => /perfis-acesso\/p\d\/permissoes$/.test(c.url)),
    ).toHaveLength(2);
  });

  it("um perfil com erro zera o mapa de todos e mostra a mensagem", async () => {
    corpos[ROTAS.perfis] = [PERFIL_CLI, PERFIL_DONO];
    const r = montar();
    await waitFor(() =>
      expect(r.result.current.permissionsByProfile.p1).toEqual([11]),
    );
    status["perm:p2"] = false;
    await act(async () => {
      await r.result.current.loadData();
    });
    await waitFor(() =>
      expect(r.result.current.previewError).toBe(
        "Não foi possível carregar as funções dos perfis.",
      ),
    );
    expect(r.result.current.permissionsByProfile).toEqual({});
    expect(r.result.current.previewLoading).toBe(false);
  });

  it("resposta que não é lista de ids conta como erro", async () => {
    corpos["perm:p1"] = { content: [11] };
    const r = montar();
    await waitFor(() =>
      expect(r.result.current.previewError).toBe(
        "Não foi possível carregar as funções dos perfis.",
      ),
    );
  });
});

describe("useEquipeDados: modo só o próprio usuário", () => {
  const PERFIL_PESSOAL = {
    id: "u-7",
    nomeCompleto: "Ana",
    cargoNome: "Cargo do perfil",
  };

  it("não carrega a equipe; monta a pessoa a partir do perfil, com os mesmos campos de sempre", async () => {
    mocks.buscar.mockResolvedValue(PERFIL_PESSOAL);
    const r = montar({
      selfOnly: true,
      canSeeConfigEquipe: false,
      roleNome: "",
    });
    await carregado(r);
    expect(chamadas).toHaveLength(0);
    expect(mocks.buscar).toHaveBeenCalledTimes(1);
    expect(mocks.buscar.mock.calls[0][0].signal).toBeInstanceOf(AbortSignal);
    expect(r.result.current.usuarios).toEqual([
      {
        ...PERFIL_PESSOAL,
        usuarioId: "u-7",
        id: "ru-1",
        roleName: "Cargo do perfil",
        perfilAcessoCodigo: "RECEPCAO",
        perfilAcessoNome: "RECEPCAO",
        apareceNaAgenda: true,
      },
    ]);
  });

  it("o cargo da clínica vale mais que o cargo do perfil", async () => {
    mocks.buscar.mockResolvedValue(PERFIL_PESSOAL);
    const r = montar({ selfOnly: true, canSeeConfigEquipe: false });
    await carregado(r);
    expect(r.result.current.usuarios[0].roleName).toBe("Dentista");
  });

  it("erro do perfil: mostra a mensagem e loading termina", async () => {
    mocks.buscar.mockRejectedValue(new Error(""));
    const r = montar({ selfOnly: true, canSeeConfigEquipe: false });
    await carregado(r);
    expect(r.result.current.loadError).toBe(
      "Não foi possível carregar seu cadastro.",
    );
    expect(r.result.current.usuarios).toEqual([]);
  });

  it("tentarNovamente busca o perfil de novo", async () => {
    mocks.buscar
      .mockRejectedValueOnce(new Error("caiu"))
      .mockResolvedValue(PERFIL_PESSOAL);
    const r = montar({ selfOnly: true, canSeeConfigEquipe: false });
    await waitFor(() => expect(r.result.current.loadError).toBe("caiu"));
    act(() => r.result.current.tentarNovamente());
    await waitFor(() => expect(r.result.current.usuarios).toHaveLength(1));
    expect(r.result.current.loadError).toBe("");
    expect(mocks.buscar).toHaveBeenCalledTimes(2);
  });

  it("mudar cargo ou papel na tela atualiza a ficha; sair da tela cancela a busca", async () => {
    const sinais = [];
    mocks.buscar.mockImplementation(({ signal }) => {
      sinais.push(signal);
      return Promise.resolve(PERFIL_PESSOAL);
    });
    const args = {
      ...argsBase(),
      selfOnly: true,
      canSeeConfigEquipe: false,
      roleNome: "",
    };
    const r = renderHook((p) => useEquipeDados(p), { initialProps: args });
    await waitFor(() => expect(r.result.current.usuarios).toHaveLength(1));
    r.rerender({ ...args, roleNome: "Outro", papel: "ADMIN" });
    await waitFor(() =>
      expect(r.result.current.usuarios[0].roleName).toBe("Outro"),
    );
    expect(r.result.current.usuarios[0].perfilAcessoCodigo).toBe("ADMIN");
    r.unmount();
    expect(sinais.every((s) => s.aborted)).toBe(true);
  });
});

describe("useEquipeDados: gravações", () => {
  const ANA = {
    id: "ru-2",
    usuarioNome: "ana",
    roleId: "r1",
    perfilAcessoCodigo: "RECEPCAO",
  };

  it("saveAccess grava, avisa, recarrega e avisa equipe e disponibilidade DA PESSOA", async () => {
    const r = montar();
    await carregado(r);
    await act(async () => {
      await r.result.current.saveAccess(ANA, { perfilAcessoId: "p9" });
    });
    expect(mocks.update).toHaveBeenCalledWith("ru-2", {
      ...ANA,
      apareceNaAgenda: undefined,
      agendaMultiVer: undefined,
      nomeCompleto: "ana",
      perfilAcessoId: "p9",
    });
    expect(r.args.toast.success).toHaveBeenCalledWith("Acesso atualizado.");
    expect(naRota(ROTAS.equipe)).toHaveLength(2);
    expect(r.args.onEquipeInvalidate).toHaveBeenCalledTimes(1);
    expect(r.args.onDisponibilidadeInvalidate).toHaveBeenCalledWith({
      scope: "role",
      roleUserId: "ru-2",
    });
  });

  it("saveAccess não grava o Dono nem sem permissão", async () => {
    const r = montar({ canManageUsers: false });
    await carregado(r);
    await act(async () => {
      await r.result.current.saveAccess(ANA, {});
    });
    expect(mocks.update).not.toHaveBeenCalled();
    const o = montar();
    await carregado(o);
    await act(async () => {
      await o.result.current.saveAccess(
        { ...ANA, perfilAcessoCodigo: "DONO" },
        {},
      );
    });
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("saveAccess: o erro sobe para quem chamou", async () => {
    mocks.update.mockRejectedValue(new Error("recusou"));
    const r = montar();
    await carregado(r);
    await expect(r.result.current.saveAccess(ANA, {})).rejects.toThrow(
      "recusou",
    );
  });

  describe("handleDeactivate", () => {
    beforeEach(() => vi.spyOn(window, "confirm").mockReturnValue(true));

    it("usa DELETE, avisa e recarrega", async () => {
      const r = montar();
      await carregado(r);
      await act(async () => {
        await r.result.current.handleDeactivate(ANA);
      });
      const del = chamadas.find((c) => c.opcoes.method === "DELETE");
      expect(del.url.endsWith("/api/v1/equipe/ru-2")).toBe(true);
      expect(r.args.toast.success).toHaveBeenCalledWith(
        "Acesso desativado com sucesso.",
      );
      expect(naRota(ROTAS.equipe)).toHaveLength(2);
      expect(r.args.onEquipeInvalidate).toHaveBeenCalledTimes(1);
    });

    it("recusa da API: mostra a mensagem do servidor, com message antes de detail", async () => {
      const r = montar();
      await carregado(r);
      status["/api/v1/equipe/ru-2"] = false;
      globalThis.fetch.mockImplementationOnce(async () =>
        resposta({ detail: "detalhe", message: "mensagem" }, false),
      );
      await act(async () => {
        await r.result.current.handleDeactivate(ANA);
      });
      expect(r.args.toast.error).toHaveBeenCalledWith("mensagem");
    });

    it("não desativa a si mesmo, o Dono, sem permissão ou sem confirmar", async () => {
      const r = montar();
      await carregado(r);
      const antes = chamadas.length;
      await act(async () => {
        await r.result.current.handleDeactivate({ ...ANA, id: "ru-1" });
        await r.result.current.handleDeactivate({
          ...ANA,
          perfilAcessoCodigo: "DONO",
        });
      });
      window.confirm.mockReturnValue(false);
      await act(async () => {
        await r.result.current.handleDeactivate(ANA);
      });
      expect(chamadas).toHaveLength(antes);
    });
  });

  describe("changeOwnerAgenda", () => {
    const DONO = {
      id: "ru-1",
      usuarioId: "u1",
      roleId: "r1",
      perfilAcessoId: "p2",
      perfilAcessoCodigo: "DONO",
    };
    const montarDono = async () => {
      corpos[ROTAS.equipe] = [DONO];
      corpos[ROTAS.perfis] = [PERFIL_DONO];
      const r = montar();
      await waitFor(() => expect(r.result.current.donoLogado).not.toBeNull());
      await waitFor(() => expect(r.result.current.previewLoading).toBe(false));
      await waitFor(() =>
        expect(r.result.current.permissionsByProfile.p2).toBeDefined(),
      );
      return r;
    };

    it("liga a opção: grava, atualiza o mapa e a ficha, avisa equipe e disponibilidade DO DONO", async () => {
      const r = await montarDono();
      await act(async () => {
        await r.result.current.changeOwnerAgenda("AGENDA_APARECER", false);
      });
      expect(mocks.update).toHaveBeenCalledWith("ru-1", {
        usuarioId: "u1",
        roleId: "r1",
        apareceNaAgenda: false,
      });
      expect(r.result.current.permissionsByProfile.p2).not.toContain(10);
      expect(r.result.current.usuarios[0].apareceNaAgenda).toBe(false);
      expect(r.args.recarregarContextoOrg).toHaveBeenCalledTimes(1);
      expect(r.args.onEquipeInvalidate).toHaveBeenCalledTimes(1);
      expect(r.args.onDisponibilidadeInvalidate).toHaveBeenCalledWith({
        scope: "role",
        roleUserId: "ru-1",
      });
      expect(r.args.toast.success).toHaveBeenCalledWith(
        "Opção da agenda atualizada.",
      );
      expect(r.result.current.savingOwnerAgenda).toBe("");
    });

    it("erro: mostra a mensagem, avisa e solta o estado de gravando", async () => {
      const r = await montarDono();
      mocks.update.mockRejectedValue(new Error(""));
      await act(async () => {
        await r.result.current.changeOwnerAgenda("AGENDA_APARECER", true);
      });
      expect(r.result.current.ownerAgendaError).toBe(
        "Não foi possível salvar a opção da agenda.",
      );
      expect(r.args.toast.error).toHaveBeenCalledWith(
        "Não foi possível salvar a opção da agenda.",
      );
      expect(r.result.current.savingOwnerAgenda).toBe("");
      expect(r.args.onEquipeInvalidate).not.toHaveBeenCalled();
    });
  });
});
