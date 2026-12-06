import React, { useEffect, useState } from 'react';
import { ConfigCategoryCard } from './ConfigCategoryCard';
import { getVisibleGroups } from './configHubDefs';
import { clinicaApi, termosApi } from '../../services/api';

/**
 * Hub de Configurações — landing com os cards separados em três grupos
 * (Minhas, Clínica, Atendimento). Só exibe categorias em que o usuário tem
 * ao menos 1 item visível; grupo sem categoria visível some.
 */
export function ConfigHub({
  canSeeAnamnese,
  canSeeProcedimentos,
  canSeeTermos,
  canSeePerfil,
  canSeeClinica,
  canSeeAgendaConfig,
  canSeeEquipe,
  onSelectCategory,
}) {
  const flags = { canSeeAnamnese, canSeeProcedimentos, canSeeTermos, canSeePerfil, canSeeClinica, canSeeAgendaConfig, canSeeEquipe };
  const visibleGroups = getVisibleGroups(flags);
  const [pendencias, setPendencias] = useState({ termos: false, fichas: false });

  useEffect(() => {
    let cancelled = false;
    Promise.all([termosApi.list().catch(() => []), clinicaApi.buscar().catch(() => null)]).then(
      ([termosRaw, clinica]) => {
        if (cancelled) return;
        const list = Array.isArray(termosRaw) ? termosRaw : termosRaw?.content ?? [];
        const ativos = list.filter((t) => t && t.ativo !== false);
        setPendencias({
          termos: ativos.length === 0,
          fichas: !clinica?.anamnesePadraoId,
        });
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Atraso de entrada contínuo entre grupos (o stagger não reinicia a cada grupo).
  let ordem = 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-7">
      {visibleGroups.map((grupo) => (
        <section aria-labelledby={`config-grupo-${grupo.key}`} data-grupo={grupo.key} key={grupo.key}>
          <h3 className="mb-1 text-[15px] font-bold text-[#0f172a]" id={`config-grupo-${grupo.key}`}>
            {grupo.label}
          </h3>
          <p className="mb-3 text-[12px] text-[#64748b]">{grupo.description}</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {grupo.categories.map((cat) => (
              <ConfigCategoryCard
                key={cat.key}
                icon={cat.icon}
                color={cat.color}
                label={cat.label}
                description={cat.description}
                itemCount={cat.visibleItems.length}
                badge={
                  (cat.key === 'termos-assinatura' && pendencias.termos) ||
                  (cat.key === 'anamnese' && pendencias.fichas)
                    ? 'Pendente'
                    : null
                }
                onClick={() => onSelectCategory(cat.key)}
                entranceDelayMs={ordem++ * 60}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
