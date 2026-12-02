import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { getFreshToken } from "../../../services/api";
import { resolveApiUrl } from "../../../config/apiEnv.js";
import { useOrg } from "../../../contexts/OrgContext.jsx";
import { useAviso } from "../../../contexts/useAviso.js";
import { PREFIXO_AVISO } from "../../../services/avisos/tiposAviso.js";
import { generateTermoPdf } from "../../../utils/pdfGenerator";
import { buildPacienteCtx } from "../../../utils/pacienteCtx";
import { TermoIntegridadeSelo } from "../../termos/TermoIntegridadeSelo.jsx";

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

export function DocumentosAssinadosTab({
  pacienteId,
  paciente,
  clinicaInfo,
  perfilInfo,
}) {
  const { orgId, fusoHorario } = useOrg();
  const [itens, setItens] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [falha, setFalha] = useState(false);
  const [aberto, setAberto] = useState(null);
  const [avisoDownload, setAvisoDownload] = useState("");
  const pedido = useRef(0);

  const carregar = useCallback(
    async (mostrarGiro) => {
      if (!orgId || !pacienteId) return;
      const id = pedido.current + 1;
      pedido.current = id;
      if (mostrarGiro) {
        setCarregando(true);
        setFalha(false);
      }
      try {
        const lista = await buscarDocumentos(pacienteId, orgId);
        if (pedido.current !== id) return;
        setItens(Array.isArray(lista) ? lista : []);
        setFalha(false);
      } catch {
        if (pedido.current !== id) return;
        setFalha(true);
        setItens([]);
      } finally {
        if (pedido.current === id) setCarregando(false);
      }
    },
    [orgId, pacienteId],
  );

  useEffect(() => {
    if (!orgId) return undefined;
    carregar(true);
    return undefined;
  }, [orgId, carregar]);

  useAviso(PREFIXO_AVISO.TERMOS, () => carregar(false), { debounceMs: 400 });

  const baixar = async (doc) => {
    if (!doc.conteudoSnapshot) {
      setAvisoDownload(
        "O conteúdo deste documento não está disponível para download.",
      );
      return;
    }
    setAvisoDownload("");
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
      });
    } catch {
      setAvisoDownload("Não foi possível gerar o PDF. Tente novamente.");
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
    return <p>Falha ao carregar documentos assinados.</p>;
  }

  if (itens.length === 0) {
    return (
      <div>
        <p>Nenhum documento assinado encontrado</p>
        <p>Quando o paciente assinar termos, eles aparecerão aqui.</p>
      </div>
    );
  }

  return (
    <ul>
      {itens.map((doc) => {
        const recusado = doc.statusCodigo === "RECUSADO";
        const visivel = aberto === doc.id;
        return (
          <li key={doc.id}>
            <button
              type="button"
              onClick={() => setAberto(visivel ? null : doc.id)}
            >
              {doc.titulo}
            </button>
            {recusado ? (
              <span>RECUSADO PELO PACIENTE</span>
            ) : (
              <TermoIntegridadeSelo />
            )}
            <button type="button" onClick={() => baixar(doc)}>
              Baixar PDF
            </button>
            {avisoDownload ? <p>{avisoDownload}</p> : null}
            {visivel ? (
              <div>
                <h3>Conteúdo do Documento</h3>
                <h3>Dados da Assinatura</h3>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
