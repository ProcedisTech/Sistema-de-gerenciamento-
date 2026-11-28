import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Printer } from "lucide-react";
import { acessoPublicoApi, anamneseApi } from "../../services/api";
import { useToast } from "../../contexts/useToast";
import { PERMISSOES, usePapel } from "../../hooks/usePapel.js";

const PRAZOS = [
  { dias: 30, nome: "1 mês" },
  { dias: 90, nome: "3 meses" },
  { dias: 180, nome: "6 meses" },
  { dias: 365, nome: "1 ano" },
  { dias: 0, nome: "Nunca" },
];

function escapar(texto) {
  return String(texto)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function linkReal(slug) {
  return `${window.location.origin}/anamnese?clinic=${slug}`;
}

export function AnamneseConfigPublicaPanel() {
  const toast = useToast();
  const { hasPerm } = usePapel();
  const podeEditar = hasPerm(PERMISSOES.ANAMNESE_MODELO_EDITAR);
  const [pronto, setPronto] = useState(false);
  const [slug, setSlug] = useState("");
  const [dias, setDias] = useState(180);
  const [fichaId, setFichaId] = useState("");
  const [avisarNova, setAvisarNova] = useState(true);
  const [avisarVencimento, setAvisarVencimento] = useState(true);
  const [fichas, setFichas] = useState([]);
  const [salvando, setSalvando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let vivo = true;
    Promise.all([
      acessoPublicoApi.buscar().catch((erro) => {
        toast.error("Erro ao carregar configurações de acesso público.");
        throw erro;
      }),
      anamneseApi.listarFichas().catch(() => []),
    ])
      .then(([cfg, lista]) => {
        if (!vivo) return;
        setSlug(cfg.slug || "");
        setDias(cfg.validadeAnamneseDias ?? 180);
        setFichaId(cfg.anamnesePadraoId || "");
        setAvisarNova(cfg.notificarNovaFicha !== false);
        setAvisarVencimento(cfg.notificarVencimento !== false);
        setFichas(Array.isArray(lista) ? lista : []);
      })
      .catch(() => {
        if (!vivo) return;
        setFichas([]);
      })
      .finally(() => {
        if (vivo) setPronto(true);
      });
    return () => {
      vivo = false;
    };
  }, [toast]);

  const salvar = async (evento) => {
    evento.preventDefault();
    if (!podeEditar || salvando) return;
    setSalvando(true);
    try {
      await acessoPublicoApi.atualizar({
        slug,
        validadeAnamneseDias: dias,
        anamnesePadraoId: fichaId || null,
        notificarNovaFicha: avisarNova,
        notificarVencimento: avisarVencimento,
      });
      toast.success("Configurações salvas com sucesso!");
    } catch {
      toast.error("Erro ao salvar as configurações.");
    } finally {
      setSalvando(false);
    }
  };

  const copiar = async () => {
    if (!slug) return;
    await navigator.clipboard.writeText(linkReal(slug));
    toast.success("Link copiado com sucesso!");
    setCopiado(true);
    window.setTimeout(() => setCopiado(false), 2000);
  };

  const abrir = () => {
    if (!slug) {
      toast.error("É necessário ter um identificador (slug) configurado.");
      return;
    }
    window.open(linkReal(slug), "_blank");
  };

  const baixar = () => {
    const tela = document.querySelector("canvas");
    const ancora = document.createElement("a");
    ancora.download = `qrcode_${slug}.png`;
    ancora.href = tela ? tela.toDataURL() : "";
    ancora.click();
  };

  const imprimir = () => {
    const janela = window.open("", "_blank", "width=800,height=800");
    if (!janela) return;
    const endereco = escapar(linkReal(slug));
    janela.document.write(
      `<h1>Acesso ao Portal do Paciente</h1><p>Escaneie o QR Code abaixo com a câmera do seu celular.</p><p>${endereco}</p>`,
    );
    janela.document.close();
  };

  const temSlug = Boolean(slug);

  return (
    <form onSubmit={salvar}>
      <h2>Endereço público</h2>
      {temSlug ? <p>procedi.app/a/{slug}</p> : <p>Slug não configurado</p>}
      {temSlug ? <p>Ativo</p> : null}
      <button type="button" onClick={copiar} disabled={!temSlug}>
        {copiado ? <Check aria-hidden /> : <Copy aria-hidden />}
        Copiar
      </button>
      <button type="button" onClick={abrir}>
        <ExternalLink aria-hidden />
        Abrir portal
      </button>
      {temSlug ? (
        <canvas width="180" height="180" />
      ) : (
        <p>Nenhum identificador configurado para gerar o QR Code.</p>
      )}
      <button type="button" onClick={baixar}>
        <Download aria-hidden />
        Baixar
      </button>
      <button type="button" onClick={imprimir}>
        <Printer aria-hidden />
        Imprimir
      </button>

      <div>
        {PRAZOS.map((prazo) => (
          <button
            key={prazo.nome}
            type="button"
            disabled={!podeEditar}
            onClick={() => setDias(prazo.dias)}
          >
            {prazo.nome}
          </button>
        ))}
      </div>

      <select
        value={fichaId}
        disabled={!podeEditar}
        onChange={(evento) => setFichaId(evento.target.value)}
      >
        <option value="">Selecione</option>
        {fichas.map((ficha) => (
          <option key={ficha.id} value={ficha.id}>
            {ficha.nome}
          </option>
        ))}
      </select>

      <button
        type="button"
        role="switch"
        aria-checked={avisarNova}
        disabled={!podeEditar}
        onClick={() => setAvisarNova((valor) => !valor)}
      >
        Nova ficha
      </button>
      <button
        type="button"
        role="switch"
        aria-checked={avisarVencimento}
        disabled={!podeEditar}
        onClick={() => setAvisarVencimento((valor) => !valor)}
      >
        Vencimento
      </button>

      <button type="submit" disabled={!pronto || !podeEditar || salvando}>
        Salvar alterações
      </button>
    </form>
  );
}
