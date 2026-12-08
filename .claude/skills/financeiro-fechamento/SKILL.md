---
name: financeiro-fechamento
description: Fechamento mensal dos fluxos de caixa e prestações de contas do Financeiro do Painel (Leticia, Camburi, Fernando, Luciano e Crianças/Anna e Spike). Use para lançar valores e itens do mês nas matrizes, conferir o que falta para fechar, preparar o rascunho de envio do fechamento (Fernando e Luciano até o dia 04; Leticia, Thais e Andrew mensalmente) e marcar o envio.
---

# Fechamento mensal (fluxos de caixa e prestação de contas)

Leia antes a skill `painel-dados`. Site: Financeiro › Fluxos de caixa e prestação de contas. **A partir de novembro de 2026 o fechamento é feito só pelo Painel** (`FDC_PAINEL_INI`); antes disso valem as planilhas antigas (links na aba).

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

1. **Fontes**: extratos, faturas (itens do cartão por categoria), comprovantes, Contas a pagar do mês (o que já entra sozinho), Solicitações pagas, e e-mails/arquivos que a Denise indicar. Fatura de cartão do Luciano (ex.: iFood) entra como itens da categoria, com data.
2. **Lançar** cada categoria com itens (descrição como no extrato, valor, data). Diferença pequena para bater com o extrato/planilha: item "Ajuste para bater com a planilha" (padrão já usado) e avise.
3. **Conferir**: para cada linha com valor no mês, compare com a fonte; marque `ck` só nas que você conferiu de fato. O site mostra "Conferidas X de Y".
4. **Pendências**: liste categorias recorrentes sem valor no mês (compare com os meses anteriores), contas pagas sem comprovante e valores muito diferentes da média (± 30%).
5. **Leticia**: o saldo inicial do caixa fica em `config/painel.fdcCaixa`; não altere sem a Denise pedir.

## 3. Envio

- O site exporta o Excel no layout da planilha antiga (Fernando e Luciano). O Claude prepara o **rascunho** de e-mail para quem recebe (ver tabela), com o mês, o total por grupo, o saldo (quando houver), destaques e pendências; anexa o Excel se a Denise mandar o arquivo exportado. Nunca envia.
- Para Fernando e Luciano, o prazo é o dia **04**: se for dia 01–04 e o mês anterior não estiver fechado, diga o que falta.
- Depois que a Denise disser que enviou, marque o envio em `config/painel` → `fdcEnv["<aba>|<AAAA-MM>"] = "<AAAA-MM-DD>"` (o mesmo botão de envio da tela). Leia o documento inteiro e regrave com o campo novo, sem perder `parcelasRef`, `fdcCaixa` e `asnIgn`.
- Anexos do fechamento (extratos, comprovantes) na pasta da aba (`DRIVE_FIN.<aba>`).

## 4. A definir com a Denise

Ainda não foram descritos e devem ser perguntados na primeira vez, e depois registrados aqui: de onde vêm os extratos de cada fluxo (banco/conta), o formato do e-mail de envio de cada destinatário e quem fecha o Camburi e o das Crianças (o Claude ou outra pessoa).
