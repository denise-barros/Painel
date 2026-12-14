---
name: financeiro-pagamentos
description: Contas a pagar, Cadastro de contas e Solicitações de pagamento do Financeiro do Painel. Use para dizer o que vence (hoje, na semana, no mês), marcar contas como pagas com comprovante, lançar valores do mês, cadastrar ou encerrar uma conta, lançar conta sob demanda, e registrar ou acompanhar uma solicitação de pagamento (recebida → pronta para pagar → paga → reembolso).
---

# Pagamentos

Leia antes a skill `painel-dados` (acesso ao banco, anexos, regras). Abas no site: Financeiro › Pagamentos › **Contas a pagar** e **Solicitações de pagamento**; o cadastro fica em **Cadastro de contas**.

## 0. Como o processo funciona (definido pela Denise em 08/12/2026)

- **Quem paga é a Tatiana**, direto pelo Painel (acesso ao Painel inteiro, desde 11/12/2026). Fluxo: **boleto chega → Claude organiza e lança valor e boleto → Tatiana paga, informa a data do pagamento no Painel e salva o comprovante na pasta → Claude confere e marca o comprovante**.
- **Regra de toda linha**: boleto (quando houver), data do pagamento, pago e comprovante.
- **Pago e data andam juntos** (Denise, 11/12/2026): na coluna Data do pagamento, informar a data marca a conta como paga; apagar a data desmarca. Clicar no Pago marca com a data de hoje. Quem informa a data é a Tatiana.
- **Claude** continua buscando e organizando os boletos (seção 3) e faz a **conferência** (seção 4): a data informada pela Tatiana bate com a do comprovante? Valor e favorecido batem? Foi pago depois do vencimento do boleto? Só então marca **Comprovante** (`comp: true`) e anexa o comprovante. O que não bate vai para a Denise.
- **Não há mais lista da segunda nem conferência da sexta** com a Denise (as planilhas "Pagamentos da semana" de dez/2026 foram as últimas).
- **Contas a pagar começou a ser usado em dez/2026.** Os "atrasados" de antes não são atraso real: não cobre nem liste como pendência o que é anterior ao início do uso, a não ser que a Denise peça.
- A Denise **não** anexa comprovantes em Contas a pagar.

## 1. Como as três abas se ligam

- **Cadastro de contas** (`abas/cronograma/linhas`, ids `crNNN-<slug>`): tudo o que existe. Campos: `despesa`, `quem` (centro de custo: Leticia, Fernando, Luciano, Camburi, Crianças, Mindset, Mistaria, Serengetti, Camino School, Mauá, Todos), `endereco`, `venc` (dia), `period` (Mensal, Semanal, Bimestral, Trimestral, Semestral, Anual, Única), `mesref`, `tipo` (Fixa, Sob demanda, Parcelado, Só controle, Fatura de cartão), `forma` (Pix, Boleto, Débito automático, Cartão de crédito, Transferência), `medio` (valor médio), `valdia1` ("Sim" = pedir o valor no 1º dia útil, seção 6), `fdc` (linha da prestação de contas, ex.: "Luciano · Terapeuta (Artur)"), `reemb` ("Sim" = entra em reembolsos médicos) + `titplano`, `paciente`, `esp`, `criancas`, `acesso`, `chave` (dados bancários/Pix), `obs`, `encerra` (último mês, `AAAA-MM`).
- **Contas a pagar** (`abas/contas/linhas`): o check do mês. Uma linha por conta × mês × dia, id `<id da conta>_<AAAA-MM>_<dia>` (ex.: `cr046-condominio_2026-11_5`). Campos: `cr`, `mes`, `dia`, `valor`, `pago` (true/false), `pagoEm` (ISO, quando foi marcado), `dtpg` (AAAA-MM-DD, data do pagamento mostrada na coluna "Data do pagamento"; editável na tela), `comp` (true = comprovante conferido), `boletos` (links dos boletos no Drive, ver seção 3). As contas Fixas/Parceladas/Fatura entram sozinhas no mês (o site calcula pelo cadastro); a linha no banco só existe depois que alguém lança valor ou marca pago. **Sob demanda** só aparece quando lançada: linha com `extra: true`, `quem`, `desc`, `forma`, `valor`. Só controle não entra.
- **Solicitações de pagamento** (`abas/solicitacoes/linhas`): pagamentos fora do cadastro (seção 5). Também aparecem em Contas a pagar no mês do vencimento (ou do pedido).

## 2. "O que vence?" e a lista da semana

1. Leia o cadastro, as linhas de `contas` do mês e as solicitações não canceladas.
2. Contas do mês = cadastro com `despesa`, tipo diferente de Só controle e Sob demanda, ainda não encerrado (`encerra` ≥ mês) e devido no mês pela periodicidade (Mensal ou sem `mesref`: todo mês; Única: só no `mesref`; Bimestral/Trimestral/Semestral/Anual: a cada 2/3/6/12 meses contando do `mesref`; regra `cronoDue` em `js/14b-financas.js`); dia = `venc` (limitado ao último dia do mês; Semanal = toda terça, ou o dia da semana em `semana`). Some as sob demanda (`extra`) e as solicitações.
3. Para cada uma: dia, descrição, centro de custo, forma, valor (o lançado, ou "≈ médio" se ainda não houver), boleto (link, se houver), chave Pix/dados bancários (`chave`), `acesso`, `obs` relevantes. Separe **pronto para pagar** (tem valor e boleto ou chave) de **falta valor/boleto**.
4. **Lista da segunda**: agrupe por dia e por centro de custo, com o total. É o que a Denise confere com a Tatiana (e, no futuro, o que substitui o Calendário de pagamentos).

## 3. Boletos

Pasta: Pagamentos › Contas a pagar › **Boletos** (`1Fa8Hkj3ssut0JyX1fwPKCKeyEP4otdQS`).
- `00 Recebidos (a organizar)` (`13LOo-ORJZBhz66O_SzbsuM-2T63KjXiL`): entrada. O script `apps-script/Painel-Boletos.gs`, que roda na conta administrativo@leticialyle.com a cada 15 minutos, salva ali os PDFs de cobrança (ou o próprio e-mail em PDF, quando não há anexo) com o nome `AAAA-MM-DD recebido - <remetente> - <arquivo>.pdf`; a **descrição** do arquivo traz remetente, assunto, data e link do e-mail (`get_file_metadata`). A Denise também pode soltar boletos ali. Arquivos que não são cobrança (propaganda, confirmação de pagamento): ignore e liste no resumo.
- Organizados, por centro de custo e **mês do vencimento**: `Boletos/<Centro>/<AAAA-MM Mês>` — Leticia `1V9n5Vv1fpyMyeO_f7cpXh9z_k-hoGqH7`, Fernando `1VzZe-pniV7-VsYEfEO8nOYmRwXAPZtTd`, Luciano `1LB_2nyGFDncLLpiWqDXN6o9yaH26Rao2`, Camburi `1pjGMLlkgtFBcZmnzrZ8GrTRvqtAI_Odx`, Mindset `1_I99jlA5r93HBMTNUxG4BJdNg9hrxFpz`. Crianças fica com a Leticia.
- **Boletos com senha** (Comgás, Cemig, Claro, Enel, condomínios, Rangel, NotreDame…): as senhas estão na planilha **Calendário de pagamentos** (`1t8drdAiTy-QYSP2_F4CL85Vzki1NlswVDkcRkEiIEq4`), aba `Nova base`, coluna G "Senha do boleto ou chave PIX" (linha do emissor e do endereço; quando diz "CPF do Shayer", são os primeiros dígitos do CPF). Baixe o PDF (`download_file_content`), abra com `pikepdf` no scratchpad (`pip install pikepdf pypdf` se faltar), leia o texto e suba a cópia **sem senha** na pasta organizada, para a Tatiana abrir direto. **Nunca** copie senhas para o repositório, para o Painel ou para a conversa; a mesma planilha também guarda senhas de sites, que não são para usar aqui. Emissor sem senha na planilha: peça à Denise.
- Para cada boleto recebido: leia (favorecido, valor, vencimento, linha digitável), ache a conta no cadastro (ou a solicitação), crie a pasta do mês se faltar e **copie** (`copy_file`) para `Boletos/<Centro>/<AAAA-MM Mês>` com o nome `AAAA-MM-DD - <Despesa como no cadastro> - R$ <valor>.pdf` (data = vencimento). O mês é o do **vencimento**, nunca o do recebimento: assim boletos de meses diferentes não se misturam. Lance `valor` na linha de Contas a pagar do mês. Boleto sem conta correspondente: liste para a Denise (conta nova ou solicitação).
- O original fica em `00 Recebidos`. O script manda para a lixeira do Drive os arquivos dele com mais de 90 dias nessa pasta (e-mails nunca são tocados; decisão da Denise, 08/12/2026). Organize os boletos bem antes disso e, antes de copiar, confira se a cópia já existe em `Boletos/<Centro>/<mês>`.
- **Coluna Boleto** (desde 08/12/2026): depois de copiar o boleto, grave o link na linha de Contas a pagar no campo `boletos` (lista, porque uma linha pode ter mais de um boleto, ex.: Serengetti): `[{"id":"<id do Drive>","url":"https://drive.google.com/file/d/<id>/view","name":"<nome do arquivo>","type":"application/pdf","drive":true}]`. Se um boleto cobre mais de uma linha (ex.: Rangel = aluguel + condomínio), grave o mesmo link em todas. Confira se o `valor` da linha bate com o boleto. A Denise também inclui ou retira boletos pela tela.

- **Guias de tributos da folha (BHub/Efforts) — confira o CPF/CNPJ na guia, não o assunto do e-mail:**
  - **DAE do eSocial** no CPF da Leticia (Leticia Albernaz Guimarães Lyle) = funcionárias domésticas, pessoa física → `cr019` (quem Leticia, pasta Boletos/Leticia).
  - **DARF da DCTFWeb** no CNPJ 22.367.976/0001-30 (Leticia A. G. Lyle Treinamento) = Mindset, INSS do pró-labore → `cr022` (pasta Boletos/Mindset).
  - Ambas vencem dia 20 e antecipam quando o dia 20 cai em fim de semana ou feriado (a data da guia vale). DAE do 13º vem em guia própria, com vencimento em janeiro.
- **Clube Pinheiros** são três contas: `cr038` Leticia (débito automático; o boleto que chega por e-mail no nome dela é só aviso, a Tatiana não paga), `cr040` Luciano (boleto pelo Portal ECP; anuidade de 2026 antecipada, nada a pagar este ano) e `cr039` Fernando (Pix mensal para a Cristiana/Kiki, referente ao clube dele).

- **Camino School** (Omie, "Cobrança de Adiantamento", todos no CPF da Leticia): o boleto não diz o aluno — abra a **NFS-e que chega junto** (mesmo valor) e veja "Nome do aluno". Anna Carolina → `cr028` (Leticia paga); Spike Archer → **Andrew paga** (não entra na pasta da Tatiana; a Denise encaminha); Bryan → `cr029` (Leticia paga; dez/2026 é o último). Boletos da 1ª quinzena (venc. 10) são mensalidade; os da 2ª quinzena são rematrícula. Nome: `AAAA-MM-DD - Camino mensalidade <Aluno> - R$ <valor>.pdf`.

- **Faturas de cartão** (contas com `tipo: "Fatura de cartão"`: C6, The One, Latam, Personnalité Black, AA/Santander) **não passam por `00 Recebidos` nem por `Boletos/<Centro>`**: o PDF da fatura fica em 02 Financeiro › Cartões e assinaturas › **Cartões de crédito** (`17Vjh2tzFVVdZq6HAUkWZHdSiTTtJO323`), na subpasta do mês do vencimento (ex.: `Dezembro 2026`), com nome `Fatura_<Cartão>_<Mês>_<Ano>.pdf` (definido pela Denise em 14/12/2026). Procure ali, leia valor total e vencimento, lance `valor` na linha do mês e grave o link desse próprio arquivo em `boletos` (sem copiar). Débito automático não muda nada: o link da fatura vai na coluna Boleto do mesmo jeito.

- **Onde procurar o boleto antes de dizer que "não chegou":** confira a coluna Observações da planilha Calendário de pagamentos (aba `Nova base`); ela diz por onde cada conta chega.
  - **Rangel de Sá** (Luciano, Rua Prof. Arthur Ramos): um boleto só, com aluguel + condomínio (e 13º do condomínio) + água (+ IPTU nos meses em que houver). Lance cada parte na sua conta: `cr003` aluguel **+ água** (a água vem no combo do aluguel), `cr048` condomínio (+ 13º do condomínio), `cr012` IPTU. Salve o PDF uma vez, com o total no nome.
  - **Patrocínios Camino (Fernando, `cr077`)**: são os boletos da Camino emitidos para a **Serengetti Chase** (um por aluno patrocinado), que chegam no e-mail da **Denise**, não no administrativo. Busque no Gmail da Denise ("Serengetti" + "Cobrança de Adiantamento"); lance a soma dos boletos.
  - **Condomínio da Leticia (`cr049`, Jaime Adm.)**: chega no administrativo com senha (planilha, linha do condomínio da Rua Morás 558); vence dia 12.
  - **Enel do Luciano**: chega impressa no endereço, não por e-mail. A Enel "Conta por email" da UC 0078462339 é a do Fernando.
  - **Fatura do 39º cartório (Mindset)**: chega por e-mail do cartório (financeirocartoriofarialima) no começo do mês.

## 4. Comprovantes e conferência (marcar pago)

**Tarefa agendada** (11/12/2026): "Financeiro: boletos e conferência de comprovantes (de hora em hora)", dias úteis das 8h às 19h, faz a seção 3 (boletos de `00 Recebidos`) e esta seção sozinha e manda o resumo por e-mail para a Denise (só quando há novidade; as pendências de "sem comprovante" e "vencido sem pagamento" vão só na execução das 8h). Quando a conferência for feita aqui na conversa, siga as mesmas regras.

Pasta: Pagamentos › Contas a pagar › **Comprovantes de pagamento** (`1UhhhWb53DWXtg2PT5Y8tA6zbfGRBsNHU`) › `<Centro>` › `<AAAA-MM Mês>`. Centros: Leticia `1rP27Lq_P62G-pxb7pMMJff1IvqjfYEzG`, Fernando `1Kif3Y3bpXzzHx40-tKGiGGT5eco4RzNT`, Luciano `1w9PQrLPiwkTzgM3RWhOl4Z4LUJpvcfEr`, Camburi `1X1T_rZNpdlKSr9mb9xY0CvnXw0qhgrOv`, Mindset `1fbjDEi7cdJ69Q5nv6IIzmrb4KJ3_Z3zA`. Pastas de dez/2026 e jan/2027 criadas em 08/12/2026.

- A Tatiana salva os comprovantes direto na pasta do centro e do mês, com qualquer nome, diária ou semanalmente. **Crie a pasta do mês seguinte** em todos os centros sempre que estiver no fim do mês (a partir do dia 20) e ela ainda não existir; padrão `AAAA-MM Mês` (ex.: `2027-02 Fevereiro`).
- Arquivos que ela sobe **não podem ser movidos nem renomeados** pelo conector. Não copie: leia e registre no lugar.
- Conferência: leia cada comprovante novo (valor, favorecido, data), ache a linha de Contas a pagar ou a solicitação correspondente. **Confira a `dtpg` que a Tatiana informou contra a data do comprovante** (diferente: corrija para a do comprovante e avise a Denise) e compare com o vencimento do boleto (pago depois do vencimento: avise). Linha ainda sem pago/data: grave `pago: true`, `pagoEm`, `dtpg` (data do comprovante) e avise que a Tatiana não marcou. Depois grave `valor` (o pago, se diferente: avise), `comp: true` e o comprovante no campo `comprovantes` da linha (lista, mesmo formato de `boletos` na seção 3, com o id do arquivo da pasta de comprovantes; a coluna Comprovante passa a mostrar 📄 que abre o arquivo). Solicitação: `status: "Pago"`, `dtpg`, `compOk: true` e o link do comprovante no campo `comp` (texto com a URL do Drive).
- Relatório da conferência: **pago e conferido**; **data diferente** da do comprovante; **pago depois do vencimento**; **marcado pago e sem comprovante na pasta** (há mais de 1 dia: cobrar a Tatiana); **comprovante sem linha** (pago sem estar no Painel); **vencido sem pagamento**; **valor diferente** do lançado. Comprovante na pasta de centro errado: avise, não mexa.
- **Efeito que o site faz sozinho e você precisa repetir**: se a conta tem `reemb: "Sim"`, crie em Reembolsos médicos a linha `abas/reemb-med/linhas/cp-<id da linha de contas>` com `titular` = `titplano` (ou Leticia/Fernando pelo `quem`), `solicitante` = o mesmo, `paciente` (do cadastro ou `quem`), `cat: "Consultas"`, `descr` = `esp` ou a despesa, `data` = hoje, `valor`, `status: "Pendente"`, `coment: "Lançado pelo Contas a pagar: <despesa> (<mês>). Falta a nota fiscal."`, `origem: "contas:<id>"`. Depois o fluxo segue pela skill `reembolso-sulamerica`.
- Se a conta tem `fdc`, o valor pago entra sozinho na prestação de contas (skill `financeiro-fechamento`): não lance de novo na matriz.

## 5. Solicitações de pagamento

**Tudo o que não está em Contas a pagar** entra aqui: pagamentos não recorrentes, pedidos de Leticia e Fernando, de funcionários pessoais e corporativos, com ou sem reembolso (escola ou SulAmérica). Muitos pedidos chegam pelo **WhatsApp da Denise**: ela cola o texto ou um print aqui e o Claude cria a solicitação. **Quem aprova é o pagador.** O objetivo é acompanhar aprovação, volume e fluxo de reembolso.

Campos: `data` (pedido), `solic` (quem pediu), `cat` (Médicos, Terapeutas, Prestadores de serviços, Funcionários, Casa, Compras, Viagens, Escola, Devolução, Outros), `descr`, `fav` (favorecido), `valor`, `forma` (PIX, Boleto, Transferência, Cartão de crédito, Dinheiro), `nf` (documento de cobrança: NF, boleto ou chave Pix), `venc`, `pagador` (Leticia | Shayer), `aprovacao` (Aguardando | Aprovada), `status` (Pendente | Pago | Cancelado), `dtpg`, `comp`, `reemb` (N/A | SulAmérica | Camino School), `paciente`, `obs`, `anexos`, `hist`, `criado`. Ids: aleatórios de 16 letras/números minúsculos (padrão do site).

Etapas que o site mostra:
1. **Recebida (faltam dados)**: falta valor, favorecido, documento ou aprovação.
2. **Pronta para pagar**: tudo preenchido e `aprovacao: "Aprovada"`. Nunca marque Aprovada sem a Denise dizer que o pagador aprovou; registre em `obs` quem aprovou, quando e por onde.
3. **Paga**: `status: "Pago"`, `dtpg`, comprovante (pasta da seção 4 ou `DRIVE_FIN.solicitacoes`).
4. **Reembolso** (se `reemb` ≠ N/A): crie a linha em Reembolsos médicos (SulAmérica) ou corporativos (Camino School) e grave na solicitação `reembId` e `reembTab`. Siga a skill do reembolso.

**A implementar no site** (combinado em 08/12/2026): toda demanda da Operação marcada como solicitação de pagamento cria a solicitação aqui e as duas andam juntas (aguardando aprovação ↔ Aguardando; aprovada ↔ Em andamento; paga ↔ Concluída; cancelada ↔ Cancelada). Até lá, ao criar uma solicitação, pergunte se há demanda na Operação para ligar.

## 6. Valores do mês de funcionários e prestadores

- Contas com `valdia1: "Sim"` no cadastro (pagamentos, VT, vales, motorista, Artur, Margarete, Geilson, Nilza — marcadas em 08/12/2026; a Denise ajusta pela tela).
- No **1º dia útil** do mês (feriados nacionais e de SP), o site cria sozinho a demanda "Lançar os valores do mês de funcionários e prestadores · <Mês>" (id `valpes-AAAA-MM`, Financeiro › Pagamentos, prioridade alta), com uma linha de checklist por conta. Ela se marca e se conclui sozinha conforme os valores são lançados em Contas a pagar. Só é criada até o dia 10.
- Objetivo: no dia do pagamento (dia 5 ou próximo dia útil) não precisar perguntar honorários nem calcular CLT. Quando a Denise trouxer os valores, lance em `contas` (linha do mês, campo `valor`).

## 7. Valores das contas sob demanda

- **Boletos** (inclusive Fernando, Luciano e Leticia, que hoje a Denise só vê no fechamento): vêm da pasta de boletos (seção 3).
- **Pix**: chegam pelo WhatsApp da Denise; ela cola a mensagem/print e o Claude lança o valor (ou cria a solicitação).

## 8. Cadastrar, mudar ou encerrar uma conta

- Nova conta: confirme com a Denise `despesa`, `quem`, `venc`, `period`, `tipo`, `forma` e, se houver, `medio`, `fdc`, `chave`, `valdia1`. Id = próximo número `crNNN` + slug da despesa.
- Mudança de valor fixo: atualize `medio` (e anote em `obs` a partir de quando).
- Encerrar (fim de contrato, última parcela): grave `encerra` com o último mês. Não exclua a linha: ela vai para a subaba Encerradas.

## 9. Pendências deste processo

- Script `apps-script/Painel-Boletos.gs` na conta administrativo@leticialyle.com: escrito em 08/12/2026; falta compartilhar a pasta com essa conta, instalar e autorizar.
- Ligação Solicitações ↔ Operação (seção 5).
