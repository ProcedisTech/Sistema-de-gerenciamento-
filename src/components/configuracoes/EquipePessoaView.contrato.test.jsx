import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EquipePessoaView from "./EquipePessoaView";
import fixtures from "../../test/fixtures/equipePrototype.json";

// Contrato da ficha contra a captura do Lote 0 (chamadas ao montar, ao salvar e ao inativar, e textos curtos).
const api = vi.hoisted(() => ({
  buscar: vi.fn(),
  listInativos: vi.fn(),
  list: vi.fn(),
  getSession: vi.fn(),
  signIn: vi.fn(),
}));
vi.mock("../../services/api", () => ({
  disponibilidadeApi: { buscar: api.buscar, atualizar: vi.fn() },
  equipeApi: { update: vi.fn(), get: vi.fn() },
  pacientesApi: { listInativos: api.listInativos, list: api.list },
  authHeadersForFetch: vi.fn(async () => ({ Authorization: "teste" })),
  getApiErrorToastMessage: (err, fallback) => err?.message || fallback,
  getOrgId: () => "org-teste",
  setOrgId: () => {},
}));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: api.getSession, signInWithPassword: api.signIn } },
}));
vi.mock("../../contexts/useToast.js", () => {
  const toast = { success: vi.fn(), error: vi.fn() };
  return { useToast: () => toast };
});
vi.mock("./AuditoriaView", () => ({ AuditoriaView: () => <div>Histórico</div> }));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => null }));

const pessoa = {
  id: "member",
  nomeCompleto: "Bruno Silva",
  roleId: "dentista",
  roleName: "DENTISTA",
  perfilAcessoId: "clinico",
  ativo: true,
  apareceNaAgenda: true,
};
const props = () => ({
  pessoa,
  roles: [
    { id: "dentista", nome: "DENTISTA" },
    { id: "recepcao", nome: "RECEPCAO" },
  ],
  perfisAcesso: [
    { id: "clinico", nome: "Clínico", codigo: "CLINICO" },
    { id: "recepcao", nome: "Recepção", codigo: "RECEPCAO" },
  ],
  hojeIso: "2026-10-05",
  canManageUsers: true,
  canDeleteUsers: true,
  canSeeAgenda: true,
  perfil: { id: "clinico", nome: "Clínico", codigo: "CLINICO", organizacaoSaudeDonaId: "org" },
  permissoes: fixtures.catalog,
  permissoesPerfil: ["AGENDA_VER", "AGENDA_CRIAR"],
  agenda: [],
  onDirtyChange: vi.fn(),
  onSalvarAcesso: vi.fn(async () => {}),
  onDesativar: vi.fn(async () => {}),
});

beforeEach(() => {
  api.buscar.mockReset().mockResolvedValue([]);
  api.listInativos.mockReset().mockResolvedValue([]);
  api.list.mockReset().mockResolvedValue([]);
  api.getSession.mockReset().mockResolvedValue({ data: { session: { user: { email: "dono@exemplo.test" } } } });
  api.signIn.mockReset().mockResolvedValue({ error: null });
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ["AGENDA_VER"] })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const abrirAcesso = () => fireEvent.click(screen.getByRole("tab", { name: "Acesso", exact: true }));
const perfilBase = () => screen.getByRole("combobox", { name: "Perfil Base" });

describe("chamadas ao montar (captura: buscar, listInativos, list, onDirtyChange)", () => {
  it("monta com as três buscas e avisa que não está sujo", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    await waitFor(() => expect(api.buscar).toHaveBeenCalledTimes(1));
    expect(api.buscar).toHaveBeenCalledWith("member", expect.objectContaining({ signal: expect.anything() }));
    expect(api.listInativos).toHaveBeenCalledWith({ size: 500 });
    expect(api.list).toHaveBeenCalledWith({ size: 500 });
    expect(p.onDirtyChange).toHaveBeenCalledWith(false);
    expect(p.onDirtyChange).not.toHaveBeenCalledWith(true);
  });

  it("em StrictMode as buscas não passam de uma por montagem efetiva de cada tipo (horários, pacientes)", async () => {
    render(
      <StrictMode>
        <EquipePessoaView {...props()} />
      </StrictMode>,
    );
    await screen.findByRole("heading", { name: /Bruno Silva/ });
    await act(async () => {});
    expect(api.buscar.mock.calls.length).toBeLessThanOrEqual(2);
    expect(api.list.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it("sem canManageUsers e sem ver a agenda, a disponibilidade não é buscada, mas os pacientes sim", async () => {
    render(<EquipePessoaView {...props()} canManageUsers={false} canSeeAgenda={false} />);
    await waitFor(() => expect(api.list).toHaveBeenCalledWith({ size: 500 }));
    expect(api.buscar).not.toHaveBeenCalled();
  });

  it("não faz chamada de permissões do perfil ao abrir a aba Acesso", async () => {
    render(<EquipePessoaView {...props()} />);
    abrirAcesso();
    await screen.findByText("Cargo na Clínica");
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });
});

describe("salvar cargo (onSalvarAcesso com a pessoa e { roleId, perfilAcessoId })", () => {
  const trocarCargo = () => {
    abrirAcesso();
    fireEvent.change(screen.getByLabelText("Função / Cargo"), { target: { value: "recepcao" } });
  };

  it("chama onSalvarAcesso uma vez com o cargo novo e o perfil de antes, e mostra o sucesso", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    trocarCargo();
    expect(p.onDirtyChange).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole("button", { name: "Salvar cargo" }));
    await waitFor(() => expect(p.onSalvarAcesso).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(p.onSalvarAcesso).toHaveBeenCalledTimes(1);
    expect(p.onSalvarAcesso).toHaveBeenCalledWith(pessoa, { roleId: "recepcao", perfilAcessoId: "clinico" });
    expect(await screen.findByText(/Cargo atualizado com sucesso!/)).toBeInTheDocument();
  });

  it("a mensagem do servidor (ex.: último Dono) vira alerta, igual", async () => {
    const p = props();
    p.onSalvarAcesso.mockRejectedValue(new Error("A clínica precisa manter pelo menos um Dono."));
    render(<EquipePessoaView {...p} />);
    trocarCargo();
    fireEvent.click(screen.getByRole("button", { name: "Salvar cargo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("A clínica precisa manter pelo menos um Dono.");
  });

  it("erro sem mensagem mostra o texto padrão", async () => {
    const p = props();
    p.onSalvarAcesso.mockRejectedValue({});
    render(<EquipePessoaView {...p} />);
    trocarCargo();
    fireEvent.click(screen.getByRole("button", { name: "Salvar cargo" }));
    expect(await screen.findByText("Não foi possível salvar o cargo.")).toBeInTheDocument();
  });
});

describe("salvar acesso (GET das permissões do perfil e onSalvarAcesso)", () => {
  const trocarPerfil = async () => {
    abrirAcesso();
    fireEvent.change(perfilBase(), { target: { value: "recepcao" } });
    return screen.findByRole("region", { name: "Salvar acesso" });
  };

  it("escolher outro perfil faz um GET das permissões dele, com credenciais, e salvar chama onSalvarAcesso uma vez", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    const barra = await trocarPerfil();
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalledTimes(1));
    const [url, opcoes] = globalThis.fetch.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/v1\/perfis-acesso\/recepcao\/permissoes$/);
    expect(opcoes).toEqual(expect.objectContaining({ credentials: "include" }));
    expect(opcoes.method ?? "GET").toBe("GET");
    expect(p.onSalvarAcesso).not.toHaveBeenCalled();

    fireEvent.click(within(barra).getByRole("button", { name: "Salvar acesso" }));
    await waitFor(() => expect(p.onSalvarAcesso).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(p.onSalvarAcesso).toHaveBeenCalledTimes(1);
    expect(p.onSalvarAcesso).toHaveBeenCalledWith(pessoa, { roleId: "dentista", perfilAcessoId: "recepcao" });
  });

  it("erro do servidor vira alerta e a barra continua para nova tentativa", async () => {
    const p = props();
    p.onSalvarAcesso.mockRejectedValue(new Error("A clínica precisa manter pelo menos um Dono."));
    render(<EquipePessoaView {...p} />);
    const barra = await trocarPerfil();
    fireEvent.click(within(barra).getByRole("button", { name: "Salvar acesso" }));
    expect(await screen.findByText("A clínica precisa manter pelo menos um Dono.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Salvar acesso" })).toBeInTheDocument();
  });

  it("erro sem mensagem mostra o texto padrão", async () => {
    const p = props();
    p.onSalvarAcesso.mockRejectedValue({});
    render(<EquipePessoaView {...p} />);
    const barra = await trocarPerfil();
    fireEvent.click(within(barra).getByRole("button", { name: "Salvar acesso" }));
    expect(await screen.findByText("Não foi possível salvar o acesso.")).toBeInTheDocument();
  });

  it("Descartar volta ao perfil de antes e avisa que não está mais sujo", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    const barra = await trocarPerfil();
    fireEvent.click(within(barra).getByRole("button", { name: "Descartar" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "Salvar acesso" })).not.toBeInTheDocument());
    expect(perfilBase()).toHaveValue("clinico");
    expect(p.onDirtyChange).toHaveBeenLastCalledWith(false);
  });
});

describe("inativar (senha no Supabase e onDesativar)", () => {
  const abrirConfirmacao = async () => {
    fireEvent.click(screen.getByRole("button", { name: "Inativar colaborador" }));
    await screen.findByText("Inativar colaborador?");
  };

  it("senha certa e motivo: onDesativar uma vez com a pessoa e o motivo aparado; o login usa o e-mail da sessão", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), { target: { value: "certa" } });
    fireEvent.change(screen.getByLabelText("Motivo (opcional)"), { target: { value: "  Saiu da clínica  " } });
    fireEvent.click(screen.getByRole("button", { name: "Desativar Bruno" }));
    await waitFor(() => expect(p.onDesativar).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(p.onDesativar).toHaveBeenCalledTimes(1);
    expect(p.onDesativar).toHaveBeenCalledWith(pessoa, "Saiu da clínica");
    expect(api.signIn).toHaveBeenCalledWith({ email: "dono@exemplo.test", password: "certa" });
    await waitFor(() => expect(screen.queryByText("Inativar colaborador?")).not.toBeInTheDocument());
  });

  it("senha certa sem motivo: onDesativar só com a pessoa (um argumento)", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), { target: { value: "certa" } });
    fireEvent.click(screen.getByRole("button", { name: "Desativar Bruno" }));
    await waitFor(() => expect(p.onDesativar).toHaveBeenCalledTimes(1));
    expect(p.onDesativar.mock.calls[0]).toHaveLength(1);
    expect(p.onDesativar.mock.calls[0][0]).toEqual(pessoa);
  });

  it("sem senha: avisa e não chama nada", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.click(screen.getByRole("button", { name: "Desativar Bruno" }));
    expect(await screen.findByText("Informe sua senha para confirmar a inativação.")).toBeInTheDocument();
    expect(api.signIn).not.toHaveBeenCalled();
    expect(p.onDesativar).not.toHaveBeenCalled();
  });

  it("senha errada: avisa e onDesativar não é chamado", async () => {
    api.signIn.mockResolvedValue({ error: new Error("invalid") });
    const p = props();
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), { target: { value: "errada" } });
    fireEvent.click(screen.getByRole("button", { name: "Desativar Bruno" }));
    expect(await screen.findByText("Senha incorreta. Verifique e tente novamente.")).toBeInTheDocument();
    expect(p.onDesativar).not.toHaveBeenCalled();
  });

  it("erro do pai (último Dono): a janela continua aberta e a mensagem vira alerta", async () => {
    const p = props();
    p.onDesativar.mockRejectedValue(new Error("A clínica precisa manter pelo menos um Dono."));
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), { target: { value: "certa" } });
    fireEvent.click(screen.getByRole("button", { name: "Desativar Bruno" }));
    expect(await screen.findByText("A clínica precisa manter pelo menos um Dono.")).toBeInTheDocument();
    expect(screen.getByText("Inativar colaborador?")).toBeInTheDocument();
  });

  it("erro do pai sem mensagem mostra o texto padrão", async () => {
    const p = props();
    p.onDesativar.mockRejectedValue({});
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), { target: { value: "certa" } });
    fireEvent.click(screen.getByRole("button", { name: "Desativar Bruno" }));
    expect(await screen.findByText("Erro ao processar inativação.")).toBeInTheDocument();
  });
});

describe("textos curtos da captura", () => {
  it("topo e abas", async () => {
    render(<EquipePessoaView {...props()} />);
    expect(screen.getAllByRole("tab").map((a) => a.textContent)).toEqual([
      "Visão geral",
      "Agenda",
      "Atendimentos",
      "Pacientes",
      "Acesso",
      "Histórico",
    ]);
    expect(screen.getByRole("button", { name: "Gestão de Equipe" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Abrir cadastro do usuário" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Agendar com Bruno" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Inativar colaborador" })).toBeInTheDocument();
    expect(screen.getByText("Hoje, 05/10/2026", { exact: false })).toBeInTheDocument();
    for (const t of ["Próximos agendamentos", "Horário de atendimento"]) expect(screen.getAllByText(t).length).toBeGreaterThan(0);
  });

  it("aba Acesso: títulos, rótulos e ajudas", async () => {
    render(<EquipePessoaView {...props()} />);
    abrirAcesso();
    for (const t of ["Cargo na Clínica", "Perfil e Níveis de Acesso"]) expect(screen.getByText(t)).toBeInTheDocument();
    expect(screen.getByText("Função / Cargo")).toBeInTheDocument();
    expect(screen.getByText("Perfil Base")).toBeInTheDocument();
    for (const t of [
      "Função e título profissional na equipe.",
      "Só o nome da função e título profissional. Não altera as permissões de acesso do sistema.",
      "Controla telas, permissões e ações autorizadas para este colaborador.",
    ]) expect(screen.getByText(t)).toBeInTheDocument();
    expect(screen.getByText("O que este perfil pode fazer")).toBeInTheDocument();
    expect(screen.getByText(/O menu de Bruno/)).toBeInTheDocument();
    expect(screen.getByText("É o que aparece para a pessoa ao entrar.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Alterar perfil" })).toBeInTheDocument();
  });

  it("Dono: texto fixo, sem seleção de perfil e sem Inativar", () => {
    render(<EquipePessoaView {...props()} perfil={{ codigo: "DONO", nome: "Dono" }} permissoesPerfil={[]} />);
    expect(screen.queryByRole("button", { name: "Inativar colaborador" })).not.toBeInTheDocument();
    abrirAcesso();
    expect(screen.getByText("O dono da clínica sempre tem acesso a tudo.")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Perfil Base" })).not.toBeInTheDocument();
  });

  it("erro de carga das permissões mostra o alerta e Tentar novamente; carregando mostra o aviso", () => {
    const onRetryPermissoes = vi.fn();
    const view = render(<EquipePessoaView {...props()} loadingPermissoes />);
    abrirAcesso();
    expect(screen.getByText("Carregando funções…")).toBeInTheDocument();
    view.unmount();
    render(<EquipePessoaView {...props()} permissoesError="Falha ao carregar" onRetryPermissoes={onRetryPermissoes} />);
    abrirAcesso();
    expect(screen.getByRole("alert")).toHaveTextContent("Falha ao carregar");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(onRetryPermissoes).toHaveBeenCalledTimes(1);
  });

  it("sair sem salvar: título e botões", async () => {
    render(<EquipePessoaView {...props()} />);
    abrirAcesso();
    fireEvent.change(perfilBase(), { target: { value: "recepcao" } });
    await screen.findByRole("region", { name: "Salvar acesso" });
    fireEvent.click(screen.getByRole("tab", { name: "Visão geral" }));
    expect(screen.getByText("Sair sem salvar?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sair sem salvar" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continuar editando" })).toBeInTheDocument();
  });

  it("somente leitura: sem cadastro, agendar, inativar nem salvar", () => {
    render(<EquipePessoaView {...props()} canManageUsers={false} canDeleteUsers={false} canSeeAgenda={false} />);
    expect(screen.queryByRole("button", { name: "Abrir cadastro do usuário" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Agendar com Bruno" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Inativar colaborador" })).not.toBeInTheDocument();
    abrirAcesso();
    expect(screen.queryByRole("button", { name: "Salvar cargo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Perfil Base" })).not.toBeInTheDocument();
  });
});
