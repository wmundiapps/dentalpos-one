# Instalar o cadastro da landing (planilha + e-mail do polo)

Feito com a conta Google do polo (ou da gestão). Um passo por vez.

1. Abra https://sheets.google.com e crie uma planilha em branco chamada `Cadastros ingaead`.
2. No menu, abra **Extensões > Apps Script**.
3. Apague o que estiver no editor, cole o conteúdo de `Code.gs` e salve.
4. (Opcional) Na linha `COPIA_PARA`, coloque o e-mail que deve receber cópia de todos os cadastros.
5. Clique em **Implantar > Nova implantação > Tipo: App da Web**.
   - Executar como: **Eu**
   - Quem tem acesso: **Qualquer pessoa**
6. Autorize quando o Google pedir (é a sua própria planilha e o envio de e-mails).
7. Copie o **URL do app da Web** (termina em `/exec`).
8. Cole esse URL na linha `const ENDPOINT = ''` do `index.html` da landing, entre as aspas, e envie a landing de novo no Netlify.

Limites do Google: contas comuns enviam até 100 e-mails por dia; contas Google Workspace, até 1.500.
Se mudar o código depois, é preciso criar uma **nova versão** da implantação.
