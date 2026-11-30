// Lista de pessoas da equipe: cartões de filtro rápido, busca, filtros, ordenação, filtros ligados,
// cabeçalho de colunas e linhas. A barra de perfis fica em volta (BarraPerfis).
// Todo o visual vem de classes Tailwind aqui mesmo: nada aqui depende de classe de um ancestral.
import React from "react";
import { FiltrosFolha } from "./FiltrosFolha";
import PrototypeIcon from "./PrototypeIcon";
import { BarraPerfis } from "./BarraPerfis";
import { initialsFromName } from "../../utils/agendaAvatarUtils";
import { perfilFotoDisplaySrc } from "../layout/identityDisplay";
import { formatCargoLabel } from "./gestaoUsuariosUtils";
import {
  catalogFunctionTotal,
  contarPrecisamDeVoce,
  profileFunctionCount,
  profileType,
  sortProfilesByHierarchy,
} from "./equipePrototypeUtils";
import {
  agendamentosDaPessoa,
  nomeDaPessoa,
  realizadosNoMes,
} from "./filtrosEquipe";

// Fonte e cor que a raiz antiga repassava a todos os filhos (14px, entrelinha 1.45).
const TEXTO_BASE = "text-[14px] leading-[1.45] text-app-ink";
const ANEL_FOCO =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";
// A transição só existe nos botões que a tinham (Convidar, Atribuir, Tentar novamente).
const TRANSICAO_BOTAO =
  "transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[ease]";
// Botão de contorno (Filtros, Ordenar, Limpar filtros, Tentar novamente): 40px, 44px no toque.
const BOTAO_CONTORNO = `h-10 items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white text-[13px] font-semibold text-slate-800 hover:border-app-accent hover:text-[#007F6B] toque:min-h-[44px] ${ANEL_FOCO}`;

// Largura das colunas da linha (≥1024px): pessoa, perfil, hoje, atendimentos e ações.
// De 1024 a 1279px a coluna de ações mede 96px e há uma sexta trilha (a cópia reservada), como no HEAD.
const COLUNAS_LINHA =
  "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_112px_104px_96px_auto] xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_112px_104px_auto]";

const CARTOES = [
  {
    id: "ativos",
    icone: "users",
    selo: "bg-[#D9F3EE] text-[#007F6B]",
    atraso: 100,
  },
  {
    id: "agenda",
    icone: "cal",
    selo: "bg-blue-100 text-blue-600",
    atraso: 150,
  },
  {
    id: "hoje",
    icone: "calok",
    selo: "bg-amber-100 text-amber-700",
    atraso: 200,
  },
  {
    id: "mes",
    icone: "check",
    selo: "bg-emerald-100 text-emerald-600",
    atraso: 250,
  },
  {
    id: "precisam",
    icone: "info",
    selo: "bg-slate-100 text-slate-500",
    atraso: 250,
    largo: true,
  },
];

const OPCOES_ORDEM = [
  { id: "hier", label: "Hierarquia" },
  { id: "az", label: "Nome (A–Z)" },
  { id: "za", label: "Nome (Z–A)" },
  { id: "perfil", label: "Perfil de acesso (A–Z)" },
  { id: "atendimentos", label: "Mais atendimentos" },
];

// Marca ou desmarca `valor` numa lista de filtros (o clique do cartão e o da folha usam o mesmo gesto).
const alternarValor = (setter, valor) =>
  setter((prev) =>
    prev.includes(valor) ? prev.filter((x) => x !== valor) : [...prev, valor],
  );

const soDigitos = (u) =>
  String(u.telefone ?? u.telefoneCelular ?? "").replace(/\D/g, "");
// wa.me pede o DDI: número de até 11 dígitos é nacional.
const numeroWhatsapp = (u) => {
  const d = soDigitos(u);
  if (!d) return "";
  return d.length <= 11 ? `55${d}` : d;
};

function CartaoKpi({ cartao, rotulo, valor, ligado, dica, entrada, onClick }) {
  return (
    <button
      type="button"
      data-testid="kpi"
      className={`relative flex flex-col gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left [container-type:inline-size] md:px-4 md:py-3 ${
        cartao.largo ? "max-md:col-span-2" : ""
      } ${ANEL_FOCO} ${entrada(`agenda-delay-${cartao.atraso}`)}`}
      aria-pressed={ligado}
      title={dica}
      onClick={onClick}
    >
      <span className="flex items-start justify-between gap-2">
        <span
          data-testid="kpi-rotulo"
          className="block min-w-0 flex-1 text-[11px] font-semibold uppercase leading-tight text-slate-500 [@container_(max-width:136px)]:min-h-[28px] [@container_(max-width:136px)]:tracking-[0.02em]"
        >
          {rotulo}
        </span>
        <span
          data-testid="kpi-selo"
          className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg [@container_(max-width:136px)]:absolute [@container_(max-width:136px)]:right-4 [@container_(max-width:136px)]:top-[48px] max-md:[@container_(max-width:136px)]:right-3 max-md:[@container_(max-width:136px)]:top-[43px] ${cartao.selo}`}
        >
          <PrototypeIcon name={cartao.icone} size={14} />
        </span>
      </span>
      <span
        data-testid="kpi-valor"
        className="block text-[22px] font-bold leading-[1.1] tracking-[-0.02em] text-app-ink md:text-[28px]"
      >
        {valor}
      </span>
      <span className="block h-3.5" aria-hidden="true" />
    </button>
  );
}

function FiltroAtivo({ texto, alvo, onRemover }) {
  return (
    <span className="flex items-center gap-1.5 rounded-full border border-[#BFE8DE] bg-white py-1 pl-2.5 pr-1.5 text-[12.5px] font-semibold text-[#007F6B]">
      {texto}
      <button
        type="button"
        className={`grid h-[18px] w-[18px] place-items-center rounded-full text-slate-500 hover:bg-red-50 hover:text-red-500 ${ANEL_FOCO}`}
        aria-label={`Remover filtro de ${alvo}`}
        onClick={onRemover}
      >
        ✕
      </button>
    </span>
  );
}

function AvatarPessoa({ pessoa, nome }) {
  const dono = pessoa.perfilAcessoCodigo === "DONO";
  return (
    <span className="relative inline-flex shrink-0">
      {pessoa.fotoUrl ? (
        <img
          src={perfilFotoDisplaySrc(pessoa.fotoUrl)}
          alt=""
          className="h-10 w-10 rounded-full object-cover"
        />
      ) : (
        <span
          className={`grid h-10 w-10 place-items-center rounded-full text-sm font-bold text-white ${
            dono ? "bg-[#D4900A]" : "bg-app-accent"
          }`}
          aria-hidden="true"
        >
          {initialsFromName(nome)}
        </span>
      )}
      {dono && (
        <span
          className="absolute -bottom-[3px] -right-[3px] grid h-4 w-4 place-items-center rounded-full border-2 border-white bg-amber-100 text-[#D4900A]"
          aria-hidden="true"
        >
          <PrototypeIcon name="crown" size={10} />
        </span>
      )}
    </span>
  );
}

// Pílula do perfil: violeta (modelo do sistema), verde (da clínica) ou dourada (Dono).
const COR_SELO_PERFIL = {
  dono: "bg-amber-100 text-amber-800",
  cli: "bg-[#E6F6F2] text-[#007F6B]",
};
function SeloPerfil({ perfil }) {
  if (!perfil)
    return (
      <span className="text-[12px] leading-[1.45] text-slate-500">
        Sem perfil
      </span>
    );
  const tipo = profileType(perfil);
  return (
    <span
      className={`inline-flex items-center gap-1.5 overflow-hidden text-ellipsis whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold ${
        COR_SELO_PERFIL[tipo] ?? "bg-violet-100 text-violet-700"
      }`}
    >
      <PrototypeIcon
        name={tipo === "dono" ? "crown" : "shield"}
        size="s"
        className="shrink-0"
      />
      {perfil.nome}
    </span>
  );
}

function ColunaOrdenavel({
  rotulo,
  ativas,
  sortOption,
  destino,
  dica,
  onOrdenar,
  maiuscula = true,
  className = "",
}) {
  const ligada = ativas.includes(sortOption);
  const crescente = ["az", "perfil"].includes(sortOption);
  return (
    <div
      role="columnheader"
      className={className}
      aria-sort={ligada ? (crescente ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        data-testid="ordenar-coluna"
        className={`inline-flex items-center gap-1 toque:min-h-[44px] ${maiuscula ? "uppercase" : ""} ${
          ligada ? "text-app-ink" : "text-slate-500"
        } ${ANEL_FOCO}`}
        title={dica}
        onClick={() => onOrdenar(destino)}
      >
        {rotulo}
        {ligada && (
          <span aria-hidden="true" data-testid="seta-ordem">
            {crescente ? "↑" : "↓"}
          </span>
        )}
      </button>
    </div>
  );
}

function LinhaPessoa({
  pessoa: u,
  perfil,
  agenda,
  hojeIso,
  monthName,
  podeGerenciar,
  entrada,
  onAbrir,
  onAtribuir,
}) {
  const nome = nomeDaPessoa(u);
  const doDia = agendamentosDaPessoa(
    agenda,
    u,
    (a) => a.dataAgendamento === hojeIso,
  );
  const noMes = realizadosNoMes(agenda, u, hojeIso);
  const primeiroHorario = doDia
    .map((a) => a.horaInicio ?? a.horario)
    .filter(Boolean)
    .sort()[0];
  const whatsapp = numeroWhatsapp(u);
  const semPerfil = u.ativo !== false && !u.perfilAcessoId;
  const atende = Boolean(u.apareceNaAgenda);

  let situacao;
  if (!u.apareceNaAgenda) {
    situacao = (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-semibold text-slate-500">
        <PrototypeIcon name="caloff" size="s" />
        Não atende
      </span>
    );
  } else if (doDia.length > 0) {
    situacao = (
      <span className="inline-flex items-center gap-1.5 font-semibold text-[#007F6B]">
        <span
          className="block h-2 w-2 rounded-full bg-app-accent"
          aria-hidden="true"
        />
        {doDia.length} hoje
      </span>
    );
  } else {
    situacao = <span>sem horários hoje</span>;
  }

  const atribuir =
    semPerfil && podeGerenciar && u.perfilAcessoCodigo !== "DONO" ? (
      <button
        type="button"
        className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-app-accent bg-white px-2.5 py-1 text-[12px] font-semibold text-[#007F6B] hover:bg-[#E8F7F3] toque:min-h-[44px] ${TRANSICAO_BOTAO} ${ANEL_FOCO}`}
        onClick={(e) => {
          e.stopPropagation();
          onAtribuir(u);
        }}
      >
        Atribuir perfil
      </button>
    ) : null;

  const aoTeclar = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onAbrir(u);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Abrir ficha de ${nome}`}
      data-testid={semPerfil ? "linha-sem-perfil" : "linha-pessoa"}
      onClick={() => onAbrir(u)}
      onKeyDown={aoTeclar}
      className={`grid min-h-[72px] cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 border-b border-slate-100 px-4 py-3 last:border-b-0 hover:bg-[#F7FDFB] lg:grid-flow-col lg:gap-3 ${COLUNAS_LINHA} ${
        semPerfil ? "bg-amber-50 shadow-[inset_3px_0_0_#F59E0B]" : ""
      } ${u.ativo === false ? "opacity-60" : ""} ${entrada("agenda-delay-200")}`}
    >
      <div className="flex min-w-0 items-center gap-3 max-lg:col-start-1 max-lg:row-start-1">
        <AvatarPessoa pessoa={u} nome={nome} />
        <div className="flex min-w-0 flex-col overflow-hidden text-ellipsis whitespace-nowrap text-[13px] text-slate-500">
          <b className="truncate text-[15px] font-bold text-app-ink">{nome}</b>
          <span>
            {formatCargoLabel(u.roleName)}
            {u.ativo === false ? " · desativado" : ""}
          </span>
        </div>
      </div>
      <div
        data-testid="coluna-perfil"
        className="flex flex-wrap items-center gap-1.5 overflow-hidden max-lg:col-start-1 max-lg:row-start-2 md:max-lg:pl-[52px]"
      >
        <SeloPerfil perfil={perfil} />
        {atribuir}
      </div>
      <div className="overflow-hidden text-[13px] text-slate-500 max-lg:col-start-2 max-lg:row-start-2">
        {situacao}
        {atende && primeiroHorario
          ? ` · ${String(primeiroHorario).slice(0, 5)}`
          : ""}
      </div>
      <div className="hidden overflow-hidden font-bold lg:block">
        {atende ? (
          <>
            {noMes.length}
            <span className="block text-[12px] font-normal text-slate-500">
              em {monthName}
            </span>
          </>
        ) : (
          "—"
        )}
      </div>
      <div className="flex items-center justify-end gap-2 max-lg:col-start-2 max-lg:row-start-1">
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Conversar com ${nome} no WhatsApp`}
            onClick={(e) => e.stopPropagation()}
          >
            <PrototypeIcon name="wa" size="s" />
          </a>
        )}
        <button
          type="button"
          className={`flex items-center gap-1 text-sm font-bold text-[#007F6B] ${ANEL_FOCO}`}
          aria-label={`Ver ${nome}`}
          onClick={(e) => {
            e.stopPropagation();
            onAbrir(u);
          }}
        >
          Ver
          <PrototypeIcon name="cr" size="s" />
        </button>
      </div>
      {/* Cópia reservada da linha (perfil, hoje e atribuir): como no HEAD, só aparece de 1024 a 1279px (defeito herdado, vira card). */}
      <div className="hidden text-[12px] leading-[1.45] text-slate-500 lg:max-xl:block">
        <SeloPerfil perfil={perfil} />
        {atende ? <span>{doDia.length} hoje</span> : <span>Não atende</span>}
        {atribuir}
      </div>
    </div>
  );
}

// Campo de busca da barra de ferramentas: a lupa fica por cima do campo, que é controlado de fora.
function CampoBusca({ valor, onMudar }) {
  return (
    <label className="flex-[1_1_240px] relative block">
      <PrototypeIcon
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
        size="s"
        name="search"
      />
      <input
        type="search"
        aria-label="Buscar pessoa"
        className="toque:h-11 toque:text-[16px] h-10 w-full rounded-[10px] border border-slate-200 bg-white pl-9 pr-3 text-[13px] text-app-ink placeholder:text-slate-400 focus:border-app-accent focus:shadow-[0_0_0_3px_rgba(0,168,142,0.12)] focus:outline-none"
        value={valor}
        placeholder="Buscar por nome, e-mail ou telefone"
        onChange={(e) => onMudar(e.target.value)}
      />
    </label>
  );
}

// Botão verde de convidar: só a barra decide se ele aparece.
function BotaoConvidar({ aoClicar }) {
  return (
    <button
      className={`toque:min-h-[44px] flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-app-accent bg-app-accent px-3.5 text-[13px] font-semibold text-white hover:-translate-y-px hover:border-[#00977F] hover:bg-[#00977F] hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)] ${TRANSICAO_BOTAO} ${ANEL_FOCO}`}
      type="button"
      onClick={aoClicar}
    >
      <PrototypeIcon size="s" name="uplus" />
      <span className="font-bold">Convidar pessoa</span>
    </button>
  );
}

export function ListaEquipe(props) {
  const {
    usuarios,
    filteredUsers,
    stats,
    agenda,
    agendaError,
    previewError,
    onTentarNovamenteDados,
    hojeIso,
    monthName,
    entrada,
    perfisAcesso,
    permissoes,
    permissionsByProfile,
    profileIds,
    count,
    canCreateUsers,
    canManageUsers,
    canSeeAgendaMulti,
    onConvidar,
    abrirFicha,
    setAtribuirPessoa,
    searchName,
    setSearchName,
    sortOption,
    setSortOption,
    statusFilter,
    setStatusFilter,
    selectedStatusFilters,
    setSelectedStatusFilters,
    effectiveStatusFilters,
    setAgendaAvailabilityFilter,
    setSelectedAgendaFilters,
    effectiveAgendaFilters,
    agendaAvailabilityFilter,
    selectedAtendimentoFilters,
    setSelectedAtendimentoFilters,
    setSelectedProfileIds,
    setFilterLevel,
    effectiveProfileIds,
    removerPerfil,
    isFilterPopoverOpen,
    setIsFilterPopoverOpen,
    isSortMenuOpen,
    setIsSortMenuOpen,
    filterBtnRef,
    sortWrapperRef,
    activeFiltersCount,
    clearAllFilters,
    barra,
  } = props;

  const semPerfilAtivos = contarPrecisamDeVoce(usuarios);
  const nomeDoPerfil = (id) =>
    perfisAcesso.find((p) => String(p.id) === id)?.nome ?? id;

  // Cartões de filtro rápido: texto, número, estado ligado e o que o clique faz, pelo id.
  const textosKpi = {
    ativos: ["ATIVOS", stats.ativos],
    agenda: ["ATENDEM NA AGENDA", stats.atendem],
    hoje: ["ATENDIMENTOS HOJE", agenda ? stats.hoje : "—"],
    mes: [`EM ${monthName.toUpperCase()}`, agenda ? stats.mes : "—"],
    precisam: ["PRECISAM DE VOCÊ", semPerfilAtivos],
  };
  const ligadoKpi = {
    ativos: effectiveStatusFilters.includes("ativos"),
    agenda: effectiveAgendaFilters.includes("yes"),
    hoje: selectedAtendimentoFilters.includes("hoje"),
    mes: selectedAtendimentoFilters.includes("mes"),
    precisam: selectedStatusFilters.includes("semperfil"),
  };
  const cliqueKpi = {
    ativos: () => {
      alternarValor(setSelectedStatusFilters, "ativos");
      setStatusFilter("");
    },
    agenda: () => {
      alternarValor(setSelectedAgendaFilters, "yes");
      setAgendaAvailabilityFilter("all");
    },
    hoje: () => alternarValor(setSelectedAtendimentoFilters, "hoje"),
    mes: () => alternarValor(setSelectedAtendimentoFilters, "mes"),
    precisam: () => alternarValor(setSelectedStatusFilters, "semperfil"),
  };
  const dicaKpi = (id) => {
    if (id === "precisam")
      return "Pessoas ativas sem perfil de acesso: elas não conseguem entrar.";
    if (!canSeeAgendaMulti && ["agenda", "hoje", "mes"].includes(id)) {
      return "Dados da agenda disponíveis para seu acesso.";
    }
    return undefined;
  };

  // Folha de filtros: cada opção é uma caixa que liga/desliga o valor na lista certa.
  const porCaixa = (setter, chave, aoMudar) => (e) => {
    setter((prev) =>
      e.target.checked
        ? [...prev.filter((x) => x !== chave), chave]
        : prev.filter((x) => x !== chave),
    );
    aoMudar?.();
  };
  const comAtendimento = (cond) =>
    agenda
      ? usuarios.filter((u) =>
          agenda.some(
            (a) =>
              (a.profissionalRoleUserId || a.roleUserId) === u.id && cond(a),
          ),
        ).length
      : "—";
  const limparStatus = () => setStatusFilter("");
  const limparAgenda = () => setAgendaAvailabilityFilter("all");
  const gruposFolha = !isFilterPopoverOpen
    ? []
    : [
        {
          titulo: "Situação",
          opcoes: [
            {
              id: "ativos",
              rotulo: "Ativos",
              n: stats.ativos,
              marcado: effectiveStatusFilters.includes("ativos"),
              onToggle: porCaixa(
                setSelectedStatusFilters,
                "ativos",
                limparStatus,
              ),
            },
            {
              id: "inativos",
              rotulo: "Desativados",
              n: usuarios.length - stats.ativos,
              marcado: effectiveStatusFilters.includes("inativos"),
              onToggle: porCaixa(
                setSelectedStatusFilters,
                "inativos",
                limparStatus,
              ),
            },
            {
              id: "semperfil",
              rotulo: "Sem perfil",
              n: semPerfilAtivos,
              marcado: effectiveStatusFilters.includes("semperfil"),
              onToggle: porCaixa(setSelectedStatusFilters, "semperfil"),
            },
          ],
        },
        {
          titulo: "Agenda",
          opcoes: [
            {
              id: "yes",
              rotulo: "Atendem na agenda",
              n: stats.atendem,
              marcado: effectiveAgendaFilters.includes("yes"),
              onToggle: porCaixa(setSelectedAgendaFilters, "yes", limparAgenda),
            },
            {
              id: "no",
              rotulo: "Não atendem",
              n: usuarios.filter((u) => u.apareceNaAgenda !== true).length,
              marcado: effectiveAgendaFilters.includes("no"),
              onToggle: porCaixa(setSelectedAgendaFilters, "no", limparAgenda),
            },
          ],
        },
        {
          titulo: "Atendimentos",
          opcoes: [
            {
              id: "hoje",
              rotulo: "Com atendimento hoje",
              n: comAtendimento((a) => a.dataAgendamento === hojeIso),
              marcado: selectedAtendimentoFilters.includes("hoje"),
              onToggle: porCaixa(setSelectedAtendimentoFilters, "hoje"),
            },
            {
              id: "mes",
              rotulo: `Com atendimento em ${monthName}`,
              n: comAtendimento(
                (a) =>
                  String(a.statusCodigo).toUpperCase() === "REALIZADO" &&
                  a.dataAgendamento?.startsWith(hojeIso.slice(0, 7)),
              ),
              marcado: selectedAtendimentoFilters.includes("mes"),
              onToggle: porCaixa(setSelectedAtendimentoFilters, "mes"),
            },
          ],
        },
      ];

  // Filtros ligados, na ordem em que aparecem na barra de pílulas.
  const tirarStatus = (valor) => {
    setSelectedStatusFilters((prev) => prev.filter((s) => s !== valor));
    if (statusFilter === valor) setStatusFilter("");
  };
  const tirarAgenda = (valor) => {
    setSelectedAgendaFilters((prev) => prev.filter((s) => s !== valor));
    if (agendaAvailabilityFilter === valor) setAgendaAvailabilityFilter("all");
  };
  const busca = searchName.trim();
  const pilulas = [
    busca && {
      chave: "busca",
      texto: `Busca: ${busca}`,
      alvo: "busca",
      remover: () => setSearchName(""),
    },
    ...effectiveProfileIds.map((id) => ({
      chave: `perfil-${id}`,
      texto: `Perfil: ${nomeDoPerfil(id)}`,
      alvo: `perfil ${nomeDoPerfil(id)}`,
      remover: () => removerPerfil(id),
    })),
    effectiveStatusFilters.includes("ativos") && {
      chave: "ativos",
      texto: "Status: Ativos",
      alvo: "ativos",
      remover: () => tirarStatus("ativos"),
    },
    effectiveStatusFilters.includes("inativos") && {
      chave: "inativos",
      texto: "Status: Inativos",
      alvo: "inativos",
      remover: () => tirarStatus("inativos"),
    },
    selectedStatusFilters.includes("semperfil") && {
      chave: "semperfil",
      texto: "Status: Sem perfil",
      alvo: "sem perfil",
      remover: () =>
        setSelectedStatusFilters((prev) =>
          prev.filter((s) => s !== "semperfil"),
        ),
    },
    effectiveAgendaFilters.includes("yes") && {
      chave: "atendem",
      texto: "Agenda: Atendem",
      alvo: "atendem",
      remover: () => tirarAgenda("yes"),
    },
    effectiveAgendaFilters.includes("no") && {
      chave: "nao-atendem",
      texto: "Agenda: Não atendem",
      alvo: "não atendem",
      remover: () => tirarAgenda("no"),
    },
    selectedAtendimentoFilters.includes("hoje") && {
      chave: "hoje",
      texto: "Atendimentos: Hoje",
      alvo: "hoje",
      remover: () => alternarValor(setSelectedAtendimentoFilters, "hoje"),
    },
    selectedAtendimentoFilters.includes("mes") && {
      chave: "mes",
      texto: `Em ${monthName}`,
      alvo: `atendimentos em ${monthName}`,
      remover: () => alternarValor(setSelectedAtendimentoFilters, "mes"),
    },
  ].filter(Boolean);

  const rotuloOrdem =
    OPCOES_ORDEM.find((o) => o.id === sortOption)?.label ?? "Mais atendimentos";

  return (
    <>
      {usuarios.length === 1 && (
        <p
          className={`text-[12px] leading-[1.45] text-slate-500 ${entrada("agenda-delay-100")}`}
        >
          Só você por enquanto. Convide a equipe para trabalhar junto no
          Procedi.
        </p>
      )}
      <div
        className={`mb-[18px] grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 ${TEXTO_BASE}`}
        data-testid="kpis"
        role="group"
        aria-label="Filtros rápidos de status"
      >
        {CARTOES.map((cartao) => (
          <CartaoKpi
            key={cartao.id}
            cartao={cartao}
            rotulo={textosKpi[cartao.id][0]}
            valor={textosKpi[cartao.id][1]}
            ligado={ligadoKpi[cartao.id]}
            dica={dicaKpi(cartao.id)}
            entrada={entrada}
            onClick={cliqueKpi[cartao.id]}
          />
        ))}
      </div>

      {(agendaError || previewError) && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-[14px] leading-[1.45] text-red-700"
        >
          <span>{agendaError || previewError}</span>
          <button
            type="button"
            className={`flex justify-center px-4 ${TRANSICAO_BOTAO} ${BOTAO_CONTORNO}`}
            onClick={onTentarNovamenteDados}
          >
            Tentar novamente
          </button>
        </div>
      )}

      <BarraPerfis {...barra} entrada={entrada}>
        <div
          data-testid="barra-ferramentas"
          className={`mb-3 flex flex-wrap items-center justify-between gap-2 ${TEXTO_BASE} ${entrada("agenda-delay-200")}`}
        >
          <CampoBusca valor={searchName} onMudar={setSearchName} />
          <div className="flex flex-wrap items-center gap-2">
            {canCreateUsers && <BotaoConvidar aoClicar={onConvidar} />}
            <div className="relative">
              <button
                ref={filterBtnRef}
                type="button"
                className={`inline-flex px-3.5 ${BOTAO_CONTORNO}`}
                aria-haspopup="dialog"
                aria-expanded={isFilterPopoverOpen}
                onClick={() => setIsFilterPopoverOpen((aberto) => !aberto)}
              >
                <PrototypeIcon name="filter" size="s" />
                Filtros
                {activeFiltersCount > 0 && (
                  <span
                    data-testid="contador-filtros"
                    className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-app-accent px-[5px] text-[11px] font-bold text-white"
                  >
                    {activeFiltersCount}
                  </span>
                )}
              </button>
              <FiltrosFolha
                aberto={isFilterPopoverOpen}
                onFechar={() => setIsFilterPopoverOpen(false)}
                retornoFocoRef={filterBtnRef}
                total={filteredUsers.length}
                nFiltros={activeFiltersCount}
                onLimpar={clearAllFilters}
                perfis={sortProfilesByHierarchy(
                  perfisAcesso,
                  permissionsByProfile,
                  permissoes,
                )}
                alcance={(p) =>
                  profileFunctionCount(
                    profileIds(p),
                    permissoes,
                    p.codigo === "DONO",
                  )
                }
                totalCatalogo={catalogFunctionTotal(permissoes)}
                uso={count}
                perfisSelecionados={effectiveProfileIds}
                onPerfil={(strId, marcado) => {
                  setSelectedProfileIds((prev) =>
                    marcado
                      ? [...prev.filter((id) => id !== strId), strId]
                      : prev.filter((id) => id !== strId),
                  );
                  if (!marcado)
                    setFilterLevel((nivel) => (nivel === strId ? "" : nivel));
                }}
                grupos={gruposFolha}
              />
            </div>
            <div className="relative" ref={sortWrapperRef}>
              <button
                type="button"
                className={`inline-flex px-3.5 ${BOTAO_CONTORNO}`}
                aria-label="Opções de ordenação"
                aria-haspopup="menu"
                aria-expanded={isSortMenuOpen}
                onClick={() => setIsSortMenuOpen((aberto) => !aberto)}
              >
                <PrototypeIcon name="sort" size="s" />
                <span>{rotuloOrdem}</span>
              </button>
              {isSortMenuOpen && (
                <div
                  className="absolute right-0 z-30 mt-1.5 w-[230px] rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_12px_32px_rgba(15,23,42,0.14)]"
                  role="menu"
                  aria-label="Menu de ordenação"
                >
                  {OPCOES_ORDEM.map((opcao) => (
                    <button
                      key={opcao.id}
                      type="button"
                      role="menuitem"
                      aria-current={sortOption === opcao.id}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] text-slate-800 hover:bg-slate-50 ${ANEL_FOCO}`}
                      onClick={() => {
                        setSortOption(opcao.id);
                        setIsSortMenuOpen(false);
                      }}
                    >
                      {opcao.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                className={`flex px-3.5 ${BOTAO_CONTORNO}`}
                aria-label="Limpar todos os filtros"
                onClick={clearAllFilters}
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        {activeFiltersCount > 0 && (
          <div
            className={`mb-3 flex flex-wrap items-center gap-2 rounded-2xl border border-[#BFE8DE] bg-gradient-to-br from-white to-[#F0FBF8] p-4 ${TEXTO_BASE}`}
            role="group"
            aria-label="Filtros ativos"
          >
            <span className="text-[13px] font-bold">Filtros ativos</span>
            {pilulas.map((p) => (
              <FiltroAtivo
                key={p.chave}
                texto={p.texto}
                alvo={p.alvo}
                onRemover={p.remover}
              />
            ))}
            <button
              type="button"
              className={`ml-auto px-2 py-1 text-[12.5px] font-bold text-[#007F6B] underline ${ANEL_FOCO}`}
              onClick={clearAllFilters}
            >
              Limpar todos
            </button>
          </div>
        )}

        <div
          className={`overflow-hidden rounded-xl border border-slate-200 bg-white ${TEXTO_BASE} ${entrada("agenda-delay-200")}`}
          aria-label="Pessoas da equipe"
        >
          <div
            role="row"
            data-testid="cabecalho-lista"
            className={`hidden items-center gap-3 border-b border-slate-200 px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.04em] text-slate-500 lg:grid ${COLUNAS_LINHA}`}
          >
            <ColunaOrdenavel
              rotulo="Pessoa e cargo"
              ativas={["az", "za"]}
              sortOption={sortOption}
              destino={sortOption === "az" ? "za" : "az"}
              dica="Ordenar por nome"
              onOrdenar={setSortOption}
            />
            <ColunaOrdenavel
              rotulo="Perfil de acesso"
              ativas={["hier", "perfil"]}
              sortOption={sortOption}
              destino="hier"
              dica="Ordenar pela hierarquia do perfil"
              onOrdenar={setSortOption}
            />
            <span role="columnheader">Hoje</span>
            <ColunaOrdenavel
              rotulo="Atendimentos"
              ativas={["atendimentos"]}
              sortOption={sortOption}
              destino="atendimentos"
              dica="Ordenar por atendimentos no mês"
              onOrdenar={setSortOption}
              maiuscula={false}
              className="font-medium"
            />
            <span aria-hidden="true" />
          </div>
          {filteredUsers.length === 0 ? (
            <div className="px-4 py-10 text-center text-slate-500">
              <p>Nenhuma pessoa encontrada</p>
              <p>Revise a busca e os filtros.</p>
            </div>
          ) : (
            filteredUsers.map((u) => (
              <LinhaPessoa
                key={u.id}
                pessoa={u}
                perfil={perfisAcesso.find(
                  (p) => String(p.id) === String(u.perfilAcessoId),
                )}
                agenda={agenda}
                hojeIso={hojeIso}
                monthName={monthName}
                podeGerenciar={canManageUsers}
                entrada={entrada}
                onAbrir={abrirFicha}
                onAtribuir={setAtribuirPessoa}
              />
            ))
          )}
        </div>
      </BarraPerfis>
    </>
  );
}
