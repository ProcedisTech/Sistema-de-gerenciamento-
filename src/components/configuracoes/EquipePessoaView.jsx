// Ficha da pessoa (/equipe/:id e Meu Perfil). Esta é a casca: lê as props, guarda a aba, o
// período e o paciente aberto, liga os dois hooks (dados e acesso), protege a troca de aba com
// rascunho de acesso e compõe cabeçalho, corpo da aba, barra Salvar acesso e modais.
// O resto mora em: EquipePessoaCabecalho, equipePessoaDados, useEquipePessoaAcesso,
// EquipePessoaAbasAtividade, EquipePessoaAcesso e EquipePessoaModais.
import { useEffect, useRef, useState } from "react";
import {
  catalogFunctionTotal,
  profileFunctionCount,
} from "./equipePrototypeUtils";
import { useEntradaTela } from "../../hooks/useEntradaTela";
import PreviaAcessoView from "./PreviaAcessoView";
import { usePreviaAcesso } from "../../contexts/PreviaAcessoContext";
// PreviaAcessoView ainda usa `.equipe-pessoa .box` e `.g2` deste arquivo.
import "./equipePessoa.css";
import PrototypeIcon from "./PrototypeIcon";
import EquipePessoaCabecalho, { ProfileChip } from "./EquipePessoaCabecalho";
import EquipePessoaAbasAtividade from "./EquipePessoaAbasAtividade";
import EquipePessoaAcesso, { BarraSalvarAcesso } from "./EquipePessoaAcesso";
import EquipePessoaModais from "./EquipePessoaModais";
import { useEquipePessoaDados } from "./equipePessoaDados";
import { useEquipePessoaAcesso } from "./useEquipePessoaAcesso";

const SEM_ITENS = [];
const ERRO = "mt-1.5 text-[12px] font-semibold text-red-500";

const CAIXA_VAZIA = "block p-5 text-center text-slate-500";
const BOTAO_SEC =
  "inline-flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-800 whitespace-nowrap hover:border-[#00A88E] hover:text-[#007F6B]";

export default function EquipePessoaView({
  pessoa: pessoaDoPai,
  pessoas = SEM_ITENS,
  isSelf = false,
  hideBreadcrumb = false,
  backLabel = "Gestão de Equipe",
  perfil,
  perfisAcesso = SEM_ITENS,
  roles = SEM_ITENS,
  permissoes = SEM_ITENS,
  permissoesPerfil = SEM_ITENS,
  loadingPermissoes = false,
  permissoesError = "",
  onRetryPermissoes,
  agenda = SEM_ITENS,
  loadingAgenda = false,
  agendaError,
  hojeIso,
  fuso,
  orgId,
  fetchHeaders,
  canManageUsers,
  canDeleteUsers,
  canSeeAgenda,
  canSeeConfigAuditoria,
  canManageDisponibilidade,
  onBack,
  onSelectPatient,
  onNavigateAgenda,
  onSalvarAcesso,
  onDesativar,
  onPeriodoChange,
  onDisponibilidade,
  onDisponibilidadeInvalidate,
  onEquipeInvalidate,
  onEditarPerfil,
  canEditPerfis = false,
  permissionsByProfile,
  viewerIsDono = false,
  onDirtyChange,
  onPerfilCriado,
  onPerfilAtualizado,
}) {
  const escopo = `${orgId ?? ""}:${pessoaDoPai.id}`;
  const [tab, setTab] = useState("geral");
  const [periodo, setPeriodo] = useState("mes");
  const [pacienteAbertoId, setPacienteAbertoId] = useState(null);
  const [agendaSemana, setAgendaSemana] = useState(null);
  const [agendaDia, setAgendaDia] = useState(null);
  const [atendBusca, setAtendBusca] = useState("");
  const [atendProc, setAtendProc] = useState("");

  const dados = useEquipePessoaDados({
    pessoa: pessoaDoPai,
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
  });
  const {
    pessoa,
    mesclarPessoa,
    nome,
    first,
    owner,
    attends,
    permissionUnavailable,
    effectiveIds,
    today,
    upcoming,
    monthDone,
    showAvailability,
    setShowAvailability,
    refreshAvailability,
  } = dados;
  // I5a: trocar para `${pessoa.id}:${tab}:${pacienteAbertoId || ""}` quando o estado existir.
  const entrada = useEntradaTela(
    `${pessoa.id}:${tab}:${pacienteAbertoId || ""}`,
  );

  const acesso = useEquipePessoaAcesso({
    pessoa,
    pessoas,
    escopo,
    owner,
    canManageUsers,
    canEditPerfis,
    perfil,
    perfisAcesso,
    permissoes,
    permissoesPerfil,
    effectiveIds,
    fetchHeaders,
    onSalvarAcesso,
    onPerfilCriado,
  });
  const { isAccessDirty, executarSalvarAcessoDireto, draftRole } = acesso;

  const [abaPendente, setAbaPendente] = useState(null);
  const [showAtribuirPerfil, setShowAtribuirPerfil] = useState(false);
  const [showCadastro, setShowCadastro] = useState(false);
  const [showInativar, setShowInativar] = useState(false);
  // Outra pessoa ou outra clínica: os modais abertos da pessoa anterior se fecham.
  const [escopoVisto, setEscopoVisto] = useState(escopo);
  if (escopoVisto !== escopo) {
    setEscopoVisto(escopo);
    setShowCadastro(false);
    setShowInativar(false);
    setShowAtribuirPerfil(false);
  }
  const sujoAcesso = isAccessDirty && Boolean(canManageUsers) && !owner;
  const onDirtyRef = useRef(onDirtyChange);
  useEffect(() => {
    onDirtyRef.current = onDirtyChange;
  });
  useEffect(() => {
    onDirtyRef.current?.(sujoAcesso);
  }, [sujoAcesso]);
  useEffect(() => () => onDirtyRef.current?.(false), []);
  const irParaAba = (id) => {
    if (tab === "acesso" && id !== "acesso" && sujoAcesso) setAbaPendente(id);
    else setTab(id);
  };
  const confirmarAtribuirPerfil = (perfilId) => {
    setShowAtribuirPerfil(false);
    return executarSalvarAcessoDireto(perfilId, pessoa.roleId || draftRole);
  };
  // O cadastro salvo (ou a foto trocada) devolve campos novos da própria pessoa.
  const aoSalvarCadastro = (campos) => {
    mesclarPessoa(campos);
    onPerfilAtualizado?.(campos);
  };

  // ---- peças prontas que as abas recebem ------------------------------------------------------
  const agendaNotice = !canSeeAgenda ? (
    <div className={CAIXA_VAZIA}>
      Você não tem permissão para consultar a agenda.
    </div>
  ) : loadingAgenda ? (
    <div className={CAIXA_VAZIA} role="status">
      Carregando agenda…
    </div>
  ) : agendaError ? (
    <div className={CAIXA_VAZIA} role="alert">
      {typeof agendaError === "string"
        ? agendaError
        : "Não foi possível carregar a agenda."}
    </div>
  ) : null;
  const permissionState = loadingPermissoes ? (
    <div role="status" className="mt-1.5 text-xs text-slate-500">
      Carregando funções…
    </div>
  ) : permissoesError ? (
    <div role="alert" className={ERRO}>
      {typeof permissoesError === "string"
        ? permissoesError
        : "Não foi possível carregar as funções."}
      {onRetryPermissoes && (
        <button
          type="button"
          className={`${BOTAO_SEC} ml-2`}
          onClick={onRetryPermissoes}
        >
          Tentar novamente
        </button>
      )}
    </div>
  ) : null;
  const noAppointments = (
    <div
      className={`mb-3.5 rounded-2xl border border-slate-200 bg-white p-4 ${entrada("agenda-delay-300")}`.trim()}
    >
      <div className={CAIXA_VAZIA}>
        <PrototypeIcon name="caloff" size="l" />
        <b>{first} não atende pacientes</b>
        <p className="m-0 text-sm">
          O perfil {perfil?.nome || pessoa.perfilAcessoNome || "atual"} não
          aparece na agenda.
          {canManageUsers &&
            !owner &&
            " Para atender, escolha outro perfil na aba Acesso."}
        </p>
      </div>
    </div>
  );
  const summary = (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <ProfileChip
        perfil={perfil}
        fallback={pessoa.perfilAcessoNome}
        temPerfil={Boolean(pessoa.perfilAcessoId)}
      />
      <div className="text-sm text-slate-600">
        {permissionUnavailable
          ? permissionState
          : `${profileFunctionCount(effectiveIds, permissoes, owner)} de ${catalogFunctionTotal(permissoes)} funções`}
      </div>
    </div>
  );
  const previa = usePreviaAcesso();
  const idsPerfilPessoa =
    permissionsByProfile?.[pessoa.perfilAcessoId] ?? permissoesPerfil;
  const podeVerComo =
    viewerIsDono && !isSelf && !owner && Boolean(pessoa.perfilAcessoId);
  const verComoBtn = (rotulo) =>
    podeVerComo && (
      <button
        type="button"
        className={BOTAO_SEC}
        disabled={permissionUnavailable || !Array.isArray(idsPerfilPessoa)}
        onClick={() =>
          previa.entrar({
            pessoaId: pessoa.id,
            nome: first,
            perfil: perfil?.nome || pessoa.perfilAcessoNome,
            codigos: (permissoes || [])
              .filter((c) => idsPerfilPessoa.includes(c.permissaoId))
              .map((c) => c.codigo),
          })
        }
      >
        {rotulo} {first}
      </button>
    );
  const pecas = {
    agendaNotice,
    permissionState,
    noAppointments,
    summary,
    verComoBtn,
  };

  const body =
    tab === "acesso" ? (
      <EquipePessoaAcesso
        pessoa={pessoa}
        nome={nome}
        first={first}
        owner={owner}
        isSelf={isSelf}
        entrada={entrada}
        irParaAba={irParaAba}
        perfil={perfil}
        perfisAcesso={perfisAcesso}
        roles={roles}
        permissoes={permissoes}
        permissoesPerfil={permissoesPerfil}
        canManageUsers={canManageUsers}
        canEditPerfis={canEditPerfis}
        onEditarPerfil={onEditarPerfil}
        sujoAcesso={sujoAcesso}
        acesso={acesso}
        dados={dados}
        pecas={pecas}
      />
    ) : (
      <EquipePessoaAbasAtividade
        tab={tab}
        pessoa={pessoa}
        nome={nome}
        first={first}
        owner={owner}
        attends={attends}
        isSelf={isSelf}
        entrada={entrada}
        irParaAba={irParaAba}
        perfil={perfil}
        canManageUsers={canManageUsers}
        canSeeAgenda={canSeeAgenda}
        canSeeConfigAuditoria={canSeeConfigAuditoria}
        onSelectPatient={onSelectPatient}
        onPeriodoChange={onPeriodoChange}
        periodo={periodo}
        setPeriodo={setPeriodo}
        agendaSemana={agendaSemana}
        setAgendaSemana={setAgendaSemana}
        agendaDia={agendaDia}
        setAgendaDia={setAgendaDia}
        atendBusca={atendBusca}
        setAtendBusca={setAtendBusca}
        atendProc={atendProc}
        setAtendProc={setAtendProc}
        pacienteAbertoId={pacienteAbertoId}
        setPacienteAbertoId={setPacienteAbertoId}
        dados={dados}
        pecas={pecas}
      />
    );

  return (
    <div className="equipe-pessoa [&_:where(input:focus-visible)]:outline [&_:where(input:focus-visible)]:outline-2 [&_:where(input:focus-visible)]:outline-offset-2 [&_:where(input:focus-visible)]:outline-[#00a88e] [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[#00a88e]">
      <EquipePessoaCabecalho
        pessoa={pessoa}
        nome={nome}
        first={first}
        owner={owner}
        perfil={perfil}
        isSelf={isSelf}
        fuso={fuso}
        hideBreadcrumb={hideBreadcrumb}
        backLabel={backLabel}
        onBack={onBack}
        canManageUsers={canManageUsers}
        canDeleteUsers={canDeleteUsers}
        canSeeAgenda={canSeeAgenda}
        attends={attends}
        verComoBtn={verComoBtn}
        entrada={entrada}
        tab={tab}
        irParaAba={irParaAba}
        onAbrirCadastro={() => setShowCadastro(true)}
        onNavigateAgenda={onNavigateAgenda}
        onAbrirInativar={() => setShowInativar(true)}
        setShowAtribuirPerfil={setShowAtribuirPerfil}
        agendaComAviso={Boolean(agendaNotice)}
        today={today}
        upcoming={upcoming}
        monthDone={monthDone}
      />
      <div
        id="pessoa-painel"
        role="tabpanel"
        aria-labelledby={`pessoa-tab-${tab}`}
      >
        {previa.ativa && previa.pessoaId === pessoa.id ? (
          <PreviaAcessoView
            nome={previa.nome}
            perfil={previa.perfil}
            codigos={previa.codigos}
            catalogo={permissoes}
          />
        ) : (
          body
        )}
      </div>
      <BarraSalvarAcesso
        tab={tab}
        sujoAcesso={sujoAcesso}
        previa={previa}
        pessoa={pessoa}
        acesso={acesso}
        canEditPerfis={canEditPerfis}
      />
      <EquipePessoaModais
        pessoa={pessoa}
        nome={nome}
        first={first}
        isSelf={isSelf}
        canManageUsers={canManageUsers}
        perfisAcesso={perfisAcesso}
        permissoes={permissoes}
        permissionsByProfile={permissionsByProfile}
        acesso={acesso}
        irParaAba={irParaAba}
        setTab={setTab}
        abaPendente={abaPendente}
        setAbaPendente={setAbaPendente}
        showAtribuirPerfil={showAtribuirPerfil}
        setShowAtribuirPerfil={setShowAtribuirPerfil}
        confirmarAtribuirPerfil={confirmarAtribuirPerfil}
        showCadastro={showCadastro}
        setShowCadastro={setShowCadastro}
        aoSalvarCadastro={aoSalvarCadastro}
        showInativar={showInativar}
        setShowInativar={setShowInativar}
        onDesativar={onDesativar}
        showAvailability={showAvailability}
        setShowAvailability={setShowAvailability}
        refreshAvailability={refreshAvailability}
      />
    </div>
  );
}
