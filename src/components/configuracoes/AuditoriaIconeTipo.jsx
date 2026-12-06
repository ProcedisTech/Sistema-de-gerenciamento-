import {
  Ban,
  Download,
  Eye,
  History,
  LogIn,
  PenLine,
  PenTool,
  Plus,
  Trash2,
} from "lucide-react";
import { TIPOS } from "./auditoriaClassificacao";

const ICONES = {
  cri: Plus,
  alt: PenLine,
  exc: Trash2,
  ver: Eye,
  bai: Download,
  ass: PenTool,
  ent: LogIn,
  blq: Ban,
  leg: History,
};

/** Bolinha colorida com o ícone do tipo da ação (criou, alterou, excluiu...). */
export function AuditoriaIconeTipo({ tipo, tamanho = 34, className = "" }) {
  const Icone = ICONES[tipo] ?? History;
  const dados = TIPOS[tipo] ?? TIPOS.leg;
  return (
    <span
      data-testid="audit-tipo"
      data-tipo={tipo}
      title={dados.rotulo}
      className={`flex shrink-0 items-center justify-center rounded-full text-white ${className}`}
      style={{ width: tamanho, height: tamanho, background: dados.cor }}
    >
      <Icone size={Math.round(tamanho * 0.5)} aria-hidden="true" />
    </span>
  );
}
