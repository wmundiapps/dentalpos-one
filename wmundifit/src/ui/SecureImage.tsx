import React, { useEffect, useState } from 'react';
import { Image, Platform, Text, View } from 'react-native';
import { useTheme } from './theme';

/** Em celular, pede ao sistema para bloquear captura de tela enquanto uma foto privada está aberta. */
export function useSecureScreen(on: boolean) {
  useEffect(() => {
    if (!on || Platform.OS === 'web') return;
    let off: (() => void) | undefined;
    import('expo-screen-capture').then((m) => {
      m.preventScreenCaptureAsync('wmundifit-fotos').catch(() => {});
      off = () => { m.allowScreenCaptureAsync('wmundifit-fotos').catch(() => {}); };
    }).catch(() => {});
    return () => off?.();
  }, [on]);
}

/**
 * Foto protegida: sem arrastar, sem menu de salvar, com marca d'água repetida e borrada quando a janela perde o foco.
 * Na web não existe bloqueio real de print de tela; no aplicativo do celular o bloqueio é feito pelo sistema.
 */
export function SecureImage({ uri, mark, height = 260, protectedView = true }: { uri: string; mark: string; height?: number; protectedView?: boolean }) {
  const t = useTheme();
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || !protectedView) return;
    const f = () => setHidden(document.hidden || !document.hasFocus());
    window.addEventListener('blur', f); window.addEventListener('focus', f); document.addEventListener('visibilitychange', f);
    return () => { window.removeEventListener('blur', f); window.removeEventListener('focus', f); document.removeEventListener('visibilitychange', f); };
  }, [protectedView]);
  const web = Platform.OS === 'web';
  return (
    <View
      style={{ height, borderRadius: 16, overflow: 'hidden', borderWidth: 2, borderColor: t.primary, backgroundColor: '#000' }}
      {...(web && protectedView ? ({ onContextMenu: (e: any) => e.preventDefault(), onDragStart: (e: any) => e.preventDefault() } as any) : {})}
    >
      <Image source={{ uri }} resizeMode="contain" style={[{ width: '100%', height }, web ? ({ userSelect: 'none', pointerEvents: 'none', WebkitUserDrag: 'none', filter: hidden ? 'blur(24px)' : undefined } as any) : null]} accessibilityLabel="Foto protegida" />
      {protectedView && (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'space-around', overflow: 'hidden' }}>
          {[0, 1, 2].map((i) => (
            <Text key={i} style={{ color: '#FFFFFF', opacity: 0.28, fontSize: 13, fontWeight: '800', textAlign: 'center', transform: [{ rotate: '-18deg' }], textShadowColor: '#000', textShadowRadius: 3 }}>
              {`${mark}   ${mark}   ${mark}`}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}
