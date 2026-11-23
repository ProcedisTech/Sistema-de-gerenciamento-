import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Shield, X, Lock, Users, Loader2, AlertTriangle, Search, Trash2 } from "lucide-react";
import { useToast } from "../../contexts/useToast";
import { useBodyScrollLock } from "../../hooks/useBodyScrollLock";
import { useFocoPreso } from "./useFocoPreso";
import { useEditorPerfil } from "./perfis/useEditorPerfil";
import { MatrizModulosPerfil } from "./perfis/MatrizModulosPerfil";
import { ModalSalvarPerfil } from "./perfis/ModalSalvarPerfil";
import { ResumoPerfilLateral } from "./perfis/ResumoPerfilLateral";
import "./equipePrototypeBase.css";
import "./equipePessoa.css";
import "./gestaoPerfilEditor.css";

const VAZIO = [];
const listaDeNomes = (nomes) =>
  nomes.slice(0, 4).join(", ") +
  (nomes.length > 4 ? ` e mais ${nomes.length - 4}` : "");

export function GestaoPerfisTab({
  perfisAcesso = VAZIO,
  permissoes = VAZIO,
  usuarios = VAZIO,
  onReload,
  fetchHeaders,
  perfilParaAbrir,
  onPerfilParaAbrirConsumido,
  criarNovoNonce = 0,
  canEdit = false,
  onBack,
  onSaved,
  onDirtyChange,
}) {
  const toast = useToast();
  const ed = useEditorPerfil({
    perfisAcesso,
    permissoes,
    usuarios,
    onReload,
    fetchHeaders,
    perfilParaAbrir,
    onPerfilParaAbrirConsumido,
    criarNovoNonce,
    canEdit,
    onBack,
    onSaved,
    onDirtyChange,
  });
  const saving = ed.salvando;
  const selectedFuncoesCount = ed.marcadas;
  const membros = ed.membrosAtivos;
  const confirmacaoDesativarRaiz = ed.desativar;
  const showDecisaoModal = ed.modal === "salvar";
  const excluirAberto = ed.modal === "excluir";
  const [busca, setBusca] = useState("");
  const [zeroAberto, setZeroAberto] = useState(false);
  const desativarRef = useRef(null);
  const zeroRef = useRef(null);
  const excluirRef = useRef(null);
  // A caixa de busca é desta casca, o filtro das funções é do hook.
  if (ed.busca !== busca) ed.mudarBusca(busca);
  useBodyScrollLock(
    Boolean(confirmacaoDesativarRaiz) || excluirAberto || zeroAberto,
  );
  useFocoPreso(
    desativarRef,
    Boolean(confirmacaoDesativarRaiz),
    ed.cancelarDesativar,
  );
  useFocoPreso(zeroRef, zeroAberto, () => setZeroAberto(false));
  useFocoPreso(excluirRef, excluirAberto, ed.excluir.fechar);

  const salvarPerfil = (event, confirmouZero = false) => {
    event?.preventDefault();
    // Mesmas 3 condições do botão desabilitado; não uso salvarDesabilitado inteiro porque ele inclui "existente sem alteração", que hoje ainda segue para o modal.
    if (!canEdit || saving || ed.carregando || ed.erroCarga || ed.modeloVazio) return;
    if (ed.modoNovo && !ed.nome.trim()) {
      toast.error("Informe o nome do perfil.");
      return;
    }
    if (ed.nomeRepetido) {
      toast.error(ed.mensagemRepetido);
      return;
    }
    if (selectedFuncoesCount === 0 && confirmouZero !== true) {
      setZeroAberto(true);
      return;
    }
    if (confirmouZero === true) ed.salvarMesmoSemFuncao();
    else ed.salvar();
  };

  const saveButton = (
    <button
      type="submit"
      disabled={ed.salvarDesabilitado}
      className="btn-p toque:min-h-[44px]"
    >
      <Check className="sum-btn-ico h-4 w-4" aria-hidden="true" />
      {saving ? "Salvando..." : "Salvar perfil"}
    </button>
  );

  const opcoesBase = [
    ["BRANCO", "Em branco"],
    ...ed.bases.map((b) => [`base:${b.id}`, b.nome]),
    ...ed.presets.map((p) => [
      `preset:${p.id}`,
      p.nome,
      p.descricao,
    ]),
  ];

  return (
    <form
      className="prototype-perfil-editor"
      onSubmit={salvarPerfil}
      noValidate
      onKeyDown={(e) => {
        // Enter na busca não pode salvar o perfil.
        if (e.key === "Enter" && e.target.type === "search") e.preventDefault();
      }}
    >
      <div className="crumb">
        <button type="button" onClick={() => onBack?.()} disabled={saving}>
          <span aria-hidden="true">←</span> Gestão de Equipe
        </button>
        <span aria-hidden="true">/</span>
        <span>Perfis de acesso</span>
      </div>
      <div className="ed-bar">
        <h2 className="truncate">
          {ed.modoNovo
            ? "Novo perfil de acesso"
            : `Editar perfil: ${ed.tituloNome}`}
        </h2>
      </div>
      {!ed.modoNovo && (
        <div className="who-uses mb-4">
          <Users size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p>
              Você está editando o perfil <b>{ed.tituloNome}</b>
            </p>
            <p>
              {membros.length > 0 ? (
                <>
                  Este perfil é utilizado por{" "}
                  <b>
                    {membros.length}{" "}
                    {membros.length === 1 ? "colaborador" : "colaboradores"} (
                    {listaDeNomes(ed.nomesMembros)})
                  </b>
                  . Ao salvar você poderá atualizar as permissões para todos os
                  vinculados ou gerar um novo perfil.
                </>
              ) : (
                "Nenhum colaborador vinculado a este perfil atualmente. Ao salvar você poderá atualizar este perfil ou gerar um novo a partir destas permissões."
              )}
            </p>
          </div>
        </div>
      )}
      <div className="ed">
        <div>
          <fieldset
            disabled={ed.campoDesabilitado}
            className="m-0 min-w-0 border-0 p-0"
          >
            <div className="card">
              <h3>Nome e descrição</h3>
              <p className="d">
                Escolha um nome que a equipe reconheça, como Recepção ou
                Biomédica.
              </p>
              <div className="fld">
                <input
                  className="inp"
                  aria-label="Nome do perfil"
                  placeholder="Ex.: Recepção"
                  required
                  maxLength={50}
                  value={ed.nome}
                  disabled={ed.nomeFixo}
                  onChange={(e) => ed.mudarNome(e.target.value)}
                />
                {ed.nomeFixo && (
                  <p className="help flex items-center gap-1.5">
                    <Lock size={14} className="shrink-0" aria-hidden="true" />
                    Perfis padrão do sistema possuem nome fixo para manter a
                    consistência da clínica. Você pode personalizar as
                    permissões livremente abaixo.
                  </p>
                )}
                {ed.nomeRepetido && (
                  <p
                    role="alert"
                    className="mt-1 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800"
                  >
                    {ed.mensagemRepetido}
                  </p>
                )}
              </div>
              <textarea
                className="inp mt-3"
                style={{ height: "auto" }}
                rows={2}
                aria-label="Descrição"
                placeholder="Para que serve este perfil? (opcional)"
                maxLength={200}
                value={ed.descricao}
                onChange={(e) => ed.mudarDescricao(e.target.value)}
              />
              {ed.modoNovo && (
                <>
                  <div className="base-title">Começar a partir de</div>
                  <div
                    className="base"
                    role="radiogroup"
                    aria-label="Começar a partir de"
                  >
                    {opcoesBase.map(([chave, nome, dica]) => (
                      <button
                        key={chave}
                        type="button"
                        role="radio"
                        aria-checked={ed.base === chave}
                        title={dica}
                        className={ed.base === chave ? "on" : ""}
                        onClick={() => ed.escolherBase(chave)}
                      >
                        {nome}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <div className="card">
              <h3>Quem tiver este perfil atende pacientes?</h3>
              <p className="d">
                Quem atende aparece na agenda e pode ter horários.
              </p>
              <div
                className="agsw"
                role="radiogroup"
                aria-label="Atendimento na agenda"
              >
                {[
                  [
                    true,
                    "Sim, atende na agenda",
                    "Ex.: dentista, biomédica, esteticista",
                  ],
                  [false, "Não atende", "Ex.: recepção, administração, sócio"],
                ].map(([sim, titulo, exemplo]) => (
                  <button
                    key={titulo}
                    type="button"
                    role="radio"
                    aria-checked={ed.atende === sim}
                    className={`opt ${ed.atende === sim ? "on" : ""}`}
                    onClick={() => ed.definirAtende(sim)}
                  >
                    <span className="radio" aria-hidden="true" />
                    <span>
                      <b>{titulo}</b>
                      <span>{exemplo}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="card">
              <h3>O que este perfil pode fazer</h3>
              <p className="d">
                Escolha um nível por área. Se precisar de algo no meio do
                caminho, escolha as funções uma a uma.
              </p>
              {ed.carregando && (
                <p role="status" className="mb-3 text-sm text-slate-500">
                  Carregando permissões...
                </p>
              )}
              {ed.erroCarga && (
                <p
                  role="alert"
                  className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800"
                >
                  Não foi possível carregar as permissões. Abra o perfil
                  novamente antes de salvar.
                </p>
              )}
              {ed.modeloVazio && (
                <p
                  role="alert"
                  className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800"
                >
                  O modelo escolhido não tem funções nesta clínica. O que você
                  já marcou foi mantido. Quando as funções dele forem
                  restauradas, escolha o modelo de novo.
                </p>
              )}
              <label className="relative mb-3 block">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  className="inp w-full !pl-9 text-base toque:min-h-[44px]"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar função: cancelar, orçamento, senha…"
                  aria-label="Buscar função"
                />
              </label>
              {ed.semResultadoBusca && (
                <p role="status" className="py-4 text-center text-sm text-slate-500">
                  Nenhuma função com “{busca.trim()}”. Tente outra palavra, como “agenda” ou “excluir”.
                </p>
              )}
              <MatrizModulosPerfil
                modulos={ed.modulos}
                desabilitado={ed.campoDesabilitado}
                aoEscolherNivel={ed.definirNivel}
                aoAlternarModulo={ed.alternarModulo}
                aoAlternarFuncao={ed.alternarFuncao}
              />
            </div>
          </fieldset>
          {
            <div className="sticky-sum">
              <span className="sum-txt">
                <b>{ed.textoBarra.forte}</b>
                <span className="sum-resto">
                  <span className="sum-sep" aria-hidden="true">
                    {"· "}
                  </span>
                  {ed.textoBarra.resto}
                </span>
                {ed.textoBarra.membros && (
                  <span className="sum-membros">{ed.textoBarra.membros}</span>
                )}
              </span>
              {ed.podeExcluir && (
                <button
                  type="button"
                  className="btn-danger inline-flex shrink-0 items-center gap-1.5 toque:min-h-[44px]"
                  onClick={ed.excluir.abrir}
                  disabled={saving}
                >
                  <Trash2
                    className="sum-btn-ico h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  Excluir perfil
                </button>
              )}
              <button
                type="button"
                className="btn-s shrink-0 toque:min-h-[44px]"
                onClick={() => onBack?.()}
                disabled={saving}
              >
                Cancelar
              </button>
              {canEdit && saveButton}
            </div>
          }
        </div>
        <aside className="sum-col">
          <ResumoPerfilLateral
            marcadas={ed.marcadas}
            total={ed.totalFuncoes}
            atende={ed.atende}
            niveis={ed.niveisPorModulo}
            membros={ed.membrosAtivos}
            menu={ed.menu}
            modoNovo={ed.modoNovo}
          />
        </aside>
      </div>
      {confirmacaoDesativarRaiz &&
        createPortal(
          <div
            ref={desativarRef}
            className="fixed inset-0 z-[160] grid place-items-center bg-slate-900/50 p-4"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) ed.cancelarDesativar();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="desativar-raiz-title"
              className="decisao-modal-card"
            >
              <div className="decisao-modal-head">
                <div className="decisao-head-left">
                  <div className="decisao-head-icon shrink-0">
                    <Shield
                      className="h-5 w-5 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <h3 id="desativar-raiz-title" className="decisao-title">
                      Desativar visualização em {confirmacaoDesativarRaiz.modulo}?
                    </h3>
                    <p className="decisao-subtitle">
                      Ação com impacto em outras funções do módulo
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Fechar"
                  className="decisao-close-btn"
                  onClick={ed.cancelarDesativar}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              <div className="decisao-modal-body">
                <p className="text-sm text-slate-700">
                  Este perfil possui {confirmacaoDesativarRaiz.dependentes.length}{" "}
                  função(ões) ativas que dependem desta visualização:
                </p>
                <ul className="my-2 space-y-1 text-sm text-slate-700">
                  {confirmacaoDesativarRaiz.dependentes.map((p) => (
                    <li key={p.permissaoId}>✕ {p.nome}</li>
                  ))}
                </ul>
                <p className="text-sm text-slate-600">
                  Não é possível agir no módulo sem permissão para vê-lo. Ao
                  confirmar, essas funções também serão desmarcadas.
                </p>
              </div>
              <div className="decisao-modal-foot">
                <button
                  type="button"
                  className="decisao-btn-cancel btn-s toque:min-h-[44px]"
                  onClick={ed.cancelarDesativar}
                >
                  Manter visualização
                </button>
                <button
                  type="button"
                  className="decisao-btn-confirm btn-p shrink-0 toque:min-h-[44px]"
                  onClick={ed.confirmarDesativar}
                >
                  Desativar funções dependentes
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
      {zeroAberto &&
        createPortal(
          <div
            ref={zeroRef}
            className="fixed inset-0 z-[160] grid place-items-center bg-slate-900/50 p-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="zero-perfil-title"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setZeroAberto(false);
            }}
          >
            <div className="decisao-modal-card">
              <div className="decisao-modal-head">
                <div className="decisao-head-left">
                  <div className="decisao-head-icon shrink-0">
                    <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 id="zero-perfil-title" className="decisao-title">
                      Salvar sem nenhuma função?
                    </h3>
                    <p className="decisao-subtitle">
                      Quem receber este perfil não vai conseguir entrar em nenhuma área do sistema.
                    </p>
                  </div>
                </div>
              </div>
              <div className="decisao-modal-foot">
                <button
                  type="button"
                  className="decisao-btn-cancel btn-s toque:min-h-[44px]"
                  autoFocus
                  onClick={() => setZeroAberto(false)}
                >
                  Voltar e escolher
                </button>
                <button
                  type="button"
                  className="decisao-btn-confirm btn-p shrink-0 toque:min-h-[44px]"
                  onClick={() => {
                    setZeroAberto(false);
                    salvarPerfil(undefined, true);
                  }}
                >
                  Salvar assim mesmo
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {excluirAberto &&
        ed.perfil &&
        createPortal(
          <div
            ref={excluirRef}
            className="fixed inset-0 z-[160] grid place-items-center bg-slate-900/50 p-4"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="excluir-perfil-title"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) ed.excluir.fechar();
            }}
          >
            <div className="decisao-modal-card">
              <div className="decisao-modal-head">
                <div className="decisao-head-left">
                  <div className="decisao-head-icon shrink-0">
                    <Trash2 className="h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 id="excluir-perfil-title" className="decisao-title">
                      Excluir o perfil “{ed.perfil.nome}”?
                    </h3>
                    <p className="decisao-subtitle">
                      Ninguém usa este perfil. A exclusão não pode ser desfeita.
                    </p>
                  </div>
                </div>
              </div>
              <div className="decisao-modal-body">
                <label htmlFor="excluir-perfil-senha" className="decisao-label">
                  Sua senha, para confirmar
                </label>
                <input
                  id="excluir-perfil-senha"
                  type="password"
                  autoComplete="off"
                  autoFocus
                  className="decisao-input w-full text-base toque:min-h-[44px]"
                  value={ed.excluir.senha}
                  onChange={(e) => ed.excluir.mudarSenha(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && ed.excluir.senha) {
                      e.preventDefault();
                      ed.excluir.confirmar();
                    }
                  }}
                  disabled={ed.excluir.excluindo}
                  aria-invalid={Boolean(ed.excluir.erro)}
                />
                {ed.excluir.erro && (
                  <div
                    className="mt-2 flex items-start gap-1.5 text-xs font-medium text-rose-600"
                    role="alert"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                    <span>{ed.excluir.erro}</span>
                  </div>
                )}
              </div>
              <div className="decisao-modal-foot">
                <button
                  type="button"
                  className="decisao-btn-cancel btn-s toque:min-h-[44px]"
                  onClick={ed.excluir.fechar}
                  disabled={ed.excluir.excluindo}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50 toque:min-h-[44px]"
                  onClick={ed.excluir.confirmar}
                  disabled={ed.excluir.excluindo || !ed.excluir.senha}
                >
                  {ed.excluir.excluindo ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}
                  Excluir perfil
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      <ModalSalvarPerfil
        aberto={showDecisaoModal}
        perfilNome={ed.tituloNome}
        membros={ed.salvarModal.membros}
        padraoBloqueado={ed.salvarModal.padraoBloqueado}
        opcao={ed.salvarModal.opcao}
        nomeNovo={ed.salvarModal.nomeNovo}
        descricaoNovo={ed.salvarModal.descricaoNovo}
        nomeRepetido={ed.salvarModal.nomeRepetido}
        salvando={saving}
        onOpcao={ed.salvarModal.trocarOpcao}
        onNome={ed.salvarModal.mudarNome}
        onDescricao={ed.salvarModal.mudarDescricao}
        onConfirmar={ed.salvarModal.confirmar}
        onFechar={ed.fecharModal}
      />
    </form>
  );
}

