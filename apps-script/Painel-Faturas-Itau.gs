/* =================== Faturas do Itaú (e-mail da Leticia) → Google Drive (Apps Script) ===================
   Roda na conta leticia@leticialyle.com (não na da Denise). A cada 30 minutos procura, na caixa dessa conta,
   os e-mails de fatura do Itaú (The One, LATAM e Personnalité, enviados por faturadigital@itaupersonnalite.com.br)
   e salva o PDF anexo na pasta do mês em 02 Financeiro › Cartões e assinaturas › Cartões de crédito › <Mês AAAA> (ex.: "Dezembro 2026"),
   criando a pasta do mês se ainda não existir. Dali o Claude abre a fatura, grava a cópia sem senha com o nome
   Fatura_<Cartão>_<Mês>_<Ano>.pdf e lança o resumo no Painel (skill financeiro-cartoes, seção "Faturas").

   - O PDF do Itaú vem com senha e o Apps Script não consegue tirá-la: o arquivo é salvo como
     "Fatura_<Cartão>_<Mês>_<Ano> - com senha.pdf". O nome sem o sufixo fica reservado para a cópia sem senha.
   - O mês é o do vencimento (lido no corpo do e-mail ou no assunto); se não achar, usa o mês em que o e-mail chegou.
   - O cartão é reconhecido pelo assunto, pelo corpo e pelo nome do anexo: "Personnalité The One" → The One,
     "LATAM Pass" → LATAM, "The Essentials" → Personnalité.
     Se não reconhecer, salva como "Itaú" e o Claude identifica ao abrir.
   - Não apaga, não move, não encaminha e não responde e-mails. Marca a conversa com "Fatura salva no Drive"
     (só para você ver no Gmail); o que evita salvar duas vezes é o nome do arquivo, que já existe na pasta.
   - Cada arquivo leva na descrição o remetente, o assunto, a data, o vencimento lido e o link do e-mail.

   Antes de instalar: a Denise compartilha a pasta 02 Financeiro › Cartões e assinaturas › Cartões de crédito com leticia@leticialyle.com
   como Editor.

   Como instalar (uma vez, logado como leticia@leticialyle.com):
     1. script.google.com › Novo projeto › cole este código › salve com o nome "Painel - Faturas Itaú".
     2. Escolha a função "instalar" no menu de cima e clique em Executar. Autorize (Gmail e Drive).
        Ela confere o acesso à pasta, cria o marcador e liga a execução a cada 30 minutos.
     3. Para trazer as faturas que já chegaram: execute "salvarAtrasadas" (últimos 60 dias).
        Confira a pasta e o registro de execução.
     Depois disso, "salvarFaturas" roda sozinho a cada 30 minutos olhando os e-mails dos últimos 3 dias.
   Para desligar: execute "desinstalar".
   Cópia de referência: o código que roda é o que está colado no script.google.com. */

var PASTA_CARTOES = '17Vjh2tzFVVdZq6HAUkWZHdSiTTtJO323';   // 02 Financeiro › Cartões e assinaturas › Cartões de crédito
var REMETENTES = ['faturadigital@itaupersonnalite.com.br', 'itau.com.br', 'itaupersonnalite.com.br'];
var MARCADOR = 'Fatura salva no Drive';
var DIAS_BUSCA = 3;        // a cada execução, olha os e-mails dos últimos N dias
var DIAS_ATRASO = 60;      // salvarAtrasadas: olha os últimos N dias
var MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

function instalar() {
  DriveApp.getFolderById(PASTA_CARTOES).getName(); // falha aqui se a pasta não estiver compartilhada com esta conta
  marcador_();
  desinstalar();
  ScriptApp.newTrigger('salvarFaturas').timeBased().everyMinutes(30).create();
  Logger.log('Instalado: salvarFaturas a cada 30 minutos, gravando em "%s".', DriveApp.getFolderById(PASTA_CARTOES).getName());
}

function desinstalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'salvarFaturas') ScriptApp.deleteTrigger(t);
  });
}

function salvarFaturas() { processa_(DIAS_BUSCA); }
function salvarAtrasadas() { processa_(DIAS_ATRASO); }

function processa_(dias) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    var raiz = DriveApp.getFolderById(PASTA_CARTOES);
    var mk = marcador_();
    var q = '(' + REMETENTES.map(function (r) { return 'from:' + r; }).join(' OR ') + ') has:attachment newer_than:' + dias + 'd';
    var threads = GmailApp.search(q, 0, 100);
    var desde = new Date(Date.now() - dias * 864e5);
    var salvos = 0;
    threads.forEach(function (th) {
      var algum = false;
      th.getMessages().forEach(function (m) {
        if (m.getDate() < desde) return;
        var de = m.getFrom() || '';
        if (!REMETENTES.some(function (r) { return de.toLowerCase().indexOf(r) >= 0; })) return;
        var assunto = m.getSubject() || '(sem assunto)';
        var corpo = (m.getPlainBody() || '').slice(0, 20000);
        var pdfs = m.getAttachments({ includeInlineImages: false }).filter(function (a) {
          return /pdf$/i.test(a.getContentType()) || /\.pdf$/i.test(a.getName());
        });
        if (!pdfs.length) return;
        var texto = assunto + ' ' + corpo + ' ' + pdfs.map(function (a) { return a.getName(); }).join(' ');
        if (!/fatura/i.test(texto)) return;
        var cartao = cartao_(texto);
        var venc = vencimento_(assunto + ' ' + corpo, m.getDate());
        var mesNome = MESES[venc.mes - 1];
        var pasta = pastaMes_(raiz, mesNome + ' ' + venc.ano);
        var desc = 'De: ' + de + '\nAssunto: ' + assunto + '\nRecebido em: ' +
          Utilities.formatDate(m.getDate(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') +
          '\nVencimento lido: ' + (venc.lido || '(não encontrado; mês do e-mail)') +
          '\nE-mail: https://mail.google.com/mail/u/0/#all/' + m.getId() +
          '\nSalvo pelo script "Painel - Faturas Itaú". PDF com senha: o Claude grava a cópia sem senha.';
        pdfs.forEach(function (a, i) {
          var base = 'Fatura_' + cartao + '_' + mesNome + '_' + venc.ano + (pdfs.length > 1 ? ' (' + (i + 1) + ')' : '');
          var nome = base + ' - com senha.pdf';
          if (existe_(pasta, nome) || existe_(pasta, base + '.pdf')) return;
          pasta.createFile(a.copyBlob().setName(nome)).setDescription(desc);
          salvos++; algum = true;
          Logger.log('Salvo: %s em %s', nome, pasta.getName());
        });
      });
      if (algum) th.addLabel(mk);
    });
    Logger.log('%s fatura(s) salva(s) de %s conversa(s) lidas.', salvos, threads.length);
  } finally {
    lock.releaseLock();
  }
}

/* Como os cartões aparecem nos e-mails do Itaú (Denise, 09/12/2026):
   "Personnalité The One" → The One; "LATAM Pass" → LATAM; "The Essentials" → Personnalité (o cartão Personnalité do Painel).
   The One e The Essentials antes de Personnalité, porque os e-mails desses dois também citam o Personnalité. */
function cartao_(t) {
  var n = String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/the\s*one/.test(n)) return 'The One';
  if (/latam/.test(n)) return 'LATAM';
  if (/essentials?/.test(n)) return 'Personnalité';
  if (/personnalite/.test(n)) return 'Personnalité';
  return 'Itaú';
}

/* procura "vencimento ... dd/mm/aaaa" (ou dd/mm) no texto; senão usa o mês do e-mail */
function vencimento_(t, recebido) {
  var m = String(t).match(/venc[a-zçãí]*[^0-9]{0,40}(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?/i);
  if (m) {
    var mes = +m[2], ano = m[3] ? +m[3] : recebido.getFullYear();
    if (ano < 100) ano += 2000;
    if (!m[3] && mes < recebido.getMonth() + 1 - 6) ano++; // virada de ano: e-mail em dezembro, vencimento em janeiro
    if (mes >= 1 && mes <= 12) return { mes: mes, ano: ano, lido: m[0].replace(/\s+/g, ' ').slice(0, 80) };
  }
  return { mes: recebido.getMonth() + 1, ano: recebido.getFullYear(), lido: '' };
}

function pastaMes_(raiz, nome) {
  var it = raiz.getFoldersByName(nome);
  return it.hasNext() ? it.next() : raiz.createFolder(nome);
}
function marcador_() {
  return GmailApp.getUserLabelByName(MARCADOR) || GmailApp.createLabel(MARCADOR);
}
function existe_(pasta, nome) {
  return pasta.getFilesByName(nome).hasNext();
}
