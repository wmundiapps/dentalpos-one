import Link from 'next/link';

export const metadata = { title: 'Termos de uso e privacidade' };

export default function Termos() {
  return (
    <main className="wrap narrow" style={{ padding: '32px 16px 64px', maxWidth: 720 }}>
      <Link href="/">
        <img src="/logo.svg" alt="Cashbacksmart" style={{ height: 34 }} />
      </Link>
      <h1 style={{ marginTop: 24 }}>Termos de uso e privacidade</h1>
      <p className="muted">Versão de lançamento. Texto-base a ser revisado pela assessoria jurídica antes da operação comercial.</p>

      <h2>1. O que é o Cashbacksmart</h2>
      <p>
        Plataforma que conecta pessoas e empresas participantes. As empresas definem regras de cashback (valor fixo ou percentual) e o cliente acumula saldo para usar como
        desconto em compras futuras na mesma empresa.
      </p>
      <h2>2. Assinatura</h2>
      <p>
        Pessoa física: conta grátis. Premium opcional (o saldo não vence): R$ 4 por mês, cobrados uma vez por ano (R$ 48), com arrependimento em até 7 dias e reembolso integral.
        Empresa: 30 dias sem mensalidade e depois R$ 49,90 por mês, sem taxa sobre o cashback usado pelos clientes na loja. A fatura é
        emitida automaticamente no dia 1º de cada mês, com o que foi usado no mês anterior (Pix, boleto ou cartão). Sem fidelidade: a empresa pode cancelar a qualquer momento
        pelo painel, sem multa e sem precisar explicar o motivo; a loja continua funcionando até o fim do mês e paga apenas até o mês em uso.
      </p>
      <h2>3. Saldo de cashback</h2>
      <p>
        O saldo é um crédito de desconto concedido pela empresa e só pode ser usado nela. Não é dinheiro em conta, não rende e não pode ser sacado. Cada regra informa em quanto
        tempo o saldo é liberado e por quanto tempo vale (mínimo de 30 dias; sem vencimento para clientes Premium). Compras canceladas estornam o cashback correspondente.
        Notas fiscais enviadas pelo cliente valem uma única vez e dependem da confirmação da loja; envio de notas de terceiros ou falsas leva ao bloqueio da conta.
      </p>
      <h2 id="cashback">3.1. Aviso legal sobre o cashback</h2>
      <p>
        O cashback é sempre um <strong>percentual pequeno sobre as compras feitas naquele estabelecimento</strong> e nunca passa de 50% do valor da compra. O percentual é definido
        por cada loja. Qualquer indício de <strong>fraude, erro, ataque de hackers ou valores exorbitantes</strong> será tratado automaticamente: os créditos serão excluídos e a conta
        poderá ser bloqueada. Se você desconfiar de fraude, fale com a plataforma pelo suporte e registre denúncia na <strong>delegacia de crimes cibernéticos</strong>.
      </p>
      <p>
        O percentual de cada loja vai de 0,5% a 50% da compra. Em caso de erro ou de demanda judicial, a responsabilidade da loja fica limitada a esse percentual sobre a compra comprovada pela nota fiscal.
        A comprovação do cashback é feita com a <strong>apresentação da nota fiscal</strong> e o <strong>confronto dos dados de percentual</strong> informados pela loja e pelo cliente. O
        cliente reconhece que valores irreais, ou fruto de erro, fraude ou manipulação, não são devidos e não podem ser cobrados da plataforma nem da loja. A loja, o cliente e a
        plataforma recebem um e-mail a cada cashback gerado, com valor e percentual, para conferência.
      </p>
      <p className="muted">[CONFIRMAR com a Dra. Roberta: redação final e alcance da renúncia a ações judiciais, que não pode afastar direitos garantidos por lei ao consumidor.]</p>
      <h2>4. Ofertas e comunicações</h2>
      <p>
        Participar do Cashbacksmart inclui receber, no app, ofertas das empresas participantes. Também enviamos ofertas por e-mail; você pode parar de receber e-mails a qualquer
        momento pelo link no rodapé ou na sua conta, sem perder o acesso às ofertas no app. Avisos do seu cashback (crédito, confirmação de nota e saldo perto de vencer) chegam por
        e-mail e pelo canal que você escolher na conta: WhatsApp ou SMS (ou só e-mail).
      </p>
      <h2 id="privacidade">5. Dados pessoais (LGPD)</h2>
      <p>
        Usamos nome, e-mail, celular, CPF e cidade para identificar você no caixa, calcular o cashback, cobrar a assinatura e mostrar ofertas da sua região. As empresas veem
        apenas seu nome e o histórico de compras feitas nelas. Não vendemos seus dados. Nas páginas de oferta (captação de clientes), quem preenche o formulário
        autoriza expressamente que a loja da oferta (ou até 3 lojas da categoria e cidade, nas páginas do Cashbacksmart) receba nome, celular e e-mail para entrar em contato. Fotos
        de notas fiscais são vistas apenas pela loja da compra e por você. Para acessar, corrigir ou excluir seus dados, escreva para privacidade@cashbacksmart.com.br.
      </p>
      <h3 id="promocoes">5.1 Promoções e autorização de contato</h3>
      <p>
        O Cashbacksmart e as empresas participantes podem oferecer promoções, cupons, campanhas e divulgações a todos os participantes e usuários, dentro do aplicativo. Ao criar a
        conta e marcar a caixa de aceite, você autoriza expressamente receber promoções no aplicativo e também por e-mail, SMS, WhatsApp e Telegram, nos dados que você informou.
        As empresas só falam com os clientes que já compraram nelas, pelo serviço Cashbacksmart Ads, e nunca recebem seu e-mail ou celular nessas campanhas: o envio é feito por nós.
        Registramos a data e a versão do aceite. Você pode revogar essa autorização a qualquer momento (link de descadastro nos e-mails ou na sua
        conta), sem perder o saldo e sem custo; avisos do seu cashback e de segurança continuam sendo enviados, porque fazem parte do serviço.
      </p>
      <h2>6. Empresas</h2>
      <p>
        A empresa é responsável pelas ofertas que publica, pelo lançamento correto das compras e pelo desconto concedido no resgate. O conteúdo das campanhas deve ser verdadeiro e
        respeitar o Código de Defesa do Consumidor. Com 500 clientes na base, a empresa pode contratar o Cashbacksmart Ads: campanhas pré-pagas, cobradas por mensagem enviada, que passam por revisão e só saem depois da aprovação do dono. Empresas inadimplentes têm lançamentos e campanhas pausados até a regularização.
      </p>
    </main>
  );
}
