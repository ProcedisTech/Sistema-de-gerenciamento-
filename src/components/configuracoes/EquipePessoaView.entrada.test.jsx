import {
  render,
  screen,
  fireEvent,
  cleanup,
  act,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const falsa = vi.hoisted(() => ({
  horarios: vi.fn(),
  inativos: vi.fn(),
  lista: vi.fn(),
  ficha: vi.fn(),
  gravar: vi.fn(),
}));
vi.mock("../../services/api", () => ({
  disponibilidadeApi: { buscar: falsa.horarios, atualizar: vi.fn() },
  equipeApi: { update: falsa.gravar, get: falsa.ficha },
  pacientesApi: {
    inativos: falsa.inativos,
    listInativos: falsa.inativos,
    list: falsa.lista,
    get: falsa.ficha,
  },
  authHeadersForFetch: vi.fn(async () => ({})),
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
  getOrgId: () => "org-teste",
  setOrgId: () => {},
}));
vi.mock("./gestaoUsuariosUtils", () => ({
  formatCargoLabel: (nome) => nome || "",
  criarPerfilComPermissoes: vi.fn(),
  atualizarPermissoesDoPerfil: vi.fn(),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("./AuditoriaView", () => ({ AuditoriaView: () => <div /> }));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => <div /> }));

import EquipePessoaView from "./EquipePessoaView";

beforeEach(() => {
  falsa.horarios.mockResolvedValue([]);
  falsa.inativos.mockResolvedValue([]);
  falsa.lista.mockResolvedValue([]);
  falsa.ficha.mockResolvedValue({});
  falsa.gravar.mockResolvedValue({});
});

const bruno = {
  id: "member",
  nomeCompleto: "Bruno Silva",
  roleId: "dentista",
  roleName: "DENTISTA",
  perfilAcessoId: "clinico",
  ativo: true,
  apareceNaAgenda: true,
};
const props = {
  pessoa: bruno,
  perfil: { id: "clinico", nome: "Clínico", codigo: "CLINICO" },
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
const hero = () => screen.getByTestId("ficha-hero");
// raiz da ficha: primeiro filho do container (classe `equipe-pessoa`)
const raiz = (c) => c.firstElementChild;
describe("EquipePessoaView entrada animada", () => {
  it("hero anima ao montar, desliga em 1800 ms e raiz/painel nunca animam", () => {
    const { container } = render(<EquipePessoaView {...props} />);
    expect(hero().className).toContain(ENTRADA);
    expect(raiz(container).className).not.toContain("animate-agenda-rise");
    expect(container.querySelector("#pessoa-painel").className).not.toContain(
      "animate-agenda-rise",
    );
    act(() => {
      vi.advanceTimersByTime(1800);
    });
    expect(hero().className).not.toContain("animate-agenda-rise");
  });
  it("trocar de aba anima de novo", () => {
    const { container } = render(<EquipePessoaView {...props} />);
    act(() => {
      vi.advanceTimersByTime(1800);
    });
    expect(hero().className).not.toContain("animate-agenda-rise");
    fireEvent.click(screen.getByRole("tab", { name: "Atendimentos" }));
    expect(hero().className).toContain(ENTRADA);
    expect(raiz(container).className).not.toContain("animate-agenda-rise");
    expect(container.querySelector("#pessoa-painel").className).not.toContain(
      "animate-agenda-rise",
    );
  });
  it("digitar na busca não reanima", () => {
    const { container } = render(<EquipePessoaView {...props} />);
    fireEvent.click(screen.getByRole("tab", { name: "Pacientes" }));
    act(() => {
      vi.advanceTimersByTime(1800);
    });
    expect(hero().className).not.toContain("animate-agenda-rise");
    const busca = container.querySelector("#pessoa-painel input");
    expect(busca).not.toBeNull();
    fireEvent.change(busca, { target: { value: "Mar" } });
    expect(busca).toHaveValue("Mar");
    expect(hero().className).not.toContain("animate-agenda-rise");
  });
});
