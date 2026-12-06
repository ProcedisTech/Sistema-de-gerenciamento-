import React, { useState, useEffect, useRef } from 'react';
import { Building2, Loader2 } from 'lucide-react';
import { resolveApiUrl } from '../../config/apiEnv';
import { authHeadersForFetch } from '../../services/api';

// Mesma chave que o OrgContext grava (OrgContext.jsx); o AppRefactored já entra direto nela quando existe.
const ultimaUsada = () => {
  try {
    return localStorage.getItem('procedi_org_id') || '';
  } catch {
    return '';
  }
};

const ordenarPelaUltima = (lista) => {
  const alvo = ultimaUsada();
  return [...lista].sort(
    (a, b) =>
      (String(b.id ?? b.organizacaoSaudeId) === alvo) - (String(a.id ?? a.organizacaoSaudeId) === alvo),
  );
};

/**
 * Lista organizações do usuário e persiste a escolha em OrgContext via setOrgId.
 */
export function SelecionarClinica({ setOrgId, onComplete }) {
  const [loading, setLoading] = useState(true);
  const [orgs, setOrgs] = useState([]);
  const [error, setError] = useState('');
  const [selecting, setSelecting] = useState(null);
  const onCompleteRef = useRef(onComplete);
  const setOrgIdRef = useRef(setOrgId);
  onCompleteRef.current = onComplete;
  setOrgIdRef.current = setOrgId;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(resolveApiUrl('/api/v1/organizacoes/minhas'), {
          credentials: 'include',
          headers: { ...(await authHeadersForFetch({ needsOrg: false })) },
        });
        const raw = await res.json().catch(() => ({}));
        if (!res.ok) {
          if (!cancelled) setError(raw.message || raw.detail || 'Não foi possível carregar as clínicas. Tente de novo.');
          return;
        }
        const list = Array.isArray(raw) ? raw : raw?.content ?? raw?.organizacoes ?? raw?.data ?? [];
        if (!cancelled) setOrgs(Array.isArray(list) ? list : []);

        if (!cancelled && list.length === 1) {
          const id = list[0]?.id ?? list[0]?.organizacaoSaudeId;
          if (id && typeof setOrgIdRef.current === 'function') {
            setOrgIdRef.current(String(id));
            if (typeof onCompleteRef.current === 'function') onCompleteRef.current();
          }
        }
      } catch {
        if (!cancelled) setError('Não foi possível carregar as clínicas.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSelect = (org) => {
    const id = org?.id ?? org?.organizacaoSaudeId;
    if (!id) return;
    setSelecting(String(id));
    if (typeof setOrgIdRef.current === 'function') setOrgIdRef.current(String(id));
    if (typeof onCompleteRef.current === 'function') onCompleteRef.current();
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#f0fdfa] to-[#f8fbfb]">
        <Loader2 className="h-10 w-10 animate-spin text-[#00a88e]" aria-hidden />
        <p className="text-[14px] font-medium text-[#64748b]">Carregando clínicas…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#f0fdfa] to-[#f8fbfb] px-4">
        <p className="max-w-md rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-[14px] font-medium text-red-800">
          {error}
        </p>
      </div>
    );
  }

  if (orgs.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#f0fdfa] to-[#f8fbfb] px-4">
        <p className="text-center text-[14px] font-medium text-[#64748b]">Nenhuma clínica vinculada à sua conta.</p>
      </div>
    );
  }

  if (orgs.length === 1) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#f0fdfa] to-[#f8fbfb]">
        <Loader2 className="h-10 w-10 animate-spin text-[#00a88e]" aria-hidden />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#f0fdfa] to-[#f8fbfb] px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
        <div className="mb-6 flex justify-center">
          <div className="rounded-2xl bg-[#e6f7f5] p-4 text-[#00a88e]">
            <Building2 className="h-8 w-8" strokeWidth={2} aria-hidden />
          </div>
        </div>
        <h1 className="mb-1 text-center text-[22px] font-bold text-[#0f172a]">Em qual clínica você vai trabalhar agora?</h1>
        <p className="mb-6 text-center text-[14px] font-medium text-[#475569]">
          Você pode trocar depois, pelo nome da clínica no topo da tela.
        </p>
        <ul className="space-y-2">
          {ordenarPelaUltima(orgs).map((org) => {
            const id = String(org.id ?? org.organizacaoSaudeId ?? '');
            const nome = org.nome ?? org.nomeFantasia ?? org.razaoSocial ?? 'Clínica';
            const local = [org.enderecoCidade, org.enderecoEstado].filter(Boolean).join(' · ');
            const ultima = id && id === ultimaUsada();
            return (
              <li key={id}>
                <button
                  type="button"
                  disabled={!!selecting}
                  onClick={() => handleSelect(org)}
                  className="flex w-full items-start gap-3 rounded-xl border-2 border-[#e2e8f0] bg-[#f8fafc] px-4 py-3 text-left transition-colors hover:border-[#00a88e]/50 hover:bg-[#f0fdf9]"
                >
                  <div className="min-w-0 flex-1">
                    {ultima ? (
                      <span className="mb-1 inline-block rounded-full bg-[#e6f7f5] px-2 py-0.5 text-[11px] font-bold text-[#0f766e]">
                        Última usada
                      </span>
                    ) : null}
                    <p className="text-[15px] font-bold text-[#0f172a]">{nome}</p>
                    {local ? <p className="mt-0.5 text-[13px] font-medium text-[#475569]">{local}</p> : null}
                  </div>
                  {selecting === id ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#00a88e]" /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
