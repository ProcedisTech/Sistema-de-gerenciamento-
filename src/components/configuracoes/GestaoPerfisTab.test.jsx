import React from "react";
import { cleanup, render } from "@testing-library/react";
import { fireEvent, screen } from "@testing-library/react";
import { waitFor, within } from "@testing-library/react";
import { GestaoPerfisTab } from "./GestaoPerfisTab";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { equipeApi } from "../../services/api";
vi.mock("../../services/api", () => ({
  getApiErrorDetail: (e) => e?.body?.detail || "",
  equipeApi: { list: vi.fn() },
}));
const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
}));
vi.mock("../../lib/supabaseClient", () => ({ supabase: { auth } }));

// Só a Agenda: várias linhas antigas procuram um único botão "Só ver" na tela inteira.
const soAgenda = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    nome: "Ver agenda",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: 2,
    codigo: "AGENDA_CRIAR",
    nome: "Criar agendamentos",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: 3,
    codigo: "AGENDA_EXCLUIR",
    nome: "Excluir agendamentos",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: 4,
    codigo: "AGENDA_APARECER",
    nome: "Aparecer na agenda",
    moduloCodigo: "AGENDA",
  },
];
const catVarios = [
  ...soAgenda,
  {
    permissaoId: 5,
    codigo: "PACIENTE_VER",
    nome: "Ver pacientes",
    moduloCodigo: "PACIENTES",
  },
  {
    permissaoId: 6,
    codigo: "PACIENTE_EDITAR",
    nome: "Editar pacientes",
    moduloCodigo: "PACIENTES",
  },
  {
    permissaoId: 7,
    codigo: "PRONTUARIO_VER",
    nome: "Ver prontuário",
    moduloCodigo: "PRONTUARIO",
  },
];
const perfis = [
  { id: 10, codigo: "CST_rec", nome: "Recepção", organizacaoSaudeDonaId: 5 },
  {
    id: 20,
    codigo: "PROFISSIONAL_CLINICO",
    nome: "Profissional",
    organizacaoSaudeId: 5,
  },
  {
    id: 30,
    codigo: "SECRETARIA",
    nome: "secretaria 2",
    organizacaoSaudeDonaId: 5,
  },
  { id: 40, codigo: "SECRETARIA", nome: "Secretaria" },
  {
    id: 60,
    codigo: "CST_abc123",
    nome: "Secretária da Noite",
    organizacaoSaudeId: "org-1",
  },
];
const props = {
  perfisAcesso: perfis,
  permissoes: soAgenda,
  usuarios: [],
  fetchHeaders: async () => ({}),
  onReload: vi.fn(),
  onBack: vi.fn(),
  onSaved: vi.fn(),
  onDirtyChange: vi.fn(),
};
const resp = (body, ok = true) => ({ ok, json: async () => body });
// GET de permissões por perfil, POST devolve o id 99; tudo fica em `chamadas`.
let chamadas = [];
const setupFetch = ({
  perms = { 10: [1, 2], 20: [1, 2, 4], 30: [1, 2], 40: [], 60: [1] },
  putFalha = false,
  getOk = true,
} = {}) => {
  chamadas = [];
  const f = vi.fn(async (url, opts = {}) => {
    const m = opts.method || "GET";
    chamadas.push(`${m} ${url}`);
    if (m === "GET")
      return getOk
        ? resp(perms[url.match(/perfis-acesso\/(\d+)\/permissoes/)?.[1]] ?? [])
        : resp({}, false);
    if (m === "POST") return resp({ id: 99, nome: JSON.parse(opts.body).nome });
    if (putFalha && url.endsWith("/permissoes")) return resp({}, false);
    return resp({});
  });
  vi.stubGlobal("fetch", f);
  return f;
};
const novo = (extra) =>
  render(<GestaoPerfisTab {...props} canEdit criarNovoNonce={1} {...extra} />);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Editor de perfil (casca nova)", () => {
  it("nível sem ações associadas não aparece; a Agenda mantém Ver e editar", () => {
    novo({ permissoes: catVarios });
    const button = (modulo, nivel) =>
      within(
        screen.getByRole("radiogroup", { name: `Nível em ${modulo}` }),
      ).getByRole("radio", { name: nivel });
    const queryButton = (modulo, nivel) =>
      within(
        screen.getByRole("radiogroup", { name: `Nível em ${modulo}` }),
      ).queryByRole("radio", { name: nivel });
    expect(button("Agenda", "Ver e editar")).toBeEnabled();
    expect(button("Pacientes", "Ver e editar")).toBeEnabled();
    expect(queryButton("Pacientes", "Tudo")).toBeNull();
    expect(queryButton("Prontuário", "Ver e editar")).toBeNull();
    expect(queryButton("Prontuário", "Tudo")).toBeNull();
    expect(button("Prontuário", "Sem acesso")).toBeEnabled();
  });

  it('nível real na Agenda não libera função destrutiva; "Sem acesso" limpa as funções do nível e desliga "atende"', () => {
    const f = setupFetch();
    novo();
    const grupo = screen.getByRole("radiogroup", { name: "Nível em Agenda" });
    fireEvent.click(within(grupo).getByRole("radio", { name: "Ver e editar" }));
    fireEvent.click(
      screen.getAllByRole("button", { name: /Escolher funções uma a uma/ })[0],
    );
    expect(screen.getByRole("checkbox", { name: "Ver agenda" })).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Excluir agendamentos" }),
    ).not.toBeChecked();
    expect(screen.getByRole("radio", { name: /Não atende/ })).toBeChecked();
    fireEvent.click(
      screen.getByRole("radio", { name: /Sim, atende na agenda/ }),
    );
    expect(
      screen.getByRole("radio", { name: /Sim, atende na agenda/ }),
    ).toBeChecked();
    fireEvent.click(within(grupo).getByRole("radio", { name: "Sem acesso" }));
    expect(screen.getByRole("radio", { name: /Não atende/ })).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Ver agenda" }),
    ).not.toBeChecked();
    expect(f).not.toHaveBeenCalled();
  });

  it('copia o perfil da clínica: abre como novo "Cópia de Recepção" com as permissões reais, sem listagem', async () => {
    const f = setupFetch();
    render(<GestaoPerfisTab {...props} canEdit perfilParaAbrir="copy:10" />);
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Só ver" })).toBeEnabled(),
    );
    expect(screen.getByLabelText("Nome do perfil")).toHaveValue(
      "Cópia de Recepção",
    );
    expect(screen.queryByText("Perfis da clínica")).not.toBeInTheDocument();
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][0]).toBe("/api/v1/perfis-acesso/10/permissoes");
    expect(f.mock.calls[0][1]?.method ?? "GET").toBe("GET");
  });

  it("sem canEdit: nada muda, sem Salvar, sem rede; Cancelar volta", () => {
    const f = setupFetch();
    render(
      <GestaoPerfisTab {...props} perfilParaAbrir={10} criarNovoNonce={1} />,
    );
    expect(screen.getByLabelText("Nome do perfil")).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Salvar perfil" }),
    ).not.toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });

  it("falha na leitura das permissões: alerta e nenhum Salvar habilitado", async () => {
    setupFetch({ getOk: false });
    render(<GestaoPerfisTab perfilParaAbrir={10} canEdit {...props} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as permissões",
    );
    const botoes = screen.getAllByRole("button", { name: "Salvar perfil" });
    expect(botoes.length).toBeGreaterThan(0);
    botoes.forEach((b) => expect(b).toBeDisabled());
  });

  it("desativar a visualização com dependente: Manter e Escape não mudam nada; sem dependente não pergunta", async () => {
    novo();
    fireEvent.click(
      screen.getAllByRole("button", { name: /Escolher funções uma a uma/ })[0],
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    const d = screen.getByRole("dialog");
    fireEvent.click(
      within(d).getByRole("button", { name: "Manter visualização" }),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Ver agenda" })).toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    const dep = screen.getByRole("dialog");
    fireEvent.keyDown(dep, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Desativar funções dependentes",
      }),
    );
    expect(
      screen.getByRole("checkbox", { name: "Ver agenda" }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).not.toBeChecked();
  });

  it("reutiliza o perfil criado se a gravação das permissões falhar", async () => {
    setupFetch({ putFalha: true });
    novo();
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Novo" },
    });
    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Só ver" }),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Salvar perfil" })[0],
    );
    await waitFor(() =>
      expect(chamadas).toContain("PUT /api/v1/perfis-acesso/99/permissoes"),
    );
    await waitFor(() =>
      expect(
        screen.getAllByRole("button", { name: "Salvar perfil" })[0],
      ).toBeEnabled(),
    );
    fireEvent.click(
      screen.getAllByRole("button", { name: "Salvar perfil" })[0],
    );
    await waitFor(() =>
      expect(chamadas).toContain("PUT /api/v1/perfis-acesso/99"),
    );
    expect(chamadas.filter((c) => c.startsWith("POST"))).toHaveLength(1);
  });

  it("modelo sem permissões: avisa, mantém o rascunho e não deixa salvar", async () => {
    // Só o modelo global (id 40) bloqueia; sem o 30 da clínica, ele é a base Recepção / Secretária.
    setupFetch({ perms: { 40: [] } });
    novo({ perfisAcesso: perfis.filter((p) => p.id !== 30) });
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Meu perfil" },
    });
    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Ver e editar" }),
    );
    await waitFor(() =>
      expect(
        within(
          screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
        ).getByRole("radio", { name: "Só ver" }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      screen.getAllByRole("radio", { name: "Recepção / Secretária" })[0],
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "não tem funções nesta clínica",
    );
    expect(screen.getByLabelText("Nome do perfil")).toHaveValue("Meu perfil");
    fireEvent.click(
      screen.getAllByRole("button", { name: /Escolher funções uma a uma/ })[0],
    );
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).toBeChecked();
    screen
      .getAllByRole("button", { name: "Salvar perfil" })
      .forEach((b) => expect(b).toBeDisabled());
  });

  const basesDeFuncoes = [
    ["Profissional Clínico", true],
    ["Recepção / Secretária", false],
  ];
  it.each(basesDeFuncoes)(
    'aplica as funções da base %s sem trocar nome e descrição; "Em branco" limpa',
    async (base, atende) => {
      setupFetch({ perms: { 20: [1, 2, 4], 30: [1, 2] } });
      novo();
      fireEvent.change(screen.getByLabelText("Nome do perfil"), {
        target: { value: "Meu perfil" },
      });
      fireEvent.change(screen.getByLabelText("Descrição"), {
        target: { value: "Minha descrição" },
      });
      fireEvent.click(screen.getAllByRole("radio", { name: base })[0]);
      await waitFor(() => expect(chamadas.length).toBe(1));
      await agendaSoVerPronto();
      fireEvent.click(
        screen.getAllByRole("button", {
          name: /Escolher funções uma a uma/,
        })[0],
      );
      expect(
        screen.getByRole("checkbox", { name: "Ver agenda" }),
      ).toBeChecked();
      expect(
        screen.getByRole("radio", { name: /Sim, atende na agenda/ }),
      ).toHaveAttribute("aria-checked", String(atende));
      expect(screen.getByLabelText("Nome do perfil")).toHaveValue("Meu perfil");
      expect(screen.getByLabelText("Descrição")).toHaveValue("Minha descrição");
      fireEvent.click(screen.getByRole("radio", { name: "Em branco" }));
      expect(
        screen.getByRole("checkbox", { name: "Ver agenda" }),
      ).not.toBeChecked();
    },
  );
  it("renderiza os níveis em ordem crescente: Sem acesso, Só ver, Ver e editar, Tudo", () => {
    novo();
    const grupo = screen.getByRole("radiogroup", { name: "Nível em Agenda" });
    const buttons = within(grupo).getAllByRole("radio");
    const labels = buttons.map((r) => r.textContent.trim());
    expect(labels).toEqual(["Sem acesso", "Só ver", "Ver e editar", "Tudo"]);
  });

  it("as funções da Agenda aparecem na ordem Ver, Criar, Excluir", () => {
    novo();
    fireEvent.click(
      screen.getAllByRole("button", { name: /Escolher funções uma a uma/ })[0],
    );
    const nomes = ["Ver agenda", "Criar agendamentos", "Excluir agendamentos"];
    const todos = screen.getAllByRole("checkbox");
    const pos = nomes.map((n) =>
      todos.indexOf(screen.getByRole("checkbox", { name: n })),
    );
    expect(pos.every((i) => i >= 0)).toBe(true);
    expect(pos).toEqual([...pos].sort((a, b) => a - b));
  });

  it("perfil padrão aberto para editar: Nome desabilitado com o nome canônico e aviso de nome fixo", async () => {
    setupFetch({});
    render(<GestaoPerfisTab {...props} canEdit perfilParaAbrir={30} />);
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Só ver" })).toBeEnabled(),
    );
    expect(screen.getByLabelText("Nome do perfil")).toBeDisabled();
    expect(screen.getByLabelText("Nome do perfil")).toHaveValue(
      "Recepção / Secretária",
    );
    expect(
      screen.getByText(/Perfis padrão do sistema possuem nome fixo/),
    ).toBeInTheDocument();
  });

  it("perfil personalizado (CST_): Nome habilitado e sem aviso de nome fixo", async () => {
    setupFetch({});
    render(<GestaoPerfisTab {...props} canEdit perfilParaAbrir={60} />);
    await waitFor(() =>
      expect(screen.getByRole("radio", { name: "Só ver" })).toBeEnabled(),
    );
    expect(screen.getByLabelText("Nome do perfil")).toBeEnabled();
    expect(screen.getByLabelText("Nome do perfil")).toHaveValue(
      "Secretária da Noite",
    );
    expect(screen.queryByText(/nome fixo/)).not.toBeInTheDocument();
  });

  it("ao editar, o aviso lista os colaboradores vinculados", async () => {
    setupFetch({});
    render(
      <GestaoPerfisTab
        {...props}
        canEdit
        perfisAcesso={[perfilCst]}
        usuarios={doisUsuarios}
        perfilParaAbrir={60}
      />,
    );
    await agendaSoVerPronto();
    expect(document.body.textContent).toContain("Você está editando o perfil");
    expect(document.body.textContent).toMatch(
      /utilizado por 2 colaboradores \(Mariana, Beatriz\)/,
    );
  });
  it("Salvar em perfil existente abre o modal de governança: criar novo perfil exige nome diferente", async () => {
    setupFetch();
    render(
      <GestaoPerfisTab
        {...props}
        canEdit
        perfisAcesso={[perfilCst]}
        usuarios={doisUsuarios.slice(0, 1)}
        perfilParaAbrir={60}
      />,
    );
    await agendaSoVerPronto();
    // Sem alteração o Salvar fica desligado; muda a descrição para habilitar
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "nova descrição" },
    });
    // Clica em 'Salvar perfil'
    fireEvent.click(
      screen.getAllByRole("button", { name: "Salvar perfil" })[0],
    );
    const d = await screen.findByRole("dialog");
    expect(
      within(d).getByText("Salvar Alterações do Perfil"),
    ).toBeInTheDocument();
    expect(d).toHaveTextContent("Utilizado por 1 colaborador");
    fireEvent.click(within(d).getByText(/Criar um novo perfil/));
    const nome = within(d).getByDisplayValue(
      "Secretária da Noite (Personalizado)",
    );
    fireEvent.change(nome, { target: { value: "Secretária da Noite" } });
    expect(within(d).getByRole("alert")).toHaveTextContent(
      "Já existe um perfil com este nome",
    );
    expect(
      within(d).getByRole("button", { name: /Confirmar e salvar/ }),
    ).toBeDisabled();
    fireEvent.change(nome, { target: { value: "Secretária do Dia" } });
    fireEvent.click(
      within(d).getByRole("button", { name: /Confirmar e salvar/ }),
    );
    await waitFor(() =>
      expect(chamadas.filter((c) => !c.startsWith("GET"))).toEqual([
        "POST /api/v1/perfis-acesso",
        "PUT /api/v1/perfis-acesso/99/permissoes",
      ]),
    );
    expect(chamadas).toHaveLength(3);
  });
});

// ---- Onda 4 (I4a): níveis, grupos, busca, selo, barra Salvar e Excluir perfil ----
const catOnda4 = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    nome: "Ver agenda",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: 2,
    codigo: "AGENDA_CRIAR",
    nome: "Criar agendamentos",
    moduloCodigo: "AGENDA",
    descricao: "Marca horários na agenda",
  },
  {
    permissaoId: 3,
    codigo: "AGENDA_EXCLUIR",
    nome: "Excluir agendamentos",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: 4,
    codigo: "PACIENTE_VER",
    nome: "Ver pacientes",
    moduloCodigo: "PACIENTES",
  },
  {
    permissaoId: 5,
    codigo: "PACIENTE_EDITAR",
    nome: "Editar pacientes",
    moduloCodigo: "PACIENTES",
  },
  {
    permissaoId: 6,
    codigo: "PACIENTE_INATIVAR",
    nome: "Inativar paciente",
    moduloCodigo: "PACIENTES",
  },
  {
    permissaoId: 7,
    codigo: "ACESSO_COLABORADORES_INATIVAR",
    nome: "Inativar colaborador",
    moduloCodigo: "ACESSO",
  },
];
const abrirTodas = () =>
  screen
    .getAllByRole("button", { name: /Escolher funções uma a uma/ })
    .forEach((b) => fireEvent.click(b));
const perfilCst = {
  id: 60,
  codigo: "CST_abc",
  nome: "Secretária da Noite",
  organizacaoSaudeId: "org-1",
};
const doisUsuarios = [
  { id: "u1", nomeCompleto: "Mariana Lima", perfilAcessoId: 60, ativo: true },
  { id: "u2", nomeCompleto: "Beatriz Silva", perfilAcessoId: 60, ativo: true },
];
const agendaSoVerPronto = () =>
  waitFor(() =>
    expect(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Só ver" }),
    ).toBeEnabled(),
  );

describe("Onda 4: níveis, funções e busca", () => {
  it("Tudo só existe quando o módulo tem funções além de editar", () => {
    const cat = [
      {
        permissaoId: 1,
        codigo: "AGENDA_VER",
        nome: "Ver agenda",
        moduloCodigo: "AGENDA",
      },
      {
        permissaoId: 2,
        codigo: "AGENDA_CRIAR",
        nome: "Criar agendamentos",
        moduloCodigo: "AGENDA",
      },
    ];
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={cat}
        canEdit
        criarNovoNonce={1}
      />,
    );
    const labels = within(
      screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
    )
      .getAllByRole("radio")
      .map((r) => r.textContent.trim());
    expect(labels).toEqual(["Sem acesso", "Só ver", "Ver e editar"]);
  });

  it("agrupa as funções em Ver, Fazer e Ações sensíveis", () => {
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        canEdit
        criarNovoNonce={1}
      />,
    );
    abrirTodas();
    const ver = screen.getAllByRole("group", { name: "Ver" })[0];
    const fazer = screen.getAllByRole("group", { name: "Fazer" })[0];
    const sens = screen.getAllByRole("group", { name: "Ações sensíveis" })[0];
    expect(
      within(ver).getByRole("checkbox", { name: "Ver agenda" }),
    ).toBeInTheDocument();
    expect(
      within(fazer).getByRole("checkbox", { name: "Criar agendamentos" }),
    ).toBeInTheDocument();
    expect(
      within(sens).getByRole("checkbox", { name: "Excluir agendamentos" }),
    ).toBeInTheDocument();
    expect(
      within(ver).queryByRole("checkbox", { name: "Excluir agendamentos" }),
    ).not.toBeInTheDocument();
  });

  it('a busca "excluir" mostra só Excluir agendamentos', () => {
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        canEdit
        criarNovoNonce={1}
      />,
    );
    fireEvent.change(screen.getByRole("searchbox", { name: "Buscar função" }), {
      target: { value: "excluir" },
    });
    expect(
      screen.getByRole("checkbox", { name: "Excluir agendamentos" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(
      screen.queryByRole("checkbox", { name: "Criar agendamentos" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("checkbox", { name: "Ver pacientes" }),
    ).not.toBeInTheDocument();
  });

  it("mostra a descrição só quando a função traz o campo", () => {
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        canEdit
        criarNovoNonce={1}
      />,
    );
    abrirTodas();
    expect(screen.getByText("Marca horários na agenda")).toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).toHaveAccessibleDescription("Marca horários na agenda");
    expect(
      screen.getByRole("checkbox", { name: "Ver agenda" }).closest("label"),
    ).toHaveTextContent(/^Ver agenda$/);
    expect(
      screen
        .getByRole("checkbox", { name: "Excluir agendamentos" })
        .closest("label"),
    ).toHaveTextContent(/^Excluir agendamentos$/);
  });

  it('mostra o selo "pede senha" só nas duas funções que pedem senha', () => {
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        canEdit
        criarNovoNonce={1}
      />,
    );
    abrirTodas();
    expect(screen.getAllByText("pede senha")).toHaveLength(2);
    expect(
      screen
        .getByRole("checkbox", { name: "Inativar paciente" })
        .closest("label"),
    ).toHaveTextContent("pede senha");
    expect(
      screen
        .getByRole("checkbox", { name: "Inativar colaborador" })
        .closest("label"),
    ).toHaveTextContent("pede senha");
    expect(
      screen
        .getByRole("checkbox", { name: "Editar pacientes" })
        .closest("label"),
    ).not.toHaveTextContent("pede senha");
  });
});

describe("Onda 4: barra Salvar e aviso ao pai", () => {
  it("conta alterações, mostra para quantas pessoas vale e avisa o pai", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => [1, 2] }),
    );
    const onDirtyChange = vi.fn();
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        perfisAcesso={[perfilCst]}
        usuarios={doisUsuarios}
        onDirtyChange={onDirtyChange}
        canEdit
        perfilParaAbrir={60}
      />,
    );
    await agendaSoVerPronto();
    expect(screen.getByText(/Nada para salvar/)).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    abrirTodas();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Excluir agendamentos" }),
    );
    expect(screen.getByText(/1 alteração não salva/)).toBeInTheDocument();
    expect(screen.getByText(/vale para 2 pessoas/)).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
  });
});

describe("Onda 4: excluir perfil", () => {
  const abrirParaExcluir = async ({
    perfil = perfilCst,
    usuarios = [],
    deleteResp = { ok: true, json: async () => ({}) },
    onBack = vi.fn(),
    onDirtyChange = vi.fn(),
    onReload = props.onReload,
  } = {}) => {
    const chamadas = [];
    const fetchMock = vi.fn(async (url, opts = {}) => {
      if (opts.method === "DELETE") {
        chamadas.push(`DELETE ${url}`);
        return deleteResp;
      }
      return { ok: true, json: async () => [1, 2] };
    });
    vi.stubGlobal("fetch", fetchMock);
    auth.getSession.mockResolvedValue({
      data: { session: { user: { email: "a@b.com" } } },
    });
    auth.signInWithPassword.mockImplementation(async () => {
      chamadas.push("signIn");
      return { error: null };
    });
    equipeApi.list.mockImplementation(async () => {
      chamadas.push("equipe");
      return { content: [] };
    });
    render(
      <GestaoPerfisTab
        {...props}
        canEdit
        perfisAcesso={[perfil]}
        usuarios={usuarios}
        perfilParaAbrir={perfil.id}
        onBack={onBack}
        onDirtyChange={onDirtyChange}
        onReload={onReload}
      />,
    );
    await screen.findByText(/Editar perfil:/);
    await agendaSoVerPronto();
    return { chamadas, onBack, onDirtyChange };
  };
  const confirmarCom = async (senha) => {
    fireEvent.click(screen.getByRole("button", { name: "Excluir perfil" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.change(
      within(dialog).getByLabelText("Sua senha, para confirmar"),
      { target: { value: senha } },
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Excluir perfil" }),
    );
    return dialog;
  };
  beforeEach(() => {
    auth.getSession.mockReset();
    auth.signInWithPassword.mockReset();
    equipeApi.list.mockReset();
  });

  it("senha errada mostra a mensagem e não chama o DELETE", async () => {
    const { chamadas } = await abrirParaExcluir();
    auth.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid" },
    });
    const dialog = await confirmarCom("errada");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Senha incorreta. Verifique e tente novamente.",
    );
    expect(chamadas.filter((c) => c.startsWith("DELETE"))).toEqual([]);
    expect(equipeApi.list).not.toHaveBeenCalled();
  });

  it("sem sessão recusa: mostra que não deu para conferir e não chama o DELETE", async () => {
    const { chamadas } = await abrirParaExcluir();
    auth.getSession.mockResolvedValue({ data: { session: null } });
    const dialog = await confirmarCom("qualquer");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Não foi possível conferir sua senha",
    );
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    expect(chamadas.filter((c) => c.startsWith("DELETE"))).toEqual([]);
  });

  it("senha certa: confere a senha, busca a equipe e só então faz o DELETE", async () => {
    const { chamadas, onBack, onDirtyChange } = await abrirParaExcluir();
    await confirmarCom("certa");
    await waitFor(() =>
      expect(onBack).toHaveBeenCalledWith({ semGuarda: true }),
    );
    expect(chamadas).toEqual([
      "signIn",
      "equipe",
      "DELETE /api/v1/perfis-acesso/60",
    ]);
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it("Esc fecha o diálogo e limpa a senha: ao reabrir, campo vazio e confirmar desligado", async () => {
    await abrirParaExcluir();
    fireEvent.click(screen.getByRole("button", { name: "Excluir perfil" }));
    let dialog = await screen.findByRole("alertdialog");
    const campo = within(dialog).getByLabelText("Sua senha, para confirmar");
    fireEvent.change(campo, { target: { value: "segredo-de-teste" } });
    expect(campo).toHaveValue("segredo-de-teste");
    expect(
      within(dialog).getByRole("button", { name: "Excluir perfil" }),
    ).toBeEnabled();
    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Excluir perfil" }));
    dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByLabelText("Sua senha, para confirmar"),
    ).toHaveValue("");
    expect(
      within(dialog).getByRole("button", { name: "Excluir perfil" }),
    ).toBeDisabled();
  });

  it("depois de excluir com sucesso, na MESMA tela montada, reabrir Excluir vem com senha vazia e confirmar desligado", async () => {
    const { chamadas } = await abrirParaExcluir();
    await confirmarCom("senha-de-teste-A");
    await waitFor(() =>
      expect(chamadas).toContain("DELETE /api/v1/perfis-acesso/60"),
    );
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Excluir perfil" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByLabelText("Sua senha, para confirmar"),
    ).toHaveValue("");
    expect(
      within(dialog).getByRole("button", { name: "Excluir perfil" }),
    ).toBeDisabled();
  });

  it("onReload que rejeita depois de excluir: já saiu da tela (onBack com semGuarda) e avisou que não está sujo", async () => {
    const onReload = vi.fn().mockRejectedValue(new Error("rede"));
    const { chamadas, onBack, onDirtyChange } = await abrirParaExcluir({
      onReload,
    });
    await confirmarCom("certa");
    await waitFor(() => expect(onReload).toHaveBeenCalledTimes(1));
    expect(chamadas).toContain("DELETE /api/v1/perfis-acesso/60");
    expect(onBack).toHaveBeenCalledWith({ semGuarda: true });
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it('lista velha dizia "ninguém usa" mas a equipe nova traz 1 pessoa: avisa e não exclui', async () => {
    const { chamadas } = await abrirParaExcluir();
    equipeApi.list.mockImplementation(async () => ({
      content: [{ id: "u9", perfilAcessoId: 60, ativo: false }],
    }));
    const dialog = await confirmarCom("certa");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "1 pessoa usa este perfil",
    );
    expect(chamadas.filter((c) => c.startsWith("DELETE"))).toEqual([]);
  });

  it("400 do servidor com detail vira mensagem em role=alert", async () => {
    await abrirParaExcluir({
      deleteResp: {
        ok: false,
        json: async () => ({ detail: "Perfil em uso por regra do servidor." }),
      },
    });
    const dialog = await confirmarCom("certa");
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Perfil em uso por regra do servidor.",
    );
  });

  it("perfil padrão não tem botão Excluir (depois de achar o título do editor)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => [1, 2] }),
    );
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        perfisAcesso={[{ ...perfilCst, padrao: true }]}
        canEdit
        perfilParaAbrir={60}
      />,
    );
    await screen.findByText(/Editar perfil:/);
    expect(
      screen.getAllByRole("button", { name: "Salvar perfil" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: "Excluir perfil" }),
    ).not.toBeInTheDocument();
  });

  it("com alguém usando o perfil (ativo ou não) não tem botão Excluir", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => [1, 2] }),
    );
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        perfisAcesso={[perfilCst]}
        usuarios={[{ id: "u1", perfilAcessoId: 60, ativo: false }]}
        canEdit
        perfilParaAbrir={60}
      />,
    );
    await screen.findByText(/Editar perfil:/);
    expect(
      screen.getAllByRole("button", { name: "Salvar perfil" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole("button", { name: "Excluir perfil" }),
    ).not.toBeInTheDocument();
  });

  it("mostra o botão Excluir quando ninguém usa e o perfil não é padrão (sinal positivo)", async () => {
    await abrirParaExcluir();
    expect(
      screen.getByRole("button", { name: "Excluir perfil" }),
    ).toBeInTheDocument();
  });
});

describe("Onda 4: ajustes da auditoria (protótipo v6)", () => {
  it("Salvar fica desligado sem alteração e liga depois de marcar uma função", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => [1, 2] }),
    );
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        perfisAcesso={[perfilCst]}
        canEdit
        perfilParaAbrir={60}
      />,
    );
    await agendaSoVerPronto();
    expect(screen.getByText(/Nada para salvar/)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Salvar perfil" }),
    ).toBeDisabled();
    abrirTodas();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Excluir agendamentos" }),
    );
    expect(screen.getByRole("button", { name: "Salvar perfil" })).toBeEnabled();
  });

  it("perfil novo já pode salvar (como no protótipo)", () => {
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        canEdit
        criarNovoNonce={1}
      />,
    );
    expect(screen.getByText(/Perfil novo/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salvar perfil" })).toBeEnabled();
  });

  it('salvar com 0 funções pede confirmação; "Voltar e escolher" não grava', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 99, nome: "Vazio" }),
    });
    vi.stubGlobal("fetch", fetchMock);
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        canEdit
        criarNovoNonce={1}
      />,
    );
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Vazio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(
      within(dialog).getByText("Salvar sem nenhuma função?"),
    ).toBeInTheDocument();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Voltar e escolher" }),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Salvar assim mesmo",
      }),
    );
    await waitFor(() => expect(fetchMock.mock.calls[0][1].method).toBe("POST"));
  });

  it("o menu desta pessoa fica na marcação e só o resumo empilha em telas estreitas; Cancelar está na barra", () => {
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        canEdit
        criarNovoNonce={1}
      />,
    );
    expect(screen.getByText("O menu desta pessoa")).toBeInTheDocument();
    expect(
      within(screen.getByTestId("perfil-coluna-resumo")).getByTestId(
        "resumo-menu",
      ),
    ).toBeInTheDocument();
    const barra = screen.getByTestId("perfil-barra-salvar");
    expect(
      within(barra).getByRole("button", { name: "Cancelar" }),
    ).toBeInTheDocument();
    expect(
      within(barra).getByRole("button", { name: "Salvar perfil" }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByTestId("perfil-titulo-barra")).queryByRole("button"),
    ).toBeNull();
  });
});

describe("Item 6 (onda 1): barra Salvar, estrutura dos trechos", () => {
  const barra = () => screen.getByTestId("perfil-barra-salvar");
  it('perfil novo: <b> primeiro dentro do texto da barra, depois o resto com "N de M funcoes"; sem trecho de membros', () => {
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        canEdit
        criarNovoNonce={1}
      />,
    );
    const txt = within(barra()).getByTestId("perfil-barra-texto");
    expect(txt).toBeTruthy(); // sinal positivo
    expect(txt.firstElementChild.tagName).toBe("B");
    expect(txt.firstElementChild).toHaveTextContent("Perfil novo");
    const resto = within(txt).getByTestId("perfil-barra-resto");
    expect(resto).toBeTruthy();
    expect(resto).toHaveTextContent(
      /^\s*\u00b7 \d+ de 7 fun\u00e7\u00f5es \u00b7 (atende na agenda|n\u00e3o atende)\s*$/,
    );
    expect(within(txt).queryByTestId("perfil-barra-membros")).toBeNull();
  });

  it('D4: texto da barra sem style inline; separador dentro do resto com "· "; icones de Salvar e Excluir existem e Cancelar nao tem', async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => [1, 2] }),
    );
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        perfisAcesso={[perfilCst]}
        usuarios={[]}
        canEdit
        perfilParaAbrir={perfilCst.id}
      />,
    ); // sem membros: Excluir perfil aparece
    await screen.findByText(/Editar perfil:/);
    await agendaSoVerPronto();
    const txt = within(barra()).getByTestId("perfil-barra-texto");
    expect(txt).toBeTruthy(); // sinal positivo
    expect(txt.hasAttribute("style")).toBe(false); // o inline venceria o flex 0 0 100% do celular
    const resto = within(txt).getByTestId("perfil-barra-resto");
    const sep = within(resto).getByTestId("perfil-barra-sep");
    expect(sep).toBeTruthy();
    expect(sep.textContent).toBe("· ");
    expect(resto).toHaveTextContent(
      /^\s*· \d+ de 7 funções · (atende na agenda|não atende)\s*$/,
    );
    const ico = (nome) =>
      within(barra()).getByRole("button", { name: nome }).querySelector("svg");
    expect(ico("Salvar perfil")).toHaveAttribute(
      "data-testid",
      "perfil-barra-ico-salvar",
    );
    expect(ico("Excluir perfil")).toHaveAttribute(
      "data-testid",
      "perfil-barra-ico-excluir",
    );
    expect(
      within(barra())
        .getByRole("button", { name: "Cancelar" })
        .querySelector("svg"),
    ).toBeNull();
  });

  it('perfil com 2 pessoas: o trecho de membros traz "vale para 2 pessoas" e fica depois do resto, fora dele', async () => {
    render(
      <GestaoPerfisTab
        {...props}
        permissoes={catOnda4}
        perfisAcesso={[perfilCst]}
        usuarios={doisUsuarios}
        canEdit
        perfilParaAbrir={perfilCst.id}
      />,
    );
    await screen.findByText(/Editar perfil:/);
    const txt = within(barra()).getByTestId("perfil-barra-texto");
    const resto = within(txt).getByTestId("perfil-barra-resto");
    const membros = within(txt).getByTestId("perfil-barra-membros");
    expect(membros).toBeTruthy();
    expect(membros).toHaveTextContent("vale para 2 pessoas assim que salvar");
    expect(resto.contains(membros)).toBe(false);
    expect(
      resto.compareDocumentPosition(membros) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(txt.firstElementChild.tagName).toBe("B");
    expect(resto).not.toHaveTextContent("vale para");
  });
});

describe("Onda 2 corretor-final3: Só ver em módulo sem raiz", () => {
  const catCatalogo = [
    ...soAgenda,
    {
      permissaoId: 9,
      codigo: "CLINICA_CATALOGO_CRIAR",
      nome: "Criar serviço",
      moduloCodigo: "CATALOGO",
    },
  ];
  it("Catálogo: Só ver desabilitado com a dica e o clique não marca nada; Agenda segue habilitada", () => {
    novo({ permissoes: catCatalogo });
    const grupo = (nome) =>
      within(screen.getByRole("radiogroup", { name: `Nível em ${nome}` }));
    const soVer = grupo("Catálogo").getByRole("radio", { name: "Só ver" });
    expect(soVer).toBeDisabled();
    expect(soVer).toHaveAttribute(
      "title",
      "O módulo Catálogo não possui nível somente visualização",
    );
    fireEvent.click(soVer);
    expect(
      grupo("Catálogo").getByRole("radio", { name: "Sem acesso" }),
    ).toHaveAttribute("aria-checked", "true");
    expect(
      grupo("Agenda").getByRole("radio", { name: "Só ver" }),
    ).toBeEnabled();
  });
});

describe("Rodada final 4: guarda do salvar no envio direto do formulário", () => {
  const semGravar = async () => {
    await new Promise((r) => setTimeout(r, 60)); // dá tempo de um POST assíncrono aparecer
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(chamadas.filter((c) => !c.startsWith("GET "))).toEqual([]);
  };
  const enviar = () => {
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Meu perfil" },
    });
    fireEvent.submit(screen.getByLabelText("Nome do perfil").closest("form"));
  };
  it("carregando: submit não grava nem abre janela", async () => {
    setupFetch();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    render(<GestaoPerfisTab {...props} canEdit perfilParaAbrir="copy:10" />);
    enviar();
    await semGravar();
  });
  it("erro de carga: submit não grava nem abre janela", async () => {
    setupFetch({ getOk: false });
    render(<GestaoPerfisTab {...props} canEdit perfilParaAbrir="copy:10" />);
    await screen.findByRole("alert");
    enviar();
    await semGravar();
  });
  it("modelo global vazio: submit não grava nem abre janela", async () => {
    setupFetch({ perms: { 40: [] } });
    novo({ perfisAcesso: perfis.filter((p) => p.id !== 30) });
    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Ver e editar" }),
    );
    fireEvent.click(
      screen.getAllByRole("radio", { name: "Recepção / Secretária" })[0],
    );
    await screen.findByRole("alert");
    enviar();
    await semGravar();
  });
});

describe("StrictMode: abrir perfil existente", () => {
  it("a montagem dupla so repete a leitura (GET) das permissoes, sem escrita, e o estado final e o do servidor", async () => {
    const f = setupFetch();
    render(
      <React.StrictMode>
        <GestaoPerfisTab {...props} canEdit perfilParaAbrir={10} />
      </React.StrictMode>,
    );
    await waitFor(() =>
      expect(
        within(
          screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
        ).getByRole("radio", { name: "Só ver" }),
      ).toBeEnabled(),
    );
    await waitFor(() => expect(f).toHaveBeenCalled());
    expect([...new Set(chamadas)]).toEqual([
      "GET /api/v1/perfis-acesso/10/permissoes",
    ]);
    expect(chamadas.length).toBeLessThanOrEqual(2);
    expect(screen.getByRole("radio", { name: "Ver e editar" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});
