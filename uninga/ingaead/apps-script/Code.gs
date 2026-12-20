/**
 * Cadastro da landing ingaead: grava na planilha e avisa o polo por e-mail.
 * Como instalar: veja INSTALAR.md (na mesma pasta).
 */
const COPIA_PARA = 'robsonravel@uninga.edu.br'; // recebe cópia de todos os cadastros
const EMAILS_POLOS = {
  "Maringá": [
    "ead.xvdenovembro@uninga.edu.br",
    "ead.tuiuti@uninga.edu.br",
    "ead.mandacaru@uninga.edu.br",
    "ead.farroupilha@uninga.edu.br"
  ],
  "Sarandi": [
    "ead.sarandi@uninga.edu.br"
  ],
  "Marialva": [
    "ead.marialva@uninga.edu.br"
  ],
  "Mandaguari": [
    "ead.mandaguari@uninga.edu.br"
  ],
  "Cambira": [
    "ead.cambira@uninga.edu.br"
  ],
  "Jandaia do Sul": [
    "ead.jandaiadosul@uninga.edu.br"
  ],
  "Apucarana": [
    "ead.apucarana@uninga.edu.br"
  ],
  "Arapongas": [
    "ead.arapongas@uninga.edu.br"
  ],
  "Itambé": [
    "ead.itambe@uninga.edu.br"
  ],
  "Mundo Novo": [
    "ead.mundonovo@uninga.edu.br"
  ],
  "Eldorado": [
    "ead.eldorado@uninga.edu.br"
  ],
  "Itaquiraí": [
    "ead.itaquirai@uninga.edu.br"
  ],
  "Iguatemi": [
    "ead.iguatemi@uninga.edu.br"
  ],
  "Naviraí": [
    "ead.navirai@uninga.edu.br"
  ]
};
const CAB = ['Data','Nome','E-mail','WhatsApp','Cidade','Curso','Polos avisados','Autorizou contato','Versão do texto'];

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.site) return ok_(); // campo escondido: robô
    const nome = limpa_(d.nome), mail = limpa_(d.mail), zap = limpa_(d.zap), cidade = limpa_(d.cidade), curso = limpa_(d.curso);
    if (!nome || !mail || !zap || !EMAILS_POLOS[cidade]) return ok_();
    const para = EMAILS_POLOS[cidade];
    const aba = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
    if (aba.getLastRow() === 0) aba.appendRow(CAB);
    aba.appendRow([new Date(), nome, mail, zap, cidade, curso, para.join(', '), 'SIM', '2026-12-20']);
    const corpo = 'Novo cadastro da landing dos polos (vestibular agendado EAD)\n\n' +
      'Nome: ' + nome + '\nE-mail: ' + mail + '\nWhatsApp: ' + zap + '\nCidade: ' + cidade +
      '\nCurso: ' + curso + '\n\nO candidato autorizou o contato por WhatsApp e e-mail.\n' +
      'Retorne em até 1 hora. Se ele pedir para parar (SAIR), registre e não contate mais.';
    const opts = { to: para.join(','), subject: 'Novo cadastro: ' + nome + ' - ' + curso, body: corpo, name: 'Cadastros dos polos' };
    if (COPIA_PARA) opts.cc = COPIA_PARA;
    MailApp.sendEmail(opts);
  } catch (err) { console.error(err); }
  return ok_();
}

function limpa_(v) { return String(v || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200); }
function ok_() { return ContentService.createTextOutput('ok'); }
