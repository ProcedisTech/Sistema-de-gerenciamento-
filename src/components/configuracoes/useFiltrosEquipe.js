// Estado dos filtros da lista de equipe (busca, perfil, status, agenda, atendimento, ordem) e dos dois
// painéis flutuantes (menu de ordem e folha de filtros). Vive acima da lista para sobreviver à troca
// de aba e à abertura de uma ficha.
import { useEffect, useRef, useState } from "react";

const STATUS_LEGADO_VALIDOS = ["ativos", "inativos"];

export function useFiltrosEquipe() {
  const [busca, setBusca] = useState("");
  const [nivelLegado, setNivelLegado] = useState("");
  const [perfisMarcados, setPerfisMarcados] = useState([]);
  const [statusLegado, setStatusLegado] = useState("");
  const [statusMarcados, setStatusMarcados] = useState([]);
  const [agendaLegado, setAgendaLegado] = useState("all");
  const [agendaMarcados, setAgendaMarcados] = useState([]);
  const [atendimentoMarcados, setAtendimentoMarcados] = useState([]);
  const [ordem, setOrdem] = useState("hier");
  const [perfilEmFoco, setPerfilEmFoco] = useState(null);
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [menuOrdemAberto, setMenuOrdemAberto] = useState(false);
  const botaoFiltrosRef = useRef(null);
  const envoltorioOrdemRef = useRef(null);

  const algumPainelAberto = folhaAberta || menuOrdemAberto;
  useEffect(() => {
    if (!algumPainelAberto) return undefined;
    const aoPressionar = (evento) => {
      const caixa = envoltorioOrdemRef.current;
      if (caixa && !caixa.contains(evento.target)) setMenuOrdemAberto(false);
    };
    const aoTeclar = (evento) => {
      if (evento.key === "Escape") {
        setMenuOrdemAberto(false);
        setFolhaAberta(false);
      }
    };
    document.addEventListener("mousedown", aoPressionar);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoPressionar);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [algumPainelAberto]);

  // Filtro antigo só conta enquanto a marcação nova do mesmo grupo está vazia.
  let statusEfetivos = statusMarcados;
  if (!statusMarcados.length) {
    statusEfetivos = STATUS_LEGADO_VALIDOS.includes(statusLegado)
      ? [statusLegado]
      : [];
  }
  let agendaEfetivos = agendaMarcados;
  if (!agendaMarcados.length) {
    agendaEfetivos = agendaLegado === "all" ? [] : [agendaLegado];
  }
  let perfisEfetivos = perfisMarcados;
  if (!perfisMarcados.length) {
    perfisEfetivos = nivelLegado ? [String(nivelLegado)] : [];
  }

  const limparTudo = () => {
    setBusca("");
    setNivelLegado("");
    setPerfisMarcados([]);
    setStatusLegado("");
    setStatusMarcados([]);
    setAgendaLegado("all");
    setAgendaMarcados([]);
    setAtendimentoMarcados([]);
    setPerfilEmFoco(null);
  };

  const focarPerfil = (perfil) => {
    const id = String(perfil.id);
    setPerfilEmFoco(id);
    setNivelLegado(id);
    setPerfisMarcados([id]);
  };
  const desfocarPerfil = () => {
    setPerfilEmFoco(null);
    setNivelLegado("");
    setPerfisMarcados([]);
  };
  const retirarPerfil = (idTexto) => {
    setPerfisMarcados((lista) => lista.filter((id) => id !== idTexto));
    setNivelLegado((nivel) => (nivel === idTexto ? "" : nivel));
    setPerfilEmFoco((atual) => (atual === idTexto ? null : atual));
  };

  return {
    busca,
    setBusca,
    nivelLegado,
    setNivelLegado,
    perfisMarcados,
    setPerfisMarcados,
    statusLegado,
    setStatusLegado,
    statusMarcados,
    setStatusMarcados,
    agendaLegado,
    setAgendaLegado,
    agendaMarcados,
    setAgendaMarcados,
    atendimentoMarcados,
    setAtendimentoMarcados,
    ordem,
    setOrdem,
    perfilEmFoco,
    folhaAberta,
    setFolhaAberta,
    menuOrdemAberto,
    setMenuOrdemAberto,
    botaoFiltrosRef,
    envoltorioOrdemRef,
    statusEfetivos,
    agendaEfetivos,
    perfisEfetivos,
    limparTudo,
    focarPerfil,
    desfocarPerfil,
    retirarPerfil,
  };
}
