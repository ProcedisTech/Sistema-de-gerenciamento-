import React, { useEffect, useMemo, useState } from "react";
import { Loader2, X } from "lucide-react";
import {
  atualizarRelatoAcompanhamento,
  buscarRelatoPorSessao,
  criarRelatoAcompanhamento,
  getApiErrorDetail,
} from "../../services/api.js";
import { usePapel } from "../../hooks/usePapel.js";
import { PERMISSOES } from "../../constants/permissoes.js";
import { Switch } from "../shared/Switch.jsx";

const AVISO_SEM_PACIENTE =
  "O paciente desta sessão não foi identificado. Abra a sessão de novo e repita a ação.";
const FORM_VAZIO = {
  evolucao: "",
  reacoes: "",
  observacoes: "",
  podeProsseguir: false,
};
const CAMPOS = [
  ["evolucao", "Evolução desde a última sessão"],
  ["reacoes", "Reações ou intercorrências"],
  ["observacoes", "Observações gerais"],
];
const AREA =
  "w-full resize-y rounded-xl border border-slate-200 bg-[#f4f9f8] px-3 py-2 text-sm text-slate-800 focus:border-[#00a88e] focus:outline-none focus:ring-2 focus:ring-[#00a88e]/20 read-only:cursor-default";
const BTN =
  "inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60";
const BTN_PRINCIPAL = `${BTN} bg-[#00a88e] text-white hover:bg-[#009880]`;
const BTN_SECUNDARIO = `${BTN} border border-slate-200 bg-white text-[#007a69] hover:bg-slate-50`;
const BTN_ATENCAO = `${BTN} bg-amber-500 text-white hover:bg-amber-600`;

const textoOuVazio = (v) => (typeof v === "string" ? v : "");

function formDe(relato) {
  return {
    evolucao: textoOuVazio(relato?.evolucao),
    reacoes: textoOuVazio(relato?.reacoes),
    observacoes: textoOuVazio(relato?.observacoes),
    podeProsseguir: Boolean(relato?.podeProsseguir),
  };
}

function mensagemDe(err, fixa) {
  return getApiErrorDetail(err) || err?.message || fixa;
}

function Aviso({ tipo, children }) {
  const cor =
    tipo === "erro"
      ? "border-red-200 bg-red-50 text-red-800"
      : "border-emerald-200 bg-emerald-50 text-emerald-800";
  return (
    <div
      role={tipo === "erro" ? "alert" : "status"}
      className={`rounded-xl border px-3 py-2 text-sm font-bold ${cor}`}
    >
      {children}
    </div>
  );
}

function CartaoLeitura({ titulo, valor, forte = false }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-[#f4f9f8] px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {titulo}
      </p>
      <p
        className={`mt-1 whitespace-pre-line text-sm text-slate-800 ${forte ? "font-bold" : ""}`}
      >
        {valor}
      </p>
    </div>
  );
}

function Acao({ estilo, ...resto }) {
  return <button type="button" {...resto} className={estilo} />;
}

function useFecharComEscape(ativo, acao) {
  useEffect(() => {
    if (!ativo) return undefined;
    const ouvir = (ev) => ev.key === "Escape" && acao?.();
    document.addEventListener("keydown", ouvir);
    return () => document.removeEventListener("keydown", ouvir);
  }, [ativo, acao]);
}

export function RelatoAcompanhamentoModal(props) {
  const { isOpen, onClose } = props;
  const { procedimentoFeitoId, pacienteId, procedures } = props;
  const { onConfirmProsseguir, onAjustarPlano } = props;
  const { hasPerm } = usePapel();
  const podeEditar = Boolean(isOpen && hasPerm(PERMISSOES.PRONTUARIO_EDITAR));

  const [escolhido, setEscolhido] = useState("");
  const [carga, setCarga] = useState(null);
  const [form, setForm] = useState(FORM_VAZIO);
  const [editando, setEditando] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");

  const semSessaoInformada =
    procedimentoFeitoId == null || procedimentoFeitoId === "";
  const sessaoId = semSessaoInformada ? escolhido : String(procedimentoFeitoId);
  const temPaciente = pacienteId != null && pacienteId !== "";
  // O relato só vale para a sessão a que pertence; outra sessão => sem relato.
  const relato = carga?.sessaoId === String(sessaoId) ? carga.dados : null;

  const opcoes = useMemo(() => {
    const validos = (Array.isArray(procedures) ? procedures : [])
      .map((p) => ({
        valor: p?.id ?? p?.procedimentoFeitoId ?? p?.procedimentoId,
        rotulo: String(p?.procedimentoNome ?? p?.nome ?? "").trim(),
      }))
      .filter((o) => o.valor != null && o.valor !== "" && o.rotulo)
      .map((o) => ({ ...o, valor: String(o.valor) }));
    return [{ valor: "", rotulo: "Selecione o procedimento..." }, ...validos];
  }, [procedures]);

  useFecharComEscape(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return undefined;
    setCarga(null);
    setForm(FORM_VAZIO);
    setEditando(false);
    setCarregando(false);
    setErro("");
    setSucesso("");
    if (!sessaoId || !temPaciente) return undefined;
    let descartado = false;
    setCarregando(true);
    buscarRelatoPorSessao(sessaoId).then(
      (dados) => {
        if (descartado) return;
        setCarga({ sessaoId: String(sessaoId), dados });
        setForm(formDe(dados));
        setCarregando(false);
      },
      (err) => {
        if (descartado) return;
        if (err?.status !== 404) {
          setErro(
            mensagemDe(err, "Não foi possível carregar o relato desta sessão."),
          );
        }
        setCarregando(false);
      },
    );
    return () => {
      descartado = true;
    };
  }, [isOpen, sessaoId, temPaciente]);

  if (!isOpen) return null;

  const trocarProcedimento = (e) => {
    setEscolhido(e.target.value);
    setErro("");
    setSucesso("");
  };

  const salvar = async (e) => {
    e.preventDefault();
    if (!podeEditar || salvando) return;
    setSucesso("");
    if (!sessaoId) {
      setErro("Selecione o procedimento");
      return;
    }
    if (!temPaciente) {
      setErro("Sessão inválida para salvar o acompanhamento.");
      return;
    }
    const corpo = {
      procedimentoFeitoId: String(sessaoId),
      pacienteId: String(pacienteId),
      evolucao: form.evolucao,
      reacoes: form.reacoes,
      observacoes: form.observacoes,
      podeProsseguir: form.podeProsseguir,
    };
    const id = relato?.relatoAcompanhamentoId;
    setErro("");
    setSalvando(true);
    try {
      const resposta = id
        ? await atualizarRelatoAcompanhamento(id, corpo)
        : await criarRelatoAcompanhamento(corpo);
      const salvo = resposta && typeof resposta === "object" ? resposta : corpo;
      setCarga({ sessaoId: String(sessaoId), dados: salvo });
      setForm(formDe(salvo));
      setEditando(false);
      setSucesso(
        id ? "Relato atualizado com sucesso." : "Relato salvo com sucesso.",
      );
    } catch (err) {
      setErro(
        mensagemDe(err, "Não foi possível salvar o relato de acompanhamento."),
      );
    } finally {
      setSalvando(false);
    }
  };

  const cancelarEdicao = () => {
    setForm(formDe(relato));
    setEditando(false);
    setErro("");
  };

  const mostrarFormulario = !relato || editando;
  const aviso = erro || (!temPaciente ? AVISO_SEM_PACIENTE : "");
  const campoTravado = !podeEditar || salvando;

  const marcarApto = (valor) =>
    setForm((f) => ({ ...f, podeProsseguir: valor }));
  const digitar = (chave) => (e) =>
    setForm((f) => ({ ...f, [chave]: e.target.value }));

  const formulario = (
    <form onSubmit={salvar} className="space-y-4">
      {CAMPOS.map(([chave, rotulo]) => (
        <div key={chave}>
          <label
            htmlFor={`relato-${chave}`}
            className="mb-1 block text-sm font-bold text-[#00a88e]"
          >
            {rotulo}
          </label>
          <textarea
            id={`relato-${chave}`}
            rows={4}
            value={form[chave]}
            readOnly={campoTravado}
            onChange={digitar(chave)}
            className={AREA}
          />
        </div>
      ))}
      <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-slate-800">
            Paciente apto para próxima sessão
          </p>
          <p className="text-slate-500 text-xs">
            {form.podeProsseguir
              ? "Apto para próxima sessão"
              : "Necessita ajuste no plano"}
          </p>
        </div>
        <Switch
          checked={form.podeProsseguir}
          onChange={marcarApto}
          disabled={campoTravado}
          ariaLabel="Paciente apto para próxima sessão"
        />
      </div>
      {podeEditar && (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          {relato && (
            <Acao
              onClick={cancelarEdicao}
              estilo={`${BTN_SECUNDARIO} w-full sm:w-auto`}
            >
              Cancelar edição
            </Acao>
          )}
          <Acao
            type="submit"
            disabled={salvando || !sessaoId || !temPaciente}
            estilo={`${BTN_PRINCIPAL} w-full sm:w-auto`}
          >
            {salvando && <Loader2 className="size-4 animate-spin" />}
            Salvar relato
          </Acao>
        </div>
      )}
    </form>
  );

  const leitura = relato && (
    <div className="space-y-3">
      {CAMPOS.map(([chave, rotulo]) => (
        <CartaoLeitura
          key={chave}
          titulo={rotulo}
          valor={textoOuVazio(relato[chave]) || "—"}
        />
      ))}
      <CartaoLeitura
        titulo="Paciente apto para próxima sessão"
        valor={relato.podeProsseguir ? "Sim" : "Não"}
        forte
      />
      {podeEditar && (
        <Acao
          onClick={() => setEditando(true)}
          estilo={`${BTN_SECUNDARIO} w-full`}
        >
          Editar
        </Acao>
      )}
    </div>
  );

  let miolo = formulario;
  if (carregando) {
    miolo = (
      <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-600">
        <Loader2 className="size-5 animate-spin text-[#00a88e]" />
        <span>Carregando relato...</span>
      </div>
    );
  } else if (!mostrarFormulario) {
    miolo = leitura;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="relato-titulo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="relato-titulo" className="text-lg font-bold text-slate-900">
              Relato de acompanhamento
            </h2>
            <p className="text-slate-500 text-xs">
              {sessaoId ? `Sessão #${String(sessaoId).slice(0, 8)}` : "Sessão"}
            </p>
          </div>
          <Acao
            aria-label="Fechar"
            onClick={() => onClose?.()}
            estilo="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="size-5" />
          </Acao>
        </div>
        <div className="max-h-[70vh] space-y-4 overflow-y-auto px-5 py-4">
          {semSessaoInformada && (
            <div>
              <label
                htmlFor="relato-procedimento"
                className="mb-1 block text-sm font-bold text-[#00a88e]"
              >
                Procedimento da sessão
              </label>
              <select
                id="relato-procedimento"
                value={escolhido}
                onChange={trocarProcedimento}
                className={AREA}
              >
                {opcoes.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.rotulo}
                  </option>
                ))}
              </select>
            </div>
          )}
          {aviso && <Aviso tipo="erro">{aviso}</Aviso>}
          {sucesso && <Aviso tipo="sucesso">{sucesso}</Aviso>}
          {miolo}
        </div>
        {relato && (
          <div className="border-t border-slate-200 px-5 py-4">
            <Acao
              onClick={
                relato.podeProsseguir ? onConfirmProsseguir : onAjustarPlano
              }
              estilo={`${relato.podeProsseguir ? BTN_PRINCIPAL : BTN_ATENCAO} w-full`}
            >
              {relato.podeProsseguir
                ? "Prosseguir para Execução"
                : "Ajustar Plano"}
            </Acao>
          </div>
        )}
      </div>
    </div>
  );
}
