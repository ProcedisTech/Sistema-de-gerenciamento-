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
const RAIZ =
  "equipe-pessoa [&_:where(input:focus-visible)]:outline [&_:where(input:focus-visible)]:outline-2 [&_:where(input:focus-visible)]:outline-offset-2 [&_:where(input:focus-visible)]:outline-[#00a88e] [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[#00a88e]";

// Texto de erro que pode vir como string ou como objeto qualquer.
const mensagemDe = (erro, padrao) => (typeof erro === "string" ? erro : padrao);

function montarAvisoDaAgenda({ canSeeAgenda, loadingAgenda, agendaError }) {
  if (!canSeeAgenda) {
    return (
      <div className={CAIXA_VAZIA}>
        Você não tem permissão para consultar a agenda.
      </div>
    );
  }
  if (loadingAgenda) {
    return (
      <div className={CAIXA_VAZIA} role="status">
        Carregando agenda…
      </div>
    );
  }
  if (!agendaError) return null;
  return (
    <div className={CAIXA_VAZIA} role="alert">
      {mensagemDe(agendaError, "Não foi possível carregar a agenda.")}
    </div>
  );
}

function montarEstadoDasFuncoes({
  loadingPermissoes,
  permissoesError,
  onRetryPermissoes,
}) {
  if (loadingPermissoes) {
    return (
      <div role="status" className="mt-1.5 text-xs text-slate-500">
        Carregando funções…
      </div>
    );
  }
  if (!permissoesError) return null;
  return (
    <div role="alert" className={ERRO}>
      {mensagemDe(permissoesError, "Não foi possível carregar as funções.")}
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
  );
}

function montarSemAtendimento({
  attends,
  entrada,
  first,
  perfil,
  pessoa,
  mostrarDica,
}) {
  if (attends) return null;
  const nomeDoPerfil = perfil?.nome || pessoa.perfilAcessoNome || "atual";
  return (
    <div
      className={`mb-3.5 rounded-2xl border border-slate-200 bg-white p-4 ${entrada("agenda-delay-300")}`.trim()}
    >
      <div className={CAIXA_VAZIA}>
        <PrototypeIcon name="caloff" size="l" />
        <b>{first} não atende pacientes</b>
        <p className="m-0 text-sm">
          O perfil {nomeDoPerfil} não aparece na agenda.
          {mostrarDica && " Para atender, escolha outro perfil na aba Acesso."}
        </p>
      </div>
    </div>
  );
}

function montarResumo({
  perfil,
  pessoa,
  permissionUnavailable,
  permissionState,
  effectiveIds,
  permissoes,
  owner,
}) {
  const total = catalogFunctionTotal(permissoes);
  const liberadas = profileFunctionCount(effectiveIds, permissoes, owner);
  return (
    <div className="mb-2 flex flex-wrap items-center gap-2">
      <ProfileChip
        perfil={perfil}
        fallback={pessoa.perfilAcessoNome}
        temPerfil={Boolean(pessoa.perfilAcessoId)}
      />
      <div className="text-sm text-slate-600">
        {permissionUnavailable
          ? permissionState
          : `${liberadas} de ${total} funções`}
      </div>
    </div>
  );
}

export default function EquipePessoaView({
  pessoa: pessoaDoPai,
  pessoas = SEM_ITENS,
  perfil,
  hojeIso,
  isSelf = false,
  canManageUsers,
  perfisAcesso = SEM_ITENS,
  roles = SEM_ITENS,
  permissoes = SEM_ITENS,
  permissoesPerfil = SEM_ITENS,
  loadingPermissoes,
  permissoesError,
  onRetryPermissoes,
  agenda = SEM_ITENS,
  loadingAgenda = false,
  agendaError,
  canSeeAgenda,
  fuso,
  orgId,
  fetchHeaders,
  canSeeConfigAuditoria,
  canDeleteUsers,
  hideBreadcrumb,
  backLabel = "Gestão de Equipe",
  onDesativar,
  onBack,
  onEquipeInvalidate,
  // gravações e escolhas da pessoa
  onSalvarAcesso,
  onSelectPatient,
  canManageDisponibilidade,
  // período, agenda e disponibilidade
  onPeriodoChange,
  onNavigateAgenda,
  onDisponibilidadeInvalidate,
  onDisponibilidade,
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
    canSeeAgenda,
    canManageUsers,
    // avisos ao pai quando algo muda
    onEquipeInvalidate,
    onDisponibilidadeInvalidate,
    canManageDisponibilidade,
    onDisponibilidade,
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
    const saindoDoAcessoSujo =
      tab === "acesso" && id !== "acesso" && sujoAcesso;
    if (saindoDoAcessoSujo) setAbaPendente(id);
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
  const agendaNotice = montarAvisoDaAgenda({
    canSeeAgenda,
    loadingAgenda,
    agendaError,
  });
  const permissionState = montarEstadoDasFuncoes({
    loadingPermissoes,
    permissoesError,
    onRetryPermissoes,
  });
  const noAppointments = montarSemAtendimento({
    attends,
    entrada,
    first,
    perfil,
    pessoa,
    mostrarDica: canManageUsers && !owner,
  });
  const summary = montarResumo({
    perfil,
    pessoa,
    permissionUnavailable,
    permissionState,
    effectiveIds,
    permissoes,
    owner,
  });

  const previa = usePreviaAcesso();
  const idsPerfilPessoa =
    permissionsByProfile?.[pessoa.perfilAcessoId] ?? permissoesPerfil;
  const podeVerComo =
    viewerIsDono && !isSelf && !owner && Boolean(pessoa.perfilAcessoId);
  const entrarNaPrevia = () =>
    previa.entrar({
      pessoaId: pessoa.id,
      nome: first,
      perfil: perfil?.nome || pessoa.perfilAcessoNome,
      codigos: (permissoes || [])
        .filter((c) => idsPerfilPessoa.includes(c.permissaoId))
        .map((c) => c.codigo),
    });
  const verComoBtn = (rotulo) =>
    podeVerComo && (
      <button
        type="button"
        className={BOTAO_SEC}
        disabled={permissionUnavailable || !Array.isArray(idsPerfilPessoa)}
        onClick={entrarNaPrevia}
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

  // Props que o corpo da aba, o cabeçalho e os modais recebem iguais.
  const identidade = { pessoa, nome, first, isSelf, canManageUsers };
  const navegacao = { entrada, irParaAba, perfil, owner };
  const filtrosDaAba = {
    periodo,
    agendaSemana,
    agendaDia,
    atendBusca,
    atendProc,
    pacienteAbertoId,
  };
  const setadoresDaAba = {
    setPeriodo,
    setAgendaSemana,
    setAgendaDia,
    setAtendBusca,
    setAtendProc,
    setPacienteAbertoId,
  };
  const corpoDaAba =
    tab === "acesso" ? (
      <EquipePessoaAcesso
        {...identidade}
        {...navegacao}
        acesso={acesso}
        canEditPerfis={canEditPerfis}
        dados={dados}
        onEditarPerfil={onEditarPerfil}
        pecas={pecas}
        perfisAcesso={perfisAcesso}
        permissoes={permissoes}
        permissoesPerfil={permissoesPerfil}
        roles={roles}
        sujoAcesso={sujoAcesso}
      />
    ) : (
      <EquipePessoaAbasAtividade
        {...identidade}
        {...navegacao}
        {...filtrosDaAba}
        {...setadoresDaAba}
        attends={attends}
        canSeeAgenda={canSeeAgenda}
        canSeeConfigAuditoria={canSeeConfigAuditoria}
        dados={dados}
        onPeriodoChange={onPeriodoChange}
        onSelectPatient={onSelectPatient}
        pecas={pecas}
        tab={tab}
      />
    );
  const previaDestaPessoa = previa.ativa && previa.pessoaId === pessoa.id;

  return (
    <div className={RAIZ}>
      <EquipePessoaCabecalho
        {...identidade}
        {...navegacao}
        agendaComAviso={Boolean(agendaNotice)}
        attends={attends}
        backLabel={backLabel}
        canDeleteUsers={canDeleteUsers}
        canSeeAgenda={canSeeAgenda}
        fuso={fuso}
        hideBreadcrumb={hideBreadcrumb}
        monthDone={monthDone}
        onAbrirCadastro={() => setShowCadastro(true)}
        onAbrirInativar={() => setShowInativar(true)}
        onBack={onBack}
        onNavigateAgenda={onNavigateAgenda}
        setShowAtribuirPerfil={setShowAtribuirPerfil}
        tab={tab}
        today={today}
        upcoming={upcoming}
        verComoBtn={verComoBtn}
      />
      <div
        id="pessoa-painel"
        role="tabpanel"
        aria-labelledby={`pessoa-tab-${tab}`}
      >
        {previaDestaPessoa ? (
          <PreviaAcessoView
            nome={previa.nome}
            perfil={previa.perfil}
            codigos={previa.codigos}
            catalogo={permissoes}
          />
        ) : (
          corpoDaAba
        )}
      </div>
      <BarraSalvarAcesso
        acesso={acesso}
        canEditPerfis={canEditPerfis}
        pessoa={pessoa}
        previa={previa}
        sujoAcesso={sujoAcesso}
        tab={tab}
      />
      <EquipePessoaModais
        {...identidade}
        abaPendente={abaPendente}
        acesso={acesso}
        aoSalvarCadastro={aoSalvarCadastro}
        confirmarAtribuirPerfil={confirmarAtribuirPerfil}
        irParaAba={irParaAba}
        onDesativar={onDesativar}
        perfisAcesso={perfisAcesso}
        permissionsByProfile={permissionsByProfile}
        permissoes={permissoes}
        refreshAvailability={refreshAvailability}
        setAbaPendente={setAbaPendente}
        setShowAtribuirPerfil={setShowAtribuirPerfil}
        setShowAvailability={setShowAvailability}
        setShowCadastro={setShowCadastro}
        setShowInativar={setShowInativar}
        setTab={setTab}
        showAtribuirPerfil={showAtribuirPerfil}
        showAvailability={showAvailability}
        showCadastro={showCadastro}
        showInativar={showInativar}
      />
    </div>
  );
}
