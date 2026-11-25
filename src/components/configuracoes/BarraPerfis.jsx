// Perfis de acesso na lista de equipe: trilho lateral (a partir de 1280 px), barra de chips (telas
// mais estreitas), faixa do perfil escolhido (com as opções de agenda do Dono) e a janela
// "Todos os perfis de acesso". A lista de pessoas entra como `children`, na coluna da direita.
import React, { useRef } from "react";
import { createPortal } from "react-dom";
import { useChipsQueCabem } from "./useChipsQueCabem";
import { useFocoPreso } from "./useFocoPreso";
import PrototypeIcon from "./PrototypeIcon";
import { Switch } from "../shared/Switch";
import {
  catalogFunctionTotal,
  profileFunctionCount,
  profileType,
  summarizeModules,
} from "./equipePrototypeUtils";

const OPCOES_AGENDA_DONO = [
  {
    codigo: "AGENDA_APARECER",
    rotulo: "Aparecer na agenda",
    dica: "Receber agendamentos e aparecer na agenda da clínica.",
  },
  {
    codigo: "AGENDA_MULTI_VER",
    rotulo: "Ver múltiplas agendas",
    dica: "Consultar as agendas das outras pessoas da equipe.",
  },
];

// Anel de foco do teclado, o mesmo em todos os botões desta tela.
const ANEL =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";

// Cores por tipo de perfil: Dono dourado, modelo do sistema violeta, da clínica verde.
const COR_DO_TIPO = {
  dono: { quadro: "bg-amber-100 text-[#D4900A]", ponto: "bg-[#D4900A]" },
  cli: { quadro: "bg-[#E6F6F2] text-[#007F6B]", ponto: "bg-app-accent" },
  tpl: { quadro: "bg-violet-100 text-violet-700", ponto: "bg-violet-700" },
};
const corDo = (tipo) => COR_DO_TIPO[tipo] ?? COR_DO_TIPO.tpl;
const iconeDe = (perfil) =>
  profileType(perfil) === "dono" ? "crown" : "shield";

const SEC_BASE = `inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-slate-200 bg-white font-semibold text-slate-800 transition duration-150 hover:border-app-accent hover:text-[#007F6B] ${ANEL}`;
const BOTAO_SEC = `${SEC_BASE} min-h-10 px-4 text-[13px]`;
const BOTAO_SEC_PEQUENO = `${SEC_BASE} min-h-[34px] px-3 text-[12.5px]`;
const BOTAO_PRIM = `inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-app-accent bg-app-accent px-4 text-[13px] font-bold text-white transition duration-150 hover:-translate-y-px hover:border-[#00977F] hover:bg-[#00977F] hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)] ${ANEL}`;
const CLASSE_ERRO =
  "mb-3 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-red-700";

// Contador redondo ao lado dos nomes (22 px no mínimo, como nos botões do trilho).
const CONTADOR =
  "grid h-5 min-w-[22px] place-items-center rounded-full text-[12px] font-bold";

const lerPorcentagem = (parte, todo) => (parte / (todo || 1)) * 100;

function QuadroIcone({ perfil, tipo }) {
  return (
    <span
      className={`grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg ${corDo(tipo).quadro}`}
    >
      <PrototypeIcon name={iconeDe(perfil)} size="s" className="shrink-0" />
    </span>
  );
}

// Uma linha do trilho: "Toda a equipe" (sem perfil) ou um perfil fixado.
function LinhaDoTrilho({
  ativa,
  aoEscolher,
  icone,
  nome,
  legenda,
  ponto,
  total,
  tipo,
}) {
  return (
    <button
      type="button"
      data-testid="item-trilho-perfil"
      aria-pressed={ativa}
      onClick={aoEscolher}
      className={`relative mb-0.5 flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-left ${ANEL} ${
        ativa
          ? "bg-[#E8F7F3] shadow-[inset_3px_0_0_#00A88E]"
          : "hover:bg-slate-50"
      }`}
    >
      {icone}
      <span className="min-w-0 flex-1 overflow-hidden">
        <b className="block font-semibold">{nome}</b>
        {legenda != null && (
          <small className="block text-[12px] text-slate-500">{legenda}</small>
        )}
      </span>
      <span
        data-testid="ponto-perfil"
        data-tipo={tipo}
        className={`h-2 w-2 shrink-0 rounded-full ${ponto}`}
        aria-hidden="true"
      />
      <span
        className={`${CONTADOR} px-[7px] ${ativa ? "bg-white text-app-ink" : "bg-slate-100 text-slate-800"}`}
      >
        {total}
      </span>
    </button>
  );
}

// Etiqueta da barra estreita. `hidden` é posto pelo useChipsQueCabem, por isso o [&[hidden]].
function Chip({ ativo, nome, total, aoEscolher, fixo = false }) {
  return (
    <button
      type="button"
      data-testid="chip-perfil"
      data-fixo={fixo ? "" : undefined}
      title={fixo ? undefined : nome}
      aria-pressed={ativo}
      onClick={aoEscolher}
      className={`flex min-h-10 max-w-full cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold toque:min-h-[44px] [&[hidden]]:hidden ${ANEL} ${
        ativo
          ? "border-app-accent bg-[#E8F7F3] text-[#007F6B]"
          : "border-slate-200 bg-white text-slate-800"
      }`}
    >
      <span
        data-testid="nome-chip"
        className="block min-w-0 flex-auto truncate"
      >
        {nome}
      </span>{" "}
      <i className="shrink-0">{total}</i>
    </button>
  );
}

// Cartão de um módulo com o nível do perfil (Sem acesso, Só ver, Ver e editar, Tudo, Personalizado).
// `resumo` é a versão sem moldura, usada ao lado de "Mais configurações" do Dono.
function Modulo({ m, resumo = false }) {
  const acesso = m.k === "c" ? 2 : Number(m.k);
  return (
    <div
      data-testid="area-modulo"
      title={m.description}
      className={
        resumo
          ? "text-[12.5px] text-slate-800"
          : "relative rounded-[10px] border border-slate-200 bg-white px-3 pb-[26px] pt-2.5 text-[12.5px] text-slate-800"
      }
    >
      <div className="flex items-center gap-1.5">
        <PrototypeIcon name={m.icon} size="s" className="shrink-0" />
        <b className="font-bold">{m.name}</b>
      </div>
      <span>{m.t}</span>
      {!resumo && (
        <span
          className="absolute bottom-3 right-2.5 flex gap-[3px]"
          aria-hidden="true"
        >
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={`block h-[5px] w-3.5 rounded-[9px] ${n <= acesso ? "bg-app-accent" : "bg-slate-200"}`}
            />
          ))}
        </span>
      )}
    </div>
  );
}

function BotaoAgendaDono({ aberto, alternar }) {
  return (
    <button
      type="button"
      aria-expanded={aberto}
      onClick={alternar}
      className={`flex min-h-8 flex-auto cursor-pointer items-center gap-2 text-left ${ANEL}`}
    >
      <span className="block flex-auto font-semibold">Mais configurações</span>
      <PrototypeIcon
        name="cd"
        size="s"
        className={`shrink-0 text-slate-500 transition-transform duration-150 ${aberto ? "rotate-180" : ""}`}
      />
    </button>
  );
}

function CartaoAgendaDono({ p, resumoAgenda }) {
  const {
    aberto,
    alternar,
    permissoes,
    idsDoDono,
    previewLoading,
    previewError,
    salvando,
    erro,
    alterar,
  } = p;
  return (
    <div className="mt-2.5 rounded-xl border border-[#CDEEE6] bg-[#F7FDFB] px-3.5 py-3">
      <div
        data-testid="resumo-agenda-dono"
        className="flex items-center justify-between gap-3"
      >
        <BotaoAgendaDono aberto={aberto} alternar={alternar} />
        {resumoAgenda}
      </div>
      {aberto && (
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {OPCOES_AGENDA_DONO.map((opcao) => {
            const funcao = permissoes.find((x) => x.codigo === opcao.codigo);
            return (
              <div
                key={opcao.codigo}
                className="flex flex-col gap-1 rounded-[10px] border border-slate-200 bg-white px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2 font-semibold">
                  <span>{opcao.rotulo}</span>
                  <Switch
                    ariaLabel={opcao.rotulo}
                    checked={Boolean(
                      funcao && idsDoDono?.includes(funcao.permissaoId),
                    )}
                    disabled={Boolean(
                      previewLoading || previewError || !funcao,
                    )}
                    loading={salvando === opcao.codigo}
                    onChange={(ligado) => alterar(opcao.codigo, ligado)}
                  />
                </div>
                <span className="text-[12px] text-slate-500">{opcao.dica}</span>
              </div>
            );
          })}
        </div>
      )}
      {erro && (
        <div role="alert" className={CLASSE_ERRO}>
          {erro}
        </div>
      )}
    </div>
  );
}

// Faixa com o perfil escolhido: descrição, medidor de funções, ações e cartões dos módulos.
function FaixaDoPerfil({ b }) {
  const {
    perfil,
    tipo,
    modulos,
    funcoes,
    total,
    pessoas,
    atende,
    canEdit,
    canManage,
    donoLogado,
  } = b;
  const tem = funcoes
    ? profileFunctionCount(funcoes, b.permissoes, perfil.codigo === "DONO")
    : null;
  // Sem as funções carregadas o medidor fica vazio (mesma conta de antes: contagem 0).
  const temParaBarra = profileFunctionCount(
    funcoes,
    b.permissoes,
    perfil.codigo === "DONO",
  );

  return (
    <section
      data-testid="faixa-perfil"
      aria-label={`Perfil ${perfil.nome}`}
      className="relative mb-3 rounded-2xl border border-slate-200 bg-white py-3.5 pl-4 pr-12"
    >
      <div className="flex flex-wrap items-center gap-2">
        <QuadroIcone perfil={perfil} tipo={tipo} />
        <h3 className="m-0 text-base font-bold">{perfil.nome}</h3>
      </div>
      <p>{perfil.descricao || "Sem descrição"}</p>
      {b.previewError ? (
        <div role="alert" className={CLASSE_ERRO}>
          <span>{b.previewError}</span>
          {b.onRetry && (
            <button type="button" className={BOTAO_SEC} onClick={b.onRetry}>
              Tentar novamente
            </button>
          )}
        </div>
      ) : b.previewLoading ? (
        <p className="text-[12px] text-slate-500" role="status">
          Carregando funções…
        </p>
      ) : null}
      <div className="flex items-center gap-2 text-[12px] text-slate-500">
        <b data-testid="medidor-funcoes-texto" className="font-bold">
          {tem ?? "—"} de {total} funções
        </b>
        <span className="block h-[5px] flex-1 overflow-hidden rounded-[9px] bg-slate-200">
          <span
            className="block h-[5px] rounded-[9px] bg-app-accent"
            style={{ width: `${lerPorcentagem(temParaBarra, total)}%` }}
          />
        </span>
        <span
          className={`flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
            atende
              ? "bg-[#E6F6F2] text-[#007F6B]"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {atende ? "Atende na agenda" : "Não atende"}
        </span>
        <span>
          ·{" "}
          {pessoas
            ? `${pessoas} ${pessoas === 1 ? "pessoa" : "pessoas"}`
            : "ninguém usa"}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {tipo === "dono" && (
          <span className="text-[12px] text-slate-500">
            Fixo: o dono sempre tem acesso total
          </span>
        )}
        {canEdit && tipo !== "dono" && (
          <button
            type="button"
            className={BOTAO_SEC}
            title={`Adicionar membros ao perfil ${perfil.nome}`}
            onClick={b.onVincular}
          >
            Adicionar membros
          </button>
        )}
        {canEdit && tipo === "tpl" && (
          <button
            type="button"
            className={BOTAO_SEC}
            onClick={() => b.editar(`copy:${perfil.id}`)}
          >
            Usar como base
          </button>
        )}
        {canEdit && tipo === "cli" && (
          <>
            <button
              type="button"
              className={BOTAO_SEC}
              onClick={() => b.editar(perfil.id)}
            >
              Editar perfil
            </button>
            <button
              type="button"
              className={BOTAO_SEC}
              onClick={() => b.editar(`copy:${perfil.id}`)}
            >
              Duplicar
            </button>
          </>
        )}
      </div>
      {tipo === "dono" && donoLogado && canManage && (
        <CartaoAgendaDono
          p={b.agendaDono}
          resumoAgenda={modulos
            .filter((m) => m.key === "agenda")
            .map((m) => (
              <Modulo key={m.key} m={m} resumo />
            ))}
        />
      )}
      <div
        data-testid="areas-perfil"
        className="mt-2.5 grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2"
      >
        {modulos.map((m) => (
          <Modulo key={m.key} m={m} />
        ))}
      </div>
      <button
        type="button"
        aria-label="Fechar ficha do perfil e remover filtro"
        onClick={b.fechar}
        className={`absolute right-2.5 top-2.5 grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-app-ink ${ANEL}`}
      >
        <PrototypeIcon name="x" size="s" className="shrink-0" />
      </button>
    </section>
  );
}

function CartaoPerfilDaJanela({ p, j }) {
  const fixado = j.ids.includes(String(p.id));
  const funcoes = j.profileIds(p);
  const tem = funcoes
    ? profileFunctionCount(funcoes, j.permissoes, p.codigo === "DONO")
    : 0;
  const total = catalogFunctionTotal(j.permissoes);
  const tipo = profileType(p);
  return (
    <div className="mb-2 grid grid-cols-[30px_minmax(0,1fr)] items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 md:grid-cols-[30px_minmax(0,1fr)_auto]">
      <QuadroIcone perfil={p} tipo={tipo} />
      <div>
        <div data-testid="nome-perfil-janela" className="truncate font-bold">
          {p.nome}
        </div>
        <span
          className="my-1 block h-[5px] overflow-hidden rounded-[9px] bg-slate-200"
          aria-hidden="true"
        >
          <span
            className="block h-[5px] rounded-[9px] bg-app-accent"
            style={{ width: `${Math.max(lerPorcentagem(tem, total), 3)}%` }}
          />
        </span>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-slate-500">
          {j.count(p)} membro(s) · {tem} de {total} funções ·{" "}
          <span
            className={
              j.attends(p) ? "font-semibold text-[#007F6B]" : undefined
            }
          >
            {j.attends(p) ? "atende na agenda" : "não atende"}
          </span>
        </div>
      </div>
      <div className="col-span-full flex items-center gap-1.5 md:col-auto">
        <button
          type="button"
          aria-pressed={fixado}
          aria-label={`${fixado ? "Desafixar" : "Fixar"} ${p.nome}`}
          title={fixado ? "Fixado" : "Fixar"}
          className={`grid h-[34px] w-[34px] shrink-0 cursor-pointer place-items-center rounded-[10px] border toque:min-h-[44px] ${ANEL} ${
            fixado
              ? "border-[#D4900A] bg-amber-100 text-[#D4900A]"
              : "border-slate-200 bg-white text-slate-500"
          }`}
          onClick={() => j.alternarFixo(p.id)}
        >
          <PrototypeIcon name="pin" size="s" className="shrink-0" />
        </button>
        <button
          type="button"
          aria-label={`Ver ficha de ${p.nome}`}
          className={`${BOTAO_SEC_PEQUENO} shrink-0 toque:min-h-[44px]`}
          onClick={() => j.abrirFicha(p)}
        >
          Ver ficha
        </button>
      </div>
    </div>
  );
}

function JanelaTodosPerfis({ j }) {
  const painelRef = useRef(null);
  useFocoPreso(painelRef, true, j.fechar);
  const filtro = j.busca.trim().toLocaleLowerCase("pt-BR");
  const visiveis = j.perfis.filter(
    (p) =>
      !filtro || String(p.nome).toLocaleLowerCase("pt-BR").includes(filtro),
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-slate-900/45 p-4 text-[14px] leading-[1.45] text-app-ink backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) j.fechar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalTodosPerfisTitulo"
        ref={painelRef}
        className="flex max-h-[90vh] w-full max-w-[920px] flex-col overflow-hidden rounded-[18px] bg-white shadow-[0_24px_60px_rgba(15,23,42,0.25)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#E6F6F2] text-[#007F6B]">
              <PrototypeIcon name="shield" className="shrink-0" />
            </span>
            <div className="text-[13px] text-slate-500">
              <h3
                id="modalTodosPerfisTitulo"
                className="text-base font-bold leading-[1.45] text-app-ink"
              >
                Todos os perfis de acesso
              </h3>
              <p>Consulte e escolha quais perfis ficam na barra da equipe.</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={j.fechar}
            className={`grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-[10px] border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-app-ink ${ANEL}`}
          >
            <PrototypeIcon name="x" size="s" className="shrink-0" />
          </button>
        </div>
        <div className="border-b border-slate-200 px-5 py-3">
          <input
            type="search"
            aria-label="Buscar perfil na lista completa"
            placeholder="Buscar perfil pelo nome..."
            value={j.busca}
            onChange={(e) => j.mudarBusca(e.target.value)}
            data-foco-inicial
            className="h-10 w-full rounded-[10px] border border-slate-200 bg-white px-3 text-[13px] text-app-ink focus:border-app-accent focus:shadow-[0_0_0_3px_rgba(0,168,142,0.12)] focus:outline-none"
          />
          <button
            type="button"
            className={`${BOTAO_SEC} shrink-0`}
            onClick={j.todosFixados ? j.deixarSoDono : j.fixarTodos}
          >
            {j.todosFixados ? "Desafixar todos" : "Fixar todos"}
          </button>
        </div>
        <div className="min-h-0 flex-auto overflow-y-auto px-3 py-2">
          {visiveis.map((p) => (
            <CartaoPerfilDaJanela key={p.id} p={p} j={j} />
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3">
          <span className="text-[13px] text-slate-500">
            <b>{j.quantosFixados}</b> de {j.perfis.length} fixados na barra
          </span>
          <div className="flex items-center gap-2">
            {j.canEdit && (
              <button
                type="button"
                className={BOTAO_SEC}
                onClick={j.criarPerfil}
              >
                Criar perfil
              </button>
            )}
            <button type="button" className={BOTAO_PRIM} onClick={j.fechar}>
              Pronto
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function BarraPerfis({
  children,
  entrada,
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
  fecharFaixa,
  newProfile,
  onEditarPerfilNaAba,
  onVincular,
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
  onRetryPermissoes,
  donoLogado,
  permissionsByProfile,
  isOwnerAgendaOpen,
  setIsOwnerAgendaOpen,
  savingOwnerAgenda,
  ownerAgendaError,
  changeOwnerAgenda,
}) {
  // o perfil escolhido nunca some da barra, mesmo sem estar fixado
  const naBarra =
    selectedProfile && !railProfiles.some((p) => p.id === selectedProfile.id)
      ? [...railProfiles, selectedProfile]
      : railProfiles;
  const semFiltroDePerfil =
    effectiveProfileIds.length === 0 && !viewingProfileId;
  const estaEscolhido = (p) =>
    viewingProfileId === String(p.id) ||
    effectiveProfileIds.includes(String(p.id));

  const chipsRef = useRef(null);
  useChipsQueCabem(
    chipsRef,
    [
      loading,
      detailId,
      activeTab,
      viewingProfileId,
      effectiveProfileIds.join(","),
      naBarra.map((p) => `${p.id}:${count(p)}`).join(","),
    ].join("|"),
  );

  const funcoesEscolhido = selectedProfile
    ? profileIds(selectedProfile)
    : undefined;

  return (
    <div
      data-testid="area-perfis"
      className="grid grid-cols-1 items-start gap-[18px] xl:grid-cols-[286px_minmax(0,1fr)]"
    >
      <aside
        data-testid="trilho-perfis"
        className={`sticky top-3 hidden rounded-2xl border border-slate-200 bg-white p-2.5 xl:block ${entrada("agenda-delay-150")}`}
      >
        <div className="flex items-center gap-2 pb-2.5 pl-1.5 pr-1.5 pt-1">
          <PrototypeIcon name="shield" size="s" className="shrink-0" />
          <b className="font-black">Perfis de acesso</b>
          <span className={`${CONTADOR} ml-auto text-slate-500`}>
            {perfisAcesso.length}
          </span>
        </div>
        {canEditConfigPerfil && (
          <button
            type="button"
            className={`mb-2 flex min-h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-app-accent bg-[#E6F6F2] text-[13px] font-bold text-[#007F6B] hover:bg-[#E8F7F3] toque:min-h-[44px] ${ANEL}`}
            onClick={newProfile}
          >
            <PrototypeIcon name="plus" size="s" className="shrink-0" />
            Criar perfil de acesso
          </button>
        )}
        <LinhaDoTrilho
          ativa={semFiltroDePerfil}
          aoEscolher={limparPerfil}
          tipo="all"
          ponto="bg-slate-500"
          nome="Toda a equipe"
          total={stats.ativos}
          icone={
            <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500">
              <PrototypeIcon name="users" size="s" className="shrink-0" />
            </span>
          }
        />
        {railProfiles.map((p) => {
          const tipo = profileType(p);
          return (
            <LinhaDoTrilho
              key={p.id}
              ativa={estaEscolhido(p)}
              aoEscolher={() => selecionarPerfil(p)}
              tipo={tipo}
              ponto={corDo(tipo).ponto}
              nome={p.nome}
              legenda={subtituloPerfil(p)}
              total={count(p)}
              icone={<QuadroIcone perfil={p} tipo={tipo} />}
            />
          );
        })}
        <button
          type="button"
          aria-label={`Ver todos os ${perfisAcesso.length} perfis`}
          onClick={() => setIsTodosPerfisModalOpen(true)}
          className={`mt-2 flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[linear-gradient(135deg,#00A88E,#007F6B)] text-[13px] font-bold text-white ${ANEL}`}
        >
          <PrototypeIcon name="shield" size="s" className="shrink-0" />
          Ver todos os perfis
          <span className={`${CONTADOR} bg-white/25 px-[7px]`}>
            {perfisAcesso.length}
          </span>
        </button>
      </aside>

      <div className="min-w-0">
        <div
          data-testid="barra-chips-perfis"
          className={`mb-3 flex items-start gap-2 xl:hidden ${entrada("agenda-delay-150")}`}
        >
          <div
            ref={chipsRef}
            data-testid="chips-perfis"
            className="flex min-w-0 flex-1 flex-wrap gap-2"
          >
            <Chip
              fixo
              ativo={semFiltroDePerfil}
              nome="Toda a equipe"
              total={stats.ativos}
              aoEscolher={limparPerfil}
            />
            {naBarra.map((p) => (
              <Chip
                key={p.id}
                ativo={estaEscolhido(p)}
                nome={p.nome}
                total={count(p)}
                aoEscolher={() => selecionarPerfil(p)}
              />
            ))}
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              aria-label={`Todos os perfis (${perfisAcesso.length})`}
              onClick={() => setIsTodosPerfisModalOpen(true)}
              className={`flex min-h-10 max-w-full cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-slate-800 toque:min-h-[44px] ${ANEL}`}
            >
              <span>Todos os perfis</span>
              <i className="shrink-0">{perfisAcesso.length}</i>
            </button>
            {canEditConfigPerfil && (
              <button
                type="button"
                onClick={newProfile}
                className={`hidden min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 text-[13px] font-semibold text-slate-800 toque:min-h-[44px] md:flex ${ANEL}`}
              >
                <PrototypeIcon name="plus" size="s" className="shrink-0" />
                Novo perfil
              </button>
            )}
          </div>
        </div>

        {selectedProfile && (
          <FaixaDoPerfil
            b={{
              perfil: selectedProfile,
              tipo: profileType(selectedProfile),
              modulos: summarizeModules(permissoes, funcoesEscolhido || []),
              funcoes: funcoesEscolhido,
              permissoes,
              total: catalogFunctionTotal(permissoes),
              pessoas: count(selectedProfile),
              atende: attends(selectedProfile),
              canEdit: canEditConfigPerfil,
              canManage: canManageUsers,
              donoLogado,
              previewError,
              previewLoading,
              onRetry: onRetryPermissoes,
              onVincular,
              editar: onEditarPerfilNaAba,
              fechar: fecharFaixa,
              agendaDono: {
                aberto: isOwnerAgendaOpen,
                alternar: () => setIsOwnerAgendaOpen((aberto) => !aberto),
                permissoes,
                idsDoDono: donoLogado
                  ? permissionsByProfile[donoLogado.perfilAcessoId]
                  : undefined,
                previewLoading,
                previewError,
                salvando: savingOwnerAgenda,
                erro: ownerAgendaError,
                alterar: changeOwnerAgenda,
              },
            }}
          />
        )}
        {children}
      </div>

      {isTodosPerfisModalOpen && (
        <JanelaTodosPerfis
          j={{
            perfis: sortedProfiles,
            busca: todosPerfisSearch,
            mudarBusca: setTodosPerfisSearch,
            ids: activePinnedProfileIds,
            alternarFixo: togglePin,
            todosFixados: allPinned,
            fixarTodos: pinAllProfiles,
            deixarSoDono: unpinAllProfiles,
            quantosFixados: pinnedCount,
            permissoes,
            profileIds,
            count,
            attends,
            canEdit: canEditConfigPerfil,
            criarPerfil: () => {
              setIsTodosPerfisModalOpen(false);
              newProfile();
            },
            abrirFicha: (p) => {
              setIsTodosPerfisModalOpen(false);
              selecionarPerfil(p);
            },
            fechar: () => setIsTodosPerfisModalOpen(false),
          }}
        />
      )}
    </div>
  );
}
