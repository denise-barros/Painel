---
name: reembolso-corporativo
description: Solicitação de reembolso corporativo dos sócios (Leticia e Fernando Shayer) às empresas (CS, KIND, CLOE, CGE, Seeds, Associação). Use quando a Denise chamar a skill para começar um reembolso, ou seja, preencher a planilha de solicitação, organizar os comprovantes na pasta de Negócios e gerar o contrato (termo) de reembolso; também para atualizar status (assinado, pago) desses reembolsos. Lançar anexos de despesas na aba Reembolsos corporativos do Financeiro, antes da solicitação, também segue a seção 1.
---

# Reembolso corporativo

Leia antes a skill `painel-dados` (acesso ao banco, anexos no Drive, regras gerais). Esta skill faz parte do agente `financeiro`.

Como funciona (definido pela Denise em 03/12/2026). São duas fases:

**Fase 1, acúmulo (sem a skill):** ao longo do mês a Denise adiciona ou envia anexos de despesas. Cada despesa vira uma linha **A solicitar** na aba Financeiro › Reembolsos corporativos › Gastos, com o anexo na pasta **Reembolsos corporativos do Financeiro** (seção 1). Isso continua até a Denise dizer que já dá para solicitar.

**Fase 2, solicitação (quando a Denise chama a skill):** é o começo do processo de reembolso.
1. Organizar os comprovantes numa pasta com o nome do reembolso na pasta de **Negócios**, compartilhada com Daniel e Aline (seção 3) — primeiro, porque a planilha leva os links deles.
2. Preencher a planilha de solicitação **direto na planilha oficial** do sócio, numa aba nova no fim, com o link de cada comprovante (seção 2).
3. Gerar o contrato e **parar**: quem sobe no Lexio Sign é a Denise (seção 4).
4. Contrato assinado → **Solicitado**. Pagamento recebido → **Pago** (seção 5).

Cartão C6: a fatura sai no nome da Leticia, mas o cartão é do Fernando e quem paga é ele. Gastos do C6 vão para o reembolso do **Fernando** (planilha Reembolsos | Shayer), sem perguntar.

BU (empresa), classificação e valor final são definidos pela Denise, Daniel ou Aline. Nunca invente esses dados: pergunte.

## 1. Lançar gastos no Painel (fase 1)

- Leia os anexos: Drive com `get_file_metadata` (o `contentSnippet` traz o texto/OCR); cartão do Painel em `painel_docs` (projeto Supabase `itkcvvovzjjepkeblffe`), `path` = `tasks/<id>`, campo `attachments`; e-mails com `search_threads`/`get_thread`; faturas: localize a linha do gasto (data, estabelecimento, valor, IOF).
- Anexos ficam na pasta **Reembolsos corporativos do Financeiro** `11qQwQzb5RAfJ5WelZeC856h7ISjW5rEc` (a mesma do site, `DRIVE['reemb-corp']` em `js/10-drive.js`). Arquivos enviados pelo site não podem ser movidos/renomeados pelo conector: use `copy_file`. Imagens → PDF com `python3 -I .claude/skills/reembolso-sulamerica/img2pdf.py <saida.pdf> <imagem>` (no scratchpad) e `create_file`.
- **Moeda estrangeira:** use a **cotação do comprovante** (a da fatura/extrato). `brl = vme × cot`. **IOF** vai em linha separada.
- Linha: `painel_docs`, `path` = `abas/reemb-corp/linhas/<id>`, `col` = `abas/reemb-corp/linhas`, id `rc<l|f>-<aamm>-<slug>` (ex.: `rcf-2611-hotel-madrid`). Campos: `pessoa` (Leticia | Fernando), `ref` ("Referência e mês" = nome do reembolso, ex.: "Madrid e Milão - Novembro de 2026"), `cat` (Hotel, Aéreo, Aluguel de veículos, Alimentação, Rodoviário, Material de trabalho, Estacionamento, Pedágio, Postagens, Táxi, Assinatura de software ou outra), `descr`, `data` (`AAAA-MM-DD`), `moeda` (BRL/USD/EUR/GBP), `vme`, `cot`, `brl` (números), `formapg` (C6, Itaú The One, Itaú LATAM, Itaú Personnalité, Santander, Pix), `comp` (nome do arquivo), `contrato`, `status: "A solicitar"`, `datareemb`, `coment`, `anexos` (`[{"id":"<fileId>","url":"https://drive.google.com/file/d/<fileId>/view","name","type","drive":true}]`), `hist` (`[{s, at}]`), `criado` (ms).
- Antes de inserir, confira se já existe linha igual (pessoa/data/valor). Assinaturas de software são geradas sozinhas pela aba Assinaturas (ids `asnbu-…`): não duplique. Falta de comprovante: lance assim mesmo e anote em `coment`.

## 2. Planilha de solicitação (fase 2)

- Pegue as linhas **A solicitar** da pessoa com o `ref` do reembolso (confirme com a Denise quais entram).
- Planilha oficial do sócio: Fernando → **Reembolsos | Shayer** `1S7y0fKPuMFt6bi7G1N-Pw-q6q9pJcbuqrpbJc6oPdCc`; Leticia → **Reembolsos | Leticia** `1wLIT4EwtX28UUVc8nGwKhuYTJIM5rGsHH8tHLcMqYHk`.
- Preencha **direto na planilha oficial**: crie uma aba nova no **fim**, com o mesmo layout das abas de reembolso (copie a aba `Solicitação` da **Base para reembolsos** `1t58x-alGZcLDutbojaWQgkhWSOAbkBWxlxGWvcbeqUs` com `copy_sheet_to_another_spreadsheet`, ou duplique a última aba de reembolso e limpe os itens) e renomeie (`update_spreadsheet`) para `[Em criação] <nome do reembolso>` (padrão das abas existentes, ex.: `[Em pagamento] Europa - Setembro/2026`).
- A Base para reembolsos é só a versão limpa do mesmo layout, para quando a Denise quiser a solicitação em Excel. Não escreva nela; só gere uma cópia/Excel a partir dela se a Denise pedir.
- Cabeçalho: SOLICITAÇÃO DE REEMBOLSO / título (nome do reembolso) / Nome do colaborador (Fernando Shayer → Departamento CGE, Cargo CEO; Leticia → copie de uma aba anterior dela) / Período.
- Itens em ordem cronológica: Categoria, Descrição, Data de Emissão, Valor em <moeda>, Cotação, Valor em BRL, Comentários, Forma de Pagamento, Comprovante. Na coluna **Comprovante**, coloque o **link** do arquivo na pasta de Negócios (seção 3): `=HYPERLINK("https://drive.google.com/file/d/<fileId>/view";"<nome do arquivo>")` (ou `update_formulas`; confira se a planilha usa `;` ou `,` como separador). Mais de um arquivo para o mesmo gasto: um link por linha ou o da pasta. `update_values` é USER_ENTERED: datas `dd/mm/aaaa`, números sem "R$", números longos com apóstrofo. Leia de volta e confira o total com o Painel.
- Cuidado no `update_values`: linha vazia `[]` **não** ocupa lugar (as linhas seguintes sobem). Para pular linha, mande `["","",…]` ou escreva cada bloco no seu intervalo exato. Testado em 03/12/2026: duplicar a última aba de viagem (`duplicateSheet` no fim), limpar os itens (`updateCells` com `fields: userEnteredValue` nas linhas 12 até antes do "Total Geral") e escrever. **Não exclua linhas**: a aba mantém as linhas em branco e o "Total Geral" no mesmo lugar. Moeda diferente de USD: troque o título "Valor em USD" e o formato da coluna D (ex.: `[$€-x-euro2] #,##0.00`).
- Gastos ainda sem comprovante ou sem valor em BRL (ex.: compra em euro esperando a fatura do Itaú) entram na aba com o valor na moeda e o BRL/cotação **em branco**, com "FALTA …" em Comentários; a linha da Guia leva "(parcial: …)" na descrição até completar.
- Aba `Guia`: uma linha por contrato (Ano, Data, BU, Tipo, Nº do contrato, COMENTÁRIO SHAYER, Descrição, Contrato, Mês de apuração, Valor, Status, Data do pagamento). Leia as últimas linhas e escreva logo abaixo, sem linha em branco. BU/classificação em branco até a Denise definir.

## 3. Comprovantes na pasta de Negócios (fase 2)

Negócios › Todas as Empresas › Reembolsos e empréstimos (`1rAhbA-Wipjh8GL-8h_Qir5QPHB-STrjM`) › Reembolsos (`1b6dqyw5-gxvHN0jGWkmEDff4VXyVUOaz`) › Comprovantes › Reembolsos (Comprovantes) › `Leticia` (`1eUF0PFx5PLMP72E4J__9dQqjztRAeXHR`) | `Shayer` (`1acybff4oTeSx3svOx1wcH-0FH5eZnjnH`).
- Crie uma pasta com o **nome do reembolso** (o `ref`), ex.: `Madrid e Milão - Novembro de 2026`.
- Copie (`copy_file`) os comprovantes da pasta do Financeiro para ela, na ordem da planilha: `NN - <Categoria> - <Descrição curta> (<dd.mm>).pdf` (ex.: `03 - Hotel - Madrid (12.11).pdf`). Os originais ficam no Financeiro.
- **Faturas:** baixe (`download_file_content`), grife em amarelo as linhas dos gastos (PyMuPDF, anotação de destaque) e suba como `NN - Fatura <cartão> <mês> (grifada).pdf`. Se não der para grifar, diga quais linhas são.
- Mande à Denise o link da pasta e o total.

## 4. Contrato (fase 2)

- Numeração **sequencial por pessoa**: leia a `Guia` e a pasta de contratos da pessoa e use o maior número + 1 (em 03/12/2026, Shayer até 17 → próximo 18). Não reaproveite número recusado. Se o reembolso tiver mais de uma BU, cada BU vira um contrato.
- Gere a partir do modelo de contrato da Denise (até ela mandar o modelo editável, use como referência de texto o último contrato da mesma pessoa). Preencha número, sócio, empresa (BU), nome do reembolso/período, valor final (e por extenso), data.
- Salve `Contrato N - <Leticia|Shayer>` em Reembolsos › Contratos (`14lbQaE-bjpmVX_mOult46Vj1Z7hJqANT`) › `Leticia` (`1XZV0EHJQzAGfwmwHwEArY1HXTkF44uT5`) | `Shayer` › `Termos de Reembolso` (`1jdG2RKxUBBanjy46IHEB59vAJexaRQp8`) e **pare**: avise que está pronto para o Lexio Sign.
- No Painel, crie a linha em Reembolsos corporativos › Contratos (`abas/reemb-contratos/linhas/<id>`, ex.: `ctf18`): `pessoa`, `numero`, `nome` (nome do reembolso), `empresa` (CS | KIND | CLOE | CGE | Seeds | Associação), `valor`, `obs`; e preencha `contrato` nos gastos vinculados.

## 5. Status (Painel, aba da planilha e Guia iguais)

| Momento | Gastos no Painel | Contrato no Painel | Aba / Guia |
|---|---|---|---|
| Montando a solicitação (aba e pasta) | A solicitar | – | `[Em criação]` |
| Apuração: Daniel diz as categorias e o que será ou não reembolsado | A solicitar (Negado no que ficar de fora) | criado com o valor final | `[Em apuração]` |
| Contrato assinado (Lexio) | **Solicitado** | – | `[Em pagamento]` |
| Pagamento recebido | **Pago** + `datareemb` | quitado (`quit`, `quitOk: true`) | `[Quitado]` + data do pagamento |
| Recusado | Negado | `obs` | `[Recusado]` |

A cada mudança, acrescente ao `hist` das linhas.
