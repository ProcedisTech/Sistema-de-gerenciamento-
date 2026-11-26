import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getFreshToken } from '../../../services/api';
import { useAviso } from '../../../contexts/useAviso.js';
import { PREFIXO_AVISO } from '../../../services/avisos/tiposAviso.js';
import { formatarInstante, instanteMs } from '../../../utils/datasClinica.js';
import { TermoIntegridadeSelo } from '../../termos/TermoIntegridadeSelo.jsx';
import { resolveApiUrl } from '../../../config/apiEnv';
import { useOrg } from '../../../contexts/OrgContext.jsx';
import { buildPacienteCtx } from '../../../utils/pacienteCtx';
import { generateTermoPdf } from '../../../utils/pdfGenerator';
import { Download, FileText, Loader2 } from 'lucide-react';

/** Retorna { expirado, data } a partir de vigencia/expiradaEm, ou null se vigente indefinidamente. */

function lerVigencia(doc) {
  if (typeof doc.vigente === 'boolean' && doc.vigente && !doc.expiradaEm) return null;
  if (!doc.expiradaEm && doc.vigente !== false) return null;
  if (!doc.expiradaEm) return { expirado: true, data: null };
  const data = instanteMs(doc.expiradaEm);
  if (Number.isNaN(data)) return null;
  return { expirado: data <= Date.now(), data };
}

function isRecusado(doc) {
  return doc?.statusCodigo === 'RECUSADO' || Boolean(doc?.recusadoEm);
}

function nomesDosProcedimentos(doc) {
  const lista = Array.isArray(doc?.procedimentosVinculados) ? doc.procedimentosVinculados : [];
  const nomes = lista.map((item) => item?.nomeProcedimento).filter((nome) => nome);
  if (nomes.length > 0) return nomes.join(", ");
  return doc?.procedimentoNome || "";
}

/** `GET /pacientes/{id}/documentos-assinados`; lança em falha. */
async function buscarDocumentosAssinados(pacienteId, orgId) {
  const token = await getFreshToken();
  const res = await fetch(resolveApiUrl(`/api/v1/pacientes/${pacienteId}/documentos-assinados`), {
    headers: {
      'Authorization': `Bearer ${token}`,
      'X-Org-Id': orgId
    }
  });

  if (!res.ok) {
    throw new Error('Falha ao carregar documentos assinados.');
  }

  return res.json();
}

/** Espera do aviso TERMOS: avisos juntos dentro dela viram uma rebusca só. */
const DEBOUNCE_AVISO_DOCUMENTOS_MS = 400;

export function DocumentosAssinadosTab({ pacienteId, paciente, clinicaInfo, perfilInfo }) {
  const { orgId, fusoHorario: fuso } = useOrg();
  const [documentos, setDocumentos] = useState([]);
  const [error, setError] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [aberto, setAberto] = useState(null);
  const [aviso, setAviso] = useState("");
  const itens = useMemo(() => documentos, [documentos]);
  /** Geração da busca da lista: resposta de uma busca mais antiga é descartada. */
  const geracaoRef = useRef(0);
  /** Paciente da aba agora: resposta de rebusca de outro paciente é descartada. */
  const pacienteAtualRef = useRef(pacienteId);
  useEffect(() => {
    pacienteAtualRef.current = pacienteId;
  }, [pacienteId]);
  useEffect(() => {
    if (!pacienteId || !orgId) return undefined;
    let mounted = true;
    setCarregando(true);
    setError(null);
    (async () => {
    const geracao = ++geracaoRef.current;
      try {
        const data = await buscarDocumentosAssinados(pacienteId, orgId);
        if (mounted && geracao === geracaoRef.current) setDocumentos(data);
        if (mounted && geracao === geracaoRef.current) setCarregando(false);
      } catch (err) {
        if (mounted && geracao === geracaoRef.current) setError(err.message);
        if (mounted && geracao === geracaoRef.current) setCarregando(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [pacienteId, orgId]);

  /** Aviso TERMOS: rebusca só a lista, sem spinner e sem limpar antes; erro mantém a tela. */
  const recarregarPorAviso = useCallback(async () => {
    if (!pacienteId || !orgId) return;
    const geracao = ++geracaoRef.current;
    let data;
    try {
      data = await buscarDocumentosAssinados(pacienteId, orgId);
    } catch {
      return; // mantém o que está na tela
    }
    if (geracao !== geracaoRef.current || pacienteAtualRef.current !== pacienteId) return;
    setDocumentos(data);
    setError(null);
    setCarregando(false);
  }, [pacienteId, orgId]);
  useAviso(PREFIXO_AVISO.TERMOS, recarregarPorAviso, { debounceMs: DEBOUNCE_AVISO_DOCUMENTOS_MS });

  async function baixar(doc) {
    if (!doc.conteudoSnapshot) {
      setAviso("O conteúdo deste documento não está disponível para download.");
      return;
    }
    try {
      await generateTermoPdf({
        titulo: doc.titulo,
        conteudo: doc.conteudoSnapshot,
        assinaturaPaciente: doc.assinaturaBase64,
        assinaturaProfissional: doc.assinaturaProfissionalBase64,
        metadados: {
          // eslint-disable-next-line react-hooks/purity -- instante da linha preservada
          dataHora: formatarInstante(doc.dataAssinatura || Date.now(), fuso, 'dataHoraSeg'),
          recusado: isRecusado(doc),
          statusCodigo: doc.statusCodigo,
          recusadoEm: doc.recusadoEm
            ? formatarInstante(doc.recusadoEm, fuso, 'dataHoraSeg')
            : undefined,
        },
        pacienteCtx: buildPacienteCtx(paciente),
        clinicaCtx: clinicaInfo,
        profissionalCtx: perfilInfo,
      });
    } catch {
      setAviso("Erro ao gerar o arquivo PDF.");
    }
  }

  if (carregando) {
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
      </div>
    );
  }

  if (error) {
    return <p className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100 mt-4 text-center">{error}</p>;
  }

  if (!documentos.length) {
    return (
      <div className="bg-slate-50 text-slate-500 p-8 rounded-xl border border-slate-200 mt-4 text-center">
        <FileText className="w-10 h-10 mx-auto text-slate-300 mb-2" />
        <p className="font-medium">Nenhum documento assinado encontrado</p>
        <p className="text-sm mt-1">Quando o paciente assinar termos, eles aparecerão aqui.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {aviso ? <p className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100 mt-4 text-center">{aviso}</p> : null}
      {itens.map((doc) => {
        const statusExp = lerVigencia(doc);
        const recusado = isRecusado(doc);
        const nomes = nomesDosProcedimentos(doc);
        const selo = recusado
          ? 'RECUSADO PELO PACIENTE'
          : !statusExp
            ? 'Ativo'
            : statusExp.expirado
              ? `Expirado em ${statusExp.data ? formatarInstante(statusExp.data, fuso, 'data') : ''}`
              : `Ativo até ${statusExp.data ? formatarInstante(statusExp.data, fuso, 'data') : ''}`;
        return (
          <article key={doc.id} className="bg-white border border-slate-200 rounded-xl shadow-sm transition-all overflow-hidden">
            <button type="button" onClick={() => setAberto(aberto === doc.id ? null : doc.id)} className="p-4 flex flex-col md:flex-row gap-4 items-start md:items-center cursor-pointer hover:bg-slate-50 transition-colors w-full text-left">
              <span className="font-semibold text-slate-800 text-sm md:text-base">{doc.titulo}</span>
              <span className="font-medium bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                    Termo
              </span>
              <span>Assinado em: 
                    {formatarInstante(doc.dataAssinatura, fuso, 'dataHora')}
              </span>
              {doc.ipOrigem ? <span>IP: {doc.ipOrigem}</span> : null}
              {nomes ? <span>{nomes}</span> : null}
              <span className={recusado ? 'mt-2 inline-flex items-center gap-1.5 rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 border border-red-200' : 'mt-1.5 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold border border-teal-200 text-teal-700'}>{selo}</span>
                {!isRecusado(doc) && (() => {
                  const dataStr = statusExp?.data != null ? formatarInstante(statusExp.data, fuso, 'data') : undefined;
                  return dataStr ? <span>{dataStr}</span> : null;
                })()}
                {isRecusado(doc) && (
                  null
                )}
                {doc.assinaturaBase64 && !isRecusado(doc) && (
                  <img src={doc.assinaturaBase64} alt="" className="h-10 object-contain max-w-[100px] filter contrast-125 grayscale" />
                )}
                {doc.selfieUrl && !isRecusado(doc) && (
                  <img src={doc.selfieUrl} alt="" className="h-10 w-10 object-cover rounded-full border-2 border-slate-200" />
                )}
              <span className="flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium text-xs rounded-lg transition-colors" onClick={(evento) => { evento.stopPropagation(); baixar(doc); }}>
                <Download className="w-4 h-4" />
                <span className="hidden md:inline">Baixar PDF</span>
              </span>
            </button>
            {aberto === doc.id ? (
              <div className="border-t border-slate-100 bg-slate-50/50 p-4 animate-in fade-in slide-in-from-top-2">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Conteúdo do Documento</h3>
                {doc.conteudoSnapshot ? (
                  <div className="bg-white border border-slate-200 rounded-lg max-h-[400px] overflow-y-auto text-sm text-slate-700 custom-scrollbar shadow-inner ql-snow">
                    <div className="ql-editor p-4" dangerouslySetInnerHTML={{ __html: doc.conteudoSnapshot }} />
                  </div>
                ) : <p>Conteúdo indisponível</p>}
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Dados da Assinatura</h3>
                <div className="bg-white border border-slate-200 rounded-lg p-3 text-xs text-slate-600 space-y-2">
                  <p>Data/Hora: 
                          <span className="font-medium">{formatarInstante(doc.dataAssinatura, fuso, 'dataHoraSeg')}</span>
                  </p>
                  <p>Endereço IP: {doc.ipOrigem || 'Não registrado'}</p>
                  <p>Procedimentos: {nomes}</p>
                  <p>Status 
                          <span className={`font-medium ${isRecusado(doc) ? 'text-red-600' : 'text-teal-600'}`}>
                            {isRecusado(doc) ? 'Recusado' : 'Assinado'}
                          </span>
                  </p>
                </div>
                    {!isRecusado(doc) && doc.id ? (
                      <TermoIntegridadeSelo
                        assinaturaId={doc.id}
                        conteudoHash={doc.conteudoHash}
                      />
                    ) : null}

                    {!isRecusado(doc) && doc.selfieUrl && (
                      <img src={doc.selfieUrl} alt="Foto de Validação" className="max-h-[150px] object-cover rounded-lg border border-slate-200 shadow-sm" />
                    )}
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}

