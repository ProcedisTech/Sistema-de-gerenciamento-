import React from "react";
import {
  ArrowUpDown,
  Bell,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  FileText,
  Filter,
  History,
  Info,
  Lightbulb,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Paperclip,
  PenLine,
  Phone,
  Pin,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Trash2,
  UserCog,
  UserPlus,
  Users,
  X,
} from "lucide-react";
// Chave curta (herdada do protótipo de Equipe) -> ícone do lucide-react.
// "book" e "sparkles" desenham o mesmo ícone, "fold" e "file" também (o teste de contrato fixa isso).
const ICONES = {
  users: Users,
  cal: CalendarDays,
  calok: CalendarCheck,
  caloff: CalendarOff,
  ucog: UserCog,
  gear: Settings,
  out: LogOut,
  bell: Bell,
  search: Search,
  filter: Filter,
  cr: ChevronRight,
  cd: ChevronDown,
  cl: ChevronLeft,
  plus: Plus,
  check: Check,
  x: X,
  crown: Crown,
  wa: MessageCircle,
  shield: Shield,
  sort: ArrowUpDown,
  sliders: SlidersHorizontal,
  pen: PenLine,
  copy: Copy,
  trash: Trash2,
  info: Info,
  lock: Lock,
  uplus: UserPlus,
  hist: History,
  mail: Mail,
  phone: Phone,
  clip: Paperclip,
  steth: Stethoscope,
  book: Sparkles,
  bld: Building2,
  file: FileText,
  fold: FileText,
  bulb: Lightbulb,
  sparkles: Sparkles,
  "shield-check": ShieldCheck,
  pin: Pin,
};

const TAMANHOS = { s: 16, l: 22 };
const TAMANHO_PADRAO = 18;

function pixels(size) {
  if (typeof size === "number") return size;
  return TAMANHOS[size] ?? TAMANHO_PADRAO;
}

/**
 * Ícone pequeno das telas de Equipe. `size`: número em px, "s" (16), "l" (22) ou omitido (18).
 * Nome que não existe cai no escudo. Demais props vão para o svg.
 */
export function PrototypeIcon({ name, size, className = "", ...rest }) {
  const Icone = ICONES[name] || Shield;
  const classes = ["shrink-0", "prototype-icon", className].join(" ").trim();
  // `rest` vem por último: quem chama pode trocar o aria-hidden.
  const props = {
    "aria-hidden": "true",
    size: pixels(size),
    className: classes,
    ...rest,
  };
  return <Icone {...props} />;
}

export default PrototypeIcon;
