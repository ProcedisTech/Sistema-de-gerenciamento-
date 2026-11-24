// Lista de pessoas da equipe: cartões de filtro rápido, busca, filtros, ordenação, pílulas dos
// filtros ligados, cabeçalho de colunas e linhas. A barra de perfis fica em volta (BarraPerfis).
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
import { agendamentosDaPessoa, nomeDaPessoa, realizadosNoMes } from "./filtrosEquipe";

function Pilula({ texto, alvo, onRemover }) {
  return (
    <span className="active-pill">
      {texto}
      <button
        type="button"
        className="active-pill-remove"
        aria-label={`Remover filtro de ${alvo}`}
        onClick={onRemover}
      >
        ✕
      </button>
    </span>
  );
}

// Marca ou desmarca `valor` numa lista de filtros (o clique do cartão e o da folha usam o mesmo gesto).
const alternarValor = (setter, valor) =>
  setter((prev) => (prev.includes(valor) ? prev.filter((x) => x !== valor) : [...prev, valor]));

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

  const removerStatus = (valor) => {
    setSelectedStatusFilters((prev) => prev.filter((s) => s !== valor));
    if (statusFilter === valor) setStatusFilter("");
  };
  const removerAgenda = (valor) => {
    setSelectedAgendaFilters((prev) => prev.filter((s) => s !== valor));
    if (agendaAvailabilityFilter === valor) setAgendaAvailabilityFilter("all");
  };

  const alternar = (setter, chave, limpa) => (e) => {
    setter((prev) =>
      e.target.checked ? [...prev.filter((x) => x !== chave), chave] : prev.filter((x) => x !== chave),
    );
    limpa?.();
  };
  const comAtendimento = (cond) =>
    agenda
      ? usuarios.filter((u) =>
          agenda.some((a) => (a.profissionalRoleUserId || a.roleUserId) === u.id && cond(a)),
        ).length
      : "—";
  const gruposFolha = !isFilterPopoverOpen ? [] : [
    {
      titulo: "Situação",
      opcoes: [
        { id: "ativos", rotulo: "Ativos", n: stats.ativos, marcado: effectiveStatusFilters.includes("ativos"), onToggle: alternar(setSelectedStatusFilters, "ativos", () => setStatusFilter("")) },
        { id: "inativos", rotulo: "Desativados", n: usuarios.length - stats.ativos, marcado: effectiveStatusFilters.includes("inativos"), onToggle: alternar(setSelectedStatusFilters, "inativos", () => setStatusFilter("")) },
        { id: "semperfil", rotulo: "Sem perfil", n: contarPrecisamDeVoce(usuarios), marcado: effectiveStatusFilters.includes("semperfil"), onToggle: alternar(setSelectedStatusFilters, "semperfil") },
      ],
    },
    {
      titulo: "Agenda",
      opcoes: [
        { id: "yes", rotulo: "Atendem na agenda", n: stats.atendem, marcado: effectiveAgendaFilters.includes("yes"), onToggle: alternar(setSelectedAgendaFilters, "yes", () => setAgendaAvailabilityFilter("all")) },
        { id: "no", rotulo: "Não atendem", n: usuarios.filter((u) => u.apareceNaAgenda !== true).length, marcado: effectiveAgendaFilters.includes("no"), onToggle: alternar(setSelectedAgendaFilters, "no", () => setAgendaAvailabilityFilter("all")) },
      ],
    },
    {
      titulo: "Atendimentos",
      opcoes: [
        { id: "hoje", rotulo: "Com atendimento hoje", n: comAtendimento((a) => a.dataAgendamento === hojeIso), marcado: selectedAtendimentoFilters.includes("hoje"), onToggle: alternar(setSelectedAtendimentoFilters, "hoje") },
        { id: "mes", rotulo: `Com atendimento em ${monthName}`, n: comAtendimento((a) => String(a.statusCodigo).toUpperCase() === "REALIZADO" && a.dataAgendamento?.startsWith(hojeIso.slice(0, 7))), marcado: selectedAtendimentoFilters.includes("mes"), onToggle: alternar(setSelectedAtendimentoFilters, "mes") },
      ],
    },
  ];

  // Avatar: foto, ou iniciais; o Dono ganha fundo dourado e a coroa.
  const avatar = (u) => {
    const nome = nomeDaPessoa(u);
    const dono = u.perfilAcessoCodigo === "DONO";
    return (
      <span className="relative inline-flex shrink-0">
        {u.fotoUrl ? (
          <img
            src={perfilFotoDisplaySrc(u.fotoUrl)}
            alt=""
            className="h-10 w-10 rounded-full object-cover"
          />
        ) : (
          <span
            className={`av grid h-10 w-10 place-items-center rounded-full bg-[var(--app-accent)] text-sm font-bold text-white ${dono ? "dono" : ""}`}
            aria-hidden="true"
          >
            {initialsFromName(nome)}
          </span>
        )}
        {dono && (
          <span className="crown" aria-hidden="true">
            <PrototypeIcon name="crown" size={10} />
          </span>
        )}
      </span>
    );
  };

  // Pílula do perfil: violeta (modelo do sistema), verde (da clínica) ou dourada (Dono).
  const badge = (pf) => {
    if (!pf) return <span className="hint">Sem perfil</span>;
    const tipo = profileType(pf);
    return (
      <span className={`chip ${tipo === "dono" ? "dono" : tipo === "cli" ? "cus" : ""}`}>
        <PrototypeIcon name={tipo === "dono" ? "crown" : "shield"} size="s" />
        {pf.nome}
      </span>
    );
  };

  const telefoneParaWhatsapp = (u) => {
    const digitos = String(u.telefone ?? u.telefoneCelular ?? "").replace(/\D/g, "");
    if (!digitos) return "";
    return digitos.length <= 11 ? `55${digitos}` : digitos;
  };

  return (
    <>
      {usuarios.length === 1 && (
        <p className={`hint ${entrada("agenda-delay-100")}`}>
          Só você por enquanto. Convide a equipe para trabalhar junto no Procedi.
        </p>
      )}
          <div className="kpis" role="group" aria-label="Filtros rápidos de status">
        {[
          { id: "ativos", label: "ATIVOS", value: stats.ativos, badgeClass: "kpi-badge-teal", icon: "users" },
          { id: "agenda", label: "ATENDEM NA AGENDA", value: stats.atendem, badgeClass: "kpi-badge-blue", icon: "cal" },
          { id: "hoje", label: "ATENDIMENTOS HOJE", value: agenda ? stats.hoje : "—", badgeClass: "kpi-badge-amber", icon: "calok" },
          { id: "mes", label: `EM ${monthName.toUpperCase()}`, value: agenda ? stats.mes : "—", badgeClass: "kpi-badge-emerald", icon: "check" },
          {
                id: "precisam",
                label: "PRECISAM DE VOCÊ",
                value: contarPrecisamDeVoce(usuarios),
            badgeClass: "kpi-badge-slate",
                icon: "info",
          },
            ].map(({ id, label, value, badgeClass, icon }, indice) => {
          const isKpiActive =
            id === "ativos"
              ? effectiveStatusFilters.includes("ativos")
              : id === "agenda"
                ? effectiveAgendaFilters.includes("yes")
                : id === "hoje"
                  ? selectedAtendimentoFilters.includes("hoje")
                  : id === "mes"
                    ? selectedAtendimentoFilters.includes("mes")
                        : selectedStatusFilters.includes("semperfil");
          return (
            <button
              key={id}
              type="button"
                  className={`kpi ${isKpiActive ? "on" : ""} ${entrada(`agenda-delay-${[100, 150, 200, 250, 250][indice]}`)}`}
                  aria-pressed={isKpiActive}
              title={
                    id === "precisam"
                      ? "Pessoas ativas sem perfil de acesso: elas não conseguem entrar."
                      : !canSeeAgendaMulti && ["agenda", "hoje", "mes"].includes(id)
                        ? "Dados da agenda disponíveis para seu acesso."
                        : undefined
              }
              onClick={() => {
                    if (id === "precisam") {
                  setSelectedStatusFilters((prev) =>
                        prev.includes("semperfil") ? prev.filter((s) => s !== "semperfil") : [...prev, "semperfil"]
                  );
                    } else if (id === "ativos") {
                  alternarValor(setSelectedStatusFilters, "ativos");
                  setStatusFilter("");
                } else if (id === "agenda") {
                  alternarValor(setSelectedAgendaFilters, "yes");
                  setAgendaAvailabilityFilter("all");
                } else {
                  alternarValor(setSelectedAtendimentoFilters, id);
                }
              }}
            >
              <span className="kpi-top">
                <span className="kpi-label">{label}</span>
                <span className={`kpi-badge ${badgeClass}`}>
                  <PrototypeIcon name={icon} size={14} />
                </span>
              </span>
              <span className="kpi-value">{value}</span>
              <span className="kpi-sub-spacer" aria-hidden="true" />
            </button>
          );
        })}
      </div>

      {(agendaError || previewError) && (
        <div role="alert" className="team-error">
          <span>{agendaError || previewError}</span>
          <button type="button" className="btn-s" onClick={onTentarNovamenteDados}>
            Tentar novamente
          </button>
        </div>
      )}

      <BarraPerfis {...barra} entrada={entrada}>
        <div className={`tool ${entrada("agenda-delay-200")}`}>
          <label className="search">
            <PrototypeIcon name="search" size="s" />
            <input
              type="search"
              aria-label="Buscar pessoa"
              placeholder="Buscar por nome, e-mail ou telefone"
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
            />
          </label>
          <div className="ac">
            {canCreateUsers && (
              <button type="button" className="btn-p tool-action-btn" onClick={onConvidar}>
                <PrototypeIcon name="uplus" size="s" />
                <span className="lbl">Convidar pessoa</span>
              </button>
            )}
                <div className="filter-wrapper" style={{ position: "relative" }}>
              <button
                    ref={filterBtnRef}
                type="button"
                className="filter-btn"
                aria-haspopup="dialog"
                aria-expanded={isFilterPopoverOpen}
                onClick={() => setIsFilterPopoverOpen((aberto) => !aberto)}
              >
                <PrototypeIcon name="filter" size="s" />
                Filtros
                {activeFiltersCount > 0 && <span className="filter-btn-count">{activeFiltersCount}</span>}
              </button>
                  <FiltrosFolha
                    aberto={isFilterPopoverOpen}
                    onFechar={() => setIsFilterPopoverOpen(false)}
                    retornoFocoRef={filterBtnRef}
                    total={filteredUsers.length}
                    nFiltros={activeFiltersCount}
                    onLimpar={clearAllFilters}
                    perfis={sortProfilesByHierarchy(perfisAcesso, permissionsByProfile, permissoes)}
                    alcance={(p) => profileFunctionCount(profileIds(p), permissoes, p.codigo === "DONO")}
                    totalCatalogo={catalogFunctionTotal(permissoes)}
                    uso={count}
                    perfisSelecionados={effectiveProfileIds}
                    onPerfil={(strId, marcado) => {
                  setSelectedProfileIds((prev) =>
                        marcado ? [...prev.filter((id) => id !== strId), strId] : prev.filter((id) => id !== strId),
                  );
                  if (!marcado) setFilterLevel((nivel) => (nivel === strId ? "" : nivel));
                }}
                    grupos={gruposFolha}
              />
            </div>
            <div className="sort-wrapper" ref={sortWrapperRef}>
              <button
                type="button"
                className="sort-btn"
                aria-label="Opções de ordenação"
                aria-haspopup="menu"
                aria-expanded={isSortMenuOpen}
                onClick={() => setIsSortMenuOpen((aberto) => !aberto)}
              >
                <PrototypeIcon name="sort" size="s" />
                <span>
                      {sortOption === "hier"
                        ? "Hierarquia"
                        : sortOption === "az"
                        ? "Nome (A–Z)"
                        : sortOption === "za"
                          ? "Nome (Z–A)"
                          : sortOption === "perfil"
                            ? "Perfil de acesso (A–Z)"
                            : "Mais atendimentos"}
                </span>
              </button>
              {isSortMenuOpen && (
                <div className="sort-menu" role="menu" aria-label="Menu de ordenação">
                  {[
                        { id: "hier", label: "Hierarquia" },
                    { id: "az", label: "Nome (A–Z)" },
                    { id: "za", label: "Nome (Z–A)" },
                        { id: "perfil", label: "Perfil de acesso (A–Z)" },
                    { id: "atendimentos", label: "Mais atendimentos" },
                  ].map((opcao) => (
                    <button
                      key={opcao.id}
                      type="button"
                      role="menuitem"
                      aria-current={sortOption === opcao.id}
                      className="sort-item"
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
                className="tool-action-btn"
                aria-label="Limpar todos os filtros"
                onClick={clearAllFilters}
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        {activeFiltersCount > 0 && (
          <div className="active-pills-bar" role="group" aria-label="Filtros ativos">
            <span className="active-pills-title">Filtros ativos</span>
            {searchName.trim() && (
              <Pilula
                texto={`Busca: ${searchName.trim()}`}
                alvo="busca"
                onRemover={() => setSearchName("")}
              />
            )}
            {effectiveProfileIds.map((id) => (
              <Pilula
                key={id}
                texto={`Perfil: ${perfisAcesso.find((p) => String(p.id) === id)?.nome ?? id}`}
                alvo={`perfil ${perfisAcesso.find((p) => String(p.id) === id)?.nome ?? id}`}
                onRemover={() => removerPerfil(id)}
              />
            ))}
            {effectiveStatusFilters.includes("ativos") && (
              <Pilula texto="Status: Ativos" alvo="ativos" onRemover={() => removerStatus("ativos")} />
            )}
            {effectiveStatusFilters.includes("inativos") && (
              <Pilula texto="Status: Inativos" alvo="inativos" onRemover={() => removerStatus("inativos")} />
            )}
                  {selectedStatusFilters.includes("semperfil") && (
              <span className="active-pill">
                      Status: Sem perfil
                <button
                  type="button"
                  className="active-pill-remove"
                  onClick={() => {
                          setSelectedStatusFilters((prev) => prev.filter((s) => s !== "semperfil"));
                        }}
                        aria-label="Remover filtro de sem perfil"
                      >
                        ✕
                      </button>
                    </span>
                  )}
            {effectiveAgendaFilters.includes("yes") && (
              <Pilula texto="Agenda: Atendem" alvo="atendem" onRemover={() => removerAgenda("yes")} />
            )}
            {effectiveAgendaFilters.includes("no") && (
              <Pilula texto="Agenda: Não atendem" alvo="não atendem" onRemover={() => removerAgenda("no")} />
            )}
            {selectedAtendimentoFilters.includes("hoje") && (
              <Pilula
                texto="Atendimentos: Hoje"
                alvo="hoje"
                onRemover={() => alternarValor(setSelectedAtendimentoFilters, "hoje")}
              />
            )}
            {selectedAtendimentoFilters.includes("mes") && (
              <Pilula
                texto={`Em ${monthName}`}
                alvo={`atendimentos em ${monthName}`}
                onRemover={() => alternarValor(setSelectedAtendimentoFilters, "mes")}
              />
            )}
            <button type="button" className="btn-clear-all" onClick={clearAllFilters}>
              Limpar todos
            </button>
          </div>
        )}

        <div className={`lst ${entrada("agenda-delay-200")}`} aria-label="Pessoas da equipe">
                <div className="lhd" role="row">
                  {[
                    ["Pessoa e cargo", ["az", "za"], sortOption === "az" ? "za" : "az", "Ordenar por nome", ""],
                    ["Perfil de acesso", ["hier", "perfil"], "hier", "Ordenar pela hierarquia do perfil", ""],
                  ].map(([rotulo, ativas, alvo, dica, extra]) => (
                    <div
                      key={rotulo}
                      role="columnheader"
                      className={extra}
                      aria-sort={
                        ativas.includes(sortOption)
                          ? ["az", "perfil"].includes(sortOption) ? "ascending" : "descending"
                          : "none"
                      }
                    >
                      <button
                        type="button"
                        className={`lhd-sort ${ativas.includes(sortOption) ? "so" : ""}`}
                        title={dica}
                        onClick={() => setSortOption(alvo)}
                      >
                        {rotulo}
                        {ativas.includes(sortOption) && (
                          <span aria-hidden="true" className="lhd-seta">
                            {["az", "perfil"].includes(sortOption) ? "↑" : "↓"}
                          </span>
                        )}
                      </button>
                    </div>
                  ))}
                  <span role="columnheader">Hoje</span>
                  <div
                    role="columnheader"
                    className="h-mes"
                    aria-sort={sortOption === "atendimentos" ? "descending" : "none"}
                  >
                    <button
                      type="button"
                      className={`lhd-sort ${sortOption === "atendimentos" ? "so" : ""}`}
                      title="Ordenar por atendimentos no mês"
                      onClick={() => setSortOption("atendimentos")}
                    >
                      Atendimentos
                      {sortOption === "atendimentos" && (
                        <span aria-hidden="true" className="lhd-seta">↓</span>
                      )}
                    </button>
                  </div>
                  <span aria-hidden="true" />
          </div>
          {filteredUsers.length === 0 ? (
            <div className="empty">
              <p>Nenhuma pessoa encontrada</p>
              <p>Revise a busca e os filtros.</p>
            </div>
          ) : (
            filteredUsers.map((u) => {
              const nome = nomeDaPessoa(u);
              const pf = perfisAcesso.find((p) => String(p.id) === String(u.perfilAcessoId));
              const doDia = agendamentosDaPessoa(agenda, u, (a) => a.dataAgendamento === hojeIso);
              const noMes = realizadosNoMes(agenda, u, hojeIso);
              const primeiroHorario = doDia
                .map((a) => a.horaInicio ?? a.horario)
                .filter(Boolean)
                .sort()[0];
              const whatsapp = telefoneParaWhatsapp(u);
              const estadoAgenda = !u.apareceNaAgenda ? (
                <span className="ag-no">
                  <PrototypeIcon name="caloff" size="s" />
                  Não atende
                </span>
              ) : doDia.length > 0 ? (
                <span className="today">
                  <span className="dot" aria-hidden="true" />
                  {doDia.length} hoje
                </span>
              ) : (
                <span>sem horários hoje</span>
              );
                    const semPerfil = u.ativo !== false && !u.perfilAcessoId;
                    const botaoAtribuir =
                      semPerfil && canManageUsers && u.perfilAcessoCodigo !== "DONO" ? (
                        <button
                          type="button"
                          className="btn-s atr-perfil"
                    onClick={(e) => {
                      e.stopPropagation();
                            setAtribuirPessoa(u);
                          }}
                        >
                          Atribuir perfil
                        </button>
                      ) : null;
              return (
                <div
                  key={u.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Abrir ficha de ${nome}`}
                  style={u.ativo === false ? { opacity: 0.6 } : undefined}
                  onClick={() => abrirFicha(u)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      abrirFicha(u);
                    }
                  }}
                        className={`row ${semPerfil ? "row-aviso" : ""} ${entrada("agenda-delay-200")}`}
                >
                  <div className="who">
                    {avatar(u)}
                    <div className="t">
                      <b>{nome}</b>
                      <span>
                        {formatCargoLabel(u.roleName)}
                        {u.ativo === false ? " · desativado" : ""}
                      </span>
                    </div>
                  </div>
                        <div className="c-pf">
                          {badge(pf)}
                          {botaoAtribuir}
                        </div>
                  <div className="c-hoje">
                    {estadoAgenda}
                    {u.apareceNaAgenda && primeiroHorario ? ` · ${String(primeiroHorario).slice(0, 5)}` : ""}
                  </div>
                  <div className="c-mes">
                    {u.apareceNaAgenda ? (
                      <>
                        {noMes.length}
                        <span className="mes">em {monthName}</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </div>
                  <div className="racts">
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
                      className="vm"
                      aria-label={`Ver ${nome}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        abrirFicha(u);
                      }}
                    >
                      Ver
                      <PrototypeIcon name="cr" size="s" />
                    </button>
                  </div>
                  <div className="c-meta">
                    {badge(pf)}
                    {u.apareceNaAgenda ? <span>{doDia.length} hoje</span> : <span>Não atende</span>}
                          {botaoAtribuir}
                  </div>
                </div>
              );
            })
          )}
              </div>
      </BarraPerfis>
    </>
  );
}
