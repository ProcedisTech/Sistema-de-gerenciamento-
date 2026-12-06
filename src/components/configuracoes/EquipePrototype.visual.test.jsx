// Telas de Gestão de equipe contra o servidor falso: nenhuma gravação pode sair daqui.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { waitFor, within } from "@testing-library/react";
import { setOrgId } from "../../services/api";
import { PERMISSOES } from "../../constants/permissoes";
import { papelDe } from "../../hooks/usePapel";
import { assentarMuito } from "../../test/consulta/appConsulta.jsx";
import fixtures from "../../test/fixtures/equipePrototype.json";
import {
  ORG_ID,
  ROLE_USER_ID,
  criarServidorEncerrarFalso,
} from "../../test/encerrar/servidorEncerrarFalso.js";
import { montarComRoteador } from "../../test/rotas/montarComRoteador.jsx";
import { GestaoUsuariosView } from "./GestaoUsuariosView";

// Valores que as telas leem do contexto, do papel e do toast; o beforeEach troca a cada caso.
const cena = vi.hoisted(() => ({ org: null, papel: null, toast: null }));

vi.mock("../../lib/supabaseClient.js", async () =>
  (
    await import("../../test/encerrar/servidorEncerrarFalso.js")
  ).supabaseFalso(),
);
vi.mock("../../contexts/OrgContext", async (importOriginal) => ({
  ...(await importOriginal()),
  useOrg: () => cena.org,
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => cena.toast,
}));
vi.mock("../../hooks/usePapel", async (importOriginal) => ({
  ...(await importOriginal()),
  usePapel: () => cena.papel,
}));

// O medidor conta o catálogo inteiro, exceto AGENDA_APARECER.
const TOTAL = fixtures.catalog.filter(
  (f) => f.codigo !== "AGENDA_APARECER",
).length;
const ROTULOS_ESPERADOS = (
  "Toda a equipe;Dono;Administrador;Sócio / Investidor;" +
  "Profissional Clínico;Secretaria-3;Secretaria-2;Secretaria-1"
).split(";");
const AREAS_DO_EDITOR =
  "Agenda;Pacientes;Atendimento;Prontuário;Documentos".split(";");
const ABAS_DA_FICHA = "Agenda;Atendimentos;Pacientes;Acesso;Histórico".split(
  ";",
);

const registrosAuditoria = [
  {
    id: "aud-1",
    roleUserId: fixtures.people[0].id,
    nomeUsuario: "Helena Barros",
    criadoEm: "2026-11-20T14:05:00Z",
    acao: "USUARIO_CRIAR",
    suspeito: false,
    entidade: "USUARIO",
    descricao: "Convite enviado para a recepção",
  },
  {
    id: "aud-2",
    roleUserId: fixtures.people[3].id,
    nomeUsuario: "Caio Mendonça",
    criadoEm: "2026-11-21T09:40:00Z",
    acao: "PACIENTE_EDITAR",
    suspeito: true,
    entidade: "PACIENTE",
    descricao: "Cadastro alterado fora do expediente",
  },
];

let servidor;

beforeEach(function montarCena() {
  const permissoes = Object.values(PERMISSOES);
  cena.org = {
    orgId: ORG_ID,
    roleUserId: ROLE_USER_ID,
    papel: "DONO",
    permissoes,
    fusoHorario: "America/Sao_Paulo",
    contextStatus: "ready",
    setOrgId() {},
    setPapel() {},
    setPermissoes() {},
    recarregarContextoOrg() {},
  };
  cena.papel = papelDe({ papel: "DONO", permissoes, roleUserId: ROLE_USER_ID });
  cena.toast = {
    toast: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
    dismiss: vi.fn(),
  };
  servidor = criarServidorEncerrarFalso({
    permissoes,
    rotas: [
      ["GET", /^\/api\/v1\/equipe$/, () => fixtures.people],
      ["GET", /^\/api\/v1\/perfis-acesso$/, () => fixtures.profiles],
      ["GET", /^\/api\/v1\/permissoes$/, () => fixtures.catalog],
      ["GET", /^\/api\/v1\/dimensoes\/(roles|especialidades)$/, () => []],
      [
        "GET",
        /^\/api\/v1\/perfis-acesso\/[^/]+\/permissoes$/,
        ({ path }) => fixtures.permissions[path.split("/")[4]] ?? [],
      ],
      [
        "GET",
        /^\/api\/v1\/auditoria$/,
        () => ({
          content: registrosAuditoria,
          totalElements: registrosAuditoria.length,
        }),
      ],
    ],
  });
  vi.stubGlobal("fetch", servidor.fetchFalso);
  setOrgId(ORG_ID);
});

afterEach(function conferirSoLeitura() {
  // Em todo caso: telas só leem; nada de escrita e nenhum toast de erro.
  expect(servidor.escritas).toEqual([]);
  expect(cena.toast.error).not.toHaveBeenCalled();
  setOrgId(null);
  cleanup();
});

const trilho = () => screen.getByTestId("trilho-perfis");
const clicar = async (alvo) => {
  fireEvent.click(alvo);
  await assentarMuito(2);
};
const noTrilho = (nome) => within(trilho()).getByRole("button", { name: nome });
const voltarParaEquipe = () =>
  clicar(screen.getByRole("button", { name: /Gestão de Equipe/ }));

async function abrirEquipe(caminho = "/equipe") {
  montarComRoteador(<GestaoUsuariosView />, { caminho });
  await screen.findByText("Helena Barros");
  // Contagens por perfil chegam depois da lista; o perfil personalizado tem 2 funções.
  return waitFor(() =>
    expect(trilho().textContent).toMatch(new RegExp(`2 de ${TOTAL}`)),
  );
}

describe("Gestão de equipe (servidor falso)", { timeout: 60000 }, () => {
  it("barra de perfis: ordem por hierarquia, rótulos e sem grade", async () => {
    await abrirEquipe();
    expect(within(trilho()).queryByRole("grid")).toBeNull();
    expect(within(trilho()).queryByRole("gridcell")).toBeNull();

    const tipos = within(trilho())
      .getAllByTestId("ponto-perfil")
      .map((p) => p.dataset.tipo);
    expect(tipos).toEqual([
      "all",
      "dono",
      "tpl",
      "tpl",
      "tpl",
      "cli",
      "cli",
      "cli",
    ]);

    const rotulos = within(trilho())
      .getAllByTestId("item-trilho-perfil")
      .map((item) => item.querySelector("b").textContent);
    expect(rotulos).toEqual(ROTULOS_ESPERADOS);
  });

  it("Dono e Administrador aparecem com o catálogo inteiro marcado", async () => {
    await abrirEquipe();
    await clicar(noTrilho(new RegExp(`Dono.*${TOTAL} de ${TOTAL}`)));
    expect(
      screen
        .getByTestId("medidor-funcoes-texto")
        .textContent.replace(/\s+/g, " "),
    ).toBe(`${TOTAL} de ${TOTAL} funções`);
    await clicar(noTrilho(new RegExp(`Administrador.*${TOTAL} de ${TOTAL}`)));
  });

  it("editor do perfil Secretaria-3 mostra um seletor de nível por área", async () => {
    await abrirEquipe();
    await clicar(noTrilho(/Toda a equipe/));
    await clicar(noTrilho(/Secretaria-3/));
    await screen.findByRole("heading", { name: "Secretaria-3" });
    await clicar(screen.getByRole("button", { name: "Editar perfil" }));
    await screen.findByRole("heading", { name: "Editar perfil: Secretaria-3" });
    for (const area of AREAS_DO_EDITOR) {
      expect(
        await screen.findByRole("radiogroup", { name: `Nível em ${area}` }),
      ).toBeInTheDocument();
    }
    await voltarParaEquipe();
    await clicar(noTrilho(new RegExp(`Secretaria-1.*2 de ${TOTAL}`)));
  });

  it("ficha de Nádia Peixoto abre e cada aba fica selecionada ao ser clicada", async () => {
    await abrirEquipe();
    await clicar(noTrilho(new RegExp(`Secretaria-1.*2 de ${TOTAL}`)));
    await clicar(
      await screen.findByRole("button", {
        name: /Abrir ficha de Nádia Peixoto/,
      }),
    );
    await screen.findByRole("tablist", { name: "Informações da pessoa" });
    for (const aba of ABAS_DA_FICHA) {
      await clicar(screen.getByRole("tab", { name: aba, exact: true }));
      expect(
        screen.getByRole("tab", { name: aba, exact: true }),
      ).toHaveAttribute("aria-selected", "true");
    }
  });

  it("convite: o rascunho sobrevive a um clique em módulo e Cancelar fecha o diálogo", async () => {
    await abrirEquipe();
    await clicar(
      await screen.findByRole("button", { name: "Convidar pessoa" }),
    );
    fireEvent.change(await screen.findByLabelText("Nome Completo"), {
      target: { value: "Pessoa Rascunho" },
    });
    const seletorDePerfil = screen.getByLabelText("Perfil de acesso");
    fireEvent.change(seletorDePerfil, {
      target: { value: "prof" },
    });
    const modulos = await screen.findByRole("group", {
      name: "Módulos do perfil",
    });
    await clicar(within(modulos).getByRole("button", { name: /^Agenda/ }));
    expect(screen.getByLabelText("Nome Completo")).toHaveValue(
      "Pessoa Rascunho",
    );
    expect(screen.getByLabelText("Perfil de acesso")).toHaveValue("prof");
    await clicar(screen.getByRole("button", { name: "Cancelar" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Convidar pessoa" }),
      ).toBeNull(),
    );
  });

  it("auditoria: lista, detalhes e relatório abrem só com leitura", async () => {
    montarComRoteador(<GestaoUsuariosView />, { caminho: "/equipe/auditoria" });
    const linhas = await screen.findAllByRole("button", {
      name: /Ver detalhes:/,
    });
    expect(linhas).toHaveLength(registrosAuditoria.length);

    await clicar(linhas[0]);
    await screen.findByRole("complementary", { name: "Detalhe da ação" });
    await clicar(screen.getByRole("button", { name: "Fechar detalhe" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("complementary", { name: "Detalhe da ação" }),
      ).toBeNull(),
    );

    const exportar = screen.getByRole("button", { name: "Exportar" });
    await waitFor(() => expect(exportar).toBeEnabled());
    await clicar(exportar);
    await screen.findByRole("dialog", { name: "Exportar o que o filtro trouxe" });
    expect(servidor.leituras.length).toBeGreaterThan(0);
  });
});
