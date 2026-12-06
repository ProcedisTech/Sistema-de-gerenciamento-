import { ChevronDown, Settings } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { ConfigDetailView } from "./ConfigDetailView";
import { ConfigHub } from "./ConfigHub";
import {
  CATEGORY_DEFS,
  categoriaDaSecao,
  filterCategoryItems,
  getVisibleGroups,
} from "./configHubDefs";

/**
 * Flags de acesso por seção (vindas de usePapel via AppRefactored):
 * canSeeAnamnese (N3+), canSeeProcedimentos e canSeeTermos (N4+),
 * canSeePerfil (N4+), canSeeClinica, canSeeAgendaConfig e canSeeEquipe (N5+).
 * `configSection` é a seção aberta e `irParaSecao(id | null)` navega.
 */
export function ConfiguracoesView({
  canSeeAgendaConfig = false,
  canSeeAnamnese = false,
  canSeeClinica = false,
  canSeeEquipe = false,
  canSeePerfil = true,
  canSeeProcedimentos = false,
  canSeeTermos = false,
  configSection,
  irParaSecao,
  onClinicaAtualizada,
  onDirtyFichaChange,
  onDirtyHorariosChange,
  onDisponibilidadeInvalidate,
  onEquipeInvalidate,
  onNavigateAgenda,
  onPacientesCatalogRefresh,
  onPerfilAtualizado,
  onSelectPatient,
}) {
  const sectionGuardRef = useRef(null);

  const flags = {
    canSeeAgendaConfig,
    canSeeAnamnese,
    canSeeClinica,
    canSeeEquipe,
    canSeePerfil,
    canSeeProcedimentos,
    canSeeTermos,
  };

  // Categoria ativa: null = hub. Começa no detalhe quando vem deep-link do pai.
  const [activeCategory, setActiveCategory] = useState(
    () => categoriaDaSecao(configSection)?.key ?? null,
  );

  // Deep-link depois da montagem: acompanha a seção que o pai mandou.
  const [secaoSincronizada, setSecaoSincronizada] = useState(configSection);
  if (configSection !== secaoSincronizada) {
    setSecaoSincronizada(configSection);
    const destino = configSection ? categoriaDaSecao(configSection) : null;
    if (destino) setActiveCategory(destino.key);
  }
  const displayCategory = configSection == null ? null : activeCategory;

  const mobileGroups = useMemo(
    () =>
      // Mesmo agrupamento do menu lateral: Minhas / Clínica / Atendimento.
      getVisibleGroups(flags).map(({ key, shortLabel, items }) => ({
        key,
        label: shortLabel,
        items,
      })),
    // flags é recriado a cada render; as sete flags resumem o que importa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      canSeeAgendaConfig,
      canSeeAnamnese,
      canSeeClinica,
      canSeeEquipe,
      canSeePerfil,
      canSeeProcedimentos,
      canSeeTermos,
    ],
  );

  const handleSelectCategory = (categoryKey) => {
    setActiveCategory(categoryKey);
    const catDef = CATEGORY_DEFS.find((c) => c.key === categoryKey);
    if (!catDef) return;
    const visibleItems = filterCategoryItems(catDef, flags);
    const jaNaSecao = visibleItems.some((i) => i.id === configSection);
    if (!jaNaSecao && visibleItems.length > 0) irParaSecao(visibleItems[0].id);
  };
  const handleBackToHub = () => irParaSecao(null);
  const aoEscolherNoDropdown = (id) => {
    if (sectionGuardRef.current) sectionGuardRef.current(id);
    else irParaSecao(id);
  };

  // Subtítulo acompanha o card da seção aberta (o menu permite pular entre cards).
  const subtitulo = displayCategory
    ? ((
        categoriaDaSecao(configSection) ??
        CATEGORY_DEFS.find((c) => c.key === displayCategory)
      )?.description ?? "Configurações")
    : "Selecione uma área para configurar";

  const classeDoConteudo = [
    "flex min-h-0 flex-1 flex-col",
    displayCategory === null ? "" : "animate-config-fade-in",
  ].join(" ");

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <CabecalhoConfig subtitulo={subtitulo} />

      {displayCategory && (
        <MobileSectionDropdown
          activeSection={configSection}
          groups={mobileGroups}
          onSelectSection={aoEscolherNoDropdown}
        />
      )}

      {/* key estável: só remonta na ida/volta do hub; pular de card pelo menu não pisca nem perde a rolagem */}
      <div
        key={displayCategory === null ? "hub" : "detalhe"}
        className={classeDoConteudo}
      >
        {displayCategory === null ? (
          <ConfigHub {...flags} onSelectCategory={handleSelectCategory} />
        ) : (
          <ConfigDetailView
            {...flags}
            categoryKey={displayCategory}
            configSection={configSection}
            irParaSecao={irParaSecao}
            onBackToHub={handleBackToHub}
            onClinicaAtualizada={onClinicaAtualizada}
            onDirtyFichaChange={onDirtyFichaChange}
            onDirtyHorariosChange={onDirtyHorariosChange}
            onDisponibilidadeInvalidate={onDisponibilidadeInvalidate}
            onEquipeInvalidate={onEquipeInvalidate}
            onNavigateAgenda={onNavigateAgenda}
            onPacientesCatalogRefresh={onPacientesCatalogRefresh}
            onPerfilAtualizado={onPerfilAtualizado}
            onSelectPatient={onSelectPatient}
            sectionGuardRef={sectionGuardRef}
          />
        )}
      </div>
    </div>
  );
}

function CabecalhoConfig({ subtitulo }) {
  return (
    <div className="mb-5 flex items-start gap-3 border-b border-[#e2e8f0] pb-4 md:mb-6 md:pb-5">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e2e8f0] bg-[#f8fafc] text-[#64748b] lg:hidden">
        <Settings aria-hidden className="h-5 w-5" strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-[18px] font-bold leading-tight text-[#0f172a] sm:text-[21px] md:text-[22px] lg:sr-only">
          Configurações
        </h2>
        <p className="text-[12px] font-medium leading-tight text-[#64748b] sm:text-[13px] lg:text-[14px]">
          {subtitulo}
        </p>
      </div>
    </div>
  );
}

function OpcaoDaSecao({ item, marcado, aoEscolher }) {
  const Icone = item.icon;
  const classe = [
    "flex min-h-11 w-full items-center gap-2.5 px-4 py-2.5 text-left",
    marcado
      ? "bg-[#f0fdf9] text-[13px] font-semibold text-[#0f766e]"
      : "text-[13px] font-medium text-[#475569] hover:bg-[#f8fafc]",
  ].join(" ");
  return (
    <button
      aria-selected={marcado}
      className={classe}
      onClick={() => aoEscolher(item.id)}
      role="option"
      type="button"
    >
      <Icone
        aria-hidden
        className={`h-4 w-4 shrink-0 ${marcado ? "text-[#00a88e]" : "text-[#94a3b8]"}`}
      />
      <span className="truncate">{item.label}</span>
    </button>
  );
}

// Exclusivo do mobile da ConfiguracoesView; não vale extrair.
function MobileSectionDropdown(props) {
  const { activeSection, groups, onSelectSection } = props;
  const [listaAberta, setListaAberta] = useState(false);
  const itemAtivo = groups
    .flatMap((grupo) => grupo.items)
    .find((item) => item.id === activeSection);
  const IconeAtivo = itemAtivo?.icon ?? Settings;
  const rotulo = itemAtivo?.label ?? "Selecionar seção";
  const fechar = () => setListaAberta(false);
  const escolher = (id) => {
    fechar();
    onSelectSection(id);
  };

  return (
    <div className="relative mb-4 lg:hidden">
      <button
        aria-expanded={listaAberta}
        aria-haspopup="listbox"
        className="flex min-h-12 w-full items-center gap-2.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-3 text-left shadow-sm hover:border-[#00a88e]/30"
        onClick={() => setListaAberta((aberta) => !aberta)}
        type="button"
      >
        <IconeAtivo
          aria-hidden
          className={`h-4 w-4 shrink-0 ${itemAtivo ? "text-[#00a88e]" : "text-[#64748b]"}`}
        />
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#0f172a]">
          {rotulo}
        </span>
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 shrink-0 text-[#64748b] transition-transform ${listaAberta ? "rotate-180" : ""}`}
        />
      </button>

      {listaAberta && (
        <>
          <button
            aria-label="Fechar seletor de seção"
            className="fixed inset-0 z-20 cursor-default bg-transparent"
            onClick={fechar}
            type="button"
          />
          <div
            aria-label="Seções de configuração"
            className="absolute inset-x-0 z-30 mt-1 max-h-[60dvh] overflow-y-auto rounded-xl border border-[#e2e8f0] bg-white shadow-lg"
            role="listbox"
          >
            {groups.map((grupo, indice) => (
              <div
                className={indice > 0 ? "border-t border-[#e2e8f0]" : undefined}
                key={grupo.key}
              >
                <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.08em] text-[#94a3b8]">
                  {grupo.label}
                </p>
                {grupo.items.map((item) => (
                  <OpcaoDaSecao
                    aoEscolher={escolher}
                    item={item}
                    key={String(item.id)}
                    marcado={item.id === activeSection}
                  />
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
