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
import { QuadroDaAssinatura } from '../PublicSignature/assinaturaPublicaCaptura.jsx';
import { possuiTracoValido } from '../PublicSignature/assinaturaPublicaHelpers.js';

const MSG_HIDRATACAO_FALHOU = 'Não foi possível carregar as respostas da entrevista. Recarregue a página ou peça ajuda à recepção.';
const MSG_ERRO_ENVIO = 'Erro ao enviar respostas. Tente novamente.';
// Ficha sem declaração própria usa o texto padrão (decisão do Johnn, 06/12): o paciente sempre declara antes de assinar.
export const DECLARACAO_PADRAO = 'Declaro que as informações prestadas são verdadeiras e completas.';
const declaracaoDaFicha = (modelo) => (modelo?.textoDeclaracao?.trim() ? modelo.textoDeclaracao : DECLARACAO_PADRAO);
const MSG_CPF_INVALIDO = 'CPF inválido. Digite 11 números.';
const MSG_CODIGO_INCORRETO = 'Código incorreto. Confira os 6 dígitos e tente novamente.';
const CABECALHOS_JSON = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'XMLHttpRequest',
};

const ESTILO = {
  cartao: 'mx-auto w-full max-w-[480px] rounded-[24px] border border-slate-200 bg-white p-8 shadow-sm',
  cartaoAnimado: 'animate-in fade-in zoom-in-95 duration-300',
  coluna: 'flex w-full flex-col gap-6',
  colunaAnimada: 'animate-in fade-in duration-500',
  cabecalho: 'mb-2 text-center',
  tituloFicha: 'text-2xl font-bold text-slate-800',
  saudacao: 'mt-2 text-sm text-slate-500',
  erro: 'rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600',
  alerta: 'rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800',
  categoria: 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm',
  tituloCategoria: 'mb-4 border-b border-slate-100 pb-2 text-lg font-semibold text-slate-800',
  listaPerguntas: 'flex flex-col gap-4',
  perguntaBase: 'flex flex-col gap-3 rounded-2xl border p-5 transition-all',
  perguntaAlerta: 'border-red-200 bg-red-50/10',
  perguntaNormal: 'border-slate-100 bg-slate-50/20',
  principal: 'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 text-[15px] font-bold text-white shadow-md transition-colors hover:bg-teal-700 active:bg-teal-800 disabled:cursor-not-allowed',
  secundario: 'h-10 w-full rounded-xl border border-slate-200 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-50 disabled:opacity-70',
  voltar: 'flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-70',
  girando: 'h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent',
};

function buildPerguntaTipoByIdFromModelo(modelo) {
  const tipos = {};
  const perguntas = (modelo?.categorias || []).flatMap((cat) => cat.perguntas || []);
  perguntas.forEach((p) => {
    if (p?.perguntaId != null && p?.tipo) tipos[String(p.perguntaId)] = p.tipo;
  });
  return tipos;
}

function hydrateRespostasFromLookup(data) {
  const vindas = data?.respostas;
  const semDados = (data?.respostaExistenteCount ?? 0) <= 0 || !Array.isArray(vindas) || vindas.length === 0;
  if (semDados) return { respostas: {}, hydrationStatus: 'none' };
  const mapa = mergeApiRespostasToMap(vindas, buildPerguntaTipoByIdFromModelo(data?.modelo));
  return Object.keys(mapa).length === 0
    ? { respostas: {}, hydrationStatus: 'failed' }
    : { respostas: mapa, hydrationStatus: 'ok' };
}

function formatCPF(valor) {
  const digitos = String(valor || '').replace(/\D/g, '').slice(0, 11);
  const blocos = [digitos.slice(0, 3), digitos.slice(3, 6), digitos.slice(6, 9)].filter(Boolean);
  const digitoVerificador = digitos.slice(9);
  const inicio = blocos.join('.');
  return digitoVerificador ? `${inicio}-${digitoVerificador}` : inicio;
}

function somenteDigitos(valor) {
  return String(valor || '').replace(/\D/g, '');
}

async function lerMensagemDeErro(res) {
  try {
    const corpoErro = await res.json();
    return corpoErro?.message || '';
  } catch {
    return '';
  }
}

function respostaDa(respostas, pergunta) {
  return respostas[pergunta.id] ?? respostas[String(pergunta.id)];
}

function CaixaDeErro({ texto }) {
  return texto ? <div className={ESTILO.erro}>{texto}</div> : null;
}

function Moldura({ children }) {
  return (
    <div className="flex min-h-screen w-full flex-col items-center bg-slate-50 px-4 py-10 font-sans">
      <div className="w-full max-w-[640px]">{children}</div>
    </div>
  );
}

function CartaoValida({ nome, validade }) {
  return (
    <div className="mx-auto w-full max-w-[480px] rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center shadow-sm">
      <h2 className="mb-2 text-xl font-bold text-emerald-800">Anamnese em dia!</h2>
      <p className="text-sm text-emerald-700">
        Olá, {nome}. Sua ficha está válida até{' '}
        <strong className="font-semibold">{formatarDataCalendario(validade, 'curta')}</strong>.
      </p>
    </div>
  );
}

function CartaoSucesso({ nome }) {
  return (
    <div className={`${ESTILO.cartao} text-center`}>
      <h2 className="mb-3 text-2xl font-bold text-slate-800">Enviado com sucesso!</h2>
      <p className="text-slate-500">Obrigado, {nome}.</p>
      <p className="text-slate-700">
        Suas respostas foram registradas com segurança.
      </p>
      <p className="mt-4 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm font-medium text-emerald-700">
        Assinatura digital registrada
      </p>
    </div>
  );
}

function AvisoPecaARecepcao({ nome }) {
  return (
    <div className={`${ESTILO.cartao} ${ESTILO.cartaoAnimado} text-center`}>
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-teal-50">
        <svg className="h-8 w-8 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
        </svg>
      </div>
      <h2 className="mb-2 text-xl font-bold text-slate-800">Peça à recepção</h2>
      <p className="text-sm leading-relaxed text-slate-600">
        {`Olá${nome ? `, ${nome}` : ''}. `}
        Para preencher sua ficha, peça à recepção para liberar o acesso. Elas vão gerar um QR na hora ou enviar o link no WhatsApp.
      </p>
    </div>
  );
}

function EntradaDoCpf({ cpf, aoMudar, erro, bloqueado, aoContinuar }) {
  return (
    <div className={`${ESTILO.cartao} ${ESTILO.cartaoAnimado}`}>
      <h1 className="mb-2 text-center text-2xl font-bold text-slate-800">Ficha de Anamnese</h1>
      <p className="mb-8 text-center text-sm text-slate-500">Informe seu CPF para acessar ou preencher sua ficha.</p>
      <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="cpf-anamnese">CPF do Paciente</label>
      <input
        id="cpf-anamnese"
        value={cpf}
        placeholder="000.000.000-00"
        onChange={(evento) => aoMudar(formatCPF(evento.target.value))}
        className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-base outline-none transition-all focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500"
      />
      {erro ? <p className="text-center text-sm font-medium text-red-600">{erro}</p> : null}
      <button
        type="button"
        onClick={aoContinuar}
        disabled={bloqueado}
        className={`${ESTILO.principal} disabled:opacity-70`}
      >
        Continuar
      </button>
    </div>
  );
}

function EntradaDoCodigo({ codigo, aoMudar, erro, bloqueado, aoContinuar }) {
  return (
    <div className={`${ESTILO.cartao} ${ESTILO.cartaoAnimado}`}>
      <h1 className="mb-2 text-center text-2xl font-bold text-slate-800">Código de confirmação</h1>
      <p className="mb-8 text-center text-sm text-slate-500">Digite o código de 6 dígitos que a clínica informou.</p>
      <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="codigo-anamnese">Código</label>
      <input
        id="codigo-anamnese"
        value={codigo}
        placeholder="000000"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        onChange={(evento) => aoMudar(somenteDigitos(evento.target.value).slice(0, 6))}
        className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-base outline-none transition-all focus:border-teal-500 focus:bg-white focus:ring-2 focus:ring-teal-500"
      />
      {erro ? <p className="text-center text-sm font-medium text-red-600">{erro}</p> : null}
      <button
        type="button"
        onClick={aoContinuar}
        disabled={bloqueado}
        className={`${ESTILO.principal} disabled:opacity-70`}
      >
        Continuar
      </button>
    </div>
  );
}

function PerguntaCartao({ raw, pergunta, resposta, aoResponder, buscar, grupos, vinculos, aoVincular }) {
  const ehReacao = pergunta.tipoResposta === 'catalogo_reacao';
  const props = {
    pergunta,
    resposta,
    onChange: aoResponder,
    alerta: Boolean(raw.alerta),
    obrigatorio: Boolean(raw.obrigatorio),
    searchFn: buscar,
    gruposReacao: ehReacao ? grupos : null,
    vinculosReacao: ehReacao ? vinculos : null,
    onVinculosChange: ehReacao ? aoVincular : null,
  };
  const moldura = raw.alerta ? ESTILO.perguntaAlerta : ESTILO.perguntaNormal;
  return (
    <div className={`${ESTILO.perguntaBase} ${moldura}`}>
      <DynamicQuestion {...props} />
    </div>
  );
}

const PREFIXO_RASCUNHO = 'anamnese-respostas:';

// sessionStorage pode lançar (modo privado, cota): tudo aqui ignora o erro. Só respostas e vínculos; nunca aceite, assinatura, código ou CPF.
function lerRascunho(preenchimentoId) {
  try {
    const bruto = JSON.parse(sessionStorage.getItem(`${PREFIXO_RASCUNHO}${preenchimentoId}`));
    return bruto && typeof bruto === 'object' ? bruto : null;
  } catch {
    return null;
  }
}

function guardarRascunho(preenchimentoId, respostas, vinculosReacao) {
  try {
    sessionStorage.setItem(`${PREFIXO_RASCUNHO}${preenchimentoId}`, JSON.stringify({ respostas, vinculosReacao }));
  } catch {
    /* sem armazenamento: segue sem guardar */
  }
}

function apagarRascunho(preenchimentoId) {
  try {
    sessionStorage.removeItem(`${PREFIXO_RASCUNHO}${preenchimentoId}`);
  } catch {
    /* ignora */
  }
}

// Tablet compartilhado: o que outro paciente largou na aba não fica.
function apagarRascunhosDeOutros(preenchimentoIdAtual) {
  try {
    const atual = preenchimentoIdAtual ? `${PREFIXO_RASCUNHO}${preenchimentoIdAtual}` : null;
    Object.keys(sessionStorage)
      .filter((chave) => chave.startsWith(PREFIXO_RASCUNHO) && chave !== atual)
      .forEach((chave) => sessionStorage.removeItem(chave));
  } catch {
    /* ignora */
  }
}

export function AnamnesePage() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const clinicSlug = params.get('clinic');
  const montado = useRef(true);
  const [cpf, setCpf] = useState('');
  const [codigo, setCodigo] = useState('');
  const [lookupData, setLookupData] = useState(undefined);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [respostas, setRespostas] = useState({});
  const [aceiteTermo, setAceiteTermo] = useState(false);
  const quadroRef = useRef(null);
  // Desmarcar a declaração fecha o quadro: a assinatura some junto com o canvas desmontado.
  const marcarDeclaracao = (marcado) => {
    setAceiteTermo(marcado);
    setErrorMsg('');
  };
  const [estado, setEstado] = useState('ENTRADA_CPF'); // ENTRADA_CPF | ENTRADA_CODIGO | VALIDA | SEM_SOLICITACAO | FORMULARIO | ASSINATURA | SUCESSO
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

  // Link antigo com cpf= : o CPF sai do endereço e o campo não é preenchido.
  useEffect(() => {
    if (!params.has('cpf')) return;
    const limpo = new URLSearchParams(window.location.search);
    limpo.delete('cpf');
    const busca = limpo.toString();
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${busca ? `?${busca}` : ''}${window.location.hash}`);
  }, [params]);

  const continuar = async (codigoDigitado) => {
    const cleanCpf = somenteDigitos(cpf);
    if (!clinicSlug) return;
    if (cleanCpf.length !== 11) {
      setErrorMsg(MSG_CPF_INVALIDO);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(resolveApiUrl('/api/public/anamnese/lookup'), {
        method: 'POST',
        headers: CABECALHOS_JSON,
        body: JSON.stringify({ cpf: cleanCpf, clinic: clinicSlug, ...(codigoDigitado ? { codigo: codigoDigitado } : {}) }),
      });
      if (!res.ok) {
        const message = await lerMensagemDeErro(res);
        const naoAchou = res.status === 404 || message === 'No message available' || message === 'Not Found';
        throw new Error(
          naoAchou
            ? 'Paciente ou clínica não encontrados, ou ficha padrão não configurada. Verifique com a clínica.'
            : 'Erro ao buscar dados. Tente novamente.',
        );
      }
      const data = await res.json();
      if (!montado.current) return;
      if (data.status === 'CODIGO_NECESSARIO' || data.status === 'CODIGO_INCORRETO') {
        setCodigo('');
        setErrorMsg(data.status === 'CODIGO_INCORRETO' ? MSG_CODIGO_INCORRETO : '');
        setEstado('ENTRADA_CODIGO');
        return;
      }
      setLookupData(data);
      setHydrationToken(data.hydrationToken ?? null);
      if (data.status === 'VALIDA') {
        setEstado('VALIDA');
        return;
      }
      const hidratado = hydrateRespostasFromLookup(data);
      const preenchimentoId = data.preenchimentoId;
      apagarRascunhosDeOutros(preenchimentoId);
      const local = preenchimentoId && !data.modoConfirmacao ? lerRascunho(preenchimentoId) : null;
      setRespostas(local?.respostas ? { ...hidratado.respostas, ...local.respostas } : hidratado.respostas);
      if (Array.isArray(local?.vinculosReacao)) setVinculosReacao(local.vinculosReacao);
      setHydrationStatus(hidratado.hydrationStatus);
      setEstado(data.status === 'INEXISTENTE' ? 'SEM_SOLICITACAO' : 'FORMULARIO');
    } catch (falha) {
      setErrorMsg(String(falha.message));
    } finally {
      setLoading(false);
    }
  };

  const handleRecusar = async () => {
    if (!clinicSlug) return;
    const cleanCpf = somenteDigitos(cpf);
    if (cleanCpf.length !== 11) {
      setErrorMsg(MSG_CPF_INVALIDO);
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(resolveApiUrl('/api/public/anamnese/recusar'), {
        method: 'POST',
        headers: CABECALHOS_JSON,
        body: JSON.stringify({ cpf: cleanCpf, clinic: clinicSlug, codigo }),
      });
      if (!res.ok) {
        throw new Error(
          res.status === 409
            ? 'Não há solicitação ativa de anamnese.'
            : 'Não foi possível registrar a recusa. Tente novamente.',
        );
      }
      if (lookupData?.preenchimentoId) apagarRascunho(lookupData.preenchimentoId);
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
    setVinculosReacao((anteriores) => syncVinculosComGrupos(gruposReacao, anteriores));
  }, [gruposReacao]);

  const preenchimentoId = lookupData?.preenchimentoId;
  const guardaRascunho = estado === 'FORMULARIO' && !lookupData?.modoConfirmacao && hydrationStatus !== 'failed' && Boolean(preenchimentoId);
  useEffect(() => {
    if (guardaRascunho) guardarRascunho(preenchimentoId, respostas, vinculosReacao);
  }, [guardaRascunho, preenchimentoId, respostas, vinculosReacao]);

  const handleVinculosReacaoChange =useCallback((proximos) => setVinculosReacao(proximos), []);

  const handleRespostaChange = (resposta) => {
    setRespostas((atuais) => aplicarMudancaResposta(atuais, perguntasModelo, resposta));
    const hidratacaoFalhou = hydrationStatus === 'failed';
    setErrorMsg(hidratacaoFalhou ? MSG_HIDRATACAO_FALHOU : '');
    if (!hidratacaoFalhou && lookupData?.modoConfirmacao) setEstado('ASSINATURA');
  };

  const perguntasVisiveisDe = (modelo) =>
    (modelo?.categorias || [])
      .flatMap((cat) => cat.perguntas || [])
      .map((raw) => ({ raw, p: toPerguntaFromPublica(raw) }))
      .filter(({ p }) => perguntaFilhaVisivel(p, respostas));

  const handleGoToSignature = () => {
    if (hydrationStatus === 'failed') {
      setErrorMsg(MSG_HIDRATACAO_FALHOU);
      return;
    }
    const pendentes = perguntasVisiveisDe(lookupData?.modelo).filter(
      ({ raw, p }) => raw.obrigatorio && !isRespostaPreenchida(p, respostaDa(respostas, p)),
    );
    if (pendentes.length > 0) {
      setErrorMsg('Por favor, responda a todas as perguntas obrigatórias antes de continuar.');
      return;
    }
    setErrorMsg('');
    setEstado('ASSINATURA');
  };

  const montarRespostasSerializadas = (modelo) => {
    const mapa = {};
    perguntasVisiveisDe(modelo).forEach(({ p }) => {
      const serializada = serializeRespostaPublica(p, respostaDa(respostas, p));
      if (serializada !== undefined) mapa[p.id] = serializada;
    });
    return mapa;
  };

  const enviarRespostas = async () => {
    const { modelo } = lookupData;
    const pendencia = !aceiteTermo
      ? 'Você precisa aceitar o termo para continuar.'
      : !possuiTracoValido(quadroRef.current) && 'Por favor, assine antes de enviar.';
    if (pendencia) {
      setErrorMsg(pendencia);
      return;
    }
    const modoConfirmacao = Boolean(lookupData.modoConfirmacao);
    const corpo = {
      cpf: somenteDigitos(cpf),
      clinic: clinicSlug,
      codigo,
      aceiteTermo: true,
      termoAceito: declaracaoDaFicha(modelo),
      anamneseId: modelo?.anamneseId,
      respostas: modoConfirmacao ? {} : montarRespostasSerializadas(modelo),
      perguntaIdsVisiveis: collectPerguntaIdsVisiveis(modelo?.categorias, respostas, toPerguntaFromPublica),
      hydrationToken,
      assinatura: quadroRef.current.toDataURL('image/png'),
      vinculosReacao: modoConfirmacao ? [] : toVinculosReacaoPayload(vinculosReacao),
    };
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await fetch(resolveApiUrl('/api/public/anamnese/responder'), {
        method: 'POST',
        headers: CABECALHOS_JSON,
        body: JSON.stringify(corpo),
      });
      if (!res.ok) {
        const doServidor = await lerMensagemDeErro(res);
        let msg = doServidor || MSG_ERRO_ENVIO;
        if (doServidor === 'HYDRATION_INCOMPLETA') {
          msg = 'Não foi possível confirmar o carregamento das respostas da entrevista. Recarregue a página e tente novamente.';
        }
        if (res.status === 409 && msg === MSG_ERRO_ENVIO) {
          msg = 'Não há solicitação ativa de anamnese. Peça à recepção para liberar o acesso.';
        }
        throw new Error(msg);
      }
      if (lookupData.preenchimentoId) apagarRascunho(lookupData.preenchimentoId);
      setEstado('SUCESSO');
    } catch ({ message }) {
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const modelo = lookupData?.modelo || {};
  const modoConfirmacao = Boolean(lookupData?.modoConfirmacao);

  if (estado === 'FORMULARIO' && modoConfirmacao) {
    const semDocumento = hydrationStatus === 'failed' || !lookupData?.documento;
    return (
      <Moldura>
      <div className={`${ESTILO.coluna} ${ESTILO.colunaAnimada}`}>
        <div className={ESTILO.cabecalho}>
          <h2 className={ESTILO.tituloFicha}>{modelo.nome}</h2>
          <p className={ESTILO.saudacao}>
            Olá, {lookupData.pacienteNome}. Confira as informações preenchidas na clínica e confirme com sua assinatura.
          </p>
        </div>
        <CaixaDeErro texto={errorMsg} />
        {semDocumento ? (
          <div className={ESTILO.alerta}>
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
          disabled={loading || semDocumento}
          onClick={handleGoToSignature}
          className={`${ESTILO.principal} mt-2 disabled:opacity-70`}
        >
          {loading ? <div className={ESTILO.girando} /> : <>Confirmar e assinar</>}
        </button>
        <button type="button" disabled={loading} onClick={handleRecusar} className={ESTILO.secundario}>
          Não concordo com estas informações
        </button>
      </div>
      </Moldura>
    );
  }

  if (estado === 'FORMULARIO') {
    return (
      <Moldura>
      <div className={`${ESTILO.coluna} ${ESTILO.colunaAnimada}`}>
        <div className={ESTILO.cabecalho}>
          <h2 className={ESTILO.tituloFicha}>{modelo.nome}</h2>
          <p className={ESTILO.saudacao}>Olá, {lookupData?.pacienteNome}. Por favor, preencha sua anamnese.</p>
        </div>
        <CaixaDeErro texto={errorMsg} />
        {hydrationStatus === 'failed' ? (
          <div className={ESTILO.alerta}>
            Não foi possível carregar as respostas preenchidas na clínica. Recarregue a página antes de continuar.
          </div>
        ) : null}
        {(modelo.categorias || []).map((cat) => (
          <section key={cat.id || cat.nome} className={ESTILO.categoria}>
            <h3 className={ESTILO.tituloCategoria}>{cat.nome}</h3>
            <div className={ESTILO.listaPerguntas}>
              {(cat.perguntas || []).map((raw) => {
                const p = toPerguntaFromPublica(raw);
                if (!perguntaFilhaVisivel(p, respostas)) return null;
                return (
                  <PerguntaCartao
                    key={p.id}
                    raw={raw}
                    pergunta={p}
                    resposta={respostaDa(respostas, p)}
                    aoResponder={handleRespostaChange}
                    buscar={searchCatalogoPublico(p.tipoResposta, { tipoAntecedenteCodigo: p.tipoAntecedenteCodigo })}
                    grupos={gruposReacao}
                    vinculos={vinculosReacao}
                    aoVincular={handleVinculosReacaoChange}
                  />
                );
              })}
            </div>
          </section>
        ))}
        <button
          type="button"
          onClick={handleGoToSignature}
          disabled={loading || hydrationStatus === 'failed'}
          className={`${ESTILO.principal} mt-4 disabled:opacity-70`}
        >
          Continuar para assinatura
        </button>
        <button type="button" disabled={loading} onClick={handleRecusar} className={ESTILO.secundario}>
          Não desejo preencher
        </button>
      </div>
      </Moldura>
    );
  }

  if (estado === 'ASSINATURA') {
    const agoraMs = Date.now();
    const dataPreenchimento = formatarInstante(agoraMs, fusoPublico, 'data');
    const horaPreenchimento = formatarInstante(agoraMs, fusoPublico, { hour: '2-digit', minute: '2-digit' });
    const textoDeclaracao = declaracaoDaFicha(modelo);
    const rotuloConfirmar = modoConfirmacao ? 'Confirmar e assinar' : 'Confirmar e Enviar Anamnese';
    return (
      <Moldura>
      <div className="flex w-full flex-col gap-6">
        <h2 className={ESTILO.tituloFicha}>Declaração do Paciente</h2>
        <p className="text-sm text-slate-700">
          {`Data do preenchimento: ${dataPreenchimento} às ${horaPreenchimento}`}
        </p>
        <CaixaDeErro texto={errorMsg} />
        <label
          className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border-2 p-4 transition-colors ${
            aceiteTermo
              ? 'border-teal-600 bg-teal-50 shadow-[0_0_0_4px_rgba(13,148,136,0.12)]'
              : 'border-teal-200 bg-white hover:border-teal-400'
          }`}
        >
          <input
            type="checkbox"
            checked={aceiteTermo}
            onChange={(evento) => marcarDeclaracao(evento.target.checked)}
            className="mt-0.5 h-6 w-6 flex-shrink-0 cursor-pointer rounded border-slate-300 text-[#0d9488] focus:ring-[#0d9488]"
          />
          <span className="min-w-0">
            <span className="block whitespace-pre-line text-[15px] font-semibold leading-relaxed text-slate-800">
              {textoDeclaracao}
            </span>
            {aceiteTermo ? null : (
              <span className="mt-1.5 block text-[13px] font-medium text-teal-700">Marque para liberar a assinatura.</span>
            )}
          </span>
        </label>
        {aceiteTermo ? (
          <div className="flex flex-col gap-3 animate-in fade-in duration-300">
            <p className="text-sm font-medium text-slate-700">Assine no quadro abaixo</p>
            <div className="flex h-44">
              <QuadroDaAssinatura sigCanvasRef={quadroRef} />
            </div>
            <button
              type="button"
              onClick={() => quadroRef.current?.clear()}
              className="self-start text-[12px] font-medium text-[#64748b] hover:text-[#475569]"
            >
              Limpar
            </button>
          </div>
        ) : null}
        <button type="button" onClick={enviarRespostas} disabled={loading || !aceiteTermo} className={`${ESTILO.principal} disabled:opacity-50`}>
          {rotuloConfirmar}
        </button>
        <button type="button" onClick={() => setEstado('FORMULARIO')} disabled={loading} className={ESTILO.voltar}>
          {modoConfirmacao ? 'Voltar à ficha' : 'Voltar e revisar respostas'}
        </button>
      </div>
      </Moldura>
    );
  }

  if (estado === 'SUCESSO') {
    return (
      <Moldura>
        <CartaoSucesso nome={lookupData?.pacienteNome} />
      </Moldura>
    );
  }

  if (estado === 'VALIDA') {
    return (
      <Moldura>
        <CartaoValida nome={lookupData?.pacienteNome} validade={lookupData.validadeAte} />
      </Moldura>
    );
  }

  return (
    <Moldura>
      {React.version ? null : null}
      {estado === 'SEM_SOLICITACAO' ? <AvisoPecaARecepcao nome={lookupData?.pacienteNome} /> : null}
      {!clinicSlug ? (
        <p className="text-center text-sm font-medium text-red-600">O link acessado é inválido (parâmetro clinic ausente).</p>
      ) : estado === 'ENTRADA_CPF' ? (
        <EntradaDoCpf
          cpf={cpf}
          aoMudar={setCpf}
          erro={errorMsg}
          bloqueado={loading || somenteDigitos(cpf).length !== 11}
          aoContinuar={() => continuar()}
        />
      ) : estado === 'ENTRADA_CODIGO' ? (
        <EntradaDoCodigo
          codigo={codigo}
          aoMudar={setCodigo}
          erro={errorMsg}
          bloqueado={loading || codigo.length !== 6}
          aoContinuar={() => continuar(codigo)}
        />
      ) : null}
    </Moldura>
  );
}
