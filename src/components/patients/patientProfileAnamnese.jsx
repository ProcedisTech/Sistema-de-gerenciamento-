import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ClipboardList, Loader2 } from "lucide-react";
import { anamneseApi } from "../../services/api";
import { useToast } from "../../contexts/useToast.js";
import { useAviso } from "../../contexts/useAviso.js";
import { PREFIXO_AVISO } from "../../services/avisos/tiposAviso.js";
import { formatarInstante } from "../../utils/datasClinica.js";
import { caminhos } from "../../rotas/caminhos.js";
import NaoEncontrado from "../../rotas/NaoEncontrado.jsx";
import { useFusoClinica } from "../hooks/useFusoClinica.js";
import { AnamneseDocumentoView } from "../anamnese/AnamneseDocumentoAssinadoView.jsx";
import { DynamicQuestion } from "../anamnese/DynamicQuestion.jsx";
import {
  buildPerguntaTipoById,
  buildRespostaApiRows,
  groupItensByCategoria,
  isFullWidthItem,
  isRespostaPreenchida,
  mergeApiRespostasToMap,
  sortFichaItens,
} from "../anamnese/anamneseFichaUtils.js";
import {
  aplicarMudancaResposta,
  perguntaFilhaVisivel,
} from "../anamnese/anamneseCondicional.js";
import { searchCatalogoHub } from "../anamnese/anamneseCatalogoSearch.js";

/** Espera dos avisos do canal no perfil: avisos juntos dentro dela viram uma rebusca só. */
export const DEBOUNCE_AVISO_PERFIL_MS = 400;

const TEXTO_SEM_TEMPLATE =
  "Não foi possível carregar o template da ficha. O botão Editar ficará indisponível.";

/** Id do template da ficha, procurado no detalhe e depois na linha da lista. */
function idDoTemplate(detalhe, linha) {
  const achado =
    detalhe?.anamneseId ??
    detalhe?.fichaId ??
    detalhe?.anamneseFichaId ??
    linha?.anamneseId ??
    linha?.fichaId ??
    linha?.anamneseFichaId;
  return achado != null && achado !== "" ? String(achado) : null;
}

function Carregando({ texto }) {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="w-6 h-6 animate-spin text-[#00a88e]" />
      <span className="ml-2 text-[#64748b] text-[13px]">{texto}</span>
    </div>
  );
}

/** Formulário de edição: cabeçalho, observações, perguntas por categoria e rodapé. */
function FormularioEdicao({
  ficha,
  respostas,
  observacoes,
  faltando,
  salvando,
  sexo,
  aoCancelar,
  aoSalvar,
  aoMudarObservacoes,
  aoResponder,
}) {
  const itens = sortFichaItens(ficha);
  const numeroDe = new Map(itens.map((item, posicao) => [item, posicao + 1]));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-[16px] font-bold text-[#0f172a]">
          Modificar anamnese
        </h4>
        <button
          type="button"
          onClick={aoCancelar}
          className="text-[12px] font-semibold text-slate-500 hover:text-slate-700"
        >
          Cancelar
        </button>
      </div>
      <div>
        <label className="text-[12px] font-bold text-slate-700">
          Observações da Anamnese
        </label>
        <textarea
          rows={3}
          value={observacoes}
          onChange={(e) => aoMudarObservacoes(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-[13px] outline-none focus:border-[#00a88e] focus:ring-2 focus:ring-[#00a88e]/15"
          placeholder="Observações ou queixa principal..."
        />
      </div>
      {groupItensByCategoria(itens).map(
        ({ categoriaNome, itens: doGrupo }, posicao) => (
          <div
            key={`${categoriaNome}-${posicao}`}
            className={posicao > 0 ? "mt-6" : ""}
          >
            {categoriaNome ? (
              <div className="mb-3 border-b border-slate-100 pb-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {categoriaNome}
                </p>
              </div>
            ) : null}
            <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
              {doGrupo.map((item) => {
                const { pergunta } = item;
                if (!perguntaFilhaVisivel(pergunta, respostas)) return null;
                const largura = isFullWidthItem(item) ? "md:col-span-2" : "";
                const destaque = faltando.has(pergunta.id)
                  ? "rounded-lg p-2 ring-1 ring-red-300"
                  : "";
                return (
                  <div
                    key={item.id ?? pergunta.id}
                    className={`min-w-0 ${largura} ${destaque}`}
                  >
                    <DynamicQuestion
                      pergunta={pergunta}
                      resposta={respostas[pergunta.id]}
                      onChange={aoResponder}
                      numero={numeroDe.get(item)}
                      obrigatorio={Boolean(item.obrigatorio)}
                      alerta={pergunta.prioridade === "ALERTA"}
                      searchFn={searchCatalogoHub(pergunta.tipoResposta, {
                        sexo,
                        tipoAntecedenteCodigo: pergunta.tipoAntecedenteCodigo,
                      })}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ),
      )}
      <div className="mt-6 flex justify-end gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={aoCancelar}
          disabled={salvando}
          className="rounded-lg px-4 py-2 text-[13px] font-semibold text-slate-600 hover:bg-slate-50 border border-slate-200"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={aoSalvar}
          disabled={salvando}
          className="rounded-lg bg-[#00a88e] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#00967f] disabled:opacity-50"
        >
          {salvando ? "Salvando..." : "Salvar Alterações"}
        </button>
      </div>
    </div>
  );
}

/** Aba Anamnese do perfil: escolha do preenchimento, documento e modo de edição pelo endereço. */
export function AnamneseTab({
  pacienteId,
  pacienteSexo = null,
  pacienteTelefone = "",
  roleUserId,
  rota = null,
  irPara = null,
}) {
  const toast = useToast();
  const { fuso } = useFusoClinica();
  const [respostasEdicao, setRespostasEdicao] = useState({});
  const [observacoesEdicao, setObservacoesEdicao] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [faltando, setFaltando] = useState(() => new Set());
  const [anamneses, setAnamneses] = useState([]);
  const [detalhes, setDetalhes] = useState({});
  const [carregando, setCarregando] = useState(true);
  // Com rota, o endereço é a fonte (selecionada e modo editar); o estado local só vale sem rota.
  const emRota = !!(rota && irPara);
  const [escolhidaLocal, setEscolhidaLocal] = useState(null);
  const escolhidaId = emRota
    ? (rota.anamneseId ?? anamneses[0]?.id ?? null)
    : escolhidaLocal;
  const [fichas, setFichas] = useState({});
  const [editandoLocal, setEditandoLocal] = useState(null);
  const editandoId = emRota
    ? rota.editar
      ? rota.anamneseId
      : null
    : editandoLocal;
  const edicaoIniciadaRef = useRef(null);
  /** Id da anamnese cuja ficha ou detalhe falhou ao carregar (o /editar por endereço não fica em "Carregando" para sempre). */
  const [falhaCargaId, setFalhaCargaId] = useState(null);
  /** Geração da lista de anamneses: resposta de uma busca mais antiga é descartada. */
  const geracaoRef = useRef(0);

  useEffect(() => {
    if (!pacienteId) return;
    const geracao = ++geracaoRef.current;
    setCarregando(true);
    anamneseApi
      .listPaciente(pacienteId)
      .then((dados) => {
        if (geracao !== geracaoRef.current) return;
        const lista = Array.isArray(dados) ? dados : [];
        setAnamneses(lista);
        if (lista.length > 0) setEscolhidaLocal(lista[0].id);
      })
      .catch((err) => console.warn("Erro ao buscar anamneses:", err.message))
      .finally(() => setCarregando(false));
  }, [pacienteId]);

  /** Aviso ANAMNESE: rebusca só a lista, sem loading e sem limpar; mantém a anamnese escolhida se ela continuar lá. */
  const rebuscarLista = useCallback(async () => {
    if (!pacienteId) return;
    const geracao = ++geracaoRef.current;
    let dados;
    try {
      dados = await anamneseApi.listPaciente(pacienteId);
    } catch {
      return; // mantém o que está na tela
    }
    if (geracao !== geracaoRef.current) return;
    const lista = Array.isArray(dados) ? dados : [];
    setAnamneses(lista);
    setEscolhidaLocal((atual) =>
      atual != null && lista.some((a) => a.id === atual)
        ? atual
        : (lista[0]?.id ?? atual),
    );
  }, [pacienteId]);
  useAviso(PREFIXO_AVISO.ANAMNESE, rebuscarLista, {
    debounceMs: DEBOUNCE_AVISO_PERFIL_MS,
  });

  // Detalhe da anamnese escolhida, uma busca por anamnese.
  useEffect(() => {
    if (!pacienteId || !escolhidaId || escolhidaId in detalhes) return;
    anamneseApi
      .getPaciente(pacienteId, escolhidaId)
      .then((dados) =>
        setDetalhes((antes) => ({ ...antes, [escolhidaId]: dados })),
      )
      .catch((err) => {
        console.warn("Erro ao carregar detalhe da anamnese:", err?.message);
        setFalhaCargaId(escolhidaId);
      });
  }, [pacienteId, escolhidaId, detalhes]);

  // Ficha (template) da anamnese escolhida, quando o detalhe ou a lista dizem qual é.
  useEffect(() => {
    if (!escolhidaId || fichas[escolhidaId]) return undefined;
    const templateId = idDoTemplate(
      detalhes[escolhidaId],
      anamneses.find((a) => a.id === escolhidaId),
    );
    if (!templateId) return undefined;
    let cancelada = false;
    anamneseApi
      .getFicha(templateId)
      .then((ficha) => {
        if (cancelada || !ficha) return;
        setFichas((antes) => ({ ...antes, [escolhidaId]: ficha }));
      })
      .catch(() => {
        if (cancelada) return;
        toast.error(TEXTO_SEM_TEMPLATE);
        setFalhaCargaId(escolhidaId);
      });
    return () => {
      cancelada = true;
    };
  }, [escolhidaId, detalhes, anamneses, fichas, toast]);

  const preencherEdicao = useCallback(
    (anamneseId, detalhe) => {
      const tipos = buildPerguntaTipoById(fichas[anamneseId]);
      setRespostasEdicao(mergeApiRespostasToMap(detalhe?.respostas, tipos));
      setObservacoesEdicao(detalhe?.observacoes ?? "");
      setFaltando(new Set());
    },
    [fichas],
  );

  const iniciarEdicao = useCallback(
    (anamneseId, detalhe) => {
      if (!fichas[anamneseId]) return;
      if (emRota) {
        irPara(
          caminhos.pacienteAnamnese(pacienteId, anamneseId, { editar: true }),
        );
        return;
      }
      setEditandoLocal(anamneseId);
      preencherEdicao(anamneseId, detalhe);
    },
    [fichas, emRota, irPara, pacienteId, preencherEdicao],
  );

  // F5 / link direto em .../editar: carrega os campos quando ficha e detalhe chegam.
  useEffect(() => {
    if (!emRota) return;
    if (!rota.editar) {
      edicaoIniciadaRef.current = null;
      return;
    }
    const id = rota.anamneseId;
    if (edicaoIniciadaRef.current === id || !fichas[id] || !detalhes[id])
      return;
    edicaoIniciadaRef.current = id;
    preencherEdicao(id, detalhes[id]);
  }, [
    emRota,
    rota?.editar,
    rota?.anamneseId,
    fichas,
    detalhes,
    preencherEdicao,
  ]);

  // substituir: só quando vem do salvar (o Voltar não reabre o editor); Cancelar empilha. onClick passa o evento, por isso o === true.
  const sairDaEdicao = useCallback(
    (substituir) => {
      if (!emRota) {
        setEditandoLocal(null);
        return;
      }
      const destino =
        rota.anamneseId != null
          ? caminhos.pacienteAnamnese(pacienteId, rota.anamneseId)
          : caminhos.paciente(pacienteId, "anamnese");
      irPara(destino, substituir === true ? { replace: true } : undefined);
    },
    [emRota, irPara, pacienteId, rota?.anamneseId],
  );

  const responder = useCallback(
    (resposta) => {
      const perguntas = (fichas[editandoId]?.itens || [])
        .map((i) => i.pergunta)
        .filter(Boolean);
      setRespostasEdicao((antes) =>
        aplicarMudancaResposta(antes, perguntas, {
          ...resposta,
          perguntaId: resposta.perguntaId,
        }),
      );
      setFaltando((antes) => {
        if (!antes.has(resposta.perguntaId)) return antes;
        const depois = new Set(antes);
        depois.delete(resposta.perguntaId);
        return depois;
      });
    },
    [fichas, editandoId],
  );

  const salvarEdicao = useCallback(async () => {
    const ficha = fichas[editandoId];
    if (!roleUserId || !ficha) {
      toast.error(
        "Não é possível salvar: roleUserId ausente ou ficha não carregada.",
      );
      return;
    }
    // F5 em .../editar: campos ainda não carregados; salvar gravaria respostas vazias.
    if (emRota && edicaoIniciadaRef.current !== editandoId) return;
    const linhas = [];
    const pendentes = new Set();
    for (const item of sortFichaItens(ficha)) {
      if (!perguntaFilhaVisivel(item.pergunta, respostasEdicao)) continue;
      const resposta = respostasEdicao[item.pergunta.id];
      if (item.obrigatorio && !isRespostaPreenchida(item.pergunta, resposta))
        pendentes.add(item.pergunta.id);
      linhas.push(...buildRespostaApiRows(item.pergunta, resposta));
    }
    setFaltando(pendentes);
    if (pendentes.size > 0) {
      toast.error("Preencha todas as perguntas obrigatórias.");
      return;
    }
    setSalvando(true);
    try {
      await anamneseApi.editPaciente(pacienteId, editandoId, roleUserId, {
        respostas: linhas,
        observacoes: observacoesEdicao,
      });
      toast.success("Anamnese atualizada com sucesso!");
      sairDaEdicao(true);
    } catch (e) {
      toast.error(e?.message || "Erro ao salvar anamnese.");
    } finally {
      setSalvando(false);
    }
  }, [
    editandoId,
    fichas,
    roleUserId,
    respostasEdicao,
    observacoesEdicao,
    toast,
    sairDaEdicao,
    pacienteId,
    emRota,
  ]);

  const rotulos = useMemo(
    () => (linha) => {
      const quando =
        (linha.dataHora &&
          formatarInstante(linha.dataHora, fuso, "dataHora")) ||
        "sem data";
      const situacao = linha.assinaturaPaciente
        ? "Assinada"
        : "Aguardando assinatura";
      return `${quando} · ${linha.anamneseNome || "Anamnese"} · ${situacao}`;
    },
    [fuso],
  );

  if (carregando) return <Carregando texto="Carregando anamneses..." />;

  if (anamneses.length === 0) {
    return (
      <div className="text-center py-12 text-[#94a3b8]">
        <ClipboardList className="w-10 h-10 mx-auto mb-2 opacity-30" />
        <p className="text-[14px] font-medium">Nenhuma anamnese preenchida</p>
        <p className="text-[12px] mt-1">
          Preencha uma ficha na jornada do paciente
        </p>
      </div>
    );
  }

  if (
    emRota &&
    rota.anamneseId != null &&
    !anamneses.some((a) => String(a.id) === rota.anamneseId)
  ) {
    return <NaoEncontrado />;
  }
  const atual =
    anamneses.find((a) => String(a.id) === String(escolhidaId)) || anamneses[0];
  const detalhe = detalhes[atual.id] || atual;

  if (editandoId != null && String(editandoId) === String(atual.id)) {
    if (emRota && edicaoIniciadaRef.current !== editandoId) {
      if (String(falhaCargaId) !== String(atual.id))
        return <Carregando texto="Carregando anamnese..." />;
      return (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-[13px] text-[#64748b]">
          <span>Não foi possível carregar a anamnese.</span>
          <button
            type="button"
            onClick={sairDaEdicao}
            className="font-semibold text-slate-500 hover:text-slate-700"
          >
            Cancelar
          </button>
        </div>
      );
    }
    return (
      <FormularioEdicao
        ficha={fichas[atual.id]}
        respostas={respostasEdicao}
        observacoes={observacoesEdicao}
        faltando={faltando}
        salvando={salvando}
        sexo={pacienteSexo}
        aoCancelar={sairDaEdicao}
        aoSalvar={salvarEdicao}
        aoMudarObservacoes={setObservacoesEdicao}
        aoResponder={responder}
      />
    );
  }

  const trocarPreenchimento = (e) => {
    if (emRota) irPara(caminhos.pacienteAnamnese(pacienteId, e.target.value));
    else setEscolhidaLocal(e.target.value);
  };
  return (
    <div className="space-y-4">
      <label className="block min-w-0">
        <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
          Preenchimentos
        </span>
        <select
          value={atual.id}
          onChange={trocarPreenchimento}
          className="w-full max-w-xl rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] text-slate-800 outline-none focus:border-[#00a88e]"
        >
          {anamneses.map((an) => (
            <option key={an.id} value={an.id}>
              {rotulos(an)}
            </option>
          ))}
        </select>
      </label>
      <AnamneseDocumentoView
        pacienteId={pacienteId}
        preenchimentoId={atual.id}
        pacienteTelefone={pacienteTelefone}
        anamneseId={idDoTemplate(detalhe, atual)}
        onModificar={
          !atual.preenchidoPorPaciente && fichas[atual.id]
            ? () => iniciarEdicao(atual.id, detalhe)
            : undefined
        }
      />
    </div>
  );
}
