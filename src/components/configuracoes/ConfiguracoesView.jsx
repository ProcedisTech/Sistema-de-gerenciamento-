import { useMemo, useRef, useState } from 'react';
import { Settings, ChevronDown } from 'lucide-react';
import { ConfigHub } from './ConfigHub';
import { getVisibleCategories, CATEGORY_DEFS, filterCategoryItems } from './configHubDefs';
import { ConfigDetailView } from './ConfigDetailView';

/**
 * Flags granulares de acesso por seção (vindas de usePapel via AppRefactored).
 *
 * @param {object} props
 * @param {boolean} [props.canSeeAnamnese]       — N3+: categorias, perguntas, fichas
 * @param {boolean} [props.canSeeProcedimentos]  — N4+: procedimentos + termos
 * @param {boolean} [props.canSeeTermos]         — N4+
 * @param {boolean} [props.canSeePerfil]         — N4+: perfil profissional
 * @param {boolean} [props.canSeeClinica]        — N5+: dados da clínica
 * @param {boolean} [props.canSeeAgendaConfig]   — N5+: horários, feriados, templates
 * @param {boolean} [props.canSeeEquipe]         — N5+: pacientes inativados
 * @param {string}  props.configSection
 * @param {(s: string | null) => void} props.irParaSecao
 * @param {(nome: string, logoUrl?: string) => void} [props.onClinicaAtualizada]
 * @param {(data: { nomeCompleto?: string, apelido?: string, fotoUrl?: string }) => void} [props.onPerfilAtualizado]
 * @param {() => void} [props.onPacientesCatalogRefresh]
 * @param {(opts?: { roleUserId?: string, scope?: 'all' | 'role' }) => void | Promise<void>} [props.onDisponibilidadeInvalidate]
 * @param {(isDirty: boolean) => void} [props.onDirtyHorariosChange]
 * @param {(isDirty: boolean) => void} [props.onDirtyFichaChange]
 */
export function ConfiguracoesView({
  canSeeAnamnese = false,
  canSeeProcedimentos = false,
  canSeeTermos = false,
  canSeePerfil = true,
  canSeeClinica = false,
  canSeeAgendaConfig = false,
  canSeeEquipe = false,
  onClinicaAtualizada,
  onPerfilAtualizado,
  onNavigateAgenda,
  onSelectPatient,
  onEquipeInvalidate,
  onPacientesCatalogRefresh,
  onDisponibilidadeInvalidate,
  onDirtyHorariosChange,
  onDirtyFichaChange,
  configSection,
  irParaSecao,
}) {
  const sectionGuardRef = useRef(null);

  const flags = { canSeeAnamnese, canSeeProcedimentos, canSeeTermos, canSeePerfil, canSeeClinica, canSeeAgendaConfig, canSeeEquipe };

  // Categoria ativa: null = hub. Inicializa em detalhe se vier um deep-link (configSection não-null do pai).
  const [activeCategory, setActiveCategory] = useState(() => {
    if (!configSection) return null;
    // Encontra a categoria pelo configSection recebido
    const found = CATEGORY_DEFS.find((cat) =>
      cat.items.some((item) => item.id === configSection)
    );
    return found?.key ?? null;
  });

  const [secaoSincronizada, setSecaoSincronizada] = useState(configSection);
  if (configSection !== secaoSincronizada) {
    setSecaoSincronizada(configSection);
    if (configSection) {
      const categoriaDaSecao = CATEGORY_DEFS.find((cat) =>
        cat.items.some((item) => item.id === configSection),
      );
      if (categoriaDaSecao) setActiveCategory(categoriaDaSecao.key);
    }
  }

  const displayCategory = configSection == null ? null : activeCategory;

  // Grupos para o mobile dropdown — mantém compatibilidade com MobileSectionDropdown
  const mobileGroups = useMemo(() => {
    const f = {
      canSeeAnamnese,
      canSeeProcedimentos,
      canSeeTermos,
      canSeePerfil,
      canSeeClinica,
      canSeeAgendaConfig,
      canSeeEquipe,
    };
    return getVisibleCategories(f).map((cat) => ({
      key: cat.key,
      label: cat.label,
      items: cat.visibleItems,
    }));
  }, [canSeeAnamnese, canSeeProcedimentos, canSeeTermos, canSeePerfil, canSeeClinica, canSeeAgendaConfig, canSeeEquipe]);
  const handleSelectCategory = (categoryKey) => {
    setActiveCategory(categoryKey);
    // Ao entrar em uma categoria, garantir que a seção ativa seja um item visível
    const catDef = CATEGORY_DEFS.find((c) => c.key === categoryKey);
    if (catDef) {
      const visibleItems = filterCategoryItems(catDef, flags);
      const alreadyInCategory = visibleItems.some((i) => i.id === configSection);
      if (!alreadyInCategory && visibleItems.length > 0) {
        irParaSecao(visibleItems[0].id);
      }
    }
  };
  const handleBackToHub = () => {
    irParaSecao(null);
  };
  // Label da seção ativa para o subtítulo no header (hub ou detalhe)
  const headerSubtitle = displayCategory
    ? CATEGORY_DEFS.find((c) => c.key === displayCategory)?.description ?? 'Configurações'
    : 'Selecione uma área para configurar';

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      {/* Header */}
      <div className="mb-5 flex items-start gap-3 border-b border-[#e2e8f0] pb-4 md:mb-6 md:pb-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e2e8f0] bg-[#f8fafc] text-[#64748b] lg:hidden">
          <Settings className="h-5 w-5" strokeWidth={2} aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-[18px] font-bold leading-tight text-[#0f172a] sm:text-[21px] md:text-[22px] lg:sr-only">
            Configurações
          </h2>
          <p className="text-[12px] font-medium leading-tight text-[#64748b] sm:text-[13px] lg:text-[14px]">
            {headerSubtitle}
          </p>
        </div>
      </div>

      {/* Mobile: dropdown flat quando em detalhe; sem dropdown no hub */}
      {displayCategory && (
        <MobileSectionDropdown
          groups={mobileGroups}
          activeSection={configSection}
          onSelectSection={(id) => {
            if (sectionGuardRef.current) sectionGuardRef.current(id);
            else irParaSecao(id);
          }}
        />
      )}

      {/* Conteúdo — detalhe anima com fade no wrapper; no hub a entrada fica por conta do stagger dos cards */}
      <div
        key={displayCategory ?? 'hub'}
        className={`flex min-h-0 flex-1 flex-col ${displayCategory === null ? '' : 'animate-config-fade-in'}`}
      >
        {displayCategory === null ? (
          <ConfigHub
            canSeeAnamnese={canSeeAnamnese}
            canSeeProcedimentos={canSeeProcedimentos}
            canSeeTermos={canSeeTermos}
            canSeePerfil={canSeePerfil}
            canSeeClinica={canSeeClinica}
            canSeeAgendaConfig={canSeeAgendaConfig}
            canSeeEquipe={canSeeEquipe}
            onSelectCategory={handleSelectCategory}
          />
        ) : (
          <ConfigDetailView
            categoryKey={displayCategory}
            configSection={configSection}
            irParaSecao={irParaSecao}
            onBackToHub={handleBackToHub}
            canSeeAnamnese={canSeeAnamnese}
            canSeeProcedimentos={canSeeProcedimentos}
            canSeeTermos={canSeeTermos}
            canSeePerfil={canSeePerfil}
            canSeeClinica={canSeeClinica}
            canSeeAgendaConfig={canSeeAgendaConfig}
            canSeeEquipe={canSeeEquipe}
            onClinicaAtualizada={onClinicaAtualizada}
            onPerfilAtualizado={onPerfilAtualizado}
            onPacientesCatalogRefresh={onPacientesCatalogRefresh}
            onDisponibilidadeInvalidate={onDisponibilidadeInvalidate}
            onDirtyHorariosChange={onDirtyHorariosChange}
            onDirtyFichaChange={onDirtyFichaChange}
            onNavigateAgenda={onNavigateAgenda}
            onSelectPatient={onSelectPatient}
            onEquipeInvalidate={onEquipeInvalidate}
            sectionGuardRef={sectionGuardRef}
          />
        )}
      </div>
    </div>
  );
}

// Mantido aqui pois é exclusivo de ConfiguracoesView (mobile) e não vale extrair.
function MobileSectionDropdown({ groups, activeSection, onSelectSection }) {
  const [listaAberta, setListaAberta] = useState(false);
  const itemAtivo = groups
    .flatMap((grupo) => grupo.items)
    .find((item) => item.id === activeSection);
  const IconeAtivo = itemAtivo?.icon ?? Settings;
  const rotulo = itemAtivo?.label ?? 'Selecionar seção';

  const escolher = (id) => {
    setListaAberta(false);
    onSelectSection(id);
  };

  return (
    <div className="relative mb-4 md:hidden">
      <button
        type="button"
        aria-expanded={listaAberta}
        aria-haspopup="listbox"
        onClick={() => setListaAberta((aberta) => !aberta)}
        className="flex min-h-12 w-full items-center gap-2.5 rounded-xl border border-[#e2e8f0] bg-white px-4 py-3 text-left shadow-sm hover:border-[#00a88e]/30"
      >
        <IconeAtivo
          className={`h-4 w-4 shrink-0 ${itemAtivo ? 'text-[#00a88e]' : 'text-[#64748b]'}`}
          aria-hidden
        />
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#0f172a]">
          {rotulo}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#64748b] transition-transform ${listaAberta ? 'rotate-180' : ''}`}
          aria-hidden
        />
      </button>
      {listaAberta && (
        <>
          <button
            type="button"
            aria-label="Fechar seletor de seção"
            className="fixed inset-0 z-20 cursor-default bg-transparent"
            onClick={() => setListaAberta(false)}
          />
          <div
            role="listbox"
            aria-label="Seções de configuração"
            className="absolute inset-x-0 z-30 mt-1 max-h-[60dvh] overflow-y-auto rounded-xl border border-[#e2e8f0] bg-white shadow-lg"
          >
            {groups.map((grupo, indice) => (
              <div
                key={grupo.key}
                className={indice > 0 ? 'border-t border-[#e2e8f0]' : undefined}
              >
                <p className="px-4 pb-1 pt-3 text-[10px] font-bold uppercase tracking-[0.08em] text-[#94a3b8]">
                  {grupo.label}
                </p>
                {grupo.items.map((item) => {
                  const marcado = item.id === activeSection;
                  const IconeItem = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={marcado}
                      onClick={() => escolher(item.id)}
                      className={`flex min-h-11 w-full items-center gap-2.5 px-4 py-2.5 text-left ${
                        marcado
                          ? 'bg-[#f0fdf9] text-[13px] font-semibold text-[#0f766e]'
                          : 'text-[13px] font-medium text-[#475569] hover:bg-[#f8fafc]'
                      }`}
                    >
                      <IconeItem
                        className={`h-4 w-4 shrink-0 ${marcado ? 'text-[#00a88e]' : 'text-[#94a3b8]'}`}
                        aria-hidden
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
