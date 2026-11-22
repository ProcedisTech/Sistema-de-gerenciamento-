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

export function RelatoAcompanhamentoModal({
  isOpen,
  onClose,
  procedimentoFeitoId,
  pacienteId,
  procedures,
  onConfirmProsseguir,
  onAjustarPlano,
}) {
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
    if (!Array.isArray(procedures)) return [];
    return procedures
      .map((p) => ({
        id: p?.id ?? p?.procedimentoFeitoId ?? p?.procedimentoId,
        rotulo: String(p?.procedimentoNome ?? p?.nome ?? "").trim(),
      }))
      .filter((o) => o.id != null && o.id !== "" && o.rotulo);
  }, [procedures]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const aoTeclar = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;
    setForm(FORM_VAZIO);
    setEditando(false);
    setErro("");
    setSucesso("");
    if (!sessaoId || !temPaciente) {
      setCarregando(false);
      return undefined;
    }
    let cancelado = false;
    setCarregando(true);
    buscarRelatoPorSessao(String(sessaoId))
      .then((dados) => {
        if (cancelado) return;
        setCarga({ sessaoId: String(sessaoId), dados });
        setForm(formDe(dados));
      })
      .catch((err) => {
        if (cancelado || err?.status === 404) return;
        setErro(
          mensagemDe(err, "Não foi possível carregar o relato desta sessão."),
        );
      })
      .finally(() => {
        if (!cancelado) setCarregando(false);
      });
    return () => {
      cancelado = true;
      setCarga(null);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="relato-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="relato-titulo" className="text-lg font-bold text-slate-900">
              Relato de acompanhamento
            </h2>
            <p className="text-xs text-slate-500">
              {sessaoId ? `Sessão #${String(sessaoId).slice(0, 8)}` : "Sessão"}
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar"
            onClick={() => onClose?.()}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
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
                <option value="">Selecione o procedimento...</option>
                {opcoes.map((o) => (
                  <option key={o.id} value={String(o.id)}>
                    {o.rotulo}
                  </option>
                ))}
              </select>
            </div>
          )}

          {aviso && <Aviso tipo="erro">{aviso}</Aviso>}
          {sucesso && <Aviso tipo="sucesso">{sucesso}</Aviso>}

          {carregando ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-600">
              <Loader2
                className="h-5 w-5 animate-spin text-[#00a88e]"
                aria-hidden
              />
              <span>Carregando relato...</span>
            </div>
          ) : mostrarFormulario ? (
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
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [chave]: e.target.value }))
                    }
                    className={AREA}
                  />
                </div>
              ))}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Paciente apto para próxima sessão
                  </p>
                  <p className="text-xs text-slate-500">
                    {form.podeProsseguir
                      ? "Apto para próxima sessão"
                      : "Necessita ajuste no plano"}
                  </p>
                </div>
                <Switch
                  ariaLabel="Paciente apto para próxima sessão"
                  checked={form.podeProsseguir}
                  disabled={campoTravado}
                  onChange={(v) =>
                    setForm((f) => ({ ...f, podeProsseguir: v }))
                  }
                />
              </div>
              {podeEditar && (
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  {relato && (
                    <button
                      type="button"
                      onClick={cancelarEdicao}
                      className={BTN_SECUNDARIO}
                    >
                      Cancelar edição
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={salvando || !sessaoId || !temPaciente}
                    className={BTN_PRINCIPAL}
                  >
                    {salvando && (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    )}
                    Salvar relato
                  </button>
                </div>
              )}
            </form>
          ) : (
            <div className="space-y-3">
              <CartaoLeitura
                titulo="Evolução desde a última sessão"
                valor={form.evolucao || "—"}
              />
              <CartaoLeitura
                titulo="Reações ou intercorrências"
                valor={form.reacoes || "—"}
              />
              <CartaoLeitura
                titulo="Observações gerais"
                valor={form.observacoes || "—"}
              />
              <CartaoLeitura
                titulo="Paciente apto para próxima sessão"
                valor={relato.podeProsseguir ? "Sim" : "Não"}
                forte
              />
              {podeEditar && (
                <button
                  type="button"
                  onClick={() => setEditando(true)}
                  className={`${BTN_SECUNDARIO} w-full`}
                >
                  Editar
                </button>
              )}
            </div>
          )}
        </div>

        {!carregando && relato && (
          <div className="border-t border-slate-200 px-5 py-4">
            {relato.podeProsseguir ? (
              <button
                type="button"
                onClick={onConfirmProsseguir}
                className={`${BTN_PRINCIPAL} w-full`}
              >
                Prosseguir para Execução
              </button>
            ) : (
              <button
                type="button"
                onClick={onAjustarPlano}
                className={`${BTN_ATENCAO} w-full`}
              >
                Ajustar Plano
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
