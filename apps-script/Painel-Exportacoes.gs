/* =================== Painel → planilhas do Drive, todo dia (Apps Script) ===================
   Roda na conta da Denise. Uma vez por dia (entre 5h e 6h) lê o banco do Painel (Supabase) e atualiza,
   no Google Drive, uma planilha por tema, na pasta do próprio tema: Contas a pagar do mês, Cartões do mês,
   Assinaturas, Solicitações, Reembolsos, Repasses, Empréstimos, Pontos, Demandas da Operação, DP,
   Facilities, Saúde, Negócios, Conselhos, Eventos, Família, Viagens, Hotéis e Cadastros.
   Serve de cópia de trabalho: se o site, o GitHub ou o Claude ficarem fora do ar, as planilhas do dia
   anterior estão no Drive, organizadas como na tela.

   - Só LÊ o banco. Nunca grava, muda ou apaga nada no Painel.
   - Atualiza as planilhas NO LUGAR: o link de cada uma não muda. Planilhas que ainda não existem são
     criadas na pasta do tema. Só as abas listadas no catálogo são reescritas; outras abas que você
     criar na mesma planilha ficam intocadas.
   - Planilhas do mês (Contas a pagar e Cartões): o mês corrente é reescrito todo dia; o mês anterior de
     Contas a pagar continua sendo atualizado até o dia 10 (pagamentos atrasados); depois disso fica parado.
   - Senhas, logins e "onde está a senha" nunca vão para planilha.
   - Cada execução grava uma linha por planilha em "Registro das exportações do Painel" (pasta 11 Relatórios)
     e, se alguma planilha falhar, manda um e-mail para você mesma.

   O QUE VAI EM CADA PLANILHA vem do arquivo exportacoes.json do site (gerado por tools/gerar-exportacoes.js
   a partir das colunas das telas). Se o site estiver fora do ar, o script usa a última cópia que leu e,
   na falta dela, a cópia de reserva no fim deste arquivo.

   Como instalar (uma vez, logada como denise.barros@caminoschool.com.br):
     1. script.google.com › Novo projeto › cole este código › salve com o nome "Painel - Exportações".
     2. Engrenagem (Configurações do projeto) › Propriedades do script › Adicionar propriedade:
          SUPABASE_KEY = a chave secreta do Supabase (supabase.com › projeto do Painel › Project Settings ›
          API Keys › Secret keys; começa com "sb_secret_"). Ela fica só aqui, nunca no repositório.
        (Alternativa sem a chave secreta: PAINEL_EMAIL e PAINEL_SENHA = o seu login do Painel.)
     3. Escolha a função "instalar" no menu de cima e clique em Executar. Autorize (Drive, Planilhas,
        e-mail e acesso externo). Ela roda a primeira exportação na hora e liga a execução diária.
     4. Confira o registro (link no final do registro de execução) e as planilhas nas pastas.
   Para rodar de novo na hora: execute "exportarTudo". Para desligar: execute "desinstalar".
   Cópia de referência: o código que roda é o que está colado no script.google.com. */

var SUPA_URL = 'https://itkcvvovzjjepkeblffe.supabase.co';
var SUPA_PUBLICA = 'sb_publishable_d5abNAgZSKY4BB-HOrJGUg_4Yu8mTN1';   // pública (a mesma do site)
var CATALOGO_URL = 'https://denise-barros.github.io/Painel/exportacoes.json';
var PASTA_REGISTRO = '1YAlbc9fqx4SNpLhqXnBZ10hC6yYf5Qzr';               // 11 Relatórios
var NOME_REGISTRO = 'Registro das exportações do Painel';
var HORA = 5;                                                         // roda entre 5h e 6h

/* ======================= instalação ======================= */
function instalar() {
  desinstalar();
  ScriptApp.newTrigger('exportarTudo').timeBased().everyDays(1).atHour(HORA).inTimezone('America/Sao_Paulo').create();
  exportarTudo();
  Logger.log('Instalado: exportarTudo todo dia entre %sh e %sh.', HORA, HORA + 1);
}
function desinstalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'exportarTudo') ScriptApp.deleteTrigger(t);
  });
}

/* ======================= execução ======================= */
function exportarTudo() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  var inicio = new Date(), log = [], falhas = [];
  try {
    var cat = catalogo_();
    var docs = lerBanco_();
    var hoje = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd');
    var plano = montarTudo_(docs, cat, hoje);
    plano.forEach(function (arq) {
      try {
        var ss = abrirPlanilha_(arq);
        var n = 0;
        arq.abas.forEach(function (ab) { escreverAba_(ss, ab); n += ab.linhas.length; });
        limparPadrao_(ss);
        log.push([inicio, arq.nome, 'ok', n, ss.getUrl(), '']);
      } catch (e) {
        falhas.push(arq.nome + ': ' + e.message);
        log.push([inicio, arq.nome, 'ERRO', '', '', String(e.message).slice(0, 400)]);
      }
    });
  } catch (e) {
    falhas.push('Exportação inteira: ' + e.message);
    log.push([inicio, '(todas)', 'ERRO', '', '', String(e.message).slice(0, 400)]);
  } finally {
    try { registrar_(log); } catch (e) { falhas.push('Registro: ' + e.message); }
    if (falhas.length) avisar_(falhas);
    lock.releaseLock();
  }
}

/* ======================= catálogo ======================= */
function catalogo_() {
  var props = PropertiesService.getScriptProperties();
  try {
    var r = UrlFetchApp.fetch(CATALOGO_URL + '?t=' + Date.now(), { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) {
      var txt = r.getContentText(), c = JSON.parse(txt);
      if (c && c.arquivos && c.arquivos.length) {
        try { salvarGrande_(props, 'CATALOGO', txt); } catch (e) {}
        return c;
      }
    }
  } catch (e) {}
  var guardado = lerGrande_(props, 'CATALOGO');
  if (guardado) return JSON.parse(guardado);
  return CATALOGO_RESERVA;
}
function salvarGrande_(props, chave, txt) {   // propriedades têm limite de 9 KB por valor
  var partes = Math.ceil(txt.length / 8000), o = {};
  for (var i = 0; i < partes; i++) o[chave + '_' + i] = txt.slice(i * 8000, (i + 1) * 8000);
  o[chave + '_N'] = String(partes);
  props.setProperties(o);
}
function lerGrande_(props, chave) {
  var n = +props.getProperty(chave + '_N') || 0, s = '';
  for (var i = 0; i < n; i++) s += props.getProperty(chave + '_' + i) || '';
  return s;
}

/* ======================= banco (somente leitura) ======================= */
function cabecalhos_() {
  var p = PropertiesService.getScriptProperties();
  var chave = p.getProperty('SUPABASE_KEY');
  if (chave) return { apikey: chave };
  var email = p.getProperty('PAINEL_EMAIL'), senha = p.getProperty('PAINEL_SENHA');
  if (!email || !senha) throw new Error('Falta a propriedade SUPABASE_KEY (ou PAINEL_EMAIL e PAINEL_SENHA) nas Configurações do projeto.');
  var r = UrlFetchApp.fetch(SUPA_URL + '/auth/v1/token?grant_type=password', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: SUPA_PUBLICA }, payload: JSON.stringify({ email: email, password: senha })
  });
  if (r.getResponseCode() !== 200) throw new Error('Login no Supabase recusado (' + r.getResponseCode() + ').');
  return { apikey: SUPA_PUBLICA, Authorization: 'Bearer ' + JSON.parse(r.getContentText()).access_token };
}
function lerBanco_() {
  var h = cabecalhos_(), out = [], pag = 1000;
  for (var off = 0; off < 200000; off += pag) {
    var r = UrlFetchApp.fetch(SUPA_URL + '/rest/v1/painel_docs?select=path,col,data&order=path&limit=' + pag + '&offset=' + off,
      { headers: h, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('Leitura do banco falhou (' + r.getResponseCode() + '): ' + r.getContentText().slice(0, 200));
    var l = JSON.parse(r.getContentText());
    out = out.concat(l);
    if (l.length < pag) break;
  }
  if (!out.length) throw new Error('O banco voltou vazio: nada foi exportado (as planilhas de ontem foram mantidas).');
  return out;
}

/* ======================= Drive e planilhas ======================= */
function abrirPlanilha_(arq) {
  if (arq.planilha) return SpreadsheetApp.openById(arq.planilha);
  var props = PropertiesService.getScriptProperties(), chave = 'ID_' + arq.chave;
  var id = props.getProperty(chave);
  if (id) { try { var f = DriveApp.getFileById(id); if (!f.isTrashed()) return SpreadsheetApp.openById(id); } catch (e) {} }
  var pasta = DriveApp.getFolderById(arq.pasta);
  if (arq.subpasta) pasta = subpasta_(pasta, arq.subpasta);
  var it = pasta.getFilesByName(arq.nome);
  while (it.hasNext()) {
    var x = it.next();
    if (x.getMimeType() === MimeType.GOOGLE_SHEETS && !x.isTrashed()) { props.setProperty(chave, x.getId()); return SpreadsheetApp.openById(x.getId()); }
  }
  var ss = SpreadsheetApp.create(arq.nome);
  DriveApp.getFileById(ss.getId()).moveTo(pasta);
  ss.getSheets()[0].setName('__nova__');
  props.setProperty(chave, ss.getId());
  return ss;
}
/* pasta do mês dentro de Cartão de crédito: "Novembro 2026" (o mesmo nome que o site e o script das faturas usam); acha pelo nome ou cria */
function subpasta_(pasta, sp) {
  var it = pasta.getFolders();
  var alvo = sp.nome.toLowerCase();
  while (it.hasNext()) { var f = it.next(); if (f.getName().trim().toLowerCase() === alvo) return f; }
  return pasta.createFolder(sp.nome);
}
function limparPadrao_(ss) {
  var s = ss.getSheetByName('__nova__');
  if (s && ss.getSheets().length > 1) ss.deleteSheet(s);
}
var FORMATO = { date: 'dd/mm/yyyy', money: '"R$" #,##0.00', num: '0.##', text: '@' };
function escreverAba_(ss, ab) {
  var sh = ss.getSheetByName(ab.nome), nova = false;
  if (!sh) { sh = ss.insertSheet(ab.nome); nova = true; }
  var nc = ab.cabecalho.length, nl = ab.linhas.length;
  sh.clearContents();
  if (sh.getMaxColumns() < nc) sh.insertColumnsAfter(sh.getMaxColumns(), nc - sh.getMaxColumns());
  if (sh.getMaxRows() < nl + 1) sh.insertRowsAfter(sh.getMaxRows(), nl + 1 - sh.getMaxRows());
  if (sh.getMaxRows() > 1) sh.getRange(2, 1, sh.getMaxRows() - 1, sh.getMaxColumns()).setFontWeight('normal');
  sh.getRange(1, 1, 1, nc).setValues([ab.cabecalho]).setFontWeight('bold');
  if (nl) {
    ab.formatos.forEach(function (f, j) { sh.getRange(2, j + 1, nl, 1).setNumberFormat(FORMATO[f] || '@'); });
    sh.getRange(2, 1, nl, nc).setValues(ab.linhas);
    /* coluna de link (ex.: Fatura em PDF): mostra "Abrir" clicável em vez do endereço */
    ab.formatos.forEach(function (f, j) {
      if (f !== 'link') return;
      sh.getRange(2, j + 1, nl, 1).setRichTextValues(ab.linhas.map(function (l) {
        var u = String(l[j] || ''), t = /^https?:\/\//.test(u) ? (ab.rotuloLink || 'Abrir') : u;
        var r = SpreadsheetApp.newRichTextValue().setText(t);
        if (t && t !== u) r.setLinkUrl(u);
        return [r.build()];
      }));
    });
    (ab.negrito || []).forEach(function (i) { sh.getRange(i + 2, 1, 1, nc).setFontWeight('bold'); });
  }
  if (sh.getFrozenRows() < 1) sh.setFrozenRows(1);
  try { padrao_(ss, sh, ab, nc, nl); } catch (e) { Logger.log('Padrão visual de "%s": %s', ab.nome, e.message); }
}
/* Padrão visual das planilhas exportadas (o mesmo das tabelas do Painel): cabeçalho verde com texto branco,
   linhas zebradas, filtro no cabeçalho, conteúdo centralizado e a 1ª coluna (a descrição) à esquerda.
   É só formatação, feita no lugar: o arquivo, o link e as outras abas não mudam. A largura das colunas é
   ajustada uma vez por aba (depois fica como você deixar). */
var COR_CAB = '#3F6B55', COR_ZEBRA = '#F3F6F4';
function padrao_(ss, sh, ab, nc, nl) {
  var cab = sh.getRange(1, 1, 1, nc);
  cab.setBackground(COR_CAB).setFontColor('#FFFFFF').setFontWeight('bold').setVerticalAlignment('middle').setHorizontalAlignment('center').setWrap(true);
  sh.getRange(1, 1).setHorizontalAlignment('left');
  sh.setRowHeight(1, 34);
  sh.setTabColor(COR_CAB);
  sh.getBandings().forEach(function (b) { b.remove(); });
  var f = sh.getFilter(); if (f) f.remove();
  if (nl) {
    var corpo = sh.getRange(2, 1, nl, nc);
    corpo.setVerticalAlignment('top').setHorizontalAlignment('center').setFontColor('#1E2D26');
    sh.getRange(2, 1, nl, 1).setHorizontalAlignment('left');
    sh.getRange(1, 1, nl + 1, nc).applyRowBanding(SpreadsheetApp.BandingTheme.LIGHT_GREY, true, false)
      .setHeaderRowColor(COR_CAB).setFirstRowColor('#FFFFFF').setSecondRowColor(COR_ZEBRA);
    sh.getRange(1, 1, nl + 1, nc).createFilter();
  }
  cab.setFontColor('#FFFFFF');
  sh.getRange(1, 1).setNote('Atualizada pelo Painel em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + '. Esta aba é reescrita todo dia: anote em outra aba.');
  var props = PropertiesService.getScriptProperties(), k = 'LARG_' + ss.getId().slice(0, 20) + '_' + ab.nome;
  if (!props.getProperty(k)) {
    sh.autoResizeColumns(1, nc);
    for (var j = 1; j <= nc; j++) { var w = sh.getColumnWidth(j); sh.setColumnWidth(j, Math.max(90, Math.min(w + 16, 320))); }
    props.setProperty(k, '1');
  }
}
function registrar_(linhas) {
  if (!linhas.length) return;
  var it = DriveApp.getFolderById(PASTA_REGISTRO).getFilesByName(NOME_REGISTRO), ss;
  if (it.hasNext()) ss = SpreadsheetApp.openById(it.next().getId());
  else {
    ss = SpreadsheetApp.create(NOME_REGISTRO);
    DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(PASTA_REGISTRO));
    ss.getSheets()[0].setName('Registro').getRange(1, 1, 1, 6).setValues([['Quando', 'Planilha', 'Situação', 'Linhas', 'Link', 'Erro']]).setFontWeight('bold');
    ss.getSheets()[0].setFrozenRows(1);
  }
  var sh = ss.getSheets()[0];
  sh.insertRowsAfter(1, linhas.length);
  sh.getRange(2, 1, linhas.length, 6).setValues(linhas);
  sh.getRange(2, 1, linhas.length, 1).setNumberFormat('dd/mm/yyyy hh:mm');
  if (sh.getLastRow() > 2001) sh.deleteRows(2002, sh.getLastRow() - 2001);
  Logger.log('Registro: %s', ss.getUrl());
}
function avisar_(falhas) {
  var eu = Session.getEffectiveUser().getEmail();
  if (!eu) return;
  MailApp.sendEmail(eu, 'Painel · exportação para planilhas com erro',
    'A exportação diária do Painel para as planilhas do Drive teve problemas:\n\n- ' + falhas.join('\n- ') +
    '\n\nAs planilhas com erro ficaram como estavam na última exportação que deu certo. O registro completo está na planilha "' +
    NOME_REGISTRO + '", na pasta 11 Relatórios.');
}

/* ======================= montagem das linhas (sem Google: dá para testar fora) ======================= */
var MES_EXT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
var MES_CUR = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
var MES_CAP = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
var CARTOES = ['Itaú The One', 'Itaú LATAM', 'Itaú Personnalité', 'Santander Black', 'Itaú Infinite', 'C6 Bank'];
var CARTOES_FERNANDO = ['Itaú Infinite', 'C6 Bank'];
var ST_DEM = { nova: 'A fazer', andamento: 'Em andamento', aguardando: 'Aguardando', concluido: 'Concluído' };
var PRI_DEM = { critica: 'Crítica', alta: 'Alta', media: 'Média', baixa: 'Baixa' };

function r2_(n) { return typeof n === 'number' ? Math.round(n * 100) / 100 : n; }
function hasV_(v) { return v !== undefined && v !== null && v !== ''; }
function addM_(ym, n) { var y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + (m < 9 ? '0' : '') + (m + 1); }
function difM_(a, b) { return (+a.slice(0, 4) - +b.slice(0, 4)) * 12 + (+a.slice(5, 7) - +b.slice(5, 7)); }
function mesCurto_(ym) { return /^\d{4}-\d{2}$/.test(ym || '') ? MES_CUR[+ym.slice(5, 7) - 1] + '/' + ym.slice(0, 4) : (ym || ''); }
function mesExt_(ym) { return MES_EXT[+ym.slice(5, 7) - 1] + ' de ' + ym.slice(0, 4); }
function data_(v) {
  if (!hasV_(v)) return '';
  if (typeof v === 'number') v = new Date(v).toISOString();
  var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
  if (!m) return String(v);
  if (/T\d/.test(String(v))) { var d = new Date(v); if (!isNaN(d)) return dataLocal_(new Date(d.getTime() - 3 * 3600000).toISOString().slice(0, 10)); }
  return dataLocal_(m[0]);
}
function dataLocal_(s) { return new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12); }
function numero_(v) {
  if (!hasV_(v)) return '';
  if (typeof v === 'number') return v;
  var s = String(v).trim();
  if (/^-?\d+(\.\d+)?$/.test(s)) return +s;
  if (/^-?[\d.]+,\d+$/.test(s)) return +s.replace(/\./g, '').replace(',', '.');
  return s;
}
function txt_(v) {
  var s = String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}
function cmp_(a, b) {
  if (a === b) return 0;
  if (!hasV_(a)) return 1; if (!hasV_(b)) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'pt', { sensitivity: 'base', numeric: true });
}
function ordenar_(rows, ordem, val) {
  if (!ordem || !ordem.length) return rows;
  return rows.slice().sort(function (x, y) {
    for (var i = 0; i < ordem.length; i++) {
      var k = ordem[i], desc = k.charAt(0) === '-'; if (desc) k = k.slice(1);
      var c = cmp_(val(x, k), val(y, k)); if (c) return desc ? -c : c;
    }
    return 0;
  });
}

function montarTudo_(docs, cat, hoje) {
  var C = {}, nomes = {};
  docs.forEach(function (d) {
    var id = d.path.slice(d.path.lastIndexOf('/') + 1), r = Object.assign({}, d.data || {}, { id: id });
    (C[d.col] = C[d.col] || []).push(r);
    var n = r.nome || r.titulo || r.despesa || r.prog || r.name || r.descr || '';
    if (n && id.length > 3) nomes[id] = String(n);
  });
  var cfg = ((C.config || []).filter(function (r) { return r.id === 'painel'; })[0]) || {};
  var settings = ((C.meta || []).filter(function (r) { return r.id === 'settings'; })[0]) || {};
  (settings.people || []).forEach(function (p) { if (p.id) nomes[p.id] = p.name; });
  var ctx = { C: C, nomes: nomes, hoje: hoje, ym: hoje.slice(0, 7), ref: cfg.parcelasRef || hoje.slice(0, 7), exec: cat.executivos || {}, nunca: cat.nunca || [] };
  var out = [];
  cat.arquivos.forEach(function (a) {
    var meses = [null];
    if (a.mensal === 'contas') { meses = [ctx.ym]; if (+hoje.slice(8, 10) <= 10) meses.push(addM_(ctx.ym, -1)); }
    if (a.mensal === 'cartoes') meses = [ctx.ref];
    meses.forEach(function (m) {
      var c2 = Object.assign({}, ctx, { mes: m || ctx.ym });
      var arq = {
        chave: a.id + (m ? '_' + m : ''), nome: m ? a.nome.replace('{mes}', mesExt_(m)) : a.nome,
        pasta: a.pasta, planilha: a.planilha || '', abas: []
      };
      /* mesmo padrão das pastas que já existem e do script das faturas: "Novembro 2026" */
      if (a.subpastaMes && m) arq.subpasta = { nome: MES_CAP[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) };
      a.abas.forEach(function (ab) { arq.abas.push(ab.especial ? ESPECIAL[ab.especial](c2, ab) : montarAba_(c2, ab)); });
      out.push(arq);
    });
  });
  return out;
}

var FILTRO = {
  funcionarios: function (r) { return r.grupo === 'Funcionário(a)' || r.grupo === 'Prestador(a)'; },
  nucleo: function (r) { return !(r.grupo === 'Funcionário(a)' || r.grupo === 'Prestador(a)'); },
  hoteisNacionais: function (r) { return ambitoHotel_(r) === 'Nacional'; },
  hoteisInternacionais: function (r) { return ambitoHotel_(r) === 'Internacional'; },
  parcelasAtivas: function (r) { return (+r.total || 0) > 0 && (+r.atual || 0) <= +r.total; }
};
function ambitoHotel_(r) { return r.ambito || (r.paisNome && !/^brasil$/i.test(String(r.paisNome).trim()) ? 'Internacional' : 'Nacional'); }

var CALC = {
  parc_atualx: function (r) { return r.total ? (r.atual || 0) + '/' + r.total : ''; },
  parc_vtot: function (r) { return (+r.vparc || 0) * (+r.total || 0); },
  parc_rest: function (r) { return r.total ? Math.max(0, r.total - (r.atual || 0)) + '/' + r.total : ''; },
  parc_saldo: function (r) { return (+r.vparc || 0) * Math.max(0, (+r.total || 0) - (+r.atual || 0)); },
  parc_termina: function (r, c) { return r.total ? mesCurto_(addM_(c.ref, Math.max(0, r.total - (r.atual || 0)))) : ''; },
  emp_saldo: function (r) { return (r.status === 'Quitado' || r.status === 'Não será cobrado') ? 0 : (+r.valor || 0) + (+r.juros || 0) - (+r.devolvido || 0); },
  evd_final: function (r) {
    var st = r.status || 'A devolver';
    if (st === 'A solicitar reembolso' || st === 'Reembolso solicitado') return 0;
    return Math.round(Math.max(0, (+r.valor || 0) - (+r.conv || 0)) * 100) / 100;
  }
};

/* um valor do banco → o que vai na célula */
function celula_(col, r, c) {
  var v = col.calc ? (CALC[col.calc] ? CALC[col.calc](r, c) : '') : r[col.k];
  if (col.t === 'favorito') return v === 'Favorito' ? '★' : '';
  if (col.map && hasV_(v) && col.map[v] != null) return col.map[v];
  if (col.t === 'exec') return c.exec[v] || (v || '');
  if (col.t === 'date') return data_(v);
  if (col.t === 'month') return mesCurto_(v);
  if (col.t === 'money') { var n = numero_(v); return typeof n === 'number' ? r2_(n) : n; }
  if (col.t === 'num') return numero_(v);
  if (col.t === 'check') return v === true || v === 'Sim' ? 'Sim' : '';
  return texto_(v, c);
}
function texto_(v, c) {
  if (!hasV_(v)) return '';
  if (Array.isArray(v)) return v.map(function (x) { return texto_(x, c); }).filter(String).join(col_sep_(v));
  if (typeof v === 'object') {
    if (v.url) return (v.name ? v.name + ': ' : '') + v.url;
    if (v.text) return (v.done ? '✓ ' : '') + v.text;
    return '';
  }
  if (typeof v === 'boolean') return v ? 'Sim' : '';
  var s = String(v);
  if (c.nomes[s]) return c.nomes[s];
  return txt_(s);
}
function col_sep_(v) { return v.length && typeof v[0] === 'object' ? '\n' : ', '; }

function montarAba_(c, ab) {
  var rows = (c.C[ab.fonte] || []).slice();
  if (ab.filtro && FILTRO[ab.filtro]) rows = rows.filter(FILTRO[ab.filtro]);
  var cols = ab.colunas.filter(function (x) { return c.nunca.indexOf(x.k) < 0; });
  rows = ordenar_(rows, ab.ordem, function (r, k) { var x = r[k]; return typeof x === 'number' ? x : (c.nomes[x] || x); });
  return {
    nome: ab.nome, cabecalho: cols.map(function (x) { return x.l; }),
    formatos: cols.map(function (x) { return x.t === 'date' ? 'date' : x.t === 'money' ? 'money' : x.t === 'num' ? 'num' : 'text'; }),
    linhas: rows.map(function (r) { return cols.map(function (x) { return celula_(x, r, c); }); })
  };
}

/* ---------- abas calculadas: as mesmas contas da tela ---------- */
/* valor 0 digitado sem pagamento = "Não houve neste mês" */
function nh_(k) { return hasV_(k.valor) && +k.valor === 0; }
var ESPECIAL = {
  /* Contas a pagar do mês: o mesmo que a aba Contas a pagar mostra (cpLines em modulos/financeiro.html) */
  contasMes: function (c, ab) {
    var m = c.mes, C = c.C['abas/cronograma/linhas'] || [], K = c.C['abas/contas/linhas'] || [], by = {}, out = [];
    K.forEach(function (k) { by[k.id] = k; });
    C.forEach(function (r) {
      if (!r.despesa || !cronoDue_(r, m)) return;
      var t = r.tipo || 'Fixa';
      if (t === 'Só controle' || t === 'Sob demanda') return;
      var ft = t === 'Fatura de cartão' ? fatTot_(c, r, m) : null;
      cpDias_(m, r).forEach(function (d) {
        var k = by[r.id + '_' + m + '_' + d] || {};
        out.push({ d: d, desc: r.despesa, quem: r.quem || '', orig: t === 'Fatura de cartão' ? 'Cartão de crédito' : t === 'Parcelado' ? 'Parcelada' : 'Fixa',
          forma: r.forma || '', chave: r.chave || '', valor: hasV_(k.valor) ? k.valor : ft != null ? ft : r.medio, est: !hasV_(k.valor) && ft == null,
          pago: !!k.pago, nh: nh_(k), dtpg: k.pago ? (k.dtpg || k.pagoEm) : '', comp: !!(k.comp && (k.comp.length || k.comp.url)) });
      });
    });
    K.filter(function (k) { return k.mes === m && k.extra; }).forEach(function (k) {
      var r = C.filter(function (x) { return x.id === k.cr; })[0] || {};
      out.push({ d: +k.dia || 0, desc: k.desc || r.despesa || 'Conta', quem: k.quem || r.quem || '', orig: 'Sob demanda', forma: k.forma || r.forma || '',
        chave: r.chave || '', valor: k.valor, est: false, pago: !!k.pago, nh: nh_(k), dtpg: k.pago ? (k.dtpg || k.pagoEm) : '', comp: !!(k.comp && (k.comp.length || k.comp.url)) });
    });
    (c.C['abas/solicitacoes/linhas'] || []).filter(function (s) { return s.status !== 'Cancelado' && String(s.venc || s.data || '').slice(0, 7) === m; }).forEach(function (s) {
      var dt = s.venc || s.data || '';
      out.push({ d: +dt.slice(8, 10) || 0, desc: s.descr || 'Solicitação', quem: s.pagador === 'Shayer' ? 'Fernando' : (s.pagador || 'Leticia'), orig: 'Solicitação',
        forma: s.forma || '', chave: s.nf || '', valor: s.valor, est: false, pago: s.status === 'Pago', dtpg: s.status === 'Pago' ? (s.dtpg || s.pagoEm) : '', comp: !!s.comp });
    });
    out.sort(function (a, b) { return (a.d || 99) - (b.d || 99) || String(a.desc).localeCompare(String(b.desc), 'pt'); });
    var tot = 0, pg = 0;
    var linhas = out.map(function (x) {
      var v = numero_(x.valor); if (typeof v === 'number') { tot += v; if (x.pago) pg += v; }
      return [x.d ? dataLocal_(m + '-' + (x.d < 10 ? '0' : '') + x.d) : '', txt_(x.desc), x.quem, x.orig, x.forma, texto_(x.chave, c), v,
        x.est ? 'Sim' : '', x.nh ? 'Não houve' : x.pago ? 'Sim' : '', data_(x.dtpg), x.comp ? 'Sim' : ''];
    });
    var n = linhas.length;
    linhas.push(['', 'Total do mês', '', '', '', '', r2_(tot), '', '', '', ''], ['', 'Já pago', '', '', '', '', r2_(pg), '', '', '', ''], ['', 'Falta pagar', '', '', '', '', r2_(tot - pg), '', '', '', '']);
    return { nome: ab.nome, cabecalho: ['Vencimento', 'Descrição', 'Centro de custo', 'Origem', 'Forma de pagamento', 'Dados bancários / chave Pix', 'Valor', 'Valor estimado', 'Pago', 'Data do pagamento', 'Comprovante'],
      formatos: ['date', 'text', 'text', 'text', 'text', 'text', 'money', 'text', 'text', 'date', 'text'], linhas: linhas, negrito: [n, n + 1, n + 2] };
  },
  /* Cartões: faturas do mês de referência das parcelas */
  faturas: function (c, ab) {
    var F = (c.C['abas/faturas/linhas'] || []).filter(function (f) { return f.mes === c.mes && f.cartao; });
    F.sort(function (a, b) { return ordCartao_(a.cartao) - ordCartao_(b.cartao); });
    var t = [0, 0, 0, 0];
    var linhas = F.map(function (f) {
      var tot = hasV_(f.total) ? +f.total : '', p = +f.parcelas || 0, av = +f.aVencer || 0;
      if (tot !== '') { t[0] += tot; t[2] += tot - p; } t[1] += p; t[3] += av;
      return [f.cartao, f.titular || '', data_(f.vencimento), tot, r2_(p), tot !== '' ? r2_(tot - p) : '', r2_(av), f.pdf && f.pdf.url ? f.pdf.url : ''];
    });
    var n = linhas.length;
    linhas.push(['Total', '', '', r2_(t[0]), r2_(t[1]), r2_(t[2]), r2_(t[3]), '']);
    return { nome: ab.nome, cabecalho: ['Cartão', 'Titular', 'Vencimento', 'Total da fatura', 'Parcelas nesta fatura', 'À vista e outros', 'Parcelas a vencer', 'Fatura em PDF'],
      formatos: ['text', 'text', 'date', 'money', 'money', 'money', 'money', 'link'], rotuloLink: 'Abrir fatura', linhas: linhas, negrito: [n] };
  },
  /* Cartões: previsão das parcelas nos próximos 6 meses (a mesma conta da tela) */
  previsao: function (c, ab) {
    var ref = c.mes, ms = [0, 1, 2, 3, 4, 5].map(function (i) { return addM_(ref, i); });
    var act = (c.C['abas/parcelas/linhas'] || []).filter(FILTRO.parcelasAtivas);
    var on = function (r, m) { var n = (+r.atual || 0) + difM_(m, ref); return n >= 1 && n <= +r.total; };
    var sm = function (l, m) { return r2_(l.reduce(function (n, r) { return n + (on(r, m) ? (+r.vparc || 0) : 0); }, 0)); };
    var rest = function (r) { return (+r.vparc || 0) * Math.max(0, (+r.total || 0) - Math.max(1, +r.atual || 0) + 1); };
    var sr = function (l) { return r2_(l.reduce(function (n, r) { return n + rest(r); }, 0)); };
    var cards = []; act.forEach(function (r) { var k = r.cartao || 'Sem cartão'; if (cards.indexOf(k) < 0) cards.push(k); });
    cards.sort(function (a, b) { return ordCartao_(a) - ordCartao_(b) || a.localeCompare(b, 'pt'); });
    var re = act.filter(function (r) { return r.reemb === 'Sim' && r.quitcam !== 'Sim'; });
    /* Leticia e Fernando em blocos separados, nunca somados (Denise, 22/12/2026) */
    var linhas = [], neg = [], fer = function (k) { return CARTOES_FERNANDO.indexOf(k) >= 0; };
    var lin = function (rot, l) { return [rot].concat(ms.map(function (m) { return sm(l, m); })).concat([sr(l)]); };
    [['Leticia', false], ['Fernando', true]].forEach(function (g) {
      var meu = function (r) { return fer(r.cartao || 'Sem cartão') === g[1]; }, ks = cards.filter(function (k) { return fer(k) === g[1]; });
      if (!ks.length) return;
      ks.forEach(function (k) { linhas.push(lin(k, act.filter(function (r) { return (r.cartao || 'Sem cartão') === k; }))); });
      neg.push(linhas.length); linhas.push(lin('Total ' + g[0], act.filter(meu)));
      linhas.push(lin('Desse total, é reembolso', re.filter(meu)));
    });
    return { nome: ab.nome, cabecalho: ['Cartão'].concat(ms.map(mesCurto_)).concat(['Total restante']),
      formatos: ['text'].concat(ms.map(function () { return 'money'; })).concat(['money']), linhas: linhas, negrito: neg };
  },
  demandasAbertas: function (c, ab) { return demandas_(c, ab, function (t) { return t.status !== 'concluido'; }, ['due', 'num']); },
  demandasConcluidas: function (c, ab) {
    var lim = addDias_(c.hoje, -90);
    return demandas_(c, ab, function (t) { return t.status === 'concluido' && String(t.completedAt || t.updatedAt || '').slice(0, 10) >= lim; }, ['-completedAt']);
  }
};
function ordCartao_(k) { var i = CARTOES.indexOf(k); return i < 0 ? 99 : i; }
function addDias_(s, n) { var d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + n)); return d.toISOString().slice(0, 10); }
function cronoDue_(r, ym) {
  if (r.encerra && ym > r.encerra) return false;
  var p = r.period || 'Mensal'; if (p === 'Mensal' || !r.mesref) return true;
  if (p === 'Única') return ym === r.mesref;
  var n = { Mensal: 1, Bimestral: 2, Trimestral: 3, Semestral: 6, Anual: 12 }[p]; if (!n) return true;
  var d = difM_(ym, r.mesref); return ((d % n) + n) % n === 0;
}
function cpDias_(m, r) {
  var y = +m.slice(0, 4), mo = +m.slice(5, 7), last = new Date(y, mo, 0).getDate();
  if (r.period === 'Semanal') { var wd = hasV_(r.semana) ? +r.semana : 2, o = []; for (var d = 1; d <= last; d++) if (new Date(y, mo - 1, d).getDay() === wd) o.push(d); return o; }
  var v = parseInt(r.venc, 10); return [v ? Math.min(v, last) : 0];
}
function fatTot_(c, r, m) {
  var n = String(r.despesa || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), k = '';
  if (/c6/.test(n)) k = r.quem === 'Fernando' ? 'C6 Bank' : ''; else if (/santander|\baa\b/.test(n)) k = 'Santander Black';
  else if (/personnalite/.test(n)) k = 'Itaú Personnalité'; else if (/the one/.test(n)) k = 'Itaú The One'; else if (/latam/.test(n)) k = 'Itaú LATAM';
  if (!k) return null;
  var f = (c.C['abas/faturas/linhas'] || []).filter(function (x) { return x.mes === m && x.cartao === k; })[0];
  return f && hasV_(f.total) ? +f.total : null;
}
function caminhoCat_(c, id) {
  var cats = (((c.C.meta || []).filter(function (r) { return r.id === 'categories'; })[0]) || {}).nodes || [], p = [], g = 0;
  var n = cats.filter(function (x) { return x.id === id; })[0];
  while (n && g++ < 20) { p.unshift(n.name); var pid = n.parentId; n = cats.filter(function (x) { return x.id === pid; })[0]; }
  return p.join(' › ');
}
function demandas_(c, ab, f, ordem) {
  var T = ordenar_((c.C.tasks || []).filter(f), ordem, function (t, k) { return t[k]; });
  var linhas = T.map(function (t) {
    var ck = t.checklist || [], feitos = ck.filter(function (x) { return x.done; }).length;
    return [t.num || '', txt_(t.title || ''), caminhoCat_(c, t.categoryId), c.exec[t.executive] || '', (t.assignees || []).map(function (a) { return c.nomes[a] || a; }).join(', '),
      PRI_DEM[t.priority] || '', ST_DEM[t.status] || t.status || '', data_(t.due), txt_(t.waitingFor || ''), ck.length ? feitos + ' de ' + ck.length : '',
      txt_(t.notes || ''), data_(t.createdAt), data_(t.completedAt)];
  });
  return { nome: ab.nome, cabecalho: ['Número', 'Demanda', 'Área', 'Executivo', 'Responsáveis', 'Prioridade', 'Situação', 'Prazo', 'Aguardando', 'Checklist', 'Observações', 'Criada em', 'Concluída em'],
    formatos: ['num', 'text', 'text', 'text', 'text', 'text', 'text', 'date', 'text', 'text', 'text', 'date', 'date'], linhas: linhas };
}

/* cópia de reserva do catálogo (atualizada por tools/gerar-exportacoes.js; usada só se o site estiver fora do ar
   e o script ainda não tiver guardado uma cópia) */
/* <<CATALOGO */
var CATALOGO_RESERVA = {"versao":1,"geradoEm":"2026-12-22T22:22:05.941Z","executivos":{"fernando":"Fernando","leticia":"Leticia","ambos":"Fernando e Leticia"},"nunca":["acesso","login","cofre","senha","codigo","honorarios","meses","hist"],"arquivos":[{"id":"contas","nome":"Contas a pagar ({mes})","pasta":"1CtbDX37o3QFYYv7obfev-dn2BcMfVwWk","mensal":"contas","abas":[{"nome":"Contas do mês","especial":"contasMes"},{"nome":"Cadastro de contas","ordem":["venc","despesa"],"fonte":"abas/cronograma/linhas","colunas":[{"k":"despesa","l":"Despesa","t":"text"},{"k":"quem","l":"Centro de custo","t":"text"},{"k":"venc","l":"Vencimento (dia)","t":"num"},{"k":"period","l":"Periodicidade","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"criancas","l":"Crianças","t":"text"},{"k":"fdc","l":"Linha do FDC (prestação de contas)","t":"text"},{"k":"fdc2","l":"Também entra no fluxo (2ª linha)","t":"text"},{"k":"valdia1","l":"Pedir o valor no 1º dia útil","t":"text"},{"k":"reemb","l":"Entra em reembolsos médicos","t":"text"},{"k":"titplano","l":"Titular do plano de saúde","t":"text"},{"k":"paciente","l":"Paciente","t":"text"},{"k":"esp","l":"Especialidade","t":"text"},{"k":"mesref","l":"Mês de referência","t":"month"},{"k":"forma","l":"Forma de pagamento","t":"text"},{"k":"chave","l":"Dados bancários / chave Pix","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"encerra","l":"Último mês (encerrada ou última parcela)","t":"month"},{"k":"medio","l":"Valor médio","t":"money"}]}]},{"id":"cartoes","nome":"Cartões ({mes})","pasta":"17Vjh2tzFVVdZq6HAUkWZHdSiTTtJO323","subpastaMes":true,"mensal":"cartoes","abas":[{"nome":"Faturas","especial":"faturas"},{"nome":"Parcelas","filtro":"parcelasAtivas","ordem":["cartao","descr"],"fonte":"abas/parcelas/linhas","colunas":[{"k":"cartao","l":"Cartão","t":"text"},{"k":"titular","l":"Titular do cartão","t":"text"},{"k":"sub","l":"Subcartão","t":"text"},{"k":"descr","l":"Descrição","t":"text"},{"k":"data","l":"Data da compra","t":"date"},{"k":"total","l":"Total parcelas","t":"num"},{"k":"atualx","l":"Parcela atual","t":"text","calc":"parc_atualx"},{"k":"vparc","l":"Valor da parcela","t":"money"},{"k":"vtot","l":"Valor total da compra","t":"money","calc":"parc_vtot"},{"k":"rest","l":"Parcelas restantes","t":"text","calc":"parc_rest"},{"k":"saldo","l":"Saldo restante","t":"money","calc":"parc_saldo"},{"k":"termina","l":"Termina em","t":"text","calc":"parc_termina"},{"k":"reemb","l":"Reembolso","t":"text"},{"k":"dequem","l":"De quem","t":"text"},{"k":"solic","l":"Solicitado","t":"text"},{"k":"quitcam","l":"Quitado pela Camino","t":"text"},{"k":"ref","l":"Referência","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Previsão","especial":"previsao"}]},{"id":"assinaturas","nome":"Assinaturas","pasta":"1qxpkSGGgohQDQSyqPlzJY-Z2EoBbWcuy","abas":[{"nome":"Assinaturas","ordem":["titular","tipo","descr"],"fonte":"abas/assin-cad/linhas","colunas":[{"k":"descr","l":"Serviço","t":"text"},{"k":"titular","l":"Titular","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"proj","l":"Projeto","t":"text"},{"k":"bu","l":"Business Unit","t":"text"},{"k":"rec","l":"Recorrência","t":"text"},{"k":"moeda","l":"Moeda","t":"text"},{"k":"vcob","l":"Valor cobrado","t":"money"},{"k":"vmes","l":"Valor por mês em R$","t":"money"},{"k":"final","l":"Final do cartão","t":"text"},{"k":"cartao","l":"Cartão","t":"text"},{"k":"renova","l":"Próxima renovação","t":"date"},{"k":"sit","l":"Situação","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Cobranças","ordem":["-data","descr"],"fonte":"abas/assinaturas/linhas","colunas":[{"k":"data","l":"Data","t":"date"},{"k":"descr","l":"Descrição","t":"text"},{"k":"moeda","l":"Moeda","t":"text"},{"k":"vme","l":"Valor em moeda estrangeira","t":"money"},{"k":"brl","l":"Valor em BRL","t":"money"},{"k":"cc","l":"Centro de custo","t":"text"},{"k":"gestor","l":"Gestor","t":"text"},{"k":"rec","l":"Recorrência","t":"text"},{"k":"cartao","l":"Titular do Cartão","t":"text"},{"k":"final","l":"Final do Cartão","t":"text"},{"k":"sit","l":"Situação","t":"text"},{"k":"reemb","l":"Reembolso da companhia","t":"text"},{"k":"bu","l":"Business Unit","t":"text"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"solicitacoes","nome":"Solicitações de pagamento","pasta":"1Wh1L4aDLKxGeExjTXu0Dn323hB4wyuPx","abas":[{"nome":"Solicitações","ordem":["-data"],"fonte":"abas/solicitacoes/linhas","colunas":[{"k":"data","l":"Data do pedido","t":"date"},{"k":"solic","l":"Solicitante","t":"text"},{"k":"cat","l":"Categoria","t":"text"},{"k":"descr","l":"Descrição","t":"text"},{"k":"fav","l":"Favorecido (quem recebe)","t":"text"},{"k":"valor","l":"Valor","t":"money"},{"k":"forma","l":"Forma de pagamento","t":"text"},{"k":"nf","l":"Documento de cobrança (NF, boleto ou chave PIX)","t":"text"},{"k":"venc","l":"Vencimento (se houver)","t":"date"},{"k":"pagador","l":"Pagador (de quem é o dinheiro)","t":"text"},{"k":"aprovacao","l":"Aprovação do pagador","t":"text"},{"k":"status","l":"Situação","t":"text"},{"k":"dtpg","l":"Data do pagamento","t":"date"},{"k":"comp","l":"Comprovante de pagamento","t":"text"},{"k":"reemb","l":"Reembolso","t":"text"},{"k":"paciente","l":"Paciente (reembolso SulAmérica)","t":"text"},{"k":"fdc","l":"Linha do fluxo de caixa","t":"text"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"reemb-med","nome":"Reembolsos médicos","pasta":"14Im_DxVWwbyafptASawDXxSsifDx3ArF","abas":[{"nome":"Solicitações SulAmérica","ordem":["-data"],"fonte":"abas/reemb-med/linhas","colunas":[{"k":"titular","l":"Titular do plano","t":"text"},{"k":"paciente","l":"Paciente","t":"text"},{"k":"solicitante","l":"Solicitado por","t":"text"},{"k":"cat","l":"Categoria","t":"text"},{"k":"descr","l":"Especialidade","t":"text"},{"k":"data","l":"Data da nota fiscal","t":"date"},{"k":"nf","l":"Nota fiscal","t":"text"},{"k":"valor","l":"Valor","t":"money"},{"k":"comp","l":"Comprovante de pagamento","t":"text"},{"k":"status","l":"Status","t":"text"},{"k":"protocolo","l":"Protocolo concierge","t":"text"},{"k":"sr","l":"Número da SR","t":"text"},{"k":"datasol","l":"Data da solicitação","t":"date"},{"k":"datareemb","l":"Data do reembolso","t":"date"},{"k":"vreemb","l":"Valor do reembolso","t":"money"},{"k":"coment","l":"Comentários","t":"text"}]}]},{"id":"reemb-corp","nome":"Reembolsos corporativos","pasta":"11qQwQzb5RAfJ5WelZeC856h7ISjW5rEc","abas":[{"nome":"Gastos","ordem":["-data"],"fonte":"abas/reemb-corp/linhas","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"ref","l":"Referência e mês","t":"text"},{"k":"cat","l":"Categoria","t":"text"},{"k":"descr","l":"Descrição","t":"text"},{"k":"bu","l":"Business Unit","t":"text"},{"k":"data","l":"Data de emissão","t":"date"},{"k":"moeda","l":"Moeda","t":"text"},{"k":"vme","l":"Valor em moeda estrangeira","t":"money"},{"k":"cot","l":"Cotação","t":"num"},{"k":"brl","l":"Valor em BRL","t":"money"},{"k":"formapg","l":"Forma de pagamento","t":"text"},{"k":"comp","l":"Comprovante","t":"text"},{"k":"contrato","l":"Contrato (número)","t":"text"},{"k":"status","l":"Status","t":"text"},{"k":"datareemb","l":"Data do reembolso","t":"date"},{"k":"coment","l":"Comentários","t":"text"}]},{"nome":"Contratos","ordem":["numero"],"fonte":"abas/reemb-contratos/linhas","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"numero","l":"Número do contrato","t":"text"},{"k":"nome","l":"Contrato","t":"text"},{"k":"empresa","l":"Empresa","t":"text"},{"k":"valor","l":"Valor","t":"money"},{"k":"dtcont","l":"Data do contrato","t":"date"},{"k":"status","l":"Etapa","t":"text"},{"k":"link","l":"Link do contrato","t":"text"},{"k":"cond","l":"Forma de pagamento","t":"text"},{"k":"prevpg","l":"Data do pagamento (à vista)","t":"date"},{"k":"nparc","l":"Número de parcelas","t":"num"},{"k":"dt1","l":"Data da primeira parcela","t":"date"},{"k":"vparc","l":"Valor da parcela","t":"money"},{"k":"quit","l":"Data da quitação","t":"date"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"repasses","nome":"Repasses","pasta":"12oYGfdMGbnOFf7FSKNNPVDSvhmoCVDNa","abas":[{"nome":"Fechamentos do Fernando","ordem":["-mes"],"fonte":"abas/rep-fech/linhas","colunas":[{"k":"mes","l":"Mês de competência","t":"month"},{"k":"valor","l":"Valor do fechamento","t":"money"},{"k":"obs","l":"Observação","t":"text"}]},{"nome":"Transferências recebidas","ordem":["-data"],"fonte":"abas/rep-transf/linhas","colunas":[{"k":"mes","l":"Mês de competência","t":"month"},{"k":"data","l":"Data da transferência","t":"date"},{"k":"rem","l":"Remetente","t":"text"},{"k":"valor","l":"Valor recebido","t":"money"},{"k":"obs","l":"Observação","t":"text"}]},{"nome":"Fernando x Leticia","ordem":["lado","item"],"fonte":"abas/rep-contas/linhas","colunas":[{"k":"lado","l":"Pendência de","t":"text"},{"k":"item","l":"Item","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"parc","l":"Total de parcelas (se parcelado)","t":"num"},{"k":"status","l":"Status","t":"text"},{"k":"nofech","l":"Entra no fechamento do Fernando","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Devoluções","ordem":["-data"],"fonte":"abas/rep-dev/linhas","colunas":[{"k":"data","l":"Data da devolução","t":"date"},{"k":"quem","l":"Quem devolveu","t":"text"},{"k":"ref","l":"Referente a","t":"text"},{"k":"valor","l":"Valor devolvido","t":"money"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Luciano por competência","ordem":["-mes"],"fonte":"abas/rep-luc-env/linhas","colunas":[{"k":"mes","l":"Competência","t":"month"},{"k":"status","l":"Situação","t":"text"},{"k":"rotulo","l":"Nome na coluna Competência (se diferente do mês)","t":"text"},{"k":"reemb","l":"Quanto o Luciano reembolsa","t":"text"},{"k":"envio","l":"Data do envio ao Fernando","t":"date"},{"k":"aprov","l":"Data do ok do Fernando","t":"date"},{"k":"transf","l":"Data da transferência do Luciano","t":"date"},{"k":"vtransf","l":"Valor transferido","t":"money"},{"k":"informado","l":"Valor informado no e-mail (se diferente)","t":"money"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Despesas do Luciano","ordem":["-mes","ordem"],"fonte":"abas/rep-luc/linhas","colunas":[{"k":"mes","l":"Competência","t":"month"},{"k":"item","l":"Descrição","t":"text"},{"k":"valor","l":"Valor","t":"money"},{"k":"pago","l":"Data do pagamento","t":"date"},{"k":"comp","l":"Comprovante no PDF","t":"text"},{"k":"ordem","l":"Ordem na tabela","t":"num"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Leticia x Evandro","ordem":["-data"],"fonte":"abas/rep-evandro/linhas","colunas":[{"k":"data","l":"Data","t":"date"},{"k":"descr","l":"Descrição","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"valor","l":"Valor","t":"money"},{"k":"conv","l":"Reembolso do convênio","t":"money"},{"k":"final","l":"Valor final","t":"money","calc":"evd_final"},{"k":"status","l":"Status","t":"text"},{"k":"devolvidoEm","l":"Data da devolução","t":"date"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"emprestimos","nome":"Empréstimos","pasta":"1Ssfy4z49tWtKFDBBHlYhstRtbo6luWGp","abas":[{"nome":"Empréstimos","ordem":["-data"],"fonte":"abas/emprestimos/linhas","colunas":[{"k":"titular","l":"Titular","t":"text"},{"k":"destino","l":"Tipo","t":"text"},{"k":"tipo","l":"Saída ou entrada","t":"text"},{"k":"razao","l":"Razão social / pessoa","t":"text"},{"k":"valor","l":"Valor emprestado","t":"money"},{"k":"data","l":"Data do empréstimo","t":"date"},{"k":"devolvido","l":"Valor devolvido / total pago","t":"money"},{"k":"datadev","l":"Data da devolução / quitação","t":"date"},{"k":"forma","l":"Forma de pag.","t":"text"},{"k":"juros","l":"Juros","t":"money"},{"k":"saldo","l":"Saldo devedor","t":"money","calc":"emp_saldo"},{"k":"status","l":"Status","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Contratos","ordem":["numero"],"fonte":"abas/emp-contratos/linhas","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"numero","l":"Número do contrato","t":"text"},{"k":"nome","l":"Contrato","t":"text"},{"k":"empresa","l":"Empresa","t":"text"},{"k":"valor","l":"Valor do empréstimo","t":"money"},{"k":"inicio","l":"Início do pagamento","t":"date"},{"k":"cond","l":"Condição","t":"text"},{"k":"parc","l":"Parcelas","t":"num"},{"k":"vparc","l":"Valor da parcela","t":"money"},{"k":"quit","l":"Data da quitação","t":"date"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Empréstimos à equipe","ordem":["-data"],"fonte":"dp-emp","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"data","l":"Data do empréstimo","t":"date"},{"k":"valor","l":"Valor emprestado","t":"money"},{"k":"parcelas","l":"Número de parcelas","t":"num"},{"k":"valorParcela","l":"Valor da parcela","t":"money"},{"k":"inicioDesc","l":"Começa a descontar em","t":"month"},{"k":"forma","l":"Como será devolvido","t":"text"},{"k":"pago","l":"Já devolvido","t":"money"},{"k":"status","l":"Situação","t":"text"},{"k":"datadev","l":"Quitado em","t":"date"},{"k":"titular","l":"Quem emprestou","t":"text"},{"k":"descricao","l":"Motivo / observações","t":"text"},{"k":"anexos","l":"Comprovantes e recibos","t":"files"}]}]},{"id":"pontos","nome":"Programas de pontos","pasta":"18iOqTQoTbgIyw8GdJPFRojN1QMypmZ7s","planilha":"1rI28kP7xzo3xfPebHc6lVb_ss6cdFAN_2oCQfIg8tko","abas":[{"nome":"Programas de pontos","ordem":["cia","prog"],"fonte":"abas/pontos/linhas","colunas":[{"k":"cia","l":"Companhia aérea","t":"text"},{"k":"prog","l":"Programa","t":"text"},{"k":"titular","l":"Titular","t":"text"},{"k":"pts","l":"Pontuação","t":"num"},{"k":"venc","l":"Próximo vencimento","t":"date"},{"k":"atual","l":"Última atualização","t":"date"},{"k":"parc","l":"Parcerias","t":"text"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"demandas","nome":"Demandas da Operação","pasta":"1AzM9aLVRzTDj3F9VV9c0U8T4r1q-LdXa","abas":[{"nome":"Em aberto","especial":"demandasAbertas"},{"nome":"Concluídas (90 dias)","especial":"demandasConcluidas"}]},{"id":"dp","nome":"DP","pasta":"1oHOA37caEBT_v9KqqIJ8PN5-zw30wtp0","abas":[{"nome":"Funcionários","filtro":"funcionarios","ordem":["nome"],"fonte":"cad-pessoas","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"relacao","l":"Função","t":"text"},{"k":"vinculo","l":"Vínculo","t":"text"},{"k":"remun","l":"Forma de remuneração","t":"text"},{"k":"local","l":"Local principal","t":"text"},{"k":"executivo","l":"Ligado a","t":"text","map":{"fernando":"Fernando","leticia":"Leticia","ambos":"Fernando e Leticia"}},{"k":"esocial","l":"eSocial","t":"text","map":{"fernando":"Fernando","leticia":"Leticia"}},{"k":"telefone","l":"Telefone","t":"text"},{"k":"email","l":"E-mail","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Pagamentos","ordem":["-competencia","pessoa"],"fonte":"dp-pag","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"competencia","l":"Competência","t":"month"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"valor","l":"Valor","t":"money"},{"k":"status","l":"Status","t":"text"},{"k":"dataPag","l":"Data do pagamento","t":"date"},{"k":"forma","l":"Forma de pagamento","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Comprovantes","t":"files"}]},{"nome":"Envio dos holerites","ordem":["-competencia","pessoa"],"fonte":"dp-env","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"competencia","l":"Competência","t":"month"},{"k":"anexos","l":"Holerite em PDF (via do empregado)","t":"files"},{"k":"status","l":"Situação","t":"text"},{"k":"enviadoEm","l":"Enviado em","t":"date"},{"k":"enviadoPara","l":"Enviado para","t":"text"},{"k":"aviso","l":"Aviso","t":"text"}]},{"nome":"Movimentações","ordem":["-data"],"fonte":"dp-mov","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"data","l":"Data","t":"date"},{"k":"dataFim","l":"Até (férias ou afastamento)","t":"date"},{"k":"valor","l":"Valor a partir desta data","t":"money"},{"k":"descricao","l":"Descrição","t":"text"},{"k":"anexos","l":"Documentos","t":"files"}]},{"nome":"Ocorrências","ordem":["-data"],"fonte":"dp-oc","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"data","l":"Data","t":"date"},{"k":"dias","l":"Dias de afastamento","t":"num"},{"k":"descricao","l":"Descrição","t":"text"},{"k":"anexos","l":"Anexos","t":"files"}]},{"nome":"Escalas","ordem":["pessoa"],"fonte":"dp-esc","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"padrao","l":"Padrão","t":"text"},{"k":"dias","l":"Dias de trabalho","t":"list"},{"k":"inicio","l":"Início da escala","t":"date"},{"k":"fim","l":"Fim da escala","t":"date"},{"k":"horario","l":"Horário","t":"text"},{"k":"local","l":"Local","t":"text"},{"k":"link","l":"Link do documento da escala","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Empréstimos à equipe","ordem":["-data"],"fonte":"dp-emp","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"data","l":"Data do empréstimo","t":"date"},{"k":"valor","l":"Valor emprestado","t":"money"},{"k":"parcelas","l":"Número de parcelas","t":"num"},{"k":"valorParcela","l":"Valor da parcela","t":"money"},{"k":"inicioDesc","l":"Começa a descontar em","t":"month"},{"k":"forma","l":"Como será devolvido","t":"text"},{"k":"pago","l":"Já devolvido","t":"money"},{"k":"status","l":"Situação","t":"text"},{"k":"datadev","l":"Quitado em","t":"date"},{"k":"titular","l":"Quem emprestou","t":"text"},{"k":"descricao","l":"Motivo / observações","t":"text"},{"k":"anexos","l":"Comprovantes e recibos","t":"files"}]}]},{"id":"fac","nome":"Facilities","pasta":"1HqO514gfBTu23CChYJIm0HSGERrX32-0","abas":[{"nome":"Vencimentos","ordem":["proxima"],"fonte":"fac-rec","colunas":[{"k":"titulo","l":"Nome","t":"text"},{"k":"ativo","l":"Casa, carro, escritório ou serviço","t":"text"},{"k":"categoria","l":"Categoria","t":"text"},{"k":"frequencia","l":"Repete","t":"text"},{"k":"proxima","l":"Próximo vencimento","t":"date"},{"k":"antecedencia","l":"Avisar com quantos dias","t":"num"},{"k":"valor","l":"Valor estimado","t":"money"},{"k":"fornecedor","l":"Prestador ou fornecedor","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Documentos","t":"files"}]},{"nome":"Chamados","ordem":["-abertura"],"fonte":"fac-ch","colunas":[{"k":"titulo","l":"O que precisa ser feito","t":"text"},{"k":"ativo","l":"Casa, carro, escritório ou serviço","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"status","l":"Status","t":"text"},{"k":"prioridade","l":"Prioridade","t":"text"},{"k":"fornecedor","l":"Prestador ou fornecedor","t":"text"},{"k":"abertura","l":"Aberto em","t":"date"},{"k":"prazo","l":"Prazo","t":"date"},{"k":"concluidoEm","l":"Concluído em","t":"date"},{"k":"custo","l":"Custo","t":"money"},{"k":"descricao","l":"Detalhes","t":"text"},{"k":"anexos","l":"Orçamentos, notas e fotos","t":"files"}]},{"nome":"Casas, carros, escritórios e serviços","ordem":["tipo","nome"],"fonte":"cad-ativos","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"ident","l":"Endereço ou placa","t":"text"},{"k":"executivo","l":"De quem","t":"text","map":{"fernando":"Fernando","leticia":"Leticia","ambos":"Fernando e Leticia"}},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"sau","nome":"Saúde","pasta":"15NWF6phkmEFlkXlopSGjtsOCaHTf1FmY","abas":[{"nome":"Consultas e exames","ordem":["-data"],"fonte":"sau-ev","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"titulo","l":"Especialidade ou descrição","t":"text"},{"k":"status","l":"Status","t":"text"},{"k":"data","l":"Data","t":"date"},{"k":"hora","l":"Horário","t":"text"},{"k":"medico","l":"Médico","t":"text"},{"k":"profissional","l":"Outro profissional ou laboratório","t":"text"},{"k":"local","l":"Local ou contato","t":"text"},{"k":"retornoEm","l":"Próximo retorno ou próxima dose","t":"date"},{"k":"valor","l":"Valor pago","t":"money"},{"k":"reembolso","l":"Reembolso do plano","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Pedidos, resultados e receitas","t":"files"}]},{"nome":"Medicamentos","ordem":["pessoa","nome"],"fonte":"sau-med","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"nome","l":"Medicamento","t":"text"},{"k":"posologia","l":"Como tomar","t":"text"},{"k":"situacao","l":"Situação","t":"text"},{"k":"proximaCompra","l":"Próxima compra","t":"date"},{"k":"intervaloDias","l":"Comprar a cada (dias)","t":"num"},{"k":"precisaReceita","l":"Precisa de receita?","t":"text"},{"k":"receitaValidade","l":"Receita válida até","t":"date"},{"k":"medico","l":"Médico que receita","t":"text"},{"k":"farmacia","l":"Onde comprar","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Receitas","t":"files"}]},{"nome":"Profissionais de saúde","ordem":["nome"],"fonte":"cad-medicos","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"especialidade","l":"Especialidade","t":"text"},{"k":"pacientes","l":"Atende","t":"list"},{"k":"secretaria","l":"Contato da clínica","t":"text"},{"k":"endereco","l":"Endereço","t":"text"},{"k":"convenio","l":"Convênio","t":"text"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"neg","nome":"Negócios","pasta":"1lNtr4p9_5HHZQ4Ntv_EULcL4nkOYD7ze","abas":[{"nome":"Obrigações","ordem":["proxima"],"fonte":"neg-obr","colunas":[{"k":"empresa","l":"Empresa","t":"text"},{"k":"titulo","l":"Obrigação","t":"text"},{"k":"categoria","l":"Categoria","t":"text"},{"k":"frequencia","l":"Repete","t":"text"},{"k":"proxima","l":"Próximo vencimento","t":"date"},{"k":"antecedencia","l":"Avisar com quantos dias","t":"num"},{"k":"valor","l":"Valor estimado","t":"money"},{"k":"fornecedor","l":"Quem cuida","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Guias e comprovantes","t":"files"}]},{"nome":"Contratos e documentos","ordem":["empresa","titulo"],"fonte":"neg-doc","colunas":[{"k":"empresa","l":"Empresa","t":"text"},{"k":"titulo","l":"Nome","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"parte","l":"Outra parte","t":"text"},{"k":"inicio","l":"Início","t":"date"},{"k":"vencimento","l":"Vencimento","t":"date"},{"k":"valor","l":"Valor","t":"money"},{"k":"status","l":"Status","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Arquivos","t":"files"}]},{"nome":"Empresas","ordem":["nome"],"fonte":"cad-empresas","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"razao","l":"Razão social","t":"text"},{"k":"cnpj","l":"CNPJ","t":"text"},{"k":"pai","l":"Unidade de negócio de","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"situacao","l":"Situação","t":"text"},{"k":"executivo","l":"De quem","t":"text","map":{"fernando":"Fernando","leticia":"Leticia","ambos":"Fernando e Leticia"}},{"k":"papelF","l":"Papel do Fernando","t":"text"},{"k":"papelL","l":"Papel da Leticia","t":"text"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"brd","nome":"Conselhos e Programas","pasta":"1GVfA72arBTG9FlYXMov5iEIcns5m3g0i","planilha":"1scJlYzAz5y1cFyZYntu10-6Rwql0fP-Xk1AhUhEZvkk","abas":[{"nome":"Conselhos e programas","ordem":["nome"],"fonte":"brd-boards","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"papel","l":"Papel","t":"text"},{"k":"executivo","l":"Quem participa","t":"exec"},{"k":"comites","l":"Comitês","t":"text"},{"k":"situacao","l":"Situação","t":"text"},{"k":"inicio","l":"Início do mandato","t":"date"},{"k":"fim","l":"Fim do mandato","t":"date"},{"k":"periodicidade","l":"Periodicidade das reuniões","t":"text"},{"k":"contato","l":"Contato da secretaria","t":"text"},{"k":"portal","l":"Portal","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Reuniões","ordem":["-data"],"fonte":"brd-reun","colunas":[{"k":"board","l":"Conselho ou programa","t":"text"},{"k":"titulo","l":"Reunião","t":"text"},{"k":"data","l":"Data","t":"date"},{"k":"hora","l":"Horário","t":"text"},{"k":"formato","l":"Formato","t":"text"},{"k":"local","l":"Link ou endereço","t":"text"},{"k":"status","l":"Status","t":"text"},{"k":"anexos","l":"Materiais","t":"files"}]}]},{"id":"eventos","nome":"Eventos","pasta":"1Smgv4DVfD5ggO-oIHX9s3kcRk6sbQJgB","planilha":"1myB15XCUJyh7HCQV8iYKYsPZyp8W4yzFYZBHuKGpnVY","abas":[{"nome":"Eventos","ordem":["data","horario"],"fonte":"age-eventos","colunas":[{"k":"executivo","l":"Agenda de","t":"exec"},{"k":"titulo","l":"Evento","t":"text"},{"k":"tema","l":"Tema","t":"text"},{"k":"data","l":"Data","t":"date"},{"k":"fim","l":"Até","t":"date"},{"k":"horario","l":"Horário","t":"text"},{"k":"formato","l":"Formato","t":"text"},{"k":"ambito","l":"Interno ou externo","t":"text"},{"k":"palestrante","l":"Palestrante?","t":"text"},{"k":"local","l":"Local","t":"text"},{"k":"status","l":"Situação","t":"text"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"fam","nome":"Família","pasta":"1AuOTadw6IAC1X2yObC6xVHuzxRfpNY2r","abas":[{"nome":"Documentos","ordem":["validade"],"fonte":"fam-doc","colunas":[{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"tipo","l":"Documento","t":"text"},{"k":"titulo","l":"Descrição","t":"text"},{"k":"emissao","l":"Emissão","t":"date"},{"k":"validade","l":"Validade","t":"date"},{"k":"antecedencia","l":"Avisar com quantos dias","t":"num"},{"k":"guardado","l":"Onde está guardado","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Cópia digitalizada","t":"files"}]},{"nome":"Eventos","ordem":["data"],"fonte":"fam-ev","colunas":[{"k":"titulo","l":"Evento","t":"text"},{"k":"pessoa","l":"Pessoa","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"data","l":"Data","t":"date"},{"k":"hora","l":"Horário","t":"text"},{"k":"local","l":"Local","t":"text"},{"k":"anual","l":"Repete todo ano","t":"check"},{"k":"obs","l":"O que precisa ser providenciado","t":"text"},{"k":"anexos","l":"Convites e arquivos","t":"files"}]},{"nome":"Pets","ordem":["nome"],"fonte":"fam-pet","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"especie","l":"Espécie","t":"text"},{"k":"executivo","l":"De quem","t":"text","map":{"fernando":"Fernando","leticia":"Leticia","ambos":"Fernando e Leticia"}},{"k":"sexo","l":"Sexo","t":"text"},{"k":"raca","l":"Raça","t":"text"},{"k":"nascimento","l":"Nascimento (aproximado serve)","t":"date"},{"k":"castrado","l":"Castrado(a)","t":"text"},{"k":"microchip","l":"Microchip","t":"text"},{"k":"veterinario","l":"Veterinário","t":"text"},{"k":"hotel","l":"Hotelzinho / creche","t":"text"},{"k":"passeador","l":"Passeador(a)","t":"text"},{"k":"alimentacao","l":"Alimentação","t":"text"},{"k":"proxVacina","l":"Próxima vacina","t":"date"},{"k":"proxVermifugo","l":"Próximo vermífugo","t":"date"},{"k":"proxAntipulgas","l":"Próximo antipulgas","t":"date"},{"k":"antecedencia","l":"Avisar com quantos dias","t":"num"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Carteira de vacinação, exames e documentos","t":"files"}]}]},{"id":"via","nome":"Viagens","pasta":"1mc3jMdVeO9xFA7X7vVlpYtTrZgVL6bpX","abas":[{"nome":"Viagens","ordem":["-inicio"],"fonte":"via-viagens","colunas":[{"k":"titulo","l":"Destino ou nome da viagem","t":"text"},{"k":"executivo","l":"Executivo","t":"text","map":{"leticia":"Leticia","fernando":"Fernando","ambos":"Fernando e Leticia"}},{"k":"viajantes","l":"Quem viaja","t":"list"},{"k":"outros","l":"Outros viajantes","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"ambito","l":"Âmbito","t":"text"},{"k":"paisNome","l":"País de destino","t":"text"},{"k":"requisitos","l":"Requisitos de entrada","t":"text"},{"k":"motivo","l":"Motivo","t":"text"},{"k":"inicio","l":"Ida","t":"date"},{"k":"fim","l":"Volta","t":"date"},{"k":"status","l":"Status","t":"text"},{"k":"agencia","l":"Agência ou quem reservou","t":"text"},{"k":"cartao","l":"Cartão da viagem","t":"text"},{"k":"orcamento","l":"Orçamento","t":"money"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Documentos da viagem","t":"files"}]},{"nome":"Reservas","ordem":["-inicio"],"fonte":"via-itens","colunas":[{"k":"viagem","l":"Viagem","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"descricao","l":"Descrição","t":"text"},{"k":"inicio","l":"Data","t":"date"},{"k":"hora","l":"Horário","t":"text"},{"k":"fim","l":"Até (hotel, carro)","t":"date"},{"k":"localizador","l":"Localizador ou reserva","t":"text"},{"k":"fornecedor","l":"Companhia, hotel ou locadora","t":"text"},{"k":"status","l":"Status","t":"text"},{"k":"valor","l":"Valor (R$)","t":"money"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Bilhete, voucher ou confirmação","t":"files"}]},{"nome":"Gastos","ordem":["-data"],"fonte":"via-gastos","colunas":[{"k":"viagem","l":"Viagem","t":"text"},{"k":"data","l":"Data","t":"date"},{"k":"descricao","l":"Descrição","t":"text"},{"k":"categoria","l":"Categoria","t":"text"},{"k":"moeda","l":"Moeda","t":"text"},{"k":"valorMoeda","l":"Valor na moeda","t":"money"},{"k":"valor","l":"Valor em R$","t":"money"},{"k":"cartao","l":"Cartão","t":"text"},{"k":"reembolsavel","l":"Reembolsável","t":"text"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Comprovante","t":"files"}]},{"nome":"Visitantes","ordem":["-chegada"],"fonte":"via-visitantes","colunas":[{"k":"nome","l":"Visitante","t":"text"},{"k":"origem","l":"Vem de","t":"text"},{"k":"paisNome","l":"País","t":"text"},{"k":"requisitos","l":"Requisitos de entrada","t":"text"},{"k":"organizacao","l":"Organização","t":"text"},{"k":"anfitriao","l":"Quem recebe","t":"text","map":{"leticia":"Leticia","fernando":"Fernando","ambos":"Fernando e Leticia"}},{"k":"motivo","l":"Motivo da visita","t":"text"},{"k":"chegada","l":"Chegada","t":"date"},{"k":"partida","l":"Partida","t":"date"},{"k":"status","l":"Status","t":"text"},{"k":"hospedagem","l":"Hospedagem","t":"text"},{"k":"transfers","l":"Transfers","t":"text"},{"k":"agenda","l":"Agenda na Camino","t":"text"},{"k":"orcamento","l":"Orçamento","t":"money"},{"k":"gasto","l":"Gasto realizado","t":"money"},{"k":"obs","l":"Observações","t":"text"},{"k":"anexos","l":"Arquivos","t":"files"}]},{"nome":"Créditos e estornos","ordem":["validade"],"fonte":"via-creditos","colunas":[{"k":"tipo","l":"Tipo","t":"text"},{"k":"emissor","l":"Companhia ou hotel","t":"text"},{"k":"pessoa","l":"Em nome de","t":"text"},{"k":"valor","l":"Valor","t":"money"},{"k":"moeda","l":"Moeda","t":"text"},{"k":"validade","l":"Válido até (crédito) ou previsão (estorno)","t":"date"},{"k":"origem","l":"De onde veio","t":"text"},{"k":"situacao","l":"Situação","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Requisitos por país","ordem":["nome"],"fonte":"via-paises","colunas":[{"k":"nome","l":"País","t":"text"},{"k":"passaporte","l":"Para passaporte","t":"text"},{"k":"visto","l":"Visto","t":"text"},{"k":"autorizacao","l":"Visto ou autorização: detalhes","t":"text"},{"k":"validadePassaporte","l":"Validade mínima do passaporte","t":"text"},{"k":"vacinas","l":"Vacinas exigidas","t":"text"},{"k":"seguro","l":"Seguro viagem","t":"text"},{"k":"outros","l":"Outras exigências","t":"text"},{"k":"itens","l":"Itens para o checklist","t":"text"},{"k":"fonte","l":"Fonte oficial (link)","t":"text"},{"k":"fonte2","l":"Outra fonte (link)","t":"text"},{"k":"verificadoEm","l":"Verificado em","t":"date"}]}]},{"id":"hoteis","nome":"Preferência de hotéis","pasta":"1HUrZhL8Vz-SquSKi2S6MSkr3riaBZ7_j","planilha":"1uJg8xuc5HFjvCjDSUnHfH-0mIrh3DSlXx_i-FwePVpA","abas":[{"nome":"Nacionais","filtro":"hoteisNacionais","ordem":["cidade","nome"],"fonte":"via-hoteis","colunas":[{"k":"nome","l":"Hotel","t":"text"},{"k":"cidade","l":"Cidade","t":"text"},{"k":"hospedes","l":"Quem se hospedou","t":"text"},{"k":"situacao","l":"Favorito","t":"favorito"},{"k":"situacao","l":"Situação","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Internacionais","filtro":"hoteisInternacionais","ordem":["cidade","nome"],"fonte":"via-hoteis","colunas":[{"k":"nome","l":"Hotel","t":"text"},{"k":"cidade","l":"Cidade","t":"text"},{"k":"paisNome","l":"País","t":"text"},{"k":"hospedes","l":"Quem se hospedou","t":"text"},{"k":"situacao","l":"Favorito","t":"favorito"},{"k":"situacao","l":"Situação","t":"text"},{"k":"obs","l":"Observações","t":"text"}]}]},{"id":"cad","nome":"Contatos de prestadores e fornecedores","pasta":"1j3QyS7T5KxOUQ9ZjgDG-0H1IPR0Xv9ll","planilha":"1mdY60eP9ddQnOC-_Ghe_GlPHXMsfe3RUAq3PZ1GT1SQ","abas":[{"nome":"Núcleo","filtro":"nucleo","ordem":["nome"],"fonte":"cad-pessoas","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"grupo","l":"Grupo","t":"text"},{"k":"relacao","l":"Relação / função","t":"text"},{"k":"executivo","l":"Ligado a","t":"exec"},{"k":"telefone","l":"Telefone","t":"text"},{"k":"email","l":"E-mail","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Funcionários","filtro":"funcionarios","ordem":["nome"],"fonte":"cad-pessoas","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"relacao","l":"Função","t":"text"},{"k":"vinculo","l":"Vínculo","t":"text"},{"k":"remun","l":"Forma de remuneração","t":"text"},{"k":"local","l":"Local principal","t":"text"},{"k":"executivo","l":"Ligado a","t":"exec"},{"k":"esocial","l":"Empregador no eSocial","t":"exec"},{"k":"telefone","l":"Telefone","t":"text"},{"k":"email","l":"E-mail","t":"text"}]},{"nome":"Casas, carros, escritórios","ordem":["nome"],"fonte":"cad-ativos","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"ident","l":"Endereço ou placa","t":"text"},{"k":"executivo","l":"De quem","t":"exec"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Pets","ordem":["nome"],"fonte":"fam-pet","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"especie","l":"Espécie","t":"text"},{"k":"executivo","l":"De quem","t":"exec"},{"k":"raca","l":"Raça","t":"text"},{"k":"veterinario","l":"Veterinário","t":"text"},{"k":"hotel","l":"Hotelzinho","t":"text"},{"k":"passeador","l":"Passeador(a)","t":"text"},{"k":"proxVacina","l":"Próxima vacina","t":"date"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Empresas","ordem":["nome"],"fonte":"cad-empresas","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"razao","l":"Razão social","t":"text"},{"k":"cnpj","l":"CNPJ","t":"text"},{"k":"pai","l":"Unidade de negócio de","t":"text"},{"k":"tipo","l":"Tipo","t":"text"},{"k":"situacao","l":"Situação","t":"text"},{"k":"executivo","l":"De quem","t":"exec"},{"k":"papelF","l":"Papel do Fernando","t":"text"},{"k":"papelL","l":"Papel da Leticia","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Prestadores sob demanda","ordem":["nome"],"fonte":"cad-prestadores","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"tipo","l":"Tipo de serviço","t":"text"},{"k":"servico","l":"Serviço em detalhe","t":"text"},{"k":"executivo","l":"Atende","t":"exec"},{"k":"contato","l":"Telefone, WhatsApp ou e-mail","t":"text"},{"k":"valor","l":"Valor de referência","t":"text"},{"k":"indicado","l":"Indicado por","t":"text"},{"k":"cadastro","l":"Pessoa física ou empresa","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Fornecedores","ordem":["nome"],"fonte":"cad-fornecedores","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"servico","l":"Serviço","t":"text"},{"k":"contato","l":"Contato","t":"text"},{"k":"obs","l":"Observações","t":"text"}]},{"nome":"Médicos","ordem":["nome"],"fonte":"cad-medicos","colunas":[{"k":"nome","l":"Nome","t":"text"},{"k":"especialidade","l":"Especialidade","t":"text"},{"k":"pacientes","l":"Atende","t":"list"},{"k":"secretaria","l":"Contato da clínica","t":"text"},{"k":"endereco","l":"Endereço","t":"text"},{"k":"convenio","l":"Convênio","t":"text"},{"k":"obs","l":"Observações","t":"text"}]}]}]};
/* CATALOGO>> */
