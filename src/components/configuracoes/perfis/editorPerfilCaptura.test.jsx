// Testador L12: a casca nova contra o que a captura do ANTIGO gravou (textos, chamadas, callbacks).
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { GestaoPerfisTab } from "../GestaoPerfisTab";
import { equipeApi } from "../../../services/api";
import { profileType } from "./regrasPerfil";

const toasts = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("../../../contexts/useToast.js", () => ({ useToast: () => toasts }));
vi.mock("../../../services/api", () => ({
  getApiErrorDetail: (e) => e?.body?.detail || "",
  equipeApi: { list: vi.fn() },
}));
vi.mock("../../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signInWithPassword: vi.fn(),
}));
vi.mock("../../../lib/supabaseClient", () => ({ supabase: { auth } }));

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
    descricao: "Marcar horário na agenda",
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
    codigo: "PACIENTE_INATIVAR",
    nome: "Inativar paciente",
    moduloCodigo: "PACIENTES",
  },
  {
    permissaoId: 8,
    codigo: "ACESSO_COLABORADORES_INATIVAR",
    nome: "Inativar colaborador",
    moduloCodigo: "ACESSO",
  },
];
const perfis = [
  {
    id: 10,
    codigo: "CST_rec",
    nome: "Recepção",
    descricao: "Atende o balcão",
    organizacaoSaudeDonaId: 5,
  },
  { id: 20, codigo: "PROFISSIONAL_CLINICO", nome: "Profissional" },
  {
    id: 25,
    codigo: "PROFISSIONAL_CLINICO",
    nome: "Prof. da clínica",
    organizacaoSaudeId: 5,
  },
  {
    id: 30,
    codigo: "SECRETARIA",
    nome: "Recepção 2",
    organizacaoSaudeDonaId: 5,
  },
  { id: 40, codigo: "CST_bio", nome: "Biomédica", organizacaoSaudeDonaId: 5 },
];

let log;
let cb;
const resp = (body, ok = true) => ({ ok, json: async () => body });
// permissoes por perfil + respostas dos POST/PUT/DELETE, tudo registrado em `log`.
const instalarFetch = ({
  perms = { 10: [1, 3], 20: [1, 2], 25: [1, 2], 30: [1, 3] },
  falhaPermsPut = false,
  delResp = resp({}),
} = {}) => {
  const f = vi.fn(async (url, opts = {}) => {
    const m = opts.method || "GET";
    log.push(`${m} ${url}${opts.body ? ` ${opts.body}` : ""}`);
    if (m === "GET") {
      const id = url.match(/perfis-acesso\/(\d+)\/permissoes/)?.[1];
      return resp(perms[id] ?? []);
    }
    if (m === "DELETE") return delResp;
    if (url.endsWith("/permissoes"))
      return falhaPermsPut ? resp({}, false) : resp({});
    if (m === "POST")
      return resp({
        id: 99,
        nome: JSON.parse(opts.body).nome,
        descricao: JSON.parse(opts.body).descricao,
      });
    return resp({ id: 10 });
  });
  vi.stubGlobal("fetch", f);
  return f;
};
const montar = (extra = {}) => {
  cb = {
    onReload: vi.fn(() => log.push("onReload")),
    onBack: vi.fn((a) => log.push(`onBack ${JSON.stringify(a ?? null)}`)),
    onSaved: vi.fn(() => log.push("onSaved")),
    onDirtyChange: vi.fn((v) => log.push(`dirty ${v}`)),
    onConsumido: vi.fn(),
  };
  return render(
    <GestaoPerfisTab
      perfisAcesso={perfis}
      permissoes={cat}
      usuarios={[]}
      fetchHeaders={async () => ({ "X-Teste": "1" })}
      onReload={cb.onReload}
      onBack={cb.onBack}
      onSaved={cb.onSaved}
      onDirtyChange={cb.onDirtyChange}
      onPerfilParaAbrirConsumido={cb.onConsumido}
      canEdit
      {...extra}
    />,
  );
};
const pronto = () =>
  waitFor(() =>
    expect(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Só ver" }),
    ).toBeEnabled(),
  );
const abrirClinica = async (extra = {}) => {
  montar({ perfilParaAbrir: 10, ...extra });
  await pronto();
};
const rede = () =>
  log.filter((l) => /^(GET|POST|PUT|DELETE|signIn|equipe)/.test(l));
const texto = () => document.body.textContent;
const salvarBtn = () =>
  screen.getAllByRole("button", { name: "Salvar perfil" })[0];
const abrirTodas = () =>
  screen
    .getAllByRole("button", { name: /Escolher funções uma a uma/ })
    .forEach((b) => fireEvent.click(b));

beforeEach(() => {
  log = [];
  toasts.error.mockReset();
  toasts.success.mockReset();
  auth.getSession.mockReset();
  auth.signInWithPassword.mockReset();
  equipeApi.list.mockReset();
  auth.getSession.mockResolvedValue({
    data: { session: { user: { email: "a@b.com" } } },
  });
  auth.signInWithPassword.mockImplementation(async () => {
    log.push("signIn");
    return { error: null };
  });
  equipeApi.list.mockImplementation(async () => {
    log.push("equipe");
    return { content: [] };
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("estado: novo", () => {
  it("título, bases, rodapé, sem chamadas", () => {
    const f = instalarFetch();
    montar({ criarNovoNonce: 1 });
    expect(
      screen.getByRole("heading", { name: "Novo perfil de acesso" }),
    ).toBeInTheDocument();
    expect(texto()).toContain("Começar a partir de");
    expect(screen.getByText("Em branco")).toBeInTheDocument();
    // Uma base por tipo: com modelo e clínica de mesmo código, fica só o primeiro da lista.
    expect(screen.getAllByText("Profissional Clínico")).toHaveLength(1);
    expect(texto()).not.toContain("Você está editando");
    expect(screen.getByTestId("perfil-barra-salvar")).toHaveTextContent(
      "Perfil novo",
    );
    expect(f).not.toHaveBeenCalled();
    expect(cb.onDirtyChange).toHaveBeenLastCalledWith(false);
  });
  it("sem perfis-base: 5 presets com dica", () => {
    instalarFetch();
    montar({ criarNovoNonce: 1, perfisAcesso: [] });
    for (const n of [
      "Em branco",
      "Profissional Clínico",
      "Recepção / Secretária",
      "Administrador",
      "Apoio / Auxiliar",
    ]) {
      expect(screen.getByText(n)).toBeInTheDocument();
    }
    expect(screen.getByText("Administrador").getAttribute("title")).toMatch(
      /Gestão operacional e administrativa completa/,
    );
  });
  it("base: clique chama GET do perfil 20 (primeiro da lista); só entra o que o GET devolve", async () => {
    instalarFetch();
    montar({ criarNovoNonce: 1 });
    fireEvent.click(screen.getAllByText("Profissional Clínico")[0]);
    await waitFor(() =>
      expect(log).toContain("GET /api/v1/perfis-acesso/20/permissoes"),
    );
    await waitFor(() =>
      expect(cb.onDirtyChange).toHaveBeenLastCalledWith(true),
    );
  });
  it("sem canEdit: nada abre, campos desligados, sem Salvar, sem rede", () => {
    const f = instalarFetch();
    montar({ canEdit: false, perfilParaAbrir: 10, criarNovoNonce: 1 });
    expect(screen.getByLabelText("Nome do perfil")).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: "Salvar perfil" }),
    ).not.toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(cb.onBack).toHaveBeenCalledOnce();
  });
});

describe("estado: editar", () => {
  it("clínica: faixa, rodapé, Salvar desligado, Excluir, 1 GET, perfil consumido", async () => {
    instalarFetch();
    await abrirClinica();
    expect(
      screen.getByRole("heading", { name: "Editar perfil: Recepção" }),
    ).toBeInTheDocument();
    expect(texto()).toContain("Você está editando o perfil");
    expect(texto()).toContain(
      "Nenhum colaborador vinculado a este perfil atualmente.",
    );
    expect(screen.getByTestId("perfil-barra-salvar")).toHaveTextContent(
      "Nada para salvar",
    );
    expect(screen.getByTestId("perfil-barra-salvar")).toHaveTextContent(
      "2 de 7 funções",
    );
    expect(salvarBtn()).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Excluir perfil" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nome do perfil")).toHaveValue("Recepção");
    expect(texto()).toContain("Resumo do perfil");
    expect(texto()).toContain("Não atende na agenda");
    expect(rede()).toEqual(["GET /api/v1/perfis-acesso/10/permissoes"]);
    expect(cb.onConsumido).toHaveBeenCalled();
  });
  it("com membros: faixa lista nomes; sem botão Excluir", async () => {
    instalarFetch();
    const us = Array.from({ length: 6 }, (_, i) => ({
      id: `u${i}`,
      nomeCompleto: `Pessoa${i}`,
      perfilAcessoId: 10,
      ativo: true,
    }));
    await abrirClinica({ usuarios: us });
    expect(texto()).toContain("utilizado por");
    expect(texto()).toContain("6 colaboradores");
    expect(texto()).toContain("e mais 2");
    expect(
      screen.queryByRole("button", { name: "Excluir perfil" }),
    ).not.toBeInTheDocument();
  });
  it("padrão da clínica: título canônico, nome fixo", async () => {
    instalarFetch();
    montar({ perfilParaAbrir: 30 });
    await pronto();
    expect(
      screen.getByRole("heading", {
        name: "Editar perfil: Recepção / Secretária",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nome do perfil")).toBeDisabled();
    expect(texto()).toContain("nome fixo");
    expect(
      screen.getByRole("button", { name: "Excluir perfil" }),
    ).toBeInTheDocument();
  });
  it("global abre como cópia (novo, 'Cópia de ...', sujo)", async () => {
    instalarFetch();
    montar({ perfilParaAbrir: 20 });
    await pronto();
    expect(
      screen.getByRole("heading", { name: "Novo perfil de acesso" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Nome do perfil")).toHaveValue(
      "Cópia de Profissional",
    );
    expect(rede()).toEqual(["GET /api/v1/perfis-acesso/20/permissoes"]);
    expect(cb.onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(texto()).toMatch(/alterações? não salvas?/);
  });
  it("copy:10 abre como novo, 'Cópia de Recepção'", async () => {
    instalarFetch();
    montar({ perfilParaAbrir: "copy:10" });
    await pronto();
    expect(screen.getByLabelText("Nome do perfil")).toHaveValue(
      "Cópia de Recepção",
    );
    expect(rede()).toEqual(["GET /api/v1/perfis-acesso/10/permissoes"]);
  });
  it("modelo global sem permissões: alerta e Salvar desligado", async () => {
    instalarFetch({ perms: { 20: [] } });
    montar({ perfilParaAbrir: 20 });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "não tem funções nesta clínica",
    );
    expect(salvarBtn()).toBeDisabled();
    expect(toasts.error).not.toHaveBeenCalled();
  });
  it("id inexistente: nada abre; Dono: consome sem abrir", async () => {
    const f = instalarFetch();
    montar({ perfilParaAbrir: 777 });
    expect(
      screen.getByRole("heading", { name: "Novo perfil de acesso" }),
    ).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
    expect(cb.onConsumido).not.toHaveBeenCalled();
    cleanup();
    montar({
      perfilParaAbrir: 1,
      perfisAcesso: [{ id: 1, codigo: "DONO", nome: "Dono" }],
    });
    expect(
      screen.getByRole("heading", { name: "Novo perfil de acesso" }),
    ).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
    await waitFor(() => expect(cb.onConsumido).toHaveBeenCalled());
  });
});

describe("estado: carregando e erro", () => {
  it("carregando: status e campos desligados", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    montar({ perfilParaAbrir: 10 });
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Carregando permissões...",
    );
    expect(document.querySelector("fieldset")).toBeDisabled();
  });
  it.each([
    [
      "http 500",
      () => vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }),
    ],
    ["rede", () => vi.fn().mockRejectedValue(new Error("x"))],
    [
      "formato inválido",
      () => vi.fn().mockResolvedValue(resp({ nao: "lista" })),
    ],
  ])("erro %s: alerta, toast, Salvar desligado", async (_n, mk) => {
    vi.stubGlobal("fetch", mk());
    montar({ perfilParaAbrir: 10 });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível carregar as permissões. Abra o perfil novamente antes de salvar.",
    );
    expect(toasts.error).toHaveBeenCalledWith(
      "Erro ao buscar permissões do perfil. Tente abrir o perfil novamente.",
    );
    screen
      .getAllByRole("button", { name: "Salvar perfil" })
      .forEach((b) => expect(b).toBeDisabled());
  });
});

describe("estado: módulos, funções, busca", () => {
  it("todo marcado e parcial (resumos e grupos)", async () => {
    instalarFetch({ perms: { 10: [1, 2, 3, 4, 5, 6] } });
    await abrirClinica();
    expect(texto()).toContain("3 de 3 funções");
    expect(texto()).toContain("3 de 3 funções");
    cleanup();
    instalarFetch();
    await abrirClinica();
    expect(texto()).toContain("Personalizado");
    expect(texto()).toContain("Nada liberado");
    abrirTodas();
    for (const g of ["Ver", "Fazer", "Ações sensíveis"])
      expect(screen.getAllByText(g).length).toBeGreaterThan(0);
    expect(screen.getByRole("checkbox", { name: "Ver agenda" })).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Excluir agendamentos" }),
    ).toBeChecked();
    expect(screen.getByText("Marcar horário na agenda")).toBeInTheDocument();
  });
  it("nenhuma função: tudo 'Nada liberado'", async () => {
    instalarFetch({ perms: { 10: [] } });
    await abrirClinica();
    expect(screen.getAllByText("Nada liberado")).toHaveLength(3);
  });
  it("busca: sem resultado mostra a mensagem; com resultado abre o módulo", async () => {
    instalarFetch();
    montar({ criarNovoNonce: 1 });
    fireEvent.change(screen.getByLabelText("Buscar função"), {
      target: { value: "xyzzy" },
    });
    expect(texto()).toContain("Nenhuma função com “xyzzy”");
    fireEvent.change(screen.getByLabelText("Buscar função"), {
      target: { value: "criar ag" },
    });
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).toBeInTheDocument();
  });
  it("AVISO 'liga junto': função de Fazer/Ações sensíveis desmarcada a raiz mostra 'liga junto: Ver agenda'", async () => {
    instalarFetch({ perms: { 10: [3] } });
    await abrirClinica();
    abrirTodas();
    expect(texto()).toContain("liga junto: Ver agenda");
  });
  it("AVISO 'liga junto': não aparece com a raiz marcada", async () => {
    instalarFetch();
    await abrirClinica();
    abrirTodas();
    expect(texto()).not.toContain("liga junto");
  });
  it("marcar 'atende' liga Ver agenda junto", async () => {
    instalarFetch({ perms: { 10: [] } });
    await abrirClinica();
    fireEvent.click(
      screen.getByRole("radio", { name: /Sim, atende na agenda/ }),
    );
    abrirTodas();
    expect(screen.getByRole("checkbox", { name: "Ver agenda" })).toBeChecked();
  });
  it("desativar a raiz com dependente abre diálogo; confirmar desmarca tudo", async () => {
    instalarFetch();
    await abrirClinica();
    abrirTodas();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    const d = screen.getByRole("dialog");
    expect(
      within(d).getByRole("heading", {
        name: /Desativar visualização em Agenda\?/,
      }),
    ).toBeInTheDocument();
    expect(within(d).getByText(/Excluir agendamentos/)).toBeInTheDocument();
    fireEvent.click(
      within(d).getByRole("button", { name: "Desativar funções dependentes" }),
    );
    expect(
      screen.getByRole("checkbox", { name: "Ver agenda" }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Excluir agendamentos" }),
    ).not.toBeChecked();
  });
});

describe("estado: textos proibidos e selo", () => {
  it("'Recepcionista' não aparece em nenhum estado; 'pede senha' só nas 2 sensíveis", async () => {
    instalarFetch();
    montar({ criarNovoNonce: 1 });
    abrirTodas();
    expect(texto()).not.toMatch(/recepcionista/i);
    expect(screen.getAllByText("pede senha")).toHaveLength(2);
    for (const nome of ["Inativar paciente", "Inativar colaborador"]) {
      expect(screen.getByText(nome).parentElement).toHaveTextContent(
        "pede senha",
      );
    }
    expect(screen.getByText("Ver agenda").parentElement).not.toHaveTextContent(
      "pede senha",
    );
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Novo" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    expect(document.body.innerHTML).not.toMatch(/recepcionista/i);
  });
});

describe("estado: salvar e nome repetido", () => {
  it("novo: nome vazio avisa; nome repetido avisa em alerta e no clique, sem rede", () => {
    const f = instalarFetch();
    montar({ criarNovoNonce: 1 });
    fireEvent.click(salvarBtn());
    expect(toasts.error).toHaveBeenCalledWith("Informe o nome do perfil.");
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "biomédica" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Já existe um perfil com este nome nesta clínica.",
    );
    fireEvent.click(salvarBtn());
    expect(toasts.error).toHaveBeenLastCalledWith(
      "Já existe um perfil com este nome nesta clínica.",
    );
    expect(f).not.toHaveBeenCalled();
  });
  it("novo, erro do servidor com detalhe e sem detalhe", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({ detail: "Já existe (servidor)" }),
      }),
    );
    montar({ criarNovoNonce: 1 });
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Nova X" },
    });
    abrirTodas();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    fireEvent.click(salvarBtn());
    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith("Já existe (servidor)"),
    );
    cleanup();
    toasts.error.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }),
    );
    montar({ criarNovoNonce: 1 });
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Nova Y" },
    });
    abrirTodas();
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    fireEvent.click(salvarBtn());
    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith("Erro ao criar perfil."),
    );
  });
  it("sem nenhuma função: modal de zero (alertdialog), Esc fecha, Voltar, Salvar assim mesmo", async () => {
    instalarFetch();
    montar({ criarNovoNonce: 1 });
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Sem funções" },
    });
    fireEvent.click(salvarBtn());
    let d = await screen.findByRole("alertdialog");
    expect(
      within(d).getByText("Salvar sem nenhuma função?"),
    ).toBeInTheDocument();
    expect(rede()).toEqual([]);
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    fireEvent.click(salvarBtn());
    d = await screen.findByRole("alertdialog");
    fireEvent.click(
      within(d).getByRole("button", { name: "Voltar e escolher" }),
    );
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    fireEvent.click(salvarBtn());
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Salvar assim mesmo",
      }),
    );
    await waitFor(() => expect(cb.onBack).toHaveBeenCalled());
    expect(log.filter((l) => /^(POST|PUT)/.test(l))).toEqual([
      'POST /api/v1/perfis-acesso {"nome":"Sem funções","descricao":""}',
      "PUT /api/v1/perfis-acesso/99/permissoes []",
    ]);
    expect(toasts.success).toHaveBeenCalledWith(
      "Novo perfil criado com sucesso!",
    );
    expect(
      log
        .filter((l) => !/^(GET|POST|PUT|DELETE|signIn|equipe)/.test(l))
        .slice(-4),
    ).toEqual([
      "onReload",
      "onSaved",
      "dirty false",
      'onBack {"semGuarda":true}',
    ]);
  });
  it("modal salvar: existente (PUT, PUT, toast, callbacks na ordem)", async () => {
    instalarFetch();
    await abrirClinica();
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "Atende balcão e telefone" },
    });
    expect(texto()).toContain("1 alteração não salva");
    fireEvent.click(salvarBtn());
    const d = await screen.findByRole("dialog");
    expect(
      within(d).getByText("Salvar Alterações do Perfil"),
    ).toBeInTheDocument();
    expect(rede()).toEqual(["GET /api/v1/perfis-acesso/10/permissoes"]);
    fireEvent.click(
      within(d).getByRole("button", { name: /Confirmar e salvar/ }),
    );
    await waitFor(() => expect(cb.onBack).toHaveBeenCalled());
    expect(log.filter((l) => /^PUT/.test(l))).toEqual([
      'PUT /api/v1/perfis-acesso/10 {"nome":"Recepção (Personalizado)","descricao":"Atende balcão e telefone"}',
      "PUT /api/v1/perfis-acesso/10/permissoes [1,3]",
    ]);
    expect(toasts.success).toHaveBeenCalledWith(
      "Perfil atualizado com sucesso!",
    );
    expect(
      log
        .filter((l) => !/^(GET|POST|PUT|DELETE|signIn|equipe)/.test(l))
        .slice(-4),
    ).toEqual([
      "onReload",
      "onSaved",
      "dirty false",
      'onBack {"semGuarda":true}',
    ]);
  });
  it("modal salvar: opção novo (sugestão, repetido bloqueia, POST+PUT no 99)", async () => {
    instalarFetch();
    await abrirClinica();
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "x" },
    });
    fireEvent.click(salvarBtn());
    const d = await screen.findByRole("dialog");
    fireEvent.click(within(d).getByText(/Criar um novo perfil/));
    const nome = within(d).getByDisplayValue("Recepção (Personalizado)");
    fireEvent.change(nome, { target: { value: "Biomédica" } });
    expect(within(d).getByRole("alert")).toHaveTextContent(
      "Já existe um perfil com este nome nesta clínica.",
    );
    expect(
      within(d).getByRole("button", { name: /Confirmar e salvar/ }),
    ).toBeDisabled();
    fireEvent.change(nome, { target: { value: "Recepção Avançada" } });
    fireEvent.click(
      within(d).getByRole("button", { name: /Confirmar e salvar/ }),
    );
    await waitFor(() => expect(cb.onBack).toHaveBeenCalled());
    expect(log.filter((l) => /^(POST|PUT)/.test(l))).toEqual([
      'POST /api/v1/perfis-acesso {"nome":"Recepção Avançada","descricao":"x"}',
      "PUT /api/v1/perfis-acesso/99/permissoes [1,3]",
    ]);
    expect(toasts.success).toHaveBeenCalledWith(
      "Novo perfil criado com sucesso!",
    );
  });
  it("modal salvar: padrão da clínica bloqueia 'atualizar'", async () => {
    instalarFetch();
    montar({ perfilParaAbrir: 30 });
    await pronto();
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "x" },
    });
    fireEvent.click(salvarBtn());
    const d = await screen.findByRole("dialog");
    expect(d).toHaveTextContent("Bloqueado");
  });
  it("modal salvar: permissões falham -> toast, modal fecha, onReload, sem onSaved/onBack", async () => {
    instalarFetch({ falhaPermsPut: true });
    await abrirClinica();
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "x" },
    });
    fireEvent.click(salvarBtn());
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: /Confirmar e salvar/,
      }),
    );
    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith(
        "Perfil salvo, mas houve erro ao atribuir permissões.",
      ),
    );
    expect(cb.onReload).toHaveBeenCalled();
    expect(cb.onSaved).not.toHaveBeenCalled();
    expect(cb.onBack).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
  it("modal salvar: erro do servidor no PUT mantém modal e sem onBack; rede", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url, o = {}) =>
        (o.method || "GET") === "GET"
          ? resp([1, 3])
          : {
              ok: false,
              json: async () => ({ detail: "Perfil bloqueado pelo servidor" }),
            },
      ),
    );
    await abrirClinica();
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "x" },
    });
    fireEvent.click(salvarBtn());
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: /Confirmar e salvar/,
      }),
    );
    await waitFor(() =>
      expect(toasts.error).toHaveBeenCalledWith(
        "Perfil bloqueado pelo servidor",
      ),
    );
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(cb.onBack).not.toHaveBeenCalled();
  });
  it("REGRESSÃO: depois de criar e falhar nas permissões, salvar de novo reaproveita o perfil criado (PUT no 99), sem POST duplicado", async () => {
    const mock = vi
      .fn()
      .mockResolvedValueOnce(resp({ id: 99, nome: "Novo" }))
      .mockResolvedValueOnce(resp({}, false))
      .mockResolvedValueOnce(resp({ id: 99, nome: "Novo" }))
      .mockResolvedValueOnce(resp({}));
    vi.stubGlobal("fetch", mock);
    montar({ criarNovoNonce: 1 });
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Novo" },
    });
    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Só ver" }),
    );
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() => expect(mock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(salvarBtn()).toBeEnabled());
    fireEvent.submit(document.querySelector("form"));
    await waitFor(() => expect(mock).toHaveBeenCalledTimes(4));
    expect(mock.mock.calls[0][1].method).toBe("POST");
    expect(mock.mock.calls[2][1].method).toBe("PUT");
    expect(mock.mock.calls[2][0]).toBe("/api/v1/perfis-acesso/99");
  });
});

describe("estado: excluir", () => {
  const clicarExcluir = () =>
    fireEvent.click(screen.getByRole("button", { name: "Excluir perfil" }));
  const confirmar = async (senha) => {
    clicarExcluir();
    const d = await screen.findByRole("alertdialog");
    fireEvent.change(within(d).getByLabelText("Sua senha, para confirmar"), {
      target: { value: senha },
    });
    fireEvent.click(within(d).getByRole("button", { name: "Excluir perfil" }));
    return d;
  };
  it("sem uso: modal é alertdialog, confirmar desligado sem senha, ordem senha > equipe > DELETE, callbacks", async () => {
    instalarFetch();
    await abrirClinica();
    clicarExcluir();
    const d = await screen.findByRole("alertdialog");
    expect(
      within(d).getByRole("button", { name: "Excluir perfil" }),
    ).toBeDisabled();
    fireEvent.click(within(d).getByRole("button", { name: "Cancelar" }));
    await confirmar("certa");
    await waitFor(() =>
      expect(cb.onBack).toHaveBeenCalledWith({ semGuarda: true }),
    );
    expect(rede().slice(1, 4)).toEqual([
      "signIn",
      "equipe",
      "DELETE /api/v1/perfis-acesso/10",
    ]);
    expect(toasts.success).toHaveBeenCalledWith("Perfil excluído.");
    expect(cb.onDirtyChange).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(cb.onReload).toHaveBeenCalled());
  });
  it("senha errada, sessão indisponível", async () => {
    instalarFetch();
    await abrirClinica();
    auth.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid" },
    });
    let d = await confirmar("errada");
    expect(await within(d).findByRole("alert")).toHaveTextContent(
      "Senha incorreta. Verifique e tente novamente.",
    );
    expect(equipeApi.list).not.toHaveBeenCalled();
    cleanup();
    instalarFetch();
    await abrirClinica();
    auth.getSession.mockResolvedValue({ data: { session: null } });
    d = await confirmar("x");
    expect(await within(d).findByRole("alert")).toHaveTextContent(
      "Não foi possível conferir sua senha",
    );
    expect(log.filter((l) => l.startsWith("DELETE"))).toEqual([]);
  });
  it.each([
    [1, "1 pessoa usa este perfil. Troque o perfil dela antes de excluir."],
    [2, "2 pessoas usam este perfil. Troque o perfil delas antes de excluir."],
  ])("com uso no servidor (%i): mensagem, sem DELETE", async (n, msg) => {
    instalarFetch();
    await abrirClinica();
    equipeApi.list.mockResolvedValue(
      n === 1
        ? [{ id: "u", perfilAcessoId: 10 }]
        : {
            content: [
              { id: "a", perfilAcessoId: 10 },
              { id: "b", perfilAcessoId: 10 },
            ],
          },
    );
    const d = await confirmar("x");
    expect(await within(d).findByRole("alert")).toHaveTextContent(msg);
    expect(log.filter((l) => l.startsWith("DELETE"))).toEqual([]);
  });
  it("DELETE recusado mostra o detalhe e não sai", async () => {
    instalarFetch({
      delResp: { ok: false, json: async () => ({ detail: "Não pode" }) },
    });
    await abrirClinica();
    const d = await confirmar("x");
    expect(await within(d).findByRole("alert")).toHaveTextContent("Não pode");
    expect(cb.onBack).not.toHaveBeenCalled();
  });
  it("Esc fecha e limpa a senha", async () => {
    instalarFetch();
    await abrirClinica();
    clicarExcluir();
    let d = await screen.findByRole("alertdialog");
    fireEvent.change(within(d).getByLabelText("Sua senha, para confirmar"), {
      target: { value: "seg" },
    });
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    clicarExcluir();
    d = await screen.findByRole("alertdialog");
    expect(within(d).getByLabelText("Sua senha, para confirmar")).toHaveValue(
      "",
    );
  });
  it("sem botão: com uso (ativo) e só inativo; com botão: padrão da clínica", async () => {
    instalarFetch();
    await abrirClinica({
      usuarios: [{ id: "u", perfilAcessoId: 10, ativo: true }],
    });
    expect(
      screen.queryByRole("button", { name: "Excluir perfil" }),
    ).not.toBeInTheDocument();
    cleanup();
    await abrirClinica({
      usuarios: [{ id: "u", perfilAcessoId: 10, ativo: false }],
    });
    expect(
      screen.queryByRole("button", { name: "Excluir perfil" }),
    ).not.toBeInTheDocument();
  });
  it("perfil com padrao:true não tem Excluir", async () => {
    instalarFetch();
    montar({
      perfilParaAbrir: 10,
      perfisAcesso: [{ ...perfis[0], padrao: true }],
    });
    await pronto();
    expect(
      screen.queryByRole("button", { name: "Excluir perfil" }),
    ).not.toBeInTheDocument();
  });
});

describe("contrato: base canônica, tipo, classes", () => {
  it("botão de base mostra o nome canônico do padrão, não o do dado", () => {
    instalarFetch();
    montar({
      criarNovoNonce: 1,
      perfisAcesso: [
        { id: 20, codigo: "PROFISSIONAL_CLINICO", nome: "Nome do servidor" },
      ],
    });
    const grupo = screen.getByRole("radiogroup", {
      name: "Começar a partir de",
    });
    expect(
      within(grupo).getByRole("radio", { name: "Profissional Clínico" }),
    ).toBeInTheDocument();
    expect(within(grupo).queryByText("Nome do servidor")).toBeNull();
  });
  it("profileType reconhece clínica por organizacaoSaudeId ou organizacaoSaudeDonaId", () => {
    expect(profileType({ organizacaoSaudeId: 5 })).toBe("cli");
    expect(profileType({ organizacaoSaudeDonaId: 5 })).toBe("cli");
    expect(profileType({})).toBe("tpl");
  });
});
