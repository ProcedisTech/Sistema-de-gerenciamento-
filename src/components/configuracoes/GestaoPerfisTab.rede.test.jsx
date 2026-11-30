/** Rede de caracterização (caixa-preta) do GestaoPerfisTab original. */
import React, { StrictMode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GestaoPerfisTab } from "./GestaoPerfisTab";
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
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("../../contexts/useToast", () => ({ useToast: () => toast }));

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
  {
    permissaoId: 3,
    codigo: "AGENDA_EXCLUIR",
    nome: "Excluir agendamentos",
    moduloCodigo: "AGENDA",
  },
];
const perfilCst = {
  id: 60,
  codigo: "CST_abc",
  nome: "Secretária da Noite",
  organizacaoSaudeId: "org-1",
};
const perfilRec = {
  id: 61,
  codigo: "CST_rec",
  nome: "Recepção",
  organizacaoSaudeId: "org-1",
};
const mk = () => ({
  perfisAcesso: [perfilCst, perfilRec],
  permissoes: cat,
  usuarios: [],
  fetchHeaders: async () => ({}),
  onReload: vi.fn(),
  onBack: vi.fn(),
  onSaved: vi.fn(),
  onDirtyChange: vi.fn(),
});
let props;
const resp = (body, ok = true) => ({ ok, json: async () => body });
let chamadas;
const setupFetch = ({ getOk = true, post = null } = {}) => {
  chamadas = [];
  const f = vi.fn(async (url, opts = {}) => {
    const m = opts.method || "GET";
    chamadas.push({ m, url, body: opts.body });
    if (m === "GET") return getOk ? resp([1, 2]) : resp({}, false);
    if (m === "POST") return post ? post() : resp({ id: 99, nome: "Novo" });
    return resp({});
  });
  vi.stubGlobal("fetch", f);
  return f;
};
const novo = (extra) =>
  render(<GestaoPerfisTab {...props} canEdit criarNovoNonce={1} {...extra} />);
const editar = (extra) =>
  render(
    <GestaoPerfisTab {...props} canEdit perfilParaAbrir={60} {...extra} />,
  );
const agendaPronta = () =>
  waitFor(() =>
    expect(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Só ver" }),
    ).toBeEnabled(),
  );
const attrs = (el) =>
  Object.fromEntries(
    [...el.attributes]
      .filter((a) => a.name !== "class")
      .map((a) => [a.name, a.value]),
  );

beforeEach(() => {
  props = mk();
  auth.getSession.mockReset();
  auth.signInWithPassword.mockReset();
  equipeApi.list.mockReset();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("GestaoPerfisTab · rede · cabeçalho e migalhas", () => {
  it("novo: migalhas, título e atributos de formulário", () => {
    setupFetch();
    const { container } = novo();
    const form = container.querySelector("form");
    expect(form).toHaveAttribute("novalidate");
    expect(attrs(form)).toEqual({ novalidate: "" });
    const volta = screen.getByRole("button", { name: /Gestão de Equipe/ });
    expect(volta).toHaveAttribute("type", "button");
    expect(volta.querySelector("span")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Perfis de acesso").tagName).toBe("SPAN");
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Novo perfil de acesso",
    );
    expect(screen.getByTestId("perfil-titulo-barra")).toBeInTheDocument();
    expect(screen.queryByText(/Você está editando o perfil/)).toBeNull();
    expect(screen.getByTestId("perfil-coluna-resumo").tagName).toBe("ASIDE");
  });

  it("Gestão de Equipe chama onBack sem argumentos (1x, também em StrictMode)", () => {
    setupFetch();
    render(
      <StrictMode>
        <GestaoPerfisTab {...props} canEdit criarNovoNonce={1} />
      </StrictMode>,
    );
    fireEvent.click(screen.getByRole("button", { name: /Gestão de Equipe/ }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
    expect(props.onBack.mock.calls[0]).toEqual([]);
  });

  it("sem onBack, os botões de voltar não quebram", () => {
    setupFetch();
    novo({ onBack: undefined });
    fireEvent.click(screen.getByRole("button", { name: /Gestão de Equipe/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  });

  it("editar: título com nome e faixa sem colaboradores", async () => {
    setupFetch();
    editar();
    await agendaPronta();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Editar perfil: Secretária da Noite",
    );
    expect(document.body.textContent).toContain("Você está editando o perfil");
    expect(document.body.textContent).toContain(
      "Nenhum colaborador vinculado a este perfil atualmente. Ao salvar você poderá atualizar este perfil ou gerar um novo a partir destas permissões.",
    );
  });
});

describe("GestaoPerfisTab · rede · faixa de edição (membros)", () => {
  const us = (nomes) =>
    nomes.map((n, i) => ({
      id: `u${i}`,
      nomeCompleto: `${n} Sobrenome`,
      perfilAcessoId: 60,
      ativo: true,
    }));
  it("1 colaborador: singular", async () => {
    setupFetch();
    editar({ usuarios: us(["Mariana"]) });
    await agendaPronta();
    expect(document.body.textContent).toMatch(
      /utilizado por 1 colaborador \(Mariana\)/,
    );
    expect(document.body.textContent).toContain(
      "Ao salvar você poderá atualizar as permissões para todos os vinculados ou gerar um novo perfil.",
    );
  });
  it("6 colaboradores: resume em 4 nomes e e mais 2", async () => {
    setupFetch();
    editar({ usuarios: us(["Ana", "Bia", "Cris", "Duda", "Eva", "Fabi"]) });
    await agendaPronta();
    expect(document.body.textContent).toMatch(
      /utilizado por 6 colaboradores \(Ana, Bia, Cris, Duda e mais 2\)/,
    );
  });
});

describe("GestaoPerfisTab · rede · cartão nome, base e atendimento", () => {
  it("campos: atributos e onChange", () => {
    setupFetch();
    novo();
    const nome = screen.getByLabelText("Nome do perfil");
    expect(attrs(nome)).toMatchObject({
      maxlength: "50",
      placeholder: "Ex.: Recepção",
      "aria-label": "Nome do perfil",
    });
    expect(nome).toBeRequired();
    const desc = screen.getByLabelText("Descrição");
    expect(desc.tagName).toBe("TEXTAREA");
    expect(attrs(desc)).toMatchObject({
      rows: "2",
      maxlength: "200",
      placeholder: "Para que serve este perfil? (opcional)",
    });
    fireEvent.change(nome, { target: { value: "Abc" } });
    fireEvent.change(desc, { target: { value: "Dd" } });
    expect(nome).toHaveValue("Abc");
    expect(desc).toHaveValue("Dd");
    expect(screen.getByText("Nome e descrição")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Escolha um nome que a equipe reconheça, como Recepção ou Biomédica.",
      ),
    ).toBeInTheDocument();
  });

  it("seletor de base: radiogroup, rótulos, title e aria-checked; clique troca", async () => {
    setupFetch();
    novo();
    const g = screen.getByRole("radiogroup", { name: "Começar a partir de" });
    const rs = within(g).getAllByRole("radio");
    expect(rs.map((r) => r.textContent)).toEqual([
      "Em branco",
      "Profissional Clínico",
      "Recepção / Secretária",
      "Administrador",
      "Apoio / Auxiliar",
    ]);
    expect(rs[0]).toHaveAttribute("aria-checked", "true");
    expect(rs[0]).not.toHaveAttribute("title");
    expect(rs[1]).toHaveAttribute(
      "title",
      "Atendimento clínico pleno: prontuário, planos, avaliação, termos, procedimentos e agenda própria.",
    );
    expect(rs[2]).toHaveAttribute(
      "title",
      "Operação de recepção: Agenda de todos, cadastro de pacientes, termos assinados, orçamentos e acolhimento.",
    );
    expect(rs[3]).toHaveAttribute(
      "title",
      "Gestão operacional e administrativa completa da clínica, equipe e relatórios.",
    );
    expect(rs[4]).toHaveAttribute(
      "title",
      "Acesso mínimo de consulta para apoio operacional de sala e recepção.",
    );
    rs.forEach((r) => expect(r).toHaveAttribute("type", "button"));
    fireEvent.click(rs[1]);
    await waitFor(() =>
      expect(within(g).getAllByRole("radio")[1]).toHaveAttribute(
        "aria-checked",
        "true",
      ),
    );
  });

  it("editar: sem seletor de base; nome de perfil padrão fixo com aviso e cadeado oculto", async () => {
    setupFetch();
    render(
      <GestaoPerfisTab
        {...props}
        canEdit
        perfisAcesso={[
          {
            id: 30,
            codigo: "SECRETARIA",
            nome: "secretaria 2",
            organizacaoSaudeDonaId: 5,
          },
        ]}
        perfilParaAbrir={30}
      />,
    );
    await agendaPronta();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Editar perfil: Recepção / Secretária",
    );
    expect(
      screen.queryByRole("radiogroup", { name: "Começar a partir de" }),
    ).toBeNull();
    expect(screen.getByLabelText("Nome do perfil")).toBeDisabled();
    const aviso = screen.getByText(
      /Perfis padrão do sistema possuem nome fixo/,
    );
    expect(aviso.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("nome repetido: alerta no cartão e toast ao salvar; salvar não chama a rede de gravação", () => {
    const f = setupFetch();
    novo();
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Recepção" },
    });
    const alerta = screen.getAllByRole("alert")[0];
    expect(alerta).toHaveTextContent(/Já existe um perfil com este nome/);
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error.mock.calls[0][0]).toMatch(/Já existe um perfil/);
    expect(
      f.mock.calls.filter((c) => (c[1]?.method ?? "GET") !== "GET"),
    ).toEqual([]);
  });

  it("atendimento: radiogroup, exemplos e clique", () => {
    setupFetch();
    novo();
    const g = screen.getByRole("radiogroup", { name: "Atendimento na agenda" });
    const [sim, nao] = within(g).getAllByRole("radio");
    expect(sim).toHaveAttribute("aria-checked", "false");
    expect(nao).toHaveAttribute("aria-checked", "true");
    expect(sim).toHaveTextContent(
      "Sim, atende na agenda" + "Ex.: dentista, biomédica, esteticista",
    );
    expect(nao).toHaveTextContent(
      "Não atende" + "Ex.: recepção, administração, sócio",
    );
    expect(sim.querySelector("span")).toHaveAttribute("aria-hidden", "true");
    expect(
      screen.getByText("Quem tiver este perfil atende pacientes?"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Quem atende aparece na agenda e pode ter horários."),
    ).toBeInTheDocument();
    fireEvent.click(sim);
    // Registro: sem nenhuma função marcada, "Sim, atende" não liga (a escolha depende de função de agenda).
    expect(sim).toHaveAttribute("aria-checked", "false");
    expect(nao).toHaveAttribute("aria-checked", "true");
  });
});

describe("GestaoPerfisTab · rede · cartão de funções", () => {
  it("carregando: status; depois some", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => {})),
    );
    editar();
    const s = await screen.findByText("Carregando permissões...");
    expect(s).toHaveAttribute("role", "status");
    expect(
      screen.getByRole("button", { name: "Salvar perfil" }),
    ).toBeDisabled();
  });

  it("erro de carga: alerta e Salvar desabilitado", async () => {
    setupFetch({ getOk: false });
    editar();
    const a = await screen.findByRole("alert");
    expect(a).toHaveTextContent(
      "Não foi possível carregar as permissões. Abra o perfil novamente antes de salvar.",
    );
    expect(
      screen.getByRole("button", { name: "Salvar perfil" }),
    ).toBeDisabled();
  });

  it("busca: input search com aria/placeholder; sem resultado mostra status; Enter não envia", () => {
    setupFetch();
    novo();
    const b = screen.getByRole("searchbox", { name: "Buscar função" });
    expect(attrs(b)).toMatchObject({
      type: "search",
      "aria-label": "Buscar função",
      placeholder: "Buscar função: cancelar, orçamento, senha…",
    });
    fireEvent.change(b, { target: { value: "  zzz " } });
    const s = screen.getByText(/Nenhuma função com/);
    expect(s).toHaveAttribute("role", "status");
    expect(s.textContent).toBe(
      "Nenhuma função com “zzz”. Tente outra palavra, como “agenda” ou “excluir”.",
    );
    const evt = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    b.dispatchEvent(evt);
    expect(evt.defaultPrevented).toBe(true);
    const evt2 = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true,
    });
    screen.getByLabelText("Nome do perfil").dispatchEvent(evt2);
    expect(evt2.defaultPrevented).toBe(false);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("sem canEdit: fieldset desabilitado", () => {
    setupFetch();
    const { container } = render(
      <GestaoPerfisTab {...props} criarNovoNonce={1} />,
    );
    expect(container.querySelector("fieldset")).toBeDisabled();
  });
});

describe("GestaoPerfisTab · rede · barra Salvar", () => {
  it("novo: testids, textos, ícones ocultos, sem Excluir", () => {
    setupFetch();
    novo();
    const barra = screen.getByTestId("perfil-barra-salvar");
    expect(within(barra).getByTestId("perfil-barra-texto")).toBeInTheDocument();
    expect(within(barra).getByTestId("perfil-barra-sep")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(within(barra).getByTestId("perfil-barra-sep").textContent).toBe(
      "· ",
    );
    expect(
      within(barra).getByTestId("perfil-barra-ico-salvar"),
    ).toHaveAttribute("aria-hidden", "true");
    expect(within(barra).queryByTestId("perfil-barra-ico-excluir")).toBeNull();
    expect(
      within(barra).queryByRole("button", { name: "Excluir perfil" }),
    ).toBeNull();
    const salvar = within(barra).getByRole("button", { name: "Salvar perfil" });
    expect(salvar).toHaveAttribute("type", "submit");
    expect(
      within(barra).getByRole("button", { name: "Cancelar" }),
    ).toHaveAttribute("type", "button");
    expect(
      within(barra).getByTestId("perfil-barra-texto").firstElementChild.tagName,
    ).toBe("B");
  });

  it("sem canEdit: sem Salvar perfil e Cancelar chama onBack sem args", () => {
    setupFetch();
    render(<GestaoPerfisTab {...props} criarNovoNonce={1} />);
    expect(screen.queryByRole("button", { name: "Salvar perfil" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onBack).toHaveBeenCalledTimes(1);
    expect(props.onBack.mock.calls[0]).toEqual([]);
  });

  it("editar sem membros: Excluir perfil aparece com ícone oculto; edição existente: Salvar desligado sem alteração", async () => {
    setupFetch();
    editar();
    await agendaPronta();
    const barra = screen.getByTestId("perfil-barra-salvar");
    expect(
      within(barra).getByTestId("perfil-barra-ico-excluir"),
    ).toHaveAttribute("aria-hidden", "true");
    expect(
      within(barra).getByRole("button", { name: "Excluir perfil" }),
    ).toHaveAttribute("type", "button");
    expect(
      within(barra).getByRole("button", { name: "Salvar perfil" }),
    ).toBeDisabled();
    expect(within(barra).getByText(/Nada para salvar/)).toBeInTheDocument();
  });

  it("salvando: texto Salvando... e botões travados", async () => {
    let soltar;
    setupFetch({
      post: () =>
        new Promise((r) => {
          soltar = () => r(resp({ id: 99, nome: "Novo" }));
        }),
    });
    novo();
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Novo" },
    });
    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Só ver" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    const b = await screen.findByRole("button", { name: "Salvando..." });
    expect(b).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancelar" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Gestão de Equipe/ }),
    ).toBeDisabled();
    soltar();
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Salvando..." })).toBeNull(),
    );
  });
});

describe("GestaoPerfisTab · rede · salvar (casca)", () => {
  it("nome vazio em perfil novo: toast e nada de rede de gravação", () => {
    const f = setupFetch();
    novo();
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    expect(toast.error).toHaveBeenCalledWith("Informe o nome do perfil.");
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(
      f.mock.calls.filter((c) => (c[1]?.method ?? "GET") !== "GET"),
    ).toEqual([]);
  });

  it("zero funções: alertdialog com atributos, portal no body, foco, travamento de rolagem", async () => {
    setupFetch();
    novo();
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Vazio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    const d = await screen.findByRole("alertdialog");
    expect(attrs(d)).toEqual({
      "aria-labelledby": "zero-perfil-title",
      role: "alertdialog",
      "aria-modal": "true",
    });
    expect(d.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.getElementById("zero-perfil-title")).toHaveTextContent(
      "Salvar sem nenhuma função?",
    );
    expect(
      within(d).getByText(
        "Quem receber este perfil não vai conseguir entrar em nenhuma área do sistema.",
      ),
    ).toBeInTheDocument();
    expect(d.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(document.activeElement).toBe(
      within(d).getByRole("button", { name: "Voltar e escolher" }),
    );
    expect(
      within(d)
        .getAllByRole("button")
        .map((b) => b.getAttribute("type")),
    ).toEqual(["button", "button"]);
  });

  it("zero funções: clique fora e Escape fecham sem gravar; clique dentro do cartão não fecha", async () => {
    const f = setupFetch();
    novo();
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Vazio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    let d = await screen.findByRole("alertdialog");
    fireEvent.mouseDown(within(d).getByText("Salvar sem nenhuma função?"));
    expect(screen.queryByRole("alertdialog")).not.toBeNull();
    fireEvent.mouseDown(d);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    d = await screen.findByRole("alertdialog");
    fireEvent.keyDown(d, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(document.body.style.overflow).not.toBe("hidden");
    expect(
      f.mock.calls.filter((c) => (c[1]?.method ?? "GET") !== "GET"),
    ).toEqual([]);
  });

  it("zero funções + Salvar assim mesmo: POST uma vez com nome; StrictMode conta 1", async () => {
    const f = setupFetch();
    render(
      <StrictMode>
        <GestaoPerfisTab {...props} canEdit criarNovoNonce={1} />
      </StrictMode>,
    );
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Vazio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    fireEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Salvar assim mesmo",
      }),
    );
    await waitFor(() =>
      expect(chamadas.filter((c) => c.m === "POST")).toHaveLength(1),
    );
    expect(screen.queryByRole("alertdialog")).toBeNull();
    const post = chamadas.find((c) => c.m === "POST");
    expect(post.url).toBe("/api/v1/perfis-acesso");
    expect(JSON.parse(post.body).nome).toBe("Vazio");
    expect(f).toBeDefined();
  });

  it("com funções: novo perfil grava POST e depois PUT das permissões; sem alertdialog", async () => {
    setupFetch();
    novo();
    fireEvent.change(screen.getByLabelText("Nome do perfil"), {
      target: { value: "Novo" },
    });
    fireEvent.click(
      within(
        screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
      ).getByRole("radio", { name: "Só ver" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() =>
      expect(chamadas.map((c) => `${c.m} ${c.url}`)).toEqual([
        "POST /api/v1/perfis-acesso",
        "PUT /api/v1/perfis-acesso/99/permissoes",
      ]),
    );
    expect(JSON.parse(chamadas[1].body)).toEqual(expect.anything());
  });

  it("perfil existente: Salvar abre ModalSalvarPerfil (dialog) com nome do perfil", async () => {
    setupFetch();
    editar({
      usuarios: [
        {
          id: "u1",
          nomeCompleto: "Mariana Lima",
          perfilAcessoId: 60,
          ativo: true,
        },
      ],
    });
    await agendaPronta();
    fireEvent.change(screen.getByLabelText("Descrição"), {
      target: { value: "nova" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar perfil" }));
    const d = await screen.findByRole("dialog");
    expect(
      within(d).getByText("Salvar Alterações do Perfil"),
    ).toBeInTheDocument();
    expect(d).toHaveTextContent("Utilizado por 1 colaborador");
  });

  it("sem canEdit: submit pelo formulário não grava nem abre diálogo", () => {
    const f = setupFetch();
    const { container } = render(
      <GestaoPerfisTab {...props} criarNovoNonce={1} />,
    );
    fireEvent.submit(container.querySelector("form"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(toast.error).not.toHaveBeenCalled();
    expect(f).not.toHaveBeenCalled();
  });
});

describe("GestaoPerfisTab · rede · aviso de desativar visualização", () => {
  const abrir = async () => {
    setupFetch();
    novo();
    fireEvent.click(
      screen.getAllByRole("button", { name: /Escolher funções uma a uma/ })[0],
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
    return screen.getByRole("dialog");
  };

  it("atributos, textos, fundo no body e rolagem travada", async () => {
    const d = await abrir();
    expect(attrs(d)).toEqual({
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "desativar-raiz-title",
    });
    expect(d.parentElement.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe("hidden");
    expect(document.getElementById("desativar-raiz-title")).toHaveTextContent(
      "Desativar visualização em Agenda?",
    );
    expect(
      within(d).getByText("Ação com impacto em outras funções do módulo"),
    ).toBeInTheDocument();
    expect(
      within(d).getByText(
        "Este perfil possui 1 função(ões) ativas que dependem desta visualização:",
      ),
    ).toBeInTheDocument();
    expect(within(d).getByRole("listitem")).toHaveTextContent(
      "✕ Criar agendamentos",
    );
    expect(
      within(d).getByText(
        "Não é possível agir no módulo sem permissão para vê-lo. Ao confirmar, essas funções também serão desmarcadas.",
      ),
    ).toBeInTheDocument();
    const x = within(d).getByRole("button", { name: "Fechar" });
    expect(x).toHaveAttribute("type", "button");
    expect(x.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(d.querySelector("h3 ~ p, h3")).not.toBeNull();
  });

  it("Fechar (X) e clique fora cancelam; clique dentro não", async () => {
    const d = await abrir();
    fireEvent.mouseDown(
      within(d).getByText("Ação com impacto em outras funções do módulo"),
    );
    expect(screen.queryByRole("dialog")).not.toBeNull();
    fireEvent.click(within(d).getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("checkbox", { name: "Ver agenda" })).toBeChecked();
    expect(document.body.style.overflow).not.toBe("hidden");
    const d2 = await (async () => {
      fireEvent.click(screen.getByRole("checkbox", { name: "Ver agenda" }));
      return screen.getByRole("dialog");
    })();
    fireEvent.mouseDown(d2.parentElement);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).toBeChecked();
  });

  it("confirmar desmarca a visualização e a dependente", async () => {
    const d = await abrir();
    fireEvent.click(
      within(d).getByRole("button", { name: "Desativar funções dependentes" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("checkbox", { name: "Ver agenda" }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: "Criar agendamentos" }),
    ).not.toBeChecked();
  });
});

describe("GestaoPerfisTab · rede · aviso de excluir perfil", () => {
  const abrir = async ({ deleteResp, signIn } = {}) => {
    const cham = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url, opts = {}) => {
        if (opts.method === "DELETE") {
          cham.push(`DELETE ${url}`);
          return deleteResp ?? resp({});
        }
        return resp([1, 2]);
      }),
    );
    auth.getSession.mockResolvedValue({
      data: { session: { user: { email: "a@b.com" } } },
    });
    auth.signInWithPassword.mockImplementation(
      signIn ?? (async () => ({ error: null })),
    );
    equipeApi.list.mockResolvedValue({ content: [] });
    editar({ perfisAcesso: [perfilCst] });
    await agendaPronta();
    fireEvent.click(screen.getByRole("button", { name: "Excluir perfil" }));
    const d = await screen.findByRole("alertdialog");
    return { d, cham };
  };

  it("atributos, textos e campo de senha", async () => {
    const { d } = await abrir();
    expect(attrs(d)).toEqual({
      "aria-labelledby": "excluir-perfil-title",
      role: "alertdialog",
      "aria-modal": "true",
    });
    expect(d.parentElement).toBe(document.body);
    expect(document.getElementById("excluir-perfil-title")).toHaveTextContent(
      "Excluir o perfil “Secretária da Noite”?",
    );
    expect(
      within(d).getByText(
        "Ninguém usa este perfil. A exclusão não pode ser desfeita.",
      ),
    ).toBeInTheDocument();
    const campo = within(d).getByLabelText("Sua senha, para confirmar");
    expect(attrs(campo)).toMatchObject({
      id: "excluir-perfil-senha",
      type: "password",
      autocomplete: "off",
      "aria-invalid": "false",
    });
    expect(document.activeElement).toBe(campo);
    expect(
      within(d).getByRole("button", { name: "Excluir perfil" }),
    ).toBeDisabled();
    expect(within(d).getByRole("button", { name: "Cancelar" })).toBeEnabled();
    expect(d.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("Cancelar e clique fora fecham; dentro do cartão não", async () => {
    const { d } = await abrir();
    fireEvent.mouseDown(within(d).getByText("Sua senha, para confirmar"));
    expect(screen.queryByRole("alertdialog")).not.toBeNull();
    fireEvent.click(within(d).getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Excluir perfil" }));
    fireEvent.mouseDown(await screen.findByRole("alertdialog"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("Enter no campo com senha confirma uma vez; sem senha não faz nada", async () => {
    const { d, cham } = await abrir();
    const campo = within(d).getByLabelText("Sua senha, para confirmar");
    fireEvent.keyDown(campo, { key: "Enter" });
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
    fireEvent.change(campo, { target: { value: "certa" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    await waitFor(() =>
      expect(props.onBack).toHaveBeenCalledWith({ semGuarda: true }),
    );
    expect(auth.signInWithPassword).toHaveBeenCalledTimes(1);
    expect(cham).toEqual(["DELETE /api/v1/perfis-acesso/60"]);
  });

  it("excluindo: campo e botões desabilitados, spinner animate-spin", async () => {
    let soltar;
    const { d } = await abrir({
      signIn: () =>
        new Promise((r) => {
          soltar = () => r({ error: null });
        }),
    });
    const campo = within(d).getByLabelText("Sua senha, para confirmar");
    fireEvent.change(campo, { target: { value: "x" } });
    fireEvent.click(within(d).getByRole("button", { name: "Excluir perfil" }));
    await waitFor(() => expect(campo).toBeDisabled());
    expect(within(d).getByRole("button", { name: "Cancelar" })).toBeDisabled();
    const btn = within(d).getByRole("button", { name: "Excluir perfil" });
    expect(btn).toBeDisabled();
    const sp = btn.querySelector("svg");
    expect(sp.getAttribute("class")).toContain("animate-spin");
    expect(sp).toHaveAttribute("aria-hidden", "true"); // padrão do lucide, não vem do componente
    soltar();
    await waitFor(() => expect(props.onBack).toHaveBeenCalled());
  });

  it("erro: alerta com ícone, aria-invalid verdadeiro", async () => {
    const { d } = await abrir({
      signIn: async () => ({ error: { message: "Invalid" } }),
    });
    const campo = within(d).getByLabelText("Sua senha, para confirmar");
    fireEvent.change(campo, { target: { value: "x" } });
    fireEvent.click(within(d).getByRole("button", { name: "Excluir perfil" }));
    const a = await within(d).findByRole("alert");
    expect(a).toHaveTextContent(
      "Senha incorreta. Verifique e tente novamente.",
    );
    expect(a.querySelector("svg")).not.toBeNull();
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(props.onBack).not.toHaveBeenCalled();
  });

  it("Escape fecha e a rolagem volta", async () => {
    const { d } = await abrir();
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(d, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});
