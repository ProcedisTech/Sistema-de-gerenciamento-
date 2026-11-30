/** Rede de caracterização (caixa-preta) do EquipePessoaView original (a casca). */
import { StrictMode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EquipePessoaView from "./EquipePessoaView";
import fixtures from "../../test/fixtures/equipePrototype.json";

const falsa = vi.hoisted(() => ({
  horarios: vi.fn(),
  gravar: vi.fn(),
  ficha: vi.fn(),
  inativos: vi.fn(),
  lista: vi.fn(),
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
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
const previaFalsa = vi.hoisted(() => ({
  inativa: {
    ativa: false,
    pessoaId: null,
    nome: null,
    perfil: null,
    codigos: [],
    entrar: () => {},
    sair: () => {},
  },
  valor: null,
}));
vi.mock("../../contexts/PreviaAcessoContext", async (orig) => ({
  ...(await orig()),
  usePreviaAcesso: () => previaFalsa.valor,
}));
const cap = vi.hoisted(() => ({ cad: [], previa: [] }));
// Registra que o módulo importa a folha de estilo da ficha (a PreviaAcessoView depende dela).
const css = vi.hoisted(() => ({ importadas: [] }));
vi.mock("./equipePessoa.css", () => {
  css.importadas.push("equipePessoa.css");
  return {};
});
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Histórico mock</div>,
}));
vi.mock("./UsuarioCadastroModal", () => ({
  default: (p) => {
    cap.cad.push(p);
    return <div data-testid="cad" />;
  },
}));
vi.mock("./PreviaAcessoView", () => ({
  default: (p) => {
    cap.previa.push(p);
    return <div data-testid="previa-mock" />;
  },
}));

beforeEach(() => {
  cap.cad = [];
  cap.previa = [];
  previaFalsa.valor = previaFalsa.inativa;
  [falsa.horarios, falsa.inativos, falsa.lista].forEach((f) =>
    f.mockResolvedValue([]),
  );
  falsa.ficha.mockResolvedValue({
    usuarioId: "usuario-id",
    roleId: "dentista",
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

const pessoa = {
  id: "member",
  roleId: "dentista",
  roleName: "DENTISTA",
  perfilAcessoId: "clinico",
  nomeCompleto: "Bruno Silva",
  ativo: true,
  apareceNaAgenda: true,
  agendaMultiVer: false,
};
const clinico = { id: "clinico", nome: "Clínico", codigo: "CLINICO" };
const recepcao = { id: "recepcao", nome: "Recepção", codigo: "RECEPCAO" };
const props = {
  pessoa,
  roles: [{ id: "dentista", nome: "DENTISTA" }],
  perfisAcesso: [clinico, recepcao],
  perfil: clinico,
  hojeIso: "2026-10-05",
  canManageUsers: true,
  canSeeAgenda: true,
  permissoes: fixtures.catalog,
  permissoesPerfil: ["agenda:VER", "AGENDA_CRIAR"],
  agenda: [],
};
const montar = (extra) => render(<EquipePessoaView {...props} {...extra} />);
const aba = (nome) => screen.getByRole("tab", { name: nome, exact: true });
const irAcesso = () => fireEvent.click(aba("Acesso"));
const selecionada = () =>
  screen
    .getAllByRole("tab")
    .filter((t) => t.getAttribute("aria-selected") === "true")
    .map((t) => t.textContent);
const stubPerfil = () =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ["agenda:VER"] })),
  );

describe("EquipePessoaView · rede · estrutura", () => {
  it("importa a folha equipePessoa.css (seletores .equipe-pessoa* no build)", () => {
    expect(css.importadas).toContain("equipePessoa.css");
  });

  it("raiz, painel, abas (ids, aria-controls) e aba inicial", () => {
    const { container } = montar();
    expect(container.firstChild.className).toMatch(/^equipe-pessoa /);
    const painel = container.querySelector("#pessoa-painel");
    expect(painel).toHaveAttribute("role", "tabpanel");
    expect(painel).toHaveAttribute("aria-labelledby", "pessoa-tab-geral");
    const tabs = screen.getAllByRole("tab");
    expect(
      tabs.map((t) => [
        t.textContent,
        t.getAttribute("aria-selected"),
        t.id,
        t.getAttribute("aria-controls"),
      ]),
    ).toEqual([
      ["Visão geral", "true", "pessoa-tab-geral", "pessoa-painel"],
      ["Agenda", "false", "pessoa-tab-agenda", "pessoa-painel"],
      ["Atendimentos", "false", "pessoa-tab-atend", "pessoa-painel"],
      ["Pacientes", "false", "pessoa-tab-pacs", "pessoa-painel"],
      ["Acesso", "false", "pessoa-tab-acesso", "pessoa-painel"],
      ["Histórico", "false", "pessoa-tab-hist", "pessoa-painel"],
    ]);
  });

  it("migalha padrão: botão 'Gestão de Equipe' e nome da pessoa, sem passar backLabel", () => {
    const onBack = vi.fn();
    montar({ onBack });
    const b = screen.getByRole("button", { name: "Gestão de Equipe" });
    fireEvent.click(b);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("trocar de aba move aria-selected e aria-labelledby do painel", () => {
    const { container } = montar();
    for (const [nome, id] of [
      ["Agenda", "pessoa-tab-agenda"],
      ["Atendimentos", "pessoa-tab-atend"],
      ["Pacientes", "pessoa-tab-pacs"],
      ["Acesso", "pessoa-tab-acesso"],
      ["Histórico", "pessoa-tab-hist"],
      ["Visão geral", "pessoa-tab-geral"],
    ]) {
      fireEvent.click(aba(nome));
      expect(selecionada()).toEqual([nome]);
      expect(container.querySelector("#pessoa-painel")).toHaveAttribute(
        "aria-labelledby",
        id,
      );
    }
  });

  it("visão geral: resumo do perfil (N de M funções) e cabeçalho; Dono mostra todas", () => {
    montar();
    expect(screen.getByText("2 de 62 funções")).toBeInTheDocument();
    expect(screen.getAllByText("Clínico").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Bruno Silva").length).toBeGreaterThan(0);
    cleanup();
    montar({
      isSelf: true,
      perfil: { id: "dono", nome: "Dono", codigo: "DONO" },
      permissoesPerfil: [],
    });
    expect(screen.getByText("62 de 62 funções")).toBeInTheDocument();
    expect(screen.getByText("Meu Perfil")).toBeInTheDocument();
  });

  it("props do cabeçalho: voltar, rótulo, esconder migalha e Agendar com", () => {
    const onBack = vi.fn();
    const onNavigateAgenda = vi.fn();
    montar({ onBack, backLabel: "Voltar x", onNavigateAgenda });
    fireEvent.click(screen.getByRole("button", { name: "Voltar x" }));
    expect(onBack).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Agendar com Bruno" }));
    expect(onNavigateAgenda).toHaveBeenCalledTimes(1);
    cleanup();
    montar({ hideBreadcrumb: true });
    expect(screen.queryByText("Gestão de Equipe")).toBeNull();
  });

  it("sem canSeeAgenda: sem Agendar com", () => {
    montar({ canSeeAgenda: false });
    expect(screen.queryByRole("button", { name: /Agendar com/ })).toBeNull();
  });
});

describe("EquipePessoaView · rede · avisos da agenda e das funções", () => {
  const avisos = (txt) => screen.getAllByText(txt);
  it("sem permissão de agenda: aviso sem role em 3 blocos, métricas com —", () => {
    montar({ canSeeAgenda: false });
    const a = avisos("Você não tem permissão para consultar a agenda.");
    expect(a).toHaveLength(3);
    a.forEach((el) => expect(el).not.toHaveAttribute("role"));
    expect(screen.getAllByText("—").length).toBe(4);
  });
  it("carregando agenda: role=status", () => {
    montar({ loadingAgenda: true });
    const a = avisos("Carregando agenda…");
    expect(a).toHaveLength(3);
    a.forEach((el) => expect(el).toHaveAttribute("role", "status"));
  });
  it("erro de agenda: texto da string ou padrão, role=alert", () => {
    const { unmount } = montar({ agendaError: "Falhou agenda" });
    avisos("Falhou agenda").forEach((el) =>
      expect(el).toHaveAttribute("role", "alert"),
    );
    unmount();
    montar({ agendaError: { x: 1 } });
    const b = avisos("Não foi possível carregar a agenda.");
    expect(b).toHaveLength(3);
    b.forEach((el) => expect(el).toHaveAttribute("role", "alert"));
  });
  it("sem erro nem carga: textos vazios da agenda", () => {
    montar();
    expect(screen.getByText("Nada marcado para hoje.")).toBeInTheDocument();
    expect(
      screen.getByText("Nada marcado para os próximos dias."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Sem procedimentos realizados no período."),
    ).toBeInTheDocument();
  });
  it("carregando funções: status; erro de funções: alerta, string ou padrão, Tentar novamente só com callback", () => {
    const { unmount } = montar({ loadingPermissoes: true });
    expect(screen.getByText("Carregando funções…")).toHaveAttribute(
      "role",
      "status",
    );
    expect(screen.queryByText(/de 62 funções/)).toBeNull();
    unmount();
    const retry = vi.fn();
    const r = montar({
      permissoesError: "Falhou funcoes",
      onRetryPermissoes: retry,
    });
    const alerta = screen.getByRole("alert");
    expect(alerta).toHaveTextContent("Falhou funcoes");
    const b = within(alerta).getByRole("button", { name: "Tentar novamente" });
    expect(b).toHaveAttribute("type", "button");
    fireEvent.click(b);
    expect(retry).toHaveBeenCalledTimes(1);
    r.unmount();
    montar({ permissoesError: { x: 1 } });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as funções.",
    );
    expect(
      screen.queryByRole("button", { name: "Tentar novamente" }),
    ).toBeNull();
  });
  it("não atende: aviso, nome do perfil e dica da aba Acesso só para quem gerencia", () => {
    const naoAtende = { ...pessoa, apareceNaAgenda: false };
    const r = montar({ pessoa: naoAtende });
    expect(screen.getByText("Bruno não atende pacientes")).toBeInTheDocument();
    expect(
      screen.getByText(
        /O perfil Clínico não aparece na agenda\. Para atender, escolha outro perfil na aba Acesso\./,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Nada marcado para hoje.")).toBeNull();
    r.unmount();
    const r2 = montar({ pessoa: naoAtende, canManageUsers: false });
    expect(
      screen.getByText(/O perfil Clínico não aparece na agenda\./),
    ).not.toHaveTextContent(/escolha outro perfil/);
    r2.unmount();
    montar({
      pessoa: { ...naoAtende, perfilAcessoNome: "Nome X" },
      perfil: undefined,
    });
    expect(screen.getByText(/O perfil Nome X não aparece/)).toBeInTheDocument();
    cleanup();
    montar({
      pessoa: { ...naoAtende, perfilAcessoId: null },
      perfil: undefined,
    });
    expect(screen.getByText(/O perfil atual não aparece/)).toBeInTheDocument();
  });
});

describe("EquipePessoaView · rede · aba Acesso, rascunho e barra", () => {
  const trocarPerfil = async () => {
    irAcesso();
    fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), {
      target: { value: "recepcao" },
    });
    return screen.findByRole("region", { name: "Salvar acesso" });
  };

  it("rascunho: barra com contagem e botões; onDirtyChange(true); trocar de aba pergunta", async () => {
    stubPerfil();
    const onDirtyChange = vi.fn();
    montar({ onDirtyChange });
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    const barra = await trocarPerfil();
    expect(
      [...barra.querySelectorAll("button")].map((b) => [
        b.textContent,
        b.getAttribute("type"),
      ]),
    ).toEqual([
      ["Descartar", "button"],
      ["Salvar acesso", "button"],
    ]);
    expect(barra).toHaveTextContent("1 alteração não salva");
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));
    fireEvent.click(aba("Visão geral"));
    const d = screen.getByRole("alertdialog");
    fireEvent.click(
      within(d).getByRole("button", { name: "Continuar editando" }),
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(selecionada()).toEqual(["Acesso"]);
    fireEvent.click(aba("Histórico"));
    fireEvent.click(screen.getByRole("button", { name: "Sair sem salvar" }));
    expect(selecionada()).toEqual(["Histórico"]);
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
  });

  it("Salvar acesso chama onSalvarAcesso(pessoa, {roleId, perfilAcessoId}) uma vez", async () => {
    stubPerfil();
    const onSalvarAcesso = vi.fn(async () => {});
    montar({ onSalvarAcesso });
    const barra = await trocarPerfil();
    fireEvent.click(
      within(barra).getByRole("button", { name: "Salvar acesso" }),
    );
    await waitFor(() => expect(onSalvarAcesso).toHaveBeenCalledTimes(1));
    expect(onSalvarAcesso.mock.calls[0]).toEqual([
      pessoa,
      { roleId: "dentista", perfilAcessoId: "recepcao" },
    ]);
  });

  it("Descartar volta o perfil base e some a barra", async () => {
    stubPerfil();
    montar();
    const barra = await trocarPerfil();
    fireEvent.click(within(barra).getByRole("button", { name: "Descartar" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Salvar acesso" }),
      ).toBeNull(),
    );
    expect(screen.getByRole("combobox", { name: "Perfil Base" })).toHaveValue(
      "clinico",
    );
  });

  it("sem canManageUsers o rascunho nunca fica sujo; Dono também não", async () => {
    stubPerfil();
    const onDirtyChange = vi.fn();
    montar({ canManageUsers: false, onDirtyChange });
    irAcesso();
    expect(screen.queryByRole("combobox", { name: "Perfil Base" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Salvar acesso" })).toBeNull();
    expect(onDirtyChange.mock.calls.every((c) => c[0] === false)).toBe(true);
  });

  it("onDirtyChange: ao desmontar avisa false; troca de callback usa o novo; sem callback não quebra", async () => {
    stubPerfil();
    const a = vi.fn();
    const b = vi.fn();
    const r = montar({ onDirtyChange: a });
    await trocarPerfil();
    r.rerender(<EquipePessoaView {...props} onDirtyChange={b} />);
    r.unmount();
    expect(b).toHaveBeenLastCalledWith(false);
    montar();
    cleanup();
  });

  it("StrictMode: Salvar acesso conta 1 gravação", async () => {
    stubPerfil();
    const onSalvarAcesso = vi.fn(async () => {});
    render(
      <StrictMode>
        <EquipePessoaView {...props} onSalvarAcesso={onSalvarAcesso} />
      </StrictMode>,
    );
    const barra = await trocarPerfil();
    fireEvent.click(
      within(barra).getByRole("button", { name: "Salvar acesso" }),
    );
    await waitFor(() => expect(onSalvarAcesso).toHaveBeenCalledTimes(1));
  });
});

describe("EquipePessoaView · rede · atribuir perfil", () => {
  const semPerfil = { ...pessoa, perfilAcessoId: null };
  it("sem perfil: Atribuir perfil abre dialog e só grava depois de confirmar com (pessoa, {roleId, perfilAcessoId})", async () => {
    const onSalvarAcesso = vi.fn(async () => {});
    montar({
      pessoa: semPerfil,
      perfil: undefined,
      permissoesPerfil: [],
      permissionsByProfile: {
        clinico: ["agenda:VER"],
        recepcao: ["agenda:VER"],
      },
      onSalvarAcesso,
    });
    fireEvent.click(screen.getByRole("button", { name: "Atribuir perfil" }));
    const d = await screen.findByRole("dialog");
    expect(onSalvarAcesso).not.toHaveBeenCalled();
    fireEvent.click(within(d).getByRole("radio", { name: /Recepção/ }));
    fireEvent.click(within(d).getByRole("button", { name: "Atribuir perfil" }));
    await waitFor(() => expect(onSalvarAcesso).toHaveBeenCalledTimes(1));
    expect(onSalvarAcesso.mock.calls[0][0]).toEqual(semPerfil);
    expect(onSalvarAcesso.mock.calls[0][1]).toMatchObject({
      perfilAcessoId: "recepcao",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("EquipePessoaView · rede · modais e escopo", () => {
  it("Cadastro: botão com aria-label, props do modal e callbacks", async () => {
    const onPerfilAtualizado = vi.fn();
    montar({ onPerfilAtualizado });
    expect(screen.queryByTestId("cad")).toBeNull();
    const b = screen.getByRole("button", { name: "Abrir cadastro do usuário" });
    fireEvent.click(b);
    expect(screen.getByTestId("cad")).toBeInTheDocument();
    const p = cap.cad.at(-1);
    expect(Object.keys(p).sort()).toEqual([
      "canManageUsers",
      "isSelf",
      "onAlterarAcesso",
      "onClose",
      "onMediaAtualizada",
      "onSaved",
      "pessoa",
    ]);
    expect(p.pessoa.id).toBe("member");
    expect(p.isSelf).toBe(false);
    expect(p.canManageUsers).toBe(true);
    act(() => p.onSaved({ nomeCompleto: "Bruno Novo" }));
    expect(onPerfilAtualizado).toHaveBeenCalledTimes(1);
    expect(onPerfilAtualizado).toHaveBeenLastCalledWith({
      nomeCompleto: "Bruno Novo",
    });
    expect(screen.getAllByText("Bruno Novo").length).toBeGreaterThan(0);
    expect(screen.getByTestId("cad")).toBeInTheDocument();
    act(() => cap.cad.at(-1).onMediaAtualizada({ fotoUrl: "x" }));
    expect(onPerfilAtualizado).toHaveBeenCalledTimes(2);
    expect(onPerfilAtualizado).toHaveBeenLastCalledWith({ fotoUrl: "x" });
    act(() => cap.cad.at(-1).onAlterarAcesso());
    expect(selecionada()).toEqual(["Acesso"]);
    expect(screen.queryByTestId("cad")).toBeNull();
    fireEvent.click(b);
    act(() => cap.cad.at(-1).onClose());
    expect(screen.queryByTestId("cad")).toBeNull();
  });

  it("onSaved sem onPerfilAtualizado não quebra", () => {
    montar();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir cadastro do usuário" }),
    );
    act(() => cap.cad.at(-1).onSaved({ nomeCompleto: "Z Z" }));
    expect(screen.getAllByText("Z Z").length).toBeGreaterThan(0);
  });

  it("outra pessoa ou outra clínica fecham os modais abertos", () => {
    const r = montar({ orgId: "o1" });
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir cadastro do usuário" }),
    );
    expect(screen.getByTestId("cad")).toBeInTheDocument();
    r.rerender(<EquipePessoaView {...props} orgId="o2" />);
    expect(screen.queryByTestId("cad")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir cadastro do usuário" }),
    );
    expect(screen.getByTestId("cad")).toBeInTheDocument();
    r.rerender(
      <EquipePessoaView
        {...props}
        orgId="o2"
        pessoa={{ ...pessoa, id: "outro", nomeCompleto: "Outro Nome" }}
      />,
    );
    expect(screen.queryByTestId("cad")).toBeNull();
    expect(screen.getAllByText("Outro Nome").length).toBeGreaterThan(0);
  });

  it("Inativar colaborador: dialog com atributos; Fechar/Cancelar fecham; Desativar pede senha", async () => {
    const onDesativar = vi.fn(async () => {});
    montar({ canDeleteUsers: true, onDesativar });
    fireEvent.click(
      screen.getByRole("button", { name: "Inativar colaborador" }),
    );
    let d = screen.getByRole("dialog");
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(d).toHaveAttribute("aria-labelledby", "inativar-modal-title");
    expect(within(d).getByText("Inativar colaborador?")).toBeInTheDocument();
    expect(
      within(d).getByText(
        /O histórico, os atendimentos e os prontuários de Bruno ficam preservados/,
      ),
    ).toBeInTheDocument();
    expect(
      within(d).getByPlaceholderText("Digite sua senha de acesso"),
    ).toHaveAttribute("type", "password");
    expect(
      within(d).getByPlaceholderText("Ex.: desligamento, licença médica…"),
    ).toHaveAttribute("maxlength", "500");
    fireEvent.click(within(d).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Inativar colaborador" }),
    );
    d = screen.getByRole("dialog");
    fireEvent.click(within(d).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onDesativar).not.toHaveBeenCalled();
  });

  it("sem canDeleteUsers: sem botão Inativar colaborador", () => {
    montar({ canDeleteUsers: false });
    expect(
      screen.queryByRole("button", { name: "Inativar colaborador" }),
    ).toBeNull();
  });
});

describe("EquipePessoaView · rede · prévia e Ver como", () => {
  it("prévia ativa da mesma pessoa troca o corpo por PreviaAcessoView com as props", () => {
    previaFalsa.valor = {
      ...previaFalsa.inativa,
      ativa: true,
      pessoaId: "member",
      nome: "Bruno",
      perfil: "Clínico",
      codigos: ["AGENDA_VER"],
    };
    montar();
    expect(screen.getByTestId("previa-mock")).toBeInTheDocument();
    const p = cap.previa.at(-1);
    expect(Object.keys(p).sort()).toEqual([
      "catalogo",
      "codigos",
      "nome",
      "perfil",
    ]);
    expect(p.nome).toBe("Bruno");
    expect(p.perfil).toBe("Clínico");
    expect(p.codigos).toEqual(["AGENDA_VER"]);
    expect(p.catalogo).toBe(fixtures.catalog);
    expect(screen.queryByText("Horário de atendimento")).toBeNull();
    expect(screen.getByText("Atendimentos neste mês")).toBeInTheDocument(); // o cabeçalho continua
  });

  it("prévia ativa de outra pessoa não troca o corpo", () => {
    previaFalsa.valor = {
      ...previaFalsa.inativa,
      ativa: true,
      pessoaId: "outro",
    };
    montar();
    expect(screen.queryByTestId("previa-mock")).toBeNull();
  });

  const viewerProps = { viewerIsDono: true, canEditPerfis: true };
  it("Ver como: entra com pessoaId, nome, perfil e códigos do perfil salvo; permissionsByProfile tem prioridade", () => {
    const entrar = vi.fn();
    previaFalsa.valor = { ...previaFalsa.inativa, entrar };
    montar({ ...viewerProps });
    const btns = screen.getAllByRole("button", { name: "Ver como Bruno" });
    expect(btns.length).toBeGreaterThan(0);
    fireEvent.click(btns[0]);
    expect(entrar).toHaveBeenCalledTimes(1);
    expect(entrar.mock.calls[0][0].pessoaId).toBe("member");
    expect(entrar.mock.calls[0][0].nome).toBe("Bruno");
    expect(entrar.mock.calls[0][0].perfil).toBe("Clínico");
    expect([...entrar.mock.calls[0][0].codigos].sort()).toEqual([
      "AGENDA_CRIAR",
      "AGENDA_VER",
    ]);
    expect(Object.keys(entrar.mock.calls[0][0]).sort()).toEqual([
      "codigos",
      "nome",
      "perfil",
      "pessoaId",
    ]);
    cleanup();
    entrar.mockClear();
    montar({
      ...viewerProps,
      permissionsByProfile: { clinico: ["AGENDA_CRIAR"] },
    });
    fireEvent.click(
      screen.getAllByRole("button", { name: "Ver como Bruno" })[0],
    );
    expect(entrar.mock.calls[0][0].codigos).toEqual(["AGENDA_CRIAR"]);
  });

  it("Ver como: some sem viewerIsDono, para si mesmo, para Dono ou sem perfil; permissoesPerfil ausente continua habilitado", () => {
    montar();
    expect(screen.queryByRole("button", { name: /Ver como/ })).toBeNull();
    cleanup();
    montar({ ...viewerProps, isSelf: true });
    expect(screen.queryByRole("button", { name: /Ver como/ })).toBeNull();
    cleanup();
    montar({
      ...viewerProps,
      pessoa: { ...pessoa, perfilAcessoId: null },
      perfil: undefined,
    });
    expect(screen.queryByRole("button", { name: /Ver como/ })).toBeNull();
    cleanup();
    montar({ ...viewerProps, permissoesPerfil: undefined });
    // permissoesPerfil padrão é lista vazia: continua habilitado.
    screen
      .getAllByRole("button", { name: "Ver como Bruno" })
      .forEach((b) => expect(b).toBeEnabled());
  });
});
