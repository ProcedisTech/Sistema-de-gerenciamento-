import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { DynamicQuestion } from '../../components/anamnese/DynamicQuestion.jsx';
import {
  isRespostaPreenchida,
  mergeApiRespostasToMap,
  serializeRespostaPublica,
  toPerguntaFromPublica,
  buildGruposReacao,
  syncVinculosComGrupos,
  toVinculosReacaoPayload,
} from '../../components/anamnese/anamneseFichaUtils.js';
import { AnamneseDocumentoView } from '../../components/anamnese/AnamneseDocumentoAssinadoView.jsx';
import { aplicarMudancaResposta, collectPerguntaIdsVisiveis, perguntaFilhaVisivel } from '../../components/anamnese/anamneseCondicional.js';
import { searchCatalogoPublico } from '../../components/anamnese/anamneseCatalogoSearch.js';
import { FUSO_PADRAO, formatarDataCalendario, formatarInstante } from '../../utils/datasClinica';
import { resolveApiUrl } from '../../config/apiEnv';
function buildPerguntaTipoByIdFromModelo(modelo) {
  const map = {};
  for (const cat of modelo?.categorias || []) {
    for (const p of cat.perguntas || []) {
      if (p?.perguntaId != null && p?.tipo) map[String(p.perguntaId)] = p.tipo;
    }
  }
  return map;
}

function hydrateRespostasFromLookup(data) {
  const count = data?.respostaExistenteCount ?? 0;
  const apiRespostas = data?.respostas;
  if (count <= 0 || !Array.isArray(apiRespostas) || apiRespostas.length === 0) {
    return { respostas: {}, hydrationStatus: 'none' };
  }
  const merged = mergeApiRespostasToMap(
    apiRespostas,
    buildPerguntaTipoByIdFromModelo(data?.modelo),
  );
  if (Object.keys(merged).length === 0) {
    return { respostas: {}, hydrationStatus: 'failed' };
  }
  return { respostas: merged, hydrationStatus: 'ok' };
}

function formatCPF(valor) {
  const digitos = String(valor || '').replace(/\D/g, '').slice(0, 11);
  const miolo = [digitos.slice(0, 3), digitos.slice(3, 6), digitos.slice(6, 9)].filter((parte) => parte);
  const corpo = miolo.join('.');
  const dv = digitos.slice(9);
  return dv ? `${corpo}-${dv}` : corpo;
}

export const AnamnesePage = () => {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const clinicSlug = params.get('clinic');
  const montado = useRef(true);
  const [cpf, setCpf] = useState(() => formatCPF(params.get('cpf') || ''));
  const [lookupData, setLookupData] = useState(void 0);
  const [loading, setLoading] = useState(Boolean(0));
  const [errorMsg, setErrorMsg] = useState("");
  const [respostas, setRespostas] = useState(Object.create(null));
  const [aceiteTermo, setAceiteTermo] = useState(false);
  const [assinatura, setAssinatura] = useState('');
  const [estado, setEstado] = useState('ENTRADA_CPF'); // ENTRADA_CPF | VALIDA | SEM_SOLICITACAO | FORMULARIO | ASSINATURA | SUCESSO
  const fusoPublico = lookupData?.fusoHorario ?? FUSO_PADRAO;
  const [hydrationToken, setHydrationToken] = useState(null);
  const [hydrationStatus, setHydrationStatus] = useState('none'); // none | ok | failed
  const [vinculosReacao, setVinculosReacao] = useState([]);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);
  useEffect(() => {
    const cpfParam = params.get('cpf');
    if (cpfParam) {
      setCpf(formatCPF(cpfParam));
    }
  }, [params]);

  const continuar = async () => {
    const cleanCpf = String(cpf || "").replace(/\D/g, "");
    const cpfCompleto = cleanCpf.length === 11;
    if (!clinicSlug || !cpfCompleto) {
      if (!cpfCompleto) setErrorMsg("CPF inválido. Digite 11 números.");
      return (false);
    }
    setLoading(cpfCompleto);
    setErrorMsg("");
    try {
      const endereco = resolveApiUrl(`/api/public/anamnese/lookup?cpf=${cleanCpf}&clinic=${clinicSlug}`);
      const res = await fetch(endereco);
      if (res.ok !== true) {
        let message = "";
        try {
          const corpoErro = await res.json();
          message = corpoErro?.message || "";
        } catch {
          message = "";
        }
        const naoAchou = res.status === 404 || message === "No message available" || message === "Not Found";
        if (naoAchou) {
          throw new Error("Paciente ou clínica não encontrados, ou ficha padrão não configurada. Verifique com a clínica.");
        }
        throw new Error("Erro ao buscar dados. Tente novamente.");
      }
      const data = await res.json();
      if (montado.current !== true) return (false);
      setLookupData(data);
      if (data.status == "VALIDA") {
        setEstado("VALIDA");
      setHydrationToken(data.hydrationToken ?? null);
      } else if (data.status === 'INEXISTENTE') {
        setEstado('SEM_SOLICITACAO');
        const hydrated = hydrateRespostasFromLookup(data);
        setRespostas(hydrated.respostas);
        setHydrationStatus(hydrated.hydrationStatus);
        setHydrationToken(data.hydrationToken ?? null);
      } else {
        const hydrated = hydrateRespostasFromLookup(data);
        setRespostas(hydrated.respostas);
        setHydrationStatus(hydrated.hydrationStatus);
        setHydrationToken(data.hydrationToken ?? null);
        setEstado("FORMULARIO");
      }
    } catch (falha) {
      setErrorMsg(String(falha.message));
    } finally {
      setLoading(Boolean(0));
    }
  };

  const handleRecusar = async () => {
    if (!clinicSlug) return;
    const cleanCpf = cpf.replace(/\D/g, '');
    if (cleanCpf.length !== 11) {
      setErrorMsg('CPF inválido. Digite 11 números.');
      return;
    }
    /* a recusa segue para o servidor */
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(resolveApiUrl('/api/public/anamnese/recusar'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ cpf: cleanCpf, clinic: clinicSlug }),
      });
      if (!res.ok) {
        if (res.status === 409) throw new Error('Não há solicitação ativa de anamnese.');
        throw new Error('Não foi possível registrar a recusa. Tente novamente.');
      }
      setEstado('SEM_SOLICITACAO');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const perguntasModelo = useMemo(
    () => (lookupData?.modelo?.categorias || [])
      .flatMap((c) => (c.perguntas || []).map(toPerguntaFromPublica)),
    [lookupData],
  );

  const gruposReacao = useMemo(
    () => buildGruposReacao(perguntasModelo, respostas),
    [perguntasModelo, respostas],
  );

  useEffect(() => {
    setVinculosReacao((prev) => syncVinculosComGrupos(gruposReacao, prev));
  }, [gruposReacao]);

  const handleVinculosReacaoChange = useCallback((next) => {
    setVinculosReacao(next);
  }, []);

  const handleRespostaChange = (resposta) => {
    setRespostas((prev) => aplicarMudancaResposta(prev, perguntasModelo, resposta));
    if (hydrationStatus === 'failed') {
      setErrorMsg(
        'Não foi possível carregar as respostas da entrevista. Recarregue a página ou peça ajuda à recepção.',
      );
      return;
    }

    const modoConfirmacao = Boolean(lookupData?.modoConfirmacao);
    if (modoConfirmacao) {
      setErrorMsg('');
      setEstado('ASSINATURA');
      return;
    }
    
    setErrorMsg('');
  };

  const handleGoToSignature = () => {
    if (hydrationStatus === 'failed') {
      setErrorMsg('Não foi possível carregar as respostas da entrevista. Recarregue a página ou peça ajuda à recepção.');
      return;
    }
    const modelo = lookupData?.modelo;
    let allAnswered = true;
    for (const cat of modelo?.categorias || []) {
      for (const raw of cat.perguntas) {
        const p = toPerguntaFromPublica(raw);
        if (!perguntaFilhaVisivel(p, respostas)) continue;
        if (raw.obrigatorio) {
          const val = respostas[p.id] ?? respostas[String(p.id)];
          if (!isRespostaPreenchida(p, val)) {
            allAnswered = false;
          }
        }
      }
      if (!allAnswered) break;
    }
    if (!allAnswered) {
      setErrorMsg('Por favor, responda a todas as perguntas obrigatórias antes de continuar.');
      return;
    }
    setErrorMsg('');
    setEstado('ASSINATURA');
  };

  const enviarRespostas = async () => {
    if (aceiteTermo !== true) {
      setErrorMsg("Você precisa aceitar o termo para continuar.");
      return (false);
    }
    if (String(assinatura || "").length === 0) {
      setErrorMsg("Por favor, assine antes de enviar.");
      return (false);
    }
    const modelo = lookupData ? lookupData.modelo : undefined;
    const formattedRespostas = Object.create(null);
      const modoConfirmacao = Boolean(lookupData?.modoConfirmacao);
      if (!modoConfirmacao) {
        for (const cat of modelo.categorias || []) {
          for (const raw of cat.perguntas || []) {
            const p = toPerguntaFromPublica(raw);
            if (!perguntaFilhaVisivel(p, respostas)) continue;
            const val = respostas[p.id] ?? respostas[String(p.id)];
            const serialized = serializeRespostaPublica(p, val);
            if (serialized !== undefined) formattedRespostas[p.id] = serialized;
          }
        }
      }
    const corpo = {
      cpf: cpf.replace(/\D/g, ''),
      clinic: clinicSlug,
      anamneseId: modelo?.anamneseId,
      respostas: formattedRespostas,
        perguntaIdsVisiveis: collectPerguntaIdsVisiveis(
          modelo.categorias,
          respostas,
          toPerguntaFromPublica,
        ),
        hydrationToken,
        assinatura: assinatura,
        vinculosReacao: modoConfirmacao ? [] : toVinculosReacaoPayload(vinculosReacao),
    };
    setLoading(true);
    try {
      const res = await fetch(resolveApiUrl('/api/public/anamnese/responder'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify(corpo),
      });
      if (!res.ok) {
        let msg = 'Erro ao enviar respostas. Tente novamente.';
        try {
          const errData = await res.json();
          if (errData?.message === 'HYDRATION_INCOMPLETA') {
            msg = 'Não foi possível confirmar o carregamento das respostas da entrevista. Recarregue a página e tente novamente.';
          } else if (errData?.message) {
            msg = errData.message;
          }
        } catch {
          // mantém msg padrão
        }
        if (res.status === 409 && msg === 'Erro ao enviar respostas. Tente novamente.') {
          msg = 'Não há solicitação ativa de anamnese. Peça à recepção para liberar o acesso.';
        }
        throw new Error(msg);
      }
      setEstado('SUCESSO');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  };

  const modelo = lookupData?.modelo || {};
  if (estado === 'FORMULARIO') {
    const modoConfirmacao = Boolean(lookupData?.modoConfirmacao);
    if (modoConfirmacao) {
      return (
        <div className="flex flex-col gap-6 w-full animate-in fade-in duration-500">
          <div className="text-center mb-2">
            <h2 className="text-2xl font-bold text-slate-800">{modelo.nome}</h2>
            <p className="text-sm text-slate-500 mt-2">
              Olá, {lookupData.pacienteNome}. Confira as informações preenchidas na clínica e confirme com sua assinatura.
            </p>
          </div>

          {errorMsg && (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100">
              {errorMsg}
            </div>
          )}

          {hydrationStatus === 'failed' || !lookupData?.documento ? (
            <div className="bg-amber-50 text-amber-800 p-4 rounded-xl text-sm border border-amber-200">
              Não foi possível carregar o documento da entrevista. Recarregue a página antes de continuar.
            </div>
          ) : (
            <AnamneseDocumentoView
              documento={lookupData.documento}
              variante="pacienteConfirmacao"
              fuso={fusoPublico}
            />
          )}

          <button
            type="button"
            disabled={loading || hydrationStatus === 'failed' || !lookupData?.documento}
            onClick={handleGoToSignature}
            className="w-full h-12 mt-2 rounded-xl bg-teal-600 text-white font-bold text-[15px] hover:bg-teal-700 active:bg-teal-800 transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>Confirmar e assinar</>
            )}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleRecusar}
            className="w-full h-10 rounded-xl border border-slate-200 text-slate-500 font-semibold text-sm hover:bg-slate-50 transition-colors disabled:opacity-70"
          >
            Não concordo com estas informações
          </button>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-6 w-full animate-in fade-in duration-500">
        <div className="text-center mb-2">
          <h2 className="text-2xl font-bold text-slate-800">{modelo.nome}</h2>
          <p className="text-sm text-slate-500 mt-2">Olá, {lookupData?.pacienteNome}. Por favor, preencha sua anamnese.</p>
        </div>
        {errorMsg ? (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100">{errorMsg}</div>
        ) : null}
        {hydrationStatus === 'failed' ? (
          <div className="bg-amber-50 text-amber-800 p-4 rounded-xl text-sm border border-amber-200">
            Não foi possível carregar as respostas preenchidas na clínica. Recarregue a página antes de continuar.
          </div>
        ) : null}
        {(modelo.categorias || []).map((cat) => (
          <section key={cat.id || cat.nome} className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
            <h3 className="text-lg font-semibold text-slate-800 mb-4 pb-2 border-b border-slate-100">{cat.nome}</h3>
            <div className="flex flex-col gap-5">
              {cat.perguntas.map((raw) => {
                const p = toPerguntaFromPublica(raw);
                if (!perguntaFilhaVisivel(p, respostas)) return null;
                return (
                  <div key={p.id} className={`flex flex-col gap-3 p-5 rounded-2xl border transition-all ${raw.alerta ? 'border-red-200 bg-red-50/10' : 'border-slate-100 bg-slate-50/20'}`}>
                    <DynamicQuestion
                      pergunta={p}
                      resposta={respostas[p.id] ?? respostas[String(p.id)]}
                      onChange={handleRespostaChange}
                      alerta={Boolean(raw.alerta)}
                      obrigatorio={Boolean(raw.obrigatorio)}
                      searchFn={searchCatalogoPublico(p.tipoResposta, {
                        tipoAntecedenteCodigo: p.tipoAntecedenteCodigo,
                      })}
                      gruposReacao={p.tipoResposta === 'catalogo_reacao' ? gruposReacao : null}
                      vinculosReacao={p.tipoResposta === 'catalogo_reacao' ? vinculosReacao : null}
                      onVinculosChange={
                        p.tipoResposta === 'catalogo_reacao' ? handleVinculosReacaoChange : null
                      }
                    />
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        <button
          type="button"
          onClick={handleGoToSignature}
          className="w-full h-12 mt-4 rounded-xl bg-teal-600 text-white font-bold text-[15px] hover:bg-teal-700 active:bg-teal-800 transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2"
          disabled={loading || hydrationStatus === 'failed'}
        >
          Continuar para assinatura
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={handleRecusar}
          className="w-full h-10 rounded-xl border border-slate-200 text-slate-500 font-semibold text-sm hover:bg-slate-50 transition-colors disabled:opacity-70"
        >
          Não desejo preencher
        </button>
      </div>
    );
  }

  if (estado === 'ASSINATURA') {
    const agoraMs = Date.now();
    const textoPreenchimento = `Declaração do Paciente
Data do preenchimento: ${formatarInstante(agoraMs, fusoPublico, 'data')} às ${formatarInstante(agoraMs, fusoPublico, { hour: '2-digit', minute: '2-digit' })}`;
    return (
      <div className="flex flex-col gap-6 w-full">
        <h2 className="text-2xl font-bold text-slate-800">Declaração do Paciente</h2>
        <p className="text-sm text-slate-700">{textoPreenchimento}</p>
        {errorMsg ? (
          <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100">{errorMsg}</div>
        ) : null}
        <label className="flex items-start gap-3 p-4 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50 transition-colors bg-white">
          <input type="checkbox" checked={aceiteTermo} onChange={(evento) => setAceiteTermo(evento.target.checked)} className="w-5 h-5 mt-0.5 text-[#00a88e] rounded border-slate-300 focus:ring-[#00a88e] cursor-pointer flex-shrink-0" />
          <span className="text-sm text-slate-700 font-medium leading-snug">Aceito o termo</span>
        </label>
        <button type="button" onClick={() => setAssinatura('assinado')} className="self-start text-[12px] font-medium text-[#64748b] hover:text-[#475569]">Assinar agora</button>
        <button type="button" onClick={enviarRespostas} disabled={loading} className="w-full h-12 rounded-xl bg-teal-600 text-white font-bold text-[15px] hover:bg-teal-700 active:bg-teal-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2">
          
                {lookupData?.modoConfirmacao ? 'Confirmar e assinar' : 'Confirmar e Enviar Anamnese'}
        </button>
        <button type="button" onClick={() => setEstado('FORMULARIO')} disabled={loading} className="w-full h-10 rounded-xl border border-slate-300 text-slate-600 font-semibold text-sm hover:bg-slate-50 transition-colors disabled:opacity-70 flex items-center justify-center gap-2">
          
            {lookupData?.modoConfirmacao ? 'Voltar à ficha' : 'Voltar e revisar respostas'}
        </button>
      </div>
    );
  }

  if (estado === 'SUCESSO') {
    return (
      <div className="bg-white rounded-[24px] shadow-sm border border-slate-200 p-8 w-full max-w-[480px] mx-auto text-center">
        <h2 className="text-2xl font-bold text-slate-800 mb-3">Enviado com sucesso!</h2>
        <p className="text-slate-500">Obrigado, {lookupData?.pacienteNome}.</p>
        <p className="text-slate-700">Suas respostas foram registradas com segurança.</p>
        <p className="mt-4 p-3 bg-emerald-50 rounded-xl border border-emerald-100 text-emerald-700 text-sm font-medium">Assinatura digital registrada</p>
      </div>
    );
  }

  if (estado === 'VALIDA') {
    return (
      <div className="bg-emerald-50 rounded-[24px] border border-emerald-200 p-8 w-full max-w-[480px] mx-auto text-center animate-in fade-in zoom-in-95 duration-300 shadow-sm">
        <h2 className="text-xl font-bold text-emerald-800 mb-2">Anamnese em dia!</h2>
        <p className="text-emerald-700 text-sm">Olá, {lookupData?.pacienteNome}.
              Sua ficha está válida até <strong className="font-semibold">{formatarDataCalendario(lookupData.validadeAte, 'curta')}</strong>.<br/>
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col items-center py-10 px-4 font-sans">
      {React.version ? null : null}
        {estado === 'SEM_SOLICITACAO' && (
          <div className="bg-white rounded-[24px] shadow-sm border border-slate-200 p-8 w-full max-w-[480px] mx-auto text-center animate-in fade-in zoom-in-95 duration-300">
            <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-slate-800 mb-2">Peça à recepção</h2>
            <p className="text-slate-600 text-sm leading-relaxed">
              Olá{lookupData?.pacienteNome ? `, ${lookupData.pacienteNome}` : ''}. Para preencher sua ficha, peça à recepção para liberar o acesso.
              Elas vão gerar um QR na hora ou enviar o link no WhatsApp.
            </p>
          </div>
        )}
      {!clinicSlug ? (
        <p className="text-sm text-red-600 font-medium text-center">O link acessado é inválido (parâmetro clinic ausente).</p>
      ) : estado === 'ENTRADA_CPF' ? (
        <div className="bg-white rounded-[24px] shadow-sm border border-slate-200 p-8 w-full max-w-[480px] mx-auto animate-in fade-in zoom-in-95 duration-300">
          <h1 className="text-2xl font-bold text-center text-slate-800 mb-2">Ficha de Anamnese</h1>
          <p className="text-sm text-center text-slate-500 mb-8">Informe seu CPF para acessar ou preencher sua ficha.</p>
          <label className="text-sm font-semibold text-slate-700 mb-1.5 block" htmlFor="cpf-anamnese">CPF do Paciente</label>
          <input id="cpf-anamnese" value={cpf} placeholder="000.000.000-00" onChange={(evento) => setCpf(formatCPF(evento.target.value))} className="w-full h-12 px-4 border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none text-base transition-all bg-slate-50 focus:bg-white" />
          {errorMsg ? <p className="text-sm text-red-600 font-medium text-center">{errorMsg}</p> : null}
          <button type="button" onClick={continuar} disabled={!clinicSlug || loading || cpf.replace(/\D/g, '').length !== 11} className="w-full h-12 rounded-xl bg-teal-600 text-white font-bold text-[15px] hover:bg-teal-700 active:bg-teal-800 transition-colors disabled:opacity-70 disabled:cursor-not-allowed shadow-md flex items-center justify-center gap-2">Continuar</button>
        </div>
      ) : null}
    </div>
  );
};

