// Rede do lote 67 (AppRefactored): gate pós-login (/me e /organizacoes/minhas), gravado do original.
import { afterEach, describe, expect, it, vi } from "vitest";
import { limparAmbienteSnapshot } from "../test/snapshotConsulta.jsx";
import { IDS, agendaDto } from "../test/encerrar/cenariosEncerrar.js";
import {
  TIMEOUT,
  assentarMuito,
  montarApp,
} from "../test/consulta/appConsulta.jsx";
import { ultimoRoteador } from "../test/rotas/montarComRoteador.jsx";
import { impressao } from "./AppRefactored.lote67.apoio.js";

vi.mock("../lib/supabaseClient.js", async () =>
  (await import("../test/encerrar/servidorEncerrarFalso.js")).supabaseFalso(),
);
vi.mock("../contexts/AvisosProvider.jsx", async () =>
  (await import("../test/consulta/canalAvisosTeste.jsx")).avisosProviderFalso(),
);

const ORG_A = {
  id: "11111111-1111-4111-8111-111111111111",
  nome: "Clínica Teste",
  slug: "clinica-teste",
};
const ORG_B = {
  id: "99999999-9999-4999-8999-999999999999",
  nome: "Outra",
  slug: "outra",
};
const ME_OK = {
  id: "usr-1",
  nomeCompleto: "Beatriz Lima",
  roleUserId: "22222222-2222-4222-8222-222222222222",
  organizacaoId: ORG_A.id,
  perfilAcessoCodigo: "DONO",
  permissoes: [],
  fusoHorario: "America/Sao_Paulo",
};

async function cenario(nome, { me, orgs, guardada }) {
  const rotas = [];
  if (guardada)
    rotas.push([
      "GET",
      /^\/api\/v1\/organizacoes\/minhas$/,
      () => {
        localStorage.setItem("procedi_org_id", guardada);
        return orgs;
      },
    ]);
  if (me !== undefined) rotas.push(["GET", /^\/api\/auth\/me$/, () => me]);
  if (orgs !== undefined && !guardada)
    rotas.push(["GET", /^\/api\/v1\/organizacoes\/minhas$/, () => orgs]);
  const srv = await montarApp({
    agendas: [agendaDto({ id: IDS.AGENDA_1 })],
    rotas,
  });
  await assentarMuito(4);
  const texto = document.body.textContent;
  const loc = Object.fromEntries(
    Object.keys(localStorage)
      .sort()
      .map((k) => [k, localStorage.getItem(k)]),
  );
  return {
    caminho: ultimoRoteador().state.location.pathname,
    sessao: Object.keys(sessionStorage).sort(),
    local: loc,
    texto: impressao([texto]),
    curto: texto.slice(0, 160),
    cauda: texto.slice(-160),
    escritas: srv.escritas.map((e) => `${e.method} ${e.path}`),
    cab: Array.from(document.querySelectorAll("h1,h2,h3")).map((h) =>
      h.textContent.trim(),
    ),
    botoes: Array.from(document.querySelectorAll("button"))
      .map((b) => (b.textContent || "").trim())
      .filter(Boolean)
      .slice(0, 6),
  };
}

const falha = (status, extra = {}) => ({
  status,
  corpo: { message: "x", ...extra },
});

describe("AppRefactored (rede) — gate pós-login", () => {
  afterEach(() => {
    limparAmbienteSnapshot();
    sessionStorage.clear();
    localStorage.clear();
  });
  const casos = {
    "me 401": { me: falha(401) },
    "me 403": { me: falha(403) },
    "me 400": { me: falha(400) },
    "me 404": { me: falha(404) },
    "me 500": { me: falha(500) },
    "me 502": { me: falha(502) },
    "me sem nome": { me: { ...ME_OK, nomeCompleto: "  " } },
    "me nome_completo": { me: { id: "usr-1", nome_completo: "Beatriz" } },
    "orgs vazio": { orgs: [] },
    "orgs uma": { orgs: [ORG_A] },
    "orgs uma organizacaoId": {
      orgs: [{ organizacaoId: ORG_A.id, nome: "C" }],
    },
    "orgs duas": { orgs: [ORG_A, ORG_B] },
    "orgs content": { orgs: { content: [ORG_A] } },
    "orgs organizacoes": { orgs: { organizacoes: [ORG_A] } },
    "orgs data": { orgs: { data: [ORG_A] } },
    "orgs 500": { orgs: falha(500) },
    "orgs 401": { orgs: falha(401) },
    "orgs 404": { orgs: falha(404) },
    "orgs duas guardada B": { orgs: [ORG_A, ORG_B], guardada: ORG_B.id },
    "orgs duas guardada fora": { orgs: [ORG_A, ORG_B], guardada: "zzz" },
    "orgs uma guardada B": { orgs: [ORG_A], guardada: ORG_B.id },
    "orgs uma sem slug": { orgs: [{ id: ORG_A.id, nome: "Clínica Teste" }] },
    "orgs id numerico": { orgs: [{ id: 7, nome: "Clínica Teste", slug: "t" }] },
    "orgs objeto estranho": { orgs: { x: 1 } },
  };
  for (const [nome, c] of Object.entries(casos)) {
    it(
      nome,
      async () => {
        expect(await cenario(nome, c)).toEqual(ESPERADO[nome]);
      },
      TIMEOUT,
    );
  }
});

// regravado 03/12 (conserto da sessão em loop): a tela de erro do contexto ganhou o botão "Sair" (11 casos: botoes, curto, cauda, texto).
const ESPERADO = {
  "me 400": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:158b3b40",
    curto: "Nenhuma clínica selecionada.Tentar de novoSair",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSair",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "me 401": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:158b3b40",
    curto: "Nenhuma clínica selecionada.Tentar de novoSair",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSair",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "me 403": {
    caminho: "/entrar",
    sessao: ["procedi_saida_manual"],
    local: {},
    texto: "1:286afee1",
    curto:
      "ProcediA rotina da clínica estética, do agendamento ao retorno.Agenda, ficha, fotos e procedimentos dos seus pacientes em um só lugar.Agenda com confirmação pel",
    cauda:
      "enha da sua conta no Procedi.E-mailSenhaMostrarEntrarNão tem conta? Cadastre-seSua conta está desativada. Entre em contato com o administrador.Sessão encerrada.",
    escritas: [],
    cab: ["A rotina da clínica estética, do agendamento ao retorno.", "Entrar"],
    botoes: ["Mostrar", "Entrar", "Cadastre-se"],
  },
  "me 404": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:8fc931d8",
    curto:
      "Complete seu perfilInforme seu nome completo para continuar.Nome completo *Telefone (opcional)Continuar",
    cauda:
      "Complete seu perfilInforme seu nome completo para continuar.Nome completo *Telefone (opcional)Continuar",
    escritas: [],
    cab: ["Complete seu perfil"],
    botoes: ["Continuar"],
  },
  "me 500": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:158b3b40",
    curto: "Nenhuma clínica selecionada.Tentar de novoSair",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSair",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "me 502": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:158b3b40",
    curto: "Nenhuma clínica selecionada.Tentar de novoSair",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSair",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "me nome_completo": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      procedi_org_id: "11111111-1111-4111-8111-111111111111",
      procedi_org_slug: "clinica-teste",
    },
    texto: "1:cae0761c",
    curto: "Não foi possível carregar os dados da clínica.Tentar de novoSair",
    cauda: "Não foi possível carregar os dados da clínica.Tentar de novoSair",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "me sem nome": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:8fc931d8",
    curto:
      "Complete seu perfilInforme seu nome completo para continuar.Nome completo *Telefone (opcional)Continuar",
    cauda:
      "Complete seu perfilInforme seu nome completo para continuar.Nome completo *Telefone (opcional)Continuar",
    escritas: [],
    cab: ["Complete seu perfil"],
    botoes: ["Continuar"],
  },
  "orgs 401": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:c6f2a338",
    curto: "Nenhuma clínica selecionada.Tentar de novoSairx",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSairx",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "orgs 404": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:c6f2a338",
    curto: "Nenhuma clínica selecionada.Tentar de novoSairx",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSairx",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "orgs 500": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:c6f2a338",
    curto: "Nenhuma clínica selecionada.Tentar de novoSairx",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSairx",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "orgs content": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      "procedi.sidebar.desktopCollapsed": "0",
      procedi_org_id: "11111111-1111-4111-8111-111111111111",
      procedi_org_slug: "clinica-teste",
      procedi_papel: "DONO",
      procedi_role_user_id_v2: "22222222-2222-4222-8222-222222222222",
    },
    texto: "1:13eab456",
    curto:
      "Clínica TestePacientesAgendamentoNovo PacienteConsultaBEbeatriz@teste.comUsuárioPacientesTodos ativos1·Sem agenda1sem agendamento futuroPlanos ativos1·Novos1est",
    cauda:
      "lano1MSMaria SouzaSem visita registradaPróximos aniversários1MSMaria SouzaAniversário · 10/05Em 216 diasAtualizado ao carregar a páginaPacientesAgendaEquipeMenu",
    escritas: [],
    cab: ["Clínica Teste", "beatriz@teste.com", "Pacientes"],
    botoes: [
      "Clínica Teste",
      "Agendamento",
      "Novo Paciente",
      "Consulta",
      "BEbeatriz@teste.comUsuário",
      "Todos ativos1·",
    ],
  },
  "orgs data": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      "procedi.sidebar.desktopCollapsed": "0",
      procedi_org_id: "11111111-1111-4111-8111-111111111111",
      procedi_org_slug: "clinica-teste",
      procedi_papel: "DONO",
      procedi_role_user_id_v2: "22222222-2222-4222-8222-222222222222",
    },
    texto: "1:13eab456",
    curto:
      "Clínica TestePacientesAgendamentoNovo PacienteConsultaBEbeatriz@teste.comUsuárioPacientesTodos ativos1·Sem agenda1sem agendamento futuroPlanos ativos1·Novos1est",
    cauda:
      "lano1MSMaria SouzaSem visita registradaPróximos aniversários1MSMaria SouzaAniversário · 10/05Em 216 diasAtualizado ao carregar a páginaPacientesAgendaEquipeMenu",
    escritas: [],
    cab: ["Clínica Teste", "beatriz@teste.com", "Pacientes"],
    botoes: [
      "Clínica Teste",
      "Agendamento",
      "Novo Paciente",
      "Consulta",
      "BEbeatriz@teste.comUsuário",
      "Todos ativos1·",
    ],
  },
  "orgs duas guardada B": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      procedi_org_id: "99999999-9999-4999-8999-999999999999",
      procedi_org_slug: "outra",
    },
    texto: "1:cae0761c",
    curto: "Não foi possível carregar os dados da clínica.Tentar de novoSair",
    cauda: "Não foi possível carregar os dados da clínica.Tentar de novoSair",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "orgs duas guardada fora": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      procedi_org_id: "zzz",
    },
    texto: "1:3f04f1a2",
    curto:
      "Em qual clínica você vai trabalhar agora?Você pode trocar depois, pelo nome da clínica no topo da tela.Clínica TesteOutra",
    cauda:
      "Em qual clínica você vai trabalhar agora?Você pode trocar depois, pelo nome da clínica no topo da tela.Clínica TesteOutra",
    escritas: [],
    cab: ["Em qual clínica você vai trabalhar agora?"],
    botoes: ["Clínica Teste", "Outra"],
  },
  "orgs duas": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:3f04f1a2",
    curto:
      "Em qual clínica você vai trabalhar agora?Você pode trocar depois, pelo nome da clínica no topo da tela.Clínica TesteOutra",
    cauda:
      "Em qual clínica você vai trabalhar agora?Você pode trocar depois, pelo nome da clínica no topo da tela.Clínica TesteOutra",
    escritas: [],
    cab: ["Em qual clínica você vai trabalhar agora?"],
    botoes: ["Clínica Teste", "Outra"],
  },
  // regravado 29/11: esperado antigo veio de OrgContext não-original
  "orgs id numerico": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:158b3b40",
    curto: "Nenhuma clínica selecionada.Tentar de novoSair",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSair",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "orgs objeto estranho": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:d2ad2f2b",
    curto:
      "Cadastrar ClínicaPreencha os dados da sua clínicaIdentificaçãoRazão social *Nome fantasia *CNPJ *Inscrição estadualInscrição municipalVocê pode preencher agora ",
    cauda:
      "strador / Gestor (Não atende pacientes)Você pode preencher agora ou depois em Configurações.Responsável técnicoNome do responsávelRegistro profissionalContinuar",
    escritas: [],
    cab: [
      "Cadastrar Clínica",
      "Identificação",
      "Contato",
      "Endereço",
      "Atuação do Fundador",
      "Responsável técnico",
    ],
    botoes: ["Buscar", "Continuar"],
  },
  "orgs organizacoes": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      "procedi.sidebar.desktopCollapsed": "0",
      procedi_org_id: "11111111-1111-4111-8111-111111111111",
      procedi_org_slug: "clinica-teste",
      procedi_papel: "DONO",
      procedi_role_user_id_v2: "22222222-2222-4222-8222-222222222222",
    },
    texto: "1:13eab456",
    curto:
      "Clínica TestePacientesAgendamentoNovo PacienteConsultaBEbeatriz@teste.comUsuárioPacientesTodos ativos1·Sem agenda1sem agendamento futuroPlanos ativos1·Novos1est",
    cauda:
      "lano1MSMaria SouzaSem visita registradaPróximos aniversários1MSMaria SouzaAniversário · 10/05Em 216 diasAtualizado ao carregar a páginaPacientesAgendaEquipeMenu",
    escritas: [],
    cab: ["Clínica Teste", "beatriz@teste.com", "Pacientes"],
    botoes: [
      "Clínica Teste",
      "Agendamento",
      "Novo Paciente",
      "Consulta",
      "BEbeatriz@teste.comUsuário",
      "Todos ativos1·",
    ],
  },
  "orgs uma guardada B": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      "procedi.sidebar.desktopCollapsed": "0",
      procedi_org_id: "11111111-1111-4111-8111-111111111111",
      procedi_org_slug: "clinica-teste",
      procedi_papel: "DONO",
      procedi_role_user_id_v2: "22222222-2222-4222-8222-222222222222",
    },
    texto: "1:13eab456",
    curto:
      "Clínica TestePacientesAgendamentoNovo PacienteConsultaBEbeatriz@teste.comUsuárioPacientesTodos ativos1·Sem agenda1sem agendamento futuroPlanos ativos1·Novos1est",
    cauda:
      "lano1MSMaria SouzaSem visita registradaPróximos aniversários1MSMaria SouzaAniversário · 10/05Em 216 diasAtualizado ao carregar a páginaPacientesAgendaEquipeMenu",
    escritas: [],
    cab: ["Clínica Teste", "beatriz@teste.com", "Pacientes"],
    botoes: [
      "Clínica Teste",
      "Agendamento",
      "Novo Paciente",
      "Consulta",
      "BEbeatriz@teste.comUsuário",
      "Todos ativos1·",
    ],
  },
  "orgs uma organizacaoId": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:158b3b40",
    curto: "Nenhuma clínica selecionada.Tentar de novoSair",
    cauda: "Nenhuma clínica selecionada.Tentar de novoSair",
    escritas: [],
    cab: [],
    botoes: ["Tentar de novo", "Sair"],
  },
  "orgs uma sem slug": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      "procedi.sidebar.desktopCollapsed": "0",
      procedi_org_id: "11111111-1111-4111-8111-111111111111",
      procedi_papel: "DONO",
      procedi_role_user_id_v2: "22222222-2222-4222-8222-222222222222",
    },
    texto: "1:13eab456",
    curto:
      "Clínica TestePacientesAgendamentoNovo PacienteConsultaBEbeatriz@teste.comUsuárioPacientesTodos ativos1·Sem agenda1sem agendamento futuroPlanos ativos1·Novos1est",
    cauda:
      "lano1MSMaria SouzaSem visita registradaPróximos aniversários1MSMaria SouzaAniversário · 10/05Em 216 diasAtualizado ao carregar a páginaPacientesAgendaEquipeMenu",
    escritas: [],
    cab: ["Clínica Teste", "beatriz@teste.com", "Pacientes"],
    botoes: [
      "Clínica Teste",
      "Agendamento",
      "Novo Paciente",
      "Consulta",
      "BEbeatriz@teste.comUsuário",
      "Todos ativos1·",
    ],
  },
  "orgs uma": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {
      "procedi.sidebar.desktopCollapsed": "0",
      procedi_org_id: "11111111-1111-4111-8111-111111111111",
      procedi_org_slug: "clinica-teste",
      procedi_papel: "DONO",
      procedi_role_user_id_v2: "22222222-2222-4222-8222-222222222222",
    },
    texto: "1:13eab456",
    curto:
      "Clínica TestePacientesAgendamentoNovo PacienteConsultaBEbeatriz@teste.comUsuárioPacientesTodos ativos1·Sem agenda1sem agendamento futuroPlanos ativos1·Novos1est",
    cauda:
      "lano1MSMaria SouzaSem visita registradaPróximos aniversários1MSMaria SouzaAniversário · 10/05Em 216 diasAtualizado ao carregar a páginaPacientesAgendaEquipeMenu",
    escritas: [],
    cab: ["Clínica Teste", "beatriz@teste.com", "Pacientes"],
    botoes: [
      "Clínica Teste",
      "Agendamento",
      "Novo Paciente",
      "Consulta",
      "BEbeatriz@teste.comUsuário",
      "Todos ativos1·",
    ],
  },
  "orgs vazio": {
    caminho: "/pacientes",
    sessao: ["activeView", "procedi_last_activity"],
    local: {},
    texto: "1:d2ad2f2b",
    curto:
      "Cadastrar ClínicaPreencha os dados da sua clínicaIdentificaçãoRazão social *Nome fantasia *CNPJ *Inscrição estadualInscrição municipalVocê pode preencher agora ",
    cauda:
      "strador / Gestor (Não atende pacientes)Você pode preencher agora ou depois em Configurações.Responsável técnicoNome do responsávelRegistro profissionalContinuar",
    escritas: [],
    cab: [
      "Cadastrar Clínica",
      "Identificação",
      "Contato",
      "Endereço",
      "Atuação do Fundador",
      "Responsável técnico",
    ],
    botoes: ["Buscar", "Continuar"],
  },
};
