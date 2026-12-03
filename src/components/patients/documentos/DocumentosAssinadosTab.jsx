import { useCallback, useEffect, useRef, useState } from "react";
import {
  Ban,
  ChevronDown,
  Download,
  FileClock,
  FilePen,
  FileText,
  FileX,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import DOMPurify from "dompurify";
import { getFreshToken } from "../../../services/api";
import { resolveApiUrl } from "../../../config/apiEnv.js";
import { useOrg } from "../../../contexts/OrgContext.jsx";
import { useAviso } from "../../../contexts/useAviso.js";
import { PREFIXO_AVISO } from "../../../services/avisos/tiposAviso.js";
import { generateTermoPdf } from "../../../utils/pdfGenerator";
import { replaceTermVariables } from "../../../utils/replaceTermVariables";
import { buildPacienteCtx } from "../../../utils/pacienteCtx";
import { formatarInstante } from "../../../utils/datasClinica";
import { TermoIntegridadeSelo } from "../../termos/TermoIntegridadeSelo.jsx";

const JANELA_INICIAL = 10;
const TAG_HTML = /<[a-z!/]/i;

const ICONE = {
  ASSINADO: { Icone: FilePen, caixa: "bg-[#e6f7f5] text-[#0f766e]" },
  RECUSADO: { Icone: FileX, caixa: "bg-red-50 text-red-700" },
  PENDENTE: { Icone: FileClock, caixa: "bg-amber-50 text-amber-700" },
  CANCELADO: { Icone: Ban, caixa: "bg-slate-100 text-slate-600" },
};
const ICONE_NULO = { Icone: FileText, caixa: "bg-[#e6f7f5] text-[#0f766e]" };

const PREFIXO = {
  ASSINADO: "Assinado em",
  RECUSADO: "Recusado em",
  PENDENTE: "Enviado em",
  CANCELADO: "Criado em",
};

const PILULA = {
  ASSINADO: {
    texto: "Assinado",
    classe: "border border-[#14B8A6] text-[#0f766e]",
  },
  RECUSADO: {
    texto: "Recusado pelo paciente",
    classe: "border border-red-200 bg-red-50 text-red-700",
  },
  PENDENTE: {
    texto: "Aguardando assinatura",
    classe: "border border-amber-200 bg-amber-50 text-amber-700",
  },
  CANCELADO: {
    texto: "Cancelado",
    classe: "border border-slate-200 bg-slate-100 text-slate-600",
  },
};

const APARELHO = {
  DISPOSITIVO_CLINICA: "Tablet da clínica",
  DISPOSITIVO_PROPRIO_LOCAL: "Celular do paciente, na clínica",
  DISPOSITIVO_PROPRIO_REMOTO: "Celular do paciente, por link",
};

async function buscarDocumentos(pacienteId, orgId) {
  const token = await getFreshToken();
  const res = await fetch(
    resolveApiUrl(
      `/api/v1/pacientes/${encodeURIComponent(String(pacienteId))}/documentos-assinados`,
    ),
    {
      headers: {
        Authorization: `Bearer ${token}`,
        "X-Org-Id": orgId,
      },
    },
  );
  if (!res.ok) throw new Error("falha");
  return res.json();
}

function hora(valor, fuso) {
  if (!valor) return "";
  return formatarInstante(valor, fuso, "dataHora");
}

function nomesProcedimentos(doc) {
  const lista = Array.isArray(doc.procedimentosVinculados)
    ? doc.procedimentosVinculados
    : [];
  if (lista.length > 0) {
    return lista
      .map((item) => item?.nomeProcedimento)
      .filter((nome) => nome != null);
  }
  if (doc.procedimentoNome) return [doc.procedimentoNome];
  return [];
}

function validade(doc, fuso) {
  if (doc.statusCodigo !== "ASSINADO") return null;
  if (doc.vigente && !doc.expiradaEm)
    return { texto: "Ativo", utilizado: false };
  const data = formatarInstante(doc.expiradaEm, fuso, "data");
  if (doc.vigente) return { texto: `Ativo até ${data}`, utilizado: false };
  return { texto: `Utilizado em ${data}`, utilizado: true };
}

function legendaIp(doc) {
  if (doc.ipOrigem) return "do aparelho do paciente";
  if (
    doc.statusCodigo === "ASSINADO" &&
    doc.metodoCodigo === "DISPOSITIVO_CLINICA"
  ) {
    return "assinado no tablet da clínica";
  }
  if (doc.statusCodigo === "ASSINADO") return null;
  return "sem assinatura do paciente";
}

function temAssinatura(valor) {
  return typeof valor === "string" && valor.length > 0;
}

function prefereMenosMovimento() {
  const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  return Boolean(media?.matches);
}

function animarEntrada(elemento) {
  if (
    !elemento ||
    typeof elemento.animate !== "function" ||
    prefereMenosMovimento()
  )
    return;
  elemento.animate(
    [
      { opacity: 0, transform: "translateY(8px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    { duration: 450, easing: "ease-out" },
  );
}

function Pilula({ status }) {
  const pilula = PILULA[status];
  if (!pilula) return null;
  return (
    <span
      className={`inline-flex min-h-6 items-center rounded-full px-2 text-[13px] ${pilula.classe}`}
    >
      {pilula.texto}
    </span>
  );
}

function Chips({ nomes, solto = false }) {
  if (nomes.length === 0) return null;
  return (
    <span className={solto ? "contents" : "flex flex-wrap gap-1"}>
      {nomes.map((nome, indice) => (
        <span
          key={`${nome}-${indice}`}
          className="rounded-full bg-slate-100 px-2 py-0.5 text-[13px] text-slate-700"
        >
          {nome}
        </span>
      ))}
    </span>
  );
}

function SeloValidade({ info }) {
  if (!info) return null;
  const classe = info.utilizado
    ? "border border-slate-200 bg-slate-100 text-slate-600"
    : "border border-[#14B8A6] text-[#0f766e]";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 text-[13px] ${classe}`}
    >
      {info.texto}
    </span>
  );
}

const LIMITE_TERMO = 1200;
const CLASSE_TITULO =
  "text-center font-extrabold text-[13.5px] tracking-widest text-[#0f172a]";
const CLASSE_TEXTO =
  "mx-auto max-w-[760px] break-words text-[15px] leading-[1.75] text-[#334155] [&_li]:mb-1 [&_ol]:my-[14px] [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-[14px] [&_p:last-child]:mb-0 [&_ul]:my-[14px] [&_ul]:list-disc [&_ul]:pl-5";

function mascararCpf(cpf) {
  const digitos = String(cpf ?? "").replace(/\D/g, "");
  if (digitos.length !== 11) return null;
  return `${digitos.slice(0, 3)}.***.***-${digitos.slice(9)}`;
}

function textoVisivel(snapshot) {
  return String(snapshot)
    .replace(/&nbsp;/gi, " ")
    .replace(/\u00A0/g, " ")
    .replace(/<[^>]*>/g, "");
}

function limparExibicao(snapshot) {
  return String(snapshot)
    .replace(/&nbsp;/gi, " ")
    .replace(/\u00A0/g, " ")
    .replace(/<p\b[^>]*>\s*(?:<br\s*\/?>\s*)*<\/p>/gi, "");
}

function tudoMaiusculo(texto) {
  const letras = Array.from(texto)
    .filter((caractere) => caractere.toLowerCase() !== caractere.toUpperCase())
    .join("");
  return letras !== "" && letras === letras.toUpperCase();
}

function contextoDoTermo(doc, paciente, clinicaInfo) {
  return {
    pac: buildPacienteCtx(paciente),
    clinica: clinicaInfo || {},
    prof: { nome: doc.profissionalNome || "" },
    procedimento: nomesProcedimentos(doc).join(", "),
  };
}

function marcarTituloHtml(html) {
  const re = /<p\b([^>]*)>([\s\S]*?)<\/p>/gi;
  let achado = re.exec(html);
  while (achado) {
    const visivel = achado[2]
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (visivel) {
      if (!tudoMaiusculo(visivel)) return html;
      const atributos = achado[1];
      const nova = /\sclass="/i.test(atributos)
        ? `<p${atributos.replace(/\sclass="/i, ` class="${CLASSE_TITULO} `)}>`
        : `<p class="${CLASSE_TITULO}"${atributos}>`;
      const fimAbre = achado.index + achado[0].indexOf(">") + 1;
      return html.slice(0, achado.index) + nova + html.slice(fimAbre);
    }
    achado = re.exec(html);
  }
  return html;
}

function separarTituloPuro(texto) {
  const partes = texto.split(/\n\s*\n/);
  const indice = partes.findIndex((parte) => parte.trim() !== "");
  if (indice === -1) return null;
  const titulo = partes[indice];
  const visivel = titulo
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!tudoMaiusculo(visivel)) return null;
  return { titulo, resto: partes.slice(indice + 1).join("\n\n") };
}

function prepararConteudo(doc, paciente, clinicaInfo) {
  const snapshot = doc.conteudoSnapshot;
  const longo = textoVisivel(snapshot).length > LIMITE_TERMO;
  const preenchido = replaceTermVariables(
    limparExibicao(snapshot),
    contextoDoTermo(doc, paciente, clinicaInfo),
    { preservarHtml: true, escapar: true, marcar: true },
  );
  if (!TAG_HTML.test(snapshot)) {
    const titulo = separarTituloPuro(preenchido);
    if (titulo) return { longo, puro: true, ...titulo };
    return { longo, puro: true, texto: preenchido };
  }
  return { longo, puro: false, html: marcarTituloHtml(preenchido) };
}

function htmlSeguro(html) {
  return DOMPurify.sanitize(html, { ADD_ATTR: ["class"] });
}

function TextoDoTermo({ preparado }) {
  if (preparado.puro && preparado.titulo != null) {
    return (
      <div className={CLASSE_TEXTO}>
        <p
          className="text-center font-extrabold text-[13.5px] tracking-widest text-[#0f172a]"
          dangerouslySetInnerHTML={{ __html: htmlSeguro(preparado.titulo) }}
        />
        {preparado.resto ? (
          <p
            className="whitespace-pre-line"
            dangerouslySetInnerHTML={{ __html: htmlSeguro(preparado.resto) }}
          />
        ) : null}
      </div>
    );
  }
  if (preparado.puro) {
    return (
      <p
        className={`${CLASSE_TEXTO} whitespace-pre-line`}
        dangerouslySetInnerHTML={{ __html: htmlSeguro(preparado.texto) }}
      />
    );
  }
  return (
    <div
      className={CLASSE_TEXTO}
      dangerouslySetInnerHTML={{ __html: htmlSeguro(preparado.html) }}
    />
  );
}

function Folha({ preparado, aberto, aoAlternar }) {
  const recortado = preparado.longo && !aberto;
  return (
    <div>
      <div
        className={
          recortado ? "relative max-h-[500px] overflow-hidden" : undefined
        }
      >
        <TextoDoTermo preparado={preparado} />
        {recortado ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white to-transparent" />
        ) : null}
      </div>
      {preparado.longo ? (
        <button
          type="button"
          aria-expanded={aberto}
          className="mt-3 inline-flex h-11 items-center gap-1 rounded-lg border border-[#99f6e4] bg-[#f0fdfa] px-3 text-[13px] font-semibold text-[#0f766e]"
          onClick={aoAlternar}
        >
          <ChevronDown
            className={`h-4 w-4 ${aberto ? "rotate-180" : ""}`}
            aria-hidden
          />
          {aberto ? "Recolher o termo" : "Ler o termo completo"}
        </button>
      ) : null}
    </div>
  );
}

function Faixa({ doc, fuso }) {
  const status = doc.statusCodigo;
  if (status === "ASSINADO") {
    const data = doc.expiradaEm
      ? formatarInstante(doc.expiradaEm, fuso, "data")
      : "";
    const texto = doc.vigente
      ? doc.expiradaEm
        ? `Assinado pelo paciente e pelo profissional · ativo até ${data}`
        : "Assinado pelo paciente e pelo profissional · ativo"
      : `Assinado pelo paciente e pelo profissional · utilizado em ${data}.`;
    return (
      <div className="flex items-start gap-2 rounded-xl border border-[#a7f3d0] bg-[#f0fdfa] px-3 py-2 text-[13px] font-bold text-[#0f766e]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>{texto}</span>
      </div>
    );
  }
  if (status === "RECUSADO") {
    if (!doc.dataAssinatura) return null;
    return (
      <div className="flex items-start gap-2 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[13px] font-bold text-[#991b1b]">
        <FileX className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>
          O paciente recusou este termo em {hora(doc.dataAssinatura, fuso)}.
        </span>
      </div>
    );
  }
  if (status === "PENDENTE") {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] font-bold text-amber-800">
        <FileClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>Aguardando a assinatura do paciente.</span>
      </div>
    );
  }
  if (status === "CANCELADO") {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-[13px] font-bold text-slate-600">
        <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <span>Cancelado antes da assinatura do paciente.</span>
      </div>
    );
  }
  return null;
}

function CaixaTraco({ recusou, aoCentro, children }) {
  return (
    <div
      className={`relative h-[112px] rounded-lg px-4 ${recusou ? "bg-[#fef2f2]" : "bg-slate-50"}`}
    >
      {recusou ? null : (
        <span className="absolute bottom-3 left-4 right-4 border-b border-slate-300" />
      )}
      <div
        className={`relative z-10 flex h-full w-full justify-center ${aoCentro ? "items-center" : "items-end pb-3"}`}
      >
        {children}
      </div>
    </div>
  );
}

function AssinaturaPaciente({ doc, fuso, cpf }) {
  const assinou = doc.statusCodigo === "ASSINADO";
  const recusou = doc.statusCodigo === "RECUSADO";
  const temImagem = assinou && temAssinatura(doc.assinaturaBase64);
  let miolo = null;
  if (recusou) {
    miolo = (
      <p className="text-center text-[13px] font-semibold text-[#991b1b]">
        Recusou o termo · sem assinatura
      </p>
    );
  } else if (temImagem) {
    miolo = (
      <img
        src={doc.assinaturaBase64}
        alt="Assinatura"
        className="max-h-[92px] object-contain"
      />
    );
  } else if (!assinou) {
    miolo = <p className="text-[13px] text-slate-500">Não assinou</p>;
  }
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3">
      <CaixaTraco recusou={recusou} aoCentro={!temImagem}>
        {miolo}
      </CaixaTraco>
      <p className="mt-2 font-bold text-slate-900">{doc.pacienteNome || "—"}</p>
      <p className="text-[13px] text-slate-600">
        {cpf ? `Paciente · CPF ${cpf}` : "Paciente"}
      </p>
      {assinou && doc.dataAssinatura ? (
        <p className="text-[13px] text-slate-500">
          assinou em {hora(doc.dataAssinatura, fuso)}
        </p>
      ) : null}
    </article>
  );
}

function AssinaturaProfissional({ doc, fuso }) {
  const temImagem = temAssinatura(doc.assinaturaProfissionalBase64);
  const horaProfissional = hora(doc.profissionalAssinouEm, fuso);
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3">
      <CaixaTraco aoCentro={!temImagem}>
        {temImagem ? (
          <img
            src={doc.assinaturaProfissionalBase64}
            alt="Assinatura do profissional"
            className="max-h-[92px] object-contain"
          />
        ) : null}
      </CaixaTraco>
      <p className="mt-2 font-bold text-slate-900">
        {doc.profissionalNome || "—"}
      </p>
      <p className="text-[13px] text-slate-600">Profissional responsável</p>
      {horaProfissional ? (
        <p className="text-[13px] text-slate-500">
          assinou em {horaProfissional}
        </p>
      ) : null}
    </article>
  );
}

function FotoValidacao({ url }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3">
      <img
        src={url}
        alt="Foto de validação"
        className="h-[104px] w-full rounded-lg object-cover"
      />
      <p className="mt-2 font-bold text-slate-900">Foto de Validação</p>
      <p className="text-[13px] text-slate-600">
        tirada no momento da assinatura
      </p>
    </article>
  );
}

function Celula({ rotulo, children }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {rotulo}
      </p>
      <div className="mt-1 min-w-0 break-words text-[13px] text-slate-800">
        {children}
      </div>
    </div>
  );
}

export function DocumentosAssinadosTab({
  pacienteId,
  paciente,
  clinicaInfo,
  perfilInfo,
  ativa = true,
}) {
  const { orgId, fusoHorario } = useOrg();
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [falha, setFalha] = useState(false);
  const [aberto, setAberto] = useState(null);
  const [janela, setJanela] = useState(JANELA_INICIAL);
  const [novos, setNovos] = useState(() => new Set());
  const [pdfEstado, setPdfEstado] = useState({});
  const pedido = useRef(0);
  const idsVistos = useRef(null);
  const timerNovos = useRef(0);
  const ciclo = useRef({ pacienteId: null, orgId: null, ativa: false });

  const carregar = useCallback(
    async (mostrarGiro) => {
      if (!orgId || !pacienteId) return;
      const id = pedido.current + 1;
      pedido.current = id;
      if (mostrarGiro) {
        setCarregando(true);
        setFalha(false);
        setJanela(JANELA_INICIAL);
      }
      try {
        const lista = await buscarDocumentos(pacienteId, orgId);
        if (pedido.current !== id) return;
        const recebidos = Array.isArray(lista) ? lista : [];
        const chegou = new Set();
        if (!mostrarGiro && idsVistos.current) {
          for (const doc of recebidos) {
            if (!idsVistos.current.has(doc.id)) chegou.add(doc.id);
          }
        }
        idsVistos.current = new Set(recebidos.map((doc) => doc.id));
        setItens(recebidos);
        setFalha(false);
        setNovos(chegou);
        window.clearTimeout(timerNovos.current);
        if (chegou.size > 0) {
          timerNovos.current = window.setTimeout(
            () => setNovos(new Set()),
            5000,
          );
        }
      } catch {
        if (pedido.current !== id) return;
        if (mostrarGiro) {
          setFalha(true);
          setItens([]);
        }
      } finally {
        if (pedido.current === id) setCarregando(false);
      }
    },
    [orgId, pacienteId],
  );

  useEffect(() => {
    if (!pacienteId || !orgId) return undefined;
    const anterior = ciclo.current;
    const trocouAlvo =
      anterior.pacienteId !== pacienteId || anterior.orgId !== orgId;
    const ficouAtiva = ativa && !anterior.ativa;
    ciclo.current = { pacienteId, orgId, ativa };
    if (trocouAlvo) {
      carregar(true);
      return undefined;
    }
    if (ficouAtiva) carregar(false);
    return undefined;
  }, [ativa, pacienteId, orgId, carregar]);

  useEffect(() => () => window.clearTimeout(timerNovos.current), []);

  useAviso(PREFIXO_AVISO.TERMOS, () => carregar(false), { debounceMs: 400 });

  const baixar = async (doc) => {
    if (!doc.conteudoSnapshot) return;
    setPdfEstado((atual) => ({ ...atual, [doc.id]: "gerando" }));
    try {
      await generateTermoPdf({
        pacienteCtx: buildPacienteCtx(paciente),
        clinicaInfo,
        perfilInfo,
        fuso: fusoHorario,
        titulo: doc.titulo,
        conteudoSnapshot: doc.conteudoSnapshot,
        assinaturaBase64: doc.assinaturaBase64,
        assinaturaProfissionalBase64: doc.assinaturaProfissionalBase64,
        selfieUrl: doc.selfieUrl,
        dataAssinatura: doc.dataAssinatura,
        ipOrigem: doc.ipOrigem,
        statusCodigo: doc.statusCodigo,
        recusadoEm: doc.recusadoEm,
        conteudoHash: doc.conteudoHash,
        procedimentoNome: doc.procedimentoNome,
        profissionalNome: doc.profissionalNome,
      });
      setPdfEstado((atual) => {
        const proximo = { ...atual };
        delete proximo[doc.id];
        return proximo;
      });
    } catch {
      setPdfEstado((atual) => ({ ...atual, [doc.id]: "falha" }));
    }
  };

  if (!orgId || carregando) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-teal-600" aria-hidden />
      </div>
    );
  }

  if (falha) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-[13px] text-red-700">
        <p>Falha ao carregar documentos assinados.</p>
        <button
          type="button"
          className="mt-2 min-h-11 rounded-lg border border-red-200 px-3"
          onClick={() => carregar(true)}
        >
          Tentar de novo
        </button>
      </div>
    );
  }

  if (itens.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-slate-300 px-4 py-8 text-center">
        <FileText className="h-10 w-10 text-slate-300" aria-hidden />
        <p className="font-bold">Nenhum documento assinado encontrado</p>
        <p className="text-[13px] text-slate-500">
          Quando o paciente assinar termos, eles aparecerão aqui.
        </p>
      </div>
    );
  }

  const exibidos = itens.slice(0, Math.min(janela, itens.length));
  const resto = Math.min(JANELA_INICIAL, itens.length - exibidos.length);

  return (
    <section className="min-w-0">
      <header className="mb-3 min-w-0">
        <h2 className="text-base font-bold text-slate-900">
          Documentos assinados
        </h2>
        <p className="text-[13px] text-slate-500">
          {itens.length === 1
            ? "1 documento"
            : `${itens.length} documentos · do mais recente para o mais antigo`}
        </p>
      </header>
      <ul className="min-w-0 space-y-3">
        {exibidos.map((doc) => (
          <Cartao
            key={doc.id}
            doc={doc}
            fuso={fusoHorario}
            aberto={aberto === doc.id}
            novo={novos.has(doc.id)}
            pdf={pdfEstado[doc.id]}
            paciente={paciente}
            clinicaInfo={clinicaInfo}
            aoAbrir={() => setAberto(aberto === doc.id ? null : doc.id)}
            aoBaixar={() => baixar(doc)}
          />
        ))}
      </ul>
      {resto > 0 ? (
        <button
          type="button"
          className="mt-3 min-h-11 w-full rounded-xl border border-dashed border-slate-300 px-3 text-[13px] text-slate-700"
          onClick={() => setJanela((atual) => atual + JANELA_INICIAL)}
        >
          {`Carregar mais documentos (+${resto}) · Exibindo ${exibidos.length} de ${itens.length}`}
        </button>
      ) : null}
    </section>
  );
}

function Cartao({
  doc,
  fuso,
  aberto,
  novo,
  pdf,
  paciente,
  clinicaInfo,
  aoAbrir,
  aoBaixar,
}) {
  const { Icone, caixa } = ICONE[doc.statusCodigo] || ICONE_NULO;
  const horaAssinatura = hora(doc.dataAssinatura, fuso);
  const prefixo = PREFIXO[doc.statusCodigo];
  const linhaData = horaAssinatura
    ? prefixo
      ? `${prefixo} ${horaAssinatura}`
      : horaAssinatura
    : null;
  const infoValidade = validade(doc, fuso);
  const nomes = nomesProcedimentos(doc);
  const temFaixa =
    Boolean(PILULA[doc.statusCodigo]) ||
    Boolean(infoValidade) ||
    nomes.length > 0;
  const podeBaixar =
    doc.statusCodigo === "ASSINADO" || doc.statusCodigo === "RECUSADO";
  const semConteudo = !doc.conteudoSnapshot;
  const [termoAberto, setTermoAberto] = useState(false);
  const gerando = pdf === "gerando";
  const falhou = pdf === "falha";
  const legenda = legendaIp(doc);
  const cpf = mascararCpf(paciente?.cpf);
  const temFoto = doc.statusCodigo === "ASSINADO" && Boolean(doc.selfieUrl);
  const preparado =
    aberto &&
    typeof doc.conteudoSnapshot === "string" &&
    doc.conteudoSnapshot !== ""
      ? prepararConteudo(doc, paciente, clinicaInfo)
      : null;

  return (
    <li
      ref={novo ? animarEntrada : undefined}
      className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      <div className="flex min-w-0 items-center">
        <button
          type="button"
          className="flex min-h-11 min-w-0 flex-1 items-start gap-3 p-3 text-left"
          aria-expanded={aberto}
          onClick={aoAbrir}
        >
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${caixa}`}
          >
            <Icone className="h-5 w-5" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="min-w-0 break-words text-sm font-semibold text-slate-900 sm:line-clamp-2">
                {doc.titulo}
              </span>
              {novo ? (
                <span className="rounded-full bg-[#00a88e] px-2 py-0.5 text-[13px] font-semibold text-white">
                  Novo
                </span>
              ) : null}
            </span>
            {linhaData ? (
              <span className="whitespace-nowrap text-[13px] text-slate-600">
                {linhaData}
              </span>
            ) : null}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-2 pr-3">
          {doc.statusCodigo === "ASSINADO" &&
          temAssinatura(doc.assinaturaBase64) ? (
            <img
              src={doc.assinaturaBase64}
              alt=""
              className="hidden h-10 max-w-[110px] object-contain mix-blend-multiply 2xl:block"
            />
          ) : null}
          {podeBaixar ? (
            <button
              type="button"
              aria-label="Baixar PDF"
              disabled={semConteudo || gerando}
              onClick={aoBaixar}
              className="inline-flex h-11 items-center gap-1 rounded-lg bg-slate-100 px-2 text-[13px] text-slate-800 hover:bg-slate-200 disabled:opacity-50"
            >
              {gerando ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <Download className="h-4 w-4" aria-hidden />
              )}
              <span className={gerando ? "" : "hidden sm:inline"}>
                {gerando ? "Gerando…" : "Baixar PDF"}
              </span>
            </button>
          ) : null}
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center"
            aria-label={aberto ? "Fechar o documento" : "Abrir o documento"}
            aria-expanded={aberto}
            onClick={aoAbrir}
          >
            <ChevronDown
              className={`h-5 w-5 text-slate-400 transition-transform duration-300 ${aberto ? "rotate-180" : ""}`}
              aria-hidden
            />
          </button>
        </div>
      </div>
      {temFaixa ? (
        <button
          type="button"
          className="flex w-full items-start px-3 pb-3 text-left"
          aria-expanded={aberto}
          onClick={aoAbrir}
        >
          <span className="w-11 shrink-0" aria-hidden="true" />
          <span className="ml-3 flex min-w-0 flex-1 flex-wrap items-center gap-1">
            <Pilula status={doc.statusCodigo} />
            <SeloValidade info={infoValidade} />
            <Chips nomes={nomes} solto />
          </span>
        </button>
      ) : null}
      {semConteudo ? (
        <p className="px-3 pb-3 text-[13px] text-slate-600">
          O conteúdo deste documento não está disponível para download.
        </p>
      ) : null}
      {falhou ? (
        <div className="px-3 pb-3 text-[13px]">
          <p className="text-red-700">Erro ao gerar o arquivo PDF.</p>
          <button
            type="button"
            className="mt-1 min-h-11 text-[#0f766e]"
            onClick={aoBaixar}
          >
            Tentar de novo
          </button>
        </div>
      ) : null}
      <div
        className={`grid transition-[grid-template-rows] duration-300 ${aberto ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="overflow-hidden">
          {aberto ? (
            <div className="space-y-5 border-t border-slate-200 bg-[#f8fafa] p-[10px] sm:p-[18px]">
              <Faixa doc={doc} fuso={fuso} />
              <section>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Conteúdo do Documento
                </h3>
                <div className="rounded-[14px] border border-slate-200 bg-white px-4 py-[22px] shadow-sm sm:px-11 sm:py-[38px]">
                  {preparado ? (
                    <Folha
                      preparado={preparado}
                      aberto={termoAberto}
                      aoAlternar={() => setTermoAberto((atual) => !atual)}
                    />
                  ) : (
                    <p className="mx-auto max-w-[760px] text-[15px] leading-[1.75] text-[#334155]">
                      Conteúdo indisponível
                    </p>
                  )}
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Assinaturas
                </h3>
                <div
                  className={`grid gap-3 ${temFoto ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2"}`}
                >
                  <AssinaturaPaciente doc={doc} fuso={fuso} cpf={cpf} />
                  <AssinaturaProfissional doc={doc} fuso={fuso} />
                  {temFoto ? <FotoValidacao url={doc.selfieUrl} /> : null}
                </div>
              </section>
              <section>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Dados da Assinatura
                </h3>
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Celula rotulo="Status">
                    {PILULA[doc.statusCodigo] ? (
                      <Pilula status={doc.statusCodigo} />
                    ) : (
                      "—"
                    )}
                  </Celula>
                  <Celula rotulo="Data/Hora">{horaAssinatura || "—"}</Celula>
                  <Celula rotulo="Aparelho">
                    {APARELHO[doc.metodoCodigo] || "—"}
                  </Celula>
                  <Celula rotulo="Endereço IP">
                    <span className="block">
                      {doc.ipOrigem || "Não registrado"}
                    </span>
                    {legenda ? (
                      <span className="block text-slate-500">{legenda}</span>
                    ) : null}
                  </Celula>
                  <Celula rotulo="Procedimentos">
                    {nomes.length > 0 ? <Chips nomes={nomes} /> : "—"}
                  </Celula>
                  <Celula rotulo="Validade">
                    {infoValidade ? <SeloValidade info={infoValidade} /> : "—"}
                  </Celula>
                </div>
                {doc.statusCodigo === "ASSINADO" ||
                doc.statusCodigo === "RECUSADO" ? (
                  <div className="mt-3">
                    <TermoIntegridadeSelo
                      assinaturaId={doc.id}
                      conteudoHash={doc.conteudoHash}
                    />
                  </div>
                ) : null}
              </section>
            </div>
          ) : null}
        </div>
      </div>
    </li>
  );
}
