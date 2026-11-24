// Gestão de Equipe (casca): escolhe a vista (lista, ficha da pessoa, perfis, auditoria), guarda os
// filtros e liga os filhos. Dados em useEquipeDados, regras em filtrosEquipe, telas em ListaEquipe
// e BarraPerfis.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useOrg } from "../../contexts/OrgContext";
import { usePapel } from "../../hooks/usePapel";
import { useToast } from "../../contexts/useToast.js";
import { getApiErrorToastMessage } from "../../services/api";
import { useAgoraDaClinica } from "../hooks/useAgoraDaClinica.js";
import {
  sortProfilesByHierarchy,
  prunePinnedProfileIds,
  catalogFunctionTotal,
  profileFunctionCount,
} from "./equipePrototypeUtils";
import { useNavigate } from "react-router";
import { useRotaAtual } from "../../rotas/useRotaAtual.js";
import { caminhos } from "../../rotas/caminhos.js";
import NaoEncontrado from "../../rotas/NaoEncontrado.jsx";
import { useEntradaTela } from "../../hooks/useEntradaTela.js";
import { ConfigTableSkeleton } from "../shared/ConfigPanelSkeletons";
import { AtribuirPerfilModal } from "./AtribuirPerfilModal";
import { InviteModal } from "./InviteModal";
import { VincularMembrosAoPerfilModal } from "./VincularMembrosAoPerfilModal";
import { GestaoPerfisTab } from "./GestaoPerfisTab";
import { AuditoriaView } from "./AuditoriaView";
import EquipePessoaView from "./EquipePessoaView";
import { ListaEquipe } from "./ListaEquipe";
import { useEquipeDados } from "./useEquipeDados";
import {
  calcularStats,
  contarFiltrosAtivos,
  filtrarEOrdenarEquipe,
  fixadosEfetivos,
  gravarFixados,
  lerFixados,
  nomeDoMes,
} from "./filtrosEquipe";
import "./equipePrototypeBase.css";
import "./gestaoEquipe.css";

export function GestaoUsuariosView({
  onDisponibilidadeInvalidate,
  onEquipeInvalidate,
  onNavigateAgenda,
  onSelectPatient,
  onPerfilAtualizado,
  onEquipeDirtyChange = () => {},
}) {
  const toast = useToast();
  const {
    roleUserId: currentRoleUserId,
    recarregarContextoOrg,
    orgId,
    roleNome,
    papel,
    apareceNaAgenda,
  } = useOrg();
  const {
    isDono,
    canSeeConfigEquipe,
    canCreateUsers,
    canManageUsers,
    canDeleteUsers,
    canSeeConfigPerfil,
    canEditConfigPerfil,
    canSeeConfigAuditoria,
    canSeeAgenda,
    canSeeAgendaMulti,
    canManageBloqueiosAgenda,
  } = usePapel();
  const rota = useRotaAtual();
  const navigate = useNavigate();
  const resolvedTarget =
    rota.membroId === "me" ? currentRoleUserId : rota.membroId;
  const { fuso, hojeIso } = useAgoraDaClinica(60000);
  const activeTab = rota.equipeAba ?? "membros"; // 'membros' | 'auditoria' | 'perfis'
  const setActiveTab = (aba) =>
    aba !== activeTab && navigate(caminhos.equipe(aba === "membros" ? undefined : aba));

  // Filtros e janelas ficam aqui para valerem também ao trocar de aba ou abrir uma ficha.
  const [searchName, setSearchName] = useState("");
  const [filterLevel, setFilterLevel] = useState("");
  const [selectedProfileIds, setSelectedProfileIds] = useState([]);
  const [statusFilter, setStatusFilter] = useState(""); // legado: ativos | inativos | agenda | hoje | mes
  const [selectedStatusFilters, setSelectedStatusFilters] = useState([]);
  const [agendaAvailabilityFilter, setAgendaAvailabilityFilter] = useState("all");
  const [selectedAgendaFilters, setSelectedAgendaFilters] = useState([]);
  const [selectedAtendimentoFilters, setSelectedAtendimentoFilters] = useState([]);
  const [sortOption, setSortOption] = useState("hier"); // 'hier' | 'az' | 'za' | 'perfil' | 'atendimentos'
  const [viewingProfileId, setViewingProfileId] = useState(null);
  const [pinnedProfileIds, setPinnedProfileIds] = useState(() => lerFixados(orgId));
  const [isTodosPerfisModalOpen, setIsTodosPerfisModalOpen] = useState(false);
  const [todosPerfisSearch, setTodosPerfisSearch] = useState("");
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteDraft, setInviteDraft] = useState(null);
  const [showVincularMembrosModal, setShowVincularMembrosModal] = useState(false);
  const [atribuirPessoa, setAtribuirPessoa] = useState(null);
  const [isFilterPopoverOpen, setIsFilterPopoverOpen] = useState(false);
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const [perfilParaAbrirNaAba, setPerfilParaAbrirNaAba] = useState(null);
  const [criarNovoNonce, setCriarNovoNonce] = useState(0);
  const [periodo, setPeriodo] = useState("mes"); // mes | 3m | ano
  const [isOwnerAgendaOpen, setIsOwnerAgendaOpen] = useState(false);
  const filterBtnRef = useRef(null);
  const sortWrapperRef = useRef(null);

  // Pede à aba de perfis para abrir um perfil (id, ou "copy:<id>" para partir de uma cópia).
  const onEditarPerfilNaAba = (perfilAcessoId) => {
    setPerfilParaAbrirNaAba(String(perfilAcessoId));
    setActiveTab("perfis");
  };
  const detailId = resolvedTarget ? String(resolvedTarget) : null;
  const selfTarget = Boolean(currentRoleUserId && detailId && detailId === String(currentRoleUserId));
  const selfOnly = !canSeeConfigEquipe && selfTarget;
  // Só nos blocos de conteúdo; a chave não muda ao filtrar, buscar ou salvar.
  const entrada = useEntradaTela("lista");


  // Clique fora fecha o menu de ordenação; Escape fecha ele e a folha de filtros.
  useEffect(() => {
    if (!isFilterPopoverOpen && !isSortMenuOpen) return undefined;
    const aoClicar = (e) => {
      if (sortWrapperRef.current && !sortWrapperRef.current.contains(e.target)) {
        setIsSortMenuOpen(false);
      }
    };
    const aoTeclar = (e) => {
      if (e.key !== "Escape") return;
      setIsSortMenuOpen(false);
      setIsFilterPopoverOpen(false);
    };
    document.addEventListener("mousedown", aoClicar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [isFilterPopoverOpen, isSortMenuOpen]);

  const {
    usuarios,
    setUsuarios,
    roles,
    perfisAcesso,
    especialidadesList,
    permissoes,
    permissionsByProfile,
    setPermissionsByProfile,
    agenda,
    agendaError,
    recarregarAgenda,
    loading,
    loadError,
    previewLoading,
    previewError,
    fetchHeaders,
    loadData,
    tentarNovamente,
    saveAccess,
    handleDeactivate,
    donoLogado,
    savingOwnerAgenda,
    ownerAgendaError,
    changeOwnerAgenda,
  } = useEquipeDados({
    orgId,
    canSeeConfigEquipe,
    canSeeAgenda,
    canManageUsers,
    canDeleteUsers,
    selfOnly,
    currentRoleUserId,
    roleNome,
    papel,
    apareceNaAgenda,
    hojeIso,
    periodo,
    toast,
    recarregarContextoOrg,
    onEquipeInvalidate,
    onDisponibilidadeInvalidate,
  });

  const detail = detailId ? usuarios.find((u) => String(u.id) === detailId) : null;
  const monthName = nomeDoMes(hojeIso);
  const stats = calcularStats(usuarios, agenda, hojeIso);

  // O filtro legado vale só enquanto não há marcação nova no mesmo grupo.
  const effectiveStatusFilters =
    selectedStatusFilters.length > 0
      ? selectedStatusFilters
      : ["ativos", "inativos"].includes(statusFilter)
        ? [statusFilter]
        : [];
  const effectiveAgendaFilters =
    selectedAgendaFilters.length > 0
      ? selectedAgendaFilters
      : agendaAvailabilityFilter !== "all"
        ? [agendaAvailabilityFilter]
        : [];
  const effectiveProfileIds =
    selectedProfileIds.length > 0 ? selectedProfileIds : filterLevel ? [String(filterLevel)] : [];

  const filteredUsers = filtrarEOrdenarEquipe(usuarios, {
    searchName,
    effectiveProfileIds,
    effectiveStatusFilters,
    effectiveAgendaFilters,
    selectedAtendimentoFilters,
    statusFilter,
    agenda,
    hojeIso,
    sortOption,
    perfisAcesso,
    permissionsByProfile,
    permissoes,
  });
  const activeFiltersCount = contarFiltrosAtivos({
    searchName,
    effectiveStatusFilters,
    effectiveProfileIds,
    effectiveAgendaFilters,
    selectedAtendimentoFilters,
    statusFilter,
  });

  const clearAllFilters = () => {
    setSearchName("");
    setFilterLevel("");
    setSelectedProfileIds([]);
    setStatusFilter("");
    setSelectedStatusFilters([]);
    setAgendaAvailabilityFilter("all");
    setSelectedAgendaFilters([]);
    setSelectedAtendimentoFilters([]);
    setViewingProfileId(null);
  };

  const abrirFicha = (u) => {
    setPeriodo("mes");
    navigate(caminhos.membro(u.id));
  };

  // Criar perfil: vai à aba de perfis e manda o editor abrir um perfil novo.
  const newProfile = () => {
    setPerfilParaAbrirNaAba(null);
    setCriarNovoNonce((n) => n + 1);
    setActiveTab("perfis");
  };

  const sortedProfiles = useMemo(
    () => sortProfilesByHierarchy(perfisAcesso, permissionsByProfile, permissoes),
    [perfisAcesso, permissionsByProfile, permissoes],
  );
  const selectedProfile = viewingProfileId
    ? perfisAcesso.find((p) => String(p.id) === String(viewingProfileId)) || null
    : null;

  // Fixados na barra: a lista guardada ou, sem ela, os 7 primeiros da hierarquia.
  const activePinnedProfileIds = fixadosEfetivos(pinnedProfileIds, sortedProfiles);
  const railProfiles = activePinnedProfileIds
    .map((id) => sortedProfiles.find((p) => String(p.id) === id))
    .filter(Boolean);

  const savePinned = (next) => {
    setPinnedProfileIds(next);
    gravarFixados(orgId, next);
  };
  // Ao carregar os perfis, ids guardados que não existem mais saem da lista (só regrava se mudou).
  useEffect(() => {
    if (!pinnedProfileIds) return;
    const pruned = prunePinnedProfileIds(pinnedProfileIds, perfisAcesso);
    if (pruned.length !== pinnedProfileIds.length) savePinned(pruned);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfisAcesso]);
  const togglePin = (profileId) => {
    const strId = String(profileId);
    const current = activePinnedProfileIds;
    savePinned(
      current.includes(strId)
        ? current.filter((id) => id !== strId)
        : [...current, strId],
    );
  };
  const pinnedCount = sortedProfiles.filter((p) =>
    activePinnedProfileIds.includes(String(p.id)),
  ).length;
  const allPinned = sortedProfiles.length > 0 && pinnedCount === sortedProfiles.length;
  const pinAllProfiles = () => savePinned(sortedProfiles.map((p) => String(p.id)));
  // como no protótipo: "Desafixar todos" deixa só o Dono
  const unpinAllProfiles = () =>
    savePinned(sortedProfiles.filter((p) => p.codigo === "DONO").map((p) => String(p.id)));


  const profileIds = (p) => permissionsByProfile[p.id];
  const agendaAparecerId = permissoes.find((p) => p.codigo === "AGENDA_APARECER")?.permissaoId;
  const attends = (p) => Boolean(profileIds(p)?.includes(agendaAparecerId));
  const count = (p) =>
    usuarios.filter((u) => u.ativo !== false && String(u.perfilAcessoId) === String(p.id)).length;
  const subtituloPerfil = (profile) =>
    previewLoading
      ? "Carregando funções…"
      : profileIds(profile)
            ? `${profileFunctionCount(profileIds(profile), permissoes, profile.codigo === "DONO")} de ${catalogFunctionTotal(permissoes)} · ${attends(profile) ? "atende" : "não atende"}`
        : "Funções indisponíveis";

  const selecionarPerfil = (p) => {
    const id = String(p.id);
    setViewingProfileId(id);
    setFilterLevel(id);
    setSelectedProfileIds([id]);
  };
  const limparPerfil = () => {
    setViewingProfileId(null);
    setFilterLevel("");
    setSelectedProfileIds([]);
  };
  // Tira só este perfil do filtro (a faixa e as pílulas usam o mesmo gesto).
  const removerPerfil = (strId) => {
    setSelectedProfileIds((prev) => prev.filter((id) => id !== strId));
    setFilterLevel((nivel) => (nivel === strId ? "" : nivel));
    setViewingProfileId((atual) => (atual === strId ? null : atual));
  };

  const backToTeam = (opts) => {
    navigate(caminhos.equipe(), { state: opts?.semGuarda ? { semGuarda: true } : undefined });
  };

  // A ficha do próprio usuário avisou que o perfil mudou: reflete na lista e nas funções do perfil.
  const handlePerfilAtualizado = (campos) => {
    if (!detail || String(detail.id) !== String(currentRoleUserId)) return;
    const { id: _id, ...resto } = campos || {};
    setUsuarios((prev) => prev.map((u) => (u.id === detail.id ? { ...u, ...resto } : u)));
    [
      ["apareceNaAgenda", "AGENDA_APARECER"],
      ["agendaMultiVer", "AGENDA_MULTI_VER"],
    ].forEach(([campo, codigo]) => {
      if (!(campo in resto)) return;
      const funcao = permissoes.find((p) => p.codigo === codigo);
      if (!funcao || !detail.perfilAcessoId) return;
      setPermissionsByProfile((prev) => {
        const atuais = prev[detail.perfilAcessoId] || [];
        const semEla = atuais.filter((id) => id !== funcao.permissaoId);
        return {
          ...prev,
          [detail.perfilAcessoId]: resto[campo] ? [...semEla, funcao.permissaoId] : semEla,
        };
      });
    });
    onPerfilAtualizado?.(campos);
  };

  const perfilDaFicha = detail
    ? perfisAcesso.find((p) => String(p.id) === String(detail.perfilAcessoId)) ||
      (selfOnly ? { codigo: papel, nome: papel } : undefined)
    : undefined;

  const onTentarNovamenteDados = () => {
    loadData();
    recarregarAgenda();
  };

  // Sem permissão de equipe e fora da própria ficha: só o aviso (depois de todos os ganchos).
  if (!canSeeConfigEquipe && !selfTarget) {
    return (
      <div className="prototype-equipe">
        <p>Você não tem permissão para visualizar a equipe.</p>
      </div>
    );
  }

  return (
    <div className="prototype-equipe">
      {loadError ? (
        <div role="alert" className="team-error">
          <span>{loadError}</span>
          <button type="button" className="btn-s" onClick={tentarNovamente}>
            Tentar novamente
          </button>
        </div>
      ) : loading ? (
        <ConfigTableSkeleton rows={6} mobileCards />
      ) : detailId && !detail ? (
        <NaoEncontrado />
      ) : detail ? (
        <EquipePessoaView
          key={detail.id}
          pessoa={detail}
          isSelf={String(detail.id) === String(currentRoleUserId)}
          onPerfilAtualizado={handlePerfilAtualizado}
          perfil={perfilDaFicha}
          pessoas={usuarios}
          permissoes={permissoes}
          permissoesPerfil={permissionsByProfile[detail.perfilAcessoId] || []}
          loadingPermissoes={previewLoading}
          permissoesError={previewError}
          onRetryPermissoes={selfOnly ? undefined : loadData}
          agenda={agenda || []}
          loadingAgenda={Boolean(canSeeAgenda) && agenda === null}
          agendaError={agendaError}
          fuso={fuso}
          hojeIso={hojeIso}
          canManageUsers={!selfOnly && canManageUsers}
          canDeleteUsers={!selfOnly && canDeleteUsers}
          canSeeAgenda={canSeeAgenda}
          canSeeConfigPerfil={canSeeConfigPerfil}
          canSeeConfigAuditoria={canSeeConfigAuditoria}
          onBack={backToTeam}
          onEditarPerfil={onEditarPerfilNaAba}
          onDesativar={(pessoa) => handleDeactivate(pessoa?.id ? pessoa : detail)}
          orgId={orgId}
          canManageDisponibilidade={Boolean(isDono || canManageUsers || canManageBloqueiosAgenda)}
          onDisponibilidadeInvalidate={onDisponibilidadeInvalidate}
          onEquipeInvalidate={() => {
            recarregarContextoOrg?.();
            onEquipeInvalidate?.();
          }}
          onSelectPatient={onSelectPatient}
          onNavigateAgenda={onNavigateAgenda}
          onSalvarAcesso={saveAccess}
          roles={roles}
          perfisAcesso={perfisAcesso}
          onPeriodoChange={setPeriodo}
          permissionsByProfile={permissionsByProfile}
          canEditPerfis={!selfOnly && canEditConfigPerfil}
          viewerIsDono={Boolean(isDono)}
          onDirtyChange={onEquipeDirtyChange}
        />
      ) : selfOnly ? (
        <p role="status">Carregando seu usuário…</p>
      ) : activeTab === "perfis" ? (
        <GestaoPerfisTab
          perfisAcesso={perfisAcesso}
          permissoes={permissoes}
          usuarios={usuarios}
          onReload={loadData}
          fetchHeaders={fetchHeaders}
          perfilParaAbrir={perfilParaAbrirNaAba}
          onPerfilParaAbrirConsumido={() => setPerfilParaAbrirNaAba(null)}
          criarNovoNonce={criarNovoNonce}
          canEdit={canEditConfigPerfil}
          onDirtyChange={onEquipeDirtyChange}
          onBack={(opts) => {
            backToTeam(opts);
            // Voltou do editor: se o convite estava em andamento, ele reabre com o rascunho.
            if (inviteDraft) setShowInviteModal(true);
          }}
          onSaved={(perfil) => {
            if (perfil?.id == null) return;
            setInviteDraft((rascunho) =>
              rascunho ? { ...rascunho, form: { ...rascunho.form, perfilAcessoId: String(perfil.id) } } : rascunho,
            );
          }}
        />
      ) : activeTab === "auditoria" ? (
        <div>
          <div className="crumb">
            <button type="button" className="vm" onClick={() => setActiveTab("membros")}>
              Gestão de Equipe
            </button>
            <span>/</span>
            <span>Auditoria</span>
          </div>
          <div className="phd">
            <div>
              <h2>Histórico / Auditoria</h2>
              <p>Acompanhe quem fez cada ação e o que mudou na clínica.</p>
            </div>
          </div>
          <AuditoriaView />
        </div>
      ) : (
        <ListaEquipe
          usuarios={usuarios}
          filteredUsers={filteredUsers}
          stats={stats}
          agenda={agenda}
          agendaError={agendaError}
          previewError={previewError}
          onTentarNovamenteDados={onTentarNovamenteDados}
          hojeIso={hojeIso}
          monthName={monthName}
          entrada={entrada}
          perfisAcesso={perfisAcesso}
          permissoes={permissoes}
          permissionsByProfile={permissionsByProfile}
          profileIds={profileIds}
          count={count}
          canCreateUsers={canCreateUsers}
          canManageUsers={canManageUsers}
          canSeeAgendaMulti={canSeeAgendaMulti}
          onConvidar={() => setShowInviteModal(true)}
          abrirFicha={abrirFicha}
          setAtribuirPessoa={setAtribuirPessoa}
          searchName={searchName}
          setSearchName={setSearchName}
          sortOption={sortOption}
          setSortOption={setSortOption}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          selectedStatusFilters={selectedStatusFilters}
          setSelectedStatusFilters={setSelectedStatusFilters}
          effectiveStatusFilters={effectiveStatusFilters}
          setAgendaAvailabilityFilter={setAgendaAvailabilityFilter}
          agendaAvailabilityFilter={agendaAvailabilityFilter}
          selectedAgendaFilters={selectedAgendaFilters}
          setSelectedAgendaFilters={setSelectedAgendaFilters}
          effectiveAgendaFilters={effectiveAgendaFilters}
          selectedAtendimentoFilters={selectedAtendimentoFilters}
          setSelectedAtendimentoFilters={setSelectedAtendimentoFilters}
          setSelectedProfileIds={setSelectedProfileIds}
          setFilterLevel={setFilterLevel}
          effectiveProfileIds={effectiveProfileIds}
          removerPerfil={removerPerfil}
          isFilterPopoverOpen={isFilterPopoverOpen}
          setIsFilterPopoverOpen={setIsFilterPopoverOpen}
          isSortMenuOpen={isSortMenuOpen}
          setIsSortMenuOpen={setIsSortMenuOpen}
          filterBtnRef={filterBtnRef}
          sortWrapperRef={sortWrapperRef}
          activeFiltersCount={activeFiltersCount}
          clearAllFilters={clearAllFilters}
          barra={{
            loading,
            detailId,
            activeTab,
            viewingProfileId,
            effectiveProfileIds,
            railProfiles,
            selectedProfile,
            perfisAcesso,
            sortedProfiles,
            permissoes,
            count,
            profileIds,
            attends,
            subtituloPerfil,
            stats,
            selecionarPerfil,
            limparPerfil,
            fecharFaixa: () => selectedProfile && removerPerfil(String(selectedProfile.id)),
            newProfile,
            onEditarPerfilNaAba,
            onVincular: () => setShowVincularMembrosModal(true),
            canEditConfigPerfil,
            canManageUsers,
            isTodosPerfisModalOpen,
            setIsTodosPerfisModalOpen,
            todosPerfisSearch,
            setTodosPerfisSearch,
            activePinnedProfileIds,
            togglePin,
            pinnedCount,
            allPinned,
            pinAllProfiles,
            unpinAllProfiles,
            previewLoading,
            previewError,
            onRetryPermissoes: loadData,
            donoLogado,
            permissionsByProfile,
            isOwnerAgendaOpen,
            setIsOwnerAgendaOpen,
            savingOwnerAgenda,
            ownerAgendaError,
            changeOwnerAgenda,
          }}
        />
      )}

      {showInviteModal && (
        <InviteModal
          roles={roles}
          perfisAcesso={perfisAcesso}
          permissoes={permissoes}
          especialidadesList={especialidadesList}
          initialDraft={inviteDraft}
          canEditConfigPerfil={canEditConfigPerfil}
          fetchHeaders={fetchHeaders}
          onClose={() => {
            setShowInviteModal(false);
            setInviteDraft(null);
          }}
          onSuccess={() => {
            setShowInviteModal(false);
            setInviteDraft(null);
            loadData();
            onEquipeInvalidate?.();
          }}
          onEditarPerfilNaAba={(id, draft) => {
            setInviteDraft(draft);
            setShowInviteModal(false);
            onEditarPerfilNaAba(id);
          }}
        />
      )}
      <AtribuirPerfilModal
        aberto={Boolean(atribuirPessoa)}
        pessoa={atribuirPessoa}
        perfis={perfisAcesso}
        permissionsByProfile={permissionsByProfile}
        catalogo={permissoes}
        onFechar={() => setAtribuirPessoa(null)}
        onConfirmar={async (perfilId) => {
          try {
            await saveAccess(atribuirPessoa, { perfilAcessoId: perfilId });
            setAtribuirPessoa(null);
          } catch (err) {
            toast.error(getApiErrorToastMessage(err, "Não foi possível atribuir o perfil."));
          }
        }}
      />
      {showVincularMembrosModal && (
        <VincularMembrosAoPerfilModal
          isOpen={showVincularMembrosModal}
          onClose={() => setShowVincularMembrosModal(false)}
          selectedProfile={selectedProfile}
          usuarios={usuarios}
          perfisAcesso={perfisAcesso}
          onSuccess={async () => {
            await loadData();
            onEquipeInvalidate?.();
          }}
        />
      )}
    </div>
  );
}
