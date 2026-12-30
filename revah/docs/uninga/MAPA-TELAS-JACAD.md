# Mapa das telas do Jacad para o Conector REVAH

Fonte: capturas do fluxo de um processo seletivo EAD. Dados fictícios nos exemplos. **[CONFIRMAR]** = não apareceu nas capturas; não presumir. O Conector deve parar e chamar uma pessoa em qualquer tela não descrita aqui. `*` = campo com asterisco (obrigatório) na tela.

## 1. Ambiente
- JACAD - Sistema Educacional 3.1.61, programa de computador no Windows. Versão do Windows: [CONFIRMAR]
- Resolução: capturas com cerca de 1366 px de largura, recortadas. Resolução real: [CONFIRMAR]
- Janela principal com abas internas; cadastro, matrícula e consultas abrem em janelas por cima.
- Barra inferior: Usuário, Organização (Uningá Graduação EAD), Impressora, Horário Servidor.
- Maximizado, queda de sessão e tempo limite: [CONFIRMAR]

## 2. Login
Título, textos e mensagens de sessão expirada ou usuário já conectado: [CONFIRMAR]. O Conector não digita senha.

## 3. Telas do caminho

```
TELA: Central do Processo Seletivo (aba)
COMO CHEGAR: Módulos > Captação > Processo Seletivo > Central do Processo Seletivo. Há "Pesquisar Menus (Ctrl+F)".
CAMPOS:
  - Edital | consulta pelo botão Consultar | sim | selo de status (usar somente "Aberto")
  - Buscar | texto | não | filtra por nome
  - Câmpus/Polo | código + nome, consulta "..." | sim
  - Op. de Curso | lista | não | padrão "-- Todos --"
  - Situação | lista | não | padrão "Todas"
  - Data de prova / Até | data dd/mm/aaaa | não
  - Ordenar por | lista
COLUNAS: Nº, Presente, Nome do Candidato, Situação, Responsável, St. Matrícula, Dt. Matrícula, Local de Prova, Câmpus/Polo, Forma de Ingresso, Curso 1
ABAS: Candidatos, Financeiro, Notas, Notas do enem
BOTÕES: Consultar, Consultar Inscrito Geral, Filtros, Buscar, Registrar, Enviar, Mais Opções, Relatórios, Cadastrar Aluno EAD, Aluno, Análise curricular, Voltar
DEPOIS: lista de candidatos. Selecionar a linha e clicar em Cadastrar Aluno EAD.
```

```
TELA: Consulta de Editais do Vestibular
COMO CHEGAR: Central > Consultar
CAMPOS: Busca (texto); Somente editais em aberto (caixa de marcar)
COLUNAS: Código, Descrição, P. Letivo, Data Início, Data Término, Inscritos, Modalidade, Tipo, Status
BOTÕES: Buscar, Selecionar, Voltar
EXEMPLO: PROCESSO SELETIVO GRADUAÇÃO EAD 2027/1, Aberto, término 10/02/2027
```

```
TELA: Consulta de Câmpus/Polo liberados
COMO CHEGAR: Central > "..." ao lado de Câmpus/Polo
CAMPOS: Busca (texto); Status (lista, usar ATIVO); Estado
COLUNAS: Código, Sigla, Câmpus/Polo, Cidade, UF, Status, Data Ativação
BOTÕES: Buscar, Selecionar, Voltar
```

```
TELA: Cadastro Novo Aluno - "Passo 1 de 3 - Informe os dados do perfil..."
COMO CHEGAR: Central > Cadastrar Aluno EAD
OBSERVAÇÃO: vem preenchido com dados da inscrição; conferir e completar (Órgão Exp. e UF podem vir vazios).
CAMPOS:
  - Info Básicas: Código (automático), Nome Civil*, Nome Social, Email*, Tipo (lista: Pessoa Física), CPF* (000.000.000-00), RG*, Órgão Exp*, UF Órgão Exp*, Data Exp. (data), Passaporte, Status (lista: Ativo), Nacionalidade* (consulta), Estado Civil* (lista), Data Nasc.* (dd/mm/aaaa), Natural de* (consulta: Cidade - UF), Sexo* (lista), Gênero, PcD* (consulta), Religião* (consulta), Cor/Raça* (consulta), Lateralidade, RNE (aparece com *; provável só para estrangeiro [CONFIRMAR]), Pai, CPF do pai, Mãe*, CPF da mãe, Dependentes, Tratamento
  - Endereço Principal: CEP* (00.000-000, botão de lupa), Logradouro*, Número*, Sem número (S/N), Cidade* (consulta), Bairro*, Localidade, Complemento, Tipo (lista: Urbana)
  - Contato: DDI, Fone* ((00)0000-0000), Fax, Celular* ((00)00000-0000), Fone Comercial
BOTÕES: Anterior, Próximo
ERROS E POP-UPS: [CONFIRMAR]
```

```
TELA: Cadastro Novo Aluno - "Passo 2 de 3 - Informe os dados do curso ingresso..."
CAMPOS:
  - Curso: Matriz*, Status, Data Ingresso*, Data Início do Curso*, P. Letivo Ingresso, Data Conclusão, P. Letivo Conclusão, Turno* (EAD), Data Colação de Grau, Data Prev. Formatura, Número Matrícula, Data Exp. Histórico, Código Estadual, Data Exp. Diploma, Câmpus/Polo*, Ênfase, Turma Base, Parceiro
  - Processo Seletivo: Forma de Ingresso* (consulta: Vestibular, Transferência, Diplomado), Instituição, Classificação, Pontos, Vagas, Número Chamada, Data Vestibular, Proced. Escola Pública* (Sim/Não), Nota Redação, Observação, Curso Origem Externo, Curso Ingresso Origem, Edital Vestibular, Segunda Licenciatura, Tipo 2ª Lic., Não Participa do CENSO
  - Abaixo: blocos Estágio e Transferência
OBSERVAÇÃO: conferir P. Letivo Conclusão; no exemplo havia um valor com aparência de data [CONFIRMAR o correto].
BOTÕES: avançar (fora do recorte) [CONFIRMAR texto]
```

```
TELA: Cadastro Novo Aluno - "Passo 3 de 3 - Informe os dados do financeiro..."
CAMPOS: Possui renda comprovada (caixa); tabela Convênios; tabela Responsáveis Financeiros (no exemplo, vazios)
BOTÕES: Status, Anterior, Finalizar
ATENÇÃO: este Finalizar já grava o cadastro. Exige confirmação.
DEPOIS: janela "Cadastro de Aluno" [CONFIRMAR sequência exata]
```

```
TELA: Cadastro de Aluno
CONTEÚDO: abas Dados Pessoais, Info. Complementares, Documentos, Financeiro, Prontuários, Outros, Protocolos. Código, RA (000000-00). Foto: Adicionar / Editar / Remover / Webcam. Tabela Cursos Ingresso (Câmpus/Polo, Matriz, Status, Data, Proc. Seletivo).
BOTÕES: Consultar, Matrículas, Financeiro, Editar, Disciplinas Cursadas, Histórico Status, Atividades Complementares, Dados do CENSO, Observações
COMO ABRIR A NOVA MATRÍCULA: [CONFIRMAR]
```

```
TELA: Cadastro de nova matrícula - "Passo 1 de 4 - Informe os dados da matrícula..."
CAMPOS: Aluno; Matriz (lista); Período Letivo (lista, ex.: 2027/1); Turma (lista, depende da matriz e do período); Data Matrícula (automática); Qtd de Alunos, Capacidade da Turma, Qtd de Alunos Ativos (informativos)
BOTÕES: Anterior, Próximo
```

```
TELA: Cadastro de nova matrícula - "Passo 2 de 4 - Informe as disciplinas..."
CONTEÚDO: Disciplinas Pendentes; Disciplinas Disponíveis; Grupo Equivalências; Disciplinas Selecionadas; Quadro de Horários. Segundo a tutora, a liberação é automática; com equivalência, chamar uma pessoa.
BOTÕES: Ver Horários, Selecionar, Remover, Visualizar Disciplinas Cursadas, Anterior, Próximo
```

```
TELA: Cadastro de nova matrícula - "Passo 3 de 4 - Selecione o contrato..."
CAMPOS:
  - Plano de Pagamento | consulta "..." | sim | depende do curso
  - Dia de Vencimento | lista "Selecione um dia preferencial" | no exemplo ficou desabilitado após escolher o plano
  - Cupom de Desconto | texto | não | botões Resgatar e Ver Cupons
  - Valor do Desconto, Qtd. parcelamento, Valor parcela, Valor previsto (calculados)
BOTÕES: Anterior, Próximo
POP-UPS, na ordem:
  1) Confirmação: "Você não informou nenhum cupom de desconto, deseja continuar assim mesmo?" > Sim / Não (Sim só se não houver cupom combinado)
  2) Data Vecto Primeira: "Informe a data de vencimento da primeira parcela:" > Confirmar / Utilizar vencimento do plano (regra da data: [CONFIRMAR])
```

```
TELA: Consulta de Planos de Pagamento - Curso
CAMPOS: busca (texto)
COLUNAS: Código, Plano de Pagamento
EXEMPLO: 1/2027 - INGRESSANTE ADMINISTRAÇÃO; o mesmo com 10%, 20% e 30%
BOTÕES: Buscar, Selecionar, Voltar
REGRA: o agente negocia até 20%. Acima disso, só com comprovante de campanha válida e uma pessoa.
```

```
TELA: Cadastro de nova matrícula - "Passo 4 de 4 - Informe os dados do contrato..."
CONTEÚDO: Código do contrato, Status PENDENTE, Data Aceite, RA, Perfil, Período Letivo, Curso, Plano Pgto, Matrícula, Turma, Vigência, Desc. Concedido (%), Dia Preferencial. Produtos/Serviços. Abas Parcelas, Convênios, Descontos, Hist. Aceite, Transações, Cupons Desconto, Info(s). Diversas, Ass. Eletrônica.
CONFERIR ANTES: curso, plano, 3 parcelas, vencimentos, valores e convênios.
BOTÕES: Serviços, Anterior, Finalizar
```

## 4. Busca de cadastro existente
- Na Central, o campo Buscar filtrou por nome, dentro do edital e polo. Busca por CPF: [CONFIRMAR] (verificar "Consultar Inscrito Geral" e "Aluno").
- "Não encontrado": [CONFIRMAR]
- Já cadastrado: há aluno com Código/RA e Cursos Ingresso. Parar e chamar uma pessoa.
- Já matriculado: St. Matrícula "Ativa" ou "Aguardando", ou curso ingresso ATIVO. Parar e chamar uma pessoa.
- St. Matrícula em branco **não garante** que não haja cadastro ou matrícula.

## 5. De/para dos dados
| Dado do agente | Campo no Jacad | Obrigatório |
|---|---|---|
| Nome completo | Nome Civil | sim |
| E-mail | Email | sim |
| Telefone | Fone e Celular | sim |
| CPF | CPF | sim |
| RG, órgão e UF | RG, Órgão Exp, UF Órgão Exp | sim |
| Nascimento | Data Nasc. | sim |
| Sexo | Sexo | sim |
| Estado civil | Estado Civil | sim |
| Nacionalidade | Nacionalidade | sim |
| Cidade e estado natal | Natural de | sim |
| Mãe / Pai | Mãe / Pai | mãe sim; pai não |
| Cor/raça, Religião, PcD | Cor/Raça, Religião, PcD | sim |
| Endereço | CEP, Logradouro, Número, Bairro, Cidade | sim |
| Profissão | [CONFIRMAR] (ver Info. Complementares) | [CONFIRMAR] |
| Escola pública | Proced. Escola Pública | sim |
| Nome da escola | [CONFIRMAR] | [CONFIRMAR] |
| Foto | Cadastro de Aluno > Foto > Adicionar ou Webcam | [CONFIRMAR] |
| Documentos | aba Documentos; como anexar: [CONFIRMAR] | [CONFIRMAR] |
| Curso | Matriz | sim |
| Polo | Câmpus/Polo | sim |
| Turma/período | Turma e Período Letivo | sim |
| Forma de ingresso | Forma de Ingresso | sim |
| Desconto/bolsa | Plano de Pagamento e Cupom de Desconto | plano sim; cupom não |

## 6. Finalizar
- Texto do botão: "Finalizar" (um no cadastro, outro na matrícula).
- O que aparece depois, número gerado e comprovante: [CONFIRMAR]
- E-mail do contrato: vai por e-mail para assinatura digital; disparo automático pelo Finalizar: [CONFIRMAR]
- Como desfazer e quem pode: [CONFIRMAR]. Até saber, tratar como irreversível.
- Após a matrícula, pode depender de ativação pela secretaria [CONFIRMAR].

## 7. Tempos e travamentos
[CONFIRMAR] com quem usa o sistema no dia a dia.

## Capturas
Não há capturas com dados fictícios: não existe aluno teste. Para enviar, cobrir nome, foto, CPF, RG, telefone, e-mail, endereço e login.
