---
name: financeiro-pagamentos
description: Contas a pagar, Cadastro de contas e Solicitações de pagamento do Financeiro do Painel. Use para dizer o que vence (hoje, na semana, no mês), marcar contas como pagas com comprovante, lançar valores do mês, cadastrar ou encerrar uma conta, lançar conta sob demanda, e registrar ou acompanhar uma solicitação de pagamento (recebida → pronta para pagar → paga → reembolso).
---

# Pagamentos

Leia antes a skill `painel-dados` (acesso ao banco, anexos, regras). Abas no site: Financeiro › Pagamentos › **Contas a pagar** e **Solicitações de pagamento**; o cadastro fica em **Cadastro de contas**.

## 1. Como as três abas se ligam

- **Cadastro de contas** (`abas/cronograma/linhas`, ids `crNNN-<slug>`): tudo o que existe. Campos: `despesa`, `quem` (centro de custo: Leticia, Fernando, Luciano, Camburi, Crianças, Mindset, Mistaria, Serengetti, Camino School, Mauá, Todos), `endereco`, `venc` (dia), `period` (Mensal, Semanal, Bimestral, Trimestral, Semestral, Anual, Única), `tipo` (Fixa, Sob demanda, Parcelado, Só controle, Fatura de cartão), `forma` (Pix, Boleto, Débito automático, Cartão de crédito, Transferência), `medio` (valor médio), `fdc` (linha da prestação de contas, ex.: "Luciano · Terapeuta (Artur)"), `reemb` ("Sim" = entra em reembolsos médicos) + `titplano`, `paciente`, `esp`, `criancas`, `acesso`, `chave` (dados bancários/Pix), `obs`, `encerra` (último mês, `AAAA-MM`).
- **Contas a pagar** (`abas/contas/linhas`): o check do mês, a partir de nov/2026. Uma linha por conta × mês × dia, id `<id da conta>_<AAAA-MM>_<dia>` (ex.: `cr046-condominio_2026-11_5`). Campos: `cr`, `mes`, `dia`, `valor`, `pago` (true/false), `pagoEm` (ISO), `comp` (true = comprovante conferido). As contas Fixas/Parceladas/Fatura entram sozinhas no mês (o site calcula pelo cadastro); a linha no banco só existe depois que alguém lança valor ou marca pago. **Sob demanda** só aparece quando lançada: linha com `extra: true`, `quem`, `desc`, `forma`, `valor`. Só controle não entra.
- **Solicitações de pagamento** (`abas/solicitacoes/linhas`): pagamentos fora do cadastro. Também aparecem em Contas a pagar no mês do vencimento (ou do pedido).

## 2. "O que vence?"

1. Leia o cadastro, as linhas de `contas` do mês e as solicitações não canceladas.
2. Contas do mês = cadastro com `despesa`, tipo diferente de Só controle e Sob demanda, ainda não encerrado (`encerra` ≥ mês) e devido no mês pela periodicidade (Mensal ou sem `mesref`: todo mês; Única: só no `mesref`; Bimestral/Trimestral/Semestral/Anual: a cada 2/3/6/12 meses contando do `mesref`; regra `cronoDue` em `js/14b-financas.js`); dia = `venc` (limitado ao último dia do mês; Semanal = toda terça, ou o dia da semana em `semana`). Some as sob demanda (`extra`) e as solicitações.
3. Para cada uma, diga: dia, descrição, centro de custo, forma, valor (o lançado, ou "≈ médio" se ainda não houver), pago ou não, e, se estiver pago, se falta o comprovante. Destaque vencidas não pagas.
4. Em boleto/Pix, traga o que estiver em `chave`, `acesso` e `obs` (ex.: "envia valor por WhatsApp no dia 05").

## 3. Marcar como paga

- Grave na linha `contas` do mês (crie se não existir): `pago: true`, `pagoEm` (ISO de agora ou da data do comprovante), `valor` (o do comprovante; se não houver, o médio).
- Comprovante: suba na pasta de Contas a pagar (`DRIVE_FIN.cronograma`), no padrão de nome dos arquivos de lá, e marque `comp: true` só depois de conferir valor e favorecido.
- **Efeito que o site faz sozinho e você precisa repetir**: se a conta tem `reemb: "Sim"`, crie em Reembolsos médicos a linha `abas/reemb-med/linhas/cp-<id da linha de contas>` com `titular` = `titplano` (ou Leticia/Fernando pelo `quem`), `solicitante` = o mesmo, `paciente` (do cadastro ou `quem`), `cat: "Consultas"`, `descr` = `esp` ou a despesa, `data` = hoje, `valor`, `status: "Pendente"`, `coment: "Lançado pelo Contas a pagar: <despesa> (<mês>). Falta a nota fiscal."`, `origem: "contas:<id>"`. Depois o fluxo segue pela skill `reembolso-sulamerica`.
- Se a conta tem `fdc`, o valor pago entra sozinho na prestação de contas (skill `financeiro-fechamento`): não lance de novo na matriz.

## 4. Cadastrar, mudar ou encerrar uma conta

- Nova conta: confirme com a Denise `despesa`, `quem`, `venc`, `period`, `tipo`, `forma` e, se houver, `medio`, `fdc`, `chave`. Id = próximo número `crNNN` + slug da despesa.
- Mudança de valor fixo: atualize `medio` (e anote em `obs` a partir de quando).
- Encerrar (fim de contrato, última parcela): grave `encerra` com o último mês. Não exclua a linha: ela vai para a subaba Encerradas.

## 5. Solicitações de pagamento

Campos: `data` (pedido), `solic` (quem pediu), `cat` (Médicos, Terapeutas, Prestadores de serviços, Funcionários, Casa, Compras, Viagens, Escola, Devolução, Outros), `descr`, `fav` (favorecido), `valor`, `forma` (PIX, Boleto, Transferência, Cartão de crédito, Dinheiro), `nf` (documento de cobrança: NF, boleto ou chave Pix), `venc`, `pagador` (Leticia | Shayer), `aprovacao` (Aguardando | Aprovada), `status` (Pendente | Pago | Cancelado), `dtpg`, `comp`, `reemb` (N/A | SulAmérica | Camino School), `paciente`, `obs`, `anexos`, `hist`, `criado`. Ids: aleatórios de 16 letras/números minúsculos (padrão do site).

Etapas que o site mostra:
1. **Recebida (faltam dados)**: falta valor, favorecido, documento ou aprovação.
2. **Pronta para pagar**: tudo preenchido e `aprovacao: "Aprovada"`. Nunca marque Aprovada sem a Denise dizer que o pagador aprovou.
3. **Paga**: `status: "Pago"`, `dtpg`, comprovante (`comp`/anexo). Anexos na pasta `DRIVE_FIN.solicitacoes`.
4. **Reembolso** (se `reemb` ≠ N/A): crie a linha em Reembolsos médicos (SulAmérica) ou corporativos (Camino School) e grave na solicitação `reembId` e `reembTab`. Siga a skill do reembolso.

Ao receber um pedido por e-mail ou cartão da Operação, crie a solicitação com o que houver e diga o que falta para ficar pronta.
