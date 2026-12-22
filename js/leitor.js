"use strict";
/* Leitor de anexos (Denise, 22/12/2026): lê o conteúdo de um PDF ou de uma foto e diz que documento é.
   Tudo roda no navegador, com as bibliotecas de js/vendor/leitor: o arquivo não vai para nenhum serviço além do Drive.
   As bibliotecas só são carregadas quando há um anexo para ler.
   Leitor.ler(arquivo) → {doc,texto}; doc é um dos nomes de DOCS ou "" quando a leitura não é conclusiva. */
window.Leitor=(function(){
  const BASE=new URL("vendor/leitor/",document.currentScript.src).href;
  const norm=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ");
  /* sinais de cada documento, com peso. O título vale mais do que palavras que podem aparecer em qualquer um. */
  const DOCS={
    "NF":[[/nota fiscal/,3],[/nfs-?e\b|\bdanfe\b|\bnf-?e\b/,3],[/tomador d[eo]s? servico/,2],[/prestador d[eo]s? servico/,2],[/discriminacao d[eo]s? servico/,2],[/codigo de verificacao|chave de acesso/,1]],
    "Recibo":[[/receita saude/,3],[/\brecibo\b/,3],[/recebi(emos)? d[eoa]/,2]],
    "Comprovante":[[/comprovante d[eo]? ?(pix|pagamento|transferencia|transacao|ted|deposito|operacao)/,5],[/\bcomprovante\b/,2],[/(id|codigo|numero) da transacao/,2],[/dados da transacao/,2],[/(pix|transferencia|pagamento) (realizad|efetuad|enviad|concluid)[oa]/,3],[/\bautenticacao\b/,1],[/chave pix/,1],[/realizad[oa] em/,1],[/via (do )?(cliente|estabelecimento)/,3],[/credito a vista|debito a vista|credito parcelado/,2],[/\bnsu\b/,2]],
    "Boleto":[[/ficha de compensacao/,3],[/linha digitavel/,2],[/nosso numero/,2],[/recibo do pagador/,3],[/local de pagamento/,1]],
    "Relatório médico":[[/relatorio medico|laudo medico/,5],[/\bcid[ -]?(10|11)?\b/,1]],
    "Pedido médico":[[/pedido medico|pedido de exame|solicitacao de exame/,5]],
    "Comprovante de reembolso":[[/(demonstrativo|extrato|comprovante) d[eo] reembolso/,6],[/valor reembolsado/,3]]
  };
  function classificar(texto){
    const t=norm(texto),P=Object.entries(DOCS).map(([k,L])=>[k,L.reduce((a,[re,p])=>a+(re.test(t)?p:0),0)]).sort((a,b)=>b[1]-a[1]);
    /* precisa de sinal claro e de folga sobre o segundo colocado; senão a pessoa escolhe */
    return P[0][1]>=3&&P[0][1]-P[1][1]>=2?P[0][0]:"";
  }
  const script=src=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>no(new Error("não carregou "+src));document.head.appendChild(s)});
  let pdfP=null,ocrP=null,fila=Promise.resolve();
  const pdfLib=()=>pdfP||(pdfP=import(BASE+"pdf.min.mjs").then(m=>{m.GlobalWorkerOptions.workerSrc=BASE+"pdf.worker.min.mjs";return m}).catch(e=>{pdfP=null;throw e}));
  const ocr=()=>ocrP||(ocrP=script(BASE+"tesseract.min.js").then(()=>window.Tesseract.createWorker("por",1,{workerPath:BASE+"worker.min.js",corePath:BASE+"tesseract-core-simd-lstm.wasm.js",langPath:BASE.replace(/\/$/,""),workerBlobURL:false})).catch(e=>{ocrP=null;throw e}));
  /* uma imagem por vez: o leitor de fotos usa um único processo */
  const lerCanvas=c=>{const p=fila.then(async()=>{const w=await ocr();return (await w.recognize(c)).data.text||""});fila=p.catch(()=>{});return p};
  function tela(w,h){const c=document.createElement("canvas");c.width=Math.round(w);c.height=Math.round(h);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);return[c,x]}
  async function lerImagem(f){
    const im=await createImageBitmap(f);
    /* prints pequenos são ampliados e fotos enormes reduzidas, para a letra ficar no tamanho que o leitor entende */
    const lado=Math.max(im.width,im.height),k=Math.min(2.5,Math.max(0.2,2200/lado));
    const[c,x]=tela(im.width*k,im.height*k);x.drawImage(im,0,0,c.width,c.height);im.close();return lerCanvas(c);
  }
  async function lerPdf(f){
    const m=await pdfLib(),task=m.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false}),d=await task.promise;
    try{let t="";const pg1=await d.getPage(1);
      for(let i=1;i<=Math.min(2,d.numPages);i++){const c=await(await d.getPage(i)).getTextContent();t+=c.items.map(x=>x.str).join(" ")+"\n"}
      if(t.replace(/\s/g,"").length>=60)return t;
      /* PDF escaneado: não tem texto, então lê a imagem da primeira página */
      const v0=pg1.getViewport({scale:1}),v=pg1.getViewport({scale:Math.min(4,2000/Math.max(v0.width,v0.height))}),[c,x]=tela(v.width,v.height);
      await pg1.render({canvasContext:x,viewport:v}).promise;return await lerCanvas(c)}
    finally{task.destroy()}
  }
  async function ler(f){
    const pdf=f.type==="application/pdf"||/\.pdf$/i.test(f.name||""),img=/^image\//.test(f.type||"")||/\.(jpe?g|png|webp)$/i.test(f.name||"");
    if(!pdf&&!img)return{doc:"",texto:""};
    let tm;const lim=new Promise((_,no)=>{tm=setTimeout(()=>no(new Error("demorou demais")),60000)});
    try{const texto=await Promise.race([pdf?lerPdf(f):lerImagem(f),lim]);return{doc:classificar(texto),texto}}
    finally{clearTimeout(tm)}
  }
  return{ler,classificar};
})();
