// Perfis de acesso na lista de equipe: trilho lateral, barra de chips (telas estreitas), faixa do
// perfil escolhido (com as opções de agenda do Dono) e a janela "Todos os perfis de acesso".
// A lista de pessoas entra como `children`, na coluna da direita.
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

const AGENDA_DO_DONO = [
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

// Cor do ícone por tipo de perfil: Dono dourado, modelo do sistema violeta, da clínica verde.
const estiloDoIcone = (tipo) =>
  tipo === "dono"
    ? { background: "var(--app-gold-soft)", color: "var(--app-gold)" }
    : tipo === "cli"
      ? { background: "var(--app-accent-soft)", color: "var(--app-accent-deep)" }
      : { background: "var(--app-violet-soft)", color: "var(--app-violet)" };

const iconeDoPerfil = (p) => (profileType(p) === "dono" ? "crown" : "shield");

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
  const barProfiles =
    selectedProfile && !railProfiles.some((p) => p.id === selectedProfile.id)
      ? [...railProfiles, selectedProfile]
      : railProfiles;
  const modalPerfisRef = useRef(null);
  useFocoPreso(modalPerfisRef, isTodosPerfisModalOpen, () =>
    setIsTodosPerfisModalOpen(false),
  );
  const chipsRef = useRef(null);
  useChipsQueCabem(
    chipsRef,
    [
      loading,
      detailId,
      activeTab,
      viewingProfileId,
      effectiveProfileIds.join(","),
      barProfiles.map((p) => `${p.id}:${count(p)}`).join(","),
    ].join("|"),
  );


  const modulos = selectedProfile
    ? summarizeModules(permissoes, profileIds(selectedProfile) || [])
    : [];
  const tipoEscolhido = selectedProfile ? profileType(selectedProfile) : "";
  const idsDoDono = donoLogado ? permissionsByProfile[donoLogado.perfilAcessoId] : undefined;
  const filtroDaJanela = todosPerfisSearch.trim().toLocaleLowerCase("pt-BR");
  const perfisDaJanela = sortedProfiles.filter(
    (p) => !filtroDaJanela || String(p.nome).toLocaleLowerCase("pt-BR").includes(filtroDaJanela),
  );

  return (
    <div className="ws">
            <aside className={`rail ${entrada("agenda-delay-150")}`}>
        <div className="rail-h">
          <PrototypeIcon name="shield" size="s" />
          <b>Perfis de acesso</b>
          <span className="ct">{perfisAcesso.length}</span>
              </div>
        {canEditConfigPerfil && (
          <button type="button" className="rail-btn-create toque:min-h-[44px]" onClick={newProfile}>
            <PrototypeIcon name="plus" size="s" />
            Criar perfil de acesso
          </button>
        )}
        <button
          type="button"
          className={`rit ${effectiveProfileIds.length === 0 && !viewingProfileId ? "on" : ""}`}
          aria-pressed={effectiveProfileIds.length === 0 && !viewingProfileId}
          onClick={limparPerfil}
        >
          <span className="ic">
            <PrototypeIcon name="users" size="s" />
          </span>
          <span className="nm">
            <b>Toda a equipe</b>
          </span>
          <span className="dot all" aria-hidden="true" />
          <span className="ct">{stats.ativos}</span>
        </button>
        {railProfiles.map((p) => {
          const on = viewingProfileId === String(p.id) || effectiveProfileIds.includes(String(p.id));
          return (
            <button
              key={p.id}
              type="button"
              className={`rit ${on ? "on" : ""}`}
              aria-pressed={on}
              onClick={() => selecionarPerfil(p)}
            >
              <span className="ic" style={estiloDoIcone(profileType(p))}>
                <PrototypeIcon name={iconeDoPerfil(p)} size="s" />
              </span>
              <span className="nm">
                <b>{p.nome}</b>
                <small>{subtituloPerfil(p)}</small>
              </span>
              <span className={`dot ${profileType(p)}`} aria-hidden="true" />
              <span className="ct">{count(p)}</span>
            </button>
          );
        })}
        <button
          type="button"
          className="rail-see-all-btn"
          aria-label={`Ver todos os ${perfisAcesso.length} perfis`}
          onClick={() => setIsTodosPerfisModalOpen(true)}
        >
          <PrototypeIcon name="shield" size="s" />
          Ver todos os perfis
          <span className="rail-see-all-btn-count">{perfisAcesso.length}</span>
        </button>
      </aside>

      <div>
              <div className={`pchips ${entrada("agenda-delay-150")}`}>
                <div className="pcw" ref={chipsRef}>
          <button
                    type="button"
                    data-fixo
                    aria-pressed={effectiveProfileIds.length === 0 && !viewingProfileId}
                    className={`toque:min-h-[44px] ${effectiveProfileIds.length === 0 && !viewingProfileId ? "on" : ""}`}
            onClick={limparPerfil}
          >
                    <span className="nm">Toda a equipe</span> <i>{stats.ativos}</i>
          </button>
                  {barProfiles.map((p) => {
                    const on =
                      viewingProfileId === String(p.id) ||
                      effectiveProfileIds.includes(String(p.id));
                    return (
            <button
              key={p.id}
                        type="button"
                        title={p.nome}
                        aria-pressed={on}
                        className={`toque:min-h-[44px] ${on ? "on" : ""}`}
              onClick={() => selecionarPerfil(p)}
            >
                        <span className="nm">{p.nome}</span> <i>{count(p)}</i>
            </button>
                    );
                  })}
                </div>
                <div className="pcx">
          <button
            type="button"
                      className="pchip-more toque:min-h-[44px]"
                      aria-label={`Todos os perfis (${perfisAcesso.length})`}
            onClick={() => setIsTodosPerfisModalOpen(true)}
          >
                      <span>Todos os perfis</span>
                      <i>{perfisAcesso.length}</i>
          </button>
          {canEditConfigPerfil && (
                    <button type="button" className="np toque:min-h-[44px]" onClick={newProfile}>
              <PrototypeIcon name="plus" size="s" />
              Novo perfil
            </button>
          )}
        </div>
              </div>

        {selectedProfile && (
          <section className="pban" aria-label={`Perfil ${selectedProfile.nome}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="ic" style={estiloDoIcone(tipoEscolhido)}>
                <PrototypeIcon name={iconeDoPerfil(selectedProfile)} size="s" />
              </span>
              <h3 className="m-0 text-base font-bold">{selectedProfile.nome}</h3>
            </div>
                      <p>{selectedProfile.descricao || "Sem descrição"}</p>
            {previewError ? (
              <div role="alert" className="team-error">
                <span>{previewError}</span>
                {onRetryPermissoes && (
                  <button type="button" className="btn-s" onClick={onRetryPermissoes}>
                    Tentar novamente
                  </button>
                )}
              </div>
            ) : previewLoading ? (
              <p className="hint" role="status">
                Carregando funções…
              </p>
            ) : null}
            <div className="gauge">
              <b>
                          {profileIds(selectedProfile)
                            ? profileFunctionCount(profileIds(selectedProfile), permissoes, selectedProfile.codigo === "DONO")
                            : "—"} de{" "}
                          {catalogFunctionTotal(permissoes)} funções
              </b>
              <span className="bar">
                <i
                  style={{
                              width: `${(profileFunctionCount(profileIds(selectedProfile), permissoes, selectedProfile.codigo === "DONO") / (catalogFunctionTotal(permissoes) || 1)) * 100}%`,
                  }}
                />
              </span>
              <span className={attends(selectedProfile) ? "ag-yes" : "ag-no"}>
                {attends(selectedProfile) ? "Atende na agenda" : "Não atende"}
              </span>
                        <span>
                          ·{" "}
                          {count(selectedProfile)
                            ? `${count(selectedProfile)} ${count(selectedProfile) === 1 ? "pessoa" : "pessoas"}`
                            : "ninguém usa"}
                        </span>
            </div>
            <div className="ac">
              {tipoEscolhido === "dono" && (
                <span className="hint">Fixo: o dono sempre tem acesso total</span>
              )}
              {canEditConfigPerfil && tipoEscolhido !== "dono" && (
                <button
                  type="button"
                  className="btn-s"
                  title={`Adicionar membros ao perfil ${selectedProfile.nome}`}
                  onClick={onVincular}
                >
                  Adicionar membros
                </button>
              )}
              {canEditConfigPerfil && tipoEscolhido === "tpl" && (
                <button
                  type="button"
                  className="btn-s"
                  onClick={() => onEditarPerfilNaAba(`copy:${selectedProfile.id}`)}
                >
                  Usar como base
                </button>
              )}
              {canEditConfigPerfil && tipoEscolhido === "cli" && (
                <>
                  <button
                    type="button"
                    className="btn-s"
                    onClick={() => onEditarPerfilNaAba(selectedProfile.id)}
                  >
                    Editar perfil
                  </button>
                  <button
                    type="button"
                    className="btn-s"
                    onClick={() => onEditarPerfilNaAba(`copy:${selectedProfile.id}`)}
                  >
                    Duplicar
                  </button>
                </>
              )}
            </div>
            {tipoEscolhido === "dono" && donoLogado && canManageUsers && (
              <div className="owner-agenda-card">
                <div className="rnf-header-top">
                  <button
                    type="button"
                    className="rnf-header-btn"
                    aria-expanded={isOwnerAgendaOpen}
                    onClick={() => setIsOwnerAgendaOpen((aberto) => !aberto)}
                  >
                    <span className="rnf-toggle-text">Mais configurações</span>
                    <PrototypeIcon
                      name="cd"
                      size="s"
                      className={`rnf-chevron ${isOwnerAgendaOpen ? "open" : ""}`}
                    />
                  </button>
                  {modulos.filter((m) => m.key === "agenda").map((m) => <Area key={m.key} m={m} />)}
                </div>
                {isOwnerAgendaOpen && (
                  <div className="owner-agenda-options">
                    {AGENDA_DO_DONO.map((opcao) => {
                      const funcao = permissoes.find((p) => p.codigo === opcao.codigo);
                      return (
                        <div key={opcao.codigo} className="option-row-2a">
                          <div className="option-top-2a">
                            <span>{opcao.rotulo}</span>
                            <Switch
                              ariaLabel={opcao.rotulo}
                              checked={Boolean(funcao && idsDoDono?.includes(funcao.permissaoId))}
                              disabled={Boolean(previewLoading || previewError || !funcao)}
                              loading={savingOwnerAgenda === opcao.codigo}
                              onChange={(ligado) => changeOwnerAgenda(opcao.codigo, ligado)}
                            />
                          </div>
                          <span className="hint">{opcao.dica}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
                {ownerAgendaError && (
                  <div role="alert" className="team-error">
                    {ownerAgendaError}
                  </div>
                )}
              </div>
            )}
            <div className="areas">
              {modulos.map((m) => (
                <Area key={m.key} m={m} />
              ))}
            </div>
            <button
              type="button"
              className="btn-close-pban"
              aria-label="Fechar ficha do perfil e remover filtro"
              onClick={fecharFaixa}
            >
              <PrototypeIcon name="x" size="s" />
            </button>
          </section>
        )}
        {children}
      </div>

      {isTodosPerfisModalOpen &&
        createPortal(
          <div className="prototype-equipe">
            <div
              className="modal-todos-perfis-overlay"
              onClick={(e) => {
                if (e.target === e.currentTarget) setIsTodosPerfisModalOpen(false);
              }}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="modalTodosPerfisTitulo"
                className="modal-todos-perfis"
                ref={modalPerfisRef}
              >
                <div className="modal-header">
                  <div className="modal-header-left">
                    <span className="modal-header-icon">
                      <PrototypeIcon name="shield" />
                    </span>
                    <div className="modal-header-text">
                      <h3 id="modalTodosPerfisTitulo">Todos os perfis de acesso</h3>
                      <p>Consulte e escolha quais perfis ficam na barra da equipe.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="modal-close-btn"
                    aria-label="Fechar"
                    onClick={() => setIsTodosPerfisModalOpen(false)}
                  >
                    <PrototypeIcon name="x" size="s" />
                  </button>
                </div>
                <div className="modal-search-bar">
                  <input
                    type="search"
                    aria-label="Buscar perfil na lista completa"
                    placeholder="Buscar perfil pelo nome..."
                    value={todosPerfisSearch}
                    onChange={(e) => setTodosPerfisSearch(e.target.value)}
                    data-foco-inicial
                    className="toque:text-base"
                  />
                  <button
                    type="button"
                    className="btn-s sm toque:min-h-[44px] shrink-0"
                    onClick={allPinned ? unpinAllProfiles : pinAllProfiles}
                  >
                    {allPinned ? "Desafixar todos" : "Fixar todos"}
                  </button>
                </div>
                <div className="modal-perfis-list">
                  {perfisDaJanela.map((p) => {
                    const isPinned = activePinnedProfileIds.includes(String(p.id));
                      const funcoesCount = profileIds(p)
                        ? profileFunctionCount(profileIds(p), permissoes, p.codigo === "DONO")
                        : 0;
                    return (
                      <div key={p.id} className="modal-perfil-card">
                        <span className="ic" style={estiloDoIcone(profileType(p))}>
                          <PrototypeIcon name={iconeDoPerfil(p)} size="s" />
                        </span>
                        <div className="modal-perfil-info">
                          <div className="modal-perfil-name">{p.nome}</div>
                              <span className="modal-perfil-alcance" aria-hidden="true">
                                <i
                                  style={{
                                    width: `${Math.max((funcoesCount / (catalogFunctionTotal(permissoes) || 1)) * 100, 3)}%`,
                                  }}
                                />
                              </span>
                          <div className="modal-perfil-meta">
                                {count(p)} membro(s) · {funcoesCount} de {catalogFunctionTotal(permissoes)} funções ·{" "}
                            <span className={attends(p) ? "meta-atende" : "meta-nao-atende"}>
                              {attends(p) ? "atende na agenda" : "não atende"}
                            </span>
                          </div>
                        </div>
                        <div className="modal-perfil-actions">
                          <button
                            type="button"
                            aria-pressed={isPinned}
                            aria-label={`${isPinned ? "Desafixar" : "Fixar"} ${p.nome}`}
                            title={isPinned ? "Fixado" : "Fixar"}
                              className={`btn-pin toque:min-h-[44px] shrink-0 ${isPinned ? "pinned" : ""}`}
                            onClick={() => togglePin(p.id)}
                          >
                            <PrototypeIcon name="pin" size="s" />
                          </button>
                          <button
                            type="button"
                              className="btn-s btn-ficha toque:min-h-[44px] shrink-0"
                              aria-label={`Ver ficha de ${p.nome}`}
                            onClick={() => {
                              setIsTodosPerfisModalOpen(false);
                              selecionarPerfil(p);
                            }}
                          >
                              Ver ficha
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="modal-footer">
                  <span className="modal-footer-stats">
                    <b>{pinnedCount}</b> de {sortedProfiles.length} fixados na barra
                  </span>
                  <div className="modal-footer-actions">
                    {canEditConfigPerfil && (
                      <button
                        type="button"
                        className="btn-s toque:min-h-[44px]"
                        onClick={() => {
                          setIsTodosPerfisModalOpen(false);
                          newProfile();
                        }}
                      >
                        Criar perfil
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn-p toque:min-h-[44px]"
                      onClick={() => setIsTodosPerfisModalOpen(false)}
                    >
                      Pronto
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

// Cartão de um módulo com o nível do perfil (Sem acesso, Só ver, Ver e editar, Tudo, Personalizado).
function Area({ m }) {
  return (
    <div className="area" title={m.description}>
      <div className="flex items-center gap-1.5">
        <PrototypeIcon name={m.icon} size="s" />
        <b>{m.name}</b>
      </div>
      <span>{m.t}</span>
                            <i className="pips" aria-hidden="true">
                              {[1, 2, 3].map((n) => (
                                <u
                                  key={n}
                                  className={n <= (m.k === "c" ? 2 : Number(m.k)) ? "on" : ""}
                                />
                              ))}
                            </i>
    </div>
  );
}
