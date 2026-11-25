// Meu Perfil: o objeto `pessoa` e as props que a ficha recebe, iguais ao último commit (conferido rodando o commit).
import React from "react";
import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MeuPerfilConfigPanel } from "./MeuPerfilConfigPanel";

const mocks = vi.hoisted(() => ({
  org: {},
  access: {},
  perfilBuscar: vi.fn(),
  props: null,
  agoraArgs: [],
}));

vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => mocks.org }));
vi.mock("../../hooks/usePapel", async (importOriginal) => ({
  ...(await importOriginal()),
  usePapel: () => mocks.access,
}));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: (...args) => {
    mocks.agoraArgs.push(args);
    return { pronto: true, hojeIso: "2026-10-08", fuso: "America/Sao_Paulo" };
  },
}));
vi.mock("./EquipePessoaView", () => ({
  default: (props) => {
    mocks.props = props;
    return <div data-testid="ficha" />;
  },
}));
vi.mock("../../services/api", () => ({
  perfilApi: { buscar: (...a) => mocks.perfilBuscar(...a) },
  permissoesApi: { list: vi.fn().mockResolvedValue([]) },
  agendasApi: { byRange: vi.fn().mockResolvedValue([]) },
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
}));

const orgBase = {
  orgId: "org-a",
  roleUserId: "self-role",
  roleNome: "DENTISTA",
  perfilNome: "Dentista",
  papel: "PROFISSIONAL_CLINICO",
  apareceNaAgenda: true,
  permissoes: [],
};
const accessBase = {
  isDono: false,
  canManageUsers: false,
  canSeeAgenda: true,
  canSeeConfigAuditoria: true,
  canManageBloqueiosAgenda: false,
};

async function montar(cadastro, org = {}, onBackToHub) {
  mocks.props = null;
  mocks.org = { ...orgBase, ...org, recarregarContextoOrg: vi.fn() };
  mocks.perfilBuscar.mockResolvedValue(cadastro);
  render(
    <React.StrictMode>
      <MeuPerfilConfigPanel onBackToHub={onBackToHub} />
    </React.StrictMode>,
  );
  await waitFor(() => expect(mocks.props).not.toBeNull());
  return mocks.props;
}

beforeEach(() => {
  mocks.props = null;
  mocks.agoraArgs = [];
  mocks.access = { ...accessBase };
  mocks.perfilBuscar.mockReset();
});

describe("Meu Perfil: pessoa montada para a ficha", () => {
  it("cadastro do servidor manda no cargo, no perfil, na agenda e traz usuarioId", async () => {
    const p = await montar({
      id: "u-9",
      nomeCompleto: "Ana Souza",
      cargoNome: "ORTODONTISTA",
      perfilAcessoNome: "Clínico sênior",
      apareceNaAgenda: false,
      agendaMultiVer: true,
    });
    expect(p.pessoa).toEqual({
      id: "self-role",
      usuarioId: "u-9",
      nomeCompleto: "Ana Souza",
      cargoNome: "ORTODONTISTA",
      roleName: "ORTODONTISTA",
      perfilAcessoCodigo: "PROFISSIONAL_CLINICO",
      perfilAcessoNome: "Clínico sênior",
      apareceNaAgenda: false,
      agendaMultiVer: true,
    });
    expect(p.perfil).toEqual({
      codigo: "PROFISSIONAL_CLINICO",
      nome: "Clínico sênior",
    });
  });

  it("sem cargo/perfil/agenda no cadastro, cai no contexto da organização", async () => {
    const p = await montar({ id: "u-9", nomeCompleto: "Ana Souza" });
    expect(p.pessoa).toMatchObject({
      usuarioId: "u-9",
      roleName: "DENTISTA",
      perfilAcessoNome: "Dentista",
      apareceNaAgenda: true,
      agendaMultiVer: false,
    });
  });

  it("agendaMultiVer sem o cadastro vem da permissão AGENDA_MULTI_VER do contexto", async () => {
    const p = await montar(
      { id: "u-9", nomeCompleto: "Ana" },
      { permissoes: ["AGENDA_MULTI_VER"] },
    );
    expect(p.pessoa.agendaMultiVer).toBe(true);
  });

  it("nomes técnicos CST_ não vão para a tela (cargo vazio; perfil vira o código ou Perfil Personalizado)", async () => {
    const a = await montar(
      {
        id: "u-9",
        nomeCompleto: "Ana",
        cargoNome: "CST_123",
        perfilAcessoNome: "CST_9",
      },
      { papel: "PROFISSIONAL_CLINICO" },
    );
    expect(a.pessoa.roleName).toBe("");
    expect(a.pessoa.perfilAcessoNome).toBe("PROFISSIONAL_CLINICO");

    const b = await montar(
      { id: "u-9", nomeCompleto: "Ana", perfilAcessoNome: "CST_9" },
      { papel: "CST_77" },
    );
    expect(b.pessoa.perfilAcessoNome).toBe("Perfil Personalizado");
  });

  it("não traz perfilAcessoId (o perfil próprio nunca teve) e id é o do vínculo", async () => {
    const p = await montar({ id: "u-9", nomeCompleto: "Ana" });
    expect(p.pessoa).not.toHaveProperty("perfilAcessoId");
    expect(p.pessoa.id).toBe("self-role");
  });
});

describe("Meu Perfil: props repassadas à ficha", () => {
  it("fuso, hoje, org, permissões e rótulos", async () => {
    const p = await montar({ id: "u-9", nomeCompleto: "Ana" });
    expect(p).toMatchObject({
      isSelf: true,
      orgId: "org-a",
      fuso: "America/Sao_Paulo",
      hojeIso: "2026-10-08",
      canManageUsers: false,
      canDeleteUsers: false,
      canSeeAgenda: true,
      canSeeConfigAuditoria: true,
      canManageDisponibilidade: false,
      backLabel: "Configurações",
    });
  });

  it("canSeeConfigAuditoria acompanha o papel (falso também)", async () => {
    mocks.access = { ...accessBase, canSeeConfigAuditoria: false };
    const p = await montar({ id: "u-9", nomeCompleto: "Ana" });
    expect(p.canSeeConfigAuditoria).toBe(false);
  });

  it("canManageDisponibilidade liga com dono, gerir usuários ou bloqueios", async () => {
    for (const campo of [
      "isDono",
      "canManageUsers",
      "canManageBloqueiosAgenda",
    ]) {
      mocks.access = { ...accessBase, [campo]: true };
      const p = await montar({ id: "u-9", nomeCompleto: "Ana" });
      expect(p.canManageDisponibilidade).toBe(true);
    }
  });

  it("hideBreadcrumb só some a migalha quando há botão de voltar ao hub", async () => {
    const sem = await montar({ id: "u-9", nomeCompleto: "Ana" });
    expect(sem.hideBreadcrumb).toBe(true);
    expect(sem.onBack).toBeUndefined();

    const voltar = vi.fn();
    const com = await montar({ id: "u-9", nomeCompleto: "Ana" }, {}, voltar);
    expect(com.hideBreadcrumb).toBe(false);
    expect(com.onBack).toBe(voltar);
  });

  it("o relógio da clínica é pedido com o mesmo intervalo do commit (60000)", async () => {
    await montar({ id: "u-9", nomeCompleto: "Ana" });
    expect(mocks.agoraArgs.length).toBeGreaterThan(0);
    expect(mocks.agoraArgs.every((a) => a[0] === 60000)).toBe(true);
  });

  it("onEquipeInvalidate recarrega o contexto e depois avisa o pai, nesta ordem", async () => {
    const ordem = [];
    mocks.org = {
      ...orgBase,
      recarregarContextoOrg: vi.fn(() => ordem.push("contexto")),
    };
    mocks.perfilBuscar.mockResolvedValue({ id: "u-9", nomeCompleto: "Ana" });
    const pai = vi.fn(() => ordem.push("pai"));
    render(
      <React.StrictMode>
        <MeuPerfilConfigPanel onEquipeInvalidate={pai} />
      </React.StrictMode>,
    );
    await waitFor(() => expect(mocks.props).not.toBeNull());
    act(() => mocks.props.onEquipeInvalidate());
    expect(ordem).toEqual(["contexto", "pai"]);
  });
});
