// Aba Acesso: o que a pessoa vê e o que sai ao clicar, igual ao último commit (conferido rodando o commit).
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import EquipePessoaView from "./EquipePessoaView";
import fixtures from "../../test/fixtures/equipePrototype.json";

const api = vi.hoisted(() => ({
  buscar: vi.fn(),
  update: vi.fn(),
  get: vi.fn(),
  inativos: vi.fn(),
  list: vi.fn(),
}));
vi.mock("../../services/api", () => ({
  disponibilidadeApi: { buscar: api.buscar, atualizar: vi.fn() },
  equipeApi: { update: api.update, get: api.get },
  pacientesApi: {
    inativos: api.inativos,
    listInativos: api.inativos,
    list: api.list,
    get: api.get,
  },
  authHeadersForFetch: vi.fn(async () => ({})),
  getApiErrorToastMessage: (err, fallback) => err?.message || fallback,
  getOrgId: () => "org-teste",
  setOrgId: () => {},
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("../../contexts/PreviaAcessoContext", async (orig) => ({
  ...(await orig()),
  usePreviaAcesso: () => ({
    ativa: false,
    pessoaId: null,
    nome: null,
    perfil: null,
    codigos: [],
    entrar: () => {},
    sair: () => {},
  }),
}));
vi.mock("./AuditoriaView", () => ({
  AuditoriaView: () => <div>Histórico</div>,
}));
vi.mock("./UsuarioCadastroModal", () => ({ default: () => null }));

beforeEach(() => {
  api.buscar.mockResolvedValue([]);
  api.inativos.mockResolvedValue([]);
  api.list.mockResolvedValue([]);
  api.get.mockResolvedValue({ usuarioId: "usuario-id", roleId: "dentista" });
  api.update.mockResolvedValue({});
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ["agenda:VER"] })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const pessoa = {
  id: "member",
  nomeCompleto: "Bruno Silva",
  roleId: "dentista",
  roleName: "DENTISTA",
  perfilAcessoId: "clinico",
  ativo: true,
  apareceNaAgenda: true,
  agendaMultiVer: false,
};
const props = {
  pessoa,
  roles: [
    { id: "dentista", nome: "DENTISTA" },
    { id: "recep", nome: "RECEPCIONISTA" },
    { id: "cst", nome: "CST_77" },
    { id: "ortho", nome: "ORTODONTISTA" },
  ],
  perfisAcesso: [
    { id: "clinico", nome: "Clínico", codigo: "CLINICO" },
    { id: "recepcao", nome: "Recepção", codigo: "RECEPCAO" },
    { id: "tpl", nome: "Modelo X", codigo: "MODELO_X", modelo: true },
  ],
  hojeIso: "2026-10-05",
  canManageUsers: true,
  perfil: {
    id: "clinico",
    nome: "Clínico",
    codigo: "CLINICO",
    organizacaoSaudeDonaId: "org",
  },
  canSeeAgenda: true,
  onPeriodoChange: vi.fn(),
  agenda: [],
  permissoes: fixtures.catalog,
  permissoesPerfil: ["agenda:VER", "AGENDA_CRIAR"],
};
const comStrict = (el) => render(<React.StrictMode>{el}</React.StrictMode>);
const abrirAcesso = async () => {
  fireEvent.click(screen.getByRole("tab", { name: "Acesso", exact: true }));
  await waitFor(() =>
    expect(
      screen.getByRole("tab", { name: "Acesso", exact: true }),
    ).toHaveAttribute("aria-selected", "true"),
  );
};
const dono = (extra = {}) => (
  <EquipePessoaView
    {...props}
    isSelf
    perfil={{ codigo: "DONO", nome: "Dono" }}
    permissoesPerfil={[]}
    {...extra}
  />
);

describe("aba Acesso: paridade com o último commit (StrictMode)", () => {
  it("select de cargo: opções e ordem como as do cadastro, nome técnico CST_ sem rótulo próprio", async () => {
    comStrict(<EquipePessoaView {...props} />);
    await abrirAcesso();
    const select = screen.getByRole("combobox", { name: "Função / Cargo" });
    expect(select).toHaveValue("dentista");
    const opcoes = within(select)
      .getAllByRole("option")
      .map((o) => [o.value, o.textContent]);
    expect(opcoes).toEqual([
      ["dentista", expect.any(String)],
      ["recep", expect.any(String)],
      ["cst", expect.any(String)],
      ["ortho", expect.any(String)],
    ]);
    expect(opcoes.map((o) => o[0])).toEqual([
      "dentista",
      "recep",
      "cst",
      "ortho",
    ]);
    expect(opcoes.map((o) => o[1])).toEqual([
      "Dentista",
      "Recepcionista",
      "CST_77",
      "Ortodontista",
    ]);
  });

  it("select de cargo abre no cargo atual da pessoa, mesmo que não seja o primeiro", async () => {
    comStrict(
      <EquipePessoaView
        {...props}
        pessoa={{ ...pessoa, roleId: "ortho", roleName: "ORTODONTISTA" }}
      />,
    );
    await abrirAcesso();
    expect(
      screen.getByRole("combobox", { name: "Função / Cargo" }),
    ).toHaveValue("ortho");
  });

  it("trocar o cargo habilita Salvar cargo e envia o cargo escolhido (uma vez)", async () => {
    const onSalvarAcesso = vi.fn(async () => {});
    comStrict(<EquipePessoaView {...props} onSalvarAcesso={onSalvarAcesso} />);
    await abrirAcesso();
    expect(screen.queryByRole("button", { name: /Salvar cargo/ })).toBeNull();
    fireEvent.change(screen.getByRole("combobox", { name: "Função / Cargo" }), {
      target: { value: "ortho" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Salvar cargo/ }));
    await waitFor(() => expect(onSalvarAcesso).toHaveBeenCalled());
    expect(onSalvarAcesso).toHaveBeenCalledTimes(1);
    expect(onSalvarAcesso.mock.calls[0]).toEqual([
      {
        agendaMultiVer: false,
        apareceNaAgenda: true,
        ativo: true,
        id: "member",
        nomeCompleto: "Bruno Silva",
        perfilAcessoId: "clinico",
        roleId: "dentista",
        roleName: "DENTISTA",
      },
      { perfilAcessoId: "clinico", roleId: "ortho" },
    ]);
  });

  it("sem gerir usuários não há select de cargo e a aba monta mesmo sem lista de cargos", async () => {
    comStrict(
      <EquipePessoaView {...props} canManageUsers={false} roles={undefined} />,
    );
    await abrirAcesso();
    expect(
      screen.queryByRole("combobox", { name: "Função / Cargo" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Cargo na Clínica")).toBeInTheDocument();
  });

  it("dono vê o cargo fixo sem select mesmo sem lista de cargos", async () => {
    comStrict(dono({ roles: undefined }));
    await abrirAcesso();
    expect(
      screen.queryByRole("combobox", { name: "Função / Cargo" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("fixo")).toBeInTheDocument();
  });

  it("opção de perfil: abre a lista, escolhe, fecha, marca o perfil e liga Salvar acesso com o payload", async () => {
    const onSalvarAcesso = vi.fn(async () => {});
    comStrict(<EquipePessoaView {...props} onSalvarAcesso={onSalvarAcesso} />);
    await abrirAcesso();
    fireEvent.click(screen.getByRole("button", { name: "Alterar perfil" }));
    const lista = screen.getByRole("listbox", { name: "Perfis Disponíveis" });
    const opcoes = within(lista).getAllByRole("option");
    expect(
      opcoes.map((o) => [o.textContent, o.getAttribute("aria-selected")]),
    ).toEqual([
      ["ClínicoModelo do sistemaModelo pronto✓", "true"],
      ["RecepçãoModelo do sistemaModelo pronto", "false"],
      ["Modelo XModelo do sistemaModelo pronto", "false"],
    ]);
    fireEvent.click(opcoes[1]);
    expect(
      screen.queryByRole("listbox", { name: "Perfis Disponíveis" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Perfil Base" })).toHaveValue(
      "recepcao",
    );
    const barra = await screen.findByRole("region", {
      name: "Salvar acesso",
    });
    fireEvent.click(
      within(barra).getByRole("button", { name: "Salvar acesso" }),
    );
    await waitFor(() => expect(onSalvarAcesso).toHaveBeenCalled());
    expect(onSalvarAcesso).toHaveBeenCalledTimes(1);
    expect(onSalvarAcesso.mock.calls[0]).toEqual([
      {
        agendaMultiVer: false,
        apareceNaAgenda: true,
        ativo: true,
        id: "member",
        nomeCompleto: "Bruno Silva",
        perfilAcessoId: "clinico",
        roleId: "dentista",
        roleName: "DENTISTA",
      },
      { perfilAcessoId: "recepcao", roleId: "dentista" },
    ]);
  });

  it("escolher 'Selecione um perfil' (vazio) no select de perfil base age como no commit", async () => {
    comStrict(<EquipePessoaView {...props} />);
    await abrirAcesso();
    const base = screen.getByRole("combobox", { name: "Perfil Base" });
    fireEvent.change(base, { target: { value: "" } });
    await new Promise((r) => setTimeout(r, 30));
    expect([
      screen.getByRole("combobox", { name: "Perfil Base" }).value,
      Boolean(screen.queryByRole("region", { name: "Salvar acesso" })),
      Boolean(
        screen.queryByRole("region", { name: "Resumo do perfil de acesso" }),
      ),
    ]).toEqual(["", true, false]);
  });

  it("dono: expandir a agenda pelo botão alterna uma vez só; pela linha também", async () => {
    comStrict(dono());
    await abrirAcesso();
    const botao = () =>
      screen.getByRole("button", {
        name: "Expandir configurações da agenda",
      });
    expect(botao()).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(botao());
    expect(botao()).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("switch", { name: "Aparecer na agenda" }),
    ).toHaveAttribute("aria-checked", "true");
    fireEvent.click(botao());
    expect(botao()).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("group", { name: "Opções da agenda" }),
    ).toBeNull();
    fireEvent.click(botao().closest("div[tabindex]"));
    expect(botao()).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(botao().closest("div[tabindex]"), { key: "Enter" });
    expect(botao()).toHaveAttribute("aria-expanded", "false");
  });

  it("dono: módulos e níveis na ordem do commit; interruptor de agenda envia o campo", async () => {
    comStrict(dono({ pessoa: { ...pessoa, apareceNaAgenda: false } }));
    await abrirAcesso();
    const botao = screen.getByRole("button", {
      name: "Expandir configurações da agenda",
    });
    const linhas = botao.closest("div[tabindex]").parentElement;
    expect(
      Array.from(linhas.children).map((l) =>
        l.textContent.replace(/\s+/g, " ").trim(),
      ),
    ).toEqual([
      "AgendaPersonalizado",
      "PacientesTudo",
      "AtendimentoTudo",
      "ProntuárioTudo",
      "DocumentosTudo",
      "CatálogoTudo",
      "EquipeTudo",
      "ClínicaTudo",
      "SistemaTudo",
    ]);
    fireEvent.click(botao);
    expect(
      screen.getByRole("switch", { name: "Aparecer na agenda" }),
    ).toHaveAttribute("aria-checked", "false");
    expect(
      screen.getByRole("switch", { name: "Ver múltiplas agendas" }),
    ).toHaveAttribute("aria-checked", "false");
    fireEvent.click(screen.getByRole("switch", { name: "Aparecer na agenda" }));
    await waitFor(() => expect(api.update).toHaveBeenCalledTimes(1));
    expect(api.update.mock.calls[0]).toEqual([
      "member",
      { apareceNaAgenda: true, roleId: "dentista", usuarioId: "usuario-id" },
    ]);
  });

  it("aviso de erro e estado ocupado do resumo: aria-busy acompanha o carregamento do modelo", async () => {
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
    comStrict(<EquipePessoaView {...props} />);
    await abrirAcesso();
    fireEvent.change(screen.getByRole("combobox", { name: "Perfil Base" }), {
      target: { value: "recepcao" },
    });
    const resumo = await screen.findByRole("region", {
      name: "Resumo do perfil de acesso",
    });
    expect(resumo).toHaveAttribute("aria-busy", "true");
    expect(
      screen.getByRole("combobox", { name: "Perfil Base" }),
    ).toBeDisabled();
    responder({ ok: true, json: async () => ["agenda:VER"] });
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Resumo do perfil de acesso" }),
      ).toHaveAttribute("aria-busy", "false"),
    );
    expect(screen.getByRole("combobox", { name: "Perfil Base" })).toBeEnabled();
  });
});
