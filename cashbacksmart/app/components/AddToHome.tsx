'use client';

import { useEffect, useState } from 'react';

type Plat = 'ios' | 'android' | 'outro';

function platform(): Plat {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'outro';
}

export function Passos({ plat }: { plat: Plat }) {
  if (plat === 'ios')
    return (
      <ol style={{ paddingLeft: 20, margin: '8px 0 0' }}>
        <li>Abra este site no <strong>Safari</strong>.</li>
        <li>Toque no botão <strong>Compartilhar</strong> (o quadrado com a seta para cima, embaixo da tela).</li>
        <li>Role e toque em <strong>Adicionar à Tela de Início</strong>.</li>
        <li>Toque em <strong>Adicionar</strong>. Pronto: o ícone do Cashbacksmart fica na tela do celular.</li>
      </ol>
    );
  if (plat === 'android')
    return (
      <ol style={{ paddingLeft: 20, margin: '8px 0 0' }}>
        <li>Abra este site no <strong>Chrome</strong>.</li>
        <li>Toque nos <strong>três pontinhos</strong> no canto de cima.</li>
        <li>Toque em <strong>Instalar app</strong> (ou <strong>Adicionar à tela inicial</strong>).</li>
        <li>Confirme em <strong>Instalar</strong>. Pronto: o ícone fica na tela do celular.</li>
      </ol>
    );
  return <p style={{ margin: '8px 0 0' }}>Abra este endereço no celular (Safari no iPhone, Chrome no Android) e siga os passos de adicionar à tela inicial.</p>;
}

/** Faixa que ensina a colocar o Cashbacksmart na tela inicial enquanto o app não está nas lojas */
export function AddToHome() {
  const [plat, setPlat] = useState<Plat | null>(null);
  const [aberto, setAberto] = useState(false);
  const [deferred, setDeferred] = useState<any>(null);

  useEffect(() => {
    try {
      const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone;
      if (standalone || /CashbacksmartApp/i.test(navigator.userAgent)) return; // já instalado ou dentro do app nativo
      if (localStorage.getItem('cs_a2hs_off') === '1') return;
    } catch {}
    setPlat(platform());
    const h = (e: any) => {
      e.preventDefault();
      setDeferred(e);
    };
    window.addEventListener('beforeinstallprompt', h);
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  if (!plat || plat === 'outro') return null;
  const fechar = () => {
    try {
      localStorage.setItem('cs_a2hs_off', '1');
    } catch {}
    setPlat(null);
  };
  return (
    <section className="card tight" aria-label="Instalar o Cashbacksmart" style={{ borderColor: 'var(--green)', borderWidth: 2 }}>
      <div className="row" style={{ alignItems: 'center', gap: 12 }}>
        <img src="/mascote.png" alt="" width={48} height={48} style={{ borderRadius: 12 }} />
        <strong>Deixe o Cashbacksmart na tela do seu celular</strong>
      </div>
      <p className="muted" style={{ margin: '4px 0 8px' }}>Abre com um toque, igual a um app, sem baixar nada.</p>
      <div className="row">
        {deferred ? (
          <button
            className="btn coin sm"
            onClick={async () => {
              deferred.prompt();
              await deferred.userChoice.catch(() => null);
              setDeferred(null);
            }}
          >
            Instalar agora
          </button>
        ) : (
          <button className="btn coin sm" onClick={() => setAberto((v) => !v)}>
            {aberto ? 'Esconder passo a passo' : 'Ver como fazer'}
          </button>
        )}
        <button className="btn ghost sm" onClick={fechar}>
          Agora não
        </button>
      </div>
      {aberto && <Passos plat={plat} />}
    </section>
  );
}
