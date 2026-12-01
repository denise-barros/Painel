"use strict";
/* =================== integração com a capa =================== */
function phase2Capa(attention,upcoming,t0,horizon){
  // DP: pagamentos previstos
  recs('dp-pag').forEach(p=>{if(p.status==='Pago'||!p.dataPag)return;const pe=personById(p.pessoa);if(pe&&!ownerOk(pe.executivo))return;
    const nm=refName('equipe',p.pessoa)+' · '+(p.tipo||'Pagamento');
    if(p.dataPag<t0)attention.push({sev:'bad',kind:'DP',title:nm,meta:[['bad','Pagamento venceu '+fmtDate(p.dataPag)],['',fmtYm(p.competencia)]],right:fmtMoney(p.valor),go:'dp',sort:p.dataPag});
    else if(p.dataPag<=horizon)upcoming.push({date:p.dataPag,kind:'DP',title:nm,meta:[['warn','A pagar'],['',fmtYm(p.competencia)]],right:fmtMoney(p.valor),go:'dp',sev:'warn'});});
  // DP: férias e afastamentos começando
  recs('dp-mov').forEach(m=>{if(!(m.tipo==='Férias'||m.tipo==='Afastamento'))return;const pe=personById(m.pessoa);if(pe&&!ownerOk(pe.executivo))return;
    if(m.data>=t0&&m.data<=horizon)upcoming.push({date:m.data,kind:'DP',title:refName('equipe',m.pessoa)+' · início de '+m.tipo.toLowerCase(),meta:[m.dataFim?['','Até '+fmtDate(m.dataFim)]:null],right:'',go:'dp',sev:'info'});});
  // DP: os mesmos avisos da Visão geral do DP (pagamentos vencidos ou a vencer já entram acima, um por um)
  dpAvisos().forEach(a=>{if(a.ym&&a.st!=='nodate')return;
    if(a.p&&!ownerOk(a.p.executivo))return;if(a.ps&&!a.ps.some(id=>{const pe=personById(id);return !pe||ownerOk(pe.executivo);}))return;
    attention.push({sev:a.bad?'bad':'warn',kind:'DP',title:a.t,meta:[[a.bad?'bad':'warn',a.bad?'Atenção':'Aviso']],right:'',go:'dp',sort:a.d||t0});});
  // Facilities: vencimentos
  recs('fac-rec').forEach(r=>{if(r.encerrada||!r.proxima)return;const a=ativoById(r.ativo);if(a&&!ownerOk(a.executivo))return;
    const nm=r.titulo+(a?' · '+a.nome:'');
    if(r.proxima<t0)attention.push({sev:'bad',kind:'Facilities',title:nm,meta:[['bad','Venceu '+fmtDate(r.proxima)],r.categoria?['',r.categoria]:null],right:+r.valor?fmtMoney(r.valor):'',go:'fac',sort:r.proxima});
    else if(r.proxima<=horizon)upcoming.push({date:r.proxima,kind:'Facilities',title:nm,meta:[r.categoria?['',r.categoria]:null],right:+r.valor?fmtMoney(r.valor):'',go:'fac',sev:'warn'});});
  // Facilities: chamados são demandas (aparecem pelas demandas)
}

