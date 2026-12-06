import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Building2, Loader2, Plus, Search } from 'lucide-react';
import { resolveApiUrl } from '../../config/apiEnv';
import { useToast } from '../../contexts/useToast.js';
import { useOrg } from '../../contexts/OrgContext.jsx';
import { usePapel } from '../../hooks/usePapel.js';
import {
  getApiErrorToastMessage,
  organizacaoApi,
} from '../../services/api.js';
import { formatCnpjInput, isValidCnpj } from '../../utils/cnpj.js';
import { maskCep, onlyDigitsCep } from '../../utils/cepUtils.js';
import { useCepLookup } from '../hooks/useCepLookup.js';
import { useUfs } from '../hooks/useUfs.js';
import { useFusoClinica } from '../hooks/useFusoClinica.js';
import { textoFusoUf } from '../../utils/fusoUf.js';
import { ConfigFormSectionsSkeleton } from '../shared/ConfigPanelSkeletons';
import { BarraSalvarConfig } from './BarraSalvarConfig.jsx';

function pick(obj, ...keys) {
  for (const k of keys) {
    if (obj != null && typeof obj === 'object' && k in obj && obj[k] != null) {
      return obj[k];
    }
  }
  return undefined;
}

function strField(v) {
  if (v == null) return '';
  return String(v).trim();
}

function resolveLogoSrc(logoUrl) {
  if (logoUrl == null || typeof logoUrl !== 'string') return '';
  const t = logoUrl.trim();
  if (!t) return '';
  if (t.startsWith('data:') || t.startsWith('blob:')) return t;
  if (t.startsWith('http://') || t.startsWith('https://')) return t;
  if (t.startsWith('/')) return resolveApiUrl(t);
  return t;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function findOrgRow(list, orgId) {
  if (!Array.isArray(list) || !orgId) return null;
  const idStr = String(orgId).trim();
  return (
    list.find(
      (o) =>
        o &&
        typeof o === 'object' &&
        (String(o.id ?? '') === idStr || String(o.organizacaoSaudeId ?? '') === idStr)
    ) ?? null
  );
}

// Campos de texto que a barra de salvar compara (o logo grava na hora, fica fora).
const CAMPOS_COMPARADOS = [
  'razaoSocial',
  'nomeFantasia',
  'cnpjDisplay',
  'inscricaoEstadual',
  'inscricaoMunicipal',
  'telefonePrincipal',
  'whatsapp',
  'email',
  'siteUrl',
  'instagramHandle',
  'cep',
  'enderecoLogradouro',
  'enderecoNumero',
  'enderecoComplemento',
  'enderecoBairro',
  'enderecoCidade',
  'enderecoEstado',
  'enderecoPais',
  'responsavelTecnicoNome',
  'responsavelTecnicoRegistro',
];
const fotoDosCampos = (valores) => JSON.stringify(CAMPOS_COMPARADOS.map((k) => valores[k] ?? ''));

function mapRowToForm(row) {
  const cnpjRaw = strField(pick(row, 'cnpj'));
  const cnpjDigits = cnpjRaw.replace(/\D/g, '').slice(0, 14);
  const ig = strField(pick(row, 'instagramHandle', 'instagram_handle'));
  return {
    razaoSocial: strField(pick(row, 'razaoSocial', 'razao_social')),
    nomeFantasia: strField(pick(row, 'nomeFantasia', 'nome_fantasia', 'nome')),
    cnpjDisplay: formatCnpjInput(cnpjDigits),
    inscricaoEstadual: strField(pick(row, 'inscricaoEstadual', 'inscricao_estadual')),
    inscricaoMunicipal: strField(pick(row, 'inscricaoMunicipal', 'inscricao_municipal')),
    telefonePrincipal: strField(pick(row, 'telefonePrincipal', 'telefone_principal')),
    whatsapp: strField(pick(row, 'whatsapp')),
    email: strField(pick(row, 'email')),
    siteUrl: strField(pick(row, 'siteUrl', 'site_url')),
    instagramHandle: ig.replace(/^@+/, ''),
    cep: (() => {
      const c = strField(pick(row, 'cep')).replace(/\D/g, '').slice(0, 8);
      return c.length === 8 ? maskCep(c) : strField(pick(row, 'cep'));
    })(),
    enderecoLogradouro: strField(pick(row, 'enderecoLogradouro', 'endereco_logradouro')),
    enderecoNumero: strField(pick(row, 'enderecoNumero', 'endereco_numero')),
    enderecoComplemento: strField(pick(row, 'enderecoComplemento', 'endereco_complemento')),
    enderecoBairro: strField(pick(row, 'enderecoBairro', 'endereco_bairro')),
    enderecoCidade: strField(pick(row, 'enderecoCidade', 'endereco_cidade')),
    enderecoEstado: strField(pick(row, 'enderecoEstado', 'endereco_estado'))
      .toUpperCase()
      .slice(0, 2),
    enderecoPais: strField(pick(row, 'enderecoPais', 'endereco_pais')) || 'Brasil',
    responsavelTecnicoNome: strField(pick(row, 'responsavelTecnicoNome', 'responsavel_tecnico_nome')),
    responsavelTecnicoRegistro: strField(
      pick(row, 'responsavelTecnicoRegistro', 'responsavel_tecnico_registro')
    ),
    logoUrl: strField(pick(row, 'logoUrl', 'logo_url')),
  };
}

/**
 * @param {{
 *   getAuthHeaders: () => Record<string, string>,
 *   onClinicaAtualizada?: (nome: string, logoUrl: string) => void,
 * }} props
 */
export function DadosClinicaPanel({ getAuthHeaders, onClinicaAtualizada }) {
  const toast = useToast();
  const { orgId } = useOrg();
  const { recarregarFuso } = useFusoClinica();
  const { isAdmin } = usePapel();
  const fileInputRef = useRef(null);
  const formId = useId();
  const { lookup, status: cepLookupStatus, reset: resetCepLookup } = useCepLookup();
  const { ufs, status: ufsStatus, recarregar: recarregarUfs } = useUfs();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [marco, setMarco] = useState(null);

  const [razaoSocial, setRazaoSocial] = useState('');
  const [nomeFantasia, setNomeFantasia] = useState('');
  const [cnpjDisplay, setCnpjDisplay] = useState('');
  const [inscricaoEstadual, setInscricaoEstadual] = useState('');
  const [inscricaoMunicipal, setInscricaoMunicipal] = useState('');

  const [telefonePrincipal, setTelefonePrincipal] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');

  const [cep, setCep] = useState('');
  const [enderecoLogradouro, setEnderecoLogradouro] = useState('');
  const [enderecoNumero, setEnderecoNumero] = useState('');
  const [enderecoComplemento, setEnderecoComplemento] = useState('');
  const [enderecoBairro, setEnderecoBairro] = useState('');
  const [enderecoCidade, setEnderecoCidade] = useState('');
  const [enderecoEstado, setEnderecoEstado] = useState('');
  const [enderecoPais, setEnderecoPais] = useState('Brasil');

  const [responsavelTecnicoNome, setResponsavelTecnicoNome] = useState('');
  const [responsavelTecnicoRegistro, setResponsavelTecnicoRegistro] = useState('');

  const [logoUrlServidor, setLogoUrlServidor] = useState('');
  const [fotoPreview, setFotoPreview] = useState('');

  const fetchHeaders = useCallback(async () => {
    const h = typeof getAuthHeaders === 'function' ? await getAuthHeaders() : {};
    return h && typeof h === 'object' ? { ...h } : {};
  }, [getAuthHeaders]);

  const applyRow = useCallback((row) => {
    const m = mapRowToForm(row);
    setMarco(fotoDosCampos({ ...m, enderecoPais: m.enderecoPais || 'Brasil' }));
    setRazaoSocial(m.razaoSocial);
    setNomeFantasia(m.nomeFantasia);
    setCnpjDisplay(m.cnpjDisplay);
    setInscricaoEstadual(m.inscricaoEstadual);
    setInscricaoMunicipal(m.inscricaoMunicipal);
    setTelefonePrincipal(m.telefonePrincipal);
    setWhatsapp(m.whatsapp);
    setEmail(m.email);
    setSiteUrl(m.siteUrl);
    setInstagramHandle(m.instagramHandle);
    setCep(m.cep);
    setEnderecoLogradouro(m.enderecoLogradouro);
    setEnderecoNumero(m.enderecoNumero);
    setEnderecoComplemento(m.enderecoComplemento);
    setEnderecoBairro(m.enderecoBairro);
    setEnderecoCidade(m.enderecoCidade);
    setEnderecoEstado(m.enderecoEstado);
    setEnderecoPais(m.enderecoPais || 'Brasil');
    setResponsavelTecnicoNome(m.responsavelTecnicoNome);
    setResponsavelTecnicoRegistro(m.responsavelTecnicoRegistro);
    const srv = m.logoUrl;
    setLogoUrlServidor(srv);
    setFotoPreview(srv ? resolveLogoSrc(srv) : '');
    resetCepLookup();
  }, [resetCepLookup]);

  const loadOrganizacao = useCallback(
    async (opts = {}) => {
      const silent = !!opts.silent;
      if (!orgId) {
        if (!silent) {
          setLoadError('Organização não definida.');
          setLoading(false);
          // Clínica ainda não escolhida: o painel não chama a lista.
        }
        return null;
      }
      if (!silent) {
        setLoading(true);
        setLoadError('');
        // Liga o indicador antes de pedir as clínicas do usuário.
      }
      try {
        const list = await organizacaoApi.getMinhas();
        const row = findOrgRow(list, orgId);
        if (!row) {
          if (!silent) setLoadError('Não foi possível carregar os dados da clínica para esta organização.');
          return null;
        }
        applyRow(row);
        return row;
      } catch (e) {
        if (!silent) {
          setLoadError(getApiErrorToastMessage(e, 'Falha ao carregar dados da clínica.'));
        }
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [orgId, applyRow]
  );

  useEffect(() => {
    loadOrganizacao();
  }, [loadOrganizacao]);

  const onPickLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const r = reader.result;
      if (typeof r === 'string') setFotoPreview(r);
    };
    reader.readAsDataURL(file);

    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch(resolveApiUrl('/api/v1/clinica/foto'), {
        method: 'POST',
        credentials: 'include',
        headers: { ...(await fetchHeaders()) },
        body: formData,
      });
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        const url = json.logoUrl ?? json.logo_url ?? '';
        setLogoUrlServidor(url);
        setFotoPreview(url ? resolveLogoSrc(url) : '');
        const nomeShell =
          strField(json.nome ?? json.nomeFantasia) || nomeFantasia.trim() || razaoSocial.trim();
        onClinicaAtualizada?.(nomeShell, url);
      } else {
        const errBody = await res.json().catch(() => ({}));
        toast.error(
          errBody?.message || errBody?.detail || errBody?.error || `Falha ao enviar logo (${res.status}).`
        );
      }
    } catch {
      toast.error('Falha de rede ao enviar o logo.');
    }
  };

  const handleBuscarCep = async () => {
    const out = await lookup(cep);
    if (!out.ok) return;
    if (out.skipped) {
      toast.error('Informe um CEP com 8 dígitos.');
      return;
    }
    if (!out.data) {
      if (out.fetchFailed) {
        toast.error('Não foi possível consultar o CEP. Tente novamente.');
        return;
      }
      toast.error('CEP não encontrado.');
      return;
    }
    const d = out.data;
    setEnderecoLogradouro(d.rua || '');
    setEnderecoBairro(d.bairro || '');
    setEnderecoCidade(d.cidade || '');
    setEnderecoEstado((d.estado || '').toUpperCase().slice(0, 2));
    if (d.complemento && !enderecoComplemento.trim()) {
      setEnderecoComplemento(d.complemento);
    }
    toast.success('Endereço preenchido pelo CEP.');
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!isAdmin) return;
    if (!orgId) {
      toast.error('Organização não definida.');
      return;
    }

    const rs = razaoSocial.trim();
    const nf = nomeFantasia.trim();
    const cnpjDigits = cnpjDisplay.replace(/\D/g, '');
    if (!rs || !nf || !cnpjDigits) {
      toast.error('Preencha Razão social, Nome fantasia e CNPJ.');
      return;
    }
    if (!isValidCnpj(cnpjDigits)) {
      toast.error('CNPJ inválido.');
      return;
    }
    const em = email.trim();
    if (em && !EMAIL_RE.test(em)) {
      toast.error('E-mail inválido.');
      return;
    }

    const stripIg = (s) => s.replace(/^@+/, '').trim();

    const patchDto = {
      razaoSocial: rs,
      nome: nomeFantasia.trim(),
      nomeFantasia: nf,
      cnpj: cnpjDigits,
      inscricaoEstadual: inscricaoEstadual.trim(),
      inscricaoMunicipal: inscricaoMunicipal.trim(),
      telefonePrincipal: telefonePrincipal.trim(),
      whatsapp: whatsapp.trim(),
      email: em,
      siteUrl: siteUrl.trim(),
      instagramHandle: stripIg(instagramHandle),
      cep: onlyDigitsCep(cep),
      enderecoLogradouro: enderecoLogradouro.trim(),
      enderecoNumero: enderecoNumero.trim(),
      enderecoComplemento: enderecoComplemento.trim(),
      enderecoBairro: enderecoBairro.trim(),
      enderecoCidade: enderecoCidade.trim(),
      enderecoEstado: enderecoEstado.trim().toUpperCase().slice(0, 2),
      enderecoPais: enderecoPais.trim() || 'Brasil',
      responsavelTecnicoNome: responsavelTecnicoNome.trim(),
      responsavelTecnicoRegistro: responsavelTecnicoRegistro.trim(),
      logoUrl: logoUrlServidor.trim(),
    };

    setSaving(true);
    try {
      await organizacaoApi.atualizar(orgId, patchDto);
      recarregarFuso();
      toast.success('Dados da clínica salvos com sucesso.');
      await loadOrganizacao({ silent: true });
      const nomeShell = nf || rs;
      onClinicaAtualizada?.(nomeShell, logoUrlServidor.trim());
    } catch (e) {
      toast.error(getApiErrorToastMessage(e, 'Erro ao salvar dados da clínica.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    void loadOrganizacao();
  };

  const dis = !isAdmin;
  const sujo =
    marco !== null &&
    fotoDosCampos({
      razaoSocial,
      nomeFantasia,
      cnpjDisplay,
      inscricaoEstadual,
      inscricaoMunicipal,
      telefonePrincipal,
      whatsapp,
      email,
      siteUrl,
      instagramHandle,
      cep,
      enderecoLogradouro,
      enderecoNumero,
      enderecoComplemento,
      enderecoBairro,
      enderecoCidade,
      enderecoEstado,
      enderecoPais,
      responsavelTecnicoNome,
      responsavelTecnicoRegistro,
    }) !== marco;
  const readonlyInputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-[14px] font-medium text-slate-600 outline-none cursor-not-allowed';

  const temasCampo = {
    identificacao: {
      campo: 'w-full rounded-xl border border-[#00a88e]/25 bg-[#f8fbfb] px-4 py-3 text-[14px] font-medium text-[#0f172a] outline-none focus:border-[#00a88e] focus:ring-4 focus:ring-[#00a88e]/20',
      rotulo: 'mb-1.5 block text-[13px] font-bold text-[#00a88e]',
      cartao: 'rounded-2xl border border-[#00a88e]/25 bg-white p-6',
      bola: 'flex h-8 w-8 items-center justify-center rounded-full bg-[#00a88e] text-[14px] font-bold text-white',
      titulo: 'text-[18px] font-bold text-[#0f766e]',
    },
    contato: {
      campo: 'w-full rounded-xl border border-[#a855f7]/30 bg-[#faf5ff] px-4 py-3 text-[14px] font-medium text-[#0f172a] outline-none focus:border-[#a855f7] focus:ring-4 focus:ring-[#a855f7]/20',
      rotulo: 'mb-1.5 block text-[13px] font-bold text-[#a855f7]',
      cartao: 'rounded-2xl border border-[#a855f7]/25 bg-white p-6',
      bola: 'flex h-8 w-8 items-center justify-center rounded-full bg-[#a855f7] text-[14px] font-bold text-white',
      titulo: 'text-[18px] font-bold text-[#7e22ce]',
    },
    endereco: {
      campo: 'w-full rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-[14px] font-medium text-[#0f172a] outline-none focus:border-[#f59e0b] focus:ring-4 focus:ring-[#f59e0b]/20',
      rotulo: 'mb-1.5 block text-[13px] font-bold text-[#f59e0b]',
      cartao: 'rounded-2xl border border-[#fde68a] bg-white p-6',
      bola: 'flex h-8 w-8 items-center justify-center rounded-full bg-[#f59e0b] text-[14px] font-bold text-white',
      titulo: 'text-[18px] font-bold text-[#b45309]',
    },
    tecnico: {
      campo: 'w-full rounded-xl border border-[#3b82f6]/30 bg-[#eff6ff] px-4 py-3 text-[14px] font-medium text-[#0f172a] outline-none focus:border-[#3b82f6] focus:ring-4 focus:ring-[#3b82f6]/20',
      rotulo: 'mb-1.5 block text-[13px] font-bold text-[#3b82f6]',
      cartao: 'rounded-2xl border border-[#bfdbfe] bg-white p-6',
      bola: 'flex h-8 w-8 items-center justify-center rounded-full bg-[#3b82f6] text-[14px] font-bold text-white',
      titulo: 'text-[18px] font-bold text-[#1d4ed8]',
    },
  };
  const amberInput = temasCampo.endereco.campo;
  const classeCampo = (soLeitura, tema) => (soLeitura ? readonlyInputClass : temasCampo[tema].campo);
  const rotuloCampo = (tema) => temasCampo[tema].rotulo;

  const gridGapClass = 'gap-x-6 gap-y-5';
  const cep8Ok = onlyDigitsCep(cep).length === 8;

  if (loadError && !loading) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-5 text-center">
        <p className="text-[14px] font-semibold text-red-800">{loadError}</p>
        <button
          type="button"
          onClick={() => loadOrganizacao()}
          className="mt-3 rounded-lg border border-red-300 bg-white px-4 py-2 text-[13px] font-bold text-red-700 hover:bg-red-50"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const imagemExibida = fotoPreview || logoUrlServidor;
  const logoInputId = `${formId}-logo`;
  const logoSrcResolvido = imagemExibida ? resolveLogoSrc(imagemExibida) : '';

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      {dis ? (
        <div
          role="status"
          className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[13px] font-medium text-slate-600"
        >
          Você não tem permissão para editar os dados da clínica. Entre em contato com um administrador.
        </div>
      ) : null}

      <div className="mb-2 flex items-center gap-4">
        <div className="rounded-2xl border border-app-border bg-[#e6f7f5] p-3 text-[#00a88e]">
          <Building2 className="h-7 w-7" strokeWidth={2.5} aria-hidden />
        </div>
        <div>
          <h3 className="text-[20px] font-bold text-[#0f172a]">Dados da Clínica</h3>
          <p className="text-[14px] font-medium text-[#64748b]">
            Identificação, contato e endereço da organização
          </p>
        </div>
      </div>

      {loading ? (
        <>
          <div className="mb-2 flex justify-center">
            <div className="h-24 w-24 animate-pulse rounded-full bg-[#f1f5f9]" />
          </div>
          <ConfigFormSectionsSkeleton sections={4} cardRounded="2xl" />
        </>
      ) : (
        <>
          {isAdmin ? (
            <>
              <div className="mb-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="group relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-app-border bg-[#e6f7f5] shadow-sm transition-all hover:border-[#00a88e] focus:outline-none focus:ring-2 focus:ring-[#00a88e]/40"
                  aria-label="Alterar logo da clínica"
                >
                  {logoSrcResolvido ? (
                    <img src={logoSrcResolvido} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Building2 className="h-10 w-10 text-[#00a88e]/50" strokeWidth={1.5} aria-hidden />
                  )}
                  <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#00a88e] shadow">
                    <Plus className="h-3.5 w-3.5 text-white" strokeWidth={2.5} aria-hidden />
                  </span>
                </button>
                <input
                  ref={fileInputRef}
                  id={logoInputId}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={onPickLogo}
                />
              </div>
              <p className="-mt-2 mb-2 text-center text-[12px] font-medium text-[#94a3b8]">
                Logo da clínica (opcional)
              </p>
            </>
          ) : logoSrcResolvido ? (
            <>
              <div className="mb-2 flex justify-center">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-50">
                  <img src={logoSrcResolvido} alt="" className="h-full w-full object-cover" />
                </div>
              </div>
              <p className="-mt-2 mb-2 text-center text-[12px] font-medium text-[#94a3b8]">Logo da clínica</p>
            </>
          ) : null}

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Card 1 — Identificação */}
          <div className={temasCampo.identificacao.cartao}>
            <div className="mb-6 flex items-center gap-3">
              <div className={temasCampo.identificacao.bola}>
                1
              </div>
              <h4 className={temasCampo.identificacao.titulo}>Identificação</h4>
            </div>
            <div className={`grid grid-cols-1 md:grid-cols-2 ${gridGapClass}`}>
              <div className="md:col-span-2 space-y-1.5">
                <label htmlFor={`${formId}-razao`} className={rotuloCampo('identificacao')}>
                  Razão social <span className="text-red-600">*</span>
                </label>
                <input
                  id={`${formId}-razao`}
                  type="text"
                  value={razaoSocial}
                  onChange={dis ? undefined : (e) => setRazaoSocial(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  autoComplete="organization"
                  className={classeCampo(dis, 'identificacao')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-fantasia`} className={rotuloCampo('identificacao')}>
                  Nome fantasia <span className="text-red-600">*</span>
                </label>
                <input
                  id={`${formId}-fantasia`}
                  type="text"
                  value={nomeFantasia}
                  onChange={dis ? undefined : (e) => setNomeFantasia(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'identificacao')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-cnpj`} className={rotuloCampo('identificacao')}>
                  CNPJ <span className="text-red-600">*</span>
                </label>
                <input
                  id={`${formId}-cnpj`}
                  type="text"
                  inputMode="numeric"
                  value={cnpjDisplay}
                  onChange={dis ? undefined : (e) => setCnpjDisplay(formatCnpjInput(e.target.value))}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'identificacao')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-ie`} className={rotuloCampo('identificacao')}>
                  Inscrição estadual
                </label>
                <input
                  id={`${formId}-ie`}
                  type="text"
                  value={inscricaoEstadual}
                  onChange={dis ? undefined : (e) => setInscricaoEstadual(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'identificacao')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-im`} className={rotuloCampo('identificacao')}>
                  Inscrição municipal
                </label>
                <input
                  id={`${formId}-im`}
                  type="text"
                  value={inscricaoMunicipal}
                  onChange={dis ? undefined : (e) => setInscricaoMunicipal(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'identificacao')}
                />
              </div>
            </div>
          </div>

          {/* Card 2 — Contato */}
          <div className={temasCampo.contato.cartao}>
            <div className="mb-6 flex items-center gap-3">
              <div className={temasCampo.contato.bola}>
                2
              </div>
              <h4 className={temasCampo.contato.titulo}>Contato</h4>
            </div>
            <div className={`grid grid-cols-1 md:grid-cols-2 ${gridGapClass}`}>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-telp`} className={rotuloCampo('contato')}>
                  Telefone principal
                </label>
                <input
                  id={`${formId}-telp`}
                  type="tel"
                  value={telefonePrincipal}
                  onChange={dis ? undefined : (e) => setTelefonePrincipal(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  autoComplete="tel"
                  className={classeCampo(dis, 'contato')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-wa`} className={rotuloCampo('contato')}>
                  WhatsApp
                </label>
                <input
                  id={`${formId}-wa`}
                  type="tel"
                  value={whatsapp}
                  onChange={dis ? undefined : (e) => setWhatsapp(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'contato')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-mail`} className={rotuloCampo('contato')}>
                  E-mail
                </label>
                <input
                  id={`${formId}-mail`}
                  type="email"
                  value={email}
                  onChange={dis ? undefined : (e) => setEmail(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  autoComplete="email"
                  className={classeCampo(dis, 'contato')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-site`} className={rotuloCampo('contato')}>
                  Site
                </label>
                <input
                  id={`${formId}-site`}
                  type="url"
                  value={siteUrl}
                  onChange={dis ? undefined : (e) => setSiteUrl(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  autoComplete="url"
                  className={classeCampo(dis, 'contato')}
                />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <label htmlFor={`${formId}-ig`} className={rotuloCampo('contato')}>
                  Instagram (@handle)
                </label>
                <input
                  id={`${formId}-ig`}
                  type="text"
                  value={instagramHandle}
                  onChange={dis ? undefined : (e) => setInstagramHandle(e.target.value.replace(/^@+/, ''))}
                  disabled={dis}
                  readOnly={dis}
                  placeholder="ex.: minha_clinica"
                  className={classeCampo(dis, 'contato')}
                />
              </div>
            </div>
          </div>

          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Card 3 — Endereço */}
          <div className={temasCampo.endereco.cartao}>
            <div className="mb-6 flex items-center gap-3">
              <div className={temasCampo.endereco.bola}>
                3
              </div>
              <h4 className={temasCampo.endereco.titulo}>Endereço</h4>
            </div>
            <div className={`grid grid-cols-1 md:grid-cols-2 ${gridGapClass}`}>
              <div className="md:col-span-2 space-y-1.5">
                <label htmlFor={`${formId}-cep`} className={rotuloCampo('endereco')}>
                  CEP
                </label>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
                  <input
                    id={`${formId}-cep`}
                    type="text"
                    inputMode="numeric"
                    value={cep}
                    onChange={dis ? undefined : (e) => setCep(maskCep(e.target.value))}
                    disabled={dis}
                    readOnly={dis}
                    autoComplete="postal-code"
                    placeholder="00000-000"
                  className={classeCampo(dis, 'endereco')}
                  />
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => void handleBuscarCep()}
                      disabled={!cep8Ok || cepLookupStatus === 'loading'}
                      className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-[14px] font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                      {cepLookupStatus === 'loading' ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <Search className="h-4 w-4" aria-hidden />
                      )}
                      Buscar
                    </button>
                  ) : null}
                </div>
                {cepLookupStatus === 'not_found' || cepLookupStatus === 'error' ? (
                  <p className="mt-1 text-[12px] font-semibold text-amber-800" role="status">
                    Não foi possível consultar o CEP. Preencha o endereço manualmente.
                  </p>
                ) : null}
              </div>
              <div className="md:col-span-2 space-y-1.5">
                <label htmlFor={`${formId}-log`} className={rotuloCampo('endereco')}>
                  Logradouro
                </label>
                <input
                  id={`${formId}-log`}
                  type="text"
                  value={enderecoLogradouro}
                  onChange={dis ? undefined : (e) => setEnderecoLogradouro(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'endereco')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-num`} className={rotuloCampo('endereco')}>
                  Número
                </label>
                <input
                  id={`${formId}-num`}
                  type="text"
                  value={enderecoNumero}
                  onChange={dis ? undefined : (e) => setEnderecoNumero(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'endereco')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-comp`} className={rotuloCampo('endereco')}>
                  Complemento
                </label>
                <input
                  id={`${formId}-comp`}
                  type="text"
                  value={enderecoComplemento}
                  onChange={dis ? undefined : (e) => setEnderecoComplemento(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'endereco')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-bairro`} className={rotuloCampo('endereco')}>
                  Bairro
                </label>
                <input
                  id={`${formId}-bairro`}
                  type="text"
                  value={enderecoBairro}
                  onChange={dis ? undefined : (e) => setEnderecoBairro(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'endereco')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-cidade`} className={rotuloCampo('endereco')}>
                  Cidade
                </label>
                <input
                  id={`${formId}-cidade`}
                  type="text"
                  value={enderecoCidade}
                  onChange={dis ? undefined : (e) => setEnderecoCidade(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'endereco')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-uf`} className={rotuloCampo('endereco')}>
                  Estado (UF)
                </label>
                <select
                  id={`${formId}-uf`}
                  value={enderecoEstado}
                  onChange={dis ? undefined : (e) => setEnderecoEstado(e.target.value)}
                  disabled={dis}
                  className={dis ? readonlyInputClass : `${amberInput} appearance-none`}
                >
                  <option value="">Sem UF</option>
                  {ufsStatus !== 'success' && enderecoEstado ? (
                    <option value={enderecoEstado}>{enderecoEstado}</option>
                  ) : null}
                  {ufs.map(({ sigla, nome }) => (
                    <option key={sigla} value={sigla}>
                      {sigla} — {nome}
                    </option>
                  ))}
                </select>
                {ufsStatus === 'error' ? (
                  <div className="mt-1 flex flex-col gap-2" role="status">
                    <p className="text-[12px] font-semibold text-amber-800">
                      Não foi possível carregar a lista de UFs.
                    </p>
                    <button
                      type="button"
                      onClick={recarregarUfs}
                      className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-[14px] font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                      Tentar novamente
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-[12px] font-medium text-[#94a3b8]">
                    {ufsStatus === 'loading'
                      ? 'Carregando lista de UFs…'
                      : textoFusoUf(ufs.find((u) => u.sigla === enderecoEstado))}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-pais`} className={rotuloCampo('endereco')}>
                  País
                </label>
                <input
                  id={`${formId}-pais`}
                  type="text"
                  value={enderecoPais}
                  onChange={dis ? undefined : (e) => setEnderecoPais(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'endereco')}
                />
              </div>
            </div>
          </div>

          {/* Card 4 — Responsável Técnico */}
          <div className={temasCampo.tecnico.cartao}>
            <div className="mb-6 flex items-center gap-3">
              <div className={temasCampo.tecnico.bola}>
                4
              </div>
              <h4 className={temasCampo.tecnico.titulo}>Responsável Técnico</h4>
            </div>
            <div className={`grid grid-cols-1 md:grid-cols-2 ${gridGapClass}`}>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-rt-nome`} className={rotuloCampo('tecnico')}>
                  Nome do responsável
                </label>
                <input
                  id={`${formId}-rt-nome`}
                  type="text"
                  value={responsavelTecnicoNome}
                  onChange={dis ? undefined : (e) => setResponsavelTecnicoNome(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  className={classeCampo(dis, 'tecnico')}
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${formId}-rt-reg`} className={rotuloCampo('tecnico')}>
                  Registro profissional
                </label>
                <input
                  id={`${formId}-rt-reg`}
                  type="text"
                  value={responsavelTecnicoRegistro}
                  onChange={dis ? undefined : (e) => setResponsavelTecnicoRegistro(e.target.value)}
                  disabled={dis}
                  readOnly={dis}
                  placeholder="ex.: CRBM-DF 12345"
                  className={classeCampo(dis, 'tecnico')}
                />
              </div>
            </div>
          </div>

          </div>
          {isAdmin ? (
            <BarraSalvarConfig
              titulo="Dados da clínica"
              sujo={sujo}
              salvando={saving}
              rotuloSalvar="Salvar alterações"
              rotuloSalvando="Salvando…"
              tipoSalvar="submit"
              onCancelar={handleCancel}
            />
          ) : null}
        </>
      )}
    </form>
  );
}
