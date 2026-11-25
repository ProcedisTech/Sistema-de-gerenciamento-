import { act, fireEvent, render } from "@testing-library/react";
import { screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { vi, expect, it, describe, beforeEach, afterEach } from "vitest";

const mocks = vi.hoisted(() => ({
  disponibilidadeBuscar: vi.fn(),
  listInativos: vi.fn(),
  listar: vi.fn(),
}));

vi.mock("../../services/api", () => ({
  disponibilidadeApi: { buscar: mocks.disponibilidadeBuscar },
  equipeApi: { get: vi.fn(), update: vi.fn() },
  pacientesApi: { listInativos: mocks.listInativos, list: mocks.listar },
  authHeadersForFetch: vi.fn(async () => ({})),
  getApiErrorToastMessage: (err, fallback) => err?.message || fallback,
  getOrgId: vi.fn(() => "org-1"),
  setOrgId: vi.fn(),
}));
vi.mock("./gestaoUsuariosUtils", () => ({
  formatCargoLabel: (nome) => nome || "",
  criarPerfilComPermissoes: vi.fn(),
  atualizarPermissoesDoPerfil: vi.fn(),
}));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn() } },
}));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => null }));
vi.mock("./DisponibilidadeProfissionalModal", () => ({ default: () => null }));
vi.mock("./PreviaAcessoView", () => ({ default: () => null }));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: ({ roleUserId }) => <div>Auditoria de {roleUserId}</div>,
}));

import EquipePessoaView from "./EquipePessoaView";

const pessoa = {
  id: "p1",
  nomeCompleto: "Bruno Silva",
  roleId: "r1",
  roleName: "Esteticista",
  perfilAcessoId: "1",
  perfilAcessoNome: "Atendimento",
  ativo: true,
  apareceNaAgenda: true,
  email: "bruno@clinica.test",
};
const catalogo = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    nome: "Ver agenda",
    moduloCodigo: "agenda",
  },
  {
    permissaoId: 2,
    codigo: "PACIENTE_VER",
    nome: "Ver pacientes",
    moduloCodigo: "pacientes",
  },
  {
    permissaoId: 3,
    codigo: "AGENDA_APARECER",
    nome: "Aparecer na agenda",
    moduloCodigo: "agenda",
  },
];
const perfis = [
  {
    id: "1",
    nome: "Atendimento",
    codigo: "PROFISSIONAL_CLINICO",
    organizacaoSaudeId: "org-1",
  },
  {
    id: "2",
    nome: "Recepção",
    codigo: "SECRETARIA",
    organizacaoSaudeId: "org-1",
  },
];
const linha = (
  id,
  pacienteId,
  pacienteNome,
  dataAgendamento,
  horaInicio,
  horaFim,
  statusCodigo,
  procedimento,
) => ({
  id,
  profissionalRoleUserId: "p1",
  pacienteId,
  pacienteNome,
  dataAgendamento,
  horaInicio,
  horaFim,
  statusCodigo,
  catalogoProcedimentoNome: procedimento,
});
const agenda = [
  linha(
    "a1",
    "10",
    "Ana Paula",
    "2026-11-10",
    "09:00",
    "10:00",
    "REALIZADO",
    "Limpeza de pele",
  ),
  linha(
    "a2",
    "11",
    "Carla Dias",
    "2026-11-12",
    "14:00",
    "15:30",
    "REALIZADO",
    "Botox",
  ),
  linha(
    "a3",
    "10",
    "Ana Paula",
    "2026-11-23",
    "16:00",
    "17:00",
    "AGENDADO",
    "Peeling",
  ),
];

function montar(extra = {}) {
  const props = {
    pessoa,
    orgId: "org-1",
    hojeIso: "2026-11-23",
    perfil: perfis[0],
    perfisAcesso: perfis,
    roles: [{ id: "r1", nome: "Esteticista" }],
    permissoes: catalogo,
    permissoesPerfil: [1],
    agenda,
    canManageUsers: true,
    canSeeAgenda: true,
    canSeeConfigAuditoria: true,
    canEditPerfis: false,
    fetchHeaders: async () => ({}),
    onSalvarAcesso: vi.fn().mockResolvedValue(undefined),
    ...extra,
  };
  render(
    <StrictMode>
      <EquipePessoaView {...props} />
    </StrictMode>,
  );
  return props;
}
const irParaAba = (nome) =>
  fireEvent.click(screen.getByRole("tab", { name: nome }));

beforeEach(() => {
  mocks.disponibilidadeBuscar.mockReset().mockResolvedValue([
    {
      diaSemana: 1,
      horaInicio: "08:00:00",
      horaFim: "12:00:00",
      ativo: true,
    },
  ]);
  mocks.listInativos.mockReset().mockResolvedValue([]);
  mocks.listar.mockReset().mockResolvedValue([]);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => [2] }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("abas da ficha em StrictMode", () => {
  it("troca de aba e mostra o corpo de cada uma", async () => {
    montar();
    expect(await screen.findByText("Hoje, 23/11/2026")).toBeTruthy();
    expect(screen.getByText("0 de 1 atendidos")).toBeTruthy();
    expect(await screen.findByText("08:00 - 12:00")).toBeTruthy();

    irParaAba("Agenda");
    expect(
      await screen.findByRole("group", { name: "Dias da semana" }),
    ).toBeTruthy();
    expect(document.querySelector(".day").textContent).toContain(
      "Segunda · 23/11/2026 · hoje",
    );
    await waitFor(() =>
      expect(document.querySelector(".day small").textContent).toContain(
        "08:00-12:00",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Próxima semana" }));
    expect(screen.getByRole("button", { name: "Hoje" })).toBeTruthy();

    irParaAba("Pacientes");
    expect(
      await screen.findByRole("button", {
        name: "Abrir histórico de Ana Paula",
      }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir histórico de Carla Dias" }),
    );
    expect(
      screen.getByText("Pacientes de Bruno", { exact: false }),
    ).toBeTruthy();
    expect(screen.getByText("Atendimentos realizados")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Pacientes de Bruno/ }));
    expect(
      screen.getByRole("button", { name: "Abrir histórico de Ana Paula" }),
    ).toBeTruthy();

    irParaAba("Histórico");
    expect(await screen.findByText("Auditoria de p1")).toBeTruthy();
    irParaAba("Visão geral");
    expect(await screen.findByText("Hoje, 23/11/2026")).toBeTruthy();
  });

  it("filtra os atendimentos por procedimento, por busca e zera o chip ao trocar o período", async () => {
    montar();
    irParaAba("Atendimentos");
    const tabela = await screen.findByRole("table");
    expect(within(tabela).getByText("Ana Paula")).toBeTruthy();
    expect(within(tabela).getByText("Carla Dias")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Todos 2/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Botox 1/ }));
    expect(
      within(screen.getByRole("table")).queryByText("Ana Paula"),
    ).toBeNull();
    expect(
      within(screen.getByRole("table")).getByText("Carla Dias"),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /^Todos/ }));
    fireEvent.change(screen.getByLabelText("Buscar paciente"), {
      target: { value: "ana" },
    });
    expect(
      within(screen.getByRole("table")).queryByText("Carla Dias"),
    ).toBeNull();
    fireEvent.change(screen.getByLabelText("Buscar paciente"), {
      target: { value: "zzz" },
    });
    expect(
      screen.getByText("Nenhum atendimento com esses filtros."),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Buscar paciente"), {
      target: { value: "" },
    });

    fireEvent.click(screen.getByRole("button", { name: /^Botox 1/ }));
    fireEvent.click(screen.getByRole("button", { name: "Este ano" }));
    expect(
      within(screen.getByRole("table")).getByText("Ana Paula"),
    ).toBeTruthy();
  });

  it("aba Acesso com alteração não salva mostra a barra e salva uma vez", async () => {
    const props = montar();
    irParaAba("Acesso");
    expect(await screen.findByText("Cargo na Clínica")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Salvar acesso" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Perfil Base"), {
      target: { value: "2" },
    });
    const barra = await screen.findByRole("region", { name: "Salvar acesso" });
    expect(within(barra).getByText("alteração não salva")).toBeTruthy();
    fireEvent.click(
      within(barra).getByRole("button", { name: "Salvar acesso" }),
    );
    await waitFor(() => expect(props.onSalvarAcesso).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(props.onSalvarAcesso).toHaveBeenCalledTimes(1);
    const [alvo, corpo] = props.onSalvarAcesso.mock.calls[0];
    expect(alvo.id).toBe("p1");
    expect(corpo).toEqual({ roleId: "r1", perfilAcessoId: "2" });
  });
});
