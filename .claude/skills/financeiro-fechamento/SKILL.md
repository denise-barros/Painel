---
name: financeiro-fechamento
description: Fechamento mensal dos fluxos de caixa e prestações de contas do Financeiro do Painel (Leticia, Camburi, Fernando, Luciano e Crianças/Anna e Spike). Use para lançar valores e itens do mês nas matrizes, conferir o que falta para fechar, preparar o rascunho de envio do fechamento (Fernando e Luciano até o dia 04; Leticia, Thais e Andrew mensalmente) e marcar o envio; também o levantamento Fernando x Luciano por competência (despesas do Luciano para o reembolso de metade ao Fernando, entre os dias 5 e 10).
---

# Fechamento mensal (fluxos de caixa e prestação de contas)

Leia antes a skill `painel-dados`. Site: Financeiro › Fluxos de caixa e prestação de contas.

**Como funciona** (definido com a Denise em 09/12/2026):
- **O Painel é alimentado no dia a dia, a partir de dezembro de 2026.** Contas pagas, solicitações e gastos entram durante o mês. Assim, no fim do mês, metade do fechamento já está feita e falta só desmembrar a fatura do cartão (seção 2, passo 2).
- **A planilha continua sendo o formato de envio e de compartilhamento.**
  - Fernando e Luciano: a prestação é finalizada na planilha em Excel de cada um, que é o arquivo que a Denise envia. Novembro foi enviado assim em 07/12/2026.
  - Camburi: está em dia na planilha. Passa a ser alimentado também no Painel, e a planilha continua porque é como os envolvidos acompanham.
  - Leticia: o hábito de fechamento ainda não pegou. O objetivo é fechar dezembro de 2026 pelo Painel. Fluxos de caixa, prestações de contas e Contas a pagar só consideram **dezembro de 2026 em diante** (definido em 11/12/2026): linhas antigas sem uso podem ser apagadas, e o histórico anterior não precisa ser levado para linhas novas. Empréstimos, contratos de reembolso e repasses continuam considerando os meses anteriores. Os pagamentos do mês vêm do Contas a pagar (pagos no mês, pela data do pagamento), cada um na linha da sua categoria; médicos da Leticia vão na linha "Médicos" (os das crianças em "Médicos crianças") e a Romilda tem linha própria. Fatura de cartão entra pelo total pago na linha do cartão.
  - Crianças: ainda a definir.
- **Extratos**: a Tatiana extrai os extratos bancários, por mês ou por semana, e passa para a Denise.
- **E-mail de envio**: é tarefa da Denise. O Claude organiza as informações num **rascunho sem destinatário** (seção 3).

| aba (`abas/<aba>/linhas`) | o que é | grupos (`grupo`) | envio |
|---|---|---|---|
| `fdc-leticia` | Fluxo de caixa da Leticia (com saldo de caixa) | `rec` Recebimentos, `fix` Pagamentos fixos, `var` Pagamentos variáveis | Leticia |
| `fdc-camburi` | Fluxo de caixa do Camburi | `ent` Entradas (aportes e aluguéis), `sai` Saídas | Thais |
| `fdc-fernando` | Prestação de contas do Fernando | `fix`, `var`, `desp` | Fernando, todo dia 04 |
| `fdc-luciano` | Prestação de contas do Luciano | `fix`, `var` | Fernando, todo dia 04 |
| `fdc-criancas` | Prestação de contas da Anna e do Spike | `andrew` Pago por Andrew, `leticia` Pago por Leticia, `comp` Compartilhadas | Andrew |

## 1. Como a matriz é gravada

Uma linha por categoria e ano (ids como `f26-005`, `l26-010`): `ano`, `cat` (nome da linha), `grupo`, `ordem`, `lin` (linha na planilha antiga) e, por mês (chave `"1"`…`"12"`):
- `m` — valor do mês (número);
- `it` — itens que compõem o valor: `[{ "d": "descrição", "v": 12.34, "dt": "dd/mm/aaaa", "pc": "" }]`;
- `mf` — a fórmula com os itens, ex.: `"=1250+2864.35+254.36"` (o site usa a fórmula, quando houver, no lugar de `m`);
- `nt` — anotação livre (ex.: extrato colado);
- `ck` — `true` quando a linha do mês foi **conferida**.
Linhas com `link: "fdc-luciano"` (no Fernando) somam sozinhas a prestação do Luciano; `alias` lista outros nomes aceitos para ligar contas.

**Valores automáticos** (Fernando e Luciano): toda conta paga em Contas a pagar cujo cadastro tem `fdc` = "Fernando · <cat>" ou "Luciano · <cat>" entra sozinha na célula do mês do pagamento. Não lance de novo à mão: o valor apareceria duas vezes.

Para gravar um mês: leia a linha, troque só as chaves daquele mês em `m`, `it`, `mf` (e `nt` se for o caso) mantendo o resto, e grave condicionado ao `updated_at`. Com itens: `m` = soma, `mf` = `"="` + valores unidos por `+`/`-`, `it` = a lista. Valor único: `m` = valor, `mf` e `it` do mês = `null`.

## 2. Fechar um mês

1. **Fontes**:
   - extratos da Tatiana;
   - comprovantes;
   - Contas a pagar do mês (o que já entra sozinho);
   - Solicitações pagas;
   - e-mails e arquivos que a Denise indicar.
2. **Fatura do cartão no fechamento: regra diferente.**
   - A fatura é desmembrada **linha por linha**: cada gasto vira um item na categoria certa, com data e descrição como na fatura.
   - Isso é feito **no dia em que a fatura fecha**, que costuma ser o dia 4.
   - A fatura entra no fechamento do **mês dos gastos**, não no mês de vencimento. Exemplo: a fatura de dezembro de 2026 do C6 do Fernando fechou no início de dezembro e traz os gastos de novembro, então entra no fechamento de **novembro** do Fernando, embora seja competência de dezembro.
   - Fatura de cartão do Luciano (ex.: iFood) segue a mesma regra.
3. **Lançar** cada categoria com itens (descrição como no extrato, valor, data). Diferença pequena para bater com o extrato/planilha: item "Ajuste para bater com a planilha" (padrão já usado) e avise.
4. **Conferir**: para cada linha com valor no mês, compare com a fonte; marque `ck` só nas que você conferiu de fato. O site mostra "Conferidas X de Y".
5. **Pendências**: liste categorias recorrentes sem valor no mês (compare com os meses anteriores), contas pagas sem comprovante e valores muito diferentes da média (± 30%).
6. **Vivo do Fernando = metade da Vivo da Leticia, a partir de dez/2026** (regra da Denise, 14/12/2026; meses anteriores não entram). A Vivo da Leticia (`cr095-vivo`, débito automático no dia 1º) é dividida com o Fernando. Todo mês, a linha Vivo da prestação de contas do Fernando recebe **metade do valor pago naquele mês** (`m` = metade, fórmula `=<valor>/2` em `mf` e **um único item** em `it` com `v` = a metade, ex.: `{"dt":"01/12/2026","d":"Vivo · metade da conta da Leticia","v":1254.95}`, e a nota `nt` no mesmo formato. Não escreva o valor cheio da conta na nota: o site lê os valores da nota como lançamentos e acusa "!" de soma diferente). A mesma metade entra também nos repasses do Fernando para a Leticia (Repasses › Fernando x Leticia, item Vivo `enckb0bfnt87x`, mês em `m`). O valor da Vivo muda nos próximos meses: nunca copie o do mês anterior; use sempre o pago no mês.
7. **Leticia**: o saldo inicial do caixa fica em `config/painel.fdcCaixa`; não altere sem a Denise pedir.

## 3. Envio

- **Fernando e Luciano**: o envio é a planilha em Excel de cada um. O site exporta o Excel no layout da planilha. A Denise finaliza e envia: o conector do Drive não edita os arquivos em Excel dela.
- **Rascunho do e-mail**: o Claude cria o rascunho (`create_draft`) **sem destinatário**, só com assunto e texto. Quem envia é a Denise. Modelo: o e-mail "Fechamento de gastos de novembro" de 07/12/2026, com:
  - total do mês;
  - destaques (13º, consultas, passagens, parcelas grandes, juros);
  - links das planilhas do Fernando e do Luciano;
  - saldo pendente dos meses anteriores;
  - outras devoluções pendentes, com o total;
  - pagamentos pendentes.

  Os saldos, as devoluções e os pagamentos pendentes vêm da aba Repasses (skill `financeiro-repasses`), para não digitar duas vezes.
- Para Fernando e Luciano, o prazo é o dia **04**. Se cair num dia sem pagamento possível (ex.: sexta, com pagamento só na segunda), o envio pode ir no dia útil seguinte. Se for dia 01 a 04 e o mês anterior não estiver fechado, diga o que falta.
- Depois que a Denise disser que enviou, marque o envio em `config/painel` → `fdcEnv["<aba>|<AAAA-MM>"] = "<AAAA-MM-DD>"` (o mesmo botão de envio da tela). Leia o documento inteiro e regrave com o campo novo, sem perder `parcelasRef`, `fdcCaixa` e `asnIgn`.
- Anexos do fechamento (extratos, comprovantes) na pasta da aba (`DRIVE_FIN.<aba>`).

## 4. Levantamento Fernando x Luciano (por competência)

É outra prestação de contas, separada do fechamento do Luciano. O Luciano é tutelado pelo Fernando e tem uma conta que só pode ser movimentada com justificativa. Todo mês a Denise manda ao Fernando um e-mail com as despesas do Luciano **por competência**, com um PDF de boletos e comprovantes. O Luciano reembolsa ao Fernando **metade** do total, e o e-mail é a comprovação jurídica dessa transferência. Por isso, trate o levantamento como um documento de prova, e não como um controle interno. Regra definida pelo Fernando em 28/09/2026: "some tudo o que ele pagou via a conta da Leticia, e divida ao meio".

**Quando:** logo depois dos pagamentos do mês, **entre o dia 5 e o dia 10**. Exemplo: a competência novembro é feita no começo de dezembro.

**Onde fica no Painel:** Repasses › Fernando x Luciano.
- `abas/rep-luc/linhas/<id>`: uma linha por comprovante, com os campos:
  - `mes` (competência AAAA-MM);
  - `item`;
  - `valor`;
  - `pago` (data do pagamento);
  - `comp` (`Sim`/`Não`: boleto e comprovante já estão no PDF);
  - `ordem`;
  - `obs`.

  O id segue o padrão `rl-<AAMM>-<item-slug>`.
- `abas/rep-luc-env/linhas/rle-<AAMM>`: a situação da competência, com os campos:
  - `status`: Em preparação → Enviado → Aprovado → Transferido;
  - `envio`;
  - `aprov` (data do ok do Fernando);
  - `transf`;
  - `vtransf`;
  - `informado` (o valor que foi no e-mail, se diferente);
  - `obs`;
  - `anexos`: o e-mail salvo e o PDF.
- A tela tem uma linha por competência (definida em 09/12/2026), com as colunas Total das despesas, Metade a reembolsar, Comprovantes no PDF (por exemplo, 9 de 15) e as etapas Enviado ao Fernando, Ok do Fernando e Transferido. As etapas são marcadas com um ✓ clicável que grava a data. Clicar no mês abre embaixo as despesas (Descrição, Valor, Data do pagamento e Comprovante no PDF, com ✓ clicável) e os botões "+ Despesa", "Texto do e-mail" e "Ficha da competência". Os anos anteriores ficam recolhidos numa linha. "+ Nova competência" cria a linha de situação e as despesas de sempre em branco, e a parcela do celular avança sozinha.

**Regra de competência** (revista com a Denise em 11/12/2026): vale a competência que o documento mostra, e não o mês do pagamento.
- **Salários, extras, adiantamento (o vale do dia 20), vale-transporte, acompanhante terapêutico, professora e encargos (DAE):** entram no mês trabalhado. Exemplo: o salário pago em 05/12 entra na competência novembro. O fechamento mensal, ao contrário, usa o mês do pagamento.
- **Aluguel e condomínio** (boleto da Rangel): a competência é o mês anterior ao vencimento. Exemplo: o boleto que vence em 10/12, mesmo pago em 08/12, é da competência novembro.
- **Enel, Comgás e Claro (contas de consumo):** vale a competência impressa na conta. Se a conta diz novembro, é novembro; se diz dezembro, é dezembro. Leia sempre o campo "Mês Referência"/"Competência" no PDF antes de lançar. A Claro cobra o mês já usado, com vencimento no dia 10 do mês seguinte. Exemplo: a Claro com "Mês Referência Novembro/2026", que venceu em 10/12 e foi paga em 08/12, é da competência novembro.
- **Cartão (alimentação e itens de higiene pessoal, e o celular):** os gastos de cartão do Luciano são só os do **cartão da Neiva** (subcartão na fatura da Leticia), da fatura do mês seguinte. Exemplo: gastos de novembro, fatura que vence em dezembro, entram na competência novembro. A parcela do celular do Luciano está nessa mesma fatura, provavelmente num cartão da Leticia, e segue a mesma regra.
- **13º salário:** cada parcela entra na competência em que é paga (a 1ª parcela, paga em novembro, entra em novembro), uma linha por funcionária e por parcela.
- **Encargos (DAE):** se a guia ainda não foi paga quando o levantamento é montado, a linha entra com o valor e a guia, sem comprovante.
- **Não entram:** o condomínio do imóvel antigo (Auxiliadora Predial). O bolo de novembro/2026 ficou de fora por enquanto.
- **Cuidados pessoais, Outros e remédios:** entram no mês da despesa. Em "Outros", a descrição vai entre parênteses, por exemplo "Outros (jogo de copos)".

**Linhas, sempre nesta ordem e uma por comprovante:**
1. Claro
2. Enel
3. Salário Neiva
4. Extras Neiva
5. Adiantamento Neiva
6. Vale-transporte Neiva
7. Salário Nilce
8. Extras Nilce
9. Acompanhante Terapêutico - Artur
10. Professora de inglês - Margarete
11. Comgás
12. Aluguel e condomínio
13. Cuidados pessoais
14. Outros (…)
15. Celular - parcela N/21
16. Alimentação e itens de higiene pessoal
17. Encargos Neiva e Nilce

Extras e adiantamento ficam em linhas separadas porque os comprovantes são separados. Os extras são diárias de domingos, feriados e cobertura de atestado. Linha sem comprovante não entra; deixe pendente e avise. O mesmo pagamento nunca entra em duas competências: confira as linhas já lançadas nos meses vizinhos.

**Competência agosto/2026 (antes da regra):** foi o e-mail "Levantamento de despesas do Luciano + dados bancários" de 25/09/2026. O Luciano reembolsou o **valor integral**, sem dividir ao meio, na TEF de 30/09/2026 (R$ 93.275,80 = R$ 28.473,38 de despesas + R$ 64.802,42 do inventário). Na ficha da competência (`rle-2608`), o campo `reemb` = "Valor integral" faz a tela usar o total em vez da metade. O padrão continua "Metade" (campo vazio). O vale, o VT e o remédio de setembro que entraram nesse e-mail ficaram na competência agosto, para não serem cobrados de novo.

**Metade:** divisão correta, arredondando o centavo. Exemplo: R$ 32.063,11 → R$ 16.031,56. Em setembro/2026 o e-mail saiu com R$ 16.031,55; isso está registrado em `informado`.

**PDF de comprovantes:**
- Para cada linha, na ordem da tabela, vai o documento (boleto, fatura, holerite ou guia) seguido do comprovante de pagamento. Pode haver exceções. Por exemplo: uma linha só com o comprovante do Pix, ou a fatura do cartão com as páginas da Neiva.
- Nome do arquivo: `Levantamento_Luciano_<Mês>_<AAAA>.pdf`.
- Os comprovantes vêm de "Comprovantes Luciano" no Drive (pastas por mês, alimentadas pelo administrativo) e dos boletos em Contas a pagar.

**E-mail:** é um rascunho **sem destinatário**. A Denise só endereça ao Fernando quando finaliza, para não correr o risco de enviar sem querer durante a revisão.
- Assunto: `Despesas Luciano - Competência <Mês> de <AAAA>`.
- Corpo:
  1. "Oi, Shayer!"
  2. "Segue levantamento das despesas do Luciano referente a competência <mês>:"
  3. A tabela Descrição | Valor, com o Total.
  4. "Considerando a metade destas despesas, o valor a ser reembolsado referente à competência <mês> é R$<metade>."
- O PDF vai em anexo.

**Histórico no Drive:** Repasses › Fernando x Luciano › `<Mês AAAA>`, pasta `1iZ_tZu54PqFaERGX9Bt7p1sHkO8slg8j`. Lá ficam o PDF de comprovantes e o e-mail enviado, salvo em PDF com as respostas do Fernando e nomeado `E-mail - <assunto>.pdf`. Os levantamentos anteriores à regra estão na subpasta "Antes da regra da competência (25-09-2026)". Grave os dois arquivos como `anexos` da linha `rle-<AAMM>` e atualize `status`, `envio`, `aprov`, `transf` e `vtransf` conforme a Denise contar. Depois do ok, o Fernando costuma pedir para avisar a Leticia, que faz a transferência com o Luciano.

## 5. A definir com a Denise

Pergunte na primeira vez que aparecer e registre aqui:
- de quais bancos e contas vêm os extratos de cada fluxo;
- o formato do e-mail para a Leticia, a Thais (Camburi) e o Andrew (Crianças);
- quem fecha o fluxo das Crianças.
