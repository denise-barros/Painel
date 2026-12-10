/* =================== Boletos do e-mail administrativo → Google Drive (Apps Script) ===================
   Roda na conta administrativo@leticialyle.com (não na da Denise). A cada 15 minutos procura, na caixa de
   entrada dessa conta, e-mails de cobrança (boletos, faturas, notas fiscais) e salva os PDFs na pasta
   02 Financeiro › Pagamentos › Contas a pagar › Boletos › 00 Recebidos (a organizar), que a Denise compartilha
   com esta conta como Editor. Dali o Claude lê cada boleto, copia para Boletos/<centro de custo>/<mês do
   vencimento> e lança o valor no Painel (skill financeiro-pagamentos, seção 3).

   - Não apaga, não move e não responde e-mails. Marca a conversa com "Boleto salvo" quando salva algo
     (só para você ver no Gmail); o que evita salvar duas vezes é o nome do arquivo, que já existe na pasta.
   - E-mail de cobrança sem PDF anexo (boleto só no corpo ou com link): salva o próprio e-mail em PDF.
   - Cada arquivo leva na descrição o remetente, o assunto, a data e o link do e-mail.
   - Nunca mexe nos e-mails. Limpeza só da pasta de entrada: arquivos salvos por este script há mais de
     DIAS_LIMPEZA dias em "00 Recebidos" vão para a lixeira do Drive (recuperáveis por 30 dias). Use 0 para desligar.

   Como instalar (uma vez, logado como administrativo@leticialyle.com):
     1. script.google.com › Novo projeto › cole este código › salve com o nome "Painel - Boletos".
     2. Escolha a função "instalar" no menu de cima e clique em Executar. Autorize (Gmail e Drive).
        Ela confere o acesso à pasta, cria o marcador e liga a execução a cada 15 minutos.
     3. Para trazer o que já chegou: execute "salvarAtrasados" (últimos 60 dias). Confira a pasta e o registro de execução.
     Depois disso, "salvarBoletos" roda sozinho a cada 15 minutos olhando os e-mails dos últimos 2 dias.
   Para desligar: execute "desinstalar".
   Cópia de referência: o código que roda é o que está colado no script.google.com. */

var PASTA_ENTRADA = '13LOo-ORJZBhz66O_SzbsuM-2T63KjXiL';   // Boletos › 00 Recebidos (a organizar)
var MARCADOR = 'Boleto salvo';
var DIAS_BUSCA = 2;         // a cada execução, olha os e-mails dos últimos N dias
var DIAS_ATRASO = 60;       // salvarAtrasados: olha os últimos N dias
var DIAS_LIMPEZA = 90;      // limpeza da pasta de entrada (0 = não limpa)

/* palavras que indicam cobrança, no assunto, no corpo ou no nome do arquivo */
var SINAIS = ['boleto', 'fatura', 'cobrança', 'cobranca', 'vencimento', 'linha digitável', 'linha digitavel',
  'código de barras', 'codigo de barras', 'segunda via', '2ª via', '2a via', 'nota fiscal', 'nf-e', 'nfs-e', 'nfse',
  'danfe', 'recibo', 'mensalidade', 'condomínio', 'condominio', 'iptu', 'aluguel', 'pagamento', 'pix copia e cola'];
/* remetentes ou assuntos que nunca são cobrança (ajuste à vontade) */
var IGNORAR = ['newsletter', 'unsubscribe', 'descadastr', 'promoção', 'promocao', 'oferta'];

function instalar() {
  DriveApp.getFolderById(PASTA_ENTRADA).getName(); // falha aqui se a pasta não estiver compartilhada com esta conta
  marcador_();
  desinstalar();
  ScriptApp.newTrigger('salvarBoletos').timeBased().everyMinutes(15).create();
  Logger.log('Instalado: salvarBoletos a cada 15 minutos, gravando em "%s".', DriveApp.getFolderById(PASTA_ENTRADA).getName());
}

function desinstalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'salvarBoletos') ScriptApp.deleteTrigger(t);
  });
}

function salvarBoletos() { processa_(DIAS_BUSCA); }
function salvarAtrasados() { processa_(DIAS_ATRASO); }

function processa_(dias) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    var pasta = DriveApp.getFolderById(PASTA_ENTRADA);
    var mk = marcador_();
    var q = 'in:inbox newer_than:' + dias + 'd';
    var threads = [];
    for (var ini = 0; ini < 500; ini += 100) {
      var pg = GmailApp.search(q, ini, 100);
      threads = threads.concat(pg);
      if (pg.length < 100) break;
    }
    var desde = new Date(Date.now() - dias * 864e5);
    var salvos = 0;
    threads.forEach(function (th) {
      var algum = false;
      th.getMessages().forEach(function (m) {
        if (m.getDate() < desde) return;
        var assunto = m.getSubject() || '(sem assunto)';
        var de = m.getFrom() || '';
        var corpo = (m.getPlainBody() || '').slice(0, 20000);
        var pdfs = m.getAttachments({ includeInlineImages: false }).filter(function (a) {
          return /pdf$/i.test(a.getContentType()) || /\.pdf$/i.test(a.getName());
        });
        var texto = (assunto + ' ' + corpo + ' ' + pdfs.map(function (a) { return a.getName(); }).join(' ')).toLowerCase();
        if (IGNORAR.some(function (w) { return (assunto + ' ' + de).toLowerCase().indexOf(w) >= 0; })) return;
        if (!SINAIS.some(function (w) { return texto.indexOf(w) >= 0; })) return;
        var dia = Utilities.formatDate(m.getDate(), 'America/Sao_Paulo', 'yyyy-MM-dd');
        var quem = remetente_(de);
        var desc = 'De: ' + de + '\nAssunto: ' + assunto + '\nRecebido em: ' +
          Utilities.formatDate(m.getDate(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') +
          '\nE-mail: https://mail.google.com/mail/u/0/#all/' + m.getId();
        if (pdfs.length) {
          pdfs.forEach(function (a) {
            var nome = limpa_(dia + ' recebido - ' + quem + ' - ' + a.getName().replace(/\.pdf$/i, '')) + '.pdf';
            if (existe_(pasta, nome)) return;
            pasta.createFile(a.copyBlob().setName(nome)).setDescription(desc);
            salvos++; algum = true;
          });
        } else {
          var nome = limpa_(dia + ' recebido - ' + quem + ' - ' + assunto + ' (e-mail)') + '.pdf';
          if (!existe_(pasta, nome)) {
            var html = '<h3>' + esc_(assunto) + '</h3><p><b>De:</b> ' + esc_(de) + '<br><b>Recebido em:</b> ' +
              Utilities.formatDate(m.getDate(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + '</p><hr>' + (m.getBody() || esc_(corpo));
            var blob = Utilities.newBlob(html, 'text/html', 'email.html').getAs('application/pdf').setName(nome);
            pasta.createFile(blob).setDescription(desc);
            salvos++; algum = true;
          }
        }
      });
      if (algum) { th.addLabel(mk); Logger.log('Salvo: %s', th.getFirstMessageSubject()); }
    });
    if (DIAS_LIMPEZA > 0) limpar_(pasta);
    Logger.log('%s arquivo(s) salvo(s) de %s conversa(s) lidas.', salvos, threads.length);
  } finally {
    lock.releaseLock();
  }
}

/* só a pasta de entrada, só arquivos criados por esta conta; e-mails nunca são tocados */
function limpar_(pasta) {
  var limite = new Date(Date.now() - DIAS_LIMPEZA * 864e5);
  var eu = Session.getEffectiveUser().getEmail();
  var it = pasta.getFiles();
  while (it.hasNext()) {
    var f = it.next();
    try {
      if (f.getDateCreated() < limite && f.getOwner() && f.getOwner().getEmail() === eu) f.setTrashed(true);
    } catch (e) { /* arquivo de outra pessoa: deixa */ }
  }
}

function marcador_() {
  return GmailApp.getUserLabelByName(MARCADOR) || GmailApp.createLabel(MARCADOR);
}
function existe_(pasta, nome) {
  return pasta.getFilesByName(nome).hasNext();
}
function remetente_(de) {
  var m = String(de).match(/^\s*"?([^"<]+?)"?\s*</);
  var n = m ? m[1] : String(de).replace(/[<>]/g, '');
  return n.trim().slice(0, 40) || 'remetente';
}
function limpa_(s) {
  return String(s).replace(/[\\\/:*?"<>|\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150);
}
function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
