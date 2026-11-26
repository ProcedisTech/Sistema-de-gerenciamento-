import DOMPurify from 'dompurify';
import { Shield } from 'lucide-react';
import { replaceTermVariables } from '../../utils/replaceTermVariables';
import 'react-quill-new/dist/quill.snow.css';

const RESERVA_CLINICA = '[Nome da Clínica]';
const RESERVA_ENDERECO = '[Endereço da Clínica]';
const RESERVA_FONE_CLINICA = '[Telefone da Clínica]';
const RESERVA_PROFISSIONAL = '[Nome do Profissional]';
const RESERVA_REGISTRO = '[CPF/CRM do Profissional]';
const RESERVA_PACIENTE = '[Nome do Paciente]';
const RESERVA_CPF = '[CPF do Paciente]';
const RESERVA_FONE_PACIENTE = '[Telefone do Paciente]';

const TEXTO_AUTORIZACAO =
  'Autorizo o uso dos meus dados para o procedimento estético descrito neste termo.';
const TEXTO_HISTORICO = 'Declaro que o histórico que informei é verdadeiro.';

function comReserva(valor, reserva) {
  if (valor == null) return reserva;
  const limpo = String(valor).trim();
  return limpo || reserva;
}

function nomeNaFaixa(pac) {
  if (pac?.nome != null && String(pac.nome).trim()) return String(pac.nome).trim();
  if (pac?.nomeCompleto != null && String(pac.nomeCompleto).trim()) return String(pac.nomeCompleto).trim();
  return RESERVA_PACIENTE;
}

function registroNaFaixa(prof) {
  if (prof?.cpf != null && String(prof.cpf).trim()) return String(prof.cpf).trim();
  if (prof?.crm != null && String(prof.crm).trim()) return String(prof.crm).trim();
  return RESERVA_REGISTRO;
}

function corpoSubstituido(entrada) {
  return replaceTermVariables(entrada.conteudo, {
    pac: entrada.pacienteCtx || {},
    clinica: entrada.clinicaCtx || {},
    prof: entrada.profissionalCtx || {},
    procedimento: entrada.procedimentoCtx || entrada.nomeProcedimento,
    nomeProcedimento: entrada.nomeProcedimento,
    procedimentos: entrada.procedimentos,
  });
}

export function TermoVisualizacao({
  titulo,
  conteudo,
  pacienteCtx,
  profissionalCtx,
  clinicaCtx,
  procedimentoCtx: procedimentoInformado,
  nomeProcedimento: nomeDoProcedimento,
  procedimentos: listaDeProcedimentos,
  children,
}) {
  const tituloVisivel = titulo || 'Termo de Consentimento LGPD';
  const pac = pacienteCtx ? pacienteCtx : {};
  const clinica = clinicaCtx ? clinicaCtx : {};
  const prof = profissionalCtx ? profissionalCtx : {};
  const conteudoTexto = corpoSubstituido({
    conteudo: conteudo,
    pacienteCtx: pacienteCtx,
    clinicaCtx: clinicaCtx,
    profissionalCtx: profissionalCtx,
    procedimentoCtx: procedimentoInformado,
    nomeProcedimento: nomeDoProcedimento,
    procedimentos: listaDeProcedimentos,
  });
  const conteudoSanitizado = DOMPurify.sanitize(conteudoTexto, {
    ADD_ATTR: ['class'],
  });

  const temConteudoTexto = conteudoSanitizado.length > 0;

  const linhaClinica = `${comReserva(clinica.nome, RESERVA_CLINICA)} — ${comReserva(clinica.endereco, RESERVA_ENDERECO)} — Contato: ${comReserva(clinica.telefone, RESERVA_FONE_CLINICA)}`;
  const linhaProfissional = `${comReserva(prof.nome, RESERVA_PROFISSIONAL)} — Registro/CPF: ${registroNaFaixa(prof)}`;
  const linhaPaciente = `${nomeNaFaixa(pac)} — CPF: ${comReserva(pac.cpf, RESERVA_CPF)} — Contato: ${comReserva(pac.telefone, RESERVA_FONE_PACIENTE)}`;

  return (
    <article className="termo-folha termo-folha--view mx-auto overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xl ring-1 ring-slate-900/5">
      <header className="flex flex-col gap-3 bg-[#00a88e] px-6 py-4 sm:flex-row sm:items-center">
        <div className="flex shrink-0 items-center justify-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white shadow-sm">
            <Shield className="h-6 w-6" strokeWidth={2.5} />
          </div>
        </div>
        <div className="flex flex-col gap-1 text-white">
          <p className="text-[12px] leading-snug">
            <span className="font-bold text-emerald-100 mr-1.5">CLÍNICA:</span>
            {linhaClinica}
          </p>
          <p className="text-[12px] leading-snug">
            <span className="font-bold text-emerald-100 mr-1.5">PROFISSIONAL:</span>
            {linhaProfissional}
          </p>
          <p className="text-[12px] leading-snug">
            <span className="font-bold text-emerald-100 mr-1.5">PACIENTE:</span>
            {linhaPaciente}
          </p>
        </div>
      </header>
      <h1 className="border-b border-[#e2e8f0] bg-[#f0fdfa] px-6 py-4 text-center">
        <span className="text-[16px] font-bold tracking-wide text-[#0f172a] uppercase">{tituloVisivel}</span>
      </h1>
      <div className="px-8 py-8 sm:px-14 sm:py-10 text-[14px] text-[#1e293b]">
        {temConteudoTexto ? (
          <div className="ql-snow">
            <div
              className="ql-editor !p-0 !min-h-0 text-[14px] leading-relaxed text-[#1e293b]"
              dangerouslySetInnerHTML={{ __html: conteudoSanitizado }}
            />
          </div>
        ) : (
          <div className="space-y-3 text-[14px] leading-relaxed text-[#334155]">
            <p>{TEXTO_AUTORIZACAO}</p>
            <p>{TEXTO_HISTORICO}</p>
          </div>
        )}
      </div>
      {children ? (
        <footer className="border-t border-[#e2e8f0] bg-slate-50 p-6 sm:p-8">{children}</footer>
      ) : null}
    </article>
  );
}
