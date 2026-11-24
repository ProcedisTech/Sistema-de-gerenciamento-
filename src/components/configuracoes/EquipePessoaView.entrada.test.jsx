import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  buscar: vi.fn(),
  inativos: vi.fn(),
  list: vi.fn(),
  get: vi.fn(),
  update: vi.fn(),
}));
vi.mock("../../services/api", () => ({
  disponibilidadeApi: { buscar: api.buscar, atualizar: vi.fn() },
  equipeApi: { update: api.update, get: api.get },
  pacientesApi: { inativos: api.inativos, listInativos: api.inativos, list: api.list, get: api.get },
  authHeadersForFetch: vi.fn(async () => ({})),
  getApiErrorToastMessage: (err, fallback) => err?.message || fallback,
  getOrgId: () => "org-teste",
  setOrgId: () => {},
}));
vi.mock("./gestaoUsuariosUtils", () => ({
  formatCargoLabel: (nome) => nome || "",
  criarPerfilComPermissoes: vi.fn(),
  atualizarPermissoesDoPerfil: vi.fn(),
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("./AuditoriaView", () => ({ AuditoriaView: () => <div /> }));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => <div /> }));

import EquipePessoaView from "./EquipePessoaView";

beforeEach(() => {
  api.buscar.mockResolvedValue([]);
  api.inativos.mockResolvedValue([]);
  api.list.mockResolvedValue([]);
  api.get.mockResolvedValue({});
  api.update.mockResolvedValue({});
});

const pessoa = {
  id: "member",
  nomeCompleto: "Bruno Silva",
  roleId: "dentista",
  roleName: "DENTISTA",
  perfilAcessoId: "clinico",
  ativo: true,
  apareceNaAgenda: true,
};
const props = {
  pessoa,
  perfil: { id: "clinico", nome: "Clínico", codigo: "CLINICO", organizacaoSaudeDonaId: "org" },
  roles: [{ id: "dentista", nome: "DENTISTA" }],
  perfisAcesso: [{ id: "clinico", nome: "Clínico", codigo: "CLINICO" }],
  hojeIso: "2026-10-05",
  canManageUsers: true,
  canSeeAgenda: true,
  agenda: [],
};
const ENTRADA = "animate-agenda-rise agenda-delay-100";
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});
const hero = (c) => c.querySelector(".hero");
describe("EquipePessoaView entrada animada", () => {
  it("hero anima ao montar, desliga em 1800 ms e raiz/painel nunca animam", () => {
    const { container } = render(<EquipePessoaView {...props} />);
    expect(hero(container).className).toContain(ENTRADA);
    expect(container.querySelector(".prototype-equipe").className).not.toContain("animate-agenda-rise");
    expect(container.querySelector("#pessoa-painel").className).not.toContain("animate-agenda-rise");
    act(() => { vi.advanceTimersByTime(1800); });
    expect(hero(container).className).not.toContain("animate-agenda-rise");
  });
  it("trocar de aba anima de novo", () => {
    const { container } = render(<EquipePessoaView {...props} />);
    act(() => { vi.advanceTimersByTime(1800); });
    expect(hero(container).className).not.toContain("animate-agenda-rise");
    fireEvent.click(screen.getByRole("tab", { name: "Atendimentos" }));
    expect(hero(container).className).toContain(ENTRADA);
    expect(container.querySelector(".prototype-equipe").className).not.toContain("animate-agenda-rise");
    expect(container.querySelector("#pessoa-painel").className).not.toContain("animate-agenda-rise");
  });
  it("digitar na busca não reanima", () => {
    const { container } = render(<EquipePessoaView {...props} />);
    fireEvent.click(screen.getByRole("tab", { name: "Pacientes" }));
    act(() => { vi.advanceTimersByTime(1800); });
    expect(hero(container).className).not.toContain("animate-agenda-rise");
    const busca = container.querySelector("#pessoa-painel input");
    expect(busca).not.toBeNull();
    fireEvent.change(busca, { target: { value: "Mar" } });
    expect(busca).toHaveValue("Mar");
    expect(hero(container).className).not.toContain("animate-agenda-rise");
  });
});
