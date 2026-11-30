/**
 * Telas de Configurações e de Gestão de Equipe montadas no aplicativo inteiro: o horário da clínica
 * chega ao profissional, a permissão esconde a edição e a saída com alteração pendente pede confirmação.
 */
import { fireEvent, screen, within } from "@testing-library/react";
import { describe, it, expect, afterEach, vi } from "vitest";
import { PERMISSOES } from "../../constants/permissoes.js";
import { limparAmbienteSnapshot as restaurarRelogioEFetch } from "../snapshotConsulta.jsx";
import { ROLE_USER_ID, ORG_ID } from "../encerrar/servidorEncerrarFalso.js";
import { ultimoRoteador } from "../rotas/montarComRoteador.jsx";
import {
  TIMEOUT,
  assentarMuito,
  clicarBotao,
  montarApp,
} from "./appConsulta.jsx";

vi.mock("../../lib/supabaseClient.js", async () =>
  (await import("../encerrar/servidorEncerrarFalso.js")).supabaseFalso(),
);
vi.mock("../../contexts/AvisosProvider.jsx", async () =>
  (await import("./canalAvisosTeste.jsx")).avisosProviderFalso(),
);

const MEMBRO_ID = "33333333-3333-4333-8333-333333333333";

const atividade = { apareceNaAgenda: true, ativo: true };

const membro = {
  id: MEMBRO_ID,
  nomeCompleto: "Carlos Dias",
  email: "carlos@teste.com",
  perfilAcessoCodigo: "PROFISSIONAL",
  perfilAcessoNome: "Profissional",
  ...atividade,
};

/** Quem segue a clínica recebe a grade geral; segunda das 08h às 12h. */
const horarioHerdado = () => ({
  seguirHorarioClinica: true,
  turnos: [],
  gradeClinica: [
    { diaSemana: 1, horaInicio: "08:00:00", horaFim: "12:00:00", ativo: true },
  ],
});

const gradeDaClinica = () => [
  {
    id: "hc-1",
    diaSemana: 1,
    horaInicio: "08:00:00",
    horaFim: "12:00:00",
    ativo: true,
  },
];

const rotasDeHorario = () => [
  ["GET", /\/api\/v1\/equipe\/[^/]+\/disponibilidade$/, horarioHerdado],
  ["GET", /\/api\/v1\/organizacoes\/[^/]+\/horarios$/, gradeDaClinica],
  ["GET", /^\/api\/v1\/equipe$/, () => [membro]],
];

/** Sessão de alguém que só enxerga pacientes: nenhuma função de Configurações. */
const ROTA_EU = /^\/api\/auth\/me$/;
const vinculo = { roleUserId: ROLE_USER_ID, organizacaoId: ORG_ID };
const naAgenda = { apareceNaAgenda: true };

const sessaoDe = (perfilAcessoCodigo, permissoes) => [
  "GET",
  ROTA_EU,
  () => ({
    id: "usr-1",
    nomeCompleto: "Beatriz Lima",
    ...vinculo,
    perfilAcessoCodigo,
    permissoes,
    ...naAgenda,
    fusoHorario: "America/Sao_Paulo",
  }),
];

const caminhoAtual = () => ultimoRoteador().state.location.pathname;
const modalDeHorario = () =>
  screen.queryByRole("dialog", { name: "Disponibilidade do profissional" });
const temModoAutonomo = () => /Modo Autônomo/i.test(document.body.textContent);

const esperarTela = () => assentarMuito();

async function irPara(caminho, extra = {}) {
  await montarApp({ caminho, rotas: rotasDeHorario(), ...extra });
  await esperarTela();
}

function faxina() {
  restaurarRelogioEFetch();
  [sessionStorage, localStorage].forEach((armazem) => armazem.clear());
}

async function virar(interruptor) {
  fireEvent.click(interruptor);
  await esperarTela();
}

const gradeVisivel = () => screen.getByText("08:00 - 12:00");

async function tocar(nome) {
  clicarBotao(nome);
  await esperarTela();
}

describe(
  "Configurações e equipe no aplicativo inteiro",
  { timeout: TIMEOUT },
  () => {
    afterEach(faxina);

    it("o perfil próprio mostra a grade herdada e abre a janela de disponibilidade, sem falar em Modo Autônomo", async () => {
      await irPara("/configuracoes/meu-perfil");
      expect(gradeVisivel()).toBeInTheDocument();
      expect(modalDeHorario()).toBeNull();

      await tocar("editar");

      const janela = modalDeHorario();
      expect(janela).not.toBeNull();
      expect(
        within(janela).getByText("Segue o horário de funcionamento da clínica"),
      ).toBeInTheDocument();
      expect(
        within(janela).getByRole("switch", {
          name: "Seguir o horário da clínica",
        }),
      ).toHaveAttribute("aria-checked", "true");
      expect(temModoAutonomo()).toBe(false);
    });

    it("na página do membro da equipe a janela de disponibilidade abre já com o nome dele", async () => {
      await irPara(`/equipe/${MEMBRO_ID}`);
      expect(gradeVisivel()).toBeInTheDocument();

      await tocar("editar");

      const janela = modalDeHorario();
      expect(janela).not.toBeNull();
      expect(within(janela).getByText("Carlos Dias")).toBeInTheDocument();
      expect(
        within(janela).getByText("Segue o horário de funcionamento da clínica"),
      ).toBeInTheDocument();
    });

    it("sem poder gerir disponibilidade o perfil próprio só mostra o horário, sem botão de editar", async () => {
      const funcoes = [
        PERMISSOES.AGENDA_VER,
        PERMISSOES.ACESSO_CONFIGURACOES_VER,
        PERMISSOES.PACIENTE_VER,
      ];
      const cenario = {
        permissoes: funcoes,
        rotas: [sessaoDe("PROFISSIONAL", funcoes), ...rotasDeHorario()],
      };
      await irPara("/configuracoes/meu-perfil", cenario);

      expect(screen.getByText("Horário de atendimento")).toBeInTheDocument();
      expect(gradeVisivel()).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "editar" })).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Definir horário" }),
      ).toBeNull();
      expect(temModoAutonomo()).toBe(false);
    });

    it("cancelar a saída do horário da clínica mantém a edição; confirmar leva à outra seção", async () => {
      await irPara("/configuracoes/horarios");
      const segunda = () =>
        screen.getByRole("switch", { name: /^Segunda-feira/ });
      expect(segunda()).toHaveAttribute("aria-checked", "true");
      expect(screen.queryByText("Alterações não salvas")).toBeNull();

      await virar(segunda());
      expect(segunda()).toHaveAttribute("aria-checked", "false");

      await tocar("Feriados");
      expect(screen.getByText(/Deseja sair sem salvar/)).toBeInTheDocument();
      await tocar("Continuar editando");

      expect(caminhoAtual()).toBe("/configuracoes/horarios");
      expect(screen.queryByText(/Deseja sair sem salvar/)).toBeNull();
      expect(segunda()).toHaveAttribute("aria-checked", "false");
      expect(screen.getByText("Alterações não salvas")).toBeInTheDocument();

      await tocar("Feriados");
      await tocar("Sair sem salvar");

      expect(caminhoAtual()).toBe("/configuracoes/feriados");
    });

    describe(
      "quem não tem nenhuma função de Configurações",
      { timeout: TIMEOUT },
      () => {
        const semConfiguracoes = (caminho) =>
          irPara(caminho, {
            rotas: [
              sessaoDe("CST_SEM_CONFIG", [PERMISSOES.PACIENTE_VER]),
              ...rotasDeHorario(),
            ],
          });

        it("continua no próprio perfil, com o horário à vista", async () => {
          await semConfiguracoes("/configuracoes/meu-perfil");

          expect(caminhoAtual()).toBe("/configuracoes/meu-perfil");
          expect(gradeVisivel()).toBeInTheDocument();
        });

        it("é mandado para a lista de pacientes ao tentar outra seção", async () => {
          await semConfiguracoes("/configuracoes/clinica");

          expect(caminhoAtual()).toBe("/pacientes");
        });
      },
    );
  },
);
