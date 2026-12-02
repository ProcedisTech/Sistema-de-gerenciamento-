import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Search, UserCheck } from 'lucide-react';
import { pacientesApi } from '../../services/api';
import { mapBackendPatient } from '../../utils/patientMapping';
import { hojeDaClinica } from '../../utils/datasClinica.js';
import { useFusoClinica } from '../hooks/useFusoClinica.js';
import {
  maskCPF,
  maskRG,
  validateRgField,
  isCpfIncomplete,
  calculateAgeFromISODate,
  getPatientInitials,
  sanitizeBirthDateDigits,
  formatBirthDigitsBR,
  validateBirthDateDigits8,
  birthDateValidationUserMessage,
} from '../utils/formatters';
import { COUNTRY_PHONE_CODES, countrySelectDisplayLabel, getCountryByCode } from '../../data/countryPhoneCodes';
import { formatPhoneAsYouType, getDdi, isPhoneValid, formatPhoneForApi } from '../../utils/phoneUtils';
import { useToast } from '../../contexts/useToast.js';
import ProfissaoSelect from '../patients/ProfissaoSelect';
import { EstadoCivilSelect } from '../patients/EstadoCivilSelect';
import { PACIENTE_FIELD_MAX } from '../../utils/patientFieldMaxLength';

export function Step1CheckIn({
  activeTab,
  setActiveTab,
  searchQuery,
  setSearchQuery,
  selectedPatientCpf,
  setSelectedPatientCpf,
  selectPatient,
  nome,
  setNome,
  dataNascimento,
  setDataNascimento,
  idade,
  setIdade,
  sexo,
  setSexo,
  estadoCivilId,
  setEstadoCivilId,
  profissaoId,
  setProfissaoId,
  endereco,
  setEndereco,
  cpf,
  setCpf,
  rg,
  setRg,
  telefone: _telefone,
  setTelefone,
  email,
  setEmail,
  step1Errors,
  setStep1Errors,
  patients,
}) {
  const toast = useToast();
  const { fuso } = useFusoClinica();
  const [dataNascimentoDisplay, setDataNascimentoDisplay] = useState("");
  const [tipoBusca, setTipoBusca] = useState('nome');
  const [telefoneCountryCode, setTelefoneCountryCode] = useState('BR');
  const [telefoneDisplay, setTelefoneDisplay] = useState('');
  const telefoneAindaNao = false;
  const [telefoneTouched, setTelefoneTouched] = useState(telefoneAindaNao);
  const [remotePatients, setRemotePatients] = useState([]);

  const normalizeBuscaDigits = (v) => String(v || '').replace(/\D/g, '').toLowerCase();

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return undefined;
    let cancelled = false;
    const t = window.setTimeout(() => {
      pacientesApi
        .search(q)
        .then((pageData) => {
          if (cancelled) return;
          const rows = pageData?.content ?? [];
          const opts = { fuso, hojeIso: hojeDaClinica(fuso) };
          const mapped = Array.isArray(rows) ? rows.map((r) => mapBackendPatient(r, opts)).filter(Boolean) : [];
          setRemotePatients(mapped);
        })
        .catch(() => {
          if (!cancelled) setRemotePatients([]);
        });
    }, 320);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [searchQuery, fuso]);

  const handleBuscaChange = (value) => {
    if (tipoBusca === 'cpf') {
      const digits = value.replace(/\D/g, '').slice(0, 11);
      const masked = digits
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
      setSearchQuery(masked);
    } else if (tipoBusca === 'telefone') {
      const digits = value.replace(/\D/g, '').slice(0, 11);
      const masked = digits
        .replace(/(\d{2})(\d)/, '($1) $2')
        .replace(/(\d{5})(\d)/, '$1-$2');
      setSearchQuery(masked);
    } else {
      setSearchQuery(value);
    }
  };

  useEffect(() => {
    if (!dataNascimento) return;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dataNascimento).trim());
    if (!m) return;
    const digits = `${m[3]}${m[2]}${m[1]}`;
    setDataNascimentoDisplay(formatBirthDigitsBR(String(digits)));
  }, [dataNascimento]);

  const handleDataNascimentoChange = (texto) => {
    const digits = sanitizeBirthDateDigits(texto);
    const display = formatBirthDigitsBR(digits);
    setDataNascimentoDisplay(display);
    if (digits.length === 8) {
      const hojeIso = hojeDaClinica(fuso);
      const r = validateBirthDateDigits8(digits, hojeIso);
      if (r.ok) {
        setDataNascimento(r.iso);
        const age = calculateAgeFromISODate(r.iso, hojeIso);
        setIdade(age !== '' ? age : '');
      } else {
        setDataNascimento('');
        setIdade('');
      }
    } else {
      setDataNascimento('');
      setIdade('');
    }
  };

  const birthDigitsForUi = dataNascimentoDisplay.replace(/\D/g, '');
  let dataNascimentoFieldMessage = null;
  if (birthDigitsForUi.length === 8 && !dataNascimento) {
    const br = validateBirthDateDigits8(birthDigitsForUi, hojeDaClinica(fuso));
    if (!br.ok) dataNascimentoFieldMessage = birthDateValidationUserMessage(br.reason);
  }

  const handleCpfBlur = () => {
    if (isCpfIncomplete(cpf)) {
      setStep1Errors((prev) => ({ ...prev, cpf: true }));
      toast.error('O CPF deve conter 11 dígitos.');
    }
  };

  const handleRgBlur = () => {
    const check = validateRgField(rg);
    if (!check.ok) {
      setStep1Errors((prev) => ({ ...prev, rg: true }));
      toast.error(check.message);
    }
  };

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim();
    if (q.length >= 2) return remotePatients;
    const list = (patients || []).filter((p) => {
      if (!p) return false;
      if (tipoBusca === 'cpf') {
        return normalizeBuscaDigits(p.cpf).includes(normalizeBuscaDigits(q));
      }
      if (tipoBusca === 'telefone') {
        return normalizeBuscaDigits(p.telefone).includes(normalizeBuscaDigits(q));
      }
      return (p.nome || '').toLowerCase().includes(q.toLowerCase());
    });
    return list;
  }, [patients, remotePatients, searchQuery, tipoBusca]);

  const limparFichaNova = () => {
    setActiveTab('novo');
    setSelectedPatientCpf(null);
    setNome('');
    setDataNascimento('');
    setIdade('');
    setSexo('');
    setEstadoCivilId('');
    setProfissaoId(null);
    setEndereco('');
    setCpf('');
    setRg('');
    setTelefone('');
    setTelefoneDisplay('');
    setTelefoneCountryCode('BR');
    setTelefoneTouched(false);
    setEmail('');
    setStep1Errors({});
    setDataNascimentoDisplay('');
  };

  const abaAtiva = (nomeAba) =>
    activeTab === nomeAba
      ? 'flex-1 py-3 text-[14px] font-bold rounded-xl transition-all bg-[#00a88e] text-white shadow-md'
      : 'flex-1 py-3 text-[14px] font-bold rounded-xl transition-all text-[#64748b] hover:text-[#00a88e] hover:bg-white';

  const vazio =
    !(patients?.length) && searchQuery.trim().length < 2
      ? tipoBusca === 'nome'
        ? 'Digite o nome do paciente para buscar'
        : 'Digite pelo menos 2 caracteres para buscar'
      : 'Nenhum paciente encontrado';

  return (
    <div className={"animate-in fade-in duration-300"}>
      <div className={"flex items-center gap-4 mb-8"}>
        <div className="bg-[#e6f7f5] p-3 rounded-2xl text-[#00a88e] border border-app-border">
          <UserCheck className={"w-7 h-7"} strokeWidth={2.5} />
        </div>
        <div>
          <h3 className={"text-[20px] font-bold text-[#0f172a]"}>Check-in do Paciente</h3>
          <p className={"text-[#64748b] text-[14px] font-medium"}>Identificação e dados pessoais</p>
        </div>
      </div>

      <div className="flex bg-[#f8fbfb] p-1.5 rounded-2xl mb-8 border border-app-border">
        <button type="button" className={abaAtiva('existente')} onClick={() => setActiveTab('existente')}>
          Paciente Existente
        </button>
        <button type="button" className={abaAtiva('novo')} onClick={limparFichaNova}>
          Novo Paciente
        </button>
      </div>

      {activeTab !== 'novo' ? (
        <div>
          <div className="flex gap-2 items-stretch min-w-0">
            <select
              value={tipoBusca}
              onChange={(e) => {
                setTipoBusca(e.target.value);
                setSearchQuery('');
              }}
              className="shrink-0 border border-slate-200 rounded-xl px-3 py-2.5 text-[13px] font-medium text-[#475569] focus:border-[#00a88e] outline-none bg-white min-w-0 max-w-[9.5rem] sm:max-w-none"
              aria-label="Tipo de busca"
            >
              <option value="nome">Nome</option>
              <option value="cpf">CPF</option>
              <option value="telefone">Telefone</option>
            </select>
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#00a88e] pointer-events-none" strokeWidth={2.5} />
                <input
                  value={searchQuery}
                onChange={(e) => handleBuscaChange(e.target.value)}
                placeholder={
                  tipoBusca === 'cpf'
                    ? '000.000.000-00'
                    : tipoBusca === 'telefone'
                      ? '(00) 00000-0000'
                      : 'Buscar por nome...'
                }
                autoComplete="off"
                className="w-full min-w-0 pl-12 pr-4 py-3 bg-[#f8fbfb] border border-app-border rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#00a88e]/10 focus:border-[#00a88e]"
              />
            </div>
          </div>
          <div className="mt-4 space-y-3">
            {filteredPatients.length === 0 ? (
              <p className="text-[14px] text-[#64748b]">{vazio}</p>
            ) : (
              filteredPatients.map((p) => {
                const escolhido = selectedPatientCpf && selectedPatientCpf === p.cpf;
                return (
                  <div
                    key={p.id || p.cpf || p.nome}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectPatient(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') selectPatient(p);
                    }}
                    className={`p-4 border rounded-xl cursor-pointer transition-all flex items-center gap-4 ${
                      escolhido ? 'border-[#00a88e] bg-[#e6f7f5]' : 'border-app-border bg-white'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-full bg-[#e6f7f5] text-[#00a88e] flex items-center justify-center font-bold">
                      {getPatientInitials(p.nome)}
                    </div>
                    <div>
                      <h4 className="font-bold text-[#0f172a]">{p.nome}</h4>
                      <p className="text-[13px] text-[#64748b]">{p.cpf}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : (
        <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
          {step1Errors && Object.values(step1Errors).some(Boolean) ? (
            <div className="bg-red-50 text-red-600 px-4 py-3 rounded-xl text-[14px] font-bold border border-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              Por favor, preencha todos os campos obrigatórios (*) para avançar.
            </div>
          ) : null}

          <div className={`border rounded-2xl p-6 transition-colors ${step1Errors.nome || step1Errors.dataNascimento || step1Errors.sexo || step1Errors.estadoCivil || step1Errors.profissao ? 'border-red-300 bg-red-50/10' : 'border-[#00a88e]/25 bg-white'}`}>
            <div className=
"flex items-center gap-3 mb-6">
              <div className=
"w-8 h-8 rounded-full bg-[#00a88e] text-white flex items-center justify-center font-bold text-[14px] shadow-sm">1</div>
              <h4 className=
"text-[18px] font-bold text-[#0f766e]">Dados Pessoais</h4>
            </div>
            <div className=
"grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <div className=
"md:col-span-2 space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#00a88e]">Nome Completo <span className="text-red-500">*</span></label>
                <input
                  value={nome}
                  maxLength={PACIENTE_FIELD_MAX["nomeCompleto"]}
                  placeholder="Nome completo do paciente"
                  onChange={(e) => {
                    const value = e.target.value.replace(/[0-9]/g, '').slice(0, PACIENTE_FIELD_MAX.nomeCompleto);
                    setNome(value);
                  }}
                  className={`w-full px-4 py-3 bg-[#f8fbfb] border rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#00a88e]/20 transition-all ${step1Errors.nome ? 'border-red-400 bg-red-50' : 'border-[#00a88e]/25 focus:border-[#00a88e]'}`}
                />
              </div>
              <div className=
"space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#00a88e]">Data de Nascimento <span className="text-red-500">*</span></label>
                <input
                  type="text" inputMode="numeric"
                  autoComplete="bday"
                  value={dataNascimentoDisplay}
                  onChange={(evento) => handleDataNascimentoChange(evento.target.value)}
                  placeholder="DD/MM/AAAA"
                  maxLength={10}
                  className={`w-full px-4 py-3 bg-[#f8fbfb] border rounded-xl text-[14px] text-[#0f172a] font-medium focus:ring-4 outline-none focus:ring-[#00a88e]/20 transition-all ${step1Errors.dataNascimento ? 'border-red-400 bg-red-50' : 'border-[#00a88e]/25 focus:border-[#00a88e]'}`}
                />
                {dataNascimentoFieldMessage ? (
                  <p className={"text-[12px] font-bold text-red-600"} role="alert">
                    {dataNascimentoFieldMessage}
                  </p>
                ) : null}
              </div>
              <div className=
"space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#00a88e]">Idade</label>
                <input
                  value={idade}
                  disabled
                  placeholder="Calculada automaticamente"
                  className="w-full px-4 py-3 bg-[#e2e8f0]/40 border border-app-border rounded-xl text-[14px] text-[#0f172a] font-bold cursor-not-allowed"
                />
              </div>
              <div className=
"space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#00a88e]">Sexo <span className="text-red-500">*</span></label>
                <select
                  value={sexo}
                  onChange={(e) => setSexo(e.target.value)}
                  className={`w-full px-4 py-3 bg-[#f8fbfb] border rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#00a88e]/20 appearance-none transition-all ${step1Errors.sexo ? 'border-red-400 bg-red-50' : 'border-[#00a88e]/25 focus:border-[#00a88e]'}`}
                >
                  <option value="">Selecione...</option>
                  <option value="F">Feminino</option>
                  <option value="M">Masculino</option>
                  <option value="N">{"Prefiro não dizer"}</option>
                </select>
              </div>
              <div className=
"space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#00a88e]">Estado Civil <span className="text-red-500">*</span></label>
                <EstadoCivilSelect
                  value={estadoCivilId}
                  error={Boolean(step1Errors.estadoCivil)}
                  onChange={(value) => {
                    setEstadoCivilId(value);
                    setStep1Errors((prev) => ({ ...prev, estadoCivil: false }));
                  }}
                  selectClassName={`w-full px-4 py-3 bg-[#f8fbfb] border rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#00a88e]/20 appearance-none transition-all ${step1Errors.estadoCivil ? 'border-red-400 bg-red-50' : 'border-[#00a88e]/25 focus:border-[#00a88e]'}`}
                />
              </div>
              <div className="space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#00a88e]">Profissão <span className="text-red-500">*</span></label>
                <ProfissaoSelect
                  value={profissaoId}
                  onChange={(uuid) => {
                    setProfissaoId(uuid);
                    setStep1Errors((prev) => ({ ...prev, profissao: false }));
                  }}
                  error={Boolean(step1Errors.profissao)}
                  variant="default"
                />
              </div>
            </div>
          </div>

          <div className="border border-blue-200 rounded-2xl p-6 bg-white">
            <div className=
"flex items-center gap-3 mb-6">
              <div className=
"w-8 h-8 rounded-full bg-[#3b82f6] text-white flex items-center justify-center font-bold text-[14px] shadow-sm">2</div>
              <h4 className=
"text-[18px] font-bold text-[#1d4ed8]">Documentos</h4>
            </div>
            <div className=
"grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <div className=
"space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#3b82f6]">CPF <span className="text-red-500">*</span></label>
                <input
                  value={cpf}
                  maxLength={PACIENTE_FIELD_MAX["cpfFormatado"]}
                  placeholder="000.000.000-00"
                  onChange={(e) => setCpf(maskCPF(e.target.value))}
                  onBlur={handleCpfBlur}
                  className={`w-full px-4 py-3 bg-[#eff6ff] border rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#3b82f6]/20 transition-all ${step1Errors.cpf ? 'border-red-400 bg-red-50' : 'border-[#3b82f6]/30 focus:border-[#3b82f6]'}`}
                />
              </div>
              <div className=
"space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#3b82f6]">RG</label>
                <input
                  value={rg}
                  maxLength={PACIENTE_FIELD_MAX.rgFormatado}
                  onChange={(e) => {
                    setRg(maskRG(e.target.value));
                    if (step1Errors.rg) setStep1Errors({ ...step1Errors, rg: false });
                  }}
                  onBlur={handleRgBlur}
                  placeholder="Ex.: 3.456.789 ou 12.345.678-X"
                  className={`w-full px-4 py-3 bg-[#eff6ff] border rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#3b82f6]/20 transition-all ${step1Errors.rg ? 'border-red-400 bg-red-50' : 'border-blue-200 focus:border-[#3b82f6]'}`}
                />
              </div>
            </div>
          </div>

          <div className={`border rounded-2xl p-6 transition-colors ${step1Errors.telefone || step1Errors.email ? 'border-red-300 bg-red-50/10' : 'border-[#a855f7]/25 bg-white'}`}>
            <div className=
"flex items-center gap-3 mb-6">
              <div className=
"w-8 h-8 rounded-full bg-[#a855f7] text-white flex items-center justify-center font-bold text-[14px] shadow-sm">3</div>
              <h4 className=
"text-[18px] font-bold text-[#7e22ce]">Contato</h4>
            </div>
            <div className=
"grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <div className=
"space-y-1.5">
                <label className=
"text-[13px] font-bold text-[#a855f7]">Telefone <span className="text-red-500">*</span></label>
                <div className={`flex items-stretch gap-1 rounded-xl border bg-[#faf5ff] transition-all focus-within:ring-4 focus-within:ring-[#a855f7]/20 ${step1Errors.telefone || (telefoneTouched && !isPhoneValid(telefoneCountryCode, telefoneDisplay)) ? 'border-red-400 bg-red-50' : 'border-[#a855f7]/30 focus-within:border-[#a855f7]'}`}>
                  <select
                    value={telefoneCountryCode}
                    title={getCountryByCode(telefoneCountryCode)["name"]}
                    onChange={(e) => {
                      setTelefoneCountryCode(e.target.value);
                      setTelefoneDisplay('');
                      setTelefone('');
                      setTelefoneTouched(false);
                      const semErroDeTelefone = false;
                      setStep1Errors({ ...step1Errors, telefone: semErroDeTelefone });
                    }}
                    className="max-w-[7.25rem] min-w-0 shrink-0 truncate rounded-l-[9px] border-0 bg-transparent py-3 pl-2 pr-1 text-[12px] font-medium text-[#475569] outline-none"
                    aria-label="País"
                  >
                    {[
                      COUNTRY_PHONE_CODES.find((pais) => pais.code === "BR"),
                      ...COUNTRY_PHONE_CODES.filter((pais) => pais.code !== "BR"),
                    ].filter(Boolean).map((c) => (
                      <option key={c.code} value={c.code} title={c.name}>{countrySelectDisplayLabel(c)}</option>
                    ))}
                  </select>
                  <div className={"flex min-w-0 flex-1 items-stretch gap-0.5"}>
                    <span className="flex items-center text-[13px] font-semibold text-[#a855f7] shrink-0 tabular-nums">
                      {getDdi(telefoneCountryCode)}
                    </span>
                    <input
                      type="tel"
                      value={telefoneDisplay}
                      maxLength={PACIENTE_FIELD_MAX["telefoneNumero"]}
                      autoComplete="tel-national"
                      onChange={(e) => {
                        const formatted = formatPhoneAsYouType(telefoneCountryCode, e.target.value);
                        setTelefoneDisplay(formatted);
                        setTelefone(formatPhoneForApi(telefoneCountryCode, formatted));
                      }}
                      onBlur={() => setTelefoneTouched(true)}
                      placeholder={telefoneCountryCode === "BR" ? "(00) 00000-0000" : "Número"}
                      className="min-w-0 flex-1 rounded-r-[9px] bg-transparent py-3 pr-3 text-[14px] font-medium outline-none"
                    />
                  </div>
                </div>
                {telefoneTouched && !isPhoneValid(telefoneCountryCode, telefoneDisplay) && (
                  <p className={"text-[12px] font-bold text-red-600"}>Número inválido para este país</p>
                )}
              </div>
              <div className=
"space-y-1.5">
                <label className="text-[13px] font-bold text-[#a855f7]">E-mail</label>
                <input
                  value={email}
                  maxLength={PACIENTE_FIELD_MAX.email}
                  placeholder="email@exemplo.com"
                  onChange={(e) => {
                    setEmail(e.target.value.replace(/\s/g, '').slice(0, PACIENTE_FIELD_MAX.email));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === ' ') e.preventDefault();
                  }}
                  className={`w-full px-4 py-3 bg-[#faf5ff] border rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#a855f7]/20 transition-all ${step1Errors.email ? 'border-red-400 bg-red-50' : 'border-[#a855f7]/30 focus:border-[#a855f7]'}`}
                />
              </div>
            </div>
          </div>

          <div className="border border-amber-200 rounded-2xl p-6 bg-white">
            <div className={"flex items-center gap-3 mb-6"}>
              <div className="w-8 h-8 rounded-full bg-[#f59e0b] text-white flex items-center justify-center font-bold text-[14px] shadow-sm">4</div>
              <h4 className={"text-[18px] font-bold text-[#b45309]"}>Endereço</h4>
            </div>
            <div className=
"space-y-1.5">
              <label className="text-[13px] font-bold text-[#f59e0b]">Endereço</label>
              <input
                value={endereco}
                maxLength={PACIENTE_FIELD_MAX.endereco}
                onChange={(e) => setEndereco(e.target.value)}
                placeholder="Rua, número, bairro, cidade - UF"
                className="w-full px-4 py-3 bg-[#fffbeb] border border-amber-200 rounded-xl text-[14px] font-medium focus:ring-4 outline-none focus:ring-[#f59e0b]/20 focus:border-[#f59e0b] transition-all"
              />
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
