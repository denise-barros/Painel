#!/usr/bin/env node
/* =================== Catálogo das exportações diárias para planilhas ===================
   Gera exportacoes.json (na raiz do site), que o script do Google apps-script/Painel-Exportacoes.gs
   lê todo dia para saber QUAIS planilhas atualizar, em QUE pasta do Drive, com QUAIS abas e colunas.

   As colunas vêm do próprio site (REC e CAD em js/, TABS em modulos/financeiro.html), para a planilha
   ter os mesmos títulos da tela. O que muda de um tema para outro (nome do arquivo, pasta, abas) está
   em ARQUIVOS, logo abaixo.

   Quando rodar: sempre que uma tela ganhar, perder ou renomear colunas, ou quando um tema novo for
   criado. Rode na raiz do repositório:  node tools/gerar-exportacoes.js
   Ele também atualiza a cópia de reserva embutida no fim de apps-script/Painel-Exportacoes.gs.

   Campos que NUNCA vão para planilha: SEM_NUNCA (senhas, logins, onde está a senha). */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..');
const SEM_NUNCA = ['acesso', 'login', 'cofre', 'senha', 'codigo', 'honorarios', 'meses', 'hist'];

/* pastas do Drive (as mesmas de js/10-drive.js e js/11-viagens.js) */
const P = {
  cronograma: '1CtbDX37o3QFYYv7obfev-dn2BcMfVwWk', solicitacoes: '1Wh1L4aDLKxGeExjTXu0Dn323hB4wyuPx',
  cartoes: '17Vjh2tzFVVdZq6HAUkWZHdSiTTtJO323', assinaturas: '1qxpkSGGgohQDQSyqPlzJY-Z2EoBbWcuy',
  reembMed: '14Im_DxVWwbyafptASawDXxSsifDx3ArF', reembCorp: '11qQwQzb5RAfJ5WelZeC856h7ISjW5rEc',
  repasses: '12oYGfdMGbnOFf7FSKNNPVDSvhmoCVDNa', emprestimos: '1Ssfy4z49tWtKFDBBHlYhstRtbo6luWGp',
  sec: '1AzM9aLVRzTDj3F9VV9c0U8T4r1q-LdXa', dp: '1oHOA37caEBT_v9KqqIJ8PN5-zw30wtp0', fac: '1HqO514gfBTu23CChYJIm0HSGERrX32-0',
  sau: '15NWF6phkmEFlkXlopSGjtsOCaHTf1FmY', fam: '1AuOTadw6IAC1X2yObC6xVHuzxRfpNY2r', neg: '1lNtr4p9_5HHZQ4Ntv_EULcL4nkOYD7ze',
  brd: '1GVfA72arBTG9FlYXMov5iEIcns5m3g0i', via: '1mc3jMdVeO9xFA7X7vVlpYtTrZgVL6bpX', cad: '1j3QyS7T5KxOUQ9ZjgDG-0H1IPR0Xv9ll',
  age: '1Smgv4DVfD5ggO-oIHX9s3kcRk6sbQJgB',
  pontos: '18iOqTQoTbgIyw8GdJPFRojN1QMypmZ7s', hoteis: '1HUrZhL8Vz-SquSKi2S6MSkr3riaBZ7_j'
};

/* Cada aba: {nome, fonte} e uma destas formas de colunas:
   fin:'<tabela do Financeiro>' | rec:'<registro de REC>' | cad:'<aba de Cadastros>'  → colunas da tela
   colunas:[[campo, título, tipo]]  → colunas escritas à mão (planilhas que já existiam com esse formato)
   especial:'<nome>'  → aba calculada pelo script (Contas do mês, Faturas, Previsão, Demandas)
   sem:[campos] tira colunas; filtro:'<nome>' usa um filtro do script; ordem:[campos]. */
const ARQUIVOS = [
  /* ---------- Financeiro ---------- */
  { id: 'contas', nome: 'Contas a pagar ({mes})', pasta: P.cronograma, mensal: 'contas', abas: [
    { nome: 'Contas do mês', especial: 'contasMes' },
    { nome: 'Cadastro de contas', fin: 'cronograma', sem: ['endereco'], ordem: ['venc', 'despesa'] }] },
  { id: 'cartoes', nome: 'Cartões ({mes})', pasta: P.cartoes, subpastaMes: true, mensal: 'cartoes', abas: [
    { nome: 'Faturas', especial: 'faturas' },
    { nome: 'Parcelas', fin: 'parcelas', sem: ['atual'], filtro: 'parcelasAtivas', ordem: ['cartao', 'descr'] },
    { nome: 'Previsão', especial: 'previsao' }] },
  { id: 'assinaturas', nome: 'Assinaturas', pasta: P.assinaturas, abas: [
    { nome: 'Assinaturas', fin: 'assin-cad', ordem: ['titular', 'tipo', 'descr'] },
    { nome: 'Cobranças', fin: 'assinaturas', ordem: ['-data', 'descr'] }] },
  { id: 'solicitacoes', nome: 'Solicitações de pagamento', pasta: P.solicitacoes, abas: [
    { nome: 'Solicitações', fin: 'solicitacoes', ordem: ['-data'] }] },
  { id: 'reemb-med', nome: 'Reembolsos médicos', pasta: P.reembMed, abas: [
    { nome: 'Solicitações SulAmérica', fin: 'reemb-med', ordem: ['-data'] }] },
  { id: 'reemb-corp', nome: 'Reembolsos corporativos', pasta: P.reembCorp, abas: [
    { nome: 'Gastos', fin: 'reemb-corp', ordem: ['-data'] },
    { nome: 'Contratos', fin: 'reemb-contratos', ordem: ['numero'] }] },
  { id: 'repasses', nome: 'Repasses', pasta: P.repasses, abas: [
    { nome: 'Fechamentos do Fernando', fin: 'rep-fech', ordem: ['-mes'] },
    { nome: 'Transferências recebidas', fin: 'rep-transf', ordem: ['-data'] },
    { nome: 'Fernando x Leticia', fin: 'rep-contas', ordem: ['lado', 'item'] },
    { nome: 'Devoluções', fin: 'rep-dev', ordem: ['-data'] },
    { nome: 'Luciano por competência', fin: 'rep-luc-env', ordem: ['-mes'] },
    { nome: 'Despesas do Luciano', fin: 'rep-luc', ordem: ['-mes', 'ordem'] },
    { nome: 'Leticia x Evandro', fin: 'rep-evandro', ordem: ['-data'] }] },
  { id: 'emprestimos', nome: 'Empréstimos', pasta: P.emprestimos, abas: [
    { nome: 'Empréstimos', fin: 'emprestimos', ordem: ['-data'] },
    { nome: 'Contratos', fin: 'emp-contratos', ordem: ['numero'] },
    { nome: 'Empréstimos à equipe', rec: 'dp-emp', ordem: ['-data'] }] },
  { id: 'pontos', nome: 'Programas de pontos', pasta: P.pontos, planilha: '1rI28kP7xzo3xfPebHc6lVb_ss6cdFAN_2oCQfIg8tko', abas: [
    { nome: 'Programas de pontos', fonte: 'abas/pontos/linhas', ordem: ['cia', 'prog'], colunas: [
      ['cia', 'Companhia aérea'], ['prog', 'Programa'], ['titular', 'Titular'], ['pts', 'Pontuação', 'num'], ['venc', 'Próximo vencimento', 'date'],
      ['atual', 'Última atualização', 'date'], ['parc', 'Parcerias'], ['obs', 'Observações']] }] },
  /* ---------- Operação ---------- */
  { id: 'demandas', nome: 'Demandas da Operação', pasta: P.sec, abas: [
    { nome: 'Em aberto', especial: 'demandasAbertas' },
    { nome: 'Concluídas (90 dias)', especial: 'demandasConcluidas' }] },
  /* ---------- DP ---------- */
  { id: 'dp', nome: 'DP', pasta: P.dp, abas: [
    { nome: 'Funcionários', cad: 'funcionarios', filtro: 'funcionarios', ordem: ['nome'] },
    { nome: 'Pagamentos', rec: 'dp-pag', ordem: ['-competencia', 'pessoa'] },
    { nome: 'Envio dos holerites', rec: 'dp-env', ordem: ['-competencia', 'pessoa'] },
    { nome: 'Movimentações', rec: 'dp-mov', ordem: ['-data'] },
    { nome: 'Ocorrências', rec: 'dp-oc', ordem: ['-data'] },
    { nome: 'Escalas', rec: 'dp-esc', ordem: ['pessoa'] },
    { nome: 'Empréstimos à equipe', rec: 'dp-emp', ordem: ['-data'] }] },
  /* ---------- Facilities ---------- */
  { id: 'fac', nome: 'Facilities', pasta: P.fac, abas: [
    { nome: 'Vencimentos', rec: 'fac-rec', ordem: ['proxima'] },
    { nome: 'Chamados', rec: 'fac-ch', ordem: ['-abertura'] },
    { nome: 'Casas, carros, escritórios e serviços', cad: 'ativos', ordem: ['tipo', 'nome'] }] },
  /* ---------- Saúde ---------- */
  { id: 'sau', nome: 'Saúde', pasta: P.sau, abas: [
    { nome: 'Consultas e exames', rec: 'sau-ev', ordem: ['-data'] },
    { nome: 'Medicamentos', rec: 'sau-med', ordem: ['pessoa', 'nome'] },
    { nome: 'Profissionais de saúde', cad: 'medicos', ordem: ['nome'] }] },
  /* ---------- Negócios ---------- */
  { id: 'neg', nome: 'Negócios', pasta: P.neg, abas: [
    { nome: 'Obrigações', rec: 'neg-obr', ordem: ['proxima'] },
    { nome: 'Contratos e documentos', rec: 'neg-doc', ordem: ['empresa', 'titulo'] },
    { nome: 'Empresas', cad: 'empresas', ordem: ['nome'] }] },
  /* ---------- Conselhos e Programas (planilha que já existia) ---------- */
  { id: 'brd', nome: 'Conselhos e Programas', pasta: P.brd, planilha: '1scJlYzAz5y1cFyZYntu10-6Rwql0fP-Xk1AhUhEZvkk', abas: [
    { nome: 'Conselhos e programas', fonte: 'brd-boards', ordem: ['nome'], colunas: [
      ['nome', 'Nome'], ['tipo', 'Tipo'], ['papel', 'Papel'], ['executivo', 'Quem participa', 'exec'], ['comites', 'Comitês'],
      ['situacao', 'Situação'], ['inicio', 'Início do mandato', 'date'], ['fim', 'Fim do mandato', 'date'],
      ['periodicidade', 'Periodicidade das reuniões'], ['contato', 'Contato da secretaria'], ['portal', 'Portal'], ['obs', 'Observações']] },
    { nome: 'Reuniões', rec: 'brd-reun', sem: ['pauta', 'ata'], ordem: ['-data'] }] },
  /* ---------- Agenda (planilha que já existia; a rotina de gestão continua na tarefa de segunda) ---------- */
  { id: 'eventos', nome: 'Eventos', pasta: P.age, planilha: '1myB15XCUJyh7HCQV8iYKYsPZyp8W4yzFYZBHuKGpnVY', abas: [
    { nome: 'Eventos', fonte: 'age-eventos', ordem: ['data', 'horario'], colunas: [
      ['executivo', 'Agenda de', 'exec'], ['titulo', 'Evento'], ['tema', 'Tema'], ['data', 'Data', 'date'], ['fim', 'Até', 'date'],
      ['horario', 'Horário'], ['formato', 'Formato'], ['ambito', 'Interno ou externo'], ['palestrante', 'Palestrante?'],
      ['local', 'Local'], ['status', 'Situação'], ['obs', 'Observações']] }] },
  /* ---------- Família ---------- */
  { id: 'fam', nome: 'Família', pasta: P.fam, abas: [
    { nome: 'Documentos', rec: 'fam-doc', ordem: ['validade'] },
    { nome: 'Eventos', rec: 'fam-ev', ordem: ['data'] },
    { nome: 'Pets', rec: 'fam-pet', ordem: ['nome'] }] },
  /* ---------- Viagens ---------- */
  { id: 'via', nome: 'Viagens', pasta: P.via, abas: [
    { nome: 'Viagens', rec: 'via', ordem: ['-inicio'] },
    { nome: 'Reservas', rec: 'via-item', ordem: ['-inicio'] },
    { nome: 'Gastos', rec: 'via-gasto', ordem: ['-data'] },
    { nome: 'Visitantes', rec: 'via-vis', ordem: ['-chegada'] },
    { nome: 'Créditos e estornos', rec: 'via-cred', sem: ['codigo'], ordem: ['validade'] },
    { nome: 'Requisitos por país', rec: 'via-pais', ordem: ['nome'] }] },
  { id: 'hoteis', nome: 'Preferência de hotéis', pasta: P.hoteis, planilha: '1uJg8xuc5HFjvCjDSUnHfH-0mIrh3DSlXx_i-FwePVpA', abas: [
    { nome: 'Nacionais', fonte: 'via-hoteis', filtro: 'hoteisNacionais', ordem: ['cidade', 'nome'], colunas: [
      ['nome', 'Hotel'], ['cidade', 'Cidade'], ['hospedes', 'Quem se hospedou'], ['situacao', 'Favorito', 'favorito'],
      ['situacao', 'Situação'], ['obs', 'Observações']] },
    { nome: 'Internacionais', fonte: 'via-hoteis', filtro: 'hoteisInternacionais', ordem: ['cidade', 'nome'], colunas: [
      ['nome', 'Hotel'], ['cidade', 'Cidade'], ['paisNome', 'País'], ['hospedes', 'Quem se hospedou'],
      ['situacao', 'Favorito', 'favorito'], ['situacao', 'Situação'], ['obs', 'Observações']] }] },
  /* ---------- Cadastros (planilha que já existia) ---------- */
  { id: 'cad', nome: 'Contatos de prestadores e fornecedores', pasta: P.cad, planilha: '1mdY60eP9ddQnOC-_Ghe_GlPHXMsfe3RUAq3PZ1GT1SQ', abas: [
    { nome: 'Núcleo', fonte: 'cad-pessoas', filtro: 'nucleo', ordem: ['nome'], colunas: [
      ['nome', 'Nome'], ['grupo', 'Grupo'], ['relacao', 'Relação / função'], ['executivo', 'Ligado a', 'exec'],
      ['telefone', 'Telefone'], ['email', 'E-mail'], ['obs', 'Observações']] },
    { nome: 'Funcionários', fonte: 'cad-pessoas', filtro: 'funcionarios', ordem: ['nome'], colunas: [
      ['nome', 'Nome'], ['relacao', 'Função'], ['vinculo', 'Vínculo'], ['remun', 'Forma de remuneração'], ['local', 'Local principal'],
      ['executivo', 'Ligado a', 'exec'], ['esocial', 'Empregador no eSocial', 'exec'], ['telefone', 'Telefone'], ['email', 'E-mail']] },
    { nome: 'Casas, carros, escritórios', fonte: 'cad-ativos', ordem: ['nome'], colunas: [
      ['nome', 'Nome'], ['tipo', 'Tipo'], ['ident', 'Endereço ou placa'], ['executivo', 'De quem', 'exec'], ['obs', 'Observações']] },
    { nome: 'Pets', fonte: 'fam-pet', ordem: ['nome'], colunas: [
      ['nome', 'Nome'], ['especie', 'Espécie'], ['executivo', 'De quem', 'exec'], ['raca', 'Raça'], ['veterinario', 'Veterinário'],
      ['hotel', 'Hotelzinho'], ['passeador', 'Passeador(a)'], ['proxVacina', 'Próxima vacina', 'date'], ['obs', 'Observações']] },
    { nome: 'Empresas', fonte: 'cad-empresas', ordem: ['nome'], colunas: [
      ['nome', 'Nome'], ['razao', 'Razão social'], ['cnpj', 'CNPJ'], ['pai', 'Unidade de negócio de'], ['tipo', 'Tipo'],
      ['situacao', 'Situação'], ['executivo', 'De quem', 'exec'], ['papelF', 'Papel do Fernando'], ['papelL', 'Papel da Leticia'], ['obs', 'Observações']] },
    { nome: 'Prestadores sob demanda', fonte: 'cad-prestadores', ordem: ['nome'], colunas: [
      ['nome', 'Nome'], ['tipo', 'Tipo de serviço'], ['servico', 'Serviço em detalhe'], ['executivo', 'Atende', 'exec'],
      ['contato', 'Telefone, WhatsApp ou e-mail'], ['valor', 'Valor de referência'], ['indicado', 'Indicado por'],
      ['cadastro', 'Pessoa física ou empresa'], ['obs', 'Observações']] },
    { nome: 'Fornecedores', fonte: 'cad-fornecedores', ordem: ['nome'], colunas: [
      ['nome', 'Nome'], ['servico', 'Serviço'], ['contato', 'Contato'], ['obs', 'Observações']] },
    { nome: 'Médicos', cad: 'medicos', ordem: ['nome'] }] }
];

/* ---------- servidor local só para o navegador ler os arquivos do site ---------- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
function servir() {
  return new Promise(res => {
    const s = http.createServer((q, r) => {
      const u = decodeURIComponent(q.url.split('?')[0]);
      const f = path.join(RAIZ, u === '/' ? 'index.html' : u);
      if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    });
    s.listen(0, '127.0.0.1', () => res(s));
  });
}

/* tipos do site → tipos da planilha: date, month, money, num, exec, files, check, list, text */
function tipo(t, ct) {
  t = t === 'calc' ? (ct || 'text') : t;
  if (['date', 'month', 'money', 'num', 'files', 'check'].includes(t)) return t;
  if (t === 'people' || t === 'days') return 'list';
  return 'text';
}

(async () => {
  const srv = await servir();
  const base = 'http://127.0.0.1:' + srv.address().port;
  const br = await chromium.launch();
  const pg = await br.newPage();
  pg.on('pageerror', () => {});
  await pg.goto(base + '/index.html');
  await pg.waitForFunction(() => typeof REC !== 'undefined' && typeof CAD !== 'undefined', null, { timeout: 20000 });
  const site = await pg.evaluate(() => {
    const campo = f => {
      const o = { k: f.k, l: f.l, t: f.t || 'text' };
      if (f.lab && Array.isArray(f.opts)) { const m = {}; f.opts.forEach(v => { if (v === '' || v == null) return; try { const x = f.lab(v); if (x != null && String(x) !== String(v)) m[v] = String(x).replace('Fernando Shayer', 'Fernando').replace('Leticia Lyle', 'Leticia'); } catch (e) {} }); if (Object.keys(m).length) o.map = m; }
      return o;
    };
    const rec = {}; for (const k in REC) rec[k] = { col: REC[k].col, campos: REC[k].fields.map(campo) };
    const cad = {}; CAD_TABS.forEach(t => {
      const def = t.rec ? REC[t.rec] : CAD[t.c];
      const col = t.rec ? REC[t.rec].col : CAD[t.c].col;
      const all = def.fields.map(campo);
      const keys = t.cols || def.cols || all.map(f => f.k);
      const ren = typeof CAD_COL_L !== 'undefined' ? CAD_COL_L : {};
      cad[t.k] = { col, campos: keys.map(k => { const f = all.find(x => x.k === k) || { k, l: k, t: 'text' }; return ren[k] && ren[k][t.k] ? Object.assign({}, f, { l: ren[k][t.k] }) : f; }) };
    });
    return { rec, cad, exec: typeof EXEC !== 'undefined' ? EXEC : {} };
  });
  await pg.goto(base + '/modulos/financeiro.html');
  await pg.waitForFunction(() => Array.isArray(window.__FIN_TABS), null, { timeout: 20000 });
  site.fin = await pg.evaluate(() => {
    const o = {};
    window.__FIN_TABS.forEach(t => (t.tables || []).forEach(tb => {
      o[tb.id] = { col: 'abas/' + tb.id + '/linhas', sort: tb.sort || '', campos: tb.cols.map(c => ({ k: c.k, l: c.l, t: c.t, ct: c.ct || '' })) };
    }));
    return o;
  });
  await br.close(); srv.close();

  const faltas = [];
  const arquivos = ARQUIVOS.map(a => Object.assign({}, a, {
    abas: a.abas.map(ab => {
      const out = { nome: ab.nome };
      ['especial', 'filtro', 'ordem'].forEach(k => { if (ab[k]) out[k] = ab[k]; });
      if (ab.especial) return out;
      let fonte, campos;
      if (ab.colunas) { fonte = ab.fonte; campos = ab.colunas.map(([k, l, t]) => ({ k, l, t: t || 'text' })); }
      else {
        const def = ab.fin ? site.fin[ab.fin] : ab.rec ? site.rec[ab.rec] : site.cad[ab.cad];
        if (!def) { faltas.push(a.nome + ' › ' + ab.nome); return null; }
        fonte = def.col;
        const sem = SEM_NUNCA.concat(ab.sem || []);
        campos = def.campos.filter(c => !sem.includes(c.k)).map(c => {
          const o = { k: c.k, l: c.l, t: tipo(c.t, c.ct) };
          if (c.t === 'calc') o.calc = c.k;
          if (c.map) o.map = c.map;
          return o;
        });
      }
      if (ab.fin === 'parcelas') campos.forEach(c => { if (c.calc) c.calc = 'parc_' + c.k; });
      if (ab.fin === 'emprestimos') campos.forEach(c => { if (c.calc) c.calc = 'emp_' + c.k; });
      if (ab.fin === 'rep-evandro') campos.forEach(c => { if (c.calc) c.calc = 'evd_' + c.k; });
      out.fonte = fonte; out.colunas = campos;
      return out;
    }).filter(Boolean)
  }));
  if (faltas.length) { console.error('Abas sem definição no site: ' + faltas.join('; ')); process.exit(1); }

  const cat = { versao: 1, geradoEm: new Date().toISOString(), executivos: { fernando: 'Fernando', leticia: 'Leticia', ambos: 'Fernando e Leticia' }, nunca: SEM_NUNCA, arquivos };
  const json = JSON.stringify(cat, null, 1);
  fs.writeFileSync(path.join(RAIZ, 'exportacoes.json'), json + '\n');

  /* cópia de reserva dentro do script do Google, para o caso de o site estar fora do ar */
  const gs = path.join(RAIZ, 'apps-script', 'Painel-Exportacoes.gs');
  if (fs.existsSync(gs)) {
    const s = fs.readFileSync(gs, 'utf8');
    const ini = '/* <<CATALOGO */', fim = '/* CATALOGO>> */';
    const a = s.indexOf(ini), b = s.indexOf(fim);
    if (a >= 0 && b > a) fs.writeFileSync(gs, s.slice(0, a + ini.length) + '\nvar CATALOGO_RESERVA = ' + JSON.stringify(cat) + ';\n' + s.slice(b));
  }
  const n = arquivos.reduce((t, a) => t + a.abas.length, 0);
  console.log('exportacoes.json: ' + arquivos.length + ' planilhas, ' + n + ' abas.');
})().catch(e => { console.error(e); process.exit(1); });
