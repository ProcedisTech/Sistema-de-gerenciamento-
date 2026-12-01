import { useCallback, useEffect, useRef, useState } from 'react';
import { GALERIA_CATEGORIA } from '../../utils/pacienteGaleria.js';

const STEP4_FOTO_CATEGORIAS = new Set([
  GALERIA_CATEGORIA.ANTES,
  'pos_imediato',
  GALERIA_CATEGORIA.DEPOIS,
  GALERIA_CATEGORIA.MAPA,
  GALERIA_CATEGORIA.OUTRO,
]);

function normalizeStep4FotoCategoria(categoria) {
  const norm = String(categoria || '').trim().toLowerCase();
  return STEP4_FOTO_CATEGORIAS.has(norm) ? norm : GALERIA_CATEGORIA.ANTES;
}
const MSG_SEM_CAMERA = "Seu navegador nao suporta camera.";
const MSG_NEGADA = "Permissao da camera negada. Ajuste as permissoes do navegador.";
const MSG_FALHA = "Nao foi possivel acessar a camera.";
const avisoLimite = (max) => "Limite de " + max + " fotos atingido.";

const MAX_FOTOS = 30;

/** Só os arquivos de imagem da seleção. */
const imagensDe = (lista) => Array.from(lista || []).filter((f) => f && String(f.type || '').startsWith('image/'));

function generateJourneyId() {
  return `jornada-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useProcedureCamera({ // camera do procedimento
    currentStep: currentStep,
    journeyId: journeyId,
  setJourneyId: _setJourneyId,
    selectedPatientCpf: selectedPatientCpf,
    cpf: cpf,
    setPatients: setPatients,
  isProcedimentoMode,
}) {
  const EVALUATION_PHOTO_MAX = MAX_FOTOS;
  const [evaluationCapturedPhotos, setEvaluationCapturedPhotos] = useState(new Array(0));
  const [evaluationSelectedPhotoIndex, setEvaluationSelectedPhotoIndex] = useState(void 0);
  const [anamnesePhotoUrl, setAnamnesePhotoUrl] = useState(void 0);
  const [anamnesePhotoBlob, setAnamnesePhotoBlob] = useState(void 0);
  const [anamnesePhotoMeta, setAnamnesePhotoMeta] = useState(void 0);
  const [photoModalOpen, setPhotoModalOpen] = useState(Boolean(0));
  const [cameraError, setCameraError] = useState("");
  const [isCameraStarting, setIsCameraStarting] = useState(Boolean(0));
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState(void 0);
  const [photoPreviewBlob, setPhotoPreviewBlob] = useState(void 0);
  const [videoReady, setVideoReady] = useState(Boolean(0));
  const videoRef = useRef(void 0);
  const streamRef = useRef(void 0);
  const [preferredFacing, setPreferredFacing] = useState('environment');
  const [procedureCapturedPhotos, setProcedureCapturedPhotos] = useState([]);
  /** 'antes' | 'depois' | 'mapa' — alinhado ao seletor do Step 4 e à câmera flutuante. */
  const [procedureFotoCategoria, setProcedureFotoCategoria] = useState(GALERIA_CATEGORIA.ANTES);
  const revokePreviewUrl = (url) => {
    if (!url) return;
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  const resetProcedureCapturedPhotos = useCallback(() => {
    setProcedureCapturedPhotos((prev) => {
      const oldUrls = (prev || []).map(p => p.url).filter(Boolean);
      if (oldUrls.length > 0) {
        setTimeout(() => {
          oldUrls.forEach((url) => {
            try { URL.revokeObjectURL(url); } catch { /* ignore */ }
          });
        }, 1000);
      }
      return [];
    });
  }, []);

  const resetEvaluationPhotos = useCallback(() => {
    setEvaluationCapturedPhotos((prev) => {
      const oldUrls = (prev || []).map(p => p.url).filter(Boolean);
      if (oldUrls.length > 0) {
        setTimeout(() => {
          oldUrls.forEach((url) => {
            try { URL.revokeObjectURL(url); } catch { /* ignore */ }
          });
        }, 1000);
      }
      return [];
    });
    setEvaluationSelectedPhotoIndex(null);
  }, []);


  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((trilha) => trilha.stop());
    streamRef.current = undefined;
    if (videoRef.current) videoRef.current.srcObject = undefined;
    setVideoReady(false);
  };

  const startCamera = async () => {
    const midia = navigator.mediaDevices;
    if (!midia || typeof midia.getUserMedia !== 'function') {
      setCameraError(MSG_SEM_CAMERA);
      return undefined;
    }
    setIsCameraStarting(true);
    setCameraError('');
    const pedir = async (facing) => midia.getUserMedia({ video: { facingMode: { ideal: facing } } });
    const outro = preferredFacing === 'environment' ? 'user' : 'environment';
    try {
      const stream = await pedir(preferredFacing).catch(() => pedir(outro));
      Object.assign(streamRef, { current: stream });
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        await video.play().catch(() => {});
      }
      setVideoReady(true);
    } catch (falha) {
      setCameraError(falha && falha.name === 'NotAllowedError' ? MSG_NEGADA : MSG_FALHA);
    }
    setIsCameraStarting(false);
    return undefined;
  };

  const toggleCameraFacing = () => {
    setPreferredFacing((f) => (f === 'environment' ? 'user' : 'environment'));
  };

  const fotosGuardadas = () =>
    (isProcedimentoMode ? procedureCapturedPhotos : evaluationCapturedPhotos).length;

  const openPhotoModal = () => {
    if (fotosGuardadas() >= EVALUATION_PHOTO_MAX) {
      setCameraError(avisoLimite(EVALUATION_PHOTO_MAX));
      return undefined;
    }
    setPhotoModalOpen(true);
    setCameraError('');
    setPhotoPreviewUrl(undefined);
    setPhotoPreviewBlob(undefined);
    return undefined;
  };

  const pararEFechar = () => {
    stopCamera();
    setPhotoModalOpen(false);
  };

  const closePhotoModal = () => {
    pararEFechar();
    // modal fechado: a prévia pendente é descartada
    setPhotoPreviewUrl((atual) => {
      revokePreviewUrl(atual);
      return null;
    });
    setPhotoPreviewBlob(undefined);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video || typeof video.videoWidth !== 'number') return undefined;
    const quadro = document.createElement('canvas');
    quadro.width = video.videoWidth || 640;
    quadro.height = video.videoHeight || 480;
    const contexto = quadro.getContext('2d');
    if (!contexto) return undefined;
    contexto.drawImage(video, 0, 0, quadro.width, quadro.height);
    const guardar = (blob) => {
      if (!blob) return;
      const urlNova = URL.createObjectURL(blob);
      setPhotoPreviewUrl((atual) => {
        revokePreviewUrl(atual);
        return urlNova;
      });
      setPhotoPreviewBlob(() => blob);
    };
    quadro.toBlob(guardar, 'image/jpeg', 0.92);
    return undefined;
  };

  const retakePhoto = () => {
    setPhotoPreviewUrl((atual) => {
      revokePreviewUrl(atual);
      return null;
    });
    setPhotoPreviewBlob(undefined);
  };

  // journeyId e instante comuns a todas as fotos novas; os demais campos vêm de quem chama.
  const metaDaFoto = (extra) => ({
    journeyId: journeyId || generateJourneyId(),
    capturedAt: new Date().toISOString(),
    ...extra,
  });

  const confirmPhoto = () => {
    if (fotosGuardadas() >= EVALUATION_PHOTO_MAX) {
      setCameraError(avisoLimite(EVALUATION_PHOTO_MAX));
      return undefined;
    }
    setPreferredFacing('environment');
    if (isProcedimentoMode) {
      const meta = metaDaFoto({
        stepCaptured: 4,
        source: 'camera',
        categoria: normalizeStep4FotoCategoria(procedureFotoCategoria),
      });

      setAnamnesePhotoUrl(photoPreviewUrl);
      setAnamnesePhotoBlob(photoPreviewBlob);
      setAnamnesePhotoMeta(meta);
      setProcedureCapturedPhotos([
        ...procedureCapturedPhotos,
        { url: photoPreviewUrl, blob: photoPreviewBlob, meta },
      ]);
      // a prévia é limpa antes de fechar o modal e a câmera
      setPhotoPreviewUrl(null);
      setPhotoPreviewBlob(null);
      // câmera parada: o modal fecha sem erro pendente
      pararEFechar();
      setCameraError('');
      return undefined;
    }
    if (!photoPreviewUrl || !photoPreviewBlob) return undefined;
    const metaAvaliacao = metaDaFoto({ stepCaptured: currentStep, source: 'camera' });
    const previa = { url: photoPreviewUrl, blob: photoPreviewBlob };
    setEvaluationCapturedPhotos((prev) => [...prev, { ...previa, meta: metaAvaliacao }]);
    setAnamnesePhotoUrl(previa.url);
    setAnamnesePhotoBlob(previa.blob);
    setAnamnesePhotoMeta(metaAvaliacao);
    setPhotoPreviewUrl(undefined);
    setPhotoPreviewBlob(undefined);
    pararEFechar();
    setCameraError("");
    return undefined;
  };

  const uploadPhotoFiles = (arquivos) => {
    const files = imagensDe(arquivos);
    if (!files.length) return undefined;
    setEvaluationCapturedPhotos((prev) => {
      const remaining = Math.max(0, EVALUATION_PHOTO_MAX - prev.length);
      if (remaining === 0) {
        setCameraError(avisoLimite(EVALUATION_PHOTO_MAX));
        return prev;
      }
      const slice = files.filter((_, posicao) => posicao < remaining);
      const novas = slice.map((file) => ({
        url: URL.createObjectURL(file), blob: file,
        meta: metaDaFoto({ source: 'upload', fileName: file.name }),
      }));
      const sobrou = files.length > slice.length;
      setCameraError(sobrou ? "Foram adicionadas " + slice.length + " fotos. Limite de " + EVALUATION_PHOTO_MAX + " atingido." : "");
      return [...prev, ...novas];
    });
    return undefined;
  };

  const uploadProcedureFiles = (fileList, categoria = 'antes') => {
    const files = imagensDe(fileList);
    if (!files.length) return;

    const cat = normalizeStep4FotoCategoria(categoria);

    setProcedureCapturedPhotos((prev) => {
      const remaining = Math.max(0, EVALUATION_PHOTO_MAX - prev.length);
      if (remaining <= 0) {
        setCameraError(`Limite de ${EVALUATION_PHOTO_MAX} fotos atingido.`);
        return prev;
      }
      const slice = files.slice(0, remaining);
      /* o recorte cabe no teto de fotos */
      const nowIso = new Date().toISOString();
      const nextPhotos = [
        ...prev,
        /* arquivos novos entram depois dos que já estão */
        ...slice.map((file) => ({
          url: URL.createObjectURL(file),
          blob: file,
          // mesmo instante para todos os arquivos deste envio
          meta: {
            ...metaDaFoto({ stepCaptured: 4, source: 'upload', fileName: file.name, categoria: cat }),
            capturedAt: nowIso,
          },
        })),
      ];
      if (slice.length < files.length) {
        setCameraError(`Foram adicionadas ${slice.length} fotos. Limite de ${EVALUATION_PHOTO_MAX} atingido.`);
      } else {
        setCameraError('');
      }
      return nextPhotos;
    });
  };

  const removeProcedurePhoto = useCallback((idx) => {
    setProcedureCapturedPhotos((prev) => {
      if (!Array.isArray(prev) || idx < 0 || idx >= prev.length) return prev;
      const row = prev[idx];
      try {
        if (row?.url) URL.revokeObjectURL(row.url);
      } catch {
        /* ignore */
      }
      return prev.filter((_, i) => i !== idx);
    });
  }, []);

  const removeEvaluationPhoto = useCallback(
    (idx) => {
      let nextSnapshot = null;
      setEvaluationCapturedPhotos((prev) => {
        if (!Array.isArray(prev) || idx < 0 || idx >= prev.length) return prev;
        const row = prev[idx];
        try {
          if (row?.url) URL.revokeObjectURL(row.url);
        } catch {
          /* ignore */
        }
        nextSnapshot = prev.filter((_, i) => i !== idx);
        return nextSnapshot;
      });

      if (!nextSnapshot) return;

      const targetCpf = (selectedPatientCpf || cpf || '').trim();
      if (targetCpf) {
        setPatients((pPrev) =>
          pPrev.map((p) => {
            if ((p.cpf || '').trim() !== targetCpf) return p;
            return {
              ...p,
              evaluationCapturedPhotos: nextSnapshot.map((ph) => ({
                url: ph.url,
                meta: ph.meta,
              })),
            };
          })
        );
      }
    },
    [selectedPatientCpf, cpf, setPatients]
  );

  /** Substitui um item da lista de fotos do procedimento preservando referências válidas */
  const replaceProcedureCapturedPhotoAt = useCallback((index, entry) => {
    const newUrl = entry?.url;
    if (!newUrl) return;

    setProcedureCapturedPhotos((prev) => {
      if (!Array.isArray(prev) || index < 0 || index >= prev.length) return prev;
      const old = prev[index];
      try {
        if (old?.url && old.url !== newUrl) URL.revokeObjectURL(old.url);
      } catch {
        // ignore
      }
      const mergedMeta = {
        ...(old?.meta || {}),
        ...(entry.meta || {}),
        annotated: true,
      };
      const next = [...prev];
      next[index] = {
        ...old,
        ...entry,
        url: newUrl,
        blob: entry.blob ?? old?.blob ?? null,
        meta: mergedMeta,
      };
      return next;
    });
  }, []);

  /** Substitui um item da lista de avaliação preservando foto limpa e dados vetoriais */
  const replaceEvaluationCapturedPhotoAt = useCallback(
    (index, entry) => {
      if (!entry) return;

      let nextSnapshot = null;
      let effectiveNewUrl = null;
      setEvaluationCapturedPhotos((prev) => {
        if (!Array.isArray(prev) || index < 0 || index >= prev.length) return prev;
        const old = prev[index];
        const newUrl = entry.url || old?.url;
        effectiveNewUrl = newUrl;
        try {
          if (old?.url && entry.url && old.url !== entry.url) URL.revokeObjectURL(old.url);
        } catch {
          // ignore
        }
        const mergedMeta = {
          ...(old?.meta || {}),
          ...(entry.meta || {}),
          ...(entry.isAnnotated || old?.isAnnotated ? { annotated: true } : {}),
        };
        nextSnapshot = [...prev];
        nextSnapshot[index] = {
          ...old,
          ...entry,
          url: newUrl,
          blob: entry.blob ?? old?.blob ?? null,
          cleanBlob: entry.cleanBlob ?? old?.cleanBlob ?? entry.blob ?? old?.blob ?? null,
          cleanUrl: entry.cleanUrl ?? old?.cleanUrl ?? newUrl,
          pontos: entry.pontos || old?.pontos || [],
          mapaOverlay: entry.mapaOverlay || old?.mapaOverlay || null,
          procedimentosMapeados: entry.procedimentosMapeados || old?.procedimentosMapeados || [],
          meta: mergedMeta,
          isAnnotated: entry.isAnnotated ?? old?.isAnnotated ?? (Boolean(old?.pontos?.length) || Boolean(entry.pontos?.length) || Boolean(old?.mapaOverlay?.marcacoes?.length) || Boolean(entry.mapaOverlay?.marcacoes?.length)),
          uploaded: entry.uploaded ?? old?.uploaded ?? false,
          id: entry.id ?? old?.id ?? entry.fotoId ?? old?.fotoId ?? null,
          fotoId: entry.fotoId ?? old?.fotoId ?? entry.id ?? old?.id ?? null,
        };
        return nextSnapshot;
      });

      if (!nextSnapshot) return;

      const targetCpf = (selectedPatientCpf || cpf || '').trim();
      if (targetCpf) {
        setPatients((pPrev) =>
          pPrev.map((p) => {
            if ((p.cpf || '').trim() !== targetCpf) return p;
            return {
              ...p,
              evaluationCapturedPhotos: nextSnapshot.map((ph) => ({
                ...ph,
              })),
              ...(effectiveNewUrl ? { evaluationAnnotatedPhotoUrl: effectiveNewUrl } : {}),
            };
          })
        );
      }
    },
    [selectedPatientCpf, cpf, setPatients]
  );

  useEffect(function () {
    if (!photoModalOpen) return undefined;
    startCamera();
    return () => stopCamera();
    // preferredFacing triggers restart when user toggles; startCamera reads latest preferredFacing from closure on each run.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a lista de dependências é a linha preservada
  }, [photoModalOpen, preferredFacing]);

  return { EVALUATION_PHOTO_MAX, photoModalOpen, setPhotoModalOpen, cameraError,
    setCameraError, isCameraStarting, anamnesePhotoUrl, setAnamnesePhotoUrl,
    anamnesePhotoBlob, setAnamnesePhotoBlob, anamnesePhotoMeta, setAnamnesePhotoMeta,
    photoPreviewUrl, photoPreviewBlob, videoReady, videoRef,
    evaluationCapturedPhotos, setEvaluationCapturedPhotos, evaluationSelectedPhotoIndex, setEvaluationSelectedPhotoIndex,
    openPhotoModal, closePhotoModal, retakePhoto, capturePhoto,
    confirmPhoto, uploadPhotoFiles, stopCamera, procedureCapturedPhotos,
    setProcedureCapturedPhotos, resetProcedureCapturedPhotos, resetEvaluationPhotos, uploadProcedureFiles,
    procedureFotoCategoria, setProcedureFotoCategoria, removeProcedurePhoto, removeEvaluationPhoto,
    replaceProcedureCapturedPhotoAt, replaceEvaluationCapturedPhotoAt, preferredFacing, toggleCameraFacing,
  };
}
