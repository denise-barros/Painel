---
name: reembolso-sulamerica
description: Fluxo completo de reembolso médico da SulAmérica da família Shayer (Cristiana/Kiki, Carolina, Helena, Eduardo, Fernando, Leticia). Use quando pedirem para organizar anexos de um cartão de reembolso, responder protocolos da SulAmérica Concierge, lançar reembolsos na aba Reembolsos médicos do Financeiro ou na planilha SulAmérica, ou atualizar status/SR/pagamento de reembolsos.
---

# Reembolso SulAmérica

Leia antes a skill `painel-dados` (acesso ao banco, anexos no Drive, regras gerais). Esta skill faz parte do agente `financeiro`.

Como funciona o reembolso (definido pela Denise em 03/12/2026):
1. **Assim que os documentos chegam** (cartão do Painel), o Claude organiza os anexos e lança cada reembolso no Painel como **Pendente**. Assim fica registrado que há reembolso a solicitar.
2. Quando for a hora, a Denise pede um **protocolo** na central da SulAmérica (telefone/WhatsApp).
3. A SulAmérica Concierge manda um e-mail "Atendimento SulAmerica" com `Protocolo: 0062462…` e "Olá, NOME DO PACIENTE". É preciso **responder esse e-mail** com os documentos em PDF em até 2 dias úteis. O Claude deixa a resposta como **rascunho**: quem envia é a Denise.
4. Com a resposta enviada, o reembolso passa a "Em análise" no Painel e entra na planilha. Mais tarde chegam o número da SR e o pagamento.

**Regra do Fernando:** os reembolsos do Fernando (titular) só podem ser solicitados quando **não houver nenhum reembolso da Cristiana em andamento** (status Em análise), porque a Denise precisa trocar a conta bancária de recebimento no plano. Ao listar o que dá para solicitar, confira isso e avise.

## 1. Organizar os anexos

Origem: normalmente um cartão do Painel (tabela `painel_docs`, `path` = `tasks/<id>`, campo `attachments`), ex.: "Reembolsos: Sulamérica Kiki". Projeto Supabase: `itkcvvovzjjepkeblffe`.

- Leia cada anexo com `get_file_metadata` (o `contentSnippet` traz o texto/OCR) e identifique paciente, profissional, especialidade, data, valor. NF = nota fiscal; Recibo = recibo (ex.: Receita Saúde de psicólogo); Comprovante = Pix/transferência. Ligue comprovante a NF pelo valor, recebedor e data.
- Arquivos iguais (mesmo tamanho, "- Copia") são duplicatas: fica um.
- Nome: `<Paciente> - <Especialidade> - <NF | Recibo | Comprovante | Relatório médico | Pedido médico>.<ext>` (ex.: `Helena - Psiquiatria - NF.pdf`). Especialidade como área (Psiquiatria, Psicologia, Endocrinologia, Ginecologia…). Terapia: `Psicologia`. Duas NFs da mesma especialidade: acrescente o mês, ex.: `Fernando - Psicologia - NF (setembro).pdf`.
- Destino: pasta **Reembolsos médicos** `14Im_DxVWwbyafptASawDXxSsifDx3ArF` (Central Executiva › 02 Financeiro › Reembolsos). Procedimentos (ex.: DIU) vão numa subpasta própria (`Cristiana - DIU Mirena`).
- Arquivos enviados pelo site não podem ser movidos/renomeados pelo conector: use `copy_file` com o novo nome e a pasta de destino. Depois troque os `attachments` do cartão pelas cópias (`{"id":"d<fileId>","url":"https://drive.google.com/file/d/<fileId>/view","kind":"drive","drive":true,"name","size","type","at"}`), registre no `history` do cartão e avise que os originais podem ser apagados no Drive.

## 2. Lançar no Painel (Financeiro › Reembolsos médicos) — logo ao organizar

`painel_docs`, `path` = `abas/reemb-med/linhas/<id>` (ex.: `rm-2611-helena-psiq`), `col` = `abas/reemb-med/linhas`. Uma linha por documento de cobrança (consulta e terapia no mesmo protocolo = 2 linhas). Campos:
`titular` (Fernando para Cristiana e filhos; Leticia para o plano dela), `solicitante` (quem pediu: Cristiana para ela e os filhos), `paciente`, `cat` (Consultas | Exames | Procedimentos médicos | Terapias), `descr` (especialidade, ex.: "Psicologia (outubro)"), `data` (data da NF, `AAAA-MM-DD`), `nf` e `comp` (nomes dos arquivos), `valor` (número), `status` (Pendente | Em análise | Pago | Negado), `protocolo`, `sr`, `datasol`, `datareemb`, `vreemb`, `coment` (profissional, datas das sessões, nº da NF), `anexos` (mesmo formato do cartão, id sem o "d"), `hist` (`[{s:<status>, at}]` a cada mudança de status), `criado` (ms).
Ao organizar, lance com `status: "Pendente"`, `protocolo` e `sr` vazios. Os ✓ de Nota fiscal e Comprovante acompanham os anexos: ao gravar um anexo pelo banco, preencha sempre `nf` e/ou `comp` (e não deixe `nfOk`/`compOk` como false); sem isso a tela mostra –. Quando a Denise anexa pela tela, o próprio Painel lê o arquivo, dá o ✓ e renomeia no padrão (`js/leitor.js`); arquivo com nome genérico que chegue por outro caminho, leia, classifique e renomeie você. Anote em `coment` o que falta (ex.: comprovante) e, para o Fernando, a regra da conta bancária. Antes de inserir, confira se já existe linha com o mesmo paciente/NF/valor.
No cartão: troque os anexos pelas cópias renomeadas (inclua o relatório médico, se for terapia), escreva nas notas o que falta e registre no histórico.

## 3. Relatórios médicos (terapias)

Para **sessões de terapia** a SulAmérica exige relatório médico **atualizado a cada 3 meses**.
- Ficam na pasta de saúde de cada pessoa: `cad-pessoas/<id>` → `drive.sau` → subpasta `Relatórios médicos`. Nome: `<Nome> - Psiquiatria - Relatório médico (dd.mm.aaaa).pdf`.
- Atuais (Dr. Eurípedes Miguel, psiquiatra): Carolina, Helena e Fernando, de 15/10/2026 → valem até 15/01/2027.
- Antes de anexar, confira a data. Vencido ou vencendo em até 30 dias: avise a Denise e, se ainda não houver, crie uma demanda no Painel (`tasks/`, `categoryId: c-sau-reemb`, prazo ~10 dias antes do vencimento) "Solicitar novos relatórios médicos ao Dr. Eurípedes", com checklist por pessoa.
- Ao receber relatórios novos: guarde na pasta acima, atualize esta skill (datas de validade) e conclua a demanda.
- Consulta com psiquiatra também vai com o relatório. Procedimentos vão com relatório e pedido médico.

## 4. Rascunho da resposta à SulAmérica (quando houver protocolo)

- Ache os e-mails: `search_threads` com `from:relacionamentoconcierge@sulamerica.com.br newer_than:7d`; leia com `get_thread`. O paciente vem em "Olá, NOME".
- Monte os anexos em PDF: `download_file_content` salva o arquivo no disco (caminho no resultado). Converta imagens com `python3 -I .claude/skills/reembolso-sulamerica/img2pdf.py <saida.pdf> <imagem>` no scratchpad, mantendo o nome do arquivo. Anexe com referência de arquivo `sha256:<hash>:<caminho absoluto>` (`sha256sum`).
- `create_draft` com `replyToMessageId` = id da mensagem do protocolo, `to` = `relacionamentoconcierge@sulamerica.com.br`, `cc` = Keyte (copie o endereço de um e-mail anterior da Denise na mesma conversa), `includeSignature: true`, assunto `Re: Atendimento SulAmerica`. Texto (modelo da Denise):

  ```
  Olá,

  Segue solicitação de reembolso referente a <consulta com psiquiatra e sessões de terapia | consulta | colocação de DIU…> da <Nome> Shayer.

  Protocolo: <protocolo>

  Obrigada!
  ```
- Um rascunho por protocolo. Diga à Denise quais rascunhos ficaram prontos e o que faltou (ex.: relatório vencido).

## 5. Depois de enviada a resposta: Painel e planilha

No Painel, atualize as linhas Pendentes desse paciente: `status: "Em análise"` (acrescente ao `hist`), `protocolo`, `datasol` (data do envio). Depois lance na planilha:

Planilha de quem **solicitou** (o reembolso cai na conta dessa pessoa):
- Kiki (Cristiana e filhos): `1mgAt0QfoMBX2A6RZ2j75SKusJ6tLBW1zBMCfY--Tn0o`, aba `SulAmérica` — compartilhada com a Cristiana.
- Fernando: `1J5vDaIDg5IWxNS31I2BBZHLO-axLbJ1sYjZZalF2T9M`
- Leticia: `1E3WQB8UAmYMNzRtC8tS4xGvPYhzUlgbExG8w9pgDZHQ`

Leia o cabeçalho e as últimas linhas antes de escrever (colunas da Kiki: Paciente, Categoria, Descrição, Data da NF/Recibo, NF/Recibo, Valor, Comprovante de pagamento, Protocolo atendimento Concierge, Número da SR, Data da solicitação, Canal, Status, Data do reembolso, Valor do reembolso, Comprovante de reembolso, Observações). Escreva logo abaixo da última linha preenchida, sem linha em branco. Na planilha, a descrição de consulta usa o profissional ("Psiquiatra", "Endocrinologista") e a de terapia usa o mês ("Outubro"). Valor como número. **Protocolo com apóstrofo** (`'0062462…`) — senão o Sheets vira notação científica; confira lendo de volta.

## 6. Acompanhar

E-mails "encontra-se em análise" → status Em análise. Quando chegar SR, pagamento ou negativa (e-mail ou extrato), atualize Painel e planilha: `sr`, `status`, `datareemb`, `vreemb` e o comprovante do reembolso (PDF da SR, salvo na pasta Reembolsos médicos).
