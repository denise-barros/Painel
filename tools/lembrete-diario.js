/* Lembrete diário das 10h (pedido da Denise, 09/12/2026).
   O e-mail não tem regras próprias: o script abre a Capa do Painel com os dados reais do Supabase
   e copia o "Precisa de atenção" como ele está na tela (já sem os itens marcados como vistos ou
   adiados), mais o que vence hoje em "Próximos 3 dias". Os boletos que não chegaram ficam só na Capa,
   não vão no e-mail (Denise, 09/12/2026). Assim, nada aparece só no e-mail e o que
   for resolvido ou marcado como visto na Capa some também do e-mail do dia seguinte.

   Uso (num ambiente com acesso ao Supabase pela API REST e a chave salva como network secret):
     node tools/lembrete-diario.js <pasta de saída>
   Gera lembrete.json, lembrete.txt e lembrete.html na pasta. Só lê o banco: nenhuma gravação sai do navegador. */
const {chromium}=require('playwright');const http=require('http');const fs=require('fs');const path=require('path');
const ROOT=path.resolve(__dirname,'..'),OUT=path.resolve(process.argv[2]||'.');
const REST='https://itkcvvovzjjepkeblffe.supabase.co/rest/v1/painel_docs';
/* curl respeita o proxy do ambiente (o https do Node não) */
const get=async u=>{const o=require('child_process').execFileSync('curl',['-sS','--fail-with-body','-H','apikey: proxy-injected','-H','Authorization: Bearer proxy-injected',u],{maxBuffer:1<<28}).toString();return JSON.parse(o)};
(async()=>{
  const rows=[];for(let off=0;;off+=1000){const p=await get(REST+'?select=path,col,data,updated_at&order=path&limit=1000&offset='+off);rows.push(...p);if(p.length<1000)break}
  const srv=http.createServer((q,r)=>{let f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(ROOT)){r.writeHead(403);r.end();return}if(f.endsWith('/'))f+='index.html';
    fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);r.end();return}r.writeHead(200,{'content-type':{'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2'}[path.extname(f)]||'application/octet-stream'});r.end(b)})}).listen(0);
  const port=srv.address().port;
  const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1440,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'});
  const exp=Math.floor(Date.now()/1000)+3600,user={id:'00000000-0000-0000-0000-00000000aaaa',aud:'authenticated',role:'authenticated',email:'lembrete@painel',user_metadata:{name:'Lembrete diário'},app_metadata:{provider:'email'}};
  const sess={access_token:'h.'+Buffer.from(JSON.stringify({sub:user.id,exp,role:'authenticated'})).toString('base64url')+'.s',token_type:'bearer',expires_in:3600,expires_at:exp,refresh_token:'r',user};
  await ctx.addInitScript(s=>{localStorage.setItem('sb-itkcvvovzjjepkeblffe-auth-token',s);localStorage.removeItem('ce-ui')},JSON.stringify(sess));
  await ctx.route('**/*supabase.co/**',async rt=>{const u=new URL(rt.request().url()),m=rt.request().method();
    if(u.pathname.includes('/auth/'))return rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('/user')?user:sess)});
    if(m!=='GET')return rt.fulfill({status:201,contentType:'application/json',body:'[]'}); /* só leitura: nada é gravado */
    if(u.pathname.includes('/rest/v1/painel_docs')){const h=rt.request().headers();let s=0,e=rows.length-1;if(h.range)[s,e]=h.range.split('-').map(Number);const off=u.searchParams.get('offset'),lim=u.searchParams.get('limit');if(off!=null){s=+off;e=s+(+lim||1000)-1}
      return rt.fulfill({status:200,contentType:'application/json',headers:{'content-range':`${s}-${Math.min(e,rows.length-1)}/${rows.length}`},body:JSON.stringify(rows.slice(s,e+1))})}
    return rt.fulfill({status:200,contentType:'application/json',body:'[]'})});
  await ctx.route('**/realtime/**',rt=>rt.abort());
  const p=await ctx.newPage();await p.goto('http://localhost:'+port+'/');
  await p.waitForFunction(()=>typeof compute==='function'&&S.fin&&S.finOk&&S.finOk.contas&&S.finOk.cronograma&&S.tasks&&S.tasks.size>0,null,{timeout:60000});await p.waitForTimeout(4000);
  const r=await p.evaluate(()=>{S.exec=null;const c=compute(3),t0=c.t0;
    const it=i=>({tipo:i.kind,titulo:i.title,detalhe:(i.meta||[]).filter(m=>m&&m[1]!=='Boleto não chegou').map(m=>m[1]).join(' · '),valor:i.right||'',data:i.sort||i.date||''});
    return{hoje:t0,atencao:c.attention.filter(i=>!attHidden(i)&&i.kind!=='Boleto').map(it),venceHoje:c.upcoming.filter(u=>u.date===t0).map(it)}});
  await b.close();srv.close();
  const dt=r.hoje.split('-').reverse().join('/'),A=r.atencao,G={};A.forEach(i=>{const k=i.tipo==='Pagamento'?'Pagamentos vencidos':i.tipo==='Demanda'?'Demandas atrasadas':'Outros avisos';(G[k]=G[k]||[]).push(i)});
  const ord=['Pagamentos vencidos','Demandas atrasadas','Outros avisos'].filter(k=>G[k]);
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const line=i=>i.titulo+(i.detalhe?' — '+i.detalhe:'')+(i.valor?' — '+i.valor:'');
  const subject=`Painel · Precisa de atenção · ${dt} · ${A.length} ${A.length===1?'item':'itens'}`;
  let txt=`Precisa de atenção (${A.length}), igual à Capa do Painel em ${dt} (os boletos que não chegaram ficam só na Capa).\nO que for resolvido ou marcado como visto na Capa sai também do e-mail de amanhã.\n`;
  ord.forEach(k=>{txt+=`\n${k} (${G[k].length})\n`+G[k].map(i=>'• '+line(i)).join('\n')+'\n'});
  if(r.venceHoje.length)txt+=`\nVence hoje (${r.venceHoje.length})\n`+r.venceHoje.map(i=>'• '+(i.tipo?i.tipo+': ':'')+line(i)).join('\n')+'\n';
  txt+='\nAbrir o Painel: https://denise-barros.github.io/Painel/\n';
  let html=`<div style="font-family:Arial,sans-serif;font-size:14px;color:#222"><p><b>Precisa de atenção (${A.length})</b>, igual à Capa do Painel em ${dt}.<br><span style="color:#777">O que for resolvido ou marcado como visto na Capa sai também do e-mail de amanhã.</span></p>`;
  ord.forEach(k=>{html+=`<h3 style="font-size:14px;margin:16px 0 6px">${esc(k)} (${G[k].length})</h3><ul style="margin:0;padding-left:18px">`+G[k].map(i=>`<li>${esc(i.titulo)}${i.detalhe?` <span style="color:#777">· ${esc(i.detalhe)}</span>`:''}${i.valor?` · <b>${esc(i.valor)}</b>`:''}</li>`).join('')+'</ul>'});
  if(r.venceHoje.length)html+=`<h3 style="font-size:14px;margin:16px 0 6px">Vence hoje (${r.venceHoje.length})</h3><ul style="margin:0;padding-left:18px">`+r.venceHoje.map(i=>`<li>${i.tipo?esc(i.tipo)+': ':''}${esc(i.titulo)}${i.valor?` · <b>${esc(i.valor)}</b>`:''}</li>`).join('')+'</ul>';
  html+='<p style="margin-top:18px"><a href="https://denise-barros.github.io/Painel/">Abrir o Painel</a></p></div>';
  fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'lembrete.json'),JSON.stringify(Object.assign({assunto:subject},r),null,1));fs.writeFileSync(path.join(OUT,'lembrete.txt'),subject+'\n\n'+txt);fs.writeFileSync(path.join(OUT,'lembrete.html'),html);
  console.log(subject);
})().catch(e=>{console.error('FALHOU:',e.message);process.exit(1)});
