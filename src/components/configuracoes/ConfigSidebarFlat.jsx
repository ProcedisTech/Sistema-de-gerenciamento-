import React from 'react';

/**
 * Sidebar flat (sem accordion) para a visão de detalhe do Settings Hub.
 * Lista TODOS os itens visíveis ao usuário, com título por grupo (Minhas, Clínica, Atendimento),
 * para pular de qualquer configuração para qualquer outra sem voltar ao hub.
 *
 * @param {object} props
 * @param {Array<{ key: string, shortLabel: string, items: Array<{ id: string, label: string, icon: React.ElementType, subtitle?: string }> }>} props.groups
 * @param {string} props.activeSection   — configSection ativo
 * @param {(id: string) => void} props.onSelect
 */
export function ConfigSidebarFlat({ groups, activeSection, onSelect }) {
  const comItens = (groups ?? []).filter((grupo) => grupo.items?.length > 0);
  if (comItens.length === 0) return null;

  return (
    <aside
      aria-label="Seções de configuração"
      className="hidden h-full w-[220px] shrink-0 flex-col overflow-y-auto overflow-x-hidden border-b border-[#e2e8f0] bg-[#f8fafc] px-2 py-2 md:flex md:border-b-0 md:border-r"
    >
      {comItens.map((grupo, indice) => (
        <div key={grupo.key}>
          <p className={`px-3 pb-1 ${indice > 0 ? 'pt-4' : 'pt-2'} text-[10px] font-bold uppercase tracking-[0.08em] text-[#94a3b8]`}>
            {grupo.shortLabel}
          </p>
          <ul className="flex flex-col gap-0.5" role="list">
            {grupo.items.map((item) => (
              <li key={item.id}>
                <SidebarFlatItem
                  icon={item.icon}
                  label={item.label}
                  subtitle={item.subtitle}
                  active={activeSection === item.id}
                  onClick={() => onSelect(item.id)}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </aside>
  );
}

function SidebarFlatItem({ icon, label, subtitle, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] font-medium transition-colors ${
        active
          ? 'bg-white font-semibold text-[#0f172a] ring-1 ring-[#e2e8f0] shadow-sm'
          : 'text-[#64748b] hover:bg-white/60 hover:text-[#0f172a]'
      }`}
    >
      {React.createElement(icon, {
        className: `mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-[#00a88e]' : ''}`,
        strokeWidth: 2,
        'aria-hidden': true,
      })}
      <span className="min-w-0 flex-1">
        <span className="block break-words leading-snug">{label}</span>
        {subtitle && (
          <span className="block text-[10px] font-normal leading-tight text-[#94a3b8] mt-0.5">
            {subtitle}
          </span>
        )}
      </span>
    </button>
  );
}
