import React from "react";
import process from "node:process";
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";

// Rede caixa-preta: tudo o que a casca entrega aos filhos, ao gancho de dados e aos filtros.
const m = vi.hoisted(() => ({ props: {}, filtros: {} }));

vi.mock("../../hooks/usePapel", () => ({ usePapel: () => m.papel }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => m.toast }));
vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => m.org }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({ fuso: "Etc/Fuso", hojeIso: "2026-10-04" }),
}));
vi.mock("../../services/api", () => ({
  getApiErrorToastMessage: (e, p) => e?.message || p,
}));
vi.mock("./filtrosEquipe", async (importOriginal) => {
  const real = await importOriginal();
  const espiar =
    (nome) =>
    (...args) => {
      m.filtros[nome] =
        args.length > 1 ? { primeiro: args[0], ...args[1] } : args[0];
      return real[nome](...args);
    };
  return {
    ...real,
    filtrarEOrdenarEquipe: espiar("filtrarEOrdenarEquipe"),
    contarFiltrosAtivos: espiar("contarFiltrosAtivos"),
  };
});
vi.mock("./useEquipeDados", () => ({
  useEquipeDados: (args) => {
    m.props.Gancho = args;
    return m.dados;
  },
}));
const filho = vi.hoisted(() => (nome) => (p) => {
  m.props[nome] = p;
  return null;
});
vi.mock("./ListaEquipe", () => ({ ListaEquipe: filho("Lista") }));
vi.mock("./InviteModal", () => ({ InviteModal: filho("Convite") }));
vi.mock("./AtribuirPerfilModal", () => ({
  AtribuirPerfilModal: filho("Atribuir"),
}));
vi.mock("./VincularMembrosAoPerfilModal", () => ({
  VincularMembrosAoPerfilModal: filho("Vincular"),
}));
vi.mock("./GestaoPerfisTab", () => ({ GestaoPerfisTab: filho("Perfis") }));
vi.mock("./AuditoriaView", () => ({ AuditoriaView: () => null }));
vi.mock("./EquipePessoaView", () => ({ default: filho("Ficha") }));

import { GestaoUsuariosView } from "./GestaoUsuariosView";

const FLAGS = [
  "canSeeAgenda",
  "canSeeAgendaMulti",
  "canManageBloqueiosAgenda",
  "canCreateUsers",
  "canManageUsers",
  "canDeleteUsers",
  "canSeeConfigEquipe",
  "canSeeConfigPerfil",
  "canEditConfigPerfil",
  "canSeeConfigAuditoria",
  "isDono",
];
let pai;
const ESPERADO =
  "97fd13388590d980d05ba0525a3ef988e18e28ee108f01cdffd89153f99f241f";

beforeEach(() => {
  window.localStorage.clear();
  m.props = {};
  m.filtros = {};
  m.toast = { success: vi.fn(), error: vi.fn() };
  m.papel = Object.fromEntries(FLAGS.map((f) => [f, true]));
  m.org = {
    roleUserId: "owner",
    recarregarContextoOrg: vi.fn(),
    orgId: "org-1",
    roleNome: "Dentista",
    papel: "DONO",
    apareceNaAgenda: true,
  };
  m.dados = {
    usuarios: [
      { id: "owner", nomeCompleto: "Ana", ativo: true, perfilAcessoId: "p1" },
      { id: "b", nomeCompleto: "Bruno", ativo: true, perfilAcessoId: "p2" },
    ],
    setUsuarios: vi.fn(),
    roles: [{ id: "r1" }],
    perfisAcesso: [
      { id: "p1", nome: "Dono", codigo: "DONO" },
      { id: "p2", nome: "Clinico", codigo: "CLI" },
    ],
    especialidadesList: [{ id: "e1" }],
    permissoes: [{ permissaoId: 1, codigo: "AGENDA_APARECER" }],
    permissionsByProfile: { p1: [1], p2: [] },
    setPermissionsByProfile: vi.fn(),
    agenda: [{ id: "ag" }],
    agendaError: "erro-agenda",
    recarregarAgenda: vi.fn(),
    loading: false,
    loadError: null,
    previewLoading: false,
    previewError: "erro-previa",
    fetchHeaders: vi.fn(),
    loadData: vi.fn(),
    tentarNovamente: vi.fn(),
    saveAccess: vi.fn().mockResolvedValue(undefined),
    handleDeactivate: vi.fn(),
    donoLogado: true,
    savingOwnerAgenda: false,
    ownerAgendaError: null,
    changeOwnerAgenda: vi.fn(),
  };
  pai = {
    onSelectPatient: vi.fn(),
    onNavigateAgenda: vi.fn(),
    onEquipeDirtyChange: vi.fn(),
    onEquipeInvalidate: vi.fn(),
    onDisponibilidadeInvalidate: vi.fn(),
    onPerfilAtualizado: vi.fn(),
  };
});
afterEach(cleanup);

const montar = (caminho) =>
  render(
    <MemoryRouter initialEntries={[caminho]}>
      <GestaoUsuariosView {...pai} />
    </MemoryRouter>,
  );

// Cada prop vira "de onde veio": identidade com dado/pai/contexto, ou o próprio valor.
function origem(valor) {
  if (valor && (typeof valor === "function" || typeof valor === "object")) {
    const fontes = { dados: m.dados, pai, org: m.org, m };
    for (const [nome, fonte] of Object.entries(fontes)) {
      const achou = Object.keys(fonte).find((k) => fonte[k] === valor);
      if (achou) return `${nome}.${achou}`;
    }
  }
  if (typeof valor === "function") return "funcao";
  if (valor === undefined) return "undefined";
  return JSON.stringify(valor);
}
const descrever = (obj) =>
  Object.keys(obj)
    .sort()
    .map((k) => `${k}=${origem(obj[k])}`);

describe("GestaoUsuariosView: contrato com os filhos (9T-26)", () => {
  it("gancho, filtros e filhos entregues igual em cada vista", async () => {
    const visto = {};
    const guardar = (cena, nomes) =>
      nomes.forEach((n) => {
        const alvo = m.props[n] ?? m.filtros[n];
        visto[`${cena}:${n}`] = alvo ? descrever(alvo) : null;
      });
    const lista = montar("/equipe");
    guardar("lista", [
      "Gancho",
      "filtrarEOrdenarEquipe",
      "contarFiltrosAtivos",
      "Atribuir",
    ]);
    await act(async () => m.props.Lista.onConvidar());
    guardar("convite", ["Convite"]);
    await act(async () => m.props.Lista.barra.selecionarPerfil({ id: "p2" }));
    await act(async () => m.props.Lista.barra.onVincular());
    guardar("vincular", ["Vincular"]);
    visto.raizLista = lista.container.innerHTML;
    cleanup();

    montar("/equipe/perfis");
    guardar("perfis", ["Perfis"]);
    cleanup();

    montar("/equipe/b");
    guardar("ficha", ["Ficha"]);
    cleanup();

    m.org = { ...m.org, roleUserId: "b" };
    m.papel = Object.fromEntries(FLAGS.map((f) => [f, false]));
    montar("/equipe/me");
    guardar("propria", ["Gancho", "Ficha"]);
    cleanup();

    m.org = { ...m.org, roleUserId: "owner" };
    const aviso = montar("/equipe/b");
    visto.raizAviso = aviso.container.innerHTML;

    if (process.env.GRAVAR_9T26)
      writeFileSync(process.env.GRAVAR_9T26, JSON.stringify(visto, null, 1));
    expect(
      createHash("sha256").update(JSON.stringify(visto)).digest("hex"),
    ).toBe(ESPERADO);
  });
});
