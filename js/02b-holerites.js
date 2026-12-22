"use strict";
/* =================== DP › Pagamentos: envio dos holerites por e-mail ===================
   Cada envio é um documento em "dp-env" (criado pela rotina da folha ou à mão, no + da aba).
   Caminho: Aguardando liberação → (a Denise libera aqui) Liberado → (o script apps-script/Painel-Holerites.gs, que roda na
   conta administrativo@leticialyle.com, manda o e-mail) Enviado. O site nunca manda e-mail: só libera.
   Os modelos de e-mail (um por tipo) e o modo de teste ficam em config/holerites. */
const HOL_ST=['Aguardando liberação','Liberado','Enviando','Enviado','Voltou','Erro'];
const HOL_TIPOS=['Salário','13º salário (1ª parcela)','13º salário (2ª parcela)','13º salário','Férias'];
REC['dp-env']={one:'envio de holerite',col:'dp-env',fem:false,fields:[
  {k:'pessoa',l:'Pessoa',ref:'equipe',req:true},
  {k:'tipo',l:'Tipo',opts:HOL_TIPOS,hint:'Define o assunto e o texto do e-mail.'},
  {k:'competencia',l:'Competência',t:'month',req:true,def:()=>S.dpMonth||ymOf(todayISO()),hint:'No 13º, use dezembro. Nas férias, o mês em que começam.'},
  {k:'anexos',l:'Holerite em PDF (via do empregado)',t:'files'},
  {k:'status',l:'Situação',opts:HOL_ST,hint:'O e-mail só sai quando estiver Liberado. Use os botões da tabela para liberar ou reenviar.'},
  {k:'enviadoEm',l:'Enviado em',t:'date'},
  {k:'enviadoPara',l:'Enviado para',hint:'Preenchido no envio. O endereço usado é o do cadastro da pessoa.'},
  {k:'aviso',l:'Aviso',long:true}]};
S.rec['dp-env']=S.rec['dp-env']||[];
S.holCfg=S.holCfg||null;S.holArm='';
/* um modelo por tipo; os campos entre chaves são preenchidos em cada envio */
const holTxt=q=>'Olá, {nome}. Tudo bem?\n\nSegue em anexo o seu '+q+'.\n\nSe tiver alguma dúvida, é só responder por aqui.\n\nObrigada,\nAdministrativo | Leticia Lyle';
const HOL_MOD=[['salario','Salário'],['decimo','13º salário'],['ferias','Férias']];
const HOL_PADRAO={teste:true,testePara:'',modelos:{
  salario:{assunto:'Holerite de {mês}',corpo:holTxt('holerite de {mês}')},
  decimo:{assunto:'Holerite do 13º salário {ano} {parcela}',corpo:holTxt('holerite do 13º salário {ano} {parcela}')},
  ferias:{assunto:'Recibo de férias',corpo:holTxt('recibo de férias')}}};
const holCfg=()=>{const c=S.holCfg||{};return Object.assign({},HOL_PADRAO,c,{modelos:Object.assign({},HOL_PADRAO.modelos,c.modelos||{})});};
/* tipo → modelo e campos: a mesma regra de modelo_ e preenche_ em Painel-Holerites.gs (mude nos dois) */
const holMod=t=>!t||t==='Salário'?'salario':/^13º/.test(t)?'decimo':t==='Férias'?'ferias':'';
function holFill(txt,r){const [y,m]=String(r.competencia||'').split('-');const p=String(r.tipo||'').match(/\((.+)\)/);
  const v={nome:fnm(r.pessoa),'mês':(m?MESL[+m-1]:'')+'/'+(y||''),ano:y||'',parcela:p?'('+p[1]+')':''};v.mes=v['mês'];
  return String(txt||'').replace(/\{(nome|mês|mes|ano|parcela)\}/gi,(_,k)=>v[k.toLowerCase()]).replace(/ +([.,;!?\n]|$)/g,'$1').replace(/ {2,}/g,' ').trim();}
/* nome do documento na tabela e na Capa (não depende do texto do modelo) */
function holDoc(r){const k=holMod(r.tipo);return k?holFill(HOL_PADRAO.modelos[k].assunto,r):r.tipo+' de '+holFill('{mês}',r);}
const holMin=s=>s.charAt(0).toLowerCase()+s.slice(1);
const holNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
/* o que impede o envio (o script confere de novo antes de mandar) */
function holFalta(r){
  const p=personById(r.pessoa);if(!p)return 'Pessoa não encontrada no cadastro';
  if(!holMod(r.tipo))return 'Não há modelo de e-mail para este tipo';
  if(!/^\S+@\S+\.\S+$/.test(String(p.email||'').trim()))return 'Sem e-mail no cadastro';
  const a=Array.isArray(r.anexos)?r.anexos:[];if(a.length!==1)return a.length?'Deixe um só arquivo':'Falta o PDF';
  if(!a[0].drive)return 'O PDF precisa estar no Drive';
  if(!holNorm(a[0].name).split(/[^a-z0-9]+/).includes(holNorm(fnm(p.id))))return 'O nome do arquivo não traz "'+fnm(p.id)+'"';
  return '';}
const holTag=r=>{const s=r.status||HOL_ST[0];return '<span class="tag '+(s==='Enviado'?'ok':s==='Voltou'||s==='Erro'?'bad':s===HOL_ST[0]?'warn':'info')+'"'+(r.aviso?' title="'+esc(r.aviso)+'"':'')+'>'+esc(s)+'</span>';};
function dpHol(ids,ym){
  const c=holCfg();const rs=recs('dp-env').filter(r=>r.competencia===ym&&ids.has(r.pessoa)).sort((a,b)=>HOL_TIPOS.indexOf(a.tipo)-HOL_TIPOS.indexOf(b.tipo)||fnm(a.pessoa).localeCompare(fnm(b.pessoa),'pt'));
  const ag=rs.filter(r=>(r.status||HOL_ST[0])===HOL_ST[0]&&!holFalta(r));
  let h='<div class="sec-h" style="margin-top:22px"><h3>Holerites por e-mail</h3><span class="cnt">'+rs.length+'</span><span class="act"><button class="btn sm ghost" data-hol-cfg>Modelos de e-mail</button>'+
    (ag.length?' <button class="btn sm primary" data-hol-lib="'+esc(ym)+'">'+(S.holArm===ym?'Confirmar envio de '+ag.length:'Enviar holerites ('+ag.length+')')+'</button>':'')+'</span></div>';
  if(c.teste)h+='<div class="dp-av"><div><b>Teste</b><span>Modo de teste ligado: nada vai para as funcionárias. '+(c.testePara?'Os envios liberados vão só para '+esc(c.testePara)+'.':'Escolha em "Modelos de e-mail" o endereço que recebe os testes.')+'</span></div></div>';
  if(!rs.length)return h+'<ul class="list"><li><div class="empty"><b>Nenhum holerite para enviar em '+esc(fmtYmL(ym))+'</b>A rotina da folha deixa os holerites aqui quando a BHub manda o fechamento. Para incluir à mão, use + Novo › Holerite para enviar.</div></li></ul>';
  h+='<div class="tbl-wrap" style="overflow:auto;min-height:0"><table class="pac esc-t"><thead><tr><th style="text-align:left!important">Holerite</th><th>E-mail</th><th>Arquivo</th><th>Situação</th><th>Enviado em</th><th>Ação</th></tr></thead><tbody>'+rs.map(r=>{
    const p=personById(r.pessoa),f=holFalta(r),s=r.status||HOL_ST[0],a=(r.anexos||[])[0];
    const env=r.enviadoEm?esc(fmtDateFull(r.enviadoEm)):'<span class="sub">—</span>';
    const ac=s===HOL_ST[0]?(f?'<span class="sub">'+esc(f)+'</span>':'<button class="btn sm" data-hol-um="'+esc(r.id)+'">'+(S.holArm===r.id?'Confirmar':'Enviar')+'</button>'):
      s==='Liberado'?'<button class="btn sm ghost" data-hol-volta="'+esc(r.id)+'">Cancelar envio</button>':
      s==='Enviando'?'<span class="sub">—</span>':(f?'<span class="sub">'+esc(f)+'</span>':'<button class="btn sm ghost" data-hol-um="'+esc(r.id)+'">'+(S.holArm===r.id?'Confirmar reenvio':'Reenviar')+'</button>');
    return '<tr data-rec="dp-env:'+esc(r.id)+'" tabindex="0" style="cursor:pointer"><td style="text-align:left!important"><b style="font-weight:600">'+esc(fnm(r.pessoa))+'</b> · '+esc(holDoc(r))+'</td><td>'+(p&&p.email?esc(p.email):'<span class="sub">—</span>')+'</td><td>'+(a&&a.url?'<a href="'+esc(a.url)+'" target="_blank" rel="noopener" class="lnk" data-hol-pdf>Ver PDF</a>':'<span class="sub">—</span>')+'</td><td>'+holTag(r)+'</td><td>'+env+'</td><td>'+ac+'</td></tr>';}).join('')+'</tbody></table></div>';
  return h+'<p class="hint">Abra cada PDF antes de enviar. Depois da confirmação, o e-mail sai pelo administrativo@leticialyle.com em até 15 minutos.</p>';
}
/* libera só o que ainda está na situação em que apareceu na tela */
async function holLiberar(l){
  const c=holCfg();if(c.teste&&!/^\S+@\S+\.\S+$/.test(String(c.testePara||'').trim())){toast('Escolha o endereço dos testes em "Modelos de e-mail".');return;}
  const now=new Date().toISOString();let n=0;
  try{for(const r of l){if(holFalta(r))continue;await S.db.collection('dp-env').doc(r.id).update({status:'Liberado',liberadoEm:now,aviso:'',atualizadoEm:now});n++;}
    toast(n+(n===1?' holerite liberado':' holerites liberados')+(c.teste?' · teste':'')+'. O e-mail sai em até 15 minutos.');}
  catch(e){toast('Não foi possível liberar agora. Tente de novo.');}
}
function holCfgForm(){
  if(!S.db){toast('Os dados não estão disponíveis nesta visualização.');return;}
  const c=holCfg();dr={type:'holcfg'};
  drawerShell('Modelos de e-mail dos holerites',HOL_MOD.map(([k,l])=>'<h4 style="margin:14px 0 8px">'+esc(l)+'</h4><div class="fld"><label for="hol-as-'+k+'">Assunto</label><input id="hol-as-'+k+'" type="text" value="'+esc(c.modelos[k].assunto)+'" autocomplete="off"></div>'+
    '<div class="fld"><label for="hol-co-'+k+'">Texto</label><textarea id="hol-co-'+k+'" style="min-height:190px">'+esc(c.modelos[k].corpo)+'</textarea></div>').join('')+
    '<p class="hint">Campos preenchidos sozinhos em cada envio: {nome} (primeiro nome), {mês} (dezembro/2026), {ano} (2026) e {parcela} (1ª ou 2ª parcela do 13º).</p>'+
    '<label class="check-row"><input type="checkbox" id="hol-te"'+(c.teste?' checked':'')+'><span>Modo de teste (não envia às funcionárias)</span></label>'+
    '<div class="fld"><label for="hol-tp">Quem recebe os testes</label><input id="hol-tp" type="email" value="'+esc(c.testePara)+'" placeholder="seu e-mail" autocomplete="off"></div>',
    '<span class="grow"></span><button class="btn" data-close>Cancelar</button><button class="btn primary" data-hol-salva>Salvar</button>',false);
}
async function holCfgSalva(){
  const v=id=>$('#'+id).value.trim();const o={modelos:{},teste:$('#hol-te').checked,testePara:v('hol-tp'),atualizadoEm:new Date().toISOString()};
  for(const [k,l] of HOL_MOD){const m={assunto:v('hol-as-'+k),corpo:v('hol-co-'+k)};if(!m.assunto||!m.corpo){toast('Preencha o assunto e o texto de '+l+'.');return;}
    const x=(m.assunto+m.corpo).match(/\{(?!(?:nome|mês|mes|ano|parcela)\})[^}]*\}/i);if(x){toast('Campo desconhecido em '+l+': '+x[0]);return;}o.modelos[k]=m;}
  if(o.teste&&!/^\S+@\S+\.\S+$/.test(o.testePara)){toast('Informe quem recebe os testes.');return;}
  /* trocar teste por envio real não pode levar junto o que foi liberado como teste */
  if(holCfg().teste!==o.teste&&recs('dp-env').some(r=>r.status==='Liberado'||r.status==='Enviando')){toast('Há envios em andamento. Espere saírem ou cancele antes de mudar o modo de teste.');return;}
  try{await S.db.doc('config/holerites').set(o);S.holCfg=o;closeDrawer();toast('Modelos salvos');renderDP();}
  catch(e){toast('Não foi possível salvar agora. Tente de novo.');}
}
document.addEventListener('click',e=>{
  const t=e.target.closest&&e.target.closest('[data-hol-cfg],[data-hol-lib],[data-hol-um],[data-hol-volta],[data-hol-salva],[data-hol-pdf]');
  if(!t){if(S.holArm){S.holArm='';if(S.view==='dp')setTimeout(()=>{if(S.view==='dp')renderDP();},0);}return;}
  e.stopPropagation();const d=t.dataset;
  if(d.holPdf!=null)return;
  if(d.holCfg!=null)return holCfgForm();
  if(d.holSalva!=null)return holCfgSalva();
  if(!S.db)return;
  if(d.holVolta!=null){const now=new Date().toISOString();S.db.collection('dp-env').doc(d.holVolta).update({status:HOL_ST[0],atualizadoEm:now}).then(()=>toast('Envio cancelado')).catch(()=>toast('Não foi possível cancelar agora.'));return;}
  const k=d.holLib||d.holUm;if(S.holArm!==k){S.holArm=k;return renderDP();}
  S.holArm='';const ids=new Set(dpFiltered().map(p=>p.id));
  holLiberar(d.holUm?recs('dp-env').filter(r=>r.id===k):recs('dp-env').filter(r=>r.competencia===k&&ids.has(r.pessoa)&&(r.status||HOL_ST[0])===HOL_ST[0])).then(renderDP);
},true);
/* Capa: o que espera liberação, o que voltou ou deu erro, e envio liberado que não saiu (script parado) */
function holCapa(attention,t0){
  const G={};recs('dp-env').forEach(r=>{const p=personById(r.pessoa);if(p&&!ownerOk(p.executivo))return;const s=r.status||HOL_ST[0];
    if(s===HOL_ST[0])(G[r.competencia]=G[r.competencia]||[]).push(r);
    else if(s==='Voltou'||s==='Erro')attention.push({sev:'bad',kind:'DP',title:fnm(r.pessoa)+' · '+holMin(holDoc(r)),meta:[['bad',s==='Voltou'?'O e-mail voltou':'O e-mail não saiu']],right:'',go:'dp',goPg:r.competencia,sort:t0});
    else if(r.liberadoEm&&Date.now()-Date.parse(r.liberadoEm)>2*36e5&&(s==='Liberado'||s==='Enviando'))attention.push({sev:'bad',kind:'DP',title:fnm(r.pessoa)+' · '+holMin(holDoc(r)),meta:[['bad','Liberado e ainda não saiu']],right:'',go:'dp',goPg:r.competencia,sort:t0});});
  Object.keys(G).sort().forEach(ym=>attention.push({sev:'warn',kind:'DP',title:'Enviar holerites de '+holMin(fmtYmL(ym))+' ('+G[ym].length+')',meta:[['warn','Aguardando liberação']],right:'',go:'dp',goPg:ym,sort:t0}));
}
