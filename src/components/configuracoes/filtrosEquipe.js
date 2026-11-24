// Regras puras da lista de equipe (sem tela): busca, filtros, ordenação, contagens dos cartões,
// perfis fixados na barra e a leitura/gravação segura da chave do navegador.
import { formatCargoLabel } from "./gestaoUsuariosUtils";
import {
  compareMembersByHierarchy,
  contarPrecisamDeVoce,
  sortProfilesByHierarchy,
} from "./equipePrototypeUtils";

const ptBR = (a, b) =>
  String(a || "").localeCompare(String(b || ""), "pt-BR", { sensitivity: "base" });

export function nomeDaPessoa(u) {
  return u.nomeCompleto || u.usuarioNome || "Pessoa sem nome";
}

const doisDigitos = (n) => String(n).padStart(2, "0");

/** Nome do mês da data de hoje da clínica (ex.: "outubro"). */
export function nomeDoMes(hojeIso) {
  const [ano, mes] = String(hojeIso || "").split("-").map(Number);
  if (!ano || !mes) return "";
  return new Date(Date.UTC(ano, mes - 1, 1)).toLocaleDateString("pt-BR", {
    month: "long",
    timeZone: "UTC",
  });
}

/** Janela da agenda: do começo do período até o último dia do mês de hoje. */
export function intervaloDaAgenda(hojeIso, periodo) {
  const [ano, mes] = String(hojeIso).split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  const fim = `${ano}-${doisDigitos(mes)}-${doisDigitos(ultimoDia)}`;
  if (periodo === "ano") return { inicio: `${ano}-01-01`, fim };
  if (periodo === "3m") {
    const inicioMes = new Date(Date.UTC(ano, mes - 3, 1));
    return {
      inicio: `${inicioMes.getUTCFullYear()}-${doisDigitos(inicioMes.getUTCMonth() + 1)}-01`,
      fim,
    };
  }
  return { inicio: `${ano}-${doisDigitos(mes)}-01`, fim };
}

const profissionalDe = (a) => a.profissionalRoleUserId || a.roleUserId;
const realizadoNoMes = (a, hojeIso) =>
  String(a.statusCodigo).toUpperCase() === "REALIZADO" &&
  Boolean(a.dataAgendamento?.startsWith(String(hojeIso).slice(0, 7)));

/** Agendamentos de uma pessoa que passam no teste `cond`. Agenda ainda nula = nenhum. */
export function agendamentosDaPessoa(agenda, u, cond = () => true) {
  if (!agenda) return [];
  return agenda.filter((a) => profissionalDe(a) === u.id && cond(a));
}

export const realizadosNoMes = (agenda, u, hojeIso) =>
  agendamentosDaPessoa(agenda, u, (a) => realizadoNoMes(a, hojeIso));

/** Números dos cartões do topo. */
export function calcularStats(usuarios, agenda, hojeIso) {
  const ativos = usuarios.filter((u) => u.ativo !== false);
  return {
    ativos: ativos.length,
    atendem: ativos.filter((u) => u.apareceNaAgenda === true).length,
    hoje: (agenda || []).filter((a) => a.dataAgendamento === hojeIso).length,
    mes: (agenda || []).filter((a) => realizadoNoMes(a, hojeIso)).length,
    precisam: contarPrecisamDeVoce(usuarios),
  };
}

/** Quantidade de filtros ligados (a busca conta 1). */
export function contarFiltrosAtivos({
  searchName = "",
  effectiveStatusFilters = [],
  effectiveProfileIds = [],
  effectiveAgendaFilters = [],
  selectedAtendimentoFilters = [],
  statusFilter = "",
}) {
  return (
    (searchName.trim() ? 1 : 0) +
    effectiveStatusFilters.length +
    effectiveProfileIds.length +
    effectiveAgendaFilters.length +
    selectedAtendimentoFilters.length +
    (statusFilter && !["ativos", "inativos"].includes(statusFilter) ? 1 : 0)
  );
}

/**
 * Aplica busca e filtros (E entre grupos, OU dentro do grupo) e ordena.
 * `f` traz os filtros já resolvidos e os dados que a ordenação por hierarquia precisa.
 */
export function filtrarEOrdenarEquipe(usuarios, f) {
  const {
    searchName = "",
    effectiveProfileIds = [],
    effectiveStatusFilters = [],
    effectiveAgendaFilters = [],
    selectedAtendimentoFilters = [],
    statusFilter = "",
    agenda = null,
    hojeIso,
    sortOption = "hier",
    perfisAcesso = [],
    permissionsByProfile = {},
    permissoes = [],
  } = f;
  const nameOf = nomeDaPessoa;
  const busca = searchName.trim().toLocaleLowerCase("pt-BR");
  const doDia = (a) => a.dataAgendamento === hojeIso;
  const nomeDoPerfil = (u) =>
    perfisAcesso.find((p) => String(p.id) === String(u.perfilAcessoId))?.nome ||
    u.perfilAcessoNome ||
    "";

  // Calculado aqui (não em sortedProfiles, declarado mais abaixo): mesma ordem de hierarquia do perfil.
  const porHierarquia = compareMembersByHierarchy(
    sortProfilesByHierarchy(perfisAcesso, permissionsByProfile, permissoes),
    nameOf,
  );

  const filtrados = usuarios.filter((u) => {
    const ativo = u.ativo !== false;
    if (busca) {
      const texto = [
        nameOf(u),
        u.email,
        u.telefone ?? u.telefoneCelular,
        formatCargoLabel(u.roleName),
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("pt-BR");
      if (!texto.includes(busca)) return false;
    }
    if (effectiveProfileIds.length > 0 && !effectiveProfileIds.includes(String(u.perfilAcessoId))) {
      return false;
    }
    let matchesStatus = true;
    const querAtivos = effectiveStatusFilters.includes("ativos");
    const querInativos = effectiveStatusFilters.includes("inativos");
    if (querAtivos && !querInativos) matchesStatus = ativo;
    if (querInativos && !querAtivos) matchesStatus = u.ativo === false;
      if (effectiveStatusFilters.includes("semperfil") && !(u.ativo !== false && !u.perfilAcessoId)) {
        matchesStatus = false;
      }
    if (!matchesStatus) return false;

    const querSim = effectiveAgendaFilters.includes("yes");
    const querNao = effectiveAgendaFilters.includes("no");
    if (querSim && !querNao && !(ativo && u.apareceNaAgenda === true)) return false;
    if (querNao && !querSim && u.apareceNaAgenda === true) return false;

    // Sem agenda carregada, o filtro de atendimento não casa ninguém.
    if (selectedAtendimentoFilters.includes("hoje") && agendamentosDaPessoa(agenda, u, doDia).length === 0) {
      return false;
    }
    if (selectedAtendimentoFilters.includes("mes") && realizadosNoMes(agenda, u, hojeIso).length === 0) {
      return false;
    }

    // Filtro legado de situação (agenda, hoje, mes): mesmos testes, por cima dos demais.
    if (statusFilter === "agenda" && !(ativo && u.apareceNaAgenda === true)) return false;
    if (statusFilter === "hoje" && agendamentosDaPessoa(agenda, u, doDia).length === 0) return false;
    if (statusFilter === "mes" && realizadosNoMes(agenda, u, hojeIso).length === 0) return false;
    return true;
  });

  return filtrados.sort((a, b) => {
      if (sortOption === "hier") return porHierarquia(a, b);
    if (sortOption === "za") return ptBR(nameOf(b), nameOf(a));
    if (sortOption === "perfil") {
      return ptBR(nomeDoPerfil(a), nomeDoPerfil(b)) || ptBR(nameOf(a), nameOf(b));
    }
    if (sortOption === "atendimentos") {
      const diferenca =
        realizadosNoMes(agenda, b, hojeIso).length - realizadosNoMes(agenda, a, hojeIso).length;
      return diferenca || ptBR(nameOf(a), nameOf(b));
    }
    return ptBR(nameOf(a), nameOf(b));
  });
}

// ---- Perfis fixados na barra (guardados por clínica no navegador) ----

const PADRAO_FIXADOS = 7;
const chaveFixados = (orgId) => `procedi_pinned_profiles_${orgId}`;

/** Lista guardada de ids (texto) ou nulo: ausente, inválida ou navegador sem armazenamento. */
export function lerFixados(orgId) {
  try {
    const bruto = window.localStorage.getItem(chaveFixados(orgId));
    if (bruto == null) return null;
    const lista = JSON.parse(bruto);
    return Array.isArray(lista) ? lista.map(String) : null;
  } catch {
    return null;
  }
}

export function gravarFixados(orgId, lista) {
  try {
    window.localStorage.setItem(chaveFixados(orgId), JSON.stringify(lista));
  } catch {
    // sem armazenamento: a barra só não lembra a escolha
  }
}

/** Fixados que valem agora: a lista guardada ou, se vazia, os 7 primeiros da ordem de hierarquia. */
export function fixadosEfetivos(guardados, perfisOrdenados) {
  if (Array.isArray(guardados) && guardados.length > 0) return guardados.map(String);
  return perfisOrdenados.slice(0, PADRAO_FIXADOS).map((p) => String(p.id));
}
