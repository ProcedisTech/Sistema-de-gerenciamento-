// Dados da ficha da pessoa: constantes e funções puras de data e agenda e o hook que calcula
// tudo o que a ficha deriva do que o pai entrega (agenda, pacientes, horários e permissões).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  disponibilidadeApi,
  equipeApi,
  getApiErrorToastMessage,
  pacientesApi,
} from "../../services/api";
import { menuParaFuncoes } from "../layout/navGrupos";
import {
  effectiveProfilePermissions,
  summarizeModules,
} from "./equipePrototypeUtils";
import {
  formatarDataCalendario,
  idadeEm,
  minutosDaHora,
} from "../../utils/datasClinica";

export const TABS = [
  ["geral", "Visão geral"],
  ["agenda", "Agenda"],
  ["atend", "Atendimentos"],
  ["pacs", "Pacientes"],
  ["acesso", "Acesso"],
  ["hist", "Histórico"],
];
export const ETIQUETAS_NIVEL = {
  1: "Só ver",
  2: "Ver e editar",
  3: "Tudo",
  0: "Sem acesso",
};
// Segunda a domingo; o número é o dia da semana da data (domingo = 0), igual ao da disponibilidade.
export const WEEK_DAYS = [
  [1, "Segunda"],
  [2, "Terça"],
  [3, "Quarta"],
  [4, "Quinta"],
  [5, "Sexta"],
  [6, "Sábado"],
  [0, "Domingo"],
];
const PERIODOS = [
  ["mes", "Este mês"],
  ["3m", "Últimos 3 meses"],
  ["ano", "Este ano"],
];
const DIA_CURTO = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIA_LONGO = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
const MES_CURTO = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];
const addDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return calendarIso(d);
};
const diaSemanaDe = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const segundaDe = (iso) => addDias(iso, -((diaSemanaDe(iso) + 6) % 7));
const minutosDe = (a) => {
  const from = timeMinutes(a?.horaInicio);
  const to = timeMinutes(a?.horaFim);
  return from != null && to != null && to >= from ? to - from : 0;
};
const horasTxt = (min) => {
  const h = Math.floor(min / 60),
    m = min % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
};
export {
  PERIODOS,
  DIA_CURTO,
  DIA_LONGO,
  MES_CURTO,
  addDias,
  diaSemanaDe,
  segundaDe,
  minutosDe,
  horasTxt,
};

// "AAAA-MM-DD" de uma data em UTC (as datas de calendário daqui são meio-dia UTC).
export function calendarIso(d) {
  const dois = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${dois(d.getUTCMonth() + 1)}-${dois(d.getUTCDate())}`;
}
export const dateLabel = (iso) => formatarDataCalendario(iso, "curta");
export function timeMinutes(hhmm) {
  const minutos = minutosDaHora(String(hhmm ?? "").slice(0, 5));
  return Number.isNaN(minutos) ? null : minutos;
}
export const status = (a) => String(a?.statusCodigo || "").toUpperCase();
const ROTULO_STATUS = {
  REALIZADO: "Realizado",
  FALTOU: "Faltou",
  FALTA: "Faltou",
  CANCELADO: "Cancelado",
  AGENDADO: "Agendado",
  CONFIRMADO: "Confirmado",
};
export const statusLabel = (a) => ROTULO_STATUS[status(a)] || status(a) || "—";
export const statusClass = (a) => {
  const s = status(a);
  if (s === "REALIZADO") return "ok";
  if (s === "FALTOU" || s === "FALTA") return "no";
  return "";
};
export const procedure = (a) =>
  a?.catalogoProcedimentoNome ||
  a?.tipoProcedimentoNome ||
  "Procedimento não informado";
export const duration = (a) => {
  const minutos = minutosDe(a);
  return minutos > 0 ? `${minutos} min` : "—";
};
export function initials(nome) {
  const palavras = String(nome || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!palavras.length) return "?";
  return palavras
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

const TRATAMENTOS = new Set(["dr", "dra", "enf", "prof", "profa", "sr", "sra"]);
/** Primeiro nome para os textos da tela. Com tratamento na frente (Dra., Enf.), ele fica junto do nome. */
export function resolveFriendlyName(nomeCompleto) {
  const palavras = String(nomeCompleto || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!palavras.length) return "Colaborador";
  const trat = palavras[0].toLowerCase().replace(/\.$/, "");
  if (TRATAMENTOS.has(trat) && palavras.length > 1)
    return `${palavras[0]} ${palavras[1]}`;
  return palavras[0];
}

/** Dia 1 do período escolhido: o mês de hoje, os 2 meses anteriores com ele ("3m") ou o ano de hoje. */
export function inicioDoPeriodo(hojeIso, periodo) {
  if (!hojeIso) return "";
  if (periodo === "ano") return `${hojeIso.slice(0, 4)}-01-01`;
  if (periodo === "mes") return `${hojeIso.slice(0, 7)}-01`;
  const meses =
    Number(hojeIso.slice(0, 4)) * 12 + Number(hojeIso.slice(5, 7)) - 1 - 2;
  return `${Math.floor(meses / 12)}-${String((meses % 12) + 1).padStart(2, "0")}-01`;
}

/** Módulos que a tela mostra: os que têm função no catálogo (o Dono mantém a Agenda de qualquer jeito). */
export const modulosComFuncao = (lista, owner) =>
  lista.filter((m) => m.tot > 0 || (owner && m.key === "agenda"));

const SEM_ITENS = [];
const SEM_CAMPOS = {};
const FILTROS_INICIAIS = {
  busca: "",
  status: "ativos",
  genero: "todos",
  faixa: "todos",
  ordem: "recente",
  popover: false,
};
const AGENDA_OPCAO_INICIAL = { gravando: "", erro: "" };
const comoLista = (resposta) =>
  Array.isArray(resposta) ? resposta : (resposta?.content ?? []);
// Resposta do horário: lista direta, grade da clínica (seguirHorarioClinica) ou turnos próprios.
const linhasDeHorario = (resposta) => {
  if (Array.isArray(resposta)) return resposta;
  if (resposta?.seguirHorarioClinica) return resposta.gradeClinica ?? SEM_ITENS;
  return resposta?.turnos ?? SEM_ITENS;
};
const sexoDaFicha = (ficha) => {
  const inicial = String(ficha?.sexo || "")
    .trim()
    .charAt(0)
    .toLowerCase();
  return inicial === "m" || inicial === "f" ? inicial : "";
};

/**
 * Tudo o que a ficha calcula sobre a pessoa. `pessoa` é a do pai; a que sai daqui já tem o que o
 * cadastro devolveu ao salvar (o id é sempre o do pai). `escopo` = "orgId:pessoa.id": o que é
 * local da pessoa volta ao início quando ele muda.
 */
export function useEquipePessoaDados({
  pessoa: pessoaPai,
  orgId,
  escopo,
  isSelf,
  perfil,
  permissoes,
  permissoesPerfil,
  loadingPermissoes,
  permissoesError,
  agenda,
  hojeIso,
  canManageUsers,
  canSeeAgenda,
  canManageDisponibilidade,
  onDisponibilidade,
  onDisponibilidadeInvalidate,
  onEquipeInvalidate,
  periodo,
  agendaSemana,
  agendaDia,
  atendBusca,
  atendProc,
  pacienteAbertoId,
}) {
  // ---- pessoa efetiva e escopo -------------------------------------------------------------
  const [locais, setLocais] = useState({ escopo, campos: SEM_CAMPOS });
  const camposLocais = locais.escopo === escopo ? locais.campos : SEM_CAMPOS;
  const pessoa = useMemo(
    () => ({ ...pessoaPai, ...camposLocais, id: pessoaPai.id }),
    [pessoaPai, camposLocais],
  );
  const mesclarPessoa = useCallback(
    (campos) => {
      const novos = { ...campos };
      delete novos.id;
      setLocais((atual) => ({
        escopo,
        campos: {
          ...(atual.escopo === escopo ? atual.campos : SEM_CAMPOS),
          ...novos,
        },
      }));
    },
    [escopo],
  );
  // Respostas assíncronas conferem se o escopo ainda é o mesmo antes de gravar estado.
  const escopoAtivo = useRef(escopo);
  useEffect(() => {
    escopoAtivo.current = escopo;
    return () => {
      escopoAtivo.current = null;
    };
  }, [escopo]);

  // ---- quem é a pessoa e o que ela pode ----------------------------------------------------
  const nome = pessoa.nomeCompleto || pessoa.usuarioNome || "Pessoa sem nome";
  const first = resolveFriendlyName(pessoa.nomeCompleto || pessoa.usuarioNome);
  const owner =
    String(perfil?.codigo || pessoa.perfilAcessoCodigo || "").toUpperCase() ===
    "DONO";
  const attends = pessoa.apareceNaAgenda === true && pessoa.ativo !== false;
  const permissionUnavailable = Boolean(loadingPermissoes || permissoesError);
  const idDaFuncao = (codigo) =>
    permissoes.find((p) => p.codigo === codigo)?.permissaoId;
  const idMultiAgendas = idDaFuncao("AGENDA_MULTI_VER");
  const agendaMultiVer =
    pessoa.agendaMultiVer ??
    (idMultiAgendas != null && permissoesPerfil.includes(idMultiAgendas));
  const effectiveIds = useMemo(() => {
    if (!owner) return permissoesPerfil;
    const marcadas = [];
    const idAparecer = permissoes.find(
      (p) => p.codigo === "AGENDA_APARECER",
    )?.permissaoId;
    const idMulti = permissoes.find(
      (p) => p.codigo === "AGENDA_MULTI_VER",
    )?.permissaoId;
    if (pessoa.apareceNaAgenda && idAparecer != null) marcadas.push(idAparecer);
    if (agendaMultiVer && idMulti != null) marcadas.push(idMulti);
    return effectiveProfilePermissions(
      { codigo: "DONO" },
      marcadas,
      permissoes,
    );
  }, [
    owner,
    permissoes,
    permissoesPerfil,
    pessoa.apareceNaAgenda,
    agendaMultiVer,
  ]);
  const modules = useMemo(
    () =>
      permissionUnavailable
        ? []
        : modulosComFuncao(summarizeModules(permissoes, effectiveIds), owner),
    [permissionUnavailable, permissoes, effectiveIds, owner],
  );

  // ---- agenda da própria pessoa ------------------------------------------------------------
  const ownAgenda = useMemo(
    () =>
      agenda
        .filter(
          (a) =>
            String(a.profissionalRoleUserId ?? a.roleUserId ?? "") ===
              String(pessoa.id) && a.pacienteId,
        )
        .sort(
          (a, b) =>
            String(a.dataAgendamento).localeCompare(
              String(b.dataAgendamento),
            ) ||
            String(a.horaInicio || "").localeCompare(
              String(b.horaInicio || ""),
            ),
        ),
    [agenda, pessoa.id],
  );
  const hoje7 = hojeIso ? addDias(hojeIso, 7) : "";
  const today = useMemo(
    () => ownAgenda.filter((a) => a.dataAgendamento === hojeIso),
    [ownAgenda, hojeIso],
  );
  const upcoming = useMemo(
    () =>
      ownAgenda.filter(
        (a) =>
          a.dataAgendamento > hojeIso &&
          a.dataAgendamento <= hoje7 &&
          !["CANCELADO", "REALIZADO", "FALTOU", "FALTA"].includes(status(a)),
      ),
    [ownAgenda, hojeIso, hoje7],
  );
  const monthDone = useMemo(
    () =>
      ownAgenda.filter(
        (a) =>
          status(a) === "REALIZADO" &&
          String(a.dataAgendamento).slice(0, 7) === String(hojeIso).slice(0, 7),
      ),
    [ownAgenda, hojeIso],
  );
  // Top 4 procedimentos realizados no mês de hoje (o seletor de período não mexe nisto).
  const topProcedimentos = useMemo(() => {
    const contagem = new Map();
    monthDone.forEach((a) =>
      contagem.set(procedure(a), (contagem.get(procedure(a)) || 0) + 1),
    );
    return [...contagem.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [monthDone]);
  const selectedPeriod = inicioDoPeriodo(hojeIso, periodo);
  const history = useMemo(
    () =>
      ownAgenda.filter((a) =>
        ["REALIZADO", "FALTOU", "FALTA"].includes(status(a)),
      ),
    [ownAgenda],
  );
  const periodHistory = useMemo(
    () =>
      history.filter(
        (a) =>
          a.dataAgendamento >= selectedPeriod && a.dataAgendamento <= hojeIso,
      ),
    [history, selectedPeriod, hojeIso],
  );

  // ---- fichas dos pacientes (inativos e ativos), carregadas ao montar e ao trocar de clínica --
  const [fichas, setFichas] = useState({
    orgId,
    mapa: new Map(),
    inativos: new Set(),
  });
  useEffect(() => {
    let vivo = true;
    const tentar = async (buscar, opcoes) => {
      try {
        return comoLista(await buscar(opcoes));
      } catch {
        return [];
      }
    };
    (async () => {
      const buscarInativos =
        pacientesApi?.listInativos ?? pacientesApi?.inativos;
      const inativos = await tentar((o) => buscarInativos(o), { size: 500 });
      const todos = await tentar((o) => pacientesApi.list(o), { size: 500 });
      if (!vivo) return;
      const mapa = new Map();
      const idsInativos = new Set();
      [...inativos, ...todos].forEach((p) => {
        if (p?.id == null) return;
        const chave = String(p.id);
        mapa.set(chave, { ...mapa.get(chave), ...p });
      });
      inativos.forEach((p) => p?.id != null && idsInativos.add(String(p.id)));
      mapa.forEach((p, chave) => p.ativo === false && idsInativos.add(chave));
      setFichas({ orgId, mapa, inativos: idsInativos });
    })();
    return () => {
      vivo = false;
    };
  }, [orgId]);
  const patientDetailsMap = fichas.mapa;
  const inactivePatientIds = fichas.inativos;

  // Pacientes do período: só atendimentos realizados, um item por paciente.
  const patients = useMemo(() => {
    const porPaciente = new Map();
    const realizados = periodHistory.filter((a) => status(a) === "REALIZADO");
    realizados.forEach((a) => {
      const chave = String(a.pacienteId);
      const ficha = patientDetailsMap.get(chave);
      const antes = porPaciente.get(chave);
      const sexo = sexoDaFicha(ficha);
      porPaciente.set(chave, {
        id: a.pacienteId,
        name:
          a.pacienteNome ||
          ficha?.nomeCompleto ||
          ficha?.nome ||
          "Paciente não informado",
        photo: a.pacienteFotoUrl || ficha?.fotoPerfilUrl || "",
        cpf: a.pacienteCpf || ficha?.cpf || "",
        // A inatividade gruda: um atendimento com o paciente inativo marca o paciente todo.
        ativo: !(
          antes?.ativo === false ||
          inactivePatientIds.has(chave) ||
          a.pacienteAtivo === false ||
          ficha?.ativo === false
        ),
        nascimento: ficha?.dataNascimento || "",
        sexKey: sexo,
        sexo: sexo === "m" ? "Masculino" : sexo === "f" ? "Feminino" : "",
        atendimentos: (antes?.atendimentos || 0) + 1,
        primeiro:
          antes && antes.primeiro < a.dataAgendamento
            ? antes.primeiro
            : a.dataAgendamento,
        ultimo:
          antes && antes.ultimo > a.dataAgendamento
            ? antes.ultimo
            : a.dataAgendamento,
      });
    });
    return [...porPaciente.values()];
  }, [periodHistory, inactivePatientIds, patientDetailsMap]);

  // ---- filtros e ordenação da aba Pacientes (voltam ao padrão ao trocar de pessoa ou clínica) --
  const [filtrosBrutos, setFiltrosBrutos] = useState({
    escopo,
    ...FILTROS_INICIAIS,
  });
  const filtros =
    filtrosBrutos.escopo === escopo ? filtrosBrutos : FILTROS_INICIAIS;
  const mudarFiltros = useCallback(
    (parcial) =>
      setFiltrosBrutos((atual) => ({
        ...(atual.escopo === escopo ? atual : FILTROS_INICIAIS),
        ...parcial,
        escopo,
      })),
    [escopo],
  );
  const filterPopoverRef = useRef(null);
  const popoverAberto = filtros.popover;
  useEffect(() => {
    if (!popoverAberto) return undefined;
    const aoClicar = (e) => {
      if (
        filterPopoverRef.current &&
        !filterPopoverRef.current.contains(e.target)
      ) {
        mudarFiltros({ popover: false });
      }
    };
    const aoTeclar = (e) => {
      if (e.key === "Escape") mudarFiltros({ popover: false });
    };
    document.addEventListener("mousedown", aoClicar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [popoverAberto, mudarFiltros]);
  const activeFiltersCount =
    Number(filtros.status !== "ativos") +
    Number(filtros.genero !== "todos") +
    Number(filtros.faixa !== "todos");
  const limparFiltros = useCallback(
    () => mudarFiltros({ status: "ativos", genero: "todos", faixa: "todos" }),
    [mudarFiltros],
  );
  const displayedPatients = useMemo(() => {
    const busca = filtros.busca.trim().toLowerCase();
    const comIdade = patients.map((p) => ({
      ...p,
      age: idadeEm(p.nascimento, hojeIso),
    }));
    const filtrados = comIdade.filter((p) => {
      if (busca) {
        if (!p.name.toLowerCase().includes(busca)) return false;
      } else if (
        filtros.status === "ativos"
          ? p.ativo === false
          : filtros.status === "inativos" && p.ativo !== false
      ) {
        return false;
      }
      if (filtros.genero !== "todos" && p.sexKey !== filtros.genero)
        return false;
      if (filtros.faixa === "todos") return true;
      if (p.age == null) return false;
      if (filtros.faixa === "menor") return p.age < 18;
      if (filtros.faixa === "adulto") return p.age >= 18 && p.age <= 59;
      if (filtros.faixa === "idoso") return p.age >= 60;
      return true;
    });
    const porNome = (a, b) => a.name.localeCompare(b.name, "pt-BR");
    const ordens = {
      recente: (a, b) => b.ultimo.localeCompare(a.ultimo),
      antigo: (a, b) => a.ultimo.localeCompare(b.ultimo),
      mais_atendimentos: (a, b) => b.atendimentos - a.atendimentos,
      primeiro_atendimento: (a, b) => a.primeiro.localeCompare(b.primeiro),
      nome_asc: porNome,
      nome_desc: (a, b) => porNome(b, a),
      idade_menor: (a, b) => (a.age ?? 999) - (b.age ?? 999),
      idade_maior: (a, b) => (b.age ?? -1) - (a.age ?? -1),
    };
    return filtrados.sort(ordens[filtros.ordem] || ordens.recente);
  }, [patients, filtros, hojeIso]);
  const patientCounts = useMemo(() => {
    const inativos = patients.filter((p) => p.ativo === false).length;
    return {
      ativos: patients.length - inativos,
      inativos,
      total: patients.length,
    };
  }, [patients]);

  // ---- horário de atendimento (3.2) --------------------------------------------------------
  const canReadAvailability = Boolean(
    pessoa.id && (canSeeAgenda || isSelf || canManageUsers),
  );
  const [recarga, setRecarga] = useState(0);
  const chaveHorario = `${orgId ?? ""}|${pessoa.id}|${recarga}`;
  const [horarioBruto, setHorarioBruto] = useState(null);
  useEffect(() => {
    if (!canReadAvailability) return undefined;
    const controle = new AbortController();
    disponibilidadeApi
      .buscar(pessoa.id, { signal: controle.signal })
      .then((resposta) => {
        if (controle.signal.aborted) return;
        setHorarioBruto({
          chave: chaveHorario,
          data: linhasDeHorario(resposta),
          error: "",
        });
      })
      .catch((e) => {
        if (controle.signal.aborted) return;
        setHorarioBruto({
          chave: chaveHorario,
          data: SEM_ITENS,
          error: getApiErrorToastMessage(
            e,
            "Não foi possível carregar os horários.",
          ),
        });
      });
    return () => controle.abort();
  }, [canReadAvailability, chaveHorario, pessoa.id]);
  const availability = useMemo(() => {
    if (!canReadAvailability)
      return { data: SEM_ITENS, loading: false, error: "" };
    if (horarioBruto?.chave !== chaveHorario)
      return { data: SEM_ITENS, loading: true, error: "" };
    return {
      data: horarioBruto.data,
      loading: false,
      error: horarioBruto.error,
    };
  }, [canReadAvailability, horarioBruto, chaveHorario]);
  const refreshAvailability = useCallback(() => {
    setRecarga((n) => n + 1);
    onDisponibilidadeInvalidate?.({ scope: "role", roleUserId: pessoa.id });
  }, [onDisponibilidadeInvalidate, pessoa.id]);
  const [showAvailabilityBruto, setShowAvailabilityBruto] = useState({
    escopo,
    aberto: false,
  });
  const showAvailability =
    showAvailabilityBruto.escopo === escopo && showAvailabilityBruto.aberto;
  const setShowAvailability = useCallback(
    (aberto) => setShowAvailabilityBruto({ escopo, aberto }),
    [escopo],
  );

  // ---- interruptores de agenda do Dono (aparecer na agenda, ver múltiplas agendas) ----------
  const [agendaOpcaoBruta, setAgendaOpcaoBruta] = useState({
    escopo,
    ...AGENDA_OPCAO_INICIAL,
  });
  const agendaOpcao =
    agendaOpcaoBruta.escopo === escopo
      ? agendaOpcaoBruta
      : AGENDA_OPCAO_INICIAL;
  const savingAgenda = agendaOpcao.gravando;
  const agendaOptionError = agendaOpcao.erro;
  const saveAgendaOption = useCallback(
    async (campo, ligado) => {
      if (!owner || !isSelf || savingAgenda) return;
      const doPedido = escopo;
      const marcar = (parcial) => {
        if (escopoAtivo.current !== doPedido) return;
        setAgendaOpcaoBruta((atual) => ({
          ...(atual.escopo === doPedido ? atual : AGENDA_OPCAO_INICIAL),
          ...parcial,
          escopo: doPedido,
        }));
      };
      marcar({ gravando: campo, erro: "" });
      try {
        const base =
          pessoa.roleId && pessoa.usuarioId
            ? pessoa
            : await equipeApi.get(pessoa.id);
        await equipeApi.update(pessoa.id, {
          usuarioId: base.usuarioId,
          roleId: base.roleId,
          [campo]: ligado,
        });
        if (escopoAtivo.current !== doPedido) return;
        mesclarPessoa({ [campo]: ligado });
        onEquipeInvalidate?.();
        refreshAvailability();
      } catch (e) {
        marcar({
          erro: getApiErrorToastMessage(
            e,
            "Não foi possível salvar a opção da agenda.",
          ),
        });
      } finally {
        marcar({ gravando: "" });
      }
    },
    [
      owner,
      isSelf,
      savingAgenda,
      escopo,
      pessoa,
      mesclarPessoa,
      onEquipeInvalidate,
      refreshAvailability,
    ],
  );

  const periodoRotulo = PERIODOS.find(([v]) => v === periodo)?.[1] || "";
  const podeEditarHorario =
    canManageDisponibilidade ?? Boolean(onDisponibilidade);
  const abrirHorario = () =>
    onDisponibilidade
      ? onDisponibilidade(pessoa, refreshAvailability)
      : setShowAvailability(true);
  // Visão geral: o dia de hoje (sem cancelados) e o próximo ainda por atender.
  const hojeVivos = today.filter((a) => status(a) !== "CANCELADO");
  const hojeFeitos = hojeVivos.filter((a) => status(a) === "REALIZADO");
  const hojeProximo = hojeVivos.find(
    (a) => !["REALIZADO", "FALTOU", "FALTA"].includes(status(a)),
  );
  // Agenda: a semana (segunda a domingo) só com o que já foi carregado.
  const semanaIni = hojeIso ? agendaSemana || segundaDe(hojeIso) : "";
  const semanaDias = semanaIni
    ? Array.from({ length: 7 }, (_, i) => addDias(semanaIni, i))
    : [];
  const diaSel = agendaDia || hojeIso;
  const turnosDoDia = (iso) =>
    (availability?.data || []).filter(
      (r) => Number(r.diaSemana) === diaSemanaDe(iso) && r.ativo !== false,
    );
  // Carregado = de selectedPeriod ao fim do mês de hojeIso (mesma conta da busca em GestaoUsuariosView).
  const fimDoMes = hojeIso
    ? `${hojeIso.slice(0, 7)}-${String(new Date(Date.UTC(+hojeIso.slice(0, 4), +hojeIso.slice(5, 7), 0)).getUTCDate()).padStart(2, "0")}`
    : "";
  const foraDoCarregado = (iso) =>
    !!hojeIso && (iso < selectedPeriod || iso > fimDoMes);
  const temHorario = (availability?.data || []).some((r) => r.ativo !== false);
  const agendaDoDia = (iso) =>
    ownAgenda.filter(
      (a) => a.dataAgendamento === iso && status(a) !== "CANCELADO",
    );
  // Atendimentos: busca por paciente e chip por procedimento sobre o período.
  const atendProcs = useMemo(
    () =>
      Object.entries(
        periodHistory.reduce((map, a) => {
          map[procedure(a)] = (map[procedure(a)] || 0) + 1;
          return map;
        }, {}),
      ).sort((a, b) => b[1] - a[1]),
    [periodHistory],
  );
  const procAtivo = atendProcs.some(([n]) => n === atendProc) ? atendProc : "";
  const buscaAtend = atendBusca.trim().toLowerCase();
  const atendLista = useMemo(
    () =>
      periodHistory.filter(
        (a) =>
          (!procAtivo || procedure(a) === procAtivo) &&
          (!buscaAtend ||
            (a.pacienteNome || "").toLowerCase().includes(buscaAtend)),
      ),
    [periodHistory, procAtivo, buscaAtend],
  );
  const atendFeitos = useMemo(
    () => atendLista.filter((a) => status(a) === "REALIZADO"),
    [atendLista],
  );
  const atendFaltas = atendLista.length - atendFeitos.length;
  const atendTotalMin = useMemo(
    () => atendFeitos.reduce((sum, a) => sum + minutosDe(a), 0),
    [atendFeitos],
  );
  const atendPacientes = useMemo(
    () => new Set(atendFeitos.map((a) => a.pacienteId)).size,
    [atendFeitos],
  );
  // Pacientes: a ficha do profissional com o paciente, dentro da aba.
  const pacAberto = patients.find(
    (p) => String(p.id) === String(pacienteAbertoId),
  );
  const pacAtendimentos = useMemo(
    () =>
      pacAberto
        ? periodHistory
            .filter(
              (a) =>
                status(a) === "REALIZADO" &&
                String(a.pacienteId) === String(pacAberto.id),
            )
            .reverse()
        : [],
    [pacAberto, periodHistory],
  );
  // Quem não atende: o que a pessoa pode fazer, o que não pode e o menu que ela vê.
  const comAcesso = modules.filter((m) => m.k !== "0");
  const semAcesso = modules.filter((m) => m.k === "0");
  const menuGrupos =
    !attends && !permissionUnavailable
      ? (() => {
          const ids = new Set(effectiveIds);
          return menuParaFuncoes(
            new Set(
              permissoes
                .filter((p) => ids.has(p.permissaoId))
                .map((p) => p.codigo),
            ),
          );
        })()
      : [];

  return {
    // pessoa e identidade
    pessoa,
    mesclarPessoa,
    escopoAtivo,
    nome,
    first,
    owner,
    attends,
    // permissões e módulos
    permissionUnavailable,
    effectiveIds,
    agendaMultiVer,
    modules,
    comAcesso,
    semAcesso,
    menuGrupos,
    // agenda
    hojeIso,
    ownAgenda,
    today,
    upcoming,
    monthDone,
    topProcedimentos,
    history,
    periodHistory,
    selectedPeriod,
    periodoRotulo,
    hojeVivos,
    hojeFeitos,
    hojeProximo,
    semanaIni,
    semanaDias,
    diaSel,
    turnosDoDia,
    fimDoMes,
    foraDoCarregado,
    temHorario,
    agendaDoDia,
    // atendimentos
    atendProcs,
    procAtivo,
    buscaAtend,
    atendLista,
    atendFeitos,
    atendFaltas,
    atendTotalMin,
    atendPacientes,
    // pacientes
    patients,
    patientDetailsMap,
    inactivePatientIds,
    pacAberto,
    pacAtendimentos,
    displayedPatients,
    patientCounts,
    filtrosPacientes: filtros,
    mudarFiltrosPacientes: mudarFiltros,
    filterPopoverRef,
    activeFiltersCount,
    limparFiltros,
    // horário
    availability,
    canReadAvailability,
    refreshAvailability,
    showAvailability,
    setShowAvailability,
    podeEditarHorario,
    abrirHorario,
    // interruptores de agenda do Dono
    saveAgendaOption,
    savingAgenda,
    agendaOptionError,
  };
}
