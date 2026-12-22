// Tabela inicial da Clínica Ravel (planilha oficial de preços internos, 21/12/2026). Preços-base da clínica convencional; valores são sugestões comerciais.
export const PRICING_SEED: Array<[string, string, string, number]> = [
[
"Implantodontia",
"Consulta / avaliação",
"consulta",
350
],
[
"Implantodontia",
"Implante nacional",
"unidade",
2500
],
[
"Implantodontia",
"Implante importado",
"unidade",
4500
],
[
"Implantodontia",
"Enxerto unitário",
"região",
1800
],
[
"Implantodontia",
"Enxerto hemiarco",
"hemiarco",
4800
],
[
"Implantodontia",
"Levantamento de seio maxilar",
"lado",
4500
],
[
"Implantodontia",
"Enxerto de preenchimento",
"região",
1500
],
[
"Implantodontia",
"Implante com cirurgia guiada nacional",
"unidade",
3500
],
[
"Implantodontia",
"Implante com cirurgia guiada importado",
"unidade",
5500
],
[
"Implantodontia",
"Troca de parafuso HE",
"unidade",
450
],
[
"Implantodontia",
"Troca de parafuso Straumann",
"unidade",
850
],
[
"Implantodontia",
"Troca de mini pilar nacional",
"unidade",
950
],
[
"Implantodontia",
"Troca de mini pilar Straumann",
"unidade",
1800
],
[
"Implantodontia",
"Manutenção de implante após 90 dias",
"unidade",
350
],
[
"Prótese",
"Coroa de zircônia",
"unidade",
3200
],
[
"Prótese",
"Coroa metalocerâmica",
"unidade",
2500
],
[
"Prótese",
"Faceta de zircônia",
"unidade",
3200
],
[
"Prótese",
"Coroa de dissilicato de lítio",
"unidade",
3200
],
[
"Prótese",
"Faceta de dissilicato de lítio",
"unidade",
3200
],
[
"Prótese",
"Protocolo em resina",
"arco",
12500
],
[
"Prótese",
"Protocolo em zircônia",
"arco",
25000
],
[
"Prótese",
"Provisório móvel até 4 elementos",
"aparelho",
1200
],
[
"Prótese",
"Dentadura provisória para protocolo",
"arco",
2000
],
[
"Prótese",
"Troca de resina de protocolo mantendo barra",
"arco",
6500
],
[
"Prótese",
"Troca de resina e barra metálica de protocolo",
"arco",
10500
],
[
"Prótese",
"Colagem de dente / conserto de prótese de resina",
"reparo simples",
650
],
[
"Prótese",
"Núcleo de preenchimento",
"dente",
550
],
[
"Prótese",
"Provisório sobre dente",
"unidade",
500
],
[
"Prótese",
"Placa desoclusora",
"placa",
1500
],
[
"Dentística e estética",
"Faceta de resina",
"unidade",
1100
],
[
"Dentística e estética",
"Mock-up",
"dente",
300
],
[
"Dentística e estética",
"Restauração 1 face",
"dente",
450
],
[
"Dentística e estética",
"Restauração 2 faces",
"dente",
550
],
[
"Dentística e estética",
"Restauração 3 faces",
"dente",
650
],
[
"Dentística e estética",
"Restauração 4 faces",
"dente",
800
],
[
"Dentística e estética",
"Polimento",
"dente",
100
],
[
"Dentística e estética",
"Clareamento caseiro",
"tratamento",
1200
],
[
"Dentística e estética",
"Clareamento de consultório",
"sessão",
1200
],
[
"Prevenção e manutenção",
"Limpeza com escova de Robinson",
"sessão",
250
],
[
"Prevenção e manutenção",
"Remoção de tártaro com ultrassom",
"sessão",
450
],
[
"Prevenção e manutenção",
"Limpeza de protocolo sem remoção",
"arco",
450
],
[
"Prevenção e manutenção",
"Limpeza de protocolo com remoção e reinstalação",
"arco",
1100
],
[
"Cirurgia e periodontia",
"Cirurgia gengival",
"segmento",
1600
],
[
"Cirurgia e periodontia",
"Cirurgia para tracionamento de dente incluso",
"dente",
1800
],
[
"Cirurgia e periodontia",
"Extração de dente unirradicular",
"dente",
500
],
[
"Cirurgia e periodontia",
"Extração de dente bi ou trirradicular",
"dente",
750
],
[
"Cirurgia e periodontia",
"Extração de dente incluso ou semi-incluso",
"dente",
1500
],
[
"Cirurgia e periodontia",
"Extração de raiz",
"raiz",
550
],
[
"Cirurgia e periodontia",
"Regularização de rebordo",
"segmento",
1500
],
[
"Endodontia",
"Endodontia unirradicular",
"dente",
1200
],
[
"Endodontia",
"Endodontia birradicular",
"dente",
1600
],
[
"Endodontia",
"Endodontia trirradicular",
"dente",
2100
],
[
"Ortodontia e ortopedia",
"Aparelho ortopédico",
"aparelho",
1800
],
[
"Ortodontia e ortopedia",
"Manutenção de aparelho ortopédico",
"sessão",
250
],
[
"Ortodontia e ortopedia",
"Aparelho fixo metálico convencional",
"instalação 2 arcos",
1500
],
[
"Ortodontia e ortopedia",
"Aparelho fixo autoligado",
"instalação 2 arcos",
3500
],
[
"Ortodontia e ortopedia",
"Aparelho fixo estético",
"instalação 2 arcos",
3800
],
[
"Ortodontia e ortopedia",
"Manutenção mensal de aparelho fixo",
"mês",
280
],
[
"Ortodontia e ortopedia",
"Alinhadores invisíveis – caso simples",
"caso",
6500
],
[
"Ortodontia e ortopedia",
"Alinhadores invisíveis – caso moderado",
"caso",
10500
],
[
"Ortodontia e ortopedia",
"Alinhadores invisíveis – caso complexo",
"caso",
16500
],
[
"Ortodontia e ortopedia",
"Refinamento – caso simples",
"etapa",
1500
],
[
"Ortodontia e ortopedia",
"Refinamento – caso moderado",
"etapa",
2500
],
[
"Ortodontia e ortopedia",
"Refinamento – caso complexo",
"etapa",
4000
],
[
"Ortodontia e ortopedia",
"Manutenção de alinhadores invisíveis",
"sessão",
300
],
[
"Ortodontia e ortopedia",
"Remoção de aparelho fixo",
"2 arcos",
650
],
[
"Ortodontia e ortopedia",
"Contenção fixa inferior + Hawley superior",
"conjunto",
1500
],
[
"Ortodontia e ortopedia",
"Contenção removível superior e inferior",
"conjunto",
1500
],
[
"Harmonização facial",
"Toxina botulínica",
"área",
950
],
[
"Harmonização facial",
"Preenchimento",
"região (até 1 mL)",
1800
],
[
"Harmonização facial",
"Hidratação facial",
"sessão",
450
],
[
"Harmonização facial",
"Skinbooster",
"sessão",
1500
],
[
"Harmonização facial",
"Lipólise enzimática",
"sessão",
850
]
]
