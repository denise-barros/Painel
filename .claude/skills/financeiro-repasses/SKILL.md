---
name: financeiro-repasses
description: Repasses entre Fernando e Leticia (aba Repasses) e empréstimos no Financeiro do Painel. Use para registrar o fechamento mensal do Fernando e as transferências recebidas dele (ou da Serengetti/Savia), dizer quanto falta receber, lançar itens do Fernando x Leticia (o que um deve ao outro) e devoluções/abatimentos, e registrar, acompanhar ou quitar empréstimos pessoais e corporativos de Fernando e Leticia. O levantamento Fernando x Luciano (aba Repasses) fica na skill financeiro-fechamento.
---

# Repasses e empréstimos

Leia antes a skill `painel-dados`. Site: Financeiro › Repasses e empréstimos › **Repasses** e **Empréstimos**. Anexos: pasta `DRIVE_FIN.repasses` (`12oYGfdMGbnOFf7FSKNNPVDSvhmoCVDNa`) e `DRIVE_FIN.emprestimos` (`1Ssfy4z49tWtKFDBBHlYhstRtbo6luWGp`).

## 1. Fechamentos do Fernando

- `abas/rep-fech/linhas`: um por mês de competência — `mes` (`AAAA-MM`), `valor` (valor do fechamento), `obs` (composição, ex.: "4083,93 da parcela do carro"), `criado`.
- `abas/rep-transf/linhas`: cada transferência recebida — `mes` (competência que ela paga), `data`, `rem` (Fernando Shayer | SERENGETTI Chase Participações Ltda | Savia Learning Participações Ltda), `valor`, `obs`, `criado`.
- O site mostra "Falta receber do Fernando" = fechamentos − transferências (acumulado). Para responder "quanto falta", faça a mesma conta por mês e no total.
- Transferência chegou (extrato/comprovante): lance em `rep-transf` com a competência certa; se não estiver claro qual mês ela paga, pergunte.
- **A confirmar com a Denise na primeira vez** (e registrar aqui): como o valor do fechamento é calculado (se é o total da prestação de contas do Fernando do mês mais os itens "Entra no fechamento do Fernando" do Fernando x Leticia) e quando é lançado.

## 2. Fernando x Leticia

- `abas/rep-contas/linhas` (ids `enc…`): cada pendência — `lado` (Fernando deve | Leticia deve), `item`, `tipo` (Fixo | Parcelado | Avulso), `parc` (total de parcelas), `m` (`{"AAAA-MM": valor}` por mês), `status` (Devolver | Cobrança | Recusado | Devolvido), `nofech` (Sim = entra no fechamento do Fernando), `obs`, `ordem`, `criado`.
- Gasto pago por um e que é do outro (ex.: parcela de viagem no cartão da Leticia que é do Fernando): acrescente o mês/valor em `m` do item existente ou crie item novo. Confirme o lado com a Denise.
- **Vivo**: o item Vivo (`enckb0bfnt87x`, Fernando deve) recebe todo mês, **a partir de dez/2026**, **metade da Vivo da Leticia paga no mês** (até nov/2026 ficam os R$ 1.461,72 antigos, sem recalcular) (`cr095-vivo` em Contas a pagar). Regra da Denise, 14/12/2026. A mesma metade entra na linha Vivo do fechamento do Fernando (skill `financeiro-fechamento`). O valor muda de um mês para outro: recalcule todo mês, nunca repita o anterior.
- `abas/rep-dev/linhas`: devoluções — `data`, `quem` (Fernando | Leticia), `ref` (item ou "Saldo geral"), `valor`, `obs`, `anexos` (memorando assinado, comprovante) e, em abatimentos, `cob` = lista dos meses/itens quitados `[{ "m": "AAAA-MM", "v": 1250, "id": "<id do item>", "item": "<nome>" }]`. Com a devolução, passe os itens quitados a `status: "Devolvido"` (+ `devolvidoEm`).

## 3. Empréstimos

- `abas/emprestimos/linhas`: `titular` (Leticia | Fernando; vazio conta como Leticia), `destino` (Pessoal | Corporativo), `tipo` (Saída = emprestou, a receber | Entrada = recebeu, a pagar), `razao` (pessoa/empresa), `valor`, `data`, `devolvido` (total pago), `datadev`, `forma` (Pix | TED | Débito | Boleto), `juros`, `status` (Em aberto | Quitado | Não será cobrado), `obs`, `hist`, `criado`. Saldo = valor + juros − devolvido.
- `abas/emp-contratos/linhas`: contratos de empréstimo com as empresas — `pessoa`, `numero`, `nome`, `empresa` (CS, KIND, CLOE, CGE, Seeds, Associação), `valor`, `inicio`, `cond`, `parc`, `vparc`, `quit`, `obs`.
- Pagamento parcial: some em `devolvido`. Quitação: `status: "Quitado"`, `datadev`, `pagoEm` e `hist`.
- Empréstimos a **funcionários** são do DP (`dp-emp`), não daqui.
