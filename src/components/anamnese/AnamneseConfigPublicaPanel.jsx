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

function paginaDoQr(imagem, link) {
  return `<!DOCTYPE html>
<html><head><title>Imprimir QR Code</title>
<style>body{font-family:sans-serif;text-align:center;padding:40px}img{width:300px;height:300px}</style>
</head><body>
<h1>Acesso ao Portal do Paciente</h1>
<p>Escaneie o QR Code abaixo com a câmera do seu celular.</p>
<img src="${escapaHtml(imagem)}" alt="QR Code" />
<p>${escapaHtml(link)}</p>
<script>window.onload=function(){window.print();setTimeout(function(){window.close()},500)}</script>
</body></html>`;
}

function formDaResposta(resposta) {
  return Object.fromEntries(
    Object.entries(INICIAL).map(([campo, padrao]) => [
      campo,
      resposta?.[campo] ?? padrao,
    ]),
  );
}

// Carga, edição e gravação das preferências do portal.
function usePreferenciasPortal(podeEditar) {
  const avisos = useToast();
  const [form, setForm] = useState(INICIAL);
  const [fichas, setFichas] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let descartado = false;
    async function buscarTudo() {
      try {
        const [preferencias, modelos] = await Promise.all([
          acessoPublicoApi.buscar(),
          anamneseApi.listarFichas(),
        ]);
        if (descartado) return;
        setForm(formDaResposta(preferencias));
        setFichas(modelos ?? []);
      } catch {
        if (descartado) return;
        avisos.error("Erro ao carregar configurações de acesso público.");
      }
      if (!descartado) setCarregando(false);
    }
    buscarTudo();
    return () => {
      descartado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mudar = (campo, valor) =>
    setForm((anterior) => ({ ...anterior, [campo]: valor }));

  async function salvar(evento) {
    evento.preventDefault();
    if (salvando || !podeEditar) return;
    setSalvando(true);
    try {
      await acessoPublicoApi.atualizar({
        ...form,
        validadeAnamneseDias: Number(form.validadeAnamneseDias),
        anamnesePadraoId: form.anamnesePadraoId || null,
      });
      avisos.success("Configurações salvas com sucesso!");
    } catch {
      avisos.error("Erro ao salvar as configurações.");
    } finally {
      setSalvando(false);
    }
  }

  return { form, fichas, carregando, salvando, mudar, salvar };
}

function useCopiaDeLink(link) {
  const avisos = useToast();
  const [copiado, setCopiado] = useState(false);
  const relogio = useRef(null);
  useEffect(() => () => clearTimeout(relogio.current), []);

  async function copiar() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    avisos.success("Link copiado com sucesso!");
    clearTimeout(relogio.current);
    setCopiado(true);
    relogio.current = setTimeout(setCopiado, 2000, false);
  }

  return [copiado, copiar];
}

function Botao({ estilo = btnSecundario, tipo = "button", ...resto }) {
  return <button type={tipo} className={estilo} {...resto} />;
}

function SecaoEndereco({ slug, copiado, aoCopiar }) {
  const Icone = copiado ? Check : Copy;
  return (
    <Secao
      icone={Link2}
      titulo="Endereço público"
      subtitulo="Link compartilhado com os pacientes"
    >
      <div className="flex items-center gap-2">
        <div className="flex-1 select-all rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
          {slug ? `procedi.app/a/${slug}` : "Slug não configurado"}
        </div>
        <Botao disabled={!slug} onClick={aoCopiar}>
          <Icone
            size={16}
            {...(copiado && { className: "text-emerald-600" })}
            aria-hidden="true"
          />
          Copiar
        </Botao>
      </div>
    </Secao>
  );
}

function SecaoFicha({ fichas, escolhida, travada, aoEscolher }) {
  const opcoes = [{ id: "", nome: "-- Selecione uma ficha --" }, ...fichas];
  return (
    <Secao
      icone={CreditCard}
      titulo="Ficha de anamnese"
      subtitulo="Modelo exibido quando nenhuma ficha específica foi vinculada"
    >
      <select
        className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        disabled={travada}
        value={escolhida}
        onChange={(evento) => aoEscolher(evento.target.value)}
      >
        {opcoes.map(({ id, nome }) => (
          <option key={id} value={id}>
            {nome}
          </option>
        ))}
      </select>
    </Secao>
  );
}

function SecaoValidade({ atual, travada, aoEscolher }) {
  return (
    <Secao
      icone={Clock}
      titulo="Validade da ficha"
      subtitulo="Prazo antes de solicitar novo preenchimento"
    >
      <div className="flex flex-wrap gap-2">
        {VALIDADES.map((opcao) => {
          const cores =
            opcao.dias === Number(atual)
              ? "border-emerald-500 bg-emerald-100 text-emerald-800"
              : "border-slate-300 bg-white text-slate-600";
          return (
            <Botao
              key={opcao.dias}
              estilo={`rounded-full border px-4 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${cores}`}
              disabled={travada}
              onClick={() => aoEscolher(opcao.dias)}
            >
              {opcao.rotulo}
            </Botao>
          );
        })}
      </div>
    </Secao>
  );
}

function CartaoQr({ slug, link }) {
  const moldura = useRef(null);
  const imagem = () =>
    moldura.current?.querySelector("canvas")?.toDataURL("image/png");

  function baixar() {
    const ancora = Object.assign(document.createElement("a"), {
      href: imagem(),
      download: `qrcode_${slug}.png`,
    });
    ancora.click();
  }

  function imprimir() {
    const janela = window.open("", "_blank", "width=800,height=800");
    if (!janela) return;
    janela.document.write(paginaDoQr(imagem(), link));
    janela.document.close();
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div
        ref={moldura}
        className="rounded-xl border border-slate-200 bg-slate-100 p-3"
      >
        <QRCodeCanvas value={link} size={120} />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-semibold text-slate-800">
          QR Code de acesso ao portal
        </p>
        <p className="text-sm text-slate-500">
          Imprima e deixe na recepção. O paciente lê o código, informa o CPF e
          completa a ficha no próprio celular.
        </p>
        <div className="flex gap-2">
          <Botao onClick={baixar}>
            <Download size={14} aria-hidden="true" />
            Baixar
          </Botao>
          <Botao onClick={imprimir}>
            <Printer size={14} aria-hidden="true" />
            Imprimir
          </Botao>
        </div>
      </div>
    </div>
  );
}

function SecaoQr({ slug, link }) {
  return (
    <Secao
      icone={QrCode}
      titulo="QR Code"
      selo={slug ? "Ativo" : null}
      subtitulo="Para impressão na recepção"
    >
      {slug ? (
        <CartaoQr slug={slug} link={link} />
      ) : (
        <p className="text-sm italic text-slate-500">
          Nenhum identificador configurado para gerar o QR Code.
        </p>
      )}
    </Secao>
  );
}

function SecaoNotificacoes({ valores, travada, aoMudar }) {
  return (
    <Secao
      icone={Bell}
      titulo="Notificações"
      subtitulo="Alertas sobre atividade no portal"
      ultima
    >
      <div className="space-y-4">
        {NOTIFICACOES.map((aviso) => (
          <div
            key={aviso.campo}
            className="flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-semibold text-slate-800">
                {aviso.titulo}
              </p>
              <p className="text-xs text-slate-500">{aviso.texto}</p>
            </div>
            <Interruptor
              ligado={valores[aviso.campo]}
              desativado={travada}
              onChange={() => aoMudar(aviso.campo, !valores[aviso.campo])}
            />
          </div>
        ))}
      </div>
    </Secao>
  );
}

function Cabecalho({ travado, link }) {
  const avisos = useToast();

  function abrirPortal() {
    if (link) window.open(link, "_blank");
    else avisos.error("É necessário ter um identificador (slug) configurado.");
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Acesso público</h2>
        <p className="text-sm text-slate-500">
          Configure o portal onde seus pacientes preenchem a anamnese sem
          precisar de login.
        </p>
      </div>
      <Botao estilo={btnPrincipal} disabled={travado} onClick={abrirPortal}>
        <ExternalLink size={16} aria-hidden="true" />
        Abrir portal
      </Botao>
    </header>
  );
}

function Rodape({ travado, salvando }) {
  const oculto = salvando ? "invisible" : "";
  return (
    <footer className="flex justify-end border-t border-slate-200 bg-white px-6 py-4 shadow-[0_-2px_6px_rgba(0,0,0,0.04)]">
      <Botao
        tipo="submit"
        estilo={`${btnPrincipal} relative`}
        disabled={travado || salvando}
      >
        <span className={`inline-flex items-center gap-2 ${oculto}`}>
          <Save size={16} aria-hidden="true" />
          Salvar alterações
        </span>
        {salvando && (
          <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-teal-800">
            <Loader2 size={16} className="animate-spin" aria-hidden="true" />
          </span>
        )}
      </Botao>
    </footer>
  );
}

export function AnamneseConfigPublicaPanel() {
  const { hasPerm } = usePapel();
  const podeEditar = hasPerm(PERMISSOES.ANAMNESE_MODELO_EDITAR);
  const { form, fichas, carregando, salvando, mudar, salvar } =
    usePreferenciasPortal(podeEditar);
  const { slug } = form;
  const link = slug ? `${window.location.origin}/anamnese?clinic=${slug}` : "";
  const [copiado, copiar] = useCopiaDeLink(link);

  return (
    <form className="flex h-full flex-col bg-slate-50" onSubmit={salvar}>
      <Cabecalho travado={carregando} link={link} />

      <div className="flex-1 overflow-y-auto p-6">
        {carregando ? (
          <ConfigFormSectionsSkeleton sections={3} />
        ) : (
          <div className="rounded-2xl bg-white px-6 shadow-sm">
            <SecaoEndereco slug={slug} copiado={copiado} aoCopiar={copiar} />
            <SecaoFicha
              fichas={fichas}
              escolhida={form.anamnesePadraoId}
              travada={!podeEditar}
              aoEscolher={(id) => mudar("anamnesePadraoId", id)}
            />
            <SecaoValidade
              atual={form.validadeAnamneseDias}
              travada={!podeEditar}
              aoEscolher={(dias) => mudar("validadeAnamneseDias", dias)}
            />
            <SecaoQr slug={slug} link={link} />
            <SecaoNotificacoes
              valores={form}
              travada={!podeEditar}
              aoMudar={mudar}
            />
          </div>
        )}
      </div>

      <Rodape travado={carregando || !podeEditar} salvando={salvando} />
    </form>
  );
}
