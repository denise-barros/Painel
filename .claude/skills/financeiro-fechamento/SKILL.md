---
name: financeiro-fechamento
description: Fechamento mensal dos fluxos de caixa e prestações de contas do Financeiro do Painel (Leticia, Camburi, Fernando, Luciano e Crianças/Anna e Spike). Use para lançar valores e itens do mês nas matrizes, conferir o que falta para fechar, preparar o rascunho de envio do fechamento (Fernando e Luciano até o dia 04; Leticia, Thais e Andrew mensalmente) e marcar o envio.
---

# Fechamento mensal (fluxos de caixa e prestação de contas)

Leia antes a skill `painel-dados`. Site: Financeiro › Fluxos de caixa e prestação de contas.

**Como funciona** (definido com a Denise em 09/12/2026):
- **O Painel é alimentado no dia a dia, a partir de dezembro de 2026.** Contas pagas, solicitações e gastos entram durante o mês. Assim, no fim do mês, metade do fechamento já está feita e falta só desmembrar a fatura do cartão (seção 2, passo 2).
- **A planilha continua sendo o formato de envio e de compartilhamento.**
  - Fernando e Luciano: a prestação é finalizada na planilha em Excel de cada um, que é o arquivo que a Denise envia. Novembro foi enviado assim em 07/12/2026.
  - Camburi: está em dia na planilha. Passa a ser alimentado também no Painel, e a planilha continua porque é como os envolvidos acompanham.
  - Leticia: o hábito de fechamento ainda não pegou. O objetivo é fechar dezembro de 2026 pelo Painel.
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
6. **Leticia**: o saldo inicial do caixa fica em `config/painel.fdcCaixa`; não altere sem a Denise pedir.

## 3. Envio

- **Fernando e Luciano**: o envio é a planilha em Excel de cada um. O site exporta o Excel no layout da planilha. A Denise finaliza e envia: o conector do Drive não edita os arquivos em Excel dela.
- **Rascunho do e-mail**: o Claude cria o rascunho (`create_draft`) **sem destinatário**, só com assunto e texto. Quem envia é a Denise. Modelo: o e-mail "Fechamento de gastos de novembro" de 07/12/2026, com:
  - total do mês;
  - destaques (13º, consultas, passagens, parcelas grandes, juros);
  - links das planilhas do Fernando e do Luciano;
  - saldo pendente dos meses anteriores;
  - outras devoluções pendentes, com o total;
  - pagamentos pendentes.

  Os saldos, as devoluções e os pagamentos pendentes vêm da aba Repasses (skill `financeiro-socios`), para não digitar duas vezes.
- Para Fernando e Luciano, o prazo é o dia **04**. Se cair num dia sem pagamento possível (ex.: sexta, com pagamento só na segunda), o envio pode ir no dia útil seguinte. Se for dia 01 a 04 e o mês anterior não estiver fechado, diga o que falta.
- Depois que a Denise disser que enviou, marque o envio em `config/painel` → `fdcEnv["<aba>|<AAAA-MM>"] = "<AAAA-MM-DD>"` (o mesmo botão de envio da tela). Leia o documento inteiro e regrave com o campo novo, sem perder `parcelasRef`, `fdcCaixa` e `asnIgn`.
- Anexos do fechamento (extratos, comprovantes) na pasta da aba (`DRIVE_FIN.<aba>`).

## 4. A definir com a Denise

Pergunte na primeira vez que aparecer e registre aqui:
- de quais bancos e contas vêm os extratos de cada fluxo;
- o formato do e-mail para a Leticia, a Thais (Camburi) e o Andrew (Crianças);
- quem fecha o fluxo das Crianças.
