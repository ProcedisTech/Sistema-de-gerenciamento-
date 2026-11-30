// Rede do lote 67 (AppRefactored): rotas e telas, navegação, chaves de armazenamento, pedidos da carga
// inicial e textos curtos. Roda o aplicativo de verdade com o servidor falso do roteiro.
import { fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { limparAmbienteSnapshot } from "../test/snapshotConsulta.jsx";
import { IDS, agendaDto } from "../test/encerrar/cenariosEncerrar.js";
import {
  TIMEOUT,
  assentarMuito,
  clicarBotao,
  montarApp,
} from "../test/consulta/appConsulta.jsx";
import { ultimoRoteador } from "../test/rotas/montarComRoteador.jsx";
import { PERMISSOES } from "../constants/permissoes.js";
import {
  botoesVisiveis,
  impressao,
  unicos,
} from "./AppRefactored.lote67.apoio.js";

vi.mock("../lib/supabaseClient.js", async () =>
  (await import("../test/encerrar/servidorEncerrarFalso.js")).supabaseFalso(),
);
vi.mock("../contexts/AvisosProvider.jsx", async () =>
  (await import("../test/consulta/canalAvisosTeste.jsx")).avisosProviderFalso(),
);

const caminho = () => ultimoRoteador().state.location.pathname;
const chaves = (st) => Object.keys(st).sort();
const agendas = () => [agendaDto({ id: IDS.AGENDA_1 })];

const CHAVES_LOCAIS = [
  "procedi.sidebar.desktopCollapsed",
  "procedi_org_id",
  "procedi_org_slug",
  "procedi_papel",
  "procedi_role_user_id_v2",
];
const CHAVES_SESSAO = ["activeView", "procedi_last_activity"];

describe("AppRefactored (rede) — telas e rotas", () => {
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });

  const TELAS = [
    ["pacientes", "/pacientes"],
    ["agenda", "/agenda"],
    ["notificacoes", "/notificacoes"],
    ["configuracoes", "/configuracoes"],
    ["gestao-equipe", "/equipe"],
    ["auditoria", "/auditoria"],
    ["consulta", "/pacientes"],
  ];

  for (const [view, destino] of TELAS) {
    it(
      `tela ${view}: endereço ${destino}, chaves de armazenamento e pedidos da carga`,
      async () => {
        const srv = await montarApp({ agendas: agendas(), view });
        await assentarMuito();
        expect(caminho()).toBe(destino);
        expect(chaves(sessionStorage)).toEqual(CHAVES_SESSAO);
        expect(chaves(localStorage)).toEqual(CHAVES_LOCAIS);
        // A chave só carrega a tela de partida (legado): o aplicativo não a reescreve.
        expect(sessionStorage.getItem("activeView")).toBe(view);
        const lidos = unicos(srv.leituras);
        expect(lidos).toContain("/api/auth/me");
        expect(lidos).toContain("/api/v1/atendimentos/minhas");
        expect(lidos).toContain("/api/v1/organizacoes/minhas");
        expect(impressao(lidos)).toBe(PEGADA_LEITURAS[view]);
        expect(srv.escritas).toEqual([]);
      },
      TIMEOUT,
    );
  }

  it(
    "barra de navegação: Pacientes, Agenda, Equipe e Menu",
    async () => {
      await montarApp({ agendas: agendas() });
      const nav = botoesVisiveis().slice(-4);
      expect(nav).toEqual(["Pacientes", "Agenda", "Equipe", "Menu"]);
    },
    TIMEOUT,
  );

  it(
    "irPara: Agenda e depois Pacientes trocam o endereço e a chave activeView",
    async () => {
      await montarApp({ agendas: agendas() });
      fireEvent.click(screen.getAllByRole("button", { name: "Agenda" })[0]);
      await assentarMuito();
      expect(caminho()).toBe("/agenda");
      expect(sessionStorage.getItem("activeView")).toBe("pacientes");
      fireEvent.click(screen.getAllByRole("button", { name: "Pacientes" })[0]);
      await assentarMuito();
      expect(caminho()).toBe("/pacientes");
      expect(sessionStorage.getItem("activeView")).toBe("pacientes");
    },
    TIMEOUT,
  );

  it(
    "voltar do navegador depois de ir para a agenda volta para /pacientes",
    async () => {
      await montarApp({ agendas: agendas() });
      fireEvent.click(screen.getAllByRole("button", { name: "Agenda" })[0]);
      await assentarMuito();
      await ultimoRoteador().navigate(-1);
      await assentarMuito();
      expect(caminho()).toBe("/pacientes");
      expect(sessionStorage.getItem("activeView")).toBe("pacientes");
    },
    TIMEOUT,
  );

  it(
    "sem permissão de Configurações ou de Equipe: cai em /pacientes sem toast e sem pedido de escrita",
    async () => {
      for (const view of ["configuracoes", "gestao-equipe"]) {
        const srv = await montarApp({
          view,
          permissoes: [PERMISSOES.PACIENTE_VER, PERMISSOES.AGENDA_VER],
        });
        await assentarMuito();
        expect(caminho()).toBe("/pacientes");
        expect(
          screen.queryByText(/Você não tem permissão para acessar/),
        ).toBeNull();
        expect(srv.escritas).toEqual([]);
        limparAmbienteSnapshot();
      }
    },
    TIMEOUT,
  );

  it(
    "sem permissão: o menu não mostra Equipe nem dados da clínica, mas mostra o perfil",
    async () => {
      await montarApp({
        permissoes: [PERMISSOES.PACIENTE_VER, PERMISSOES.AGENDA_VER],
      });
      await assentarMuito();
      const nomes = botoesVisiveis();
      expect(nomes).not.toContain("Equipe");
      expect(nomes).not.toContain("Abrir dados da clínica");
      expect(nomes).toContain("Abrir perfil do profissional");
      fireEvent.click(
        screen.getByRole("button", { name: "Abrir perfil do profissional" }),
      );
      await assentarMuito();
      expect(caminho()).toBe("/configuracoes/meu-perfil");
    },
    TIMEOUT,
  );

  it(
    "com todas as permissões: dados da clínica abrem a tela de Configurações",
    async () => {
      await montarApp({ agendas: agendas() });
      clicarBotao("Abrir dados da clínica");
      await assentarMuito();
      expect(caminho().startsWith("/configuracoes")).toBe(true);
    },
    TIMEOUT,
  );

  it(
    "F5 na agenda: o endereço manda sobre a chave activeView",
    async () => {
      await montarApp({
        agendas: agendas(),
        view: "agenda",
        sessao: { activeView: "pacientes" },
      });
      await assentarMuito();
      expect(caminho()).toBe("/agenda");
    },
    TIMEOUT,
  );
});

const PEGADA_LEITURAS = {
  pacientes: "24:5dc326dc",
  agenda: "23:697e5303",
  notificacoes: "24:d3577e3c",
  configuracoes: "24:f822392b",
  "gestao-equipe": "28:d29a995",
  auditoria: "24:619dacec",
  consulta: "24:5dc326dc",
};
