// Aba Acesso da ficha da pessoa (cargo, perfil, personalização, matriz de módulos e menu lateral)
// e a barra flutuante "Salvar acesso". A aba só EDITA o rascunho (hook useEquipePessoaAcesso);
// quem grava é a barra, que chama o salvar do hook.
import { Fragment } from "react";
import { createPortal } from "react-dom";
import { ChevronDown } from "lucide-react";
import { Switch } from "../shared/Switch";
import PrototypeIcon from "./PrototypeIcon";
import { ProfileChip } from "./EquipePessoaCabecalho";
import { ETIQUETAS_NIVEL } from "./equipePessoaDados";
import { formatCargoLabel } from "./gestaoUsuariosUtils";
import { profileType } from "./equipePrototypeUtils";
import { menuParaFuncoes } from "../layout/navGrupos";

const I = ({ name, ...resto }) => (
  <PrototypeIcon name={name} size="s" {...resto} />
);

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// Botões da ficha: o que antes vinha das classes globais btn-s / btn-p / btn-g.
const BOTAO_SECUNDARIO =
  "inline-flex h-10 min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border border-slate-200 bg-white px-4 text-[13px] font-semibold leading-[1.45] text-slate-800 transition-[background-color,border-color,color,box-shadow,transform] duration-150 hover:border-app-accent hover:text-[#007F6B]";
const BOTAO_PRIMARIO =
  "inline-flex h-10 min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border border-app-accent bg-app-accent px-4 text-[13px] font-bold leading-[1.45] text-white transition-[background-color,border-color,color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-[#00977F] hover:bg-[#00977F] hover:shadow-[0_6px_16px_rgba(0,168,142,0.28)]";
const BOTAO_LEVE =
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[10px] border border-transparent bg-transparent text-[12.5px] font-bold leading-[1.45] text-[#007F6B] transition-[background-color,border-color,color,box-shadow,transform] duration-150 hover:bg-[#E6F6F2]";
const CHIP_ESTADO =
  "inline-flex items-center rounded-[999px] bg-slate-100 px-2 py-0.5 text-[11px] font-bold leading-[1.45] text-slate-500";
const CHIP_ATENDE =
  "inline-flex items-center rounded-[999px] bg-app-accent/[0.12] px-2 py-0.5 text-[11px] font-bold leading-[1.45] text-[#007F6B]";
const ICONE_MODULO =
  "grid size-8 shrink-0 place-items-center rounded-lg bg-app-accent/10 text-[#007F6B]";
const ICONE_DONO =
  "grid size-[30px] shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500";
const CARTAO = "rounded-[14px] border border-slate-200 bg-white p-4";
const TEXTO_AJUDA = "m-0 text-xs leading-[1.45] text-slate-500";
const TEXTO_ERRO = "text-xs font-semibold text-red-500";
const ETIQUETA_DIFF =
  "rounded-[999px] bg-amber-100 px-2 py-px text-[11px] font-bold leading-[1.45] text-amber-800";
const PILULA_DIFF =
  "inline-flex items-center gap-1 rounded-[999px] border border-slate-200 bg-white px-2 py-0.5 text-xs font-semibold leading-[1.45] text-slate-800";
// Etiqueta de nível (Só ver / Ver e editar / Tudo / Sem acesso / Personalizado).
const ETIQUETA_NIVEL =
  "whitespace-nowrap rounded-[999px] px-2 py-0.5 text-xs font-semibold leading-[1.45]";
const COR_NIVEL = {
  1: "bg-blue-100 text-blue-700",
  2: "bg-emerald-100 text-emerald-800",
  3: "bg-violet-100 text-violet-800",
  0: "bg-slate-100 text-slate-500",
  c: "bg-amber-100 text-amber-800",
};
const OPCAO_PERFIL =
  "flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left";
const CAIXA_FUNCAO =
  "grid size-[18px] shrink-0 cursor-pointer appearance-none place-content-center rounded-[5px] border-2 border-slate-300 bg-white after:block after:size-[10px] after:scale-0 after:bg-white after:content-[''] after:[clip-path:polygon(14%_44%,0_65%,50%_100%,100%_16%,80%_0,43%_62%)] checked:border-app-accent checked:bg-app-accent checked:after:scale-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent";

function CabecalhoCartao({ icone, titulo, subtitulo }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-app-accent/[0.12] text-[#007F6B]">
          <I name={icone} />
        </span>
        <div>
          <h4 className="m-0 text-[15px] font-normal">{titulo}</h4>
          <p className={TEXTO_AJUDA}>{subtitulo}</p>
        </div>
      </div>
    </div>
  );
}

// Caixa com o que a personalização mudou, módulo a módulo, em relação ao perfil base.
function DiffPopover({ diff, nomeBase, onEntrar, onSair }) {
  const blocos = Object.values(diff.porModulo);
  return (
    <div
      className="absolute left-0 top-[calc(100%+8px)] z-[70] flex w-[360px] max-w-[calc(100vw-30px)] flex-col rounded-[14px] border border-slate-200 bg-white text-left shadow-[0_16px_40px_rgba(15,23,42,0.18)]"
      role="dialog"
      aria-label="Diferenças aplicadas"
      onMouseEnter={onEntrar}
      onMouseLeave={onSair}
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-bold">Diferenças aplicadas</span>
        </div>
      </div>
      <div className="overflow-auto px-3.5 py-2.5">
        {nomeBase && (
          <p className={`${TEXTO_AJUDA} mt-0.5`}>Em relação a {nomeBase}</p>
        )}
        {blocos.map((b) => (
          <div key={b.chave} className="mb-2.5">
            <div className="mb-1 text-xs font-bold uppercase leading-[1.45] tracking-[0.03em] text-slate-500">
              {b.nome}
            </div>
            <ul className="grid gap-1">
              {b.adicionadas.map((p) => (
                <li
                  key={p.permissaoId}
                  className="flex items-center justify-between gap-2 text-[13px] leading-[1.45]"
                >
                  <span>{p.nome}</span>
                  <span className={`${ETIQUETA_DIFF} shrink-0`}>
                    + Adicionada
                  </span>
                </li>
              ))}
              {b.desmarcadas.map((p) => (
                <li
                  key={p.permissaoId}
                  className="flex items-center justify-between gap-2 text-[13px] leading-[1.45]"
                >
                  <span>{p.nome}</span>
                  <span className={`${ETIQUETA_DIFF} shrink-0`}>
                    - Desmarcada
                  </span>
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
  const rotuloTipo = (p) =>
    profileType(p) === "tpl" ? "modelo pronto" : "da clínica";

  const perfilOferecido = (p) => {
    const ativo = String(p.id) === String(draftPerfil) && !isPerfilCustomizado;
    const modelo = profileType(p) === "tpl";
    return (
      <button
        key={p.id}
        type="button"
        role="option"
        aria-selected={ativo}
        className={OPCAO_PERFIL}
        onClick={() => {
          handleSelectDraftPerfil(p.id);
          setProfileDropdownOpen(false);
        }}
      >
        <span className="min-w-0">
          <b className="block">{p.nome}</b>
          <small className="block text-slate-500">
            {p.descricao ||
              (modelo ? "Modelo do sistema" : "Perfil da clínica")}
          </small>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className={CHIP_ESTADO}>
            {modelo ? "Modelo pronto" : "Clínica"}
          </span>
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
        data-testid="acesso-dono-linha"
        className={`flex min-h-14 cursor-pointer items-center justify-between gap-3 border-b border-slate-100 px-3.5 py-2.5 last:border-b-0 ${agenda ? "hover:bg-[#F6FBFA] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-app-accent" : "hover:bg-[#F7FDFB]"}`}
        tabIndex={agenda ? 0 : undefined}
        onClick={agenda ? alternar : undefined}
        onKeyDown={
          agenda
            ? (e) => {
                if (
                  e.target === e.currentTarget &&
                  (e.key === "Enter" || e.key === " ")
                ) {
                  e.preventDefault();
                  alternar();
                }
              }
            : undefined
        }
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className={ICONE_DONO}>
            <I name={m.icon} />
          </span>
          <b>{m.name}</b>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className={`${ETIQUETA_NIVEL} ${COR_NIVEL[m.k]}`}>{m.t}</span>
          {agenda && (
            <button
              type="button"
              className={`${BOTAO_LEVE} p-1`}
              aria-label="Expandir configurações da agenda"
              aria-expanded={isAgendaRnfExpanded}
              onClick={(e) => {
                e.stopPropagation();
                setIsAgendaRnfExpanded(!isAgendaRnfExpanded);
              }}
            >
              <ChevronDown
                className={`text-slate-500 transition-transform duration-200${isAgendaRnfExpanded ? " rotate-180" : ""}`}
                size={16}
                aria-hidden="true"
              />
            </button>
          )}
        </span>
      </div>
    );
  };

  const interruptor = (campo, titulo, ajuda, marcado) => (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
      <span className="flex flex-col">
        <b>{titulo}</b>
        <small className="text-xs leading-[1.45] text-slate-500">{ajuda}</small>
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

  const rotuloPerfil = (
    <ProfileChip
      perfil={perfil}
      fallback={pessoa.perfilAcessoNome}
      temPerfil={Boolean(pessoa.perfilAcessoId)}
    />
  );
  const opcoesDeCargo = Array.from(roles, ({ id, nome }) => (
    <option key={id} value={id}>
      {formatCargoLabel(nome) || nome}
    </option>
  ));
  const podeEditarMatriz = canManageUsers && canEditPerfis;
  const alternarSeletor = () => setProfileDropdownOpen(!profileDropdownOpen);

  return (
    <div className="flex flex-col items-stretch gap-5 text-[14px] leading-[1.45] text-app-ink lg:flex-row lg:items-start">
      <div className="min-w-0 lg:flex-1">
        {saveError && !sujoAcesso && (
          <div className={`${TEXTO_ERRO} mb-2.5`} role="alert">
            {saveError}
          </div>
        )}
        <div
          data-testid="acesso-card"
          className={`${CARTAO} mb-3.5 ${entrada("agenda-delay-300")}`.trim()}
        >
          <CabecalhoCartao
            icone="ucog"
            titulo="Cargo na Clínica"
            subtitulo="Função e título profissional na equipe."
          />
          {canManageUsers && !owner ? (
            <div>
              <label
                htmlFor="pessoa-cargo"
                className="mb-1.5 block text-xs font-bold text-slate-500"
              >
                Função / Cargo
              </label>
              <div className="relative">
                <select
                  id="pessoa-cargo"
                  className="h-11 w-full appearance-none rounded-[10px] border border-slate-200 bg-white pl-3 pr-9 text-[14px] focus:border-app-accent focus:outline focus:outline-2 focus:outline-offset-1 focus:outline-app-accent/25"
                  value={draftRole}
                  onChange={(e) => setDraftRole(e.target.value)}
                  disabled={salvandoCargo}
                >
                  {opcoesDeCargo}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                  size={16}
                  aria-hidden="true"
                />
              </div>
              {isCargoDirty && (
                <button
                  type="button"
                  className={`${BOTAO_PRIMARIO} mt-2.5`}
                  disabled={salvandoCargo}
                  onClick={handleSalvarCargo}
                >
                  {salvandoCargo ? "Salvando…" : "Salvar cargo"}
                </button>
              )}
            </div>
          ) : (
            <div className="flex h-11 items-center rounded-[10px] border border-slate-200 bg-slate-50 px-3 font-semibold">
              {formatCargoLabel(pessoa.roleName) || "Sem cargo atribuído"}
            </div>
          )}
          <p className={`${TEXTO_AJUDA} mt-2`}>
            Só o nome da função e título profissional. Não altera as permissões
            de acesso do sistema.
          </p>
          {cargoSalvoSucesso && (
            <p
              role="status"
              className="m-0 mt-2 text-[13px] font-semibold text-app-accent-deep"
            >
              ✓ Cargo atualizado com sucesso!
            </p>
          )}
        </div>
        <div
          data-testid="acesso-card"
          className={`${CARTAO} my-3.5 ${entrada("agenda-delay-300")}`.trim()}
        >
          <CabecalhoCartao
            icone="shield"
            titulo="Perfil e Níveis de Acesso"
            subtitulo="Controla telas, permissões e ações autorizadas para este colaborador."
          />
          {owner ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3.5">
              <div className="mb-2 flex items-center justify-between gap-2.5">
                {rotuloPerfil}
                <span className="rounded-[999px] bg-slate-100 px-2.5 py-0.5 text-xs font-bold leading-[1.45] text-slate-500">
                  fixo
                </span>
              </div>
              <p className={`${TEXTO_AJUDA} mt-2`}>
                O dono da clínica sempre tem acesso a tudo.
              </p>
            </div>
          ) : canManageUsers ? (
            <div className="relative" ref={profileDropdownRef}>
              <label htmlFor="pessoa-perfil" className="sr-only">
                Perfil Base
              </label>
              <select
                id="pessoa-perfil"
                className="sr-only"
                value={draftPerfil || ""}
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
                  className={`${OPCAO_PERFIL} rounded-xl border border-dashed border-slate-300`}
                  aria-haspopup="listbox"
                  aria-expanded={profileDropdownOpen}
                  onClick={alternarSeletor}
                >
                  <span>
                    <b className="block">
                      Escolha um perfil para conferir o acesso desta pessoa
                    </b>
                    <small className="block text-slate-500">
                      Toque para selecionar um perfil de acesso da sua clínica
                    </small>
                  </span>
                  <span className={BOTAO_SECUNDARIO}>Selecionar perfil</span>
                </button>
              ) : (
                <div
                  role="region"
                  aria-label="Resumo do perfil de acesso"
                  aria-busy={loadingTemplate}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-[15px]">{draftPerfilObj.nome}</b>
                    <span className={CHIP_ESTADO}>
                      {draftProfileType === "cli"
                        ? "Perfil da sua Clínica"
                        : "Modelo pronto · protegido"}
                    </span>
                    {carregado && (
                      <span
                        className={
                          perfilSelecionadoAtendeAgenda
                            ? CHIP_ATENDE
                            : CHIP_ESTADO
                        }
                      >
                        {perfilSelecionadoAtendeAgenda
                          ? "Atende na agenda"
                          : "Não atende na agenda"}
                      </span>
                    )}
                    <button
                      type="button"
                      className={`${BOTAO_SECUNDARIO} ml-auto`}
                      aria-haspopup="listbox"
                      aria-expanded={profileDropdownOpen}
                      onClick={alternarSeletor}
                    >
                      Alterar perfil
                    </button>
                  </div>
                  <p className="m-0 mt-1.5 text-[13px] text-slate-500">
                    {draftPerfilObj.descricao ||
                      "Perfil personalizado da clínica."}
                  </p>
                  <p className={`${TEXTO_AJUDA} mt-1`}>
                    {draftProfileType === "cli"
                      ? "Perfil personalizado da clínica. Ao salvar, você poderá atualizar este perfil para toda a clínica ou criar um novo."
                      : "Protegido pelo sistema. Personalize criando uma cópia ao salvar."}
                  </p>
                  {permissionError && (
                    <div role="alert" className={`${TEXTO_ERRO} mt-1.5`}>
                      Não foi possível carregar as funções.
                    </div>
                  )}
                  {carregado && (
                    <p className="m-0 mt-1.5 text-[12.5px] leading-[1.45] text-slate-500">
                      {permissoesDoNivel.length} / {permissoes.length} funções
                      liberadas
                    </p>
                  )}
                </div>
              )}
              {profileDropdownOpen && (
                <div
                  className="absolute inset-x-0 top-[calc(100%+6px)] z-50 max-h-80 overflow-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-[0_16px_40px_rgba(15,23,42,0.16)]"
                  role="listbox"
                  aria-label="Perfis Disponíveis"
                >
                  <div className="mb-1.5 px-3.5 pt-2 text-xs font-bold leading-[1.45] text-slate-500">
                    {perfisOferecidos.length} opções
                  </div>
                  {perfisOferecidos.map(perfilOferecido)}
                </div>
              )}
            </div>
          ) : (
            rotuloPerfil
          )}
          {!owner && canManageUsers && isPerfilCustomizado && (
            <div className="mt-3.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-amber-100 text-amber-700">
                    <I name="sliders" />
                  </span>
                  <div>
                    <div className="text-xs font-bold leading-[1.45] text-amber-900">
                      Você está personalizando as permissões deste colaborador
                    </div>
                    <p className="m-0 mt-0.5 text-[11.5px] leading-[1.45] text-amber-800">
                      Modificações feitas com base em {draftPerfilObj?.nome}{" "}
                      poderão atualizar o perfil existente ou gerar um novo
                      perfil de acesso na clínica ao salvar.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="h-8 shrink-0 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold leading-[1.45] text-amber-800 hover:bg-amber-50 toque:min-h-[44px]"
                  title="Reverter todas as personalizações"
                  onClick={restaurarPerfilBase}
                >
                  Restaurar
                </button>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-amber-800">
                  Diferenças aplicadas:
                </span>
                {diffCalculado.adicionadas > 0 && (
                  <span className={PILULA_DIFF}>
                    +{diffCalculado.adicionadas} adicionadas
                  </span>
                )}
                {diffCalculado.desmarcadas > 0 && (
                  <span className={PILULA_DIFF}>
                    -{diffCalculado.desmarcadas} desmarcadas
                  </span>
                )}
                <span
                  className="relative"
                  onMouseEnter={abrirDiffPopover}
                  onMouseLeave={fecharDiffPopover}
                >
                  <button
                    type="button"
                    className={`inline-flex items-center gap-1 rounded-[999px] border border-blue-200 px-2 py-0.5 hover:bg-blue-100 ${showDiffPopover ? "bg-blue-100" : "bg-blue-50"}`}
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
          <div className="mt-4">
            {owner ? (
              permissionUnavailable ? (
                permissionState
              ) : (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {modules.map((m) => (
                    <Fragment key={m.key}>
                      {linhaDoDono(m)}
                      {m.key === "agenda" && isAgendaRnfExpanded && (
                        <div
                          key="opcoes-agenda"
                          className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white"
                          role="group"
                          aria-label="Opções da agenda"
                        >
                          {interruptor(
                            "apareceNaAgenda",
                            "Aparecer na agenda",
                            "Receber agendamentos e definir horários de atendimento.",
                            Boolean(pessoa.apareceNaAgenda),
                          )}
                          {interruptor(
                            "agendaMultiVer",
                            "Ver múltiplas agendas",
                            "Consultar as agendas dos outros profissionais da clínica.",
                            Boolean(agendaMultiVer),
                          )}
                        </div>
                      )}
                    </Fragment>
                  ))}
                </div>
              )
            ) : (
              <>
                <h5 className="m-0 text-sm font-bold leading-[1.45]">
                  O que este perfil pode fazer
                </h5>
                <p className={`${TEXTO_AJUDA} mt-1.5`}>
                  <b>Ações rápidas:</b> escolha um nível para cada área. Se
                  precisar de algo no meio do caminho, escolha as funções uma a
                  uma.
                </p>
                {permissionUnavailable ? (
                  permissionState
                ) : (
                  <div
                    role="group"
                    aria-label="Módulos do perfil"
                    className="mt-3"
                  >
                    {matrixModules.map((m) => (
                      <ModuloDaMatriz
                        key={m.key}
                        m={m}
                        diff={diffCalculado.porModulo[m.key]}
                        aberto={Boolean(abertosAcesso[m.key])}
                        podeEditarMatriz={podeEditarMatriz}
                        owner={owner}
                        pessoa={pessoa}
                        perfil={perfil}
                        canEditPerfis={canEditPerfis}
                        canManageUsers={canManageUsers}
                        onEditarPerfil={onEditarPerfil}
                        permissoesDoNivel={permissoesDoNivel}
                        aplicarAcessoEmLote={aplicarAcessoEmLote}
                        alternarModuloAberto={alternarModuloAberto}
                        togglePermissao={togglePermissao}
                      />
                    ))}
                  </div>
                )}
              </>
            )}
            {agendaOptionError && (
              <div className={`${TEXTO_ERRO} mt-2`} role="alert">
                {agendaOptionError}
              </div>
            )}
          </div>
        </div>
      </div>
      <MenuDaPessoa
        first={first}
        permissionUnavailable={permissionUnavailable}
        permissoes={permissoes}
        effectiveIds={effectiveIds}
      />
    </div>
  );
}

// Uma linha da matriz: nível por módulo (botões), contagem, expansão das funções uma a uma.
function ModuloDaMatriz({
  m,
  diff,
  aberto,
  podeEditarMatriz,
  owner,
  pessoa,
  perfil,
  canEditPerfis,
  canManageUsers,
  onEditarPerfil,
  permissoesDoNivel,
  aplicarAcessoEmLote,
  alternarModuloAberto,
  togglePermissao,
}) {
  const marcadas = m.selected.length;
  const situacao =
    marcadas === 0 ? "Sem acesso" : marcadas === m.tot ? "Completo" : "Parcial";
  const nDiff = diff ? diff.adicionadas.length + diff.desmarcadas.length : 0;
  const resumo =
    m.k === "c"
      ? m.t
      : m.k === "0"
        ? "Nada liberado"
        : `${marcadas} de ${m.tot} funções`;
  const niveis = m.editing.length ? [1, 2, 3, 0] : [1, 3, 0];
  const resumoDiff = [
    diff?.adicionadas.length ? `+${diff.adicionadas.length}` : "",
    diff?.desmarcadas.length ? `-${diff.desmarcadas.length}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      data-testid="acesso-modulo"
      className={`mb-2.5 rounded-xl border bg-white p-3 ${diff ? "border-amber-500 shadow-[inset_3px_0_0_0_#f59e0b]" : "border-slate-200"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={ICONE_MODULO}>
            <I name={m.icon} />
          </span>
          <div className="min-w-0">
            <b className="block">
              {m.name}
              {diff && (
                <span
                  data-testid="acesso-modulo-diff"
                  className={`${ETIQUETA_DIFF} ml-2`}
                  title={`${plural(nDiff, "modificação", "modificações")} neste módulo`}
                >
                  {resumoDiff}
                </span>
              )}
            </b>
            <span className="block truncate text-xs leading-[1.45] text-slate-500">
              {m.description}
            </span>
          </div>
        </div>
        {!podeEditarMatriz && (
          <span className={`${ETIQUETA_NIVEL} ${COR_NIVEL[m.k]}`}>{m.t}</span>
        )}
        {!owner && podeEditarMatriz && (
          <div
            className="flex overflow-hidden rounded-[10px] border border-slate-200 bg-white max-sm:grid max-sm:w-full max-sm:grid-cols-2"
            role="group"
            aria-label={`Nível em ${m.name}`}
          >
            {niveis.map((n) => {
              const atual = m.k === String(n);
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={atual}
                  className={`h-10 border-slate-200 px-3.5 text-[13px] font-semibold leading-[1.45] [&:nth-child(even)]:border-l [&:nth-child(n+3)]:border-t sm:border-l sm:first:border-l-0 sm:[&:nth-child(n+3)]:border-t-0 ${atual ? "bg-app-accent text-white" : "bg-white text-slate-800"}`}
                  onClick={() => aplicarAcessoEmLote(String(n), m)}
                >
                  {ETIQUETAS_NIVEL[n]}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="mt-2 flex min-h-8 flex-wrap items-center justify-between gap-2">
        <span
          className={`text-[12.5px] leading-[1.45] ${m.k === "c" ? "font-semibold text-amber-700" : "text-slate-500"}`}
        >
          {resumo}
        </span>
        {m.tot > 0 && (
          <button
            type="button"
            className="min-h-8 rounded-lg border-0 bg-transparent px-2 py-1 text-[12.5px] font-semibold leading-[1.45] text-[#007F6B] hover:bg-app-accent/10"
            aria-expanded={aberto}
            aria-label={`${m.name} ${marcadas}/${m.tot} liberadas ${situacao}`}
            onClick={() => alternarModuloAberto(m.key)}
          >
            {aberto ? "Esconder funções" : "Escolher funções uma a uma"}
          </button>
        )}
      </div>
      {m.key === "agenda" && !owner && pessoa.perfilAcessoId && (
        <span
          data-testid="acesso-agenda-perfil"
          className="text-xs leading-[1.45] text-slate-500"
        >
          As opções de agenda vêm do perfil{" "}
          <b>{perfil?.nome || pessoa.perfilAcessoNome || "atual"}</b>.
          {canEditPerfis && onEditarPerfil && (
            <button
              type="button"
              className={`${BOTAO_LEVE} h-[34px] min-h-[34px] shrink-0 px-2.5`}
              onClick={() => onEditarPerfil(pessoa.perfilAcessoId)}
            >
              Mudar no perfil
            </button>
          )}
        </span>
      )}
      {aberto && (
        <div
          className="mt-2.5 grid grid-cols-1 gap-x-2.5 gap-y-1.5 sm:grid-cols-2"
          role="group"
          aria-label={`Funções de ${m.name}`}
        >
          {m.permissions.map((p) => {
            const marcada = permissoesDoNivel.includes(p.permissaoId);
            const adicionada = Boolean(
              diff?.adicionadas.some((x) => x.permissaoId === p.permissaoId),
            );
            const desmarcada = Boolean(
              diff?.desmarcadas.some((x) => x.permissaoId === p.permissaoId),
            );
            return (
              <label
                key={p.permissaoId}
                className={`flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold leading-[1.45] ${marcada ? "border-app-accent/50 bg-app-accent/[0.06]" : "border-slate-200 bg-white"}`}
              >
                <input
                  type="checkbox"
                  className={CAIXA_FUNCAO}
                  checked={marcada}
                  onChange={() => togglePermissao(p.permissaoId, m)}
                  disabled={owner || !canManageUsers || !canEditPerfis}
                />
                <span className="min-w-0 flex-1">{p.nome}</span>
                {adicionada && (
                  <span className={ETIQUETA_DIFF} aria-hidden="true">
                    + Adicionada
                  </span>
                )}
                {desmarcada && (
                  <span className={ETIQUETA_DIFF}>- Desmarcada</span>
                )}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Lateral: o menu que a pessoa enxerga ao entrar, a partir das funções efetivas.
function MenuDaPessoa({
  first,
  permissionUnavailable,
  permissoes,
  effectiveIds,
}) {
  const itens = menuParaFuncoes(
    (permissoes || [])
      .filter((c) => effectiveIds.includes(c.permissaoId))
      .map((c) => c.codigo),
  ).flatMap((g) => g.itens);
  return (
    <aside
      className={`${CARTAO} w-full lg:sticky lg:top-5 lg:w-80 lg:shrink-0`}
      aria-label={`O menu de ${first}`}
    >
      <h3 className="m-0 text-[15px] font-normal">O menu de {first}</h3>
      <p className="mb-2 mt-1 text-xs leading-[1.45] text-slate-500">
        É o que aparece para a pessoa ao entrar.
      </p>
      {permissionUnavailable ? (
        <p className={TEXTO_AJUDA}>Disponível quando as funções carregarem.</p>
      ) : (
        <ul className="m-0 grid list-none gap-1.5 p-0">
          {itens.map((it) => (
            <li key={it.view} className="flex items-center gap-2 text-[13px]">
              <it.icon size={16} className="shrink-0" aria-hidden="true" />
              {it.label}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

/**
 * Barra flutuante "Salvar acesso" (portal no body). Props: tab, sujoAcesso, previa, pessoa,
 * acesso, canEditPerfis.
 */
export function BarraSalvarAcesso({
  tab,
  sujoAcesso,
  previa,
  pessoa,
  acesso,
  canEditPerfis,
}) {
  const {
    contagemAcesso,
    diffCalculado,
    saveError,
    saving,
    descartarAcesso,
    isPerfilCustomizado,
    handleSalvarAcessoClick,
  } = acesso;
  return (
    <>
      {tab === "acesso" &&
        sujoAcesso &&
        !(previa.ativa && previa.pessoaId === pessoa.id) &&
        createPortal(
          <div
            className="fixed bottom-0 max-md:bottom-16 left-[var(--sidebar-w,220px)] right-0 z-40 flex items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-2.5 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] md:px-6 md:py-3 lg:px-8"
            role="region"
            aria-label="Salvar acesso"
          >
            <span className="min-w-0 flex-1">
              <b>{contagemAcesso}</b>{" "}
              {contagemAcesso === 1
                ? "alteração não salva"
                : "alterações não salvas"}
              {diffCalculado.total > 0 &&
                ` · ${diffCalculado.adicionadas} a mais · ${diffCalculado.desmarcadas} a menos`}
              {saveError && (
                <span className={`${TEXTO_ERRO} block`} role="alert">
                  {saveError}
                </span>
              )}
            </span>
            <button
              type="button"
              className="shrink-0 toque:min-h-[44px]"
              disabled={saving}
              onClick={descartarAcesso}
            >
              Descartar
            </button>
            <button
              type="button"
              onClick={handleSalvarAcessoClick}
              className="shrink-0 toque:min-h-[44px]"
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
