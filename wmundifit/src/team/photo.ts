import { Platform } from 'react-native';

/** Escolhe uma foto e devolve um endereço de imagem pequeno (256 px). Na web usa o seletor do navegador. */
export function pickPhoto(size = 256, quality = 0.85): Promise<string | null> {
  if (Platform.OS !== 'web') return pickNative();
  return new Promise((resolve) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = () => {
      const f = inp.files?.[0];
      if (!f) return resolve(null);
      const img = new Image();
      const url = URL.createObjectURL(f);
      img.onload = () => {
        const s = size, k = Math.min(img.width, img.height);
        const c = document.createElement('canvas'); c.width = s; c.height = s;
        c.getContext('2d')!.drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, s, s);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(null);
      img.src = url;
    };
    inp.click();
  });
}

async function pickNative(): Promise<string | null> {
  const DP = await import('expo-document-picker');
  const FS = await import('expo-file-system');
  const r = await DP.getDocumentAsync({ type: 'image/*', copyToCacheDirectory: true });
  if (r.canceled || !r.assets?.[0]) return null;
  const b64 = await FS.readAsStringAsync(r.assets[0].uri, { encoding: FS.EncodingType.Base64 });
  return `data:${r.assets[0].mimeType ?? 'image/jpeg'};base64,${b64}`;
}
