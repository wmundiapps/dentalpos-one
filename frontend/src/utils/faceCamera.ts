import { useEffect, useRef, useState } from "react";

// Reconhecimento facial no navegador (o código do rosto é calculado aqui; no ponto, uma foto pequena é enviada como comprovante).
export type FaceApiModule = typeof import("@vladmandic/face-api");
let apiPromise: Promise<FaceApiModule> | null = null;
export function loadFaceApi() {
  if (!apiPromise) {
    apiPromise = (async () => {
      const faceapi = await import("@vladmandic/face-api");
      const tf = faceapi.tf as unknown as { setBackend: (n: string) => Promise<boolean>; getBackend: () => string; ready: () => Promise<void> };
      await tf.setBackend("webgl").catch(() => undefined);
      if (tf.getBackend() !== "webgl") await tf.setBackend("cpu");
      await tf.ready();
      await Promise.all([faceapi.nets.tinyFaceDetector.loadFromUri("/face-models"), faceapi.nets.faceLandmark68TinyNet.loadFromUri("/face-models"), faceapi.nets.faceRecognitionNet.loadFromUri("/face-models")]);
      return faceapi;
    })();
    apiPromise.catch(() => { apiPromise = null; });
  }
  return apiPromise;
}

// Navegadores embutidos (WhatsApp, Instagram, Facebook) costumam bloquear a câmera: o ponto precisa abrir no Chrome/Safari.
const inAppBrowser = () => /FBAN|FBAV|Instagram|WhatsApp|Line\/|MicroMessenger|; wv\)/i.test(navigator.userAgent);

function cameraMessage(err: unknown) {
  const name = (err as { name?: string })?.name || "";
  if (inAppBrowser()) return "Você abriu o ponto dentro do WhatsApp/aplicativo, que bloqueia a câmera. Toque nos três pontinhos e escolha \"Abrir no Chrome\" (ou Safari) e tente de novo.";
  if (!window.isSecureContext) return "A câmera só funciona em página segura (https). Abra o endereço completo do ponto, que começa com https://.";
  if (name === "NotAllowedError" || name === "SecurityError") return "A câmera está bloqueada para este site. Toque no cadeado ao lado do endereço, permita a Câmera e toque em \"Tentar de novo\". Se continuar, verifique em Configurações do celular/computador > Privacidade > Câmera se o navegador tem permissão.";
  if (name === "NotReadableError" || name === "AbortError") return "A câmera está sendo usada por outro aplicativo ou aba (WhatsApp, Meet, Zoom, outra aba do ponto). Feche os outros e toque em \"Tentar de novo\".";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "Nenhuma câmera foi encontrada neste aparelho. Verifique se a webcam está conectada.";
  return "Não consegui abrir a câmera. Permita o uso da câmera no navegador (cadeado ao lado do endereço) e toque em \"Tentar de novo\".";
}

export function useCamera(active: boolean, facing: "user" | "environment" = "user") {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const retry = () => { setError(""); setReady(false); setAttempt((n) => n + 1); };
  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) { setError(inAppBrowser() ? cameraMessage(null) : "Este navegador não permite usar a câmera. Abra o ponto no Chrome ou Safari."); return; }
    const open = async () => {
      // Tenta da configuração ideal para a mais simples: algumas câmeras e navegadores recusam as restrições de tamanho/frente.
      const tries: MediaStreamConstraints[] = [
        { video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false },
        { video: { facingMode: facing }, audio: false },
        { video: true, audio: false },
      ];
      let lastErr: unknown = null;
      for (const c of tries) {
        try {
          const s = await navigator.mediaDevices.getUserMedia(c);
          if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
          stream = s;
          const v = videoRef.current;
          if (v) { v.srcObject = s; v.muted = true; v.setAttribute("playsinline", "true"); await v.play(); setReady(true); }
          return;
        } catch (e) {
          lastErr = e;
          const n = (e as { name?: string })?.name;
          if (n === "NotAllowedError" || n === "SecurityError" || n === "NotFoundError") break; // não adianta tentar de outro jeito
        }
      }
      if (!cancelled) setError(cameraMessage(lastErr));
    };
    void open();
    return () => { cancelled = true; setReady(false); stream?.getTracks().forEach((t) => t.stop()); };
  }, [active, attempt, facing]);
  return { videoRef, ready, error, retry };
}

// Aquece o reconhecimento (compila o WebGL e carrega os modelos) para a primeira leitura não demorar.
let warmed = false;
export async function warmUpFace() {
  if (warmed) return;
  try {
    const faceapi = await loadFaceApi();
    const c = document.createElement("canvas"); c.width = 160; c.height = 120;
    await faceapi.detectAllFaces(c, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 })).withFaceLandmarks(true).withFaceDescriptors();
    warmed = true;
  } catch { /* o aquecimento é opcional */ }
}

// Duas etapas: primeiro só acha o rosto (rápido); o código do rosto, que é a parte pesada, só é calculado quando há um rosto único e grande o bastante.
export async function describeFace(faceapi: FaceApiModule, video: HTMLVideoElement) {
  const opts = new faceapi.TinyFaceDetectorOptions({ inputSize: 256, scoreThreshold: 0.5 });
  const dets = await faceapi.detectAllFaces(video, opts);
  if (dets.length !== 1) return { count: dets.length, descriptor: null as number[] | null, far: false };
  const vw = video.videoWidth || 640;
  if (dets[0].box.width < vw * 0.16) return { count: 1, descriptor: null as number[] | null, far: true };
  const found = await faceapi.detectAllFaces(video, opts).withFaceLandmarks(true).withFaceDescriptors();
  if (found.length !== 1) return { count: found.length, descriptor: null as number[] | null, far: false };
  return { count: 1, descriptor: Array.from(found[0].descriptor), far: false };
}

// Foto reduzida (largura 320, JPEG) do quadro atual da câmera, já espelhada como o colaborador se vê.
export function snapshot(video: HTMLVideoElement) {
  const w = 320;
  const h = Math.round((video.videoHeight / (video.videoWidth || 1)) * w) || 240;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d")?.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", 0.65);
}
