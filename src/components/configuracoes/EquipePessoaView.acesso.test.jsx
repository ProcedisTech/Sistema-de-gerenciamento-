import { act, cleanup } from "@testing-library/react";
import { fireEvent, render } from "@testing-library/react";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EquipePessoaView from "./EquipePessoaView";
import fixtures from "../../test/fixtures/equipePrototype.json";

const rotuloFuncao = (codigo) =>
  fixtures.catalog.find((p) => p.codigo === codigo).nome;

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
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Histórico</div>,
}));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => null }));

beforeEach(() => {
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
  [cleanup, vi.clearAllMocks, vi.unstubAllGlobals].forEach((f) => f());
});

const identidade = Object.fromEntries([
  ["id", "member"],
  ["roleId", "dentista"],
  ["roleName", "DENTISTA"],
  ["perfilAcessoId", "clinico"],
]);
const pessoa = { ...identidade, nomeCompleto: "Bruno Silva", ativo: true };
pessoa.apareceNaAgenda = true;
pessoa.agendaMultiVer = false;
const clinico = { id: "clinico", nome: "Clínico", codigo: "CLINICO" };
const props = {
  pessoa,
  roles: [{ id: "dentista", nome: "DENTISTA" }],
  perfisAcesso: [
    clinico,
    { id: "recepcao", nome: "Recepção", codigo: "RECEPCAO" },
  ],
  perfil: clinico,
  hojeIso: "2026-10-05",
  canManageUsers: true,
  canSeeAgenda: true,
  permissoes: fixtures.catalog,
  permissoesPerfil: ["agenda:VER", "AGENDA_CRIAR"],
  agenda: [],
};
const botao = (nome) => screen.getByRole("button", { name: nome });
const semBotao = (nome) => screen.queryByRole("button", { name: nome });
const texto = (t) => screen.getByText(t);
const semTexto = (t) => screen.queryByText(t);
const clicar = (el) => fireEvent.click(el);
const montar = () => render(<EquipePessoaView {...props} />);
const irParaAcesso = () =>
  fireEvent.click(screen.getByRole("tab", { name: "Acesso", exact: true }));

describe("aba Acesso (Onda 5)", () => {
  it.each([
    ["agendaMultiVer", "Ver múltiplas agendas", false],
    ["apareceNaAgenda", "Aparecer na agenda", true],
  ])(
    "Dono liga e desliga %s e cada clique chama equipeApi.update",
    async (campo, rotulo, inicial) => {
      render(
        <EquipePessoaView
          {...props}
          isSelf
          perfil={{ id: "dono", nome: "Dono", codigo: "DONO" }}
          permissoesPerfil={[]}
        />,
      );
      irParaAcesso();
      const gatilho = semBotao("Expandir configurações da agenda");
      if (gatilho) clicar(gatilho);
      const chave = () => screen.getByRole("switch", { name: rotulo });
      expect(chave()).toHaveAttribute("aria-checked", String(inicial));
      let atual = inicial;
      for (const chamada of [1, 2]) {
        atual = !atual;
        clicar(chave());
        await waitFor(() =>
          expect(falsa.gravar).toHaveBeenNthCalledWith(chamada, "member", {
            usuarioId: "usuario-id",
            roleId: "dentista",
            [campo]: atual,
          }),
        );
        await waitFor(() =>
          expect(chave().getAttribute("aria-checked")).toBe(String(atual)),
        );
      }
      expect(falsa.gravar).toHaveBeenCalledTimes(2);
    },
  );

  it("não Dono vê de onde vêm as opções de agenda, sem interruptores", () => {
    const onEditarPerfil = vi.fn();
    const tela = render(
      <EquipePessoaView
        {...props}
        canEditPerfis
        onEditarPerfil={onEditarPerfil}
      />,
    );
    irParaAcesso();
    expect(screen.getByTestId("acesso-agenda-perfil")).toHaveTextContent(
      "vêm do perfil Clínico",
    );
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    clicar(botao("Mudar no perfil"));
    expect(onEditarPerfil).toHaveBeenCalledWith("clinico");
    tela.unmount();
    render(<EquipePessoaView {...props} onEditarPerfil={onEditarPerfil} />);
    irParaAcesso();
    expect(screen.getByTestId("acesso-agenda-perfil")).toHaveTextContent(
      "vêm do perfil Clínico",
    );
    expect(semBotao("Mudar no perfil")).not.toBeInTheDocument();
  });

  it("funções uma a uma só com PERFIL_ACESSO_EDITAR", () => {
    const tela = montar();
    irParaAcesso();
    expect(
      screen.getByRole("combobox", { name: "Perfil Base" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getAllByRole("button", { name: /^Agenda .*liberadas/ })[0],
    );
    expect(
      screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_VER") }),
    ).toBeDisabled();
    tela.unmount();
    render(<EquipePessoaView {...props} canEditPerfis />);
    irParaAcesso();
    fireEvent.click(
      screen.getAllByRole("button", { name: /^Agenda .*liberadas/ })[0],
    );
    expect(
      screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_VER") }),
    ).toBeEnabled();
  });

  it("sem perfil: aviso e Atribuir perfil só grava depois de confirmar", async () => {
    const onSalvarAcesso = vi.fn(async () => {});
    render(
      <EquipePessoaView
        {...props}
        pessoa={{ ...pessoa, perfilAcessoId: null }}
        perfil={undefined}
        permissoesPerfil={[]}
        permissionsByProfile={{
          clinico: ["agenda:VER"],
          recepcao: ["agenda:VER", "AGENDA_CRIAR"],
        }}
        onSalvarAcesso={onSalvarAcesso}
      />,
    );
    expect(texto(/está sem perfil de acesso/)).toBeInTheDocument();
    clicar(botao("Atribuir perfil"));
    const janela = await screen.findByRole("dialog");
    expect(onSalvarAcesso).not.toHaveBeenCalled();
    fireEvent.click(within(janela).getByRole("radio", { name: /Recepção/ }));
    fireEvent.click(
      within(janela).getByRole("button", { name: "Atribuir perfil" }),
    );
    await waitFor(() =>
      expect(onSalvarAcesso).toHaveBeenCalledWith(
        expect.objectContaining({ id: "member" }),
        expect.objectContaining({ perfilAcessoId: "recepcao" }),
      ),
    );
  });

  it("sem perfil e sem canManageUsers: aviso sem botão Atribuir perfil", () => {
    render(
      <EquipePessoaView
        {...props}
        canManageUsers={false}
        pessoa={{ ...pessoa, perfilAcessoId: null }}
        perfil={undefined}
        permissoesPerfil={[]}
      />,
    );
    expect(texto(/está sem perfil de acesso/)).toBeInTheDocument();
    expect(semBotao("Atribuir perfil")).not.toBeInTheDocument();
  });

  it("isSelf sem perfilAcessoId: não mostra o aviso de sem perfil", async () => {
    render(
      <EquipePessoaView
        {...props}
        isSelf
        pessoa={{ ...pessoa, perfilAcessoId: null }}
        perfil={undefined}
        permissoesPerfil={[]}
      />,
    );
    await waitFor(() =>
      expect(screen.getAllByText("Bruno Silva").length).toBeGreaterThan(0),
    );
    await waitFor(() =>
      expect(semTexto(/está sem perfil de acesso/)).not.toBeInTheDocument(),
    );
  });

  it("trocar o perfil mostra a barra com 1 e pede confirmação ao trocar de aba", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ["agenda:VER"] })),
    );
    const onDirtyChange = vi.fn();
    render(<EquipePessoaView {...props} onDirtyChange={onDirtyChange} />);
    irParaAcesso();
    fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), {
      target: { value: "recepcao" },
    });
    const barra = await screen.findByRole("region", { name: "Salvar acesso" });
    expect(within(barra).getByText("1")).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenCalledWith(true);

    fireEvent.click(screen.getByRole("tab", { name: "Visão geral" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    clicar(botao("Continuar editando"));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: "Acesso", exact: true }),
    ).toHaveAttribute("aria-selected", "true");

    fireEvent.click(screen.getByRole("tab", { name: "Visão geral" }));
    clicar(botao("Sair sem salvar"));
    expect(screen.getByRole("tab", { name: "Visão geral" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.queryByRole("region", { name: "Salvar acesso" }),
    ).not.toBeInTheDocument();
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false));
  });

  it("Cargo na Clínica é o primeiro cartão e o menu respeita as funções", () => {
    const { rerender } = montar();
    irParaAcesso();
    expect(
      within(screen.getAllByTestId("acesso-card")[0]).getByRole("heading", {
        level: 4,
      }),
    ).toHaveTextContent("Cargo na Clínica");
    const menu = screen.getByRole("complementary", { name: /O menu de/ });
    expect(within(menu).getByText("Agenda")).toBeInTheDocument();
    expect(
      within(menu).queryByText("Gestão de Equipe"),
    ).not.toBeInTheDocument();
    rerender(
      <EquipePessoaView
        {...props}
        permissoes={fixtures.catalog}
        permissoesPerfil={["agenda:VER", "ACESSO_CONFIGURACOES_VER"]}
      />,
    );
    expect(
      within(
        screen.getByRole("complementary", { name: /O menu de/ }),
      ).queryByText("Gestão de Equipe"),
    ).toBeInTheDocument();
  });
});

describe("aba Acesso: prévia, descartar e Ver como (onda 1)", () => {
  const marcarAgenda = (nome) => {
    fireEvent.click(
      screen.getAllByRole("button", { name: /^Agenda .*liberadas/ })[0],
    );
    return screen.getByRole("checkbox", { name: nome });
  };

  it("rascunho + prévia da mesma pessoa: sem a barra Salvar acesso; ao sair da prévia a barra volta com o rascunho", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ["agenda:VER"] })),
    );
    const { rerender } = montar();
    irParaAcesso();
    fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), {
      target: { value: "recepcao" },
    });
    expect(
      await screen.findByRole("region", { name: "Salvar acesso" }),
    ).toBeInTheDocument();

    previaFalsa.valor = {
      ...previaFalsa.inativa,
      ativa: true,
      pessoaId: "member",
      nome: "Bruno",
      perfil: "Clínico",
      codigos: ["AGENDA_VER"],
    };
    rerender(<EquipePessoaView {...props} />);
    expect(
      screen.queryByRole("combobox", { name: "Perfil Base" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("region", { name: "Salvar acesso" }),
    ).not.toBeInTheDocument();

    previaFalsa.valor = previaFalsa.inativa;
    rerender(<EquipePessoaView {...props} />);
    expect(
      await screen.findByRole("region", { name: "Salvar acesso" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Perfil Base" })).toHaveValue(
      "recepcao",
    );
  });

  it("Descartar antes da resposta do perfil B: a resposta atrasada não volta a sujar nem muda as funções do perfil A", async () => {
    const liberadasDoPerfilB =
      "agenda:VER AGENDA_CRIAR AGENDA_EDITAR AGENDA_CANCELAR".split(" ");
    let responder;
    vi.stubGlobal(
      "fetch",
      vi.fn(
        () =>
          new Promise((r) => {
            responder = r;
          }),
      ),
    );
    montar();
    irParaAcesso();
    fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), {
      target: { value: "recepcao" },
    });
    const barra = await screen.findByRole("region", { name: "Salvar acesso" });
    fireEvent.click(within(barra).getByRole("button", { name: "Descartar" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Salvar acesso" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("combobox", { name: "Perfil Base" })).toHaveValue(
      "clinico",
    );
    await act(async () => {
      responder({
        ok: true,
        json: async () => liberadasDoPerfilB,
      });
    });
    expect(screen.getByRole("combobox", { name: "Perfil Base" })).toHaveValue(
      "clinico",
    );
    expect(marcarAgenda(rotuloFuncao("AGENDA_CRIAR"))).toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_EDITAR") }),
    ).not.toBeChecked();
    expect(
      screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_EXCLUIR") }),
    ).not.toBeChecked();
    expect(
      screen.queryByRole("region", { name: "Salvar acesso" }),
    ).not.toBeInTheDocument();
  });

  it("Ver como com rascunho não salvo entra na prévia só com os códigos salvos", () => {
    const entrar = vi.fn();
    previaFalsa.valor = { ...previaFalsa.inativa, entrar };
    render(<EquipePessoaView {...props} viewerIsDono canEditPerfis />);
    irParaAcesso();
    const extra = marcarAgenda(rotuloFuncao("AGENDA_EDITAR"));
    expect(extra).not.toBeChecked();
    fireEvent.click(extra);
    expect(
      screen.getByRole("checkbox", { name: rotuloFuncao("AGENDA_EDITAR") }),
    ).toBeChecked();
    expect(
      screen.getByRole("region", { name: "Salvar acesso" }),
    ).toBeInTheDocument();
    clicar(botao("Ver como Bruno"));
    expect(entrar).toHaveBeenCalledTimes(1);
    const arg = entrar.mock.calls[0][0];
    expect(arg.pessoaId).toBe("member");
    expect([...arg.codigos].sort()).toEqual(["AGENDA_CRIAR", "AGENDA_VER"]);
    expect(arg.codigos).not.toContain("AGENDA_EDITAR");
  });
});
