// Gestão de Equipe (casca): escolhe a vista (lista, ficha da pessoa, perfis, auditoria), mantém os
// filtros acima das vistas e entrega tudo pronto aos filhos. Dados: useEquipeDados; regras de filtro:
// filtrosEquipe e useFiltrosEquipe; lista e barra de perfis: ListaEquipe e BarraPerfis.
import React, { useLayoutEffect, useMemo, useState } from "react";
import { usePapel } from "../../hooks/usePapel";
import { useOrg } from "../../contexts/OrgContext";
import { useToast } from "../../contexts/useToast.js";
import { getApiErrorToastMessage } from "../../services/api";
import { useAgoraDaClinica } from "../hooks/useAgoraDaClinica.js";
import {
  catalogFunctionTotal,
  profileFunctionCount,
  prunePinnedProfileIds,
  sortProfilesByHierarchy,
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
import { useFiltrosEquipe } from "./useFiltrosEquipe";
import {
  calcularStats,
  contarFiltrosAtivos,
  filtrarEOrdenarEquipe,
  fixadosEfetivos,
  gravarFixados,
  lerFixados,
  nomeDoMes,
} from "./filtrosEquipe";
import "./gestaoEquipe.css";
// Tamanho e cor base que toda a tela herda (antes vinham da raiz de CSS antiga).
const CLASSE_RAIZ = "text-[14px] leading-[1.45] text-app-ink";

const FOCO_ANEL =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";

const CLASSE_ERRO =
  "mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-red-700";

const CLASSE_BTN_SEC = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-800 transition duration-150 hover:border-app-accent hover:text-[#007F6B] ${FOCO_ANEL}`;

function AvisoErroEquipe({ mensagem, aoTentar }) {
  return (
    <div role="alert" className={CLASSE_ERRO}>
      <span>{mensagem}</span>
      <button type="button" className={CLASSE_BTN_SEC} onClick={aoTentar}>
        Tentar novamente
      </button>
    </div>
  );
}

function VistaAuditoria({ voltar }) {
  return (
    <div>
      <div className="mb-3 flex items-center gap-1.5 text-slate-500">
        <button
          type="button"
          className={`flex cursor-pointer items-center gap-1 font-bold text-[#007F6B] ${FOCO_ANEL}`}
          onClick={voltar}
        >
          Gestão de Equipe
        </button>
        <span>/</span>
        <span>Auditoria</span>
      </div>
      <div className="mb-[18px] flex items-end justify-between gap-3">
        <div>
          <h2 className="text-[22px] md:text-2xl font-bold leading-[1.45] md:leading-[1.45] tracking-[-0.02em]">
            Histórico / Auditoria
          </h2>
          <p className="mt-1 hidden md:block text-[13px] leading-[1.45] text-slate-500">
            Acompanhe quem fez cada ação e o que mudou na clínica.
          </p>
        </div>
      </div>
      <AuditoriaView />
    </div>
  );
}

// Perfis fixados na barra: guarda por clínica, poda ids que sumiram e oferece os gestos de fixar.
function useFixadosNaBarra(orgId, perfisAcesso, perfisOrdenados, usuarios) {
  const [guardados, setGuardados] = useState(() => lerFixados(orgId));

  const gravar = (proximos) => {
    setGuardados(proximos);
    gravarFixados(orgId, proximos);
  };

  // Ao carregar os perfis, ids guardados que não existem mais saem da lista (só regrava se mudou). Layout: grava no mesmo commit em que a barra aparece filtrada.
  useLayoutEffect(() => {
    if (!guardados) return;
    const limpos = prunePinnedProfileIds(guardados, perfisAcesso);
    if (limpos.length !== guardados.length) gravar(limpos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perfisAcesso]);

  // A lista guardada ou, sem ela, os 7 primeiros da hierarquia.
  const ids = fixadosEfetivos(guardados, perfisOrdenados);
  const perfisNoTrilho = ids
    .map((id) => perfisOrdenados.find((p) => String(p.id) === id))
    .filter(Boolean);
  const quantos = perfisOrdenados.filter((p) =>
    ids.includes(String(p.id)),
  ).length;

  return {
    ids,
    perfisNoTrilho,
    quantos,
    todos: perfisOrdenados.length > 0 && quantos === perfisOrdenados.length,
    alternar: (perfilId) => {
      const alvo = String(perfilId);
      gravar(
        ids.includes(alvo) ? ids.filter((id) => id !== alvo) : [...ids, alvo],
      );
    },
    fixarTodos: () => gravar(perfisOrdenados.map((p) => String(p.id))),
    // como no protótipo: "Desafixar todos" deixa só o Dono
    deixarSoDono: () =>
      gravar(
        perfisOrdenados
          .filter((p) => p.codigo === "DONO")
          .map((p) => String(p.id)),
      ),
    contarAtivos: (perfil) =>
      usuarios.filter(
        (u) =>
          u.ativo !== false && String(u.perfilAcessoId) === String(perfil.id),
      ).length,
  };
}

export function GestaoUsuariosView({
  onSelectPatient,
  onNavigateAgenda,
  onEquipeDirtyChange = () => {},
  onDisponibilidadeInvalidate,
  onEquipeInvalidate,
  onPerfilAtualizado,
}) {
  const toast = useToast();
  const papelDoUsuario = usePapel();
  const {
    // agenda
    canSeeAgenda,
    canSeeAgendaMulti,
    canManageBloqueiosAgenda,
    // pessoas da equipe
    canCreateUsers,
    canManageUsers,
    canDeleteUsers,
    canSeeConfigEquipe,
    // perfis e auditoria
    canSeeConfigPerfil,
    canEditConfigPerfil,
    canSeeConfigAuditoria,
    isDono,
  } = papelDoUsuario;
  const {
    roleUserId: meuRoleUserId,
    recarregarContextoOrg,
    orgId,
    roleNome,
    papel,
    apareceNaAgenda,
  } = useOrg();
  const rota = useRotaAtual();
  const navigate = useNavigate();
  const { fuso, hojeIso } = useAgoraDaClinica(60000);
  const entrada = useEntradaTela("lista");
  const filtros = useFiltrosEquipe();

  const aba = rota.equipeAba ?? "membros";
  const irParaAba = (destino) => {
    if (destino === aba) return;
    navigate(caminhos.equipe(destino === "membros" ? undefined : destino));
  };
  const idDaFicha =
    (rota.membroId === "me" ? meuRoleUserId : rota.membroId) || null;
  const idDaFichaTexto = idDaFicha ? String(idDaFicha) : null;
  const ehOProprio = Boolean(
    meuRoleUserId && idDaFichaTexto && idDaFichaTexto === String(meuRoleUserId),
  );
  const soOProprio = !canSeeConfigEquipe && ehOProprio;
  const [janelaPerfisAberta, setJanelaPerfisAberta] = useState(false);
  const [buscaJanelaPerfis, setBuscaJanelaPerfis] = useState("");
  const [conviteAberto, setConviteAberto] = useState(false);
  const [rascunhoConvite, setRascunhoConvite] = useState(null);
  const [vincularAberto, setVincularAberto] = useState(false);
  const [pessoaSemPerfil, setPessoaSemPerfil] = useState(null);
  const [perfilParaEditor, setPerfilParaEditor] = useState(null);
  const [senhaNovoPerfil, setSenhaNovoPerfil] = useState(0);
  const [periodo, setPeriodo] = useState("mes");
  const [agendaDonoAberta, setAgendaDonoAberta] = useState(false);
  const dados = useEquipeDados({
    orgId,
    canSeeConfigEquipe,
    canSeeAgenda,
    canManageUsers,
    canDeleteUsers,
    selfOnly: soOProprio,
    currentRoleUserId: meuRoleUserId,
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
  const {
    usuarios,
    perfisAcesso,
    permissoes,
    permissionsByProfile,
    agenda,
    loading,
    loadError,
  } = dados;
  const pessoaDaFicha = idDaFichaTexto
    ? usuarios.find((u) => String(u.id) === idDaFichaTexto)
    : null;
  const perfisOrdenados = useMemo(
    () =>
      sortProfilesByHierarchy(perfisAcesso, permissionsByProfile, permissoes),
    [perfisAcesso, permissionsByProfile, permissoes],
  );
  const perfilEscolhido = filtros.perfilEmFoco
    ? perfisAcesso.find((p) => String(p.id) === String(filtros.perfilEmFoco)) ||
      null
    : null;
  const fixados = useFixadosNaBarra(
    orgId,
    perfisAcesso,
    perfisOrdenados,
    usuarios,
  );

  const nomeMes = nomeDoMes(hojeIso);
  const stats = calcularStats(usuarios, agenda, hojeIso);
  const listaFiltrada = filtrarEOrdenarEquipe(usuarios, {
    searchName: filtros.busca,
    effectiveProfileIds: filtros.perfisEfetivos,
    effectiveStatusFilters: filtros.statusEfetivos,
    effectiveAgendaFilters: filtros.agendaEfetivos,
    selectedAtendimentoFilters: filtros.atendimentoMarcados,
    statusFilter: filtros.statusLegado,
    agenda,
    hojeIso,
    sortOption: filtros.ordem,
    perfisAcesso,
    permissionsByProfile,
    permissoes,
  });
  const totalFiltrosAtivos = contarFiltrosAtivos({
    searchName: filtros.busca,
    effectiveStatusFilters: filtros.statusEfetivos,
    effectiveProfileIds: filtros.perfisEfetivos,
    effectiveAgendaFilters: filtros.agendaEfetivos,
    selectedAtendimentoFilters: filtros.atendimentoMarcados,
    statusFilter: filtros.statusLegado,
  });

  // --- navegação entre abas e fichas ---
  const editarPerfilNaAba = (perfilAcessoId) => {
    setPerfilParaEditor(String(perfilAcessoId));
    irParaAba("perfis");
  };
  const criarPerfil = () => {
    setPerfilParaEditor(null);
    setSenhaNovoPerfil((n) => n + 1);
    irParaAba("perfis");
  };
  const abrirFichaDa = (pessoa) => navigate(caminhos.membro(pessoa.id));
  const voltarParaEquipe = (opcoes) =>
    navigate(caminhos.equipe(), {
      state: opcoes?.semGuarda ? { semGuarda: true } : undefined,
    });
  const recarregarTudo = () => {
    dados.loadData();
    dados.recarregarAgenda();
  };

  // --- funções de cada perfil (legenda, "atende") ---
  const funcoesDoPerfil = (perfil) => permissionsByProfile[perfil.id];
  const idAgendaAparecer = permissoes.find(
    (f) => f.codigo === "AGENDA_APARECER",
  )?.permissaoId;
  const perfilAtende = (perfil) =>
    Boolean(funcoesDoPerfil(perfil)?.includes(idAgendaAparecer));
  const legendaDoPerfil = (perfil) => {
    if (dados.previewLoading) return "Carregando funções…";
    const funcoes = funcoesDoPerfil(perfil);
    if (!funcoes) return "Funções indisponíveis";
    const tem = profileFunctionCount(
      funcoes,
      permissoes,
      perfil.codigo === "DONO",
    );
    const situacao = perfilAtende(perfil) ? "atende" : "não atende";
    return `${tem} de ${catalogFunctionTotal(permissoes)} · ${situacao}`;
  };

  // A ficha do próprio usuário mudou o perfil: espelha na lista e nas funções do perfil.
  const aoAtualizarPerfilProprio = (campos) => {
    if (!pessoaDaFicha || String(pessoaDaFicha.id) !== String(meuRoleUserId))
      return;
    const { id: _ignorado, ...alteracoes } = campos || {};
    dados.setUsuarios((anteriores) =>
      anteriores.map((u) =>
        u.id === pessoaDaFicha.id ? { ...u, ...alteracoes } : u,
      ),
    );
    const perfilId = pessoaDaFicha.perfilAcessoId;
    [
      ["apareceNaAgenda", "AGENDA_APARECER"],
      ["agendaMultiVer", "AGENDA_MULTI_VER"],
    ].forEach(([campo, codigo]) => {
      if (!(campo in alteracoes)) return;
      const funcao = permissoes.find((f) => f.codigo === codigo);
      if (!funcao || !perfilId) return;
      dados.setPermissionsByProfile((anteriores) => {
        const semEla = (anteriores[perfilId] || []).filter(
          (id) => id !== funcao.permissaoId,
        );
        return {
          ...anteriores,
          [perfilId]: alteracoes[campo]
            ? [...semEla, funcao.permissaoId]
            : semEla,
        };
      });
    });
    onPerfilAtualizado?.(campos);
  };

  const perfilDaFicha = pessoaDaFicha
    ? perfisAcesso.find(
        (p) => String(p.id) === String(pessoaDaFicha.perfilAcessoId),
      ) || (soOProprio ? { codigo: papel, nome: papel } : undefined)
    : undefined;

  // Sem permissão de equipe e fora da própria ficha: só o aviso (depois de todos os ganchos).
  if (!canSeeConfigEquipe && !ehOProprio) {
    return (
      <div
        className={`${CLASSE_RAIZ} rounded-xl border border-[#e2e8f0] bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.08)]`}
        data-testid="equipe-raiz"
      >
        <p className="text-sm font-medium text-slate-700">Você não tem permissão para visualizar a equipe.</p>
      </div>
    );
  }

  const barra = {
    loading,
    detailId: idDaFichaTexto,
    activeTab: aba,
    viewingProfileId: filtros.perfilEmFoco,
    effectiveProfileIds: filtros.perfisEfetivos,
    railProfiles: fixados.perfisNoTrilho,
    selectedProfile: perfilEscolhido,
    perfisAcesso,
    sortedProfiles: perfisOrdenados,
    permissoes,
    count: fixados.contarAtivos,
    profileIds: funcoesDoPerfil,
    attends: perfilAtende,
    subtituloPerfil: legendaDoPerfil,
    stats,
    selecionarPerfil: filtros.focarPerfil,
    limparPerfil: filtros.desfocarPerfil,
    fecharFaixa: () =>
      perfilEscolhido && filtros.retirarPerfil(String(perfilEscolhido.id)),
    newProfile: criarPerfil,
    onEditarPerfilNaAba: editarPerfilNaAba,
    onVincular: () => setVincularAberto(true),
    canEditConfigPerfil,
    canManageUsers,
    isTodosPerfisModalOpen: janelaPerfisAberta,
    setIsTodosPerfisModalOpen: setJanelaPerfisAberta,
    todosPerfisSearch: buscaJanelaPerfis,
    setTodosPerfisSearch: setBuscaJanelaPerfis,
    activePinnedProfileIds: fixados.ids,
    togglePin: fixados.alternar,
    pinnedCount: fixados.quantos,
    allPinned: fixados.todos,
    pinAllProfiles: fixados.fixarTodos,
    unpinAllProfiles: fixados.deixarSoDono,
    previewLoading: dados.previewLoading,
    previewError: dados.previewError,
    onRetryPermissoes: dados.loadData,
    donoLogado: dados.donoLogado,
    permissionsByProfile,
    isOwnerAgendaOpen: agendaDonoAberta,
    setIsOwnerAgendaOpen: setAgendaDonoAberta,
    savingOwnerAgenda: dados.savingOwnerAgenda,
    ownerAgendaError: dados.ownerAgendaError,
    changeOwnerAgenda: dados.changeOwnerAgenda,
  };

  const montarFicha = () => {
    const permissoesDoPerfil =
      permissionsByProfile[pessoaDaFicha.perfilAcessoId] || [];
    const gestorSemSerEu = !soOProprio && canManageUsers;
    const eleMesmo = String(pessoaDaFicha.id) === String(meuRoleUserId);
    return (
      <EquipePessoaView
        viewerIsDono={Boolean(isDono)}
        canSeeAgenda={canSeeAgenda}
        canManageUsers={gestorSemSerEu}
        canDeleteUsers={!soOProprio && canDeleteUsers}
        canEditPerfis={!soOProprio && canEditConfigPerfil}
        canSeeConfigPerfil={canSeeConfigPerfil}
        canSeeConfigAuditoria={canSeeConfigAuditoria}
        canManageDisponibilidade={Boolean(
          isDono || canManageUsers || canManageBloqueiosAgenda,
        )}
        key={pessoaDaFicha.id}
        isSelf={eleMesmo}
        pessoa={pessoaDaFicha}
        pessoas={usuarios}
        perfil={perfilDaFicha}
        perfisAcesso={perfisAcesso}
        roles={dados.roles}
        permissoes={permissoes}
        permissoesPerfil={permissoesDoPerfil}
        permissionsByProfile={permissionsByProfile}
        orgId={orgId}
        fuso={fuso}
        hojeIso={hojeIso}
        agenda={agenda ?? []}
        agendaError={dados.agendaError}
        loadingAgenda={Boolean(canSeeAgenda) && agenda === null}
        loadingPermissoes={dados.previewLoading}
        permissoesError={dados.previewError}
        onRetryPermissoes={soOProprio ? undefined : dados.loadData}
        onSalvarAcesso={dados.saveAccess}
        onPeriodoChange={setPeriodo}
        onBack={voltarParaEquipe}
        onEditarPerfil={editarPerfilNaAba}
        onPerfilAtualizado={aoAtualizarPerfilProprio}
        onDirtyChange={onEquipeDirtyChange}
        onSelectPatient={onSelectPatient}
        onNavigateAgenda={onNavigateAgenda}
        onDisponibilidadeInvalidate={onDisponibilidadeInvalidate}
        onDesativar={(alvo) =>
          dados.handleDeactivate(alvo?.id ? alvo : pessoaDaFicha)
        }
        onEquipeInvalidate={() => {
          recarregarContextoOrg?.();
          onEquipeInvalidate?.();
        }}
      />
    );
  };

  const montarAbaPerfis = () => (
    <GestaoPerfisTab
      usuarios={usuarios}
      perfisAcesso={perfisAcesso}
      permissoes={permissoes}
      onReload={dados.loadData}
      fetchHeaders={dados.fetchHeaders}
      perfilParaAbrir={perfilParaEditor}
      onPerfilParaAbrirConsumido={() => setPerfilParaEditor(null)}
      criarNovoNonce={senhaNovoPerfil}
      canEdit={canEditConfigPerfil}
      onDirtyChange={onEquipeDirtyChange}
      onBack={(opcoes) => {
        voltarParaEquipe(opcoes);
        // Convite em andamento antes de ir editar o perfil: reabre com o rascunho guardado.
        if (rascunhoConvite) setConviteAberto(true);
      }}
      onSaved={(perfil) => {
        if (perfil?.id == null) return;
        setRascunhoConvite((rascunho) =>
          rascunho
            ? {
                ...rascunho,
                form: { ...rascunho.form, perfilAcessoId: String(perfil.id) },
              }
            : rascunho,
        );
      }}
    />
  );

  const montarLista = () => (
    <ListaEquipe
      usuarios={usuarios}
      filteredUsers={listaFiltrada}
      stats={stats}
      agenda={agenda}
      agendaError={dados.agendaError}
      previewError={dados.previewError}
      onTentarNovamenteDados={recarregarTudo}
      hojeIso={hojeIso}
      monthName={nomeMes}
      entrada={entrada}
      perfisAcesso={perfisAcesso}
      permissoes={permissoes}
      permissionsByProfile={permissionsByProfile}
      profileIds={funcoesDoPerfil}
      count={fixados.contarAtivos}
      canCreateUsers={canCreateUsers}
      canManageUsers={canManageUsers}
      canSeeAgendaMulti={canSeeAgendaMulti}
      onConvidar={() => setConviteAberto(true)}
      abrirFicha={abrirFichaDa}
      setAtribuirPessoa={setPessoaSemPerfil}
      searchName={filtros.busca}
      setSearchName={filtros.setBusca}
      sortOption={filtros.ordem}
      setSortOption={filtros.setOrdem}
      statusFilter={filtros.statusLegado}
      setStatusFilter={filtros.setStatusLegado}
      selectedStatusFilters={filtros.statusMarcados}
      setSelectedStatusFilters={filtros.setStatusMarcados}
      effectiveStatusFilters={filtros.statusEfetivos}
      setAgendaAvailabilityFilter={filtros.setAgendaLegado}
      agendaAvailabilityFilter={filtros.agendaLegado}
      selectedAgendaFilters={filtros.agendaMarcados}
      setSelectedAgendaFilters={filtros.setAgendaMarcados}
      effectiveAgendaFilters={filtros.agendaEfetivos}
      selectedAtendimentoFilters={filtros.atendimentoMarcados}
      setSelectedAtendimentoFilters={filtros.setAtendimentoMarcados}
      setSelectedProfileIds={filtros.setPerfisMarcados}
      setFilterLevel={filtros.setNivelLegado}
      effectiveProfileIds={filtros.perfisEfetivos}
      removerPerfil={filtros.retirarPerfil}
      isFilterPopoverOpen={filtros.folhaAberta}
      setIsFilterPopoverOpen={filtros.setFolhaAberta}
      isSortMenuOpen={filtros.menuOrdemAberto}
      setIsSortMenuOpen={filtros.setMenuOrdemAberto}
      filterBtnRef={filtros.botaoFiltrosRef}
      sortWrapperRef={filtros.envoltorioOrdemRef}
      activeFiltersCount={totalFiltrosAtivos}
      clearAllFilters={filtros.limparTudo}
      barra={barra}
    />
  );

  let conteudo;
  if (loadError) {
    conteudo = (
      <AvisoErroEquipe mensagem={loadError} aoTentar={dados.tentarNovamente} />
    );
  } else if (loading) {
    conteudo = <ConfigTableSkeleton rows={6} mobileCards />;
  } else if (idDaFichaTexto && !pessoaDaFicha) {
    conteudo = <NaoEncontrado />;
  } else if (pessoaDaFicha) {
    conteudo = montarFicha();
  } else if (soOProprio) {
    conteudo = (
      <p role="status" className="text-sm font-medium text-slate-600">
        Carregando seu usuário…
      </p>
    );
  } else if (aba === "perfis") {
    conteudo = montarAbaPerfis();
  } else if (aba === "auditoria") {
    conteudo = <VistaAuditoria voltar={() => irParaAba("membros")} />;
  } else {
    conteudo = montarLista();
  }

  const fecharConvite = () => {
    setConviteAberto(false);
    setRascunhoConvite(null);
  };
  const confirmarAtribuicao = async (perfilId) => {
    try {
      await dados.saveAccess(pessoaSemPerfil, { perfilAcessoId: perfilId });
      setPessoaSemPerfil(null);
    } catch (err) {
      toast.error(
        getApiErrorToastMessage(err, "Não foi possível atribuir o perfil."),
      );
    }
  };
  return (
    <div className={CLASSE_RAIZ} data-testid="equipe-raiz">
      {conteudo}

      {conviteAberto && (
        <InviteModal
          onEditarPerfilNaAba={(id, rascunho) => {
            setRascunhoConvite(rascunho);
            setConviteAberto(false);
            editarPerfilNaAba(id);
          }}
          onSuccess={() => {
            fecharConvite();
            dados.loadData();
            onEquipeInvalidate?.();
          }}
          onClose={fecharConvite}
          initialDraft={rascunhoConvite}
          canEditConfigPerfil={canEditConfigPerfil}
          fetchHeaders={dados.fetchHeaders}
          especialidadesList={dados.especialidadesList}
          permissoes={permissoes}
          perfisAcesso={perfisAcesso}
          roles={dados.roles}
        />
      )}
      {/* Portal para o body e só Tailwind: não depende de nenhuma raiz de CSS antiga. */}
      <AtribuirPerfilModal
        aberto={Boolean(pessoaSemPerfil)}
        pessoa={pessoaSemPerfil}
        perfis={perfisAcesso}
        permissionsByProfile={permissionsByProfile}
        catalogo={permissoes}
        onFechar={() => setPessoaSemPerfil(null)}
        onConfirmar={confirmarAtribuicao}
      />
      {vincularAberto && (
        <VincularMembrosAoPerfilModal
          isOpen={vincularAberto}
          onClose={() => setVincularAberto(false)}
          selectedProfile={perfilEscolhido}
          usuarios={usuarios}
          perfisAcesso={perfisAcesso}
          onSuccess={() => {
            dados.loadData();
            onEquipeInvalidate?.();
          }}
        />
      )}
    </div>
  );
}
