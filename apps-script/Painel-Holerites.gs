/* =================== Painel → holerites por e-mail (Apps Script) ===================
   Roda na conta administrativo@leticialyle.com. A cada 15 minutos procura no banco do Painel os holerites que a
   Denise LIBEROU (DP › Pagamentos › Holerites por e-mail) e manda um e-mail para cada pessoa, só com o PDF dela.
   Depois grava no Painel a data do envio e conclui a demanda "Enviar holerites…" quando todos dela saíram.

   - Nada sai sem liberação. Só trata documentos "dp-env" com situação "Liberado".
   - Modo de teste (Painel › Modelos de e-mail): enquanto estiver ligado, tudo vai só para o endereço de teste,
     com [TESTE] no assunto, e o holerite volta para "Aguardando liberação".
   - Nunca manda duas vezes por conta própria: marca "Enviando" antes de mandar. Se algo cair no meio, vira
     "Erro" pedindo para conferir a pasta Enviados, e só sai de novo se alguém reenviar no Painel.
   - Confere antes de mandar: e-mail no cadastro, um só PDF e o nome da pessoa no nome do arquivo.
   - E-mail que volta (endereço errado, caixa cheia) vira "Voltou" no Painel e aparece na Capa.
   - Os modelos de e-mail ficam no Painel. Não é preciso mexer neste código para mudar texto, mês ou endereço.

   Como instalar (uma vez):
     0. No Drive da Denise, compartilhe com administrativo@leticialyle.com, como Leitor, a pasta "Folhas de Pagamento"
        de cada funcionária (03 DP › pessoa › Folhas de Pagamento).
     1. Logado como administrativo@leticialyle.com: script.google.com › Novo projeto › cole este código ›
        salve com o nome "Painel - Holerites".
     2. Engrenagem (Configurações do projeto) › Propriedades do script › adicione:
          PAINEL_EMAIL = administrativo@leticialyle.com      PAINEL_SENHA = a senha dessa conta no Painel
     3. Escolha a função "instalar" no menu de cima e clique em Executar. Autorize (Gmail, Drive e acesso externo).
        Ela confere o login e o acesso ao banco e liga a execução a cada 15 minutos. Não manda nenhum e-mail
        que não esteja liberado.
   Para mandar na hora: execute "enviarHolerites". Para desligar: execute "desinstalar".
   Cópia de referência: o código que roda é o que está colado no script.google.com. */

var SUPA_URL = 'https://itkcvvovzjjepkeblffe.supabase.co';
var SUPA_PUBLICA = 'sb_publishable_d5abNAgZSKY4BB-HOrJGUg_4Yu8mTN1';   // pública (a mesma do site)
var CONTA = 'administrativo@leticialyle.com';
var REMETENTE = 'Administrativo | Leticia Lyle';
var DIAS_RETORNO = 7;      // por quantos dias procura e-mails que voltaram
var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
var AGUARDA = 'Aguardando liberação';

function instalar() {
  var eu = Session.getEffectiveUser().getEmail();
  if (eu !== CONTA) throw new Error('Este script precisa rodar na conta ' + CONTA + ' (você está em ' + eu + ').');
  var n = listar_('cad-pessoas').length;
  if (!n) throw new Error('O login funcionou, mas o banco voltou vazio.');
  desinstalar();
  ScriptApp.newTrigger('enviarHolerites').timeBased().everyMinutes(15).create();
  Logger.log('Instalado: enviarHolerites a cada 15 minutos (%s pessoas lidas do cadastro).', n);
}
function desinstalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'enviarHolerites') ScriptApp.deleteTrigger(t);
  });
}

function enviarHolerites() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    CAB_ = null;
    var envs = listar_('dp-env');
    envs.filter(function (d) { return d.data.status === 'Enviando' && velho_(d.data.enviandoEm, 30); }).forEach(function (d) {
      grava_(d, { status: 'Erro', aviso: 'O envio foi interrompido no meio. Confira a pasta Enviados do administrativo@ antes de reenviar.' });
    });
    var lib = envs.filter(function (d) { return d.data.status === 'Liberado'; });
    if (lib.length) {
      var cfg = ler_('config/holerites'), pessoas = {};
      listar_('cad-pessoas').forEach(function (p) { pessoas[p.path.split('/').pop()] = p.data; });
      lib.forEach(function (d) { envia_(d, cfg && cfg.data, pessoas[d.data.pessoa]); });
    }
    voltaram_(envs);
    demandas_();
  } finally {
    lock.releaseLock();
  }
}

function envia_(d, cfg, pessoa) {
  var r = d.data, preso = null, saiu = false;
  try {
    if (!cfg || typeof cfg.teste !== 'boolean' || !cfg.modelos) throw new Error('Abra "Modelos de e-mail" no Painel e salve antes do primeiro envio.');
    if (!pessoa) throw new Error('Pessoa não encontrada no cadastro.');
    var nome = String(pessoa.nome || '').trim().split(/\s+/)[0];
    var mod = cfg.modelos[modelo_(r.tipo)];
    if (!mod || !mod.assunto || !mod.corpo) throw new Error('Não há modelo de e-mail para o tipo "' + r.tipo + '".');
    var para = String((cfg.teste ? cfg.testePara : pessoa.email) || '').trim();
    if (!/^[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+$/.test(para)) throw new Error(cfg.teste ? 'Falta o endereço de teste.' : 'Sem e-mail válido no cadastro.');
    var anx = r.anexos || [];
    if (anx.length !== 1 || !anx[0].drive) throw new Error('O envio precisa ter um só PDF, guardado no Drive.');
    var arq;
    try { arq = DriveApp.getFileById(anx[0].id); arq.getName(); }
    catch (e) { throw new Error('A conta administrativo@ não tem acesso ao PDF. Compartilhe com ela a pasta "Folhas de Pagamento" da pessoa.'); }
    if (arq.isTrashed()) throw new Error('O PDF está na lixeira do Drive.');
    if (arq.getMimeType() !== 'application/pdf') throw new Error('O arquivo não é PDF.');
    if (norm_(arq.getName()).split(/[^a-z0-9]+/).indexOf(norm_(nome)) < 0) throw new Error('O nome do arquivo não traz "' + nome + '".');
    var assunto = (cfg.teste ? '[TESTE] ' : '') + preenche_(mod.assunto, nome, r);
    var corpo = preenche_(mod.corpo, nome, r), blob = arq.getBlob();

    /* reserva o envio; se alguém mexeu no documento desde a leitura (ex.: cancelou), não manda */
    preso = grava_(d, { status: 'Enviando', enviandoEm: new Date().toISOString() });
    if (!preso) return;
    var msg = GmailApp.createDraft(para, assunto, corpo, { name: REMETENTE, attachments: [blob] }).send();
    saiu = true;
    var ag = new Date();
    var ok = cfg.teste
      ? { status: AGUARDA, aviso: 'Teste enviado para ' + para + ' em ' + dia_(ag, 'dd/MM/yyyy HH:mm') + '.' }
      : { status: 'Enviado', enviadoEm: dia_(ag, 'yyyy-MM-dd'), enviadoHora: dia_(ag, 'HH:mm'), enviadoPara: para, msgId: msg.getId(), threadId: msg.getThread().getId(), aviso: '' };
    if (!grava_(preso, ok)) Logger.log('Enviado, mas o registro mudou no Painel durante o envio: %s', d.path);
    Logger.log('%s: %s', cfg.teste ? 'Teste' : 'Enviado', d.path);
  } catch (e) {
    Logger.log('Falhou %s: %s', d.path, e.message);
    /* se já saiu e só a gravação falhou, fica "Enviando" e vira "Erro" (conferir Enviados) em 30 minutos */
    if (!saiu) grava_(preso || d, { status: 'Erro', aviso: String(e.message).slice(0, 300) });
  }
}

/* avisos de "não entregue" chegam na mesma conversa do e-mail enviado */
function voltaram_(envs) {
  envs.forEach(function (d) {
    var r = d.data;
    if (r.status !== 'Enviado' || !r.threadId || velho_(r.enviadoEm + 'T12:00:00Z', DIAS_RETORNO * 1440)) return;
    try {
      var th = GmailApp.getThreadById(r.threadId);
      if (!th) return;
      var v = th.getMessages().some(function (m) {
        return /mailer-daemon|postmaster/i.test(m.getFrom()) && !/delay|atras/i.test(m.getSubject());
      });
      if (v) grava_(d, { status: 'Voltou', aviso: 'O e-mail para ' + r.enviadoPara + ' voltou. Confira o endereço no cadastro e reenvie.' });
    } catch (e) { Logger.log('Não deu para conferir o retorno de %s: %s', d.path, e.message); }
  });
}

/* marca os nomes no checklist da demanda e conclui quando todos os envios dela saíram */
function demandas_() {
  var porT = {};
  listar_('dp-env').forEach(function (d) { if (d.data.tarefa) (porT[d.data.tarefa] = porT[d.data.tarefa] || []).push(d.data); });
  Object.keys(porT).forEach(function (id) {
    var t = ler_('tasks/' + id);
    if (!t || t.data.status === 'concluido') return;
    var l = porT[id], ag = new Date().toISOString(), mudou = false;
    var saiu = function (e) { return e.status === 'Enviado'; };
    var ck = (t.data.checklist || []).map(function (c) {
      var meus = l.filter(function (e) { return e.ck === c.id; });
      if (c.done || !meus.length || !meus.every(saiu)) return c;
      mudou = true;
      return Object.assign({}, c, { done: true });
    });
    var novo = { checklist: ck };
    if (l.every(saiu) && ck.every(function (c) { return c.done; })) {
      mudou = true;
      novo.status = 'concluido'; novo.completedAt = ag;
      novo.history = (t.data.history || []).concat([{ at: ag, text: 'Concluída: holerites enviados por e-mail (administrativo@)' }]);
      novo.statusLog = (t.data.statusLog || []).concat([{ s: 'concluido', at: ag }]);
    }
    if (mudou) { novo.updatedAt = ag; grava_(t, novo, true); }
  });
}

/* ======================= texto (a mesma regra de js/02b-holerites.js: mude nos dois) ======================= */
function modelo_(t) { return !t || t === 'Salário' ? 'salario' : /^13º/.test(t) ? 'decimo' : t === 'Férias' ? 'ferias' : ''; }
function preenche_(txt, nome, r) {
  var c = String(r.competencia || '').split('-'), p = String(r.tipo || '').match(/\((.+)\)/);
  var v = { nome: nome, 'mês': (c[1] ? MESES[+c[1] - 1] : '') + '/' + (c[0] || ''), ano: c[0] || '', parcela: p ? '(' + p[1] + ')' : '' };
  v.mes = v['mês'];
  return String(txt || '').replace(/\{(nome|mês|mes|ano|parcela)\}/gi, function (_, k) { return v[k.toLowerCase()]; })
    .replace(/ +([.,;!?\n]|$)/g, '$1').replace(/ {2,}/g, ' ').trim();
}
function norm_(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
function dia_(d, f) { return Utilities.formatDate(d, 'America/Sao_Paulo', f); }
function velho_(iso, min) { return !iso || Date.now() - Date.parse(iso) > min * 60000; }

/* ======================= banco (só lê e atualiza; nunca cria nem apaga) ======================= */
var CAB_ = null;
function cab_() {
  if (CAB_) return CAB_;
  var p = PropertiesService.getScriptProperties(), email = p.getProperty('PAINEL_EMAIL'), senha = p.getProperty('PAINEL_SENHA');
  if (!email || !senha) throw new Error('Faltam as propriedades PAINEL_EMAIL e PAINEL_SENHA nas Configurações do projeto.');
  var r = UrlFetchApp.fetch(SUPA_URL + '/auth/v1/token?grant_type=password', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: SUPA_PUBLICA }, payload: JSON.stringify({ email: email, password: senha })
  });
  if (r.getResponseCode() !== 200) throw new Error('Login no Painel recusado (' + r.getResponseCode() + '). Confira PAINEL_EMAIL e PAINEL_SENHA.');
  CAB_ = { apikey: SUPA_PUBLICA, Authorization: 'Bearer ' + JSON.parse(r.getContentText()).access_token };
  return CAB_;
}
function pede_(q, o) {
  o = o || {};
  o.headers = Object.assign({ Prefer: 'return=representation' }, cab_());
  o.muteHttpExceptions = true;
  var r = UrlFetchApp.fetch(SUPA_URL + '/rest/v1/painel_docs?' + q, o);
  if (r.getResponseCode() >= 300) throw new Error('Banco do Painel: erro ' + r.getResponseCode() + '.');
  return JSON.parse(r.getContentText() || '[]');
}
function listar_(col) { return pede_('select=path,data,updated_at&order=path&limit=1000&col=eq.' + encodeURIComponent(col)); }
function ler_(path) { return pede_('select=path,data,updated_at&path=eq.' + encodeURIComponent(path))[0] || null; }
/* só grava se o documento não mudou desde a leitura; devolve o documento novo, ou null se mudou */
function grava_(d, novo, semData) {
  var data = Object.assign({}, d.data, novo);
  if (!semData) data.atualizadoEm = new Date().toISOString();
  var l = pede_('path=eq.' + encodeURIComponent(d.path) + '&updated_at=eq.' + encodeURIComponent(d.updated_at), {
    method: 'patch', contentType: 'application/json', payload: JSON.stringify({ data: data, updated_at: new Date().toISOString() })
  });
  return l[0] || null;
}
