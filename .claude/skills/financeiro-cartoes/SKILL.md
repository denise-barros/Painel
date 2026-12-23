---
name: financeiro-cartoes
description: Cartões de crédito, faturas, parcelas, assinaturas e programas de pontos do Financeiro do Painel. Use quando chegar uma fatura de cartão (Itaú The One, Itaú LATAM, Itaú Personnalité, Santander Black, C6 Bank) para lançar o resumo, conferir parcelas e novas compras parceladas, separar gastos reembolsáveis e assinaturas da companhia; também para o fechamento mensal dos cartões (avançar as parcelas e exportar a planilha do mês), para cadastrar ou cancelar assinaturas e para a atualização mensal dos programas de pontos.
---

# Cartões, assinaturas e pontos

Leia antes a skill `painel-dados`. Abas no site: Financeiro › Cartões e assinaturas › **Cartões de crédito** e **Assinaturas**; Financeiro › Solicitações › **Programas de pontos**.

Cartões: Itaú The One, Itaú LATAM, Itaú Personnalité e Santander Black (Leticia); **Itaú Infinite** (Visa Infinite final 1997 e subcartão 1971, vence dia 17) e C6 Bank (Fernando; há também um C6 da Mistaria). Confira o titular na fatura: os subcartões aparecem como "Final NNNN".

**C6 do Fernando (definido pela Denise):** a fatura e os cartões (ex.: C6 Carbon Final 2361) saem no nome de **LETICIA LYLE/ALBERNAZ**, mas o cartão é do **Fernando: quem paga é ele**. Os gastos contam como do Fernando (fechamento, reembolso corporativo na planilha Reembolsos | Shayer etc.). Não trate isso como dúvida nem pergunte de novo.

## 1. Fatura nova

**Para que serve** (definido com a Denise em 09/12/2026): todos os cartões estão em **débito automático**, então ninguém paga fatura. O trabalho é de controle:
1. registrar o **valor total** de cada fatura;
2. **checar parcelas novas** e **atualizar as que já existem**;
3. achar gastos que são **reembolso ou repasse**: da companhia, do Fernando ou do Andrew;
4. apontar qualquer gasto que **possa ser golpe**.
5. manter o **controle de assinaturas** (seção 3).

**Tela** (refeita em 09/12/2026): Financeiro › Cartões de crédito tem três abas:
- **Faturas**: o total de cada cartão nos últimos 6 meses (`abas/faturas`), com o PDF (campo `pdf`) e a variação;
- **Parcelas**: as compras em andamento (`abas/parcelas`), com reembolso clicável e o botão **Avançar**;
- **Previsão**: quanto das parcelas cai em cada mês e o total restante.

Parcelas e Previsão têm as abas Leticia e Fernando e **nunca somam os dois** (Denise, 22/12/2026); em Faturas cada um tem a sua tabela. O dono do cartão está em `CC_FER`/`ccDono` (`modulos/financeiro.html`).

Todas respeitam o filtro Fernando / Leticia do topo.

**PDFs**: ficam em 02 Financeiro › Cartões e assinaturas › Cartões de crédito (`17Vjh2tzFVVdZq6HAUkWZHdSiTTtJO323`), numa subpasta por mês (`Novembro 2026`, `Dezembro 2026`…), com o nome `Fatura_<Cartão>_<Mês>_<Ano>.pdf`. Se a pasta do mês não existir, crie. Grave o PDF **sem senha** e ligue-o:
- no resumo da fatura, campo `pdf`, no formato de anexo da skill `painel-dados`. **Toda** fatura da aba Faturas tem o PDF ligado: nunca lance um resumo sem `pdf`, e ao lançar meses antigos confira se os outros meses da tela também têm (ou todas, ou nenhuma);
- na linha do mês em Contas a pagar, campo `boletos`.

**Pasta do administrativo** (Denise, 15/12/2026; substitui a regra de 14/12): as faturas que o administrativo salva na pasta "faturas de cartões de crédito" (`1vK3STTymr5NfTfrPKtIHIwgRgXRS0PMB`) são **copiadas** para a pasta do mês em Cartões de crédito com o nome do padrão `Fatura_<Cartão>_<Mês>_<Ano>.pdf` (cartão como nos arquivos de lá: `The One`, `Latam`, `Black` = Itaú Personnalité, `Santander`, `C6`). O conector não move nem renomeia os arquivos do administrativo, por isso a cópia. O `pdf` da fatura no Painel aponta sempre para a cópia da pasta do mês, nunca para o arquivo do administrativo. Se a fatura já estiver na pasta do mês com o nome do padrão, ligue esse arquivo e não copie de novo. A planilha de exportação (Cartões do mês, aba Faturas) traz o mesmo link na coluna "Fatura em PDF".

**De onde chega cada fatura** (confirmado com a Denise em 09/12/2026):
- **Itaú** (The One, LATAM, Personnalité): e-mail de `faturadigital@itaupersonnalite.com.br` para `leticia@leticialyle.com`, com o PDF anexo. O script **Painel - Faturas Itaú** (`apps-script/Painel-Faturas-Itau.gs`, roda na conta da Leticia a cada 30 min) salva o PDF na pasta do mês em Cartão de crédito como `Fatura_<Cartão>_<Mês>_<Ano> - com senha.pdf` (mês = vencimento; cartão lido do e-mail: "Personnalité The One" → The One, "LATAM Pass" → LATAM, "The Essentials" → Personnalité, ou "Itaú" se não reconhecer). Ao achar um desses: abra com a senha, confira o cartão e o mês, suba a cópia **sem senha** com o nome oficial `Fatura_<Cartão>_<Mês>_<Ano>.pdf` e ligue-a à fatura (passo 2). Não apague o arquivo com senha. Em 14/12/2026 o script ainda não estava instalado (demanda #145 da Denise). Se ainda não estiver instalado ou falhar, a Leticia encaminha para a Denise: procure no Gmail da Denise `from:leticia@leticialyle.com subject:fatura has:attachment`.
- **Itaú Infinite** (Fernando): o Fernando encaminha por e-mail para a Denise (`from:fernando.shayer@caminoeducation.com subject:Fatura_Itau`), PDF sem senha. Nome no Drive: `Fatura_Infinite_<Mês>_<Ano>.pdf`. Não tem conta em Contas a pagar.
- **Santander Black** e **C6 Bank**: não chegam por e-mail que o Claude alcance. A Denise baixa e sobe o PDF (upload manual). Se não estiver na pasta do mês, peça a ela.

1. **Ler a fatura** (`get_file_metadata`/`download_file_content`). **PDF com senha**: as senhas estão na planilha **Calendário de pagamentos** (`1t8drdAiTy-QYSP2_F4CL85Vzki1NlswVDkcRkEiIEq4`), aba `Nova base`, coluna G, nas linhas "Fatura …" de cada cartão. Abra com `pikepdf` no scratchpad e, se for guardar no Drive, suba a cópia **sem senha**. **Nunca** copie senhas para o repositório, para o Painel ou para a conversa. Sem senha na planilha: peça à Denise.
2. **Resumo da fatura** em `abas/faturas/linhas/<AAAA-MM>_<Cartão-com-hifens>` (ex.: `2026-11_Santander-Black`): `mes`, `cartao`, `titular`, `vencimento` (`AAAA-MM-DD`), `total`, `pdf`, `parcelas` (soma das parcelas desta fatura), `qtdParcelas`, `encerram` (quantas parcelas terminam nesta fatura), `aVencer` (saldo de parcelas futuras que a fatura informa), `fonte` (nome do arquivo + produto), `atualizadoEm` (ms).
3. **Parcelas** (`abas/parcelas/linhas`, ids `pNN`): campos `cartao`, `titular`, `sub` ("Final NNNN"), `descr` (como na fatura), `data` (da compra), `total`, `atual` (parcela atual), `vparc`, `reemb` (Sim | Não | Talvez), `dequem` (Shayer, Leticia, N/A…), `solic` (Sim | Não | N/A), `ref` (referência legível, ex.: "Camarote Vila Belmiro"), `obs`.
   - A virada do mês é feita pelo botão **Avançar** da aba no site (remove as que encerraram e soma 1 em `atual`; grava `config/painel.parcelasRef`). Não repita isso por SQL. Se a Denise pedir para o Claude fazer, confira antes `parcelasRef` para não avançar duas vezes.
   - **Compra nova antes da virada**: se a fatura de um cartão chegar antes das dos outros (o Avançar vira todos os cartões de uma vez), cadastre a compra nova com `atual: 0`. A tela mostra "nova · 1/N" e o Avançar a leva para 1.
   - Depois da virada, compare a fatura com as parcelas cadastradas: inclua as **compras parceladas novas** (parcela 1/N ou a que aparecer) e aponte divergências de valor ou parcela.
   - `reemb`, `dequem` e `ref`: preencha só o que for óbvio pelo histórico (mesmo estabelecimento já classificado); o resto deixe em branco e liste para a Denise.
4. **Reembolsos e repasses**: percorra todos os lançamentos da fatura.
   - **Companhia**: compras de viagem ou trabalho de Leticia ou Fernando que sejam da empresa vão para Reembolsos corporativos (skill `reembolso-corporativo`, seção 1).
   - **Fernando**: gastos que o Fernando deve à Leticia (ou o contrário) vão para Repasses (skill `financeiro-repasses`).
   - **Andrew**: gastos da Anna ou do Spike vão para a Prestação de contas das crianças (`fdc-criancas`, skill `financeiro-fechamento`), como "Pago por Leticia" ou "Compartilhadas".
   - Na dúvida, liste e pergunte.
5. **Possível golpe**: aponte para a Denise, sem lançar nada, o que fugir do padrão:
   - estabelecimento desconhecido ou nunca visto no histórico;
   - compra em outro país ou cidade sem viagem conhecida;
   - valores repetidos no mesmo dia ou pequenas cobranças de teste (R$ 1, R$ 0,99…);
   - assinatura nova que ninguém cadastrou;
   - parcela que não bate com a compra cadastrada;
   - compra em subcartão ("Final NNNN") que não é de ninguém conhecido.
6. **Assinaturas** (seção 3): toda cobrança recorrente de software nos cartões de Fernando ou Leticia.
7. **Valor em Contas a pagar**: a fatura é uma conta do tipo "Fatura de cartão" no Cadastro de contas, em débito automático. Lance o `total` do mês em Contas a pagar (skill `financeiro-pagamentos`) só para controle; não há boleto a pagar.
8. Resumo para a Denise: total por cartão e vencimento, parcelas novas, divergências, reembolsos e repasses encontrados, possíveis golpes, **controle de assinaturas** (cobranças do mês, assinaturas novas, as que mudaram de valor e as cadastradas como Ativa que não apareceram) e itens a classificar.

## 2. Fechamento do mês: planilha dos cartões

Quando as faturas do mês de **todos os cartões** estiverem lançadas, faça o fechamento. Na aba Faturas, "Cartões lançados N de N" mostra se falta alguma. Em dezembro de 2026, a The One fechou dia 1 e as outras vencem até o dia 21.

1. Confira se cada cartão já teve as compras parceladas novas incluídas (seção 1, passo 3).
2. **Avançar**: com todas as faturas do mês dentro, as parcelas viram para o mês. Use o botão do site, ou faça pelo Claude se a Denise pedir; nesse caso confira `config/painel.parcelasRef` antes, para não avançar duas vezes. As compras novas cadastradas com `atual: 0` passam a 1.
3. **Planilha do mês**: desde 10/12/2026 o script diário `Painel - Exportações` (apps-script/Painel-Exportacoes.gs) cria e atualiza sozinho esta planilha todo dia, para o mês das parcelas (`config/painel.parcelasRef`); no fechamento, só confira se ela está na pasta do mês e com as três abas. Se o script não tiver rodado, crie a planilha `Cartões (<mês> de <ano>)`, ex.: `Cartões (dezembro de 2026)`, na pasta do mês em Cartão de crédito. Até novembro de 2026 ela se chamava `Parcelas (<mês> de <ano>)` e tinha só a aba de parcelas. Três abas, com os mesmos dados da tela:
   - **Faturas**: Cartão, Titular, Vencimento, Total da fatura, Parcelas nesta fatura, À vista e outros (total − parcelas), Parcelas a vencer, Fatura em PDF (link). Linha de total no fim.
   - **Parcelas**: as mesmas colunas da planilha de novembro: Cartão, Subcartão, Descrição, Data da Compra, Total Parcelas, Parcela Atual, Valor da Parcela (R$), Valor Total da Compra (R$), Parcelas Restantes, Saldo Restante (R$), Termina Em, Reembolso, De quem, Solicitado, Referência, Observações. Ordenadas por cartão e descrição.
   - **Previsão**: Cartão × os próximos 6 meses (soma das parcelas que caem em cada um) e o Total restante. Linhas de Total e de "Desse total, é reembolso".
4. **Formato**: siga a referência de Sheets da skill google-workspace.
   - Cabeçalho em negrito e congelado.
   - Valores em número com formato `R$ #.##0,00`.
   - Datas e textos como "12/21" escritos como texto (prefixo `'`), para não virarem data.
5. Avise a Denise com o link da planilha e os totais do mês.

## 3. Assinaturas

Refeita em 22/12/2026. `abas/assin-cad/linhas`: **uma linha por assinatura** (não por cobrança). Na tela: abas Leticia e Fernando e, dentro de cada uma, Pessoais e Corporativas. Campos: `descr` (serviço), `titular` (Leticia | Fernando), `tipo` (Pessoal | Corporativa), `proj` (projeto, ex.: Lanttern), `bu`, `rec` (Mensal | Trimestral | Semestral | Anual), `moeda`, `vcob` (valor cobrado na moeda e na recorrência), `vmes` (valor por mês em R$), `final` (final do cartão), `cartao`, `renova` (próxima renovação), `sit` (Ativa | Cancelada), `obs`.

- **Corporativas do Fernando (cartão final 1997)**: vieram da planilha "Custos | infra & assinaturas" (`1LirqPCXRNLPMpZz51rZI5MfNkRXsX9DkDAAmiwEQXq0`), só as ativas nesse cartão. A Denise inclui outras à mão na tela. Nunca copie a coluna de acesso (logins) dessa planilha.
- **BU pelo projeto**: Cloe e Savia = CLOE; Lanttern, Horus e Gateway = KIND. O que não estiver na planilha: deixe em branco e pergunte.
- **A cada fatura**: compare as cobranças com a lista. Mudou o valor: atualize `vcob` e `vmes`. Assinatura nova: inclua (antes, procure o mesmo serviço). Ativa que não foi cobrada: aponte para a Denise.
- **Cancelamento**: `sit: "Cancelada"` e `cancEm`; não exclua.
- **Sem automação com Reembolsos corporativos** (pedido da Denise, 22/12/2026, por enquanto): o site não cria mais as linhas `asnbu-…`. As que já existem continuam lá e não devem ser apagadas.
- `abas/assinaturas/linhas` é o histórico das cobranças lançadas até dezembro de 2026 ("Cobranças anteriores" na tela). Não exclua.

## 4. Programas de pontos

`abas/pontos/linhas`: `prog`, `titular`, `codigo`, `login`, `cofre` (onde está a senha: nunca grave senha), `pts`, `venc` (próximo vencimento de pontos), `atual` (data da última atualização), `parc` (parcerias), `obs`.

- A atualização mensal é uma demanda da Operação com prazo no dia 1. A Denise traz saldos (prints/e-mails dos programas); o Claude atualiza `pts`, `venc`, `atual` (e `parc`, guardando a anterior em `parcAnterior` se mudar).
- Avise pontos que vencem nos próximos 60 dias.
- O Claude não entra nos sites dos programas.
