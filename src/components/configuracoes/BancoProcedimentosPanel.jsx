import React, { useState, useMemo, useCallback } from 'react';
import { Search } from 'lucide-react';
import { Switch } from '../shared/Switch';
import { ConfigTableSkeleton } from '../shared/ConfigPanelSkeletons';

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'facial', label: 'Facial' },
  { id: 'corporal', label: 'Corporal' },
  { id: 'ativos', label: 'Só ativos' },
];

function getCategoriaBadgeClass(tipoCodigo) {
  if (tipoCodigo === 'estetico_facial') return 'bg-violet-100 text-violet-700';
  if (tipoCodigo === 'estetico_corporal') return 'bg-blue-100 text-blue-700';
  return 'bg-slate-100 text-slate-700';
}

function getCategoriaLabel(proc) {
  return proc.tipoNome ?? proc.tipoCodigo ?? 'Procedimento';
}

function StatusToggle({ proc, vinculo, isLinked, isAdmin, loading, onToggle }) {
  const statusLabel = isLinked ? 'Oferece' : 'Não oferece';

  return (
    <div className="flex items-center justify-end gap-2.5 md:justify-start">
      <Switch
        checked={isLinked}
        onChange={() => onToggle(proc, vinculo, isLinked)}
        disabled={!isAdmin}
        loading={loading}
        ariaLabel={`${statusLabel}: ${proc.nome}`}
      />
      <span
        className={`text-[13px] font-semibold ${isLinked ? 'text-[#00a88e]' : 'text-[#64748b]'}`}
      >
        {statusLabel}
      </span>
    </div>
  );
}

import { useBancoProcedimentos } from '../../hooks/useBancoProcedimentos.js';
import { usePapel } from '../../hooks/usePapel.js';

function CategoriaBadge({ proc }) {
  return (
    <span
      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide ${getCategoriaBadgeClass(proc.tipoCodigo)}`}
    >
      {getCategoriaLabel(proc)}
    </span>
  );
}
export function BancoProcedimentosPanel() {
  const { isAdmin } = usePapel();
  const { loading, error, catalogo, vinculos, vincular, desvincular } = useBancoProcedimentos();
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [actionLoading, setActionLoading] = useState({});
  const vinculosPorCatalogoId = useMemo(() => {
    const map = new Map();
    for (const v of vinculos) {
      if (v.catalogoProcedimentoId) {
        map.set(v.catalogoProcedimentoId, v);
      }
    }
    return map;
  }, [vinculos]);
  const itensFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    let items = catalogo;

    if (q) {
      items = items.filter(
        (p) =>
          p.nome.toLowerCase().includes(q) ||
          (p.descricao && p.descricao.toLowerCase().includes(q))
      );
    }
    if (filtro === 'facial') {
      items = items.filter((p) => p.tipoCodigo === 'estetico_facial');
    } else if (filtro === 'corporal') {
      items = items.filter((p) => p.tipoCodigo === 'estetico_corporal');
    } else if (filtro === 'ativos') {
      items = items.filter((p) => vinculosPorCatalogoId.has(p.id));
    }

    return items;
  }, [catalogo, busca, filtro, vinculosPorCatalogoId]);

  const handleToggle = useCallback(
    async (proc, vinculo, isLinked) => {
      if (!isAdmin) return;

      setActionLoading((prev) => ({ ...prev, [proc.id]: true }));

      if (isLinked && vinculo) {
        await desvincular(vinculo.id);
      } else {
        await vincular(proc.id);
      }

      setActionLoading((prev) => ({ ...prev, [proc.id]: false }));
    },
    [isAdmin, vincular, desvincular]
  );
  if (error && !loading) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-5 py-4 text-center text-[14px] font-semibold text-[#991b1b]"
      >
        {error}
      </div>
    );
  }
  const totalAtivos = vinculos.length;
  const totalCatalogo = catalogo.length;

  return (
    <div className="space-y-4">
      {!isAdmin && (
        <div role="status" className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-[13px] font-medium text-[#475569]">
          Você não tem permissão para editar o banco de procedimentos. Entre em contato com um administrador.
        </div>
      )}
      <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#00a88e]/60"
            strokeWidth={2.5}
            aria-hidden
          />
        <input
          type="search"
          value={busca}
          onChange={(evento) => setBusca(evento.target.value)}
          placeholder="Buscar procedimentos por nome ou descrição..."
          className="w-full rounded-xl border border-[#e2e8f0] bg-white py-2.5 pl-10 pr-4 text-[14px] text-[#0f172a] outline-none"
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTROS.map(({ id, label }) => (
            <button
              type="button"
              key={id}
              onClick={() => setFiltro(id)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition-colors ${
                filtro === id
                  ? 'bg-[#00a88e] text-white shadow-sm'
                  : 'border border-[#e2e8f0] bg-white text-[#64748b] hover:border-[#00a88e]/30 hover:text-[#0f172a]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="text-[13px] font-semibold text-[#64748b]">
          {loading ? (
            <span className="inline-block h-4 w-24 animate-pulse rounded bg-[#e2e8f0]" />
          ) : (
            <>
              <span className="text-[#00a88e]">{totalAtivos}</span> de {totalCatalogo} ativos
            </>
          )}
        </p>
      </div>
      {loading ? (
        <ConfigTableSkeleton rows={6} mobileCards />
      ) : itensFiltrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#cbd5e1] p-8 text-center text-[#94a3b8]">
          <Search className="h-10 w-10 opacity-30" />
          <p className="text-[14px] font-medium">Nenhum procedimento encontrado.</p>
        </div>
      ) : (
        <>
          {/* Desktop: tabela */}
          <div className="hidden overflow-hidden rounded-xl border border-[#e2e8f0] md:block">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-[#f8fafc]">
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    Procedimento
                  </th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    Categoria
                  </th>
                  <th className="px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    Status na Clínica
                  </th>
                </tr>
              </thead>
              <tbody>
                {itensFiltrados.map((proc) => {
                  const vinculo = vinculosPorCatalogoId.get(proc.id);
                  const itemLoading = !!actionLoading[proc.id];
                  const isLinked = !!vinculo;
                  return (
                    <tr
                      key={proc.id}
                      className="border-b border-[#e2e8f0] last:border-b-0 transition-colors hover:bg-[#f8fafc]/80"
                    >
                      <td className="px-5 py-4">
                        <p className="text-[14px] font-bold text-[#0f172a]">{proc.nome}</p>
                        <p className="mt-0.5 text-[13px] font-medium text-[#64748b] line-clamp-2">
                          {proc.descricao || 'Sem descrição.'}
                        </p>
                      </td>
                      <td className="px-5 py-4 align-middle">
                        <CategoriaBadge proc={proc} />
                      </td>
                      <td className="px-5 py-4 align-middle">
                        <StatusToggle
                          proc={proc}
                          vinculo={vinculo}
                          isLinked={isLinked}
                          isAdmin={isAdmin}
                          loading={itemLoading}
                          onToggle={handleToggle}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {/* Mobile: cards empilhados */}
          <div className="flex flex-col gap-3 md:hidden">
            {itensFiltrados.map((proc) => {
              const vinculo = vinculosPorCatalogoId.get(proc.id);
              const isLinked = !!vinculo;
              const itemLoading = !!actionLoading[proc.id];
              return (
                <div
                  key={proc.id}
                  className="rounded-xl border border-[#e2e8f0] bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-bold text-[#0f172a]">{proc.nome}</p>
                      <p className="mt-0.5 text-[13px] font-medium text-[#64748b] line-clamp-2">
                        {proc.descricao || 'Sem descrição.'}
                      </p>
                    </div>
                    <CategoriaBadge proc={proc} />
                  <div className="mt-3 border-t border-[#e2e8f0] pt-3">
                    <StatusToggle
                      proc={proc}
                      vinculo={vinculo}
                      isLinked={isLinked}
                      isAdmin={isAdmin}
                      loading={itemLoading}
                      onToggle={handleToggle}
                    />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
