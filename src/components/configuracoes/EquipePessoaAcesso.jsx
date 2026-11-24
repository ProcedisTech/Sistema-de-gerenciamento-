// Aba Acesso da ficha da pessoa (cargo, perfil, personalização, matriz de módulos e menu lateral)
// e a barra flutuante "Salvar acesso". A aba só EDITA o rascunho (hook useEquipePessoaAcesso);
// quem grava é a barra, que chama o salvar do hook.
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { Switch } from "../shared/Switch";
import PrototypeIcon from "./PrototypeIcon";
import { ProfileChip } from "./EquipePessoaCabecalho";
import { ETIQUETAS_NIVEL } from "./equipePessoaDados";
import { formatCargoLabel } from "./gestaoUsuariosUtils";
import { profileType } from "./equipePrototypeUtils";
import { menuParaFuncoes } from "../layout/navGrupos";

const I = ({ name, ...resto }) => <PrototypeIcon name={name} size="s" {...resto} />;

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const cabecalhoDoCartao = (icone, titulo, subtitulo) => (
  <div className="acesso-card-header" style={{ marginBottom: 12 }}>
    <div className="flex items-center gap-2.5">
      <span className="acesso-card-icon-badge">
        <I name={icone} />
      </span>
      <div>
        <h4 style={{ margin: 0, fontSize: 15 }}>{titulo}</h4>
        <p className="acesso-help-text" style={{ margin: 0, fontSize: 12 }}>
          {subtitulo}
        </p>
      </div>
    </div>
  </div>
);

// Caixa com o que a personalização mudou, módulo a módulo, em relação ao perfil base.
function DiffPopover({ diff, nomeBase, onEntrar, onSair }) {
  const blocos = Object.values(diff.porModulo);
  return (
    <div className="diff-popover-card" role="dialog" aria-label="Diferenças aplicadas" onMouseEnter={onEntrar} onMouseLeave={onSair}>
      <div className="diff-popover-head">
        <div className="diff-popover-title-row">
          <span className="diff-popover-title">Diferenças aplicadas</span>
        </div>
      </div>
      <div className="diff-popover-body">
        {nomeBase && <p className="diff-popover-subtitle">Em relação a {nomeBase}</p>}
        {blocos.map((b) => (
          <div key={b.chave} className="diff-popover-mod-section">
            <div className="diff-popover-mod-title">{b.nome}</div>
            <ul className="diff-popover-list">
              {b.adicionadas.map((p) => (
                <li key={p.permissaoId} className="diff-popover-item">
                  <span className="diff-perm-name">{p.nome}</span>
                  <span className="diff-tag">+ Adicionada</span>
                </li>
              ))}
              {b.desmarcadas.map((p) => (
                <li key={p.permissaoId} className="diff-popover-item">
                  <span className="diff-perm-name">{p.nome}</span>
                  <span className="diff-tag">- Desmarcada</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Corpo da aba Acesso.
 * Props que a casca passa (ver "Contrato para o L8b" em L8a-escritor.md): pessoa, nome, first,
 * owner, isSelf, entrada, irParaAba, perfil, perfisAcesso, roles, permissoes, permissoesPerfil,
 * canManageUsers, canEditPerfis, onEditarPerfil, sujoAcesso, acesso, dados, pecas.
 */
export default function EquipePessoaAcesso({
  pessoa,
  first,
  owner,
  isSelf,
  entrada,
  perfil,
  roles,
  permissoes,
  canManageUsers,
  canEditPerfis,
  onEditarPerfil,
  sujoAcesso,
  acesso,
  dados,
  pecas,
}) {
  const {
    draftRole,
    setDraftRole,
    draftPerfil,
    permissoesDoNivel,
    loadingTemplate,
    permissionError,
    saveError,
    salvandoCargo,
    cargoSalvoSucesso,
    isCargoDirty,
    isPerfilCustomizado,
    diffCalculado,
    matrixModules,
    perfisOferecidos,
    draftPerfilObj,
    draftProfileType,
    perfilSelecionadoAtendeAgenda,
    handleSelectDraftPerfil,
    togglePermissao,
    aplicarAcessoEmLote,
    restaurarPerfilBase,
    handleSalvarCargo,
    abertosAcesso,
    alternarModuloAberto,
    isAgendaRnfExpanded,
    setIsAgendaRnfExpanded,
    profileDropdownOpen,
    setProfileDropdownOpen,
    profileDropdownRef,
    showDiffPopover,
    abrirDiffPopover,
    fecharDiffPopover,
    alternarDiffPopover,
  } = acesso;
  const {
    effectiveIds,
    modules,
    permissionUnavailable,
    agendaMultiVer,
    saveAgendaOption,
    savingAgenda,
    agendaOptionError,
  } = dados;
  const { permissionState } = pecas;
  const carregado = !loadingTemplate && !permissionError;
  const rotuloTipo = (p) => (profileType(p) === "tpl" ? "modelo pronto" : "da clínica");

  const perfilOferecido = (p) => {
    const ativo = String(p.id) === String(draftPerfil) && !isPerfilCustomizado;
    const modelo = profileType(p) === "tpl";
    return (
      <button
        key={p.id}
        type="button"
        role="option"
        aria-selected={ativo}
        className="rnf-accordion-trigger"
        onClick={() => {
          handleSelectDraftPerfil(p.id);
          setProfileDropdownOpen(false);
        }}
      >
        <span className="min-w-0">
          <b className="block">{p.nome}</b>
          <small className="block text-slate-500">
            {p.descricao || (modelo ? "Modelo do sistema" : "Perfil da clínica")}
          </small>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="badge-status">{modelo ? "Modelo pronto" : "Clínica"}</span>
          {ativo && <span aria-hidden="true">✓</span>}
        </span>
      </button>
    );
  };

  const linhaDoDono = (m) => {
    const agenda = m.key === "agenda";
    const alternar = () => setIsAgendaRnfExpanded(!isAgendaRnfExpanded);
    return (
      <div
        key={m.key}
        className={`lvrow${agenda ? " lvrow-interactive" : ""}`}
        tabIndex={agenda ? 0 : undefined}
        onClick={agenda ? alternar : undefined}
        onKeyDown={
          agenda
            ? (e) => {
                if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                  e.preventDefault();
                  alternar();
                }
              }
            : undefined
        }
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="ic" style={{ display: "grid", placeItems: "center" }}>
            <I name={m.icon} />
          </span>
          <b className="lvrow-name">{m.name}</b>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className={`l l${m.k}`}>{m.t}</span>
          {agenda && (
            <button
              type="button"
              className="btn-g"
              style={{ minHeight: 0, padding: 4 }}
              aria-label="Expandir configurações da agenda"
              aria-expanded={isAgendaRnfExpanded}
              onClick={(e) => {
                e.stopPropagation();
                alternar();
              }}
            >
              <ChevronDown className={`rnf-chevron${isAgendaRnfExpanded ? " open" : ""}`} size={16} aria-hidden="true" />
            </button>
          )}
        </span>
      </div>
    );
  };

  const interruptor = (campo, titulo, ajuda, marcado) => (
    <div className="owner-agenda-toggle-row" style={{ padding: "10px 14px" }}>
      <span className="toggle-copy">
        <b>{titulo}</b>
        <small>{ajuda}</small>
      </span>
      <Switch
        checked={marcado}
        ariaLabel={titulo}
        disabled={!isSelf || Boolean(savingAgenda)}
        loading={savingAgenda === campo}
        onChange={(ligado) => saveAgendaOption(campo, ligado)}
      />
    </div>
  );

  return (
    <div className="acesso-container">
      <div className="acesso-main-column">
          {saveError && !sujoAcesso && (
            <div className="acesso-error-text" role="alert" style={{ marginBottom: 10 }}>
              {saveError}
            </div>
          )}
          <div className={`acesso-card ${entrada("agenda-delay-300")}`.trim()}>
            {cabecalhoDoCartao("ucog", "Cargo na Clínica", "Função e título profissional na equipe.")}
            {canManageUsers && !owner ? (
              <div>
                <label htmlFor="pessoa-cargo" className="block text-xs font-bold text-slate-500" style={{ marginBottom: 6 }}>
                  Função / Cargo
                </label>
                <div className="acesso-select-wrapper">
                  <select
                    id="pessoa-cargo"
                    className="acesso-select"
                    value={draftRole}
                    onChange={(e) => setDraftRole(e.target.value)}
                    disabled={salvandoCargo}
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {formatCargoLabel(r.nome) || r.nome}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="acesso-select-chevron" size={16} aria-hidden="true" />
                </div>
                {isCargoDirty && (
                  <button
                    type="button"
                    className="btn-p toque:min-h-[44px]"
                    style={{ marginTop: 10 }}
                    disabled={salvandoCargo}
                    onClick={handleSalvarCargo}
                  >
                    {salvandoCargo ? "Salvando…" : "Salvar cargo"}
                  </button>
                )}
              </div>
            ) : (
              <div className="acesso-static-value" style={{ padding: "0 12px" }}>
                {formatCargoLabel(pessoa.roleName) || "Sem cargo atribuído"}
              </div>
            )}
            <p className="acesso-help-text" style={{ margin: "8px 0 0", fontSize: 12 }}>
              Só o nome da função e título profissional. Não altera as permissões de acesso do sistema.
            </p>
            {cargoSalvoSucesso && (
              <p role="status" style={{ margin: "8px 0 0", fontSize: 13, fontWeight: 600, color: "var(--app-accent-deep)" }}>
                ✓ Cargo atualizado com sucesso!
              </p>
            )}
          </div>
          <div className={`acesso-card ${entrada("agenda-delay-300")}`.trim()} style={{ marginTop: 14 }}>
            {cabecalhoDoCartao(
              "shield",
              "Perfil e Níveis de Acesso",
              "Controla telas, permissões e ações autorizadas para este colaborador.",
            )}
            {owner ? (
              <div className="acesso-fixed-box">
                <div className="acesso-fixed-header">
                  <ProfileChip perfil={perfil} fallback={pessoa.perfilAcessoNome} temPerfil={Boolean(pessoa.perfilAcessoId)} />
                  <span className="acesso-fixed-badge">fixo</span>
                </div>
                <p className="acesso-help-text" style={{ margin: "8px 0 0", fontSize: 12 }}>
                  O dono da clínica sempre tem acesso a tudo.
                </p>
              </div>
            ) : canManageUsers ? (
              <div className="profile-picker-container" ref={profileDropdownRef}>
                <label htmlFor="pessoa-perfil" className="sr-only">
                  Perfil Base
                </label>
                <select
                  id="pessoa-perfil"
                  className="sr-only"
                  value={draftPerfil}
                  disabled={loadingTemplate}
                  onChange={(e) => handleSelectDraftPerfil(e.target.value)}
                >
                  <option value="">Selecione um perfil</option>
                  {perfisOferecidos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {`${p.nome} (${rotuloTipo(p)})`}
                    </option>
                  ))}
                </select>
                {!draftPerfilObj ? (
                  <button
                    type="button"
                    className="rnf-accordion-trigger"
                    style={{ border: "1px dashed #cbd5e1", borderRadius: 12 }}
                    aria-haspopup="listbox"
                    aria-expanded={profileDropdownOpen}
                    onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  >
                    <span>
                      <b className="block">Escolha um perfil para conferir o acesso desta pessoa</b>
                      <small className="block text-slate-500">
                        Toque para selecionar um perfil de acesso da sua clínica
                      </small>
                    </span>
                    <span className="btn-s">Selecionar perfil</span>
                  </button>
                ) : (
                  <div role="region" aria-label="Resumo do perfil de acesso" aria-busy={loadingTemplate}>
                    <div className="flex flex-wrap items-center gap-2">
                      <b style={{ fontSize: 15 }}>{draftPerfilObj.nome}</b>
                      <span className="badge-status">
                        {draftProfileType === "cli" ? "Perfil da sua Clínica" : "Modelo pronto · protegido"}
                      </span>
                      {carregado && (
                        <span className={`badge-status${perfilSelecionadoAtendeAgenda ? " on" : ""}`}>
                          {perfilSelecionadoAtendeAgenda ? "Atende na agenda" : "Não atende na agenda"}
                        </span>
                      )}
                      <button
                        type="button"
                        className="btn-s ml-auto toque:min-h-[44px]"
                        aria-haspopup="listbox"
                        aria-expanded={profileDropdownOpen}
                        onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                      >
                        Alterar perfil
                      </button>
                    </div>
                    <p className="acesso-help-text" style={{ margin: "6px 0 0", fontSize: 13 }}>
                      {draftPerfilObj.descricao || "Perfil personalizado da clínica."}
                    </p>
                    <p className="acesso-help-text" style={{ margin: "4px 0 0", fontSize: 12 }}>
                      {draftProfileType === "cli"
                        ? "Perfil personalizado da clínica. Ao salvar, você poderá atualizar este perfil para toda a clínica ou criar um novo."
                        : "Protegido pelo sistema. Personalize criando uma cópia ao salvar."}
                    </p>
                    {permissionError && (
                      <div role="alert" className="acesso-error-text" style={{ marginTop: 6 }}>
                        Não foi possível carregar as funções.
                      </div>
                    )}
                    {carregado && (
                      <p className="cnt" style={{ margin: "6px 0 0" }}>
                        {permissoesDoNivel.length} / {permissoes.length} funções liberadas
                      </p>
                    )}
                  </div>
                )}
                {profileDropdownOpen && (
                  <div className="profile-dropdown-menu" role="listbox" aria-label="Perfis Disponíveis">
                    <div className="menu-title" style={{ padding: "8px 14px 0" }}>
                      {perfisOferecidos.length} opções
                    </div>
                    {perfisOferecidos.map(perfilOferecido)}
                  </div>
                )}
              </div>
            ) : (
              <ProfileChip perfil={perfil} fallback={pessoa.perfilAcessoNome} temPerfil={Boolean(pessoa.perfilAcessoId)} />
            )}
            {!owner && canManageUsers && isPerfilCustomizado && (
              <div className="custom-profile-alert" style={{ marginTop: 14, padding: 12, borderRadius: 12 }}>
                <div className="alert-top-row" style={{ gap: 10 }}>
                  <div className="alert-main-content" style={{ gap: 10 }}>
                    <span className="alert-icon-box" style={{ borderRadius: 8 }}>
                      <I name="sliders" />
                    </span>
                    <div>
                      <div className="alert-title" style={{ fontSize: 12, fontWeight: 700 }}>
                        Você está personalizando as permissões deste colaborador
                      </div>
                      <p className="alert-desc" style={{ margin: "2px 0 0", fontSize: 11.5 }}>
                        Modificações feitas com base em {draftPerfilObj?.nome} poderão atualizar o perfil existente ou gerar um novo perfil de acesso na clínica ao salvar.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="alert-undo-btn toque:min-h-[44px]"
                    style={{ padding: "0 12px", borderRadius: 8, fontWeight: 600 }}
                    title="Reverter todas as personalizações"
                    onClick={restaurarPerfilBase}
                  >
                    Restaurar
                  </button>
                </div>
                <div className="diff-summary-row" style={{ gap: 8, marginTop: 10 }}>
                  <span className="text-xs font-bold text-amber-800">Diferenças aplicadas:</span>
                  {diffCalculado.adicionadas > 0 && (
                    <span className="diff-pill" style={{ padding: "2px 8px", borderRadius: 999, fontSize: 12 }}>
                      +{diffCalculado.adicionadas} adicionadas
                    </span>
                  )}
                  {diffCalculado.desmarcadas > 0 && (
                    <span className="diff-pill" style={{ padding: "2px 8px", borderRadius: 999, fontSize: 12 }}>
                      -{diffCalculado.desmarcadas} desmarcadas
                    </span>
                  )}
                  <span className="diff-pill-wrapper" onMouseEnter={abrirDiffPopover} onMouseLeave={fecharDiffPopover}>
                    <button
                      type="button"
                      className="diff-pill diff-pill-interactive"
                      style={{ padding: "2px 8px", borderRadius: 999 }}
                      aria-label="Ver detalhes das diferenças aplicadas"
                      aria-expanded={showDiffPopover}
                      onClick={alternarDiffPopover}
                    >
                      <I name="file" />
                    </button>
                    {showDiffPopover && (
                      <DiffPopover
                        diff={diffCalculado}
                        nomeBase={draftPerfilObj?.nome}
                        onEntrar={abrirDiffPopover}
                        onSair={fecharDiffPopover}
                      />
                    )}
                  </span>
                </div>
              </div>
            )}
            <div style={{ marginTop: 16 }}>
              {owner ? (
                permissionUnavailable ? (
                  permissionState
                ) : (
                  <div className="lvrow-container">
                    {modules.flatMap((m) => [
                      linhaDoDono(m),
                      m.key === "agenda" && isAgendaRnfExpanded && (
                        <div key="opcoes-agenda" className="owner-agenda-inline-accordion" role="group" aria-label="Opções da agenda">
                          {interruptor(
                            "apareceNaAgenda",
                            "Aparecer na agenda",
                            "Receber agendamentos e definir horários de atendimento.",
                            pessoa.apareceNaAgenda === true,
                          )}
                          {interruptor(
                            "agendaMultiVer",
                            "Ver múltiplas agendas",
                            "Consultar as agendas dos outros profissionais da clínica.",
                            Boolean(agendaMultiVer),
                          )}
                        </div>
                      ),
                    ])}
                  </div>
                )
              ) : (
                <>
                  <h5 className="matrix-title" style={{ margin: 0, fontSize: 14 }}>
                    O que este perfil pode fazer
                  </h5>
                  <p className="help">
                    <b>Ações rápidas:</b> escolha um nível para cada área. Se precisar de algo no meio do caminho, escolha as funções uma a uma.
                  </p>
                  {permissionUnavailable ? (
                    permissionState
                  ) : (
                    <div role="group" aria-label="Módulos do perfil" style={{ marginTop: 12 }}>
                      {matrixModules.map((m) => {
                const marcadas = m.selected.length;
                const situacao = marcadas === 0 ? "Sem acesso" : marcadas === m.tot ? "Completo" : "Parcial";
                const aberto = Boolean(abertosAcesso[m.key]);
                const diff = diffCalculado.porModulo[m.key];
                const nDiff = diff ? diff.adicionadas.length + diff.desmarcadas.length : 0;
                const resumo = m.k === "c" ? m.t : m.k === "0" ? "Nada liberado" : `${marcadas} de ${m.tot} funções`;
                return (
                  <div key={m.key} className={`mod${diff ? " mod-has-diff highlighted" : ""}`}>
                    <div className="mod-h">
                      <div className="nm">
                        <span className="ic">
                          <I name={m.icon} />
                        </span>
                        <div className="min-w-0">
                          <b>
                            {m.name}
                            {diff && (
                              <span className="mod-diff-chip" style={{ marginLeft: 8 }} title={`${plural(nDiff, "modificação", "modificações")} neste módulo`}>
                                {[
                                  diff.adicionadas.length ? `+${diff.adicionadas.length}` : "",
                                  diff.desmarcadas.length ? `-${diff.desmarcadas.length}` : "",
                                ]
                                  .filter(Boolean)
                                  .join(" ")}
                              </span>
                            )}
                          </b>
                          <span className="trunc">{m.description}</span>
                        </div>
                      </div>
                      {!(canManageUsers && canEditPerfis) && <span className={`l l${m.k}`}>{m.t}</span>}
                      {!owner && canManageUsers && canEditPerfis && (
                        <div className="lv" role="group" aria-label={`Nível em ${m.name}`}>
                          {(m.editing.length ? [1, 2, 3, 0] : [1, 3, 0]).map((n) => (
                            <button
                              key={n}
                              type="button"
                              aria-pressed={m.k === String(n)}
                              className={m.k === String(n) ? "on" : ""}
                              onClick={() => aplicarAcessoEmLote(String(n), m)}
                            >
                              {ETIQUETAS_NIVEL[n]}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="mod-x">
                      <span className={`cnt${m.k === "c" ? " cus" : ""}`}>{resumo}</span>
                      {m.tot > 0 && (
                        <button
                          type="button"
                          className="expand-functions"
                          aria-expanded={aberto}
                          aria-label={`${m.name} ${marcadas}/${m.tot} liberadas ${situacao}`}
                          onClick={() => alternarModuloAberto(m.key)}
                        >
                          {aberto ? "Esconder funções" : "Escolher funções uma a uma"}
                        </button>
                      )}
                    </div>
                    {m.key === "agenda" && !owner && pessoa.perfilAcessoId && (
                      <span className="acesso-agenda-perfil" style={{ fontSize: 12, color: "var(--app-muted)" }}>
                        As opções de agenda vêm do perfil <b>{perfil?.nome || pessoa.perfilAcessoNome || "atual"}</b>.
                        {canEditPerfis && onEditarPerfil && (
                          <button
                            type="button"
                            className="btn-g shrink-0 toque:min-h-[44px]"
                            onClick={() => onEditarPerfil(pessoa.perfilAcessoId)}
                          >
                            Mudar no perfil
                          </button>
                        )}
                      </span>
                    )}
                    {aberto && (
                      <div className="perm" role="group" aria-label={`Funções de ${m.name}`}>
                        {m.permissions.map((p) => {
                          const marcada = permissoesDoNivel.includes(p.permissaoId);
                          const adicionada = Boolean(diff?.adicionadas.some((x) => x.permissaoId === p.permissaoId));
                          const desmarcada = Boolean(diff?.desmarcadas.some((x) => x.permissaoId === p.permissaoId));
                          return (
                            <label
                              key={p.permissaoId}
                              className={`perm-item${marcada ? " on" : ""}${adicionada ? " perm-item-added" : ""}${desmarcada ? " perm-item-removed" : ""}`}
                            >
                              <input
                                type="checkbox"
                                checked={marcada}
                                onChange={() => togglePermissao(p.permissaoId, m)}
                                disabled={owner || !canManageUsers || !canEditPerfis}
                              />
                              <span className="min-w-0 flex-1">{p.nome}</span>
                              {adicionada && <span className="perm-diff-tag" aria-hidden="true">+ Adicionada</span>}
                              {desmarcada && <span className="perm-diff-tag">- Desmarcada</span>}
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
                      })}
                    </div>
                  )}
                </>
              )}
              {agendaOptionError && (
                <div className="acesso-error-text" role="alert" style={{ marginTop: 8 }}>
                  {agendaOptionError}
                </div>
              )}
            </div>
          </div>
      </div>
        <aside className="acesso-menu-aside" aria-label={`O menu de ${first}`}>
          <h3 style={{ margin: 0, fontSize: 15 }}>O menu de {first}</h3>
          <p style={{ margin: "4px 0 8px", fontSize: 12, color: "var(--app-muted)" }}>
            É o que aparece para a pessoa ao entrar.
          </p>
          {permissionUnavailable ? (
            <p style={{ margin: 0, fontSize: 12, color: "var(--app-muted)" }}>Disponível quando as funções carregarem.</p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 6 }}>
              {menuParaFuncoes(
                (permissoes || [])
                  .filter((c) => effectiveIds.includes(c.permissaoId))
                  .map((c) => c.codigo),
              )
                .flatMap((g) => g.itens)
                .map((it) => (
                  <li key={it.view} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                    <it.icon size={16} className="shrink-0" aria-hidden="true" />
                    {it.label}
                  </li>
                ))}
            </ul>
          )}
        </aside>
    </div>
  );
}

/**
 * Barra flutuante "Salvar acesso" (portal no body). Props: tab, sujoAcesso, previa, pessoa,
 * acesso, canEditPerfis.
 */
export function BarraSalvarAcesso({ tab, sujoAcesso, previa, pessoa, acesso, canEditPerfis }) {
  const { contagemAcesso, diffCalculado, saveError, saving, descartarAcesso, isPerfilCustomizado, handleSalvarAcessoClick } =
    acesso;
  return (
    <>
      {tab === "acesso" &&
        sujoAcesso &&
        !(previa.ativa && previa.pessoaId === pessoa.id) &&
        createPortal(
          <div className="acesso-barra-salvar" role="region" aria-label="Salvar acesso">
            <span style={{ flex: 1, minWidth: 0 }}>
              <b>{contagemAcesso}</b>{" "}
              {contagemAcesso === 1 ? "alteração não salva" : "alterações não salvas"}
              {diffCalculado.total > 0 &&
                ` · ${diffCalculado.adicionadas} a mais · ${diffCalculado.desmarcadas} a menos`}
              {saveError && (
                <span className="acesso-error-text" role="alert" style={{ display: "block" }}>
                  {saveError}
                </span>
              )}
            </span>
            <button
              type="button"
              className="btn-s shrink-0 toque:min-h-[44px]"
              disabled={saving}
              onClick={descartarAcesso}
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={handleSalvarAcessoClick}
              className="btn-p shrink-0 toque:min-h-[44px]"
              disabled={saving || (isPerfilCustomizado && !canEditPerfis)}
            >
              {saving ? "Salvando…" : "Salvar acesso"}
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
