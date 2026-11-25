import { ShieldAlert } from "lucide-react";
import { usePapel } from "../../hooks/usePapel";
import { PERMISSOES, PERFIS_ACESSO } from "../../constants/permissoes";

export { PERMISSOES, PERFIS_ACESSO };

const CLASSE_CAIXA =
  "flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm";
const CLASSE_BOLA =
  "mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50";
const CLASSE_TITULO = "text-lg font-bold text-slate-800";
const CLASSE_TEXTO = "mt-2 max-w-xs text-sm text-slate-500";
const TEXTOS_NEGADO = {
  titulo: "Acesso Restrito",
  detalhe: "Você não possui permissão para acessar esta funcionalidade.",
};

const CartaoAcessoRestrito = () => (
  <div role="alert" className={CLASSE_CAIXA}>
    <div className={CLASSE_BOLA}>
      <ShieldAlert aria-hidden className="h-7 w-7 text-red-500" />
    </div>
    <h2 className={CLASSE_TITULO}>{TEXTOS_NEGADO.titulo}</h2>
    <p className={CLASSE_TEXTO}>{TEXTOS_NEGADO.detalhe}</p>
  </div>
);

// Decide se os filhos aparecem; "condition" vence tudo, depois vem uma cadeia exclusiva de permissões e, por último, o nível mínimo.
export function RoleGuard(props) {
  const { children, condition, minLevel, allowedRoles } = props;
  const { anyPermission, requiredPermissions, requiredPermission } = props;
  const exibirErro = props.showError ?? false;
  const reserva = props.fallback === undefined ? null : props.fallback;
  const acesso = usePapel();
  const { papel, isAtLeast, hasPerm } = acesso;

  const negar = () => (exibirErro ? <CartaoAcessoRestrito /> : reserva);

  if (allowedRoles && !allowedRoles.includes(papel)) return negar();

  const regras = [
    [condition !== undefined, () => Boolean(condition)],
    [anyPermission?.length > 0, () => anyPermission.some(hasPerm)],
    [requiredPermissions?.length > 0, () => requiredPermissions.every(hasPerm)],
    [
      Boolean(requiredPermission),
      () => [].concat(requiredPermission).every(hasPerm),
    ],
    [Boolean(minLevel), () => isAtLeast(minLevel)],
  ];
  const regraAtiva = regras.find(([ativa]) => ativa);
  const liberado = regraAtiva ? regraAtiva[1]() : true;

  return liberado ? children : negar();
}
