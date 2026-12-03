---
name: reembolso-corporativo
description: Fluxo de reembolso corporativo dos sócios (Leticia e Fernando Shayer): despesas de viagem, hotel, aéreo, alimentação, assinaturas de software etc. pagas por eles e reembolsadas pelas empresas (CS, KIND, CLOE, CGE, Seeds, Associação). Use quando enviarem anexos de despesas a reembolsar, pedirem para preencher a planilha de solicitação de reembolso, organizar os comprovantes de um contrato de reembolso, gerar o contrato (termo) de reembolso, ou atualizar a aba Reembolsos corporativos do Financeiro / a planilha oficial "Reembolsos | Leticia" ou "Reembolsos | Shayer".
---

# Reembolso corporativo

Como funciona (definido pela Denise em 03/12/2026):
1. A Denise envia os anexos (ou aponta onde estão: cartão do Painel, fatura de cartão, e-mails de reserva e recibos, pastas do Drive).
2. O Claude lança cada gasto no Painel (**A solicitar**), preenche a **planilha de solicitação** (modelo) e organiza os anexos na ordem das linhas da planilha, numa pasta do contrato no Drive. Linhas de fatura de cartão ficam **grifadas** no PDF da fatura.
3. A Denise (com Daniel ou Aline) define a **BU** (empresa) e a classificação de cada gasto e fecha o **valor final**. Apurações com Daniel todo dia 03.
4. Com o valor final, o Claude gera o **contrato** a partir dos modelos da Denise **e para aí**: quem sobe no Lexio Sign é a Denise.
5. O Claude atualiza a **planilha oficial online** de reembolsos (aba Guia + aba da viagem).
6. Contrato **assinado** → gastos passam a **Solicitado**. Pagamento recebido → **Pago** e contrato quitado.

Nunca invente BU, classificação ou valor final: pergunte. Se faltar comprovante de algum gasto, lance assim mesmo e anote em `coment`.

## 1. Ler os anexos

- Drive: `get_file_metadata` (o `contentSnippet` traz o texto/OCR). Cartão do Painel: `painel_docs` (projeto Supabase `itkcvvovzjjepkeblffe`), `path` = `tasks/<id>`, campo `attachments`. E-mails: `search_threads`/`get_thread`. Faturas: localize as linhas do gasto (data, estabelecimento, valor, IOF).
- Para cada gasto: categoria, descrição (estabelecimento + cidade/trecho), data de emissão, moeda, valor na moeda, cotação, valor em BRL, forma de pagamento, comprovante.
- **Moeda estrangeira:** use a **cotação do comprovante** (a da fatura/extrato do cartão). `brl = vme × cot`. **IOF** vai em linha separada (categoria do gasto, descrição "IOF – <gasto>").
- Duplicatas (mesmo valor/data/estabelecimento em dois arquivos): fica uma linha.

## 2. Lançar no Painel (Financeiro › Reembolsos corporativos › Gastos)

`painel_docs`, `path` = `abas/reemb-corp/linhas/<id>`, `col` = `abas/reemb-corp/linhas`. Id: `rc<l|f>-<aamm>-<slug>` (ex.: `rcf-2611-hotel-madrid`). Campos:
`pessoa` (Leticia | Fernando), `ref` ("Referência e mês", ex.: "Madrid e Milão - Novembro de 2026" — igual para todos os gastos do mesmo pedido), `cat` (Hotel, Aéreo, Aluguel de veículos, Alimentação, Rodoviário, Material de trabalho, Estacionamento, Pedágio, Postagens, Táxi, Assinatura de software — ou outra, se necessário), `descr`, `data` (`AAAA-MM-DD`), `moeda` (BRL/USD/EUR/GBP), `vme`, `cot`, `brl` (números), `formapg` (C6, Itaú The One, Itaú LATAM, Itaú Personnalité, Santander, Pix), `comp` (nome do arquivo), `contrato` (número, quando houver), `status` (A solicitar | Solicitado | Pago | Negado), `datareemb`, `coment`, `anexos` (`[{"id":"<fileId>","url":"https://drive.google.com/file/d/<fileId>/view","name","type","drive":true}]`), `hist` (`[{s:<status>, at}]`), `criado` (ms).
Antes de inserir, confira se já existe linha igual (mesma pessoa/data/valor). Assinaturas de software são geradas sozinhas pela aba Assinaturas (ids `asnbu-…`): não duplique.

## 3. Planilha de solicitação (modelo)

- Modelo (definido pela Denise): planilha **"Base para reembolsos"** `1t58x-alGZcLDutbojaWQgkhWSOAbkBWxlxGWvcbeqUs`, na pasta Reembolsos e empréstimos › Reembolsos. Aba `Solicitação` (aba `Apoio` tem as listas). Nunca escreva no modelo: sempre trabalhe numa cópia.
- Faça uma cópia por pedido (`copy_file`) na pasta do contrato (seção 4), nome `Solicitação de reembolso - <Pessoa> - <Referência e mês>`.
- Cabeçalho: SOLICITAÇÃO DE REEMBOLSO / título (referência) / Nome do colaborador (Fernando Shayer → Departamento CGE, Cargo CEO; Leticia → copie de um pedido anterior dela) / Período.
- Itens, na ordem cronológica: Categoria, Descrição, Data de Emissão, Valor em <moeda>, Cotação, Valor em BRL, Comentários, Forma de Pagamento, Comprovante (nome do arquivo). Escreva com `update_values` (USER_ENTERED): datas `dd/mm/aaaa`, números sem "R$"; números longos com apóstrofo. Leia de volta para conferir o total.

## 4. Pastas e anexos no Drive

Caminho: Negócios › Todas as Empresas › Reembolsos e empréstimos (`1rAhbA-Wipjh8GL-8h_Qir5QPHB-STrjM`) › Reembolsos (`1b6dqyw5-gxvHN0jGWkmEDff4VXyVUOaz`) › … por sócio:
- **Comprovantes** › Reembolsos (Comprovantes) › `Leticia` (`1eUF0PFx5PLMP72E4J__9dQqjztRAeXHR`) | `Shayer` (`1acybff4oTeSx3svOx1wcH-0FH5eZnjnH`) → uma pasta por contrato: `[Status] Contrato N` (status: `[Em apuração]`, `[Aguardando pagamento]`, `[Quitado]`, `[Recusado]`). Se a BU já estiver definida, acrescente: `[Em apuração] Contrato 18 - CLOE`. Se o pedido tiver mais de uma BU, cada BU vira um contrato (e uma pasta).
- **Contratos** (`14lbQaE-bjpmVX_mOult46Vj1Z7hJqANT`) › `Leticia` (`1XZV0EHJQzAGfwmwHwEArY1HXTkF44uT5`) | `Shayer` › `Termos de Reembolso` (`1jdG2RKxUBBanjy46IHEB59vAJexaRQp8`) → PDF `Contrato N - Leticia.pdf` / `Contrato N - Shayer.pdf`.

Anexos: copie (`copy_file`) cada comprovante para a pasta do contrato, nomeando na ordem da planilha: `NN - <Categoria> - <Descrição curta> (<dd.mm>).pdf` (ex.: `03 - Hotel - Madrid (12.11).pdf`). Imagens → PDF com `python3 -I .claude/skills/reembolso-sulamerica/img2pdf.py <saida.pdf> <imagem>` (no scratchpad) e `create_file` na pasta. Arquivos enviados pelo site não podem ser movidos/renomeados pelo conector: sempre copie e aponte o `anexos` do Painel para a cópia.
**Faturas:** baixe o PDF (`download_file_content`), grife as linhas do gasto (amarelo) com PyMuPDF/`pdfplumber` + anotação de destaque e suba como `NN - Fatura <cartão> <mês> (grifada).pdf`. Se não for possível grifar, avise quais linhas são.
Ao terminar, mande à Denise o link da pasta e o total por BU (ou "BU a definir").

## 5. Número do contrato

Sequencial **por pessoa**. Antes de numerar, leia a aba `Guia` da planilha oficial da pessoa e a pasta Contratos dela e use o maior número + 1 (em 03/12/2026: Shayer até 17 → próximo 18; Leticia: confira na Guia). Nunca reaproveite número de contrato recusado.

## 6. Contrato (termo de reembolso)

- Gere a partir do **modelo da Denise** (o termo mais recente da mesma pessoa em Contratos serve de referência de texto até a Denise mandar o modelo editável; quando mandar, salve-o em Contratos › <sócio> e registre aqui o id). Preencha: número, sócio, empresa (BU), referência/período, lista ou total dos gastos, valor final por extenso, data.
- Salve como Google Doc/PDF `Contrato N - <Leticia|Shayer>` na pasta de contratos da pessoa e **pare**: avise a Denise que está pronto para subir no Lexio Sign.
- No Painel, crie a linha em **Reembolsos corporativos › Contratos**: `abas/reemb-contratos/linhas/<id>` (ex.: `ctf18` Fernando, `ctl17` Leticia) com `pessoa`, `numero`, `nome` (referência), `empresa` (CS | KIND | CLOE | CGE | Seeds | Associação), `valor`, `obs`; e preencha `contrato` nos gastos vinculados (a tela avisa se a soma dos gastos diferir do valor do contrato).

## 7. Planilha oficial online

- Leticia: **Reembolsos | Leticia** `1wLIT4EwtX28UUVc8nGwKhuYTJIM5rGsHH8tHLcMqYHk`. Fernando: **Reembolsos | Shayer** `1S7y0fKPuMFt6bi7G1N-Pw-q6q9pJcbuqrpbJc6oPdCc`.
- Uma aba por pedido, ex.: `[Em apuração] Europa - Novembro/2026` (mesmo layout do modelo; prefixo de status como nas pastas). Itens iguais aos da planilha de solicitação.
- Aba `Guia`, uma linha por contrato: Ano, Data, BU, Tipo, Nº do contrato, COMENTÁRIO SHAYER (classificação), Descrição, Contrato (nome do PDF), Mês de apuração, Valor, Status, Data do pagamento. Leia as últimas linhas antes e escreva logo abaixo, sem linha em branco.

## 8. Status (manter Painel, planilha e pastas iguais)

| Momento | Painel (gastos) | Contrato no Painel | Pasta / aba / Guia |
|---|---|---|---|
| Lançado | A solicitar | – | `[Em apuração]` |
| Contrato assinado (Lexio) | **Solicitado** | criado | `[Aguardando pagamento]` |
| Pagamento recebido | Pago + `datareemb` | quitado (`quit`, `quitOk`) | `[Quitado]` + data do pagamento |
| Recusado | Negado | obs | `[Recusado]` |

Renomear pasta criada pelo conector: `update_file`. Se o Drive recusar (pasta criada à mão), avise a Denise com o link.
