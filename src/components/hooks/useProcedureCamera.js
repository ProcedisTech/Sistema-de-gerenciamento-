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
  const EVALUATION_PHOTO_MAX = 30;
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


  const stopCamera = function () {
    const stream = streamRef.current;
    if (stream) stream.getTracks().forEach((trilha) => trilha.stop());
    streamRef.current = void 0;
    if (videoRef.current) videoRef.current.srcObject = void 0;
    setVideoReady(Boolean(0));
  };

  const startCamera = async function () {
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setCameraError("Seu navegador nao suporta camera.");
      return undefined;
    }
    setIsCameraStarting(Boolean(1));
    setCameraError("");
    const primary = preferredFacing;
    const secondary = primary === 'environment' ? 'user' : 'environment';
    const requestStream = (facing) =>
      navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
      });
    try {
      let stream;
      try {
        stream = await requestStream(primary);
      } catch {
        stream = await requestStream(secondary);
      }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setVideoReady(Boolean(1));
    } catch (falha) {
      if (falha && falha.name === 'NotAllowedError') {
        setCameraError("Permissao da camera negada. Ajuste as permissoes do navegador.");
      } else {
        setCameraError("Nao foi possivel acessar a camera.");
      }
    } finally {
      setIsCameraStarting(Boolean(0));
    }
  };

  const toggleCameraFacing = () => {
    setPreferredFacing((f) => (f === 'environment' ? 'user' : 'environment'));
  };

  const openPhotoModal = function () {
    const quantidade = isProcedimentoMode ? procedureCapturedPhotos.length : evaluationCapturedPhotos.length;
    if (quantidade >= EVALUATION_PHOTO_MAX) {
      setCameraError("Limite de " + EVALUATION_PHOTO_MAX + " fotos atingido.");
      return undefined;
    }
    setCameraError("");
    setPhotoPreviewUrl(void 0);
    setPhotoPreviewBlob(void 0);
    setPhotoModalOpen(Boolean(1));
  };

  const closePhotoModal = function () {
    stopCamera();
    setPhotoModalOpen(Boolean(0));
    setPhotoPreviewUrl((atual) => {
      revokePreviewUrl(atual);
      return (null);
    });
    setPhotoPreviewBlob(void 0);
  };

  const capturePhoto = function () {
    const video = videoRef.current;
    if (!video || typeof video.videoWidth !== 'number') return undefined;
    const quadro = document.createElement('canvas');
    quadro.width = video.videoWidth || 640;
    quadro.height = video.videoHeight || 480;
    const contexto = quadro.getContext('2d');
    if (!contexto) return undefined;
    contexto.drawImage(video, 0, 0, quadro.width, quadro.height);
    quadro.toBlob((blob) => {
      if (!blob) return undefined;
      const url = URL.createObjectURL(blob);
      setPhotoPreviewUrl((atual) => {
        revokePreviewUrl(atual);
        return url;
      });
      setPhotoPreviewBlob(blob);
    }, 'image/jpeg', 0.92);
  };

  const retakePhoto = function () {
    setPhotoPreviewUrl((atual) => {
      revokePreviewUrl(atual);
      return (null);
    });
    setPhotoPreviewBlob(void 0);
  };

  const confirmPhoto = function () {
    const count =
      isProcedimentoMode ? procedureCapturedPhotos.length : evaluationCapturedPhotos.length;
    if (count >= EVALUATION_PHOTO_MAX) {
      setCameraError("Limite de " + EVALUATION_PHOTO_MAX + " fotos atingido.");
      return undefined;
    }
    setPreferredFacing('environment');
    if (isProcedimentoMode) {
      if (procedureCapturedPhotos.length >= EVALUATION_PHOTO_MAX) {
        setCameraError(`Limite de ${EVALUATION_PHOTO_MAX} fotos atingido.`);
        return;
      }

      const meta = {
        journeyId: journeyId || generateJourneyId(),
        capturedAt: new Date().toISOString(),
        stepCaptured: 4,
        source: 'camera',
        categoria: normalizeStep4FotoCategoria(procedureFotoCategoria),
      };

      const newEntry = { url: photoPreviewUrl, blob: photoPreviewBlob, meta };
      const newPhotos = [...procedureCapturedPhotos, newEntry];

      setAnamnesePhotoUrl(photoPreviewUrl);
      setAnamnesePhotoBlob(photoPreviewBlob);
      setAnamnesePhotoMeta(meta);

      setProcedureCapturedPhotos(newPhotos);

      /* a prévia é limpa antes de fechar o modal */
      setPhotoPreviewUrl(null);
      setPhotoPreviewBlob(null);
      /* fecha a câmera depois da prévia */
      stopCamera();
      setPhotoModalOpen(false);
      setCameraError('');
      return;
    }
    if (!photoPreviewUrl || !photoPreviewBlob) return undefined;
    const metaAvaliacao = {
      journeyId: journeyId || generateJourneyId(),
      capturedAt: new Date().toISOString(),
      stepCaptured: currentStep,
      source: 'camera',
    };
    setEvaluationCapturedPhotos((prev) => [...prev, { url: photoPreviewUrl, blob: photoPreviewBlob, meta: metaAvaliacao }]);
    setAnamnesePhotoUrl(photoPreviewUrl);
    setAnamnesePhotoBlob(photoPreviewBlob);
    setAnamnesePhotoMeta(metaAvaliacao);
    setPhotoPreviewUrl(void 0);
    setPhotoPreviewBlob(void 0);
    stopCamera();
    setPhotoModalOpen(Boolean(0));
    setCameraError("");
  };

  const uploadPhotoFiles = (fileList) => {
    const files = Array.from(fileList || []).filter((f) => f && String(f.type || '').startsWith('image/'));
    if (!files.length) return undefined;
    setEvaluationCapturedPhotos((prev) => {
      const remaining = Math.max(0, EVALUATION_PHOTO_MAX - prev.length);
      if (remaining <= 0) {
        setCameraError("Limite de " + EVALUATION_PHOTO_MAX + " fotos atingido.");
        return prev;
      }
      const slice = files.slice(0, remaining);
      const nextPhotos = [
        ...prev,
        ...slice.map((file) => ({
          url: URL.createObjectURL(file),
          blob: file,
          meta: { journeyId: journeyId || generateJourneyId(), capturedAt: new Date().toISOString(), source: 'upload', fileName: file.name },
        })),
      ];
      if (slice.length < files.length) {
        setCameraError("Foram adicionadas " + slice.length + " fotos. Limite de " + EVALUATION_PHOTO_MAX + " atingido.");
      } else {
        setCameraError("");
      }
      return nextPhotos;
    });
  };

  const uploadProcedureFiles = (fileList, categoria = 'antes') => {
    const files = Array.from(fileList || []).filter((f) => f && String(f.type || '').startsWith('image/'));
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
          meta: {
            journeyId: journeyId || generateJourneyId(),
            capturedAt: nowIso,
            /* instante da captura no envio do procedimento */
            stepCaptured: 4,
            source: 'upload',
            fileName: file.name,
            categoria: cat,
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
    return function () {
      stopCamera();
    };
    // preferredFacing triggers restart when user toggles; startCamera reads latest preferredFacing from closure on each run.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a lista de dependências é a linha preservada
  }, [photoModalOpen, preferredFacing]);

  return {
    EVALUATION_PHOTO_MAX: EVALUATION_PHOTO_MAX,
    photoModalOpen: photoModalOpen,
    setPhotoModalOpen: setPhotoModalOpen,
    cameraError: cameraError,
    setCameraError: setCameraError,
    isCameraStarting: isCameraStarting,
    anamnesePhotoUrl: anamnesePhotoUrl,
    setAnamnesePhotoUrl: setAnamnesePhotoUrl,
    anamnesePhotoBlob: anamnesePhotoBlob,
    setAnamnesePhotoBlob: setAnamnesePhotoBlob,
    anamnesePhotoMeta: anamnesePhotoMeta,
    setAnamnesePhotoMeta: setAnamnesePhotoMeta,
    photoPreviewUrl: photoPreviewUrl,
    photoPreviewBlob: photoPreviewBlob,
    videoReady: videoReady,
    videoRef: videoRef,
    evaluationCapturedPhotos: evaluationCapturedPhotos,
    setEvaluationCapturedPhotos: setEvaluationCapturedPhotos,
    evaluationSelectedPhotoIndex: evaluationSelectedPhotoIndex,
    setEvaluationSelectedPhotoIndex: setEvaluationSelectedPhotoIndex,
    openPhotoModal: openPhotoModal,
    closePhotoModal: closePhotoModal,
    retakePhoto: retakePhoto,
    capturePhoto: capturePhoto,
    confirmPhoto: confirmPhoto,
    uploadPhotoFiles: uploadPhotoFiles,
    stopCamera: stopCamera,
    procedureCapturedPhotos: procedureCapturedPhotos,
    setProcedureCapturedPhotos: setProcedureCapturedPhotos,
    resetProcedureCapturedPhotos: resetProcedureCapturedPhotos,
    resetEvaluationPhotos: resetEvaluationPhotos,
    uploadProcedureFiles,
    procedureFotoCategoria,
    setProcedureFotoCategoria,
    removeProcedurePhoto,
    removeEvaluationPhoto,
    replaceProcedureCapturedPhotoAt,
    replaceEvaluationCapturedPhotoAt,
    preferredFacing,
    toggleCameraFacing,
  };
}

