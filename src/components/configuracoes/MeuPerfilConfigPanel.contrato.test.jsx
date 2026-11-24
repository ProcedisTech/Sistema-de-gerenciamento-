// Contrato do Meu Perfil contra a captura: as 3 buscas saem juntas, a agenda só com canSeeAgenda, e o texto de erro das funções.
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { MeuPerfilConfigPanel } from "./MeuPerfilConfigPanel";

const mocks = vi.hoisted(() => ({ org: {}, access: {}, catalog: vi.fn(), perfilBuscar: vi.fn(), byRange: vi.fn() }));

vi.mock("../../contexts/OrgContext", () => ({ useOrg: () => mocks.org }));
vi.mock("../../hooks/usePapel", async (importOriginal) => ({ ...(await importOriginal()), usePapel: () => mocks.access }));
vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({ pronto: true, hojeIso: "2026-10-08", fuso: "America/Sao_Paulo" }),
}));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => <div role="dialog" /> }));
vi.mock("./AuditoriaView", () => ({ AuditoriaView: () => <div /> }));
vi.mock("../../services/api", () => ({
  pacientesApi: { inativos: vi.fn().mockResolvedValue([]), listInativos: vi.fn().mockResolvedValue([]) },
  termosApi: { list: vi.fn().mockResolvedValue([]) },
  clinicaApi: { buscar: vi.fn().mockResolvedValue({}) },
  perfilApi: { buscar: (...a) => mocks.perfilBuscar(...a) },
  permissoesApi: { list: (...a) => mocks.catalog(...a) },
  disponibilidadeApi: { buscar: vi.fn().mockResolvedValue({ turnos: [] }) },
  agendasApi: { byRange: (...a) => mocks.byRange(...a) },
  equipeApi: { update: vi.fn(), get: vi.fn() },
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
}));

beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  mocks.org = {
    orgId: "org-a",
    roleUserId: "self-role",
    roleNome: "DENTISTA",
    perfilNome: "Dentista",
    papel: "PROFISSIONAL_CLINICO",
    apareceNaAgenda: true,
    permissoes: [],
    recarregarContextoOrg: vi.fn(),
  };
  mocks.access = {
    isDono: false,
    canManageUsers: false,
    canSeeAgenda: true,
    canSeeConfigPerfil: true,
    canSeeConfigAuditoria: true,
    canManageBloqueiosAgenda: false,
  };
  mocks.catalog.mockReset().mockResolvedValue([]);
  mocks.perfilBuscar.mockReset().mockResolvedValue({ id: "u", nomeCompleto: "Ana Souza", cargoNome: "DENTISTA" });
  mocks.byRange.mockReset().mockResolvedValue([]);
});

it("as três buscas saem juntas, antes de qualquer resposta, dentro de StrictMode", async () => {
  const pendente = () => new Promise(() => {});
  mocks.perfilBuscar.mockReturnValue(pendente());
  mocks.catalog.mockReturnValue(pendente());
  mocks.byRange.mockReturnValue(pendente());
  render(
    <React.StrictMode>
      <MeuPerfilConfigPanel />
    </React.StrictMode>,
  );
  await waitFor(() => {
    expect(mocks.perfilBuscar).toHaveBeenCalled();
    expect(mocks.catalog).toHaveBeenCalled();
    expect(mocks.byRange).toHaveBeenCalled();
  });
});

it("sem canSeeAgenda saem só as buscas do cadastro e das funções", async () => {
  mocks.access = { ...mocks.access, canSeeAgenda: false };
  render(<MeuPerfilConfigPanel />);
  await screen.findAllByText("Ana Souza");
  expect(mocks.perfilBuscar).toHaveBeenCalled();
  expect(mocks.catalog).toHaveBeenCalled();
  expect(mocks.byRange).not.toHaveBeenCalled();
});

it("erro das funções sem mensagem mostra 'Não foi possível carregar as funções.' na aba Acesso", async () => {
  mocks.catalog.mockRejectedValue(new Error(""));
  render(<MeuPerfilConfigPanel />);
  await screen.findAllByText("Ana Souza");
  fireEvent.click(screen.getByRole("tab", { name: "Acesso" }));
  expect(await screen.findByText("Não foi possível carregar as funções.")).toBeInTheDocument();
});
