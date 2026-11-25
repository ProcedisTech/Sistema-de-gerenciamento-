// Gestão de Equipe (casca): decide qual vista aparece (lista, ficha da pessoa, perfis, auditoria),
// guarda filtros e janelas e entrega tudo pronto aos filhos. Dados vêm de useEquipeDados, regras de
// filtrosEquipe; a lista e a barra de perfis são ListaEquipe e BarraPerfis.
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

  // Ao carregar os perfis, ids guardados que não existem mais saem da lista (só regrava se mudou).
  useEffect(() => {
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
  onDisponibilidadeInvalidate,
  onEquipeInvalidate,
  onNavigateAgenda,
  onSelectPatient,
  onPerfilAtualizado,
  onEquipeDirtyChange = () => {},
}) {
  const toast = useToast();
  const {
    roleUserId: meuRoleUserId,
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
  const { fuso, hojeIso } = useAgoraDaClinica(60000);
  const alvoDaRota = rota.membroId === "me" ? meuRoleUserId : rota.membroId;
  const aba = rota.equipeAba ?? "membros"; // 'membros' | 'auditoria' | 'perfis'
  const irParaAba = (destino) =>
    destino !== aba &&
    navigate(caminhos.equipe(destino === "membros" ? undefined : destino));

  // Filtros e janelas ficam aqui para valerem também ao trocar de aba ou abrir uma ficha.
  const [busca, setBusca] = useState("");
  const [nivelLegado, setNivelLegado] = useState("");
  const [perfisMarcados, setPerfisMarcados] = useState([]);
  const [statusLegado, setStatusLegado] = useState(""); // ativos | inativos | agenda | hoje | mes
  const [statusMarcados, setStatusMarcados] = useState([]);
  const [agendaLegado, setAgendaLegado] = useState("all");
  const [agendaMarcados, setAgendaMarcados] = useState([]);
  const [atendimentoMarcados, setAtendimentoMarcados] = useState([]);
  const [ordem, setOrdem] = useState("hier"); // 'hier' | 'az' | 'za' | 'perfil' | 'atendimentos'
  const [perfilEmFoco, setPerfilEmFoco] = useState(null);
  const [janelaPerfisAberta, setJanelaPerfisAberta] = useState(false);
  const [buscaJanelaPerfis, setBuscaJanelaPerfis] = useState("");
  const [conviteAberto, setConviteAberto] = useState(false);
  const [rascunhoConvite, setRascunhoConvite] = useState(null);
  const [vincularAberto, setVincularAberto] = useState(false);
  const [pessoaSemPerfil, setPessoaSemPerfil] = useState(null);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [menuOrdemAberto, setMenuOrdemAberto] = useState(false);
  const [perfilParaEditor, setPerfilParaEditor] = useState(null);
  const [senhaNovoPerfil, setSenhaNovoPerfil] = useState(0);
  const [periodo, setPeriodo] = useState("mes"); // mes | 3m | ano
  const [agendaDonoAberta, setAgendaDonoAberta] = useState(false);
  const botaoFiltrosRef = useRef(null);
  const envoltorioOrdemRef = useRef(null);

  // Pede à aba de perfis para abrir um perfil (id, ou "copy:<id>" para partir de uma cópia).
  const editarPerfilNaAba = (perfilAcessoId) => {
    setPerfilParaEditor(String(perfilAcessoId));
    irParaAba("perfis");
  };
  const idDaFicha = alvoDaRota ? String(alvoDaRota) : null;
  const ehOProprio = Boolean(
    meuRoleUserId && idDaFicha && idDaFicha === String(meuRoleUserId),
  );
  const soOProprio = !canSeeConfigEquipe && ehOProprio;
  // Só nos blocos de conteúdo; a chave não muda ao filtrar, buscar ou salvar.
  const entrada = useEntradaTela("lista");

  // Clique fora fecha o menu de ordenação; Escape fecha ele e a folha de filtros.
  useEffect(() => {
    if (!filtrosAbertos && !menuOrdemAberto) return undefined;
    const fecharAoClicarFora = (e) => {
      const envoltorio = envoltorioOrdemRef.current;
      if (envoltorio && !envoltorio.contains(e.target))
        setMenuOrdemAberto(false);
    };
    const fecharComEsc = (e) => {
      if (e.key !== "Escape") return;
      setMenuOrdemAberto(false);
      setFiltrosAbertos(false);
    };
    document.addEventListener("mousedown", fecharAoClicarFora);
    document.addEventListener("keydown", fecharComEsc);
    return () => {
      document.removeEventListener("mousedown", fecharAoClicarFora);
      document.removeEventListener("keydown", fecharComEsc);
    };
  }, [filtrosAbertos, menuOrdemAberto]);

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

  const pessoaDaFicha = idDaFicha
    ? usuarios.find((u) => String(u.id) === idDaFicha)
    : null;
  const nomeMes = nomeDoMes(hojeIso);
  const stats = calcularStats(usuarios, agenda, hojeIso);

  // O filtro legado vale só enquanto não há marcação nova no mesmo grupo.
  const statusEfetivos = statusMarcados.length
    ? statusMarcados
    : ["ativos", "inativos"].includes(statusLegado)
      ? [statusLegado]
      : [];
  const agendaEfetivos = agendaMarcados.length
    ? agendaMarcados
    : agendaLegado === "all"
      ? []
      : [agendaLegado];
  const perfisEfetivos = perfisMarcados.length
    ? perfisMarcados
    : nivelLegado
      ? [String(nivelLegado)]
      : [];

  const listaFiltrada = filtrarEOrdenarEquipe(usuarios, {
    searchName: busca,
    effectiveProfileIds: perfisEfetivos,
    effectiveStatusFilters: statusEfetivos,
    effectiveAgendaFilters: agendaEfetivos,
    selectedAtendimentoFilters: atendimentoMarcados,
    statusFilter: statusLegado,
    agenda,
    hojeIso,
    sortOption: ordem,
    perfisAcesso,
    permissionsByProfile,
    permissoes,
  });
  const totalFiltrosAtivos = contarFiltrosAtivos({
    searchName: busca,
    effectiveStatusFilters: statusEfetivos,
    effectiveProfileIds: perfisEfetivos,
    effectiveAgendaFilters: agendaEfetivos,
    selectedAtendimentoFilters: atendimentoMarcados,
    statusFilter: statusLegado,
  });

  const limparFiltros = () => {
    setBusca("");
    setNivelLegado("");
    setPerfisMarcados([]);
    setStatusLegado("");
    setStatusMarcados([]);
    setAgendaLegado("all");
    setAgendaMarcados([]);
    setAtendimentoMarcados([]);
    setPerfilEmFoco(null);
  };

  const abrirFichaDa = (u) => {
    setPeriodo("mes");
    navigate(caminhos.membro(u.id));
  };

  // Criar perfil: vai à aba de perfis e manda o editor abrir um perfil novo.
  const criarPerfil = () => {
    setPerfilParaEditor(null);
    setSenhaNovoPerfil((n) => n + 1);
    irParaAba("perfis");
  };

  const perfisOrdenados = useMemo(
    () =>
      sortProfilesByHierarchy(perfisAcesso, permissionsByProfile, permissoes),
    [perfisAcesso, permissionsByProfile, permissoes],
  );
  const perfilEscolhido = perfilEmFoco
    ? perfisAcesso.find((p) => String(p.id) === String(perfilEmFoco)) || null
    : null;

  const fixados = useFixadosNaBarra(
    orgId,
    perfisAcesso,
    perfisOrdenados,
    usuarios,
  );

  const funcoesDoPerfil = (p) => permissionsByProfile[p.id];
  const idAgendaAparecer = permissoes.find(
    (p) => p.codigo === "AGENDA_APARECER",
  )?.permissaoId;
  const perfilAtende = (p) =>
    Boolean(funcoesDoPerfil(p)?.includes(idAgendaAparecer));
  const legendaDoPerfil = (perfil) => {
    if (previewLoading) return "Carregando funções…";
    const funcoes = funcoesDoPerfil(perfil);
    if (!funcoes) return "Funções indisponíveis";
    const tem = profileFunctionCount(
      funcoes,
      permissoes,
      perfil.codigo === "DONO",
    );
    return `${tem} de ${catalogFunctionTotal(permissoes)} · ${perfilAtende(perfil) ? "atende" : "não atende"}`;
  };

  const escolherPerfil = (p) => {
    const id = String(p.id);
    setPerfilEmFoco(id);
    setNivelLegado(id);
    setPerfisMarcados([id]);
  };
  const soltarPerfil = () => {
    setPerfilEmFoco(null);
    setNivelLegado("");
    setPerfisMarcados([]);
  };
  // Tira só este perfil do filtro (a faixa e as pílulas usam o mesmo gesto).
  const tirarPerfilDoFiltro = (idTexto) => {
    setPerfisMarcados((antes) => antes.filter((id) => id !== idTexto));
    setNivelLegado((nivel) => (nivel === idTexto ? "" : nivel));
    setPerfilEmFoco((atual) => (atual === idTexto ? null : atual));
  };

  const voltarParaEquipe = (opts) => {
    navigate(caminhos.equipe(), {
      state: opts?.semGuarda ? { semGuarda: true } : undefined,
    });
  };

  // A ficha do próprio usuário avisou que o perfil mudou: reflete na lista e nas funções do perfil.
  const aoAtualizarPerfilProprio = (campos) => {
    if (!pessoaDaFicha || String(pessoaDaFicha.id) !== String(meuRoleUserId))
      return;
    const { id: _id, ...resto } = campos || {};
    setUsuarios((prev) =>
      prev.map((u) => (u.id === pessoaDaFicha.id ? { ...u, ...resto } : u)),
    );
    for (const [campo, codigo] of [
      ["apareceNaAgenda", "AGENDA_APARECER"],
      ["agendaMultiVer", "AGENDA_MULTI_VER"],
    ]) {
      if (!(campo in resto)) continue;
      const funcao = permissoes.find((p) => p.codigo === codigo);
      if (!funcao || !pessoaDaFicha.perfilAcessoId) continue;
      setPermissionsByProfile((prev) => {
        const atuais = prev[pessoaDaFicha.perfilAcessoId] || [];
        const semEla = atuais.filter((id) => id !== funcao.permissaoId);
        return {
          ...prev,
          [pessoaDaFicha.perfilAcessoId]: resto[campo]
            ? [...semEla, funcao.permissaoId]
            : semEla,
        };
      });
    }
    onPerfilAtualizado?.(campos);
  };

  const perfilDaFicha = pessoaDaFicha
    ? perfisAcesso.find(
        (p) => String(p.id) === String(pessoaDaFicha.perfilAcessoId),
      ) || (soOProprio ? { codigo: papel, nome: papel } : undefined)
    : undefined;

  const recarregarTudo = () => {
    loadData();
    recarregarAgenda();
  };

  // Sem permissão de equipe e fora da própria ficha: só o aviso (depois de todos os ganchos).
  if (!canSeeConfigEquipe && !ehOProprio) {
    return (
      <div className={CLASSE_RAIZ} data-testid="equipe-raiz">
        <p>Você não tem permissão para visualizar a equipe.</p>
      </div>
    );
  }

  const barra = {
    loading,
    detailId: idDaFicha,
    activeTab: aba,
    viewingProfileId: perfilEmFoco,
    effectiveProfileIds: perfisEfetivos,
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
    selecionarPerfil: escolherPerfil,
    limparPerfil: soltarPerfil,
    fecharFaixa: () =>
      perfilEscolhido && tirarPerfilDoFiltro(String(perfilEscolhido.id)),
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
    previewLoading,
    previewError,
    onRetryPermissoes: loadData,
    donoLogado,
    permissionsByProfile,
    isOwnerAgendaOpen: agendaDonoAberta,
    setIsOwnerAgendaOpen: setAgendaDonoAberta,
    savingOwnerAgenda,
    ownerAgendaError,
    changeOwnerAgenda,
  };

  let conteudo;
  if (loadError) {
    conteudo = (
      <AvisoErroEquipe mensagem={loadError} aoTentar={tentarNovamente} />
    );
  } else if (loading) {
    conteudo = <ConfigTableSkeleton rows={6} mobileCards />;
  } else if (idDaFicha && !pessoaDaFicha) {
    conteudo = <NaoEncontrado />;
  } else if (pessoaDaFicha) {
    conteudo = (
      <EquipePessoaView
        key={pessoaDaFicha.id}
        pessoa={pessoaDaFicha}
        isSelf={String(pessoaDaFicha.id) === String(meuRoleUserId)}
        onPerfilAtualizado={aoAtualizarPerfilProprio}
        perfil={perfilDaFicha}
        pessoas={usuarios}
        permissoes={permissoes}
        permissoesPerfil={
          permissionsByProfile[pessoaDaFicha.perfilAcessoId] || []
        }
        loadingPermissoes={previewLoading}
        permissoesError={previewError}
        onRetryPermissoes={soOProprio ? undefined : loadData}
        agenda={agenda || []}
        loadingAgenda={Boolean(canSeeAgenda) && agenda === null}
        agendaError={agendaError}
        fuso={fuso}
        hojeIso={hojeIso}
        canManageUsers={!soOProprio && canManageUsers}
        canDeleteUsers={!soOProprio && canDeleteUsers}
        canSeeAgenda={canSeeAgenda}
        canSeeConfigPerfil={canSeeConfigPerfil}
        canSeeConfigAuditoria={canSeeConfigAuditoria}
        onBack={voltarParaEquipe}
        onEditarPerfil={editarPerfilNaAba}
        onDesativar={(pessoa) =>
          handleDeactivate(pessoa?.id ? pessoa : pessoaDaFicha)
        }
        orgId={orgId}
        canManageDisponibilidade={Boolean(
          isDono || canManageUsers || canManageBloqueiosAgenda,
        )}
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
        canEditPerfis={!soOProprio && canEditConfigPerfil}
        viewerIsDono={Boolean(isDono)}
        onDirtyChange={onEquipeDirtyChange}
      />
    );
  } else if (soOProprio) {
    conteudo = <p role="status">Carregando seu usuário…</p>;
  } else if (aba === "perfis") {
    conteudo = (
      <GestaoPerfisTab
        perfisAcesso={perfisAcesso}
        permissoes={permissoes}
        usuarios={usuarios}
        onReload={loadData}
        fetchHeaders={fetchHeaders}
        perfilParaAbrir={perfilParaEditor}
        onPerfilParaAbrirConsumido={() => setPerfilParaEditor(null)}
        criarNovoNonce={senhaNovoPerfil}
        canEdit={canEditConfigPerfil}
        onDirtyChange={onEquipeDirtyChange}
        onBack={(opts) => {
          voltarParaEquipe(opts);
          // Voltou do editor: se o convite estava em andamento, ele reabre com o rascunho.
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
  } else if (aba === "auditoria") {
    conteudo = <VistaAuditoria voltar={() => irParaAba("membros")} />;
  } else {
    conteudo = (
      <ListaEquipe
        usuarios={usuarios}
        filteredUsers={listaFiltrada}
        stats={stats}
        agenda={agenda}
        agendaError={agendaError}
        previewError={previewError}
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
        searchName={busca}
        setSearchName={setBusca}
        sortOption={ordem}
        setSortOption={setOrdem}
        statusFilter={statusLegado}
        setStatusFilter={setStatusLegado}
        selectedStatusFilters={statusMarcados}
        setSelectedStatusFilters={setStatusMarcados}
        effectiveStatusFilters={statusEfetivos}
        setAgendaAvailabilityFilter={setAgendaLegado}
        agendaAvailabilityFilter={agendaLegado}
        selectedAgendaFilters={agendaMarcados}
        setSelectedAgendaFilters={setAgendaMarcados}
        effectiveAgendaFilters={agendaEfetivos}
        selectedAtendimentoFilters={atendimentoMarcados}
        setSelectedAtendimentoFilters={setAtendimentoMarcados}
        setSelectedProfileIds={setPerfisMarcados}
        setFilterLevel={setNivelLegado}
        effectiveProfileIds={perfisEfetivos}
        removerPerfil={tirarPerfilDoFiltro}
        isFilterPopoverOpen={filtrosAbertos}
        setIsFilterPopoverOpen={setFiltrosAbertos}
        isSortMenuOpen={menuOrdemAberto}
        setIsSortMenuOpen={setMenuOrdemAberto}
        filterBtnRef={botaoFiltrosRef}
        sortWrapperRef={envoltorioOrdemRef}
        activeFiltersCount={totalFiltrosAtivos}
        clearAllFilters={limparFiltros}
        barra={barra}
      />
    );
  }

  return (
    <div className={CLASSE_RAIZ} data-testid="equipe-raiz">
      {conteudo}

      {conviteAberto && (
        <InviteModal
          roles={roles}
          perfisAcesso={perfisAcesso}
          permissoes={permissoes}
          especialidadesList={especialidadesList}
          initialDraft={rascunhoConvite}
          canEditConfigPerfil={canEditConfigPerfil}
          fetchHeaders={fetchHeaders}
          onClose={() => {
            setConviteAberto(false);
            setRascunhoConvite(null);
          }}
          onSuccess={() => {
            setConviteAberto(false);
            setRascunhoConvite(null);
            loadData();
            onEquipeInvalidate?.();
          }}
          onEditarPerfilNaAba={(id, rascunho) => {
            setRascunhoConvite(rascunho);
            setConviteAberto(false);
            editarPerfilNaAba(id);
          }}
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
        onConfirmar={async (perfilId) => {
          try {
            await saveAccess(pessoaSemPerfil, { perfilAcessoId: perfilId });
            setPessoaSemPerfil(null);
          } catch (err) {
            toast.error(
              getApiErrorToastMessage(
                err,
                "Não foi possível atribuir o perfil.",
              ),
            );
          }
        }}
      />
      {vincularAberto && (
        <VincularMembrosAoPerfilModal
          isOpen={vincularAberto}
          onClose={() => setVincularAberto(false)}
          selectedProfile={perfilEscolhido}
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
