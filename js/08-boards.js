"use strict";
/* =================== Boards (conselhos) =================== */
Object.assign(REC,{
  'brd':{one:'conselho ou programa',col:'brd-boards',fem:false,fields:[
    {k:'nome',l:'Organização ou conselho',req:true,ph:'Ex.: Conselho da Fundação X'},
    {k:'tipo',l:'Tipo',opts:['','Conselho de administração','Conselho diretivo','Conselho deliberativo ou curador','Conselho consultivo','Conselho fiscal','Comitê','Diretoria','Programa ou fellowship','Comunidade ou rede','Outro']},
    {k:'executivo',l:'Quem participa',opts:['fernando','leticia','ambos'],lab:v=>EXEC[v]},
    {k:'papel',l:'Papel',opts:['','Presidente do conselho','Vice-presidente do conselho','Conselheiro(a)','Diretor(a) presidente','Diretor(a) vice-presidente','Diretor(a)','Coordenador(a) de comitê','Membro de comitê','Membro','Observador(a)','Outro']},
    {k:'comites',l:'Comitês',ph:'Ex.: Auditoria, Pessoas'},
    {k:'situacao',l:'Situação',opts:['Ativo','Encerrado']},
    {k:'inicio',l:'Início do mandato',t:'date'},
    {k:'fim',l:'Fim do mandato',t:'date'},
    {k:'periodicidade',l:'Reuniões',opts:['Semanal','Quinzenal','Mensal','Bimestral','Trimestral','Semestral','Anual','Sob demanda']},
    {k:'honorarios',l:'Honorários por mês',t:'money'},
    {k:'contato',l:'Contato da secretaria',ph:'Nome, e-mail ou telefone'},
    {k:'portal',l:'Portal ou pasta de materiais',ph:'Endereço do portal ou da pasta'},
    {k:'obs',l:'Observações',long:true},
    {k:'anexos',l:'Documentos (termo de posse, regimento)',t:'files'}]},
  'brd-reun':{one:'reunião',col:'brd-reun',fem:true,fields:[
    {k:'board',l:'Conselho ou programa',ref:'boards',req:true},
    {k:'titulo',l:'Reunião',req:true,def:()=>'Reunião ordinária',ph:'Ex.: Reunião ordinária, Comitê de auditoria'},
    {k:'data',l:'Data',t:'date',req:true},
    {k:'hora',l:'Horário',t:'time'},
    {k:'formato',l:'Formato',opts:['','Online','Presencial','Híbrido'],hint:'Se ficar em branco, o Painel deduz: link vira Online, endereço vira Presencial.'},
    {k:'local',l:'Link ou endereço',ph:'Cole o link da reunião ou o endereço'},
    {k:'status',l:'Status',opts:['Agendada','Realizada','Cancelada']},
    {k:'pauta',l:'Pauta',long:true},
    {k:'ata',l:'Anotações',long:true},
    {k:'anexos',l:'Materiais',t:'files'}]}
});
S.rec['brd']=S.rec['brd']||[];S.rec['brd-reun']=S.rec['brd-reun']||[];
Object.assign(S,{brdTab:'agenda',brdB:'',brdExec:''});
try{const u=JSON.parse(localStorage.getItem('ce-ui')||'{}');if(u.brdTab)S.brdTab=u.brdTab;}catch(e){}
const boardById=id=>recs('brd').find(b=>b.id===id);
const boardsAll=()=>recs('brd').slice().sort((a,b)=>((a.situacao==='Encerrado')-(b.situacao==='Encerrado'))||String(a.nome||'').localeCompare(String(b.nome||''),'pt'));
const brdOwnerOk=id=>{const b=boardById(id);return !b||ownerOk(b.executivo);};
function brdExecOk(b){const x=S.brdExec;return !x||!!(b&&(b.executivo===x||b.executivo==='ambos'));}
const brdScope=id=>S.brdB?id===S.brdB:(brdOwnerOk(id)&&brdExecOk(boardById(id)));
function brdTasks(){const set=descendants('p-brd');return [...S.tasks.values()].filter(t=>set.has(t.categoryId)||(t.fields&&t.fields.board));}
const taskBoard=t=>(t.fields&&t.fields.board)||'';
const reunUp=r=>r.status!=='Cancelada'&&r.status!=='Realizada'&&r.data&&r.data>=todayISO();
const brdEvs=()=>recs('age-ev').filter(e=>e.board&&boardById(e.board)&&brdOwnerOk(e.board)&&!evOff(e));
const evUpTo=(e,lim)=>!!e.data&&evEnd(e)>=todayISO()&&e.data<=lim;
const reunPastOpen=r=>(r.status||'Agendada')==='Agendada'&&r.data&&r.data<todayISO();

/* Conselhos e Programas em duas abas (pedido da Denise, 03/12/2026):
   Agenda: demandas + uma tabela com os próximos compromissos (link ou endereço copiáveis para encaminhar, formato, quem vai) e outra com o que já aconteceu
   (anotações e materiais marcados com ✓ ou –; não se controla se a reunião aconteceu, porque eles não são os únicos integrantes). Conselhos: uma tabela com todos os conselhos e programas juntos.
   Canceladas não aparecem; reuniões e eventos ligados a um conselho entram na mesma tabela. */
const BRD_DS=['dom','seg','ter','qua','qui','sex','sáb'];
const brdDia=s=>{if(!s)return '';const x=new Date(s+'T12:00:00');return '<span class="ba-dia">'+BRD_DS[x.getDay()]+'</span>'+s.slice(8)+'/'+s.slice(5,7)+(s.slice(0,4)!==todayISO().slice(0,4)?'/'+s.slice(2,4):'');};
const brdUrl=s=>/^https?:\/\//i.test(String(s||'').trim());
function brdFmt(it){if(it.fmt)return it.fmt;const l=String(it.loc||'').trim();return brdUrl(l)?'Online':l&&!/definir|confirmar/i.test(l)?'Presencial':'';}
/* tira do título o nome do conselho, que já está na coluna ao lado ("Conselho Seeds" → "Conselho") */
function brdTit(tit,bn){const t0=String(tit||'').trim();if(!bn)return t0;
  const nomes=[bn,bn.replace(/\s*\(.*?\)\s*/g,' ').trim(),(bn.match(/\(([^)]+)\)/)||[])[1]].filter(x=>x&&x.length>2);
  let t=t0;nomes.forEach(n=>{t=t.replace(new RegExp('\\b'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','ig'),' ');});
  t=t.replace(/\s*[|·–—-]\s*([|·–—-]\s*)+/g,' · ').replace(/^[\s|·–—:-]+|[\s|·–—:-]+$/g,'').replace(/\s{2,}/g,' ').trim();
  return t.length>=3?t.charAt(0).toUpperCase()+t.slice(1):'Reunião';}
function brdQuem(ex){const k=ex==='ambos'?['f','l']:ex==='fernando'?['f']:ex==='leticia'?['l']:[];return k.length?'<span class="ba-who" title="'+esc(EXEC[ex]||'')+'">'+k.map(c=>'<i class="'+c+'">'+c.toUpperCase()+'</i>').join('')+'</span>':'<span class="ba-no">–</span>';}
/* reuniões e eventos dos conselhos num formato só */
function brdItems(){
  const out=[];
  recs('brd-reun').forEach(r=>{if(!brdScope(r.board))return;const b=boardById(r.board);
    out.push({t:'brd-reun',r,d:r.data||'',h:r.hora||'',b:r.board,bn:b?b.nome:'(conselho removido)',tit:r.titulo||'Reunião',loc:r.local,fmt:r.formato,ex:b&&b.executivo,
      canc:r.status==='Cancelada',feito:r.status==='Realizada',notas:!!String(r.ata||'').trim(),mat:(r.anexos||[]).length,ev:false});});
  recs('age-ev').forEach(e=>{if(!e.board||!boardById(e.board)||!brdScope(e.board))return;const b=boardById(e.board);
    out.push({t:'age-ev',r:e,d:e.data||'',fim:evEnd(e),h:e.horario||'',b:e.board,bn:b.nome,tit:e.titulo||'Evento',loc:e.local,fmt:e.formato,ex:e.executivo||b.executivo,
      canc:e.status==='Cancelado',feito:!!e.status&&e.status!=='Previsto'&&!evOff(e),notas:!!String(e.obs||'').trim(),mat:(e.anexos||[]).length,ev:true});});
  return out.filter(x=>x.d);
}
function renderBrd(){
  const el=$('#v-brd');if(!el)return;
  if(S.brdTab!=='conselhos')S.brdTab='agenda';S.brdB='';
  const all=boardsAll().filter(b=>ownerOk(b.executivo)&&brdExecOk(b));
  const tabs='<div class="seg tabs brd-tabs" role="tablist"><button role="tab" data-brd-tab="agenda" class="'+(S.brdTab==='agenda'?'on':'')+'">Agenda</button><button role="tab" data-brd-tab="conselhos" class="'+(S.brdTab==='conselhos'?'on':'')+'">Conselhos <span class="n">'+all.filter(b=>b.situacao!=='Encerrado').length+'</span></button></div>';
  let h='<div class="plan-hero ba-hero"><div class="ba-ttl"><h2>Conselhos e Programas</h2>'+tabs+'</div><div class="acts"><button class="btn" data-new-rec="brd">Conselho ou programa</button><button class="btn" data-new-rec="age-ev">Evento</button><button class="btn primary" data-new-rec="brd-reun">Reunião</button></div></div>';
  h+=S.brdTab==='conselhos'?brdConselhos(all):brdAgenda();
  el.innerHTML='<div class="wrap">'+h+'</div>';
}
function brdAgenda(){
  const t0=todayISO();const it=brdItems();
  const key=x=>x.d+(/^\d\d:\d\d/.test(x.h)?x.h.slice(0,5):'99');
  const futuro=x=>(x.ev?(x.fim||x.d):x.d)>=t0;
  const up=it.filter(x=>!x.canc&&futuro(x)).sort((a,b)=>key(a).localeCompare(key(b)));
  const canc=it.filter(x=>x.canc&&x.d>=t0).length;
  const lim=addDays(t0,14);const upShown=S.brdUpAll?up:up.filter(x=>x.d<=lim);
  const past=it.filter(x=>!x.canc&&!futuro(x)).sort((a,b)=>key(b).localeCompare(key(a)));
  const lim30=addDays(t0,-30);const pastShown=S.brdPastAll?past:past.filter(x=>x.d>=lim30);
  const row=x=>'data-brd-row="'+x.t+':'+esc(x.r.id)+'" tabindex="0"';
  const evTag=x=>x.ev?'<span class="ba-ev">evento</span>':'';
  let h='<div class="panel ba-p ba-demp">'+demBlock('p-brd',null,{title:'Demandas'})+'</div>';
  /* próximos */
  h+='<div class="panel ba-p"><div class="sec-h"><h3>Próximos</h3><span class="cnt">'+up.length+'</span><span class="hint">'+(S.brdUpAll?'todos os marcados':'próximas 2 semanas')+(canc?' · '+canc+(canc>1?' canceladas não aparecem':' cancelada não aparece'):'')+'</span></div>';
  if(!up.length)h+='<div class="empty"><b>Nada marcado daqui para frente</b>Use o botão <b>Reunião</b> ou <b>Evento</b> lá em cima para marcar o próximo compromisso de um conselho.</div>';
  else{
    h+='<div class="ba-w"><table class="ba-t"><thead><tr><th>Data</th><th>Horário</th><th>Conselho ou programa</th><th>Reunião ou evento</th><th>Formato</th><th>Link ou endereço</th><th>Quem vai</th></tr></thead><tbody>'+
      (upShown.length?upShown:up.slice(0,5)).map(x=>{const f=brdFmt(x);const l=String(x.loc||'').trim();
        const curto=brdUrl(l)?l.replace(/^https?:\/\/(www\.)?/i,'').replace(/[?#].*$/,''):l;
        const acesso=l&&f!==''?'<button class="ba-cp" data-brd-copy="'+esc(l)+'" title="Clique para copiar: '+esc(l)+'"><span>'+esc(curto)+'</span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button>':'<span class="ba-no">–</span>';
        return '<tr '+row(x)+' class="'+(x.d<=t0?'hoje':'')+'"><td>'+brdDia(x.d<t0?t0:x.d)+'</td><td>'+(x.h?esc(x.h):'<span class="ba-no">–</span>')+'</td><td class="ba-nm">'+esc(x.bn)+'</td><td class="ba-tt">'+esc(brdTit(x.tit,x.bn))+evTag(x)+'</td><td>'+(f?esc(f):'<span class="ba-def">a definir</span>')+'</td><td>'+acesso+'</td><td>'+brdQuem(x.ex)+'</td></tr>';}).join('')+
      '</tbody></table></div>';
    if(up.length>upShown.length||S.brdUpAll)h+='<div class="ba-foot"><button class="btn sm ghost" data-brd-more="up">'+(S.brdUpAll?'Mostrar só as próximas 2 semanas':'Ver todos os próximos ('+up.length+')')+'</button></div>';
  }
  h+='</div>';
  /* já aconteceram */
  h+='<div class="panel ba-p"><div class="sec-h"><h3>Já aconteceram</h3><span class="cnt">'+past.length+'</span><span class="hint">'+(S.brdPastAll?'histórico completo':'últimos 30 dias')+' · 📝 anotações · 📎 materiais</span></div>';
  if(!past.length)h+='<div class="empty"><b>Nenhuma reunião passada</b>Depois da data, a reunião desce para cá, com as anotações e os materiais.</div>';
  else{
    const ic=x=>(x.notas?'<button class="ba-ic" data-brd-ficha="'+x.t+':'+esc(x.r.id)+'" title="Tem anotações">📝</button>':'')+(x.mat?'<button class="ba-ic" data-brd-ficha="'+x.t+':'+esc(x.r.id)+'" title="'+x.mat+(x.mat>1?' materiais':' material')+'">📎'+(x.mat>1?'<small>'+x.mat+'</small>':'')+'</button>':'');
    h+='<div class="ba-w"><table class="ba-t ba-past"><thead><tr><th>Data</th><th>Conselho ou programa</th><th>Reunião ou evento</th></tr></thead><tbody>'+
      (pastShown.length?pastShown:past.slice(0,5)).map(x=>'<tr '+row(x)+'><td>'+brdDia(x.d)+'</td><td class="ba-nm">'+esc(x.bn)+'</td><td class="ba-tt">'+esc(brdTit(x.tit,x.bn))+evTag(x)+ic(x)+'</td></tr>').join('')+
      '</tbody></table></div>';
    if(past.length>pastShown.length||S.brdPastAll)h+='<div class="ba-foot"><button class="btn sm ghost" data-brd-more="past">'+(S.brdPastAll?'Mostrar só os últimos 30 dias':'Ver histórico completo ('+past.length+')')+'</button></div>';
  }
  return h+'</div>';
}
function brdConselhos(list){
  const t0=todayISO();
  if(!list.length)return '<div class="panel ba-p"><div class="empty"><b>'+(S.brdExec&&recs('brd').length?'Nada cadastrado para '+esc(EXEC[S.brdExec].split(' ')[0]):'Nada cadastrado ainda')+'</b>Cadastre cada conselho ou programa, com quem participa, o papel e a frequência das reuniões.<br><button class="btn sm" data-new-rec="brd" style="margin-top:8px">Cadastrar agora</button></div></div>';
  const it=brdItems().filter(x=>!x.canc);
  const ativos=list.filter(b=>b.situacao!=='Encerrado'),enc=list.filter(b=>b.situacao==='Encerrado');
  const ROT=/Semanal|Quinzenal|Mensal/;
  const linha=b=>{const mine=it.filter(x=>x.b===b.id);
    const nx=mine.filter(x=>(x.ev?(x.fim||x.d):x.d)>=t0).sort((a,c)=>(a.d+a.h).localeCompare(c.d+c.h))[0];
    const ls=mine.filter(x=>x.d<t0).sort((a,c)=>c.d.localeCompare(a.d))[0];
    const tk=brdAllTasks(b),ab=tk.filter(isOpen).length,hasCat=!!catById('c-'+b.id);const fold=b.drive&&b.drive.brd;
    const demTxt=ab?(ab+(ab>1?' abertas':' aberta')+(tk.length>ab?' · '+tk.length+' no total':'')):tk.length+(tk.length>1?' concluídas':' concluída');
    return '<tr data-brd-row="brd:'+esc(b.id)+'" tabindex="0" class="'+(b.situacao==='Encerrado'?'enc':'')+'"><td class="ba-nm">'+esc(b.nome||'Sem nome')+'</td><td>'+esc(b.executivo==='ambos'?'Os dois':(EXEC[b.executivo]||'').split(' ')[0]||'–')+'</td><td>'+(b.papel?esc(b.papel):'<span class="ba-no">–</span>')+'</td><td>'+(b.periodicidade?esc(b.periodicidade):'<span class="ba-no">–</span>')+'</td>'+
      '<td>'+(nx?brdDia(nx.d<t0?t0:nx.d)+(/^\d\d:\d\d/.test(nx.h)?' · '+esc(nx.h.slice(0,5)):''):b.situacao==='Encerrado'?'<span class="ba-no">–</span>':'<span class="'+(ROT.test(b.periodicidade||'')?'ba-def':'ba-no')+'">sem data marcada</span>')+'</td>'+
      '<td>'+(ls?brdDia(ls.d):'<span class="ba-no">–</span>')+'</td>'+
      '<td>'+(tk.length&&hasCat?'<button class="ba-dem'+(ab?'':' done')+'" data-brd-dem="'+esc(b.id)+'" title="Ver as demandas e o histórico deste conselho na aba Agenda">'+demTxt+'</button>':tk.length?'<span>'+demTxt+'</span>':'<span class="ba-no">nenhuma</span>')+'</td>'+
      '<td>'+(fold?'<a class="ba-fold" href="https://drive.google.com/drive/folders/'+esc(fold)+'" target="_blank" rel="noopener" title="Abrir a pasta no Google Drive">📁</a>':'<span class="ba-no">–</span>')+'</td></tr>';};
  const head='<thead><tr><th>Conselho ou programa</th><th>Quem participa</th><th>Papel</th><th>Frequência</th><th>Próxima reunião</th><th>Última reunião</th><th>Demandas</th><th>Pasta</th></tr></thead>';
  let h='<div class="panel ba-p"><div class="sec-h"><h3>Conselhos e programas</h3><span class="cnt">'+ativos.length+'</span><span class="hint">clique na linha para abrir ou editar o cadastro</span></div>';
  h+=ativos.length?'<div class="ba-w"><table class="ba-t">'+head+'<tbody>'+ativos.map(linha).join('')+'</tbody></table></div>':'<div class="empty"><b>Nenhum conselho ativo</b>Os encerrados ficam logo abaixo.</div>';
  if(enc.length){h+='<div class="ba-foot"><button class="btn sm ghost" data-brd-more="enc">'+(S.brdEncOpen?'▾':'▸')+' Encerrados ('+enc.length+')</button></div>';
    if(S.brdEncOpen)h+='<div class="ba-w"><table class="ba-t">'+head+'<tbody>'+enc.map(linha).join('')+'</tbody></table></div>';}
  return h+'</div>';
}
function brdCopy(txt){const ok=()=>toast(brdUrl(txt)?'Link copiado':'Endereço copiado');
  if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(txt).then(ok).catch(()=>brdCopyOld(txt,ok));brdCopyOld(txt,ok);}
function brdCopyOld(txt,ok){const t=document.createElement('textarea');t.value=txt;t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();try{document.execCommand('copy');ok();}catch(e){toast('Não deu para copiar. Abra a ficha e copie de lá.');}t.remove();}
document.addEventListener('click',e=>{
  const cp=e.target.closest('[data-brd-copy]');if(cp){brdCopy(cp.dataset.brdCopy);return;}
  const m=e.target.closest('[data-brd-more]');if(m){const k=m.dataset.brdMore;if(k==='up')S.brdUpAll=!S.brdUpAll;else if(k==='past')S.brdPastAll=!S.brdPastAll;else S.brdEncOpen=!S.brdEncOpen;return renderBrd();}
  const fi=e.target.closest('[data-brd-ficha]');if(fi){const[ty,id]=fi.dataset.brdFicha.split(':');return openRec(ty,id);}
  const d=e.target.closest('[data-brd-dem]');if(d){const id=d.dataset.brdDem;if(catById('c-'+id))S.demSub['p-brd']='c-'+id;S.demMode['p-brd']='todas';S.brdTab='agenda';saveUi();renderBrd();const v=$('#v-brd');if(v)v.scrollTop=0;return;}
  const row=e.target.closest('[data-brd-row]');if(row&&!e.target.closest('a,button')){const[ty,id]=row.dataset.brdRow.split(':');openRec(ty,id);}
});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const r=e.target.closest&&e.target.closest('[data-brd-row]');if(r&&e.target===r){const[ty,id]=r.dataset.brdRow.split(':');openRec(ty,id);}});
document.addEventListener('click',e=>{const b=e.target.closest('[data-brd-tab]');if(!b)return;S.brdTab=b.dataset.brdTab;saveUi();renderBrd();});
/* todas as demandas de um conselho (abertas e concluídas), as mesmas que o bloco Demandas mostra ao filtrar por ele */
function brdAllTasks(b){const aset=catById('c-'+b.id)?descendants('c-'+b.id):new Set();return [...S.tasks.values()].filter(t=>aset.has(t.categoryId)||taskBoard(t)===b.id);}
function brdOpenTasks(b){const aset=catById('c-'+b.id)?descendants('c-'+b.id):new Set();return [...S.tasks.values()].filter(t=>isOpen(t)&&(aset.has(t.categoryId)||taskBoard(t)===b.id));}
function phase4Capa(attention,upcoming,t0,horizon){
  recs('brd-reun').forEach(r=>{if(!brdOwnerOk(r.board))return;const b=boardById(r.board);const nm=(r.titulo||'Reunião')+(b?' · '+b.nome:'');
    if(reunUp(r)&&r.data<=horizon){upcoming.push({date:r.data,kind:'Reunião',title:nm,meta:[r.hora?['',r.hora]:null,b&&b.executivo?['',EXEC[b.executivo]]:null],right:'',go:'brd',sev:'info'});}
  });
  recs('brd').forEach(b=>{if(b.situacao==='Encerrado'||!b.fim||!ownerOk(b.executivo))return;
    if(b.fim>=t0&&b.fim<=horizon)upcoming.push({date:b.fim,kind:'Conselho/Programa',title:'Fim do mandato · '+b.nome,meta:[b.executivo?['',EXEC[b.executivo]]:null],right:'',go:'brd',sev:'warn'});});
}

/* indicadores do módulo (aba Indicadores dos Relatórios) */
function phase4Pulse(){
  const t0=todayISO();
  const reun=recs('brd-reun').filter(r=>brdOwnerOk(r.board));const upAll=reun.filter(reunUp).sort((a,b)=>(a.data+(a.hora||'')).localeCompare(b.data+(b.hora||'')));
  const r7=upAll.filter(r=>r.data<=addDays(t0,7)).length;
  const ev=brdEvs().filter(e=>evUpTo(e,addDays(t0,30)));
  const nx=upAll.filter(r=>r.data<=addDays(t0,7)).map(r=>({d:r.data,t:((boardById(r.board)||{}).nome||'')})).concat(ev.map(e=>({d:e.data<t0?t0:e.data,t:(e.titulo||'Evento')+' (evento)'}))).sort((a,b)=>a.d.localeCompare(b.d)).slice(0,2);
  return '<button class="card" data-go="brd"><div class="card-h"><span class="chip">'+IC.brd+'</span><h4>Conselhos e Programas</h4></div>'+
    '<div class="kv"><div><span>Reuniões em 7 dias</span><b>'+r7+'</b></div><div><span>Eventos em 30 dias</span><b>'+ev.length+'</b></div></div>'+
    '<div class="foot">'+(nx.length?nx.map(x=>'<span class="tag">'+esc(fmtDate(x.d)+' · '+x.t)+'</span>').join(''):'<span>Nada agendado no período</span>')+'</div></button>';
}
