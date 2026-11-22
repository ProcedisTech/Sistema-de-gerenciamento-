import React, { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import {
  Bell,
  Check,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Link2,
  Loader2,
  Printer,
  QrCode,
  Save,
} from "lucide-react";
import { acessoPublicoApi, anamneseApi } from "../../services/api";
import { useToast } from "../../contexts/useToast";
import { usePapel } from "../../hooks/usePapel.js";
import { PERMISSOES } from "../../constants/permissoes.js";
import { ConfigFormSectionsSkeleton } from "../shared/ConfigPanelSkeletons";

const VALIDADES = [
  { rotulo: "1 mês", dias: 30 },
  { rotulo: "3 meses", dias: 90 },
  { rotulo: "6 meses", dias: 180 },
  { rotulo: "1 ano", dias: 365 },
  { rotulo: "Nunca", dias: 0 },
];

const NOTIFICACOES = [
  {
    campo: "notificarNovaFicha",
    titulo: "Notificar ao receber nova ficha",
    texto: "Alerta no painel quando um paciente enviar a anamnese",
  },
  {
    campo: "notificarVencimento",
    titulo: "Lembrete de fichas a vencer",
    texto: "Aviso 7 dias antes do prazo de validade expirar",
  },
];

const INICIAL = {
  slug: "",
  validadeAnamneseDias: 180,
  anamnesePadraoId: "",
  notificarNovaFicha: true,
  notificarVencimento: true,
};

// Texto do servidor entra no HTML da janela de impressão: escapa para não executar script.
const escapaHtml = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );

const btnSecundario =
  "inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";
const btnPrincipal =
  "inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50";

function Secao({ icone: Icone, titulo, subtitulo, selo, ultima, children }) {
  return (
    <section
      className={`flex flex-col gap-4 py-6 md:flex-row md:items-start ${ultima ? "" : "border-b border-slate-100"}`}
    >
      <div className="flex items-start gap-3 md:w-1/3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          {React.createElement(Icone, { size: 18, "aria-hidden": true })}
        </span>
        <div>
          <h3 className="flex items-center gap-2 font-bold text-slate-800">
            {titulo}
            {selo && (
              <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                {selo}
              </span>
            )}
          </h3>
          <p className="text-sm text-slate-500">{subtitulo}</p>
        </div>
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function Interruptor({ ligado, onChange, desativado }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={ligado}
      disabled={desativado}
      onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:cursor-not-allowed disabled:opacity-50 ${
        ligado ? "bg-teal-600" : "bg-slate-200"
      }`}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
          ligado ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

export function AnamneseConfigPublicaPanel() {
  const toast = useToast();
  const { hasPerm } = usePapel();
  const podeEditar = hasPerm(PERMISSOES.ANAMNESE_MODELO_EDITAR);

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [form, setForm] = useState(INICIAL);
  const [fichas, setFichas] = useState([]);
  const qrRef = useRef(null);
  const timerCopia = useRef(null);

  useEffect(() => {
    let ativo = true;
    Promise.all([acessoPublicoApi.buscar(), anamneseApi.listarFichas()])
      .then(([cfg, lista]) => {
        if (!ativo) return;
        setForm({
          slug: cfg?.slug ?? "",
          validadeAnamneseDias: cfg?.validadeAnamneseDias ?? 180,
          anamnesePadraoId: cfg?.anamnesePadraoId ?? "",
          notificarNovaFicha: cfg?.notificarNovaFicha ?? true,
          notificarVencimento: cfg?.notificarVencimento ?? true,
        });
        setFichas(lista ?? []);
      })
      .catch(() => {
        if (ativo)
          toast.error("Erro ao carregar configurações de acesso público.");
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
      clearTimeout(timerCopia.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { slug } = form;
  const link = slug ? `${window.location.origin}/anamnese?clinic=${slug}` : "";
  const mudar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const salvar = async (e) => {
    e.preventDefault();
    if (!podeEditar || salvando) return;
    setSalvando(true);
    try {
      await acessoPublicoApi.atualizar({
        slug: form.slug,
        validadeAnamneseDias: Number(form.validadeAnamneseDias),
        anamnesePadraoId: form.anamnesePadraoId || null,
        notificarNovaFicha: form.notificarNovaFicha,
        notificarVencimento: form.notificarVencimento,
      });
      toast.success("Configurações salvas com sucesso!");
    } catch {
      toast.error("Erro ao salvar as configurações.");
    } finally {
      setSalvando(false);
    }
  };

  const copiar = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    toast.success("Link copiado com sucesso!");
    setCopiado(true);
    clearTimeout(timerCopia.current);
    timerCopia.current = setTimeout(() => setCopiado(false), 2000);
  };

  const abrirPortal = () => {
    if (!link) {
      toast.error("É necessário ter um identificador (slug) configurado.");
      return;
    }
    window.open(link, "_blank");
  };

  const imagemQr = () =>
    qrRef.current?.querySelector("canvas")?.toDataURL("image/png");

  const baixar = () => {
    const a = document.createElement("a");
    a.href = imagemQr();
    a.download = `qrcode_${slug}.png`;
    a.click();
  };

  const imprimir = () => {
    const w = window.open("", "_blank", "width=800,height=800");
    if (!w) return;
    w.document.write(`<!DOCTYPE html>
<html><head><title>Imprimir QR Code</title>
<style>body{font-family:sans-serif;text-align:center;padding:40px}img{width:300px;height:300px}</style>
</head><body>
<h1>Acesso ao Portal do Paciente</h1>
<p>Escaneie o QR Code abaixo com a câmera do seu celular.</p>
<img src="${escapaHtml(imagemQr())}" alt="QR Code" />
<p>${escapaHtml(link)}</p>
<script>window.onload=function(){window.print();setTimeout(function(){window.close()},500)}</script>
</body></html>`);
    w.document.close();
  };

  return (
    <form onSubmit={salvar} className="flex h-full flex-col bg-slate-50">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-5">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Acesso público</h2>
          <p className="text-sm text-slate-500">
            Configure o portal onde seus pacientes preenchem a anamnese sem
            precisar de login.
          </p>
        </div>
        <button
          type="button"
          className={btnPrincipal}
          disabled={carregando}
          onClick={abrirPortal}
        >
          <ExternalLink size={16} aria-hidden="true" />
          Abrir portal
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {carregando ? (
          <ConfigFormSectionsSkeleton sections={3} />
        ) : (
          <div className="rounded-2xl bg-white px-6 shadow-sm">
            <Secao
              icone={Link2}
              titulo="Endereço público"
              subtitulo="Link compartilhado com os pacientes"
            >
              <div className="flex items-center gap-2">
                <div className="flex-1 select-all rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
                  {slug ? `procedi.app/a/${slug}` : "Slug não configurado"}
                </div>
                <button
                  type="button"
                  className={btnSecundario}
                  disabled={!slug}
                  onClick={copiar}
                >
                  {copiado ? (
                    <Check
                      size={16}
                      className="text-emerald-600"
                      aria-hidden="true"
                    />
                  ) : (
                    <Copy size={16} aria-hidden="true" />
                  )}
                  Copiar
                </button>
              </div>
            </Secao>

            <Secao
              icone={CreditCard}
              titulo="Ficha de anamnese"
              subtitulo="Modelo exibido quando nenhuma ficha específica foi vinculada"
            >
              <select
                value={form.anamnesePadraoId}
                disabled={!podeEditar}
                onChange={(e) => mudar("anamnesePadraoId", e.target.value)}
                className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">-- Selecione uma ficha --</option>
                {fichas.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </select>
            </Secao>

            <Secao
              icone={Clock}
              titulo="Validade da ficha"
              subtitulo="Prazo antes de solicitar novo preenchimento"
            >
              <div className="flex flex-wrap gap-2">
                {VALIDADES.map(({ rotulo, dias }) => {
                  const ativo = Number(form.validadeAnamneseDias) === dias;
                  return (
                    <button
                      key={dias}
                      type="button"
                      disabled={!podeEditar}
                      onClick={() => mudar("validadeAnamneseDias", dias)}
                      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        ativo
                          ? "border-emerald-500 bg-emerald-100 text-emerald-800"
                          : "border-slate-300 bg-white text-slate-600"
                      }`}
                    >
                      {rotulo}
                    </button>
                  );
                })}
              </div>
            </Secao>

            <Secao
              icone={QrCode}
              titulo="QR Code"
              selo={slug ? "Ativo" : null}
              subtitulo="Para impressão na recepção"
            >
              {slug ? (
                <div className="flex flex-wrap items-center gap-4">
                  <div
                    ref={qrRef}
                    className="rounded-xl border border-slate-200 bg-slate-100 p-3"
                  >
                    <QRCodeCanvas value={link} size={120} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="font-semibold text-slate-800">
                      QR Code de acesso ao portal
                    </p>
                    <p className="text-sm text-slate-500">
                      Imprima e deixe na recepção. O paciente lê o código,
                      informa o CPF e completa a ficha no próprio celular.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className={btnSecundario}
                        onClick={baixar}
                      >
                        <Download size={14} aria-hidden="true" />
                        Baixar
                      </button>
                      <button
                        type="button"
                        className={btnSecundario}
                        onClick={imprimir}
                      >
                        <Printer size={14} aria-hidden="true" />
                        Imprimir
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-sm italic text-slate-500">
                  Nenhum identificador configurado para gerar o QR Code.
                </p>
              )}
            </Secao>

            <Secao
              icone={Bell}
              titulo="Notificações"
              subtitulo="Alertas sobre atividade no portal"
              ultima
            >
              <div className="space-y-4">
                {NOTIFICACOES.map(({ campo, titulo, texto }) => (
                  <div
                    key={campo}
                    className="flex items-center justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {titulo}
                      </p>
                      <p className="text-xs text-slate-500">{texto}</p>
                    </div>
                    <Interruptor
                      ligado={form[campo]}
                      desativado={!podeEditar}
                      onChange={() => mudar(campo, !form[campo])}
                    />
                  </div>
                ))}
              </div>
            </Secao>
          </div>
        )}
      </div>

      <footer className="flex justify-end border-t border-slate-200 bg-white px-6 py-4 shadow-[0_-2px_6px_rgba(0,0,0,0.04)]">
        <button
          type="submit"
          disabled={carregando || salvando || !podeEditar}
          className={`${btnPrincipal} relative`}
        >
          <span
            className={`inline-flex items-center gap-2 ${salvando ? "invisible" : ""}`}
          >
            <Save size={16} aria-hidden="true" />
            Salvar alterações
          </span>
          {salvando && (
            <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-teal-800">
              <Loader2 size={16} className="animate-spin" aria-hidden="true" />
            </span>
          )}
        </button>
      </footer>
    </form>
  );
}
