import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { screen, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { vi, expect, it, describe, beforeEach, afterEach } from "vitest";
import fixtures from "../../test/fixtures/equipePrototype.json";
import EquipePessoaView from "./EquipePessoaView";

// Contrato da ficha contra a captura do Lote 0 (chamadas ao montar, ao salvar e ao inativar, e textos curtos).
const rede = vi.hoisted(() => ({
  horario: vi.fn(),
  inativos: vi.fn(),
  pacientes: vi.fn(),
  sessao: vi.fn(),
  entrar: vi.fn(),
}));
vi.mock("../../services/api", () => ({
  equipeApi: { get: vi.fn(), update: vi.fn() },
  disponibilidadeApi: { atualizar: vi.fn(), buscar: rede.horario },
  pacientesApi: { list: rede.pacientes, listInativos: rede.inativos },
  authHeadersForFetch: vi.fn(async () => ({ Authorization: "teste" })),
  getApiErrorToastMessage: (erro, padrao) => erro?.message || padrao,
  getOrgId: () => "org-teste",
  setOrgId: () => {},
}));
const avisos = { error: vi.fn(), success: vi.fn() };
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => avisos }));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: {
    auth: { signInWithPassword: rede.entrar, getSession: rede.sessao },
  },
}));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Histórico</div>,
}));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => null }));

const pessoa = {
  perfilAcessoNome: "Clínico",
  perfilAcessoId: "clinico",
  roleName: "Dentista",
  roleId: "dentista",
  nomeCompleto: "Bruno Silva",
  id: "member",
  apareceNaAgenda: true,
  ativo: true,
};
const clinico = { id: "clinico", nome: "Clínico", codigo: "CLINICO" };
const recepcao = { id: "recepcao", nome: "Recepção", codigo: "SECRETARIA" };
const props = () => ({
  canSeeAgenda: true,
  canManageUsers: true,
  canDeleteUsers: true,
  hojeIso: "2026-10-05",
  pessoa,
  perfil: { ...clinico, organizacaoSaudeDonaId: "org" },
  perfisAcesso: [clinico, recepcao],
  roles: [
    { id: "dentista", nome: "Dentista" },
    { id: "recepcao", nome: "Recepção" },
  ],
  permissoes: fixtures.catalog,
  permissoesPerfil: ["AGENDA_VER", "AGENDA_CRIAR"],
  agenda: [],
  onDesativar: vi.fn(async () => {}),
  onSalvarAcesso: vi.fn(async () => {}),
  onDirtyChange: vi.fn(),
});

beforeEach(() => {
  rede.horario.mockReset().mockResolvedValue([]);
  rede.inativos.mockReset().mockResolvedValue([]);
  rede.pacientes.mockReset().mockResolvedValue([]);
  rede.sessao.mockReset().mockResolvedValue({
    data: { session: { user: { email: "dono@exemplo.test" } } },
  });
  rede.entrar.mockReset().mockResolvedValue({ error: null });
  const respostaPerfil = { ok: true, json: async () => ["AGENDA_VER"] };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => respostaPerfil),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

const confirmarDesativar = () =>
  fireEvent.click(screen.getByRole("button", { name: "Desativar Bruno" }));
const abrirAcesso = () =>
  fireEvent.click(screen.getByRole("tab", { name: "Acesso", exact: true }));
const perfilBaseOuNulo = () =>
  screen.queryByRole("combobox", { name: "Perfil Base" });
const perfilBase = () => screen.getByRole("combobox", { name: "Perfil Base" });

describe("chamadas ao montar (captura: buscar, listInativos, list, onDirtyChange)", () => {
  it("monta com as três buscas e avisa que não está sujo", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    await waitFor(() => expect(rede.horario).toHaveBeenCalledTimes(1));
    expect(rede.horario).toHaveBeenCalledWith(
      "member",
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(rede.inativos).toHaveBeenCalledWith({ size: 500 });
    expect(rede.pacientes).toHaveBeenCalledWith({ size: 500 });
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
    expect(rede.horario.mock.calls.length).toBeLessThanOrEqual(2);
    expect(rede.pacientes.mock.calls.length).toBeLessThanOrEqual(2);
  });

  it("sem canManageUsers e sem ver a agenda, a disponibilidade não é buscada, mas os pacientes sim", async () => {
    render(
      <EquipePessoaView
        {...props()}
        canManageUsers={false}
        canSeeAgenda={false}
      />,
    );
    await waitFor(() =>
      expect(rede.pacientes).toHaveBeenCalledWith({ size: 500 }),
    );
    expect(rede.horario).not.toHaveBeenCalled();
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
    fireEvent.change(screen.getByLabelText("Função / Cargo"), {
      target: { value: "recepcao" },
    });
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
    expect(p.onSalvarAcesso).toHaveBeenCalledWith(pessoa, {
      roleId: "recepcao",
      perfilAcessoId: "clinico",
    });
    expect(
      await screen.findByText(/Cargo atualizado com sucesso!/),
    ).toBeInTheDocument();
  });

  it("a mensagem do servidor (ex.: último Dono) vira alerta, igual", async () => {
    const p = props();
    p.onSalvarAcesso.mockRejectedValue(
      new Error("A clínica precisa manter pelo menos um Dono."),
    );
    render(<EquipePessoaView {...p} />);
    trocarCargo();
    fireEvent.click(screen.getByRole("button", { name: "Salvar cargo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A clínica precisa manter pelo menos um Dono.",
    );
  });

  it("erro sem mensagem mostra o texto padrão", async () => {
    const p = props();
    p.onSalvarAcesso.mockRejectedValue({});
    render(<EquipePessoaView {...p} />);
    trocarCargo();
    fireEvent.click(screen.getByRole("button", { name: "Salvar cargo" }));
    expect(
      await screen.findByText("Não foi possível salvar o cargo."),
    ).toBeInTheDocument();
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
    expect(String(url)).toMatch(
      /\/api\/v1\/perfis-acesso\/recepcao\/permissoes$/,
    );
    expect(opcoes).toEqual(expect.objectContaining({ credentials: "include" }));
    expect(opcoes.method ?? "GET").toBe("GET");
    expect(p.onSalvarAcesso).not.toHaveBeenCalled();

    fireEvent.click(
      within(barra).getByRole("button", { name: "Salvar acesso" }),
    );
    await waitFor(() => expect(p.onSalvarAcesso).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(p.onSalvarAcesso).toHaveBeenCalledTimes(1);
    expect(p.onSalvarAcesso).toHaveBeenCalledWith(pessoa, {
      roleId: "dentista",
      perfilAcessoId: "recepcao",
    });
  });

  it("erro do servidor vira alerta e a barra continua para nova tentativa", async () => {
    const p = props();
    p.onSalvarAcesso.mockRejectedValue(
      new Error("A clínica precisa manter pelo menos um Dono."),
    );
    render(<EquipePessoaView {...p} />);
    const barra = await trocarPerfil();
    fireEvent.click(
      within(barra).getByRole("button", { name: "Salvar acesso" }),
    );
    expect(
      await screen.findByText("A clínica precisa manter pelo menos um Dono."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("region", { name: "Salvar acesso" }),
    ).toBeInTheDocument();
  });

  it("erro sem mensagem mostra o texto padrão", async () => {
    const p = props();
    p.onSalvarAcesso.mockRejectedValue({});
    render(<EquipePessoaView {...p} />);
    const barra = await trocarPerfil();
    fireEvent.click(
      within(barra).getByRole("button", { name: "Salvar acesso" }),
    );
    expect(
      await screen.findByText("Não foi possível salvar o acesso."),
    ).toBeInTheDocument();
  });

  it("Descartar volta ao perfil de antes e avisa que não está mais sujo", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    const barra = await trocarPerfil();
    fireEvent.click(within(barra).getByRole("button", { name: "Descartar" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Salvar acesso" }),
      ).not.toBeInTheDocument(),
    );
    expect(perfilBase()).toHaveValue("clinico");
    expect(p.onDirtyChange).toHaveBeenLastCalledWith(false);
  });
});

describe("inativar (senha no Supabase e onDesativar)", () => {
  const abrirConfirmacao = async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Inativar colaborador" }),
    );
    await screen.findByText("Inativar colaborador?");
  };

  it("senha certa e motivo: onDesativar uma vez com a pessoa e o motivo aparado; o login usa o e-mail da sessão", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), {
      target: { value: "certa" },
    });
    fireEvent.change(screen.getByLabelText("Motivo (opcional)"), {
      target: { value: "  Saiu da clínica  " },
    });
    confirmarDesativar();
    await waitFor(() => expect(p.onDesativar).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(p.onDesativar).toHaveBeenCalledTimes(1);
    expect(p.onDesativar).toHaveBeenCalledWith(pessoa, "Saiu da clínica");
    expect(rede.entrar).toHaveBeenCalledWith({
      email: "dono@exemplo.test",
      password: "certa",
    });
    await waitFor(() =>
      expect(
        screen.queryByText("Inativar colaborador?"),
      ).not.toBeInTheDocument(),
    );
  });

  it("senha certa sem motivo: onDesativar só com a pessoa (um argumento)", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), {
      target: { value: "certa" },
    });
    confirmarDesativar();
    await waitFor(() => expect(p.onDesativar).toHaveBeenCalledTimes(1));
    expect(p.onDesativar.mock.calls[0]).toHaveLength(1);
    expect(p.onDesativar.mock.calls[0][0]).toEqual(pessoa);
  });

  it("sem senha: avisa e não chama nada", async () => {
    const p = props();
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    confirmarDesativar();
    expect(
      await screen.findByText("Informe sua senha para confirmar a inativação."),
    ).toBeInTheDocument();
    expect(rede.entrar).not.toHaveBeenCalled();
    expect(p.onDesativar).not.toHaveBeenCalled();
  });

  it("senha errada: avisa e onDesativar não é chamado", async () => {
    rede.entrar.mockResolvedValue({ error: new Error("invalid") });
    const p = props();
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), {
      target: { value: "errada" },
    });
    confirmarDesativar();
    expect(
      await screen.findByText("Senha incorreta. Verifique e tente novamente."),
    ).toBeInTheDocument();
    expect(p.onDesativar).not.toHaveBeenCalled();
  });

  it("erro do pai (último Dono): a janela continua aberta e a mensagem vira alerta", async () => {
    const p = props();
    p.onDesativar.mockRejectedValue(
      new Error("A clínica precisa manter pelo menos um Dono."),
    );
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), {
      target: { value: "certa" },
    });
    confirmarDesativar();
    expect(
      await screen.findByText("A clínica precisa manter pelo menos um Dono."),
    ).toBeInTheDocument();
    expect(screen.getByText("Inativar colaborador?")).toBeInTheDocument();
  });

  it("erro do pai sem mensagem mostra o texto padrão", async () => {
    const p = props();
    p.onDesativar.mockRejectedValue({});
    render(<EquipePessoaView {...p} />);
    await abrirConfirmacao();
    fireEvent.change(screen.getByLabelText("Sua senha *"), {
      target: { value: "certa" },
    });
    confirmarDesativar();
    expect(
      await screen.findByText("Erro ao processar inativação."),
    ).toBeInTheDocument();
  });
});

describe("textos curtos da captura", () => {
  it("topo e abas", async () => {
    render(<EquipePessoaView {...props()} />);
    const nomesAbas = screen.getAllByRole("tab").map((x) => x.textContent);
    expect(nomesAbas.join(" / ")).toBe(
      "Visão geral / Agenda / Atendimentos / Pacientes / Acesso / Histórico",
    );
    expect(
      screen.getByRole("button", { name: "Gestão de Equipe" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Abrir cadastro do usuário" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Agendar com Bruno" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Inativar colaborador" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Hoje, 05/10/2026", { exact: false }),
    ).toBeInTheDocument();
    for (const t of ["Próximos agendamentos", "Horário de atendimento"])
      expect(screen.getAllByText(t).length).toBeGreaterThan(0);
  });

  it("aba Acesso: títulos, rótulos e ajudas", async () => {
    render(<EquipePessoaView {...props()} />);
    abrirAcesso();
    for (const t of ["Cargo na Clínica", "Perfil e Níveis de Acesso"])
      expect(screen.getByText(t)).toBeInTheDocument();
    const textos = [
      "Função / Cargo",
      "Perfil Base",
      "Função e título profissional na equipe.",
      "Só o nome da função e título profissional. Não altera as permissões de acesso do sistema.",
      "Controla telas, permissões e ações autorizadas para este colaborador.",
      "O que este perfil pode fazer",
      "É o que aparece para a pessoa ao entrar.",
    ];
    textos.forEach((t) => expect(screen.getByText(t)).toBeTruthy());
    expect(screen.getByText(/O menu de Bruno/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Alterar perfil" })).toBeTruthy();
  });

  it("Dono: texto fixo, sem seleção de perfil e sem Inativar", () => {
    const dono = { codigo: "DONO", nome: "Dono" };
    render(
      <EquipePessoaView {...props()} perfil={dono} permissoesPerfil={[]} />,
    );
    expect(
      screen.queryByRole("button", { name: "Inativar colaborador" }),
    ).toBeNull();
    abrirAcesso();
    expect(
      screen.getByText("O dono da clínica sempre tem acesso a tudo."),
    ).toBeTruthy();
    expect(perfilBaseOuNulo()).toBeNull();
  });

  it("erro de carga das permissões mostra o alerta e Tentar novamente; carregando mostra o aviso", () => {
    const onRetryPermissoes = vi.fn();
    const view = render(<EquipePessoaView {...props()} loadingPermissoes />);
    abrirAcesso();
    expect(screen.getByText("Carregando funções…")).toBeInTheDocument();
    view.unmount();
    render(
      <EquipePessoaView
        {...props()}
        permissoesError="Falha ao carregar"
        onRetryPermissoes={onRetryPermissoes}
      />,
    );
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
    expect(
      screen.getByRole("button", { name: "Sair sem salvar" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Continuar editando" }),
    ).toBeInTheDocument();
  });

  it("somente leitura: sem cadastro, agendar, inativar nem salvar", () => {
    render(
      <EquipePessoaView
        {...props()}
        canManageUsers={false}
        canDeleteUsers={false}
        canSeeAgenda={false}
      />,
    );
    const ausente = (papel, name) =>
      expect(screen.queryByRole(papel, { name })).toBeNull();
    ausente("button", "Abrir cadastro do usuário");
    ausente("button", "Agendar com Bruno");
    ausente("button", "Inativar colaborador");
    abrirAcesso();
    ausente("button", "Salvar cargo");
    ausente("combobox", "Perfil Base");
  });
});
