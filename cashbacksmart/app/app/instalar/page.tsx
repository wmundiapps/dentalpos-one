import { Passos } from '@/components/AddToHome';

export const metadata = { title: 'Colocar na tela inicial', description: 'Instale o Cashbacksmart na tela do celular em 4 passos.' };

export default function Instalar() {
  return (
    <main className="wrap" style={{ maxWidth: 640, padding: '32px 16px' }}>
      <h1>Cashbacksmart na tela do seu celular</h1>
      <p className="muted">Enquanto o app não chega às lojas da Apple e do Google, você instala em segundos, sem baixar nada.</p>
      <section className="card">
        <h2>iPhone</h2>
        <Passos plat="ios" />
      </section>
      <section className="card" style={{ marginTop: 16 }}>
        <h2>Android</h2>
        <Passos plat="android" />
      </section>
      <p style={{ marginTop: 20 }}>
        <a className="btn" href="/entrar">Abrir o Cashbacksmart</a>
      </p>
    </main>
  );
}
