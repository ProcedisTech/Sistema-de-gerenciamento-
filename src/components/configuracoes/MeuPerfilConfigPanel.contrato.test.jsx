// Contrato do Meu Perfil contra a captura: as 3 buscas saem juntas, a agenda só com canSeeAgenda, e o texto de erro das funções.
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { MeuPerfilConfigPanel } from "./MeuPerfilConfigPanel";

const mocks = vi.hoisted(() => {
  const [catalog, perfilBuscar, byRange] = [vi.fn(), vi.fn(), vi.fn()];
  return { org: {}, access: {}, catalog, perfilBuscar, byRange };
});

vi.mock("../../contexts/OrgContext", () => {
  return { useOrg: () => mocks.org };
});
vi.mock("../../hooks/usePapel", async (importOriginal) => {
  const real = await importOriginal();
  return { ...real, usePapel: () => mocks.access };
});
vi.mock("../hooks/useAgoraDaClinica.js", () => {
  const agora = {
    fuso: "America/Sao_Paulo",
    hojeIso: "2026-10-08",
    pronto: true,
  };
  return { useAgoraDaClinica: () => agora };
});
vi.mock("./UsuarioCadastroModal", () => {
  return { default: () => <div role="dialog" /> };
});
vi.mock("./AuditoriaView", () => {
  return { AuditoriaView: () => <div /> };
});
vi.mock("../../services/api", () => {
  const resolvendo = (valor) => vi.fn().mockResolvedValue(valor);
  return {
    pacientesApi: { inativos: resolvendo([]), listInativos: resolvendo([]) },
    termosApi: { list: resolvendo([]) },
    clinicaApi: { buscar: resolvendo({}) },
    disponibilidadeApi: { buscar: resolvendo({ turnos: [] }) },
    equipeApi: { get: vi.fn(), update: vi.fn() },
    perfilApi: { buscar: (...a) => mocks.perfilBuscar(...a) },
    permissoesApi: { list: (...a) => mocks.catalog(...a) },
    agendasApi: { byRange: (...a) => mocks.byRange(...a) },
    getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
  };
});

const CADASTRO = { id: "u", nomeCompleto: "Ana Souza", cargoNome: "DENTISTA" };
const aguardarAna = () => screen.findAllByText("Ana Souza");

beforeEach(() => {
  const ouvinte = ["addEventListener", "removeEventListener", "dispatchEvent"];
  window.matchMedia = vi.fn((media) => ({
    matches: false,
    media,
    onchange: null,
    ...Object.fromEntries(ouvinte.map((nome) => [nome, vi.fn()])),
  }));
  mocks.org = {
    recarregarContextoOrg: vi.fn(),
    orgId: "org-a",
    roleUserId: "self-role",
    roleNome: "DENTISTA",
    perfilNome: "Dentista",
    papel: "PROFISSIONAL_CLINICO",
    apareceNaAgenda: true,
    permissoes: [],
  };
  const ligadas = [
    "canSeeAgenda",
    "canSeeConfigPerfil",
    "canSeeConfigAuditoria",
  ];
  const desligadas = ["isDono", "canManageUsers", "canManageBloqueiosAgenda"];
  mocks.access = {
    ...Object.fromEntries(ligadas.map((k) => [k, true])),
    ...Object.fromEntries(desligadas.map((k) => [k, false])),
  };
  mocks.catalog.mockReset().mockResolvedValue([]);
  mocks.perfilBuscar.mockReset().mockResolvedValue(CADASTRO);
  mocks.byRange.mockReset().mockResolvedValue([]);
});

it("com StrictMode, as três buscas partem juntas antes de qualquer resposta", async () => {
  const semResposta = () => new Promise(() => {});
  [mocks.perfilBuscar, mocks.catalog, mocks.byRange].forEach((busca) =>
    busca.mockReturnValue(semResposta()),
  );
  render(
    <React.StrictMode>
      <MeuPerfilConfigPanel />
    </React.StrictMode>,
  );
  await waitFor(() => {
    for (const busca of [mocks.perfilBuscar, mocks.catalog, mocks.byRange]) {
      expect(busca).toHaveBeenCalled();
    }
  });
});

it("sem canSeeAgenda só o cadastro e as funções são buscados", async () => {
  mocks.access = { ...mocks.access, canSeeAgenda: false };
  render(<MeuPerfilConfigPanel />);
  await aguardarAna();
  expect(mocks.perfilBuscar).toHaveBeenCalled();
  expect(mocks.catalog).toHaveBeenCalled();
  expect(mocks.byRange).not.toHaveBeenCalled();
});

it("erro sem mensagem nas funções mostra 'Não foi possível carregar as funções.' na aba Acesso", async () => {
  mocks.catalog.mockRejectedValue(new Error(""));
  render(<MeuPerfilConfigPanel />);
  await aguardarAna();
  fireEvent.click(screen.getByRole("tab", { name: "Acesso" }));
  const aviso = await screen.findByText(
    "Não foi possível carregar as funções.",
  );
  expect(aviso).toBeInTheDocument();
});
