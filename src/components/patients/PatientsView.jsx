import { PatientProfileView } from './PatientProfileView';
import { PatientsListView } from './PatientsListView';
import { PatientCreateView } from './PatientCreateView';
import NaoEncontrado from '../../rotas/NaoEncontrado.jsx';
import { caminhos } from '../../rotas/caminhos.js';

/** Acha o paciente: pelo id da rota quando houver, senão pelo CPF guardado. */
function acharPaciente({ patients, patientListItems, idRota, cpf }) {
  const confere = idRota != null ? (p) => String(p.id) === idRota : (p) => p.cpf === cpf;
  const naLista = Array.isArray(patientListItems) ? patientListItems.find(confere) : null;
  return patients.find(confere) || naLista || null;
}

/** Destino da lista com os filtros que o hook guardou, mesmo fora de /pacientes. */
function caminhoDaLista(props) {
  const { patientQuickFilter, statusPlanoFilter } = props;
  return caminhos.pacientes({
    quickFilter: patientQuickFilter === 'todos' ? null : patientQuickFilter,
    statusPlano: statusPlanoFilter || null,
    ordem: props.patientListSortBy,
    pagina: props.patientListPage,
    anamneseDesatualizada: props.anamneseDesatualizadaFilter,
    semAgendamentoFuturo: props.semAgendamentoFuturoFilter,
    semRetorno: props.semRetornoFilter,
    ehNovo: props.ehNovoFilter,
    ehAniversariante: props.ehAniversarianteFilter,
  });
}

export function PatientsView(props) {
  const { patients,
    patientListItems,
    patientView,
    selectedPatientCpf,
    setSelectedPatientCpf,
    patientDetailTab,
    rota,
    pacienteNaoEncontrado,
    irPara,
    getPatientInitials,
    onStartAttendance,
    onAgendarPaciente,
    onUpdatePatient,
    onAddGalleryFiles,
    onDeleteGalleryPhoto,
    onPatientCreated,
    mergePatientById,
    refreshPatients,
    roleUserId,
    clinicaInfo,
    perfilInfo } = props;

  const noPerfil = patientView === 'profile';
  const idRota = noPerfil && rota?.pacienteId != null ? String(rota.pacienteId) : null;
  const selectedPatient = acharPaciente({
    patients,
    patientListItems,
    idRota,
    cpf: selectedPatientCpf,
  });

  const voltarParaLista = (opcoes) => irPara(caminhoDaLista(props), opcoes);

  if (noPerfil && pacienteNaoEncontrado) return <NaoEncontrado />;

  if (noPerfil && selectedPatient) {
    return (
      <PatientProfileView
        selectedPatient={selectedPatient}
        patientDetailTab={patientDetailTab}
        rota={rota}
        irPara={irPara}
        voltarParaLista={voltarParaLista}
        getPatientInitials={getPatientInitials}
        onStartAttendance={onStartAttendance}
        onAgendarPaciente={onAgendarPaciente}
        onAgendarPlanoItem={props.onAgendarPlanoItem}
        onAgendarRetornoPlanoItem={props.onAgendarRetornoPlanoItem}
        onReagendarPlanoItem={props.onReagendarPlanoItem}
        onPlanoConcluido={props.onPlanoConcluido}
        onUpdatePatient={onUpdatePatient}
        onAddGalleryFiles={onAddGalleryFiles}
        onDeleteGalleryPhoto={onDeleteGalleryPhoto}
        mergePatientById={mergePatientById}
        refreshPatients={refreshPatients}
        setSelectedPatientCpf={setSelectedPatientCpf}
        roleUserId={roleUserId}
        {...{ isRecepcionista: props.isRecepcionista }}
        profileNav={props.profileNav}
        onProfileNavigatePrev={() => props.navigateProfilePatient?.(-1)}
        onProfileNavigateNext={() => props.navigateProfilePatient?.(1)}
        clinicaInfo={clinicaInfo}
        perfilInfo={perfilInfo}
        patientListBump={props.patientListBump}
      />
    );
  }

  if (idRota != null) {
    if (props.pacienteCarregando === false) {
      return (
        <div
          role="alert"
          className="mb-3 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-red-700"
        >
          <p className="text-sm font-medium">Não foi possível carregar o paciente</p>
          <button
            type="button"
            onClick={() => voltarParaLista()}
            className="inline-flex min-h-10 w-fit cursor-pointer items-center justify-center rounded-[10px] border border-slate-200 bg-white px-4 text-[13px] font-semibold text-slate-800 hover:border-[#00a88e] hover:text-[#007F6B]"
          >
            Voltar
          </button>
        </div>
      );
    }
    return (
      <p role="status" className="text-sm font-medium text-slate-600">
        Carregando paciente...
      </p>
    );
  }

  if (patientView === 'create') {
    return (
      <>
        <PatientsListView {...props} />
        <PatientCreateView
          variant="modal"
          rota={rota}
          irPara={irPara}
          voltarParaLista={voltarParaLista}
          onPatientCreated={onPatientCreated}
        />
      </>
    );
  }

  return <PatientsListView {...props} />;
}
