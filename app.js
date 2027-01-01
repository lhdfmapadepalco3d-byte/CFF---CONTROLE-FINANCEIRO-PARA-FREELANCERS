// CFF — Controle Financeiro para Freelancers · lógica do app (by LHDF)
{
const MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const IT_PADRAO=[{k:'a',l:'A',nome:'Almoço',cur:'Almoço',cor:'#34c759',tipo:'un'},{k:'j',l:'J',nome:'Janta',cur:'Janta',cor:'#5856d6',tipo:'un'},{k:'t',l:'I',nome:'Transporte ida',cur:'Ida',cor:'#ff9500',tipo:'un'},{k:'v',l:'V',nome:'Transporte volta',cur:'Volta',cor:'#30b0c7',tipo:'un'},{k:'e',l:'Tb',nome:'Trabalho',cur:'Trabalho',cor:'#ff3b30',tipo:'dia'}];
const CORES_IT=['#34c759','#5856d6','#ff9500','#30b0c7','#ff3b30','#007aff','#af52de','#a2845e','#ff2d55','#636366'];
const UN_IT={un:'por unidade',dia:'por dia',hora:'por hora'};
let IT=[];            // itens do cliente atual (inclui ocultos)
const ITV=()=>IT.filter(it=>!it.oculto);   // itens visíveis para lançar
function prepIt(it){const n=(it.nome||'Item').trim()||'Item';it.nome=n;it.tipo=it.tipo||'un';it.cor=it.cor||CORES_IT[0];
  if(!it.fixoL){it.l=n.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();it.cur=n.length>9?n.slice(0,8)+'.':n}return it}
const fmtQ=q=>(Math.round(q*100)/100).toLocaleString('pt-BR',{maximumFractionDigits:2});
const fq=(it,q)=>it.tipo==='hora'?fmtQ(q)+' h':fmtQ(q);
function lerQ(it,v){v=String(v).trim();const m=v.match(/^(\d+):(\d{1,2})$/);let q=m?(+m[1])+(+m[2])/60:parseFloat(v.replace(',','.'));if(!isFinite(q)||q<0)q=0;return it.tipo==='hora'?Math.round(q*100)/100:Math.round(q)}
const passo=it=>it.tipo==='hora'?0.5:1;
const itDe=k=>IT.find(it=>it.k===k);
const $=id=>document.getElementById(id);
const brl=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const num=s=>{const v=parseFloat(String(s).replace(/\./g,'').replace(',','.'));return isFinite(v)?v:0};
const fmt=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const pad=n=>String(n).padStart(2,'0');
const curto=v=>'R$'+(v>=1000?(v/1000).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil':Math.round(v));
let hoje=new Date();
let ano=hoje.getFullYear(),mes=hoje.getMonth(),selD=hoje.getDate();
const PADRAO={a:25,j:30,e:150,t:20,v:20};
let cfg=normaliza({});
// deixa cfg no formato atual (vários clientes) e liga cfg.precos ao cliente escolhido
function normaliza(c){
  c=c||{};
  const n={titulo:c.titulo||'',clientes:Array.isArray(c.clientes)&&c.clientes.length?c.clientes:[{id:'c1',nome:'Cliente principal',precos:Object.assign({},PADRAO,c.precos||{})}],
    cli:c.cli,fech:Array.isArray(c.fech)?c.fech:[],pix:Object.assign({tipo:'cel',chave:'',nome:'',cidade:'',inc:true},c.pix||{})};
  for(const k of n.clientes){k.precos=Object.assign({},PADRAO,k.precos||{});
    if(!Array.isArray(k.itens)||!k.itens.length)k.itens=IT_PADRAO.map(x=>Object.assign({fixoL:true},x));
    k.itens.forEach(prepIt);for(const it of k.itens)if(k.precos[it.k]==null)k.precos[it.k]=0}
  if(!n.clientes.some(k=>k.id===n.cli))n.cli=n.clientes[0].id;
  n.precos=n.clientes.find(k=>k.id===n.cli).precos;
  n.emissor=Object.assign({doc:''},c.emissor||{});n.reciboSeq=+c.reciboSeq||0;
  IT=n.clientes.find(k=>k.id===n.cli).itens;
  return n;
}
const cliAtual=()=>cfg.clientes.find(k=>k.id===cfg.cli);
const cfgDoc=()=>({titulo:cfg.titulo,clientes:cfg.clientes,cli:cfg.cli,fech:cfg.fech,pix:cfg.pix,emissor:cfg.emissor,reciboSeq:cfg.reciboSeq});
const pref=id=>id==='c1'?'':id+'_';
const mk=(y,m0)=>pref(cfg.cli)+y+'-'+pad(m0+1);
const cliDaChave=k=>{const i=k.indexOf('_');return i<0?'c1':k.slice(0,i)};
// congela o preço de cada item lançado (dados antigos ganham o valor da tabela do cliente)
function congela(k){
  const m=meses[k];if(!m)return false;const c=cfg.clientes.find(x=>x.id===cliDaChave(k));const pr=(c||cliAtual()).precos;let mud=false;
  const its=(c||cliAtual()).itens;
  for(const d in m.dias){const r=m.dias[d];for(const it of its)if(r[it.k]>0&&r['v'+it.k]==null){r['v'+it.k]=pr[it.k];mud=true}}
  return mud;
}
const meses={};      // ym -> {dias:{}}
const lidos={};      // ym -> true quando o banco respondeu
let undo=null;
let multi=false;const msel=new Set();const mq={};
let db=null,base=null;

const ym=()=>mk(ano,mes);
const M=()=>meses[ym()]||(meses[ym()]={dias:{}});
const preco=(d,k)=>d&&d['v'+k]!=null?d['v'+k]:cfg.precos[k];

// ---------- armazenamento local (reserva) ----------
const LS='cal-refeicoes-v1';
function salvaLocal(){try{localStorage.setItem(LS,JSON.stringify({cfg:cfgDoc(),meses}));if(window.__falhaSalvar){window.__falhaSalvar=false;const a=document.getElementById('avisoSalvar');if(a)a.hidden=true}}catch(e){window.__falhaSalvar=true;const a=document.getElementById('avisoSalvar');if(a)a.hidden=false}}
try{const s=JSON.parse(localStorage.getItem(LS)||'null');if(s){cfg=normaliza(s.cfg);Object.assign(meses,s.meses||{});let m=false;for(const k in meses)m=congela(k)||m;if(m||!(s.cfg&&s.cfg.clientes))salvaLocal()}else cfg=normaliza(cfg)}catch(e){cfg=normaliza(cfg)}

const timers={};
function salva(qual){
  salvaLocal();
  if(!db)return;
  clearTimeout(timers[qual]);
  timers[qual]=setTimeout(async()=>{
    try{
      if(qual==='cfg')await db.doc(base+'/config').set(cfgDoc());
      else if(lidos[qual])await db.doc(base+'/m-'+qual).set({dias:meses[qual].dias,notas:meses[qual].notas||[],gerais:meses[qual].gerais||[]});
    }catch(e){$('msg').textContent='Não consegui salvar online agora; ficou salvo neste aparelho.'}
  },600);
}
async function carregaMes(k){
  if(!db||lidos[k])return;
  try{
    const s=await db.doc(base+'/m-'+k).get();
    const remoto=s.exists?(s.data().dias||{}):{},rn=s.exists?(s.data().notas||[]):[],rg=s.exists?(s.data().gerais||[]):[];
    const local=(meses[k]&&meses[k].dias)||{},ln=(meses[k]&&meses[k].notas)||[],lg=(meses[k]&&meses[k].gerais)||[];
    const ids=new Set(ln.map(n=>n.id)),gids=new Set(lg.map(n=>n.id));
    meses[k]={dias:Object.assign({},remoto,local),notas:ln.concat(rn.filter(n=>!ids.has(n.id))),gerais:lg.concat(rg.filter(n=>!gids.has(n.id)))};
    lidos[k]=true;
    if(congela(k)||Object.keys(local).length||ln.length||lg.length)salva(k);
    if(k===ym())render();
  }catch(e){}
}

// ---------- render ----------
function render(){
  $('mes').textContent=MESES[mes]+' '+ano;
  $('titulo').value=cfg.titulo||'';
  $('tabCli').textContent='· '+cliAtual().nome;
  renderTab();renderLeg();
  const prim=new Date(ano,mes,1).getDay(),nd=new Date(ano,mes+1,0).getDate();
  if(selD>nd)selD=nd;
  const dias=M().dias;let h='';
  for(let i=0;i<prim;i++)h+='<button class="out" tabindex="-1" aria-hidden="true"></button>';
  for(let d=1;d<=nd;d++){
    const r=dias[d]||{};const has=IT.some(it=>r[it.k]>0)||r.obs||r.desp;
    const eHoje=ano===hoje.getFullYear()&&mes===hoje.getMonth()&&d===hoje.getDate();
    const chips=chipsDe(r);
    h+=`<button data-d="${d}" class="${has?'has ':''}${despDia(r)>0?'temd ':''}${!multi&&d===selD?'sel ':''}${multi&&msel.has(d)?'msel ':''}${eHoje?'hoje':''}" aria-label="Dia ${d}"><span class="n">${d}</span><span class="chips">${chips}</span><span class="vt">${totDia(r)?curto(totDia(r)):''}</span></button>`;
  }
  $('grid').innerHTML=h;
  renderDia();renderTot();renderNotas();
}
function guardaUndo(ds){
  const dias=M().dias;
  undo={k:ym(),list:ds.map(d=>[d,dias[d]?JSON.parse(JSON.stringify(dias[d])):null])};
  $('desfaz').disabled=$('desfaz2').disabled=false;
}
function chipsDe(r){return IT.filter(it=>r[it.k]>0).map(it=>`<span class="c" style="background:${it.cor}">${esc(it.l)}${it.tipo==='hora'?fmtQ(r[it.k]):r[it.k]>1?r[it.k]:''}</span>`).join('')}
function renderLeg(){$('leg').innerHTML=ITV().map(it=>`<span><span class="c" style="background:${it.cor}">${esc(it.l)}</span> ${esc(it.nome)}</span>`).join('')}
let tabSig='';
function renderTab(){
  const sig=ITV().map(it=>it.k+it.nome+it.tipo+it.cor).join('|')+cfg.cli;
  if(sig!==tabSig||!$('tabRows').contains(document.activeElement)){tabSig=sig;
    $('tabRows').innerHTML=ITV().map(it=>`<div class="row"><label><span class="dot" style="background:${it.cor}"></span><span>${esc(it.nome)}</span></label><input id="p${it.k}" data-k="${it.k}" inputmode="decimal" value="${fmt(cfg.precos[it.k]||0)}" aria-label="Valor de ${esc(it.nome)}"><span class="small">${UN_IT[it.tipo]}</span></div>`).join('')}
}
function multiRows(){
  $('multiRows').innerHTML=ITV().map(it=>`<div class="row"><label><span class="dot" style="background:${it.cor}"></span><span>${esc(it.nome)}</span></label>
    <div class="step"><button data-mm="${it.k}" aria-label="Menos ${it.nome}">−</button><input id="mq${it.k}" inputmode="decimal" value="${fmtQ(mq[it.k]||0)}" aria-label="Quantidade de ${it.nome} por dia"><button data-mp="${it.k}" aria-label="Mais ${it.nome}">+</button></div>
    <input id="mv${it.k}" inputmode="decimal" value="${fmt(cfg.precos[it.k])}" aria-label="Valor de ${it.nome}"></div>`).join('');
  multiInfo();
}
function multiInfo(){
  const n=msel.size;
  $('multiT').textContent=n?(n===1?'1 dia selecionado':n+' dias selecionados'):'Toque nos dias do calendário';
  const porDia=ITV().reduce((s,it)=>s+(mq[it.k]||0)*num($('mv'+it.k).value),0);
  $('mtotV').textContent=brl(porDia*n)+(n>1?' ('+brl(porDia)+' por dia)':'');
  $('aplica').disabled=$('limpaSel').disabled=!n;
  $('aplica').textContent=n?`Aplicar aos ${n} dia${n>1?'s':''}`:'Aplicar aos dias';
}
function setMulti(on){
  multi=on;msel.clear();
  $('modo').classList.toggle('on',on);$('modo').textContent=on?'Concluir seleção':'Selecionar vários dias';
  for(const id of ['uteis','todos','nenhum'])$(id).hidden=!on;
  $('multi').hidden=!on;$('dia').hidden=on;
  $('dica').textContent=on?'Toque para marcar ou desmarcar dias':'Toque num dia para editar';
  if(on){for(const k in mq)mq[k]=0;multiRows()}
  render();
  if(on&&innerWidth<700)$('modo').scrollIntoView({behavior:'smooth',block:'center'});
}
$('modo').addEventListener('click',()=>setMulti(!multi));
const nDias=()=>new Date(ano,mes+1,0).getDate();
$('uteis').addEventListener('click',()=>{msel.clear();for(let d=1;d<=nDias();d++){const w=new Date(ano,mes,d).getDay();if(w>0&&w<6)msel.add(d)}render();multiInfo()});
$('todos').addEventListener('click',()=>{for(let d=1;d<=nDias();d++)msel.add(d);render();multiInfo()});
$('nenhum').addEventListener('click',()=>{msel.clear();render();multiInfo()});
$('multiRows').addEventListener('click',e=>{
  const b=e.target.closest('[data-mm],[data-mp]');if(!b)return;
  const k=b.dataset.mm||b.dataset.mp,it=itDe(k);mq[k]=Math.max(0,(mq[k]||0)+(b.dataset.mp?1:-1)*passo(it));$('mq'+k).value=fmtQ(mq[k]);multiInfo();
});
$('multiRows').addEventListener('input',e=>{const id=e.target.id;if(id.startsWith('mq')){const k=id.slice(2);mq[k]=lerQ(itDe(k),e.target.value)}multiInfo()});
$('aplica').addEventListener('click',()=>{
  const ds=[...msel].sort((a,b)=>a-b),dias=M().dias,obs=$('mobs').value.trim(),mdv=num($('mdVal').value);
  guardaUndo(ds);
  for(const d of ds){const r=dias[d]||{};
    for(const it of ITV()){const q=mq[it.k]||0,v=num($('mv'+it.k).value);
      if(q){r[it.k]=q;r['v'+it.k]=v}else{delete r[it.k];delete r['v'+it.k]}}
    if(obs)r.obs=obs;
    if(mdv>0)(r.desp=r.desp||[]).push({id:'d'+Date.now().toString(36)+d,cat:$('mdCat').value,desc:$('mdDesc').value.trim(),valor:mdv,reemb:$('mdReemb').checked});
    if(!IT.some(it=>r[it.k]>0)&&!r.obs&&!(r.desp&&r.desp.length))delete dias[d];else dias[d]=r}
  salva(ym());
  $('msg').textContent=`Lançado em ${ds.length} dia${ds.length>1?'s':''}.`;
  msel.clear();render();multiInfo();
});
$('limpaSel').addEventListener('click',()=>{
  const ds=[...msel],dias=M().dias;guardaUndo(ds);
  for(const d of ds)delete dias[d];
  salva(ym());msel.clear();render();multiInfo();
});
$('desfaz2').addEventListener('click',()=>$('desfaz').click());
function renderDia(){
  const dt=new Date(ano,mes,selD);
  $('diaT').textContent=dt.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  const r=M().dias[selD]||{};
  $('diaRows').innerHTML=IT.filter(it=>!it.oculto||r[it.k]>0).map(it=>`<div class="row"><label><span class="dot" style="background:${it.cor}"></span><span>${esc(it.nome)}${it.tipo==='hora'?' <small>(horas)</small>':''}<span class="sub" id="s${it.k}"></span></span></label>
    <div class="step"><button data-m="${it.k}" aria-label="Menos ${it.nome}">−</button><input id="q${it.k}" inputmode="decimal" value="${fmtQ(r[it.k]||0)}" aria-label="Quantidade de ${it.nome}"><button data-p="${it.k}" aria-label="Mais ${it.nome}">+</button></div>
    <input id="v${it.k}" inputmode="decimal" value="${fmt(preco(r,it.k))}" aria-label="Valor de ${it.nome} neste dia"></div>`).join('');
  $('obs').value=r.obs||'';
  renderDesp();
  subDia();
}
function totDia(r,its){return (its||IT).reduce((s,it)=>s+(r[it.k]||0)*preco(r,it.k),0)}
function despDia(r){return (r.desp||[]).reduce((s,x)=>s+(+x.valor||0),0)}
function reembDia(r){return (r.desp||[]).reduce((s,x)=>s+(x.reemb?(+x.valor||0):0),0)}
function geraisMes(m){return ((m&&m.gerais)||[]).reduce((s,x)=>s+(+x.valor||0),0)}
const REEMB={k:'_re',nome:'Reembolso',cor:'#8e8e93'};
const CATS=['Combustível','Estacionamento','Pedágio','Alimentação','Transporte (app/ônibus)','Material','Equipamento','Outros'];
function subDia(){
  const r=M().dias[selD]||{};
  for(const it of IT){const el=$('s'+it.k);if(!el)continue;const q=r[it.k]||0;el.textContent=q?fq(it,q)+' × '+brl(preco(r,it.k))+' = '+brl(q*preco(r,it.k)):''}
  $('dtotV').textContent=brl(totDia(r));
  const dd=despDia(r),re=reembDia(r);$('despSub').textContent=dd?'Despesas: '+brl(dd)+(re?' · Reembolso a cobrar: '+brl(re):'')+' · Lucro do dia: '+brl(totDia(r)+re-dd):'';
}
function totais(){
  const dias=M().dias,t={};
  for(const it of IT)t[it.k]={q:0,v:0};
  for(const d in dias){const r=dias[d];for(const it of IT){const q=r[it.k]||0;t[it.k].q+=q;t[it.k].v+=q*preco(r,it.k)}}
  t.g=IT.reduce((s,it)=>s+t[it.k].v,0);
  t.re=Object.values(dias).reduce((s,r)=>s+reembDia(r),0);t.g+=t.re;
  t.d=Object.values(dias).reduce((s,r)=>s+despDia(r),0)+geraisMes(M());t.l=t.g-t.d;
  return t;
}
function renderTot(){
  const t=totais();
  $('totT').textContent='Total de '+MESES[mes].toLowerCase();
  const un=k=>{const ps=[...new Set(Object.values(M().dias).filter(r=>r[k]>0).map(r=>preco(r,k)))];return ps.length>1?'variado':brl(ps.length?ps[0]:cfg.precos[k])};
  $('totB').innerHTML=IT.filter(it=>!it.oculto||t[it.k].q).map(it=>`<tr><td>${esc(it.nome)}</td><td>${fq(it,t[it.k].q)}</td><td>${un(it.k)}</td><td>${brl(t[it.k].v)}</td></tr>`).join('')+(t.re?`<tr><td>Reembolsos</td><td></td><td></td><td>${brl(t.re)}</td></tr>`:'');
  renderGerais();
  const novo=brl(t.g);
  if($('totG').textContent!==novo&&$('totG').textContent){for(const el of [$('totG'),$('barraV')]){el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')}}
  $('totG').textContent=novo;$('barraV').textContent=novo;$('kT').textContent=novo;
  const nd=Object.values(M().dias).filter(r=>IT.some(it=>r[it.k]>0)).length;
  $('kD').textContent=nd;$('kM').textContent=brl(t.l);$('totD').textContent=brl(t.d);$('totL').textContent=brl(t.l);
  $('share').innerHTML=t.g?IT.filter(it=>t[it.k].v>0).map(it=>`<i style="width:${(t[it.k].v/t.g*100).toFixed(2)}%;background:${it.cor}" title="${it.nome}"></i>`).join(''):'';
}

// ---------- edição ----------
function editaDia(fn){
  const dias=M().dias;
  guardaUndo([selD]);
  const r=dias[selD]||{};fn(r);
  for(const it of IT)if(r[it.k]>0&&r['v'+it.k]==null)r['v'+it.k]=cfg.precos[it.k];
  if(r.desp&&!r.desp.length)delete r.desp;
  const vazio=!IT.some(it=>r[it.k]>0)&&!r.obs&&!r.desp;
  if(vazio)delete dias[selD];else dias[selD]=r;
  salva(ym());
}
function atualizaGrade(){
  const b=$('grid').querySelector(`[data-d="${selD}"]`);const r=M().dias[selD]||{};
  if(b){b.querySelector('.chips').innerHTML=chipsDe(r);
  b.querySelector('.vt').textContent=totDia(r)?curto(totDia(r)):'';
  b.classList.toggle('has',IT.some(it=>r[it.k]>0)||!!r.obs||!!r.desp);b.classList.toggle('temd',despDia(r)>0)}
  subDia();renderTot();
}
$('grid').addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;
  if(multi){const d=+b.dataset.d;msel.has(d)?msel.delete(d):msel.add(d);b.classList.toggle('msel',msel.has(d));multiInfo();return}
  selD=+b.dataset.d;render();if(innerWidth<700)$('dia').scrollIntoView({behavior:'smooth',block:'start'})});
$('diaRows').addEventListener('click',e=>{
  const b=e.target.closest('[data-m],[data-p]');if(!b)return;
  const k=b.dataset.m||b.dataset.p,it=itDe(k),delta=(b.dataset.p?1:-1)*passo(it);
  editaDia(r=>{r[k]=Math.max(0,Math.round(((r[k]||0)+delta)*100)/100)});
  $('q'+k).value=fmtQ((M().dias[selD]||{})[k]||0);atualizaGrade();
});
$('diaRows').addEventListener('input',e=>{
  const id=e.target.id,k=id.slice(1);
  if(id[0]==='q')editaDia(r=>{r[k]=lerQ(itDe(k),e.target.value)});
  if(id[0]==='v')editaDia(r=>{r['v'+k]=num(e.target.value)});
  atualizaGrade();
});
$('obs').addEventListener('input',e=>{editaDia(r=>{if(e.target.value.trim())r.obs=e.target.value;else delete r.obs});atualizaGrade()});
$('copiaAnt').addEventListener('click',()=>{
  let d=selD-1;const dias=M().dias;while(d>0&&!dias[d])d--;
  if(d<1){$('msg').textContent='Nenhum dia anterior com lançamento neste mês.';return}
  const src=JSON.parse(JSON.stringify(dias[d]));delete src.obs;delete src.desp;for(const it of IT)delete src['v'+it.k];
  editaDia(r=>{for(const k in r)delete r[k];Object.assign(r,src)});render();
  $('msg').textContent='Copiado do dia '+d+'.';
});
$('limpa').addEventListener('click',()=>{editaDia(r=>{for(const k in r)delete r[k]});render()});
$('desfaz').addEventListener('click',()=>{
  if(!undo)return;const m=meses[undo.k]||(meses[undo.k]={dias:{}});
  for(const [d,r] of undo.list){if(r)m.dias[d]=r;else delete m.dias[d]}
  salva(undo.k);undo=null;$('desfaz').disabled=$('desfaz2').disabled=true;render();
});
$('tabRows').addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;cfg.precos[k]=num(e.target.value);
  for(const it of IT)if(it.extra&&it.extra.de===k){cfg.precos[it.k]=Math.round(cfg.precos[k]*(1+it.extra.pct/100)*100)/100;const el=$('p'+it.k);if(el)el.value=fmt(cfg.precos[it.k])}salva('cfg');renderDia();renderTot()});
$('titulo').addEventListener('input',e=>{cfg.titulo=e.target.value;salva('cfg')});
$('prev').addEventListener('click',()=>{if(--mes<0){mes=11;ano--}selD=1;render();carregaMes(ym());if(perModo!=='hoje'){if(perModo==='livre')perModo='mes';aplicaModo()}});
$('next').addEventListener('click',()=>{if(++mes>11){mes=0;ano++}selD=1;render();carregaMes(ym());if(perModo!=='hoje'){if(perModo==='livre')perModo='mes';aplicaModo()}});

// ---------- texto ----------
$('copia').addEventListener('click',async()=>{
  await carregaPeriodo();
  const per=periodo(),t=totaisPer(per);
  ofereceCobranca();
  let s=`*${cliAtual().nome} — ${dstr(per[0])} a ${dstr(per[per.length-1])} (${per.length} dias)*\n${cfg.titulo?cfg.titulo+'\n':''}`;
  per.forEach(dt=>{const r=diaDe(dt);
    const p=IT.filter(it=>r[it.k]>0).map(it=>`${fq(it,r[it.k])} ${it.nome.toLowerCase()}`).join(', ');
    const rv=reembDia(r),pr=[p,rv?'reembolso '+brl(rv):''].filter(Boolean).join(', ');
    if(pr||r.obs)s+=`${dstr(dt)}: ${pr}${r.obs?' ('+r.obs+')':''}\n`});
  s+='\n'+IT.filter(it=>t[it.k].q).map(it=>`${it.nome}: ${fq(it,t[it.k].q)} = ${brl(t[it.k].v)}`).join('\n')+(t.re?`\nReembolso de despesas: ${brl(t.re)}`:'')+`\n*Total: ${brl(t.g)}*`;
  if(usaPix()&&t.g>0)s+=`\n\n*Pix:* ${(cfg.pix.chave||'').trim()}\nPix copia e cola:\n${pixPayload(t.g)}`;
  if(nf&&$('nfInc').checked)s+=`\n${tituloAnexo()} em anexo.`;
  if(DESK){try{await cffDesk.copiarTexto(s);$('msg').textContent='Resumo copiado. No WhatsApp, cole com Ctrl+V.';return}catch(e){}}
  if(NATIVO){try{await Cap.Share.share({text:s,dialogTitle:'Enviar resumo'});return}catch(e){if(String(e).includes('cancel'))return}}
  if(!NATIVO&&navigator.share&&WEBAPP){try{await navigator.share({text:s});return}catch(e){if(e&&e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(s);$('msg').textContent='Resumo copiado. Cole no WhatsApp.'}catch(e){$('msg').textContent='Não foi possível copiar neste aparelho.'}
});

// ---------- app Android (Capacitor) ----------
const Cap=(window.Capacitor&&window.Capacitor.Plugins)||{};
const NATIVO=!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform()&&Cap.Share&&Cap.Filesystem);
// computador (instalador Windows): salvar e copiar com os recursos do sistema
const DESK=!!(window.cffDesk&&window.cffDesk.salvar);
if(DESK){$('exp').textContent='Salvar e copiar imagem';$('copia').textContent='Copiar resumo em texto';$('barraB').textContent='Exportar';}
if(NATIVO){$('exp').textContent='Enviar imagem pelo WhatsApp';$('copia').textContent='Enviar resumo em texto';$('barraB').textContent='Enviar';}

// ---------- imagem JPEG ----------
const LOGO_IMG=new Image();LOGO_IMG.src='data:image/png;base64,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';
function logo(x,X,Y,S){
  if(LOGO_IMG.complete&&LOGO_IMG.naturalWidth){x.drawImage(LOGO_IMG,X,Y,S,S);return}
  x.save();x.translate(X,Y);x.scale(S/48,S/48);
  const g=x.createLinearGradient(0,0,48,48);g.addColorStop(0,'#3a9bff');g.addColorStop(1,'#0051d5');
  x.fillStyle=g;x.beginPath();x.roundRect(0,0,48,48,12);x.fill();
  x.fillStyle='#fff';x.beginPath();x.roundRect(7,11,34,30,6);x.fill();
  x.strokeStyle='#0051d5';x.lineWidth=2.5;x.beginPath();x.moveTo(7,19);x.lineTo(41,19);x.stroke();
  x.strokeStyle='#fff';x.lineWidth=3.5;x.lineCap='round';x.beginPath();x.moveTo(16,7);x.lineTo(16,15);x.moveTo(32,7);x.lineTo(32,15);x.stroke();
  x.fillStyle='#0051d5';x.font='900 14px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';x.textAlign='center';x.fillText('CFF',24,35.5);x.textAlign='left';
  x.restore();
}
// ---------- período da imagem (15 ou 30 dias, quinzenas) ----------
let ndias=30,perModo='mes';
const MABR=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const dstr=d=>pad(d.getDate())+'/'+pad(d.getMonth()+1);
function iniData(){const v=$('ini').value.split('-').map(Number);return v.length===3&&v[0]?new Date(v[0],v[1]-1,v[2]):new Date(ano,mes,1)}
function periodo(){const s=iniData();return Array.from({length:ndias},(_,i)=>new Date(s.getFullYear(),s.getMonth(),s.getDate()+i))}
function diaDe(dt){const m=meses[mk(dt.getFullYear(),dt.getMonth())];return (m&&m.dias[dt.getDate()])||{}}
function setIni(dt,n,modo){$('ini').value=dt.getFullYear()+'-'+pad(dt.getMonth()+1)+'-'+pad(dt.getDate());if(n)ndias=n;if(modo)perModo=modo;mostraFim()}
function marcaPer(){
  for(const [id,m] of [['perQ1','q1'],['perQ2','q2'],['perHoje','hoje'],['perMes','mes']])$(id).classList.toggle('on',perModo===m);
  $('perDur').querySelectorAll('button').forEach(b=>{const on=+b.dataset.n===ndias;b.classList.toggle('on',on);b.setAttribute('aria-checked',on)});
}
function aplicaModo(){
  const ult=new Date(ano,mes+1,0).getDate();
  if(perModo==='q1')setIni(new Date(ano,mes,1),15);
  else if(perModo==='q2')setIni(new Date(ano,mes,16),ult-15);
  else if(perModo==='hoje'){const h=new Date();setIni(new Date(h.getFullYear(),h.getMonth(),h.getDate()-29),30)}
  else if(perModo==='mes')setIni(new Date(ano,mes,1),30);
  marcaPer();carregaPeriodo();
}
function mostraFim(){const p=periodo(),f=p[p.length-1];$('fim').textContent='até '+dstr(f)+'/'+f.getFullYear()+' · '+p.length+' dias'}
async function carregaPeriodo(){const ks=[...new Set(periodo().map(d=>mk(d.getFullYear(),d.getMonth())))];await Promise.all(ks.map(k=>carregaMes(k)))}
function totaisPer(p){const t={re:0};for(const it of IT)t[it.k]={q:0,v:0};
  for(const dt of p){const r=diaDe(dt);for(const it of IT){const q=r[it.k]||0;t[it.k].q+=q;t[it.k].v+=q*preco(r,it.k)}t.re+=reembDia(r)}
  t.g=IT.reduce((s,it)=>s+t[it.k].v,0)+t.re;return t}
$('ini').addEventListener('input',()=>{if(perModo!=='livre'){perModo='livre';if(ndias!==15)ndias=30}mostraFim();marcaPer();carregaPeriodo()});
$('perDur').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;ndias=+b.dataset.n;perModo='livre';mostraFim();marcaPer();carregaPeriodo()});

function desenha(){
  const W=1080,P=36,cw=(W-P*2)/7,ch=204;
  const p=periodo(),prim=p[0].getDay();
  const tPre=totaisPer(p),RIT=IT.filter(it=>tPre[it.k].q>0),LIT=RIT.length?RIT:ITV();
  const lm=document.createElement('canvas').getContext('2d');lm.font='700 22px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const legP=[];{let lx=P,ln=0;for(const it of LIT){const w=lm.measureText(it.nome).width+70;if(lx+w>W-P&&lx>P){ln++;lx=P}legP.push([it,lx,ln]);lx+=w}}
  const gy=230+(legP.length?legP[legP.length-1][2]:0)*32;
  const linhas=Math.ceil((prim+p.length)/7),ty=gy+40+linhas*ch+30;
  const lista=p.filter(dt=>{const r=diaDe(dt);return IT.some(it=>r[it.k]>0)||r.obs||reembDia(r)>0});
  const NRES=Math.max(1,RIT.length+(tPre.re?1:0));
  const PIXH=usaPix()?400:0;
  const gy2=ty+60+(NRES-1)*44+52;
  const dy=gy2+136+PIXH;
  const mx=document.createElement('canvas').getContext('2d');mx.font='600 22px -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const LIM=W-P-200,X0=P+190;
  const quebra=r=>{const ls=[[]];let xx=X0;for(const it of IT){const q=r[it.k]||0;if(!q)continue;const tx=fq(it,q)+' '+it.nome.toLowerCase();const w=mx.measureText(tx).width+46;if(xx+w-26>LIM&&ls[ls.length-1].length){ls.push([]);xx=X0}ls[ls.length-1].push([it,tx]);xx+=w}const rv=reembDia(r);if(rv){const tx='reembolso '+brl(rv),w=mx.measureText(tx).width+46;if(xx+w-26>LIM&&ls[ls.length-1].length){ls.push([]);xx=X0}ls[ls.length-1].push([REEMB,tx])}return ls};
  const altura=dt=>{const r=diaDe(dt);return 56+(quebra(r).length-1)*30+(r.obs?28:0)};
  const H0=dy+(lista.length?70+lista.reduce((s,dt)=>s+altura(dt),0):0)+30;
  const usaNF=!!nf&&$('nfInc').checked,alto=nf&&nf.height/nf.width>1.6,nfW=usaNF?Math.min(W-P*2,alto?560:W-P*2,Math.max(420,nf.width)):0,nfH=usaNF?Math.round(nfW*nf.height/nf.width):0,nfX=Math.round((W-nfW)/2);
  const H=H0+(usaNF?110+nfH+30:0);
  const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  const F=(w,s)=>`${w} ${s}px -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  x.fillStyle='#f2f2f7';x.fillRect(0,0,W,H);
  const hg=x.createRadialGradient(W*.3,0,20,W*.3,0,W*.9);hg.addColorStop(0,'#24324a');hg.addColorStop(1,'#0b0f16');x.fillStyle=hg;x.fillRect(0,0,W,170);
  logo(x,W-P-76,24,76);
  x.fillStyle='#cfe0ff';x.font=F(800,14);x.textAlign='right';x.fillText('CONTROLE FINANCEIRO',W-P,122);x.fillText('PARA FREELANCERS',W-P,140);x.fillStyle='#7fb6ff';x.font=F(700,15);x.fillText('by LHDF',W-P,162);x.textAlign='left';
  const fim=p[p.length-1];
  x.fillStyle='#fff';x.font=F(800,50);x.fillText(dstr(p[0])+'/'+p[0].getFullYear()+' a '+dstr(fim)+'/'+fim.getFullYear(),P,82);
  x.fillStyle='#b9cbe6';x.font=F(600,28);let sub=cliAtual().nome+(cfg.titulo?' · '+cfg.titulo:'')+' · '+p.length+' dias';while(x.measureText(sub).width>W-P*2-200&&sub.length>8)sub=sub.slice(0,-2);x.fillText(sub,P,132);
  x.font=F(700,22);
  for(const [it,lx,ln] of legP){x.fillStyle=it.cor;x.fillRect(lx,190+ln*32,20,20);x.fillStyle='#1c1c1e';x.fillText(it.nome,lx+28,208+ln*32)}
  x.font=F(700,20);x.fillStyle='#6e6e73';
  ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].forEach((w,i)=>x.fillText(w,P+i*cw+8,gy+28));
  p.forEach((dt,k)=>{
    const i=prim+k,cx=P+(i%7)*cw,cy=gy+40+Math.floor(i/7)*ch,r=diaDe(dt);
    const tem=IT.some(it=>r[it.k]>0)||reembDia(r)>0;
    x.fillStyle=tem?'#e6f0ff':'#fff';x.beginPath();x.roundRect(cx+3,cy+3,cw-6,ch-6,12);x.fill();
    if(tem){x.strokeStyle='#007aff';x.lineWidth=2;x.stroke()}
    x.fillStyle='#1c1c1e';x.font=F(800,24);x.fillText(dt.getDate(),cx+10,cy+30);
    if(k===0||dt.getDate()===1){const w=x.measureText(dt.getDate()).width;x.fillStyle='#007aff';x.font=F(800,17);x.fillText(MABR[dt.getMonth()],cx+16+w,cy+29)}
    let yy=cy+56;x.font=F(800,19);
    const us=IT.filter(it=>r[it.k]>0);us.slice(0,us.length>5?4:5).forEach(it=>{const q=r[it.k];
      x.fillStyle=it.cor;x.beginPath();x.roundRect(cx+10,yy-16,cw-22,23,6);x.fill();
      x.fillStyle='#fff';x.fillText((it.tipo==='hora'?fmtQ(q)+'h ':q>1?q+'× ':'')+it.cur,cx+15,yy+1);yy+=26});
    if(us.length>5){x.fillStyle='#6e6e73';x.fillText('+'+(us.length-4)+' itens',cx+12,yy+1)}
    if(tem){x.fillStyle='#1c1c1e';x.font=F(800,19);x.textAlign='right';x.fillText(brl(totDia(r)+reembDia(r)),cx+cw-10,cy+ch-14);x.textAlign='left'}
  });
  const t=totaisPer(p);
  x.fillStyle='#1c1c1e';x.font=F(800,30);x.fillText('Resumo dos '+p.length+' dias',P,ty+10);
  x.font=F(600,26);
  RIT.forEach((it,i)=>{const y=ty+60+i*44;
    x.fillStyle=it.cor;x.fillRect(P,y-20,22,22);
    x.fillStyle='#1c1c1e';x.textAlign='left';x.fillText(`${it.nome}: ${fq(it,t[it.k].q)}`,P+34,y);
    x.textAlign='right';x.fillText(brl(t[it.k].v),W-P,y);x.textAlign='left';
    x.fillStyle='#d8d8dd';x.fillRect(P,y+14,W-P*2,2)});
  if(t.re){const y=ty+60+RIT.length*44;x.fillStyle=REEMB.cor;x.fillRect(P,y-20,22,22);x.fillStyle='#1c1c1e';x.fillText('Reembolso de despesas',P+34,y);x.textAlign='right';x.fillText(brl(t.re),W-P,y);x.textAlign='left';x.fillStyle='#d8d8dd';x.fillRect(P,y+14,W-P*2,2)}
  x.fillStyle='#007aff';x.beginPath();x.roundRect(P,gy2,W-P*2,96,18);x.fill();
  x.fillStyle='#fff';x.font=F(700,30);x.fillText('Total',P+24,gy2+60);
  x.font=F(800,50);x.textAlign='right';x.fillText(brl(t.g),W-P-24,gy2+66);x.textAlign='left';
  if(PIXH){
    const py=gy2+126,S=320;
    x.fillStyle='#fff';x.beginPath();x.roundRect(P,py,W-P*2,PIXH-30,18);x.fill();
    desenhaQR(x,pixPayload(t.g),P+20,py+25,S);
    const tx=P+S+50;
    x.fillStyle='#00a868';x.font=F(800,34);x.fillText('Pague com Pix',tx,py+70);
    x.fillStyle='#1c1c1e';x.font=F(800,44);x.fillText(brl(t.g),tx,py+128);
    x.fillStyle='#6e6e73';x.font=F(600,22);x.fillText('Abra o app do banco e leia o QR Code',tx,py+175);
    x.fillText('ou use o Pix copia e cola do resumo.',tx,py+205);
    x.fillStyle='#1c1c1e';x.font=F(700,22);let ck='Chave: '+(cfg.pix.chave||'').trim();while(x.measureText(ck).width>W-P-tx-20&&ck.length>10)ck=ck.slice(0,-2);x.fillText(ck,tx,py+260);
    let nm=(cfg.pix.nome||cfg.titulo||'').trim();if(nm){x.font=F(600,22);while(x.measureText(nm).width>W-P-tx-20&&nm.length>6)nm=nm.slice(0,-2);x.fillText(nm,tx,py+292)}
  }
  if(lista.length){
    x.fillStyle='#1c1c1e';x.font=F(800,30);x.fillText('Detalhe por dia',P,dy+20);
    let y=dy+70;
    for(const dt of lista){const r=diaDe(dt);
      const sem=dt.toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','');
      x.fillStyle='#1c1c1e';x.font=F(800,24);x.fillText(dstr(dt)+' '+sem,P,y);
      x.textAlign='right';x.fillText(brl(totDia(r)+reembDia(r)),W-P,y);x.textAlign='left';
      x.font=F(600,22);let xx=P+190;
      quebra(r).forEach((ln,li)=>{let xx=X0;for(const [it,tx] of ln){x.fillStyle=it.cor;x.fillRect(xx,y-16+li*30,14,14);x.fillStyle='#1c1c1e';x.fillText(tx,xx+20,y+li*30);xx+=x.measureText(tx).width+46}});y+=(quebra(r).length-1)*30;
      if(r.obs){x.fillStyle='#6e6e73';x.font=F(600,20);let o=r.obs;while(x.measureText(o).width>W-P*2-190&&o.length>3)o=o.slice(0,-2);if(o!==r.obs)o+='…';x.fillText(o,P+190,y+30);y+=28}
      x.fillStyle='#d8d8dd';x.fillRect(P,y+18,W-P*2,2);y+=56}
  }
  if(usaNF){
    const ny=H0+10,num=$('nfNum').value.trim();
    x.fillStyle='#1c1c1e';x.font=F(800,30);x.fillText(tituloAnexo(),P,ny+30);
    x.fillStyle='#fff';x.beginPath();x.roundRect(nfX-6,ny+64,nfW+12,nfH+12,14);x.fill();
    x.save();x.beginPath();x.roundRect(nfX,ny+70,nfW,nfH,10);x.clip();x.drawImage(nf,nfX,ny+70,nfW,nfH);x.restore();
  }
  return c;
}
// ---------- nota fiscal ----------
let nf=null,tipo='nf';
function tituloAnexo(){const n=$('nfNum').value.trim();return tipo==='nf'?'Nota fiscal'+(n?' nº '+n:''):'Comprovante de pagamento'+(n?' · '+n:'')}
function setTipo(t,guarda){tipo=t;$('tNF').classList.toggle('on',t==='nf');$('tCP').classList.toggle('on',t==='cp');
  $('tNF').setAttribute('aria-checked',t==='nf');$('tCP').setAttribute('aria-checked',t==='cp');
  $('nfNum').placeholder=t==='nf'?'Número da nota (opcional)':'Código da transação ou NSU (opcional)';
  if(guarda)salvaNF()}
function salvaNF(){try{const v=JSON.parse(localStorage.getItem(nfk())||'null');if(v){v.num=$('nfNum').value;v.tipo=tipo;localStorage.setItem(nfk(),JSON.stringify(v))}}catch(e){}}
const nfk=()=>'cff-anexo-'+cfg.cli;
try{const v=localStorage.getItem('cff-nota-fiscal');if(v&&!localStorage.getItem('cff-anexo-c1')){localStorage.setItem('cff-anexo-c1',v)}localStorage.removeItem('cff-nota-fiscal')}catch(e){}
function carregaImg(src){return new Promise((ok,er)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=er;i.src=src})}
function reduz(fonte,w,h){const k=Math.min(1,1600/w);const c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(fonte,0,0,c.width,c.height);return c.toDataURL('image/jpeg',0.85)}
function carregaScript(src){return new Promise((ok,er)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=er;document.head.appendChild(s)})}
async function pdfParaImg(file){
  if(!window.pdfjsLib){
    await carregaScript('pdf.worker.min.js');
    await carregaScript('pdf.min.js');
  }
  const doc=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise;
  const pg=await doc.getPage(1);const v0=pg.getViewport({scale:1});const vp=pg.getViewport({scale:1600/v0.width});
  const c=document.createElement('canvas');c.width=vp.width;c.height=vp.height;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:x,viewport:vp}).promise;
  return c.toDataURL('image/jpeg',0.85);
}
async function defineNF(src,guarda){
  nf=await carregaImg(src);
  $('nfPrev').src=src;$('nfBox').hidden=false;$('nfRem').hidden=false;$('nfBtn').textContent='Trocar arquivo';
  if(guarda){try{localStorage.setItem(nfk(),JSON.stringify({src,num:$('nfNum').value,tipo}))}catch(e){$('nfMsg').textContent='Arquivo grande demais para guardar neste aparelho: ele sai na imagem agora, mas não fica salvo.'}}
}
$('nfBtn').addEventListener('click',()=>$('nfArq').click());
$('nfArq').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  $('nfMsg').textContent='Carregando…';
  try{
    let src;
    if(f.type==='application/pdf'||/\.pdf$/i.test(f.name))src=await pdfParaImg(f);
    else{const u=URL.createObjectURL(f);const i=await carregaImg(u);src=reduz(i,i.naturalWidth,i.naturalHeight);URL.revokeObjectURL(u)}
    await defineNF(src,true);$('nfInc').checked=true;$('nfMsg').textContent='Anexado. Sai no fim da imagem exportada.';
  }catch(err){$('nfMsg').textContent='Não consegui abrir esse arquivo. Tente uma foto (JPG ou PNG) ou um PDF.'}
});
$('nfRem').addEventListener('click',()=>{nf=null;$('nfBox').hidden=true;$('nfRem').hidden=true;$('nfBtn').textContent='Anexar';$('nfNum').value='';$('nfMsg').textContent='Anexo removido.';try{localStorage.removeItem(nfk())}catch(e){}});
$('nfNum').addEventListener('input',salvaNF);
$('tNF').addEventListener('click',()=>setTipo('nf',true));$('tCP').addEventListener('click',()=>setTipo('cp',true));
function limpaAnexoUI(){nf=null;$('nfBox').hidden=true;$('nfRem').hidden=true;$('nfBtn').textContent='Anexar';$('nfNum').value='';$('nfMsg').textContent=''}
function carregaAnexo(){limpaAnexoUI();try{const v=JSON.parse(localStorage.getItem(nfk())||'null');if(v&&v.src){$('nfNum').value=v.num||'';setTipo(v.tipo||'nf',false);defineNF(v.src,false)}}catch(e){}}
carregaAnexo();

let dl=null,arqPronto=null;

// ---------- anotações (por cliente e mês) ----------
const NCORES=['#dceaff','#dff6e4','#ffe0e6','#ece4ff','#eef0f3'];
let notaDel=null;
function notas(){const m=M();if(!m.notas)m.notas=[];return m.notas}
function renderNotas(){
  $('notasT').textContent='Anotações · '+cliAtual().nome+' · '+MESES[mes].toLowerCase();
  const ns=notas();
  $('notasG').innerHTML=ns.length?ns.map(n=>`<div class="nota${n.feita?' feita':''}" style="background:${NCORES.includes(n.cor)?n.cor:NCORES[0]}" data-id="${esc(n.id)}">
    <textarea aria-label="Anotação" placeholder="Escreva aqui…">${esc(n.txt||'')}</textarea>
    <div class="nb">${NCORES.map(c=>`<button class="cor${c===n.cor?' on':''}" data-cor="${c}" style="background:${c}" aria-label="Cor da anotação"></button>`).join('')}<span class="sp"></span>
    <button class="ac" data-feita="1">${n.feita?'Reabrir':'Feito'}</button><button class="ac" data-del="1" aria-label="Apagar anotação">Apagar</button></div></div>`).join('')
    :'<p class="nVazio">Nenhuma anotação neste mês. Toque em "+ Nova anotação" para lembrar combinados, horários, endereços ou valores extras.</p>';
}
$('notaNova').addEventListener('click',()=>{
  const n={id:'n'+Date.now().toString(36),txt:'',cor:NCORES[0],em:new Date().toISOString()};
  notas().unshift(n);salva(ym());renderNotas();
  const t=$('notasG').querySelector('textarea');if(t)t.focus();
});
$('notasG').addEventListener('input',e=>{
  if(e.target.tagName!=='TEXTAREA')return;
  const id=e.target.closest('.nota').dataset.id,n=notas().find(x=>x.id===id);if(!n)return;
  n.txt=e.target.value;salva(ym());
});
$('notasG').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const el=b.closest('.nota'),id=el.dataset.id,ns=notas(),n=ns.find(x=>x.id===id);if(!n)return;
  if(b.dataset.cor){n.cor=b.dataset.cor;el.style.background=n.cor;el.querySelectorAll('.cor').forEach(c=>c.classList.toggle('on',c===b))}
  else if(b.dataset.feita){n.feita=!n.feita;el.classList.toggle('feita',n.feita);b.textContent=n.feita?'Reabrir':'Feito'}
  else if(b.dataset.del){notaDel={k:ym(),n,i:ns.indexOf(n)};ns.splice(ns.indexOf(n),1);renderNotas();
    $('notasMsg').innerHTML='Anotação apagada. <button class="ac" id="notaVolta" style="min-height:36px">Desfazer</button>'}
  salva(ym());
});
$('notasMsg').addEventListener('click',e=>{
  if(e.target.id!=='notaVolta'||!notaDel)return;
  const m=meses[notaDel.k]||(meses[notaDel.k]={dias:{}});if(!m.notas)m.notas=[];
  m.notas.splice(notaDel.i,0,notaDel.n);salva(notaDel.k);notaDel=null;$('notasMsg').textContent='';renderNotas();
});


// ---------- despesas do dia ----------
function renderDesp(){
  const r=M().dias[selD]||{},ds=r.desp||[];
  $('despRows').innerHTML=ds.map((x,i)=>`<div class="dRow" data-i="${i}">
    <select data-f="cat" aria-label="Categoria da despesa">${CATS.map(c=>`<option${c===x.cat?' selected':''}>${esc(c)}</option>`).join('')}</select>
    <input class="dd" data-f="desc" value="${esc(x.desc||'')}" placeholder="Descrição (opcional)" aria-label="Descrição da despesa">
    <input data-f="valor" inputmode="decimal" value="${x.valor?fmt(+x.valor):''}" placeholder="R$" aria-label="Valor da despesa">
    <button data-del="1" aria-label="Remover despesa">×</button>
    <label class="rb"><input type="checkbox" data-f="reemb"${x.reemb?' checked':''}> Cobrar do cliente (reembolso)</label></div>`).join('');
}
$('despNova').addEventListener('click',()=>{
  editaDia(r=>{(r.desp=r.desp||[]).push({id:'d'+Date.now().toString(36),cat:CATS[0],desc:'',valor:0})});
  renderDesp();atualizaGrade();const v=$('despRows').querySelectorAll('[data-f="valor"]');if(v.length)v[v.length-1].focus();
});
function editaDesp(e){
  const row=e.target.closest('.dRow');if(!row)return;const i=+row.dataset.i,f=e.target.dataset.f;if(!f)return;
  editaDia(r=>{const x=(r.desp||[])[i];if(!x)return;x[f]=f==='valor'?num(e.target.value):f==='reemb'?e.target.checked:e.target.value});
  atualizaGrade();
}
$('despRows').addEventListener('input',editaDesp);
$('despRows').addEventListener('change',editaDesp);
$('despRows').addEventListener('click',e=>{
  const b=e.target.closest('[data-del]');if(!b)return;const i=+b.closest('.dRow').dataset.i;
  editaDia(r=>{(r.desp||[]).splice(i,1)});renderDesp();atualizaGrade();
});

// ---------- relatório anual ----------
const MABR3=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
let relDados=null;
function anosComDados(){const a=new Set([new Date().getFullYear(),ano]);for(const k in meses){const m=k.match(/(\d{4})-\d{2}$/);if(m)a.add(+m[1])}return [...a].sort((x,y)=>y-x)}
function abreRel(){
  $('relAno').innerHTML=anosComDados().map(a=>`<option${a===ano?' selected':''}>${a}</option>`).join('');
  $('relCli').innerHTML=`<option value="todos">Todos os clientes</option>`+cfg.clientes.map(k=>`<option value="${esc(k.id)}"${k.id===cfg.cli?' selected':''}>${esc(k.nome)}</option>`).join('');
  $('relOv').hidden=false;$('relMsg').textContent='';montaRel();$('relX').focus();
}
async function calcRel(a,cid){
  const cls=cid==='todos'?cfg.clientes:cfg.clientes.filter(k=>k.id===cid);
  await Promise.all(cls.flatMap(c=>MABR3.map((_,m)=>carregaMes(pref(c.id)+a+'-'+pad(m+1)))));
  const R={ano:a,cid,nomeCli:cid==='todos'?'Todos os clientes':cls[0].nome,meses:MABR3.map(()=>({r:0,d:0,dias:0})),cats:{},cli:{},linhas:[]};
  for(const c of cls){R.cli[c.id]={nome:c.nome,r:0,d:0,dias:0};
    for(let m=0;m<12;m++){const mm=meses[pref(c.id)+a+'-'+pad(m+1)];if(!mm)continue;
      for(const d of Object.keys(mm.dias).map(Number).sort((x,y)=>x-y)){const r=mm.dias[d],rv=totDia(r,c.itens),dv=despDia(r),data=pad(d)+'/'+pad(m+1)+'/'+a;
        const re=reembDia(r);R.meses[m].r+=rv+re;R.meses[m].d+=dv;R.cli[c.id].r+=rv+re;R.cli[c.id].d+=dv;
        if(c.itens.some(it=>r[it.k]>0)){R.meses[m].dias++;R.cli[c.id].dias++}
        for(const it of c.itens){const q=r[it.k]||0;if(q)R.linhas.push([data,c.nome,'Receita',it.nome,r.obs||'',q,preco(r,it.k),q*preco(r,it.k)])}
        for(const x of r.desp||[]){const v=+x.valor||0;if(!v)continue;R.cats[x.cat]=(R.cats[x.cat]||0)+v;R.linhas.push([data,c.nome,'Despesa',x.cat,x.desc||'',1,v,-v]);if(x.reemb)R.linhas.push([data,c.nome,'Reembolso',x.cat,x.desc||'',1,v,v])}
      }
      for(const x of mm.gerais||[]){const v=+x.valor||0;if(!v)continue;R.meses[m].d+=v;R.cli[c.id].d+=v;R.cats[x.cat]=(R.cats[x.cat]||0)+v;R.linhas.push([pad(m+1)+'/'+a,c.nome,'Despesa do mês',x.cat,x.desc||'',1,v,-v])}
    }}
  R.r=R.meses.reduce((s,x)=>s+x.r,0);R.d=R.meses.reduce((s,x)=>s+x.d,0);R.l=R.r-R.d;R.dias=R.meses.reduce((s,x)=>s+x.dias,0);
  return R;
}
async function montaRel(){
  $('relCont').innerHTML='<p class="small">Calculando…</p>';
  const R=relDados=await calcRel(+$('relAno').value,$('relCli').value);
  const mx=Math.max(1,...R.meses.map(x=>Math.max(x.r,x.d)));
  const neg=v=>v<0?' class="neg"':'';
  const catL=Object.entries(R.cats).sort((x,y)=>y[1]-x[1]);
  const cliL=Object.values(R.cli).filter(c=>c.r||c.d).sort((x,y)=>y.r-x.r);
  $('relCont').innerHTML=`
  <div class="rK"><div><small>Receita</small><b>${brl(R.r)}</b></div><div><small>Despesas</small><b>${brl(R.d)}</b></div><div class="rl"><small>Lucro</small><b>${brl(R.l)}</b></div><div><small>Dias trabalhados</small><b>${R.dias}</b></div></div>
  <div class="rG"><div class="rLeg"><span><i style="background:var(--ac)"></i>Receita</span><span><i style="background:#ff3b30"></i>Despesas</span><span>À direita: lucro</span></div>
  ${R.meses.map((x,m)=>`<div class="rB"><span>${MABR3[m]}</span><span class="bars"><i class="bR" style="width:${(x.r/mx*100).toFixed(1)}%"></i><i class="bD" style="width:${(x.d/mx*100).toFixed(1)}%"></i></span><span${neg(x.r-x.d)}>${x.r||x.d?brl(x.r-x.d):'—'}</span></div>`).join('')}</div>
  <h3 class="rH">Mês a mês · ${esc(R.nomeCli)}</h3>
  <div class="scroll"><table class="rT"><thead><tr><th>Mês</th><th>Dias</th><th>Receita</th><th>Despesas</th><th>Lucro</th></tr></thead><tbody>
  ${R.meses.map((x,m)=>`<tr><td>${MESES[m]}</td><td>${x.dias}</td><td>${brl(x.r)}</td><td>${brl(x.d)}</td><td${neg(x.r-x.d)}>${brl(x.r-x.d)}</td></tr>`).join('')}
  </tbody><tfoot><tr><td>Total</td><td>${R.dias}</td><td>${brl(R.r)}</td><td>${brl(R.d)}</td><td${neg(R.l)}>${brl(R.l)}</td></tr></tfoot></table></div>
  ${catL.length?`<h3 class="rH">Despesas por categoria</h3><table class="rT"><tbody>${catL.map(([c,v])=>`<tr><td>${esc(c)}</td><td>${brl(v)}</td><td>${(v/R.d*100).toFixed(0)}%</td></tr>`).join('')}</tbody></table>`:''}
  ${R.cid==='todos'&&cliL.length?`<h3 class="rH">Por cliente</h3><div class="scroll"><table class="rT"><thead><tr><th>Cliente</th><th>Dias</th><th>Receita</th><th>Despesas</th><th>Lucro</th></tr></thead><tbody>${cliL.map(c=>`<tr><td>${esc(c.nome)}</td><td>${c.dias}</td><td>${brl(c.r)}</td><td>${brl(c.d)}</td><td${neg(c.r-c.d)}>${brl(c.r-c.d)}</td></tr>`).join('')}</tbody></table></div>`:''}
  ${!R.r&&!R.d?'<p class="small">Nenhum lançamento neste ano.</p>':''}`;
}
const fecharRel=()=>{$('relOv').hidden=true;$('relAbre').focus()};
$('relAbre').addEventListener('click',abreRel);
$('relX').addEventListener('click',fecharRel);
$('relOv').addEventListener('click',e=>{if(e.target===$('relOv'))fecharRel()});
$('relOv').addEventListener('keydown',e=>{if(e.key==='Escape')fecharRel()});
$('relAno').addEventListener('change',montaRel);$('relCli').addEventListener('change',montaRel);
const nomeRel=ext=>`CFF-relatorio-${relDados.ano}-${semAcento(relDados.nomeCli).replace(/ +/g,'-').slice(0,30)}.${ext}`;
const avisoRel=async(blob,nome,titulo)=>{try{const r=await entregaArquivo(blob,nome,titulo);$('relMsg').textContent=`Arquivo ${r}.`}catch(e){if(e&&(e.name==='AbortError'||String(e).toLowerCase().includes('cancel')))return;$('relMsg').textContent='Não consegui salvar o arquivo neste aparelho.'}};
$('relCsv').addEventListener('click',()=>{
  if(!relDados)return;const R=relDados;
  const n=v=>(Math.round(v*100)/100).toFixed(2).replace('.',','),q=v=>{v=String(v);return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const L=[['Data','Cliente','Tipo','Item ou categoria','Descrição','Quantidade','Valor unitário','Total'].join(';')];
  for(const l of R.linhas)L.push([l[0],q(l[1]),l[2],q(l[3]),q(l[4]),l[5],n(l[6]),n(l[7])].join(';'));
  L.push('');L.push(['Mês','Dias','Receita','Despesas','Lucro'].join(';'));
  R.meses.forEach((x,m)=>L.push([MESES[m],x.dias,n(x.r),n(x.d),n(x.r-x.d)].join(';')));
  L.push(['Total',R.dias,n(R.r),n(R.d),n(R.l)].join(';'));
  avisoRel(new Blob(['\ufeff'+L.join('\r\n')],{type:'text/csv'}),nomeRel('csv'),'Planilha');
});
let pdfOk=null;
function carregaPDF(){if(window.jspdf&&window.jspdf.jsPDF.API.autoTable)return Promise.resolve();return pdfOk||(pdfOk=carregaScript('jspdf.umd.min.js').then(()=>carregaScript('jspdf.plugin.autotable.min.js')))}
$('relPdf').addEventListener('click',async()=>{
  if(!relDados)return;const R=relDados;$('relMsg').textContent='Gerando PDF…';
  try{await carregaPDF()}catch(e){$('relMsg').textContent='Não consegui carregar o gerador de PDF.';return}
  const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a4'}),W=210,M=14;
  const azul=[0,122,255],escuro=[11,15,22],vermelho=[255,59,48],cinza=[110,110,115];
  doc.setFillColor(...escuro);doc.rect(0,0,W,34,'F');
  doc.setFillColor(...azul);doc.roundedRect(M,8,18,18,4,4,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(8.5);doc.text('CFF',M+9,18.6,{align:'center'});
  doc.setFontSize(17);doc.text('Relatório anual '+R.ano,M+24,15.5);
  doc.setFont('helvetica','normal');doc.setFontSize(10.5);doc.setTextColor(185,203,230);doc.text(R.nomeCli+(cfg.titulo?' · '+cfg.titulo:''),M+24,22.5);
  doc.setFontSize(8);doc.text('CONTROLE FINANCEIRO PARA FREELANCERS · by LHDF',W-M,29,{align:'right'});
  const ks=[['Receita',brl(R.r)],['Despesas',brl(R.d)],['Lucro',brl(R.l)],['Dias trabalhados',String(R.dias)]],kw=(W-2*M-9)/4;
  ks.forEach(([t,v],i)=>{const x=M+i*(kw+3);doc.setFillColor(...(i===2?azul:[242,242,247]));doc.roundedRect(x,40,kw,18,3,3,'F');
    doc.setTextColor(...(i===2?[214,231,255]:cinza));doc.setFontSize(8);doc.text(t,x+3,46);doc.setTextColor(...(i===2?[255,255,255]:escuro));doc.setFont('helvetica','bold');doc.setFontSize(12);doc.text(v,x+3,53.5);doc.setFont('helvetica','normal')});
  // gráfico
  let y=66;const gh=42,gx=M+8,gw=W-2*M-8,mx=Math.max(1,...R.meses.map(x=>Math.max(x.r,x.d))),bw=gw/12;
  doc.setDrawColor(216,216,221);doc.line(gx,y+gh,gx+gw,y+gh);
  R.meses.forEach((x,m)=>{const bx=gx+m*bw+bw*.18,b1=bw*.3,hr=x.r/mx*gh,hd=x.d/mx*gh;
    doc.setFillColor(...azul);if(hr>0)doc.rect(bx,y+gh-hr,b1,hr,'F');doc.setFillColor(...vermelho);if(hd>0)doc.rect(bx+b1+.6,y+gh-hd,b1,hd,'F');
    doc.setTextColor(...cinza);doc.setFontSize(7.5);doc.text(MABR3[m],gx+m*bw+bw/2,y+gh+4,{align:'center'})});
  doc.setFillColor(...azul);doc.rect(M,y-4,3,3,'F');doc.setFillColor(...vermelho);doc.rect(M+20,y-4,3,3,'F');doc.setTextColor(...cinza);doc.text('Receita',M+4.5,y-1.6);doc.text('Despesas',M+24.5,y-1.6);
  y+=gh+10;
  const tema={theme:'grid',styles:{font:'helvetica',fontSize:9,cellPadding:2,lineColor:[226,226,230]},headStyles:{fillColor:azul,textColor:255},footStyles:{fillColor:[242,242,247],textColor:escuro,fontStyle:'bold'},columnStyles:{1:{halign:'right'},2:{halign:'right'},3:{halign:'right'},4:{halign:'right'}},margin:{left:M,right:M}};
  doc.autoTable(Object.assign({},tema,{startY:y,head:[['Mês','Dias','Receita','Despesas','Lucro']],body:R.meses.map((x,m)=>[MESES[m],x.dias,brl(x.r),brl(x.d),brl(x.r-x.d)]),foot:[['Total',R.dias,brl(R.r),brl(R.d),brl(R.l)]]}));
  const catL=Object.entries(R.cats).sort((a,b)=>b[1]-a[1]);
  if(catL.length)doc.autoTable(Object.assign({},tema,{startY:doc.lastAutoTable.finalY+8,head:[['Despesas por categoria','Total','%']],body:catL.map(([c,v])=>[c,brl(v),(v/R.d*100).toFixed(0)+'%'])}));
  const cliL=Object.values(R.cli).filter(c=>c.r||c.d).sort((a,b)=>b.r-a.r);
  if(R.cid==='todos'&&cliL.length)doc.autoTable(Object.assign({},tema,{startY:doc.lastAutoTable.finalY+8,head:[['Cliente','Dias','Receita','Despesas','Lucro']],body:cliL.map(c=>[c.nome,c.dias,brl(c.r),brl(c.d),brl(c.r-c.d)])}));
  const np=doc.getNumberOfPages(),hj=new Date().toLocaleDateString('pt-BR');
  for(let i=1;i<=np;i++){doc.setPage(i);doc.setFontSize(7.5);doc.setTextColor(...cinza);doc.text('Gerado pelo CFF '+VERSAO+' by LHDF em '+hj,M,290);doc.text('Página '+i+' de '+np,W-M,290,{align:'right'})}
  avisoRel(doc.output('blob'),nomeRel('pdf'),'PDF');
});


// ---------- despesas do mês (sem dia) ----------
function gerais(){const m=M();if(!m.gerais)m.gerais=[];return m.gerais}
function renderGerais(){
  const el=$('gerRows');if(!el||el.contains(document.activeElement))return;
  $('geraisT').textContent='Despesas de '+MESES[mes].toLowerCase()+' (sem dia)';
  el.innerHTML=gerais().map((x,i)=>`<div class="dRow" data-i="${i}">
    <select data-f="cat" aria-label="Categoria">${CATS.map(c=>`<option${c===x.cat?' selected':''}>${esc(c)}</option>`).join('')}</select>
    <input data-f="valor" inputmode="decimal" value="${x.valor?fmt(+x.valor):''}" placeholder="R$" aria-label="Valor">
    <button data-del="1" aria-label="Remover despesa">×</button>
    <input class="dd" data-f="desc" value="${esc(x.desc||'')}" placeholder="Descrição (ex.: celular, internet, DAS)" aria-label="Descrição"></div>`).join('');
}
$('gerNova').addEventListener('click',()=>{gerais().push({id:'g'+Date.now().toString(36),cat:'Outros',desc:'',valor:0});salva(ym());$('gerRows').innerHTML='';renderGerais();renderTot();const v=$('gerRows').querySelectorAll('[data-f="valor"]');if(v.length)v[v.length-1].focus()});
function editaGeral(e){const row=e.target.closest('.dRow');if(!row)return;const x=gerais()[+row.dataset.i],f=e.target.dataset.f;if(!x||!f)return;x[f]=f==='valor'?num(e.target.value):e.target.value;salva(ym());renderTot()}
$('gerRows').addEventListener('input',editaGeral);$('gerRows').addEventListener('change',editaGeral);
$('gerRows').addEventListener('click',e=>{const b=e.target.closest('[data-del]');if(!b)return;gerais().splice(+b.closest('.dRow').dataset.i,1);salva(ym());$('gerRows').innerHTML='';b.blur();renderGerais();renderTot()});
$('gerCopia').addEventListener('click',async()=>{
  const y=mes?ano:ano-1,m=mes?mes-1:11,k=mk(y,m);await carregaMes(k);const ant=(meses[k]&&meses[k].gerais)||[];
  if(!ant.length){$('msg').textContent='O mês anterior não tem despesas sem dia.';return}
  for(const x of ant)gerais().push(Object.assign({},x,{id:'g'+Date.now().toString(36)+Math.random().toString(36).slice(2,5)}));
  salva(ym());$('gerRows').innerHTML='';renderGerais();renderTot();$('msg').textContent='Copiadas '+ant.length+' despesa(s) do mês anterior.';
});
$('mdCat').innerHTML=CATS.map(c=>`<option>${c}</option>`).join('');

// ---------- backup automático / lembrete ----------
const BKP='cff-ultimo-backup',BKP_ADIA='cff-backup-adiado';
const marcaBackup=()=>{try{localStorage.setItem(BKP,new Date().toISOString());localStorage.removeItem(BKP_ADIA)}catch(e){}$('avisoBkp').hidden=true};
const temDados=()=>Object.values(meses).some(m=>Object.keys(m.dias||{}).length||(m.gerais||[]).length);
async function backupAuto(){
  if(!temDados())return;
  let ult=0,adia=0;try{ult=Date.parse(localStorage.getItem(BKP)||'')||0;adia=Date.parse(localStorage.getItem(BKP_ADIA)||'')||0}catch(e){}
  const dias=(Date.now()-ult)/864e5;if(dias<7)return;
  const json=JSON.stringify(pacote()),nome='CFF-backup-'+hojeStr()+'.json';
  if(DESK&&cffDesk.backupAuto){try{const pth=await cffDesk.backupAuto(nome,json);if(pth){marcaBackup();$('projMsg').textContent='Backup automático salvo em '+pth+'.';return}}catch(e){}}
  if(NATIVO){try{await Cap.Filesystem.writeFile({path:'CFF/'+nome,data:json,directory:'DOCUMENTS',encoding:'utf8',recursive:true});
    try{const ls=await Cap.Filesystem.readdir({path:'CFF',directory:'DOCUMENTS'});const ns=(ls.files||[]).map(f=>f.name||f).filter(n=>/^CFF-backup-.*\.json$/.test(n)).sort();for(const n of ns.slice(0,-8))await Cap.Filesystem.deleteFile({path:'CFF/'+n,directory:'DOCUMENTS'})}catch(e){}
    marcaBackup();$('projMsg').textContent='Backup automático salvo na pasta Documentos/CFF do celular.';return}catch(e){}}
  if(Date.now()-adia<3*864e5)return;
  $('avisoBkpT').textContent=ult?`Faz ${Math.floor(dias)} dias que você não salva um backup.`:'Você ainda não salvou nenhum backup.';
  $('avisoBkp').hidden=false;
}
$('bkpAgora').addEventListener('click',()=>$('projSalva').click());
$('avisoProj').addEventListener('click',()=>$('projSalva').click());
$('bkpDepois').addEventListener('click',()=>{try{localStorage.setItem(BKP_ADIA,new Date().toISOString())}catch(e){}$('avisoBkp').hidden=true});
setTimeout(backupAuto,4000);

// ---------- "hoje" sempre atualizado ----------
function confereHoje(){const n=new Date();if(n.toDateString()!==hoje.toDateString()){hoje=n;render();if(perModo==='hoje')aplicaModo()}}
setInterval(confereHoje,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)confereHoje()});

// ---------- versão ----------
const VERSAO=(()=>{const v=$('verN').textContent;return /__/.test(v)?'teste':v})();$('verN').textContent=VERSAO;

// ---------- clientes ----------
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let cliModo=null,cliDelOk=false;
function renderCli(){
  $('cli').innerHTML=cfg.clientes.map(k=>`<option value="${esc(k.id)}"${k.id===cfg.cli?' selected':''}>${esc(k.nome)}</option>`).join('');
}
function trocaCli(id){
  cfg.cli=id;cfg.precos=cliAtual().precos;IT=cliAtual().itens;tabSig='';salva('cfg');
  undo=null;$('desfaz').disabled=$('desfaz2').disabled=true;
  if(multi)setMulti(false);
  renderCli();render();carregaMes(ym());carregaAnexo();
}
function abrePan(modo){cliModo=modo;cliDelOk=false;$('cliPan').hidden=false;$('cliDel').hidden=modo==='novo'||cfg.clientes.length<2;$('cliDel').textContent='Excluir cliente';
  $('cliNome').value=modo==='novo'?'':cliAtual().nome;$('cliMsg').textContent=modo==='novo'?'O novo cliente começa com a tabela de valores atual. Depois é só ajustar.':'';$('cliNome').focus()}
$('cli').addEventListener('change',e=>trocaCli(e.target.value));
$('cliNovo').addEventListener('click',()=>abrePan('novo'));
$('cliEd').addEventListener('click',()=>abrePan('ed'));
$('cliX').addEventListener('click',()=>{$('cliPan').hidden=true});
$('cliOk').addEventListener('click',()=>{
  const nome=$('cliNome').value.trim();if(!nome){$('cliMsg').textContent='Digite o nome do cliente.';return}
  if(cliModo==='novo'){const id='c'+Date.now().toString(36);cfg.clientes.push({id,nome,precos:Object.assign({},cfg.precos),itens:JSON.parse(JSON.stringify(IT))});$('cliPan').hidden=true;trocaCli(id);return}
  cliAtual().nome=nome;salva('cfg');renderCli();render();renderRec();$('cliPan').hidden=true;
});
$('cliDel').addEventListener('click',()=>{
  if(cfg.clientes.length<2)return;
  if(!cliDelOk){cliDelOk=true;$('cliDel').textContent='Toque de novo para excluir';$('cliMsg').textContent='Isso apaga os lançamentos deste cliente. Salve o projeto antes, se quiser guardar.';return}
  const id=cfg.cli,pf=pref(id);
  for(const k of Object.keys(meses))if(cliDaChave(k)===id){if(db&&pf){try{db.doc(base+'/m-'+k).delete()}catch(e){}}delete meses[k];delete lidos[k]}
  cfg.clientes=cfg.clientes.filter(k=>k.id!==id);cfg.fech=cfg.fech.filter(f=>f.cli!==id);
  $('cliPan').hidden=true;trocaCli(cfg.clientes[0].id);renderRec();
});

// ---------- a receber ----------
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const br=s=>{const [y,m,d]=s.split('-');return d+'/'+m+'/'+y};
function registraFech(){
  const p=periodo(),t=totaisPer(p);if(!t.g)return null;
  const ini=iso(p[0]),fim=iso(p[p.length-1]);
  let f=cfg.fech.find(x=>x.cli===cfg.cli&&x.ini===ini&&x.fim===fim);
  if(f){f.total=t.g;f.fim=fim}else{f={id:'f'+Date.now().toString(36),cli:cfg.cli,ini,fim,total:t.g,status:'aberto',em:new Date().toISOString()};cfg.fech.push(f)}
  salva('cfg');renderRec();return f;
}
function ofereceCobranca(){
  const p=periodo(),t=totaisPer(p),b=$('cobrar');if(!t.g){b.hidden=true;return}
  const ini=iso(p[0]),fim=iso(p[p.length-1]),f=cfg.fech.find(x=>x.cli===cfg.cli&&x.ini===ini&&x.fim===fim);
  if(f&&Math.abs(f.total-t.g)<0.005){b.hidden=true;return}
  b.textContent=(f?'Atualizar cobrança em "A receber": ':'Lançar em "A receber": ')+brl(t.g);b.hidden=false;
}
$('cobrar').addEventListener('click',async()=>{await carregaPeriodo();const f=registraFech();$('cobrar').hidden=true;$('msg').textContent=f?'Lançado em "A receber".':'Esse período não tem lançamentos.'});
const falta=f=>f.status==='pago'?0:Math.max(0,f.total-(+f.recebido||0));
function renderRec(){
  const ab=cfg.fech.filter(f=>f.status!=='pago'),tot=ab.reduce((s,f)=>s+falta(f),0);
  $('recV').textContent=brl(tot);
  $('recQ').textContent=ab.length?`${ab.length} fechamento${ab.length>1?'s':''} em aberto`:'nada pendente';
  const nomeCli=id=>(cfg.clientes.find(k=>k.id===id)||{nome:'—'}).nome;
  const lista=[...cfg.fech].sort((a,b)=>(a.status==='pago')-(b.status==='pago')||b.ini.localeCompare(a.ini)).slice(0,12);
  $('recLista').innerHTML=lista.map(f=>{const rec=+f.recebido||0,parc=f.status!=='pago'&&rec>0;
    return `<div class="recI${f.status==='pago'?' pago':''}" data-id="${f.id}"><span><b>${brl(f.total)}</b><span class="small">${esc(nomeCli(f.cli))} · ${br(f.ini)} a ${br(f.fim)}${f.status==='pago'?' · pago':''}${parc?` · recebido ${brl(rec)}, falta ${brl(falta(f))}`:''}</span></span>
    <span class="bt">${f.status==='pago'?`<button data-ab="${f.id}">Desfazer</button>`:`<button class="ok" data-pg="${f.id}">Pago</button><button data-pa="${f.id}">Parcial</button>`}${f.status==='pago'||rec>0?`<button data-rc="${f.id}">Recibo</button>`:''}<button data-rm="${f.id}" aria-label="Remover fechamento">×</button></span>
    <div class="parc" hidden><input inputmode="decimal" placeholder="Quanto recebeu? R$" aria-label="Valor recebido" value="${rec?fmt(rec):''}"><button data-ps="${f.id}">Salvar</button></div></div>`}).join('');
}
$('recLista').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  const id=b.dataset.pg||b.dataset.ab||b.dataset.rm||b.dataset.pa||b.dataset.ps||b.dataset.rc,f=cfg.fech.find(x=>x.id===id);if(!f)return;
  if(b.dataset.rc){geraRecibo(f);return}
  if(b.dataset.pa){const pc=b.closest('.recI').querySelector('.parc');pc.hidden=!pc.hidden;if(!pc.hidden)pc.querySelector('input').focus();return}
  if(b.dataset.ps){const v=Math.max(0,num(b.closest('.parc').querySelector('input').value));f.recebido=Math.min(v,f.total);if(f.recebido>=f.total-0.005){f.status='pago';f.pagoEm=new Date().toISOString()}}
  else if(b.dataset.pg){f.status='pago';f.pagoEm=new Date().toISOString();salva('cfg');renderRec();$('msg').textContent='Marcado como pago. Toque em "Recibo" para gerar o recibo em PDF.';return}
  else if(b.dataset.ab){f.status='aberto';f.recebido=0;delete f.pagoEm}
  else cfg.fech=cfg.fech.filter(x=>x.id!==id);
  salva('cfg');renderRec();
});
$('recReg').addEventListener('click',async()=>{await carregaPeriodo();const f=registraFech();$('msg').textContent=f?'Fechamento registrado em "A receber".':'Esse período não tem lançamentos.'});

// ---------- Pix ----------
const semAcento=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9 ]/g,'').toUpperCase().trim();
function chavePix(){
  const p=cfg.pix,c=(p.chave||'').trim();if(!c)return '';
  if(p.tipo==='cel'){let d=c.replace(/\D/g,'');if(!d)return '';if(!(d.startsWith('55')&&d.length>=12))d='55'+d;return '+'+d}
  if(p.tipo==='cpf')return c.replace(/\D/g,'');
  if(p.tipo==='email')return c.toLowerCase();
  return c;
}
function crc16(t){let c=0xFFFF;for(let i=0;i<t.length;i++){c^=t.charCodeAt(i)<<8;for(let j=0;j<8;j++)c=c&0x8000?((c<<1)^0x1021)&0xFFFF:(c<<1)&0xFFFF}return c.toString(16).toUpperCase().padStart(4,'0')}
function pixPayload(valor){
  const ch=chavePix();if(!ch)return '';
  const f=(id,v)=>id+String(v.length).padStart(2,'0')+v;
  const nome=(semAcento(cfg.pix.nome||cfg.titulo||'RECEBEDOR')||'RECEBEDOR').slice(0,25),cid=(semAcento(cfg.pix.cidade||'')||'BRASIL').slice(0,15);
  let s=f('00','01')+f('26',f('00','br.gov.bcb.pix')+f('01',ch))+f('52','0000')+f('53','986');
  if(valor>0)s+=f('54',valor.toFixed(2));
  s+=f('58','BR')+f('59',nome)+f('60',cid)+f('62',f('05','***'))+'6304';
  return s+crc16(s);
}
const usaPix=()=>!!(cfg.pix.inc&&chavePix());
function renderPix(){
  const p=cfg.pix;$('pixTipo').value=p.tipo;$('pixChave').value=p.chave;$('pixNome').value=p.nome;$('pixCid').value=p.cidade;$('pixInc').checked=p.inc!==false;$('emDoc').value=(cfg.emissor||{}).doc||'';
  $('pixChave').placeholder={cel:'Celular com DDD, ex.: 11 91234-5678',cpf:'CPF ou CNPJ, só números',email:'seu@email.com',aleat:'Cole a chave aleatória'}[p.tipo];
  $('pixMsg').textContent=chavePix()?'Pronto: o fechamento sai com QR Code Pix no valor total.':'Sem chave, o fechamento sai sem Pix.';
}
for(const [id,k] of [['pixChave','chave'],['pixNome','nome'],['pixCid','cidade']])$(id).addEventListener('input',e=>{cfg.pix[k]=e.target.value;salva('cfg');$('pixMsg').textContent=chavePix()?'Pronto: o fechamento sai com QR Code Pix no valor total.':'Sem chave, o fechamento sai sem Pix.'});
$('pixTipo').addEventListener('change',e=>{cfg.pix.tipo=e.target.value;salva('cfg');renderPix()});
$('pixInc').addEventListener('change',e=>{cfg.pix.inc=e.target.checked;salva('cfg')});
let qrOk=null;
function carregaQR(){if(window.qrcode)return Promise.resolve();return qrOk||(qrOk=carregaScript('qrcode.js'))}
function desenhaQR(x,txt,X,Y,S){
  const q=qrcode(0,'M');q.addData(txt);q.make();const n=q.getModuleCount(),m=4,u=S/(n+m*2);
  x.fillStyle='#fff';x.fillRect(X,Y,S,S);x.fillStyle='#000';
  for(let r=0;r<n;r++)for(let c=0;c<n;c++)if(q.isDark(r,c))x.fillRect(Math.floor(X+(c+m)*u),Math.floor(Y+(r+m)*u),Math.ceil(u),Math.ceil(u));
}

// ---------- salvar / abrir projeto ----------
function hojeStr(){const h=new Date();return h.getFullYear()+'-'+pad(h.getMonth()+1)+'-'+pad(h.getDate())}
function pacote(){const anexos={};for(const c of cfg.clientes){try{const v=JSON.parse(localStorage.getItem('cff-anexo-'+c.id)||'null');if(v)anexos[c.id]=v}catch(e){}}const anexo=null;
  return {app:'CFF',formato:3,salvoEm:new Date().toISOString(),cfg:cfgDoc(),meses,anexos}}
async function entregaArquivo(blob,nome,titulo){
  if(DESK){
    const b64=await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(String(f.result).split(',')[1]);f.readAsDataURL(blob)});
    const p=await cffDesk.salvar(nome,b64,{name:titulo,extensions:[nome.split('.').pop()]});
    if(!p){const e=new Error('cancel');e.name='AbortError';throw e}
    return 'salvo em '+p;
  }
  if(NATIVO){
    const b64=await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(String(f.result).split(',')[1]);f.readAsDataURL(blob)});
    const w=await Cap.Filesystem.writeFile({path:nome,data:b64,directory:'CACHE'});
    await Cap.Share.share({title:titulo,files:[w.uri],dialogTitle:titulo});return 'compartilhado';
  }
  const arq=new File([blob],nome,{type:blob.type});
  if(navigator.canShare&&navigator.canShare({files:[arq]})){await navigator.share({files:[arq],title:titulo});return 'compartilhado'}
  if(dl){await dl.save({filename:nome,data:blob});return 'salvo'}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nome;document.body.appendChild(a);a.click();a.remove();return 'salvo';
}
$('projSalva').addEventListener('click',async()=>{
  const n=Object.values(meses).reduce((s,m)=>s+Object.keys(m.dias||{}).length,0);
  const blob=new Blob([JSON.stringify(pacote())],{type:'application/json'});
  const nome='CFF-projeto-'+hojeStr()+'.json';
  try{const r=await entregaArquivo(blob,nome,'Projeto CFF');marcaBackup();$('projMsg').textContent=`Projeto ${r} (${n} dia${n===1?'':'s'} com lançamento). Guarde o arquivo ${nome}.`}
  catch(e){if(e&&(e.name==='AbortError'||String(e).toLowerCase().includes('cancel')))return;$('projMsg').textContent='Não consegui salvar o arquivo neste aparelho.'}
});
let antesAbrir=null;
$('projAbre').addEventListener('click',()=>$('projArq').click());
$('projArq').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  let d;try{d=JSON.parse(await f.text())}catch(err){$('projMsg').textContent='Esse arquivo não é um projeto do CFF.';return}
  if(!d||d.app!=='CFF'||!d.meses||!d.cfg){$('projMsg').textContent='Esse arquivo não é um projeto do CFF.';return}
  antesAbrir=JSON.parse(JSON.stringify(pacote()));
  aplicaPacote(d);
  const n=Object.values(d.meses).reduce((s,m)=>s+Object.keys(m.dias||{}).length,0);
  const quando=d.salvoEm?new Date(d.salvoEm).toLocaleDateString('pt-BR'):'';
  $('projMsg').textContent=`Projeto aberto${quando?' (salvo em '+quando+')':''}: ${n} dia${n===1?'':'s'} com lançamento.`;
  $('projDesfaz').hidden=false;
});
$('projDesfaz').addEventListener('click',()=>{if(!antesAbrir)return;aplicaPacote(antesAbrir);antesAbrir=null;$('projDesfaz').hidden=true;$('projMsg').textContent='Voltou para como estava antes de abrir.'});
function aplicaPacote(d){
  cfg=normaliza(JSON.parse(JSON.stringify(d.cfg)));
  for(const k of Object.keys(meses))delete meses[k];
  for(const k of Object.keys(d.meses))meses[k]={dias:Object.assign({},d.meses[k].dias||{}),notas:(d.meses[k].notas||[]).map(n=>Object.assign({},n)),gerais:(d.meses[k].gerais||[]).map(n=>Object.assign({},n))};
  for(const k in meses)congela(k);
  salvaLocal();
  if(db){salva('cfg');for(const k of Object.keys(meses)){lidos[k]=true;salva(k)}}
  try{for(const c of cfg.clientes)localStorage.removeItem('cff-anexo-'+c.id);
    if(d.anexos)for(const id in d.anexos)localStorage.setItem('cff-anexo-'+id,JSON.stringify(d.anexos[id]));
    else if(d.anexo&&d.anexo.src)localStorage.setItem(nfk(),JSON.stringify(d.anexo));}catch(e){}
  carregaAnexo();
  renderCli();render();renderRec();
}
const WEBAPP=!window.claude&&location.protocol==='https:';
if(WEBAPP&&navigator.share){$('exp').textContent='Enviar imagem pelo WhatsApp';$('copia').textContent='Enviar resumo em texto';$('barraB').textContent='Enviar'}
$('shareBtn').addEventListener('click',async()=>{if(!arqPronto)return;try{await navigator.share({files:[arqPronto],title:'Fechamento CFF'});$('shareBtn').hidden=true}catch(e){}});
if(WEBAPP&&'serviceWorker' in navigator&&!NATIVO)navigator.serviceWorker.register('sw.js').catch(()=>{});
for(const [id,m] of [['perQ1','q1'],['perQ2','q2'],['perHoje','hoje'],['perMes','mes']])$(id).addEventListener('click',()=>{perModo=m;aplicaModo()});
setIni(new Date(ano,mes,1),30,'mes');marcaPer();
$('barraB').addEventListener('click',()=>$('exp').click());
if(window.claude&&claude.use)claude.use('downloads').then(d=>{dl=d}).catch(()=>{});
$('exp').addEventListener('click',async()=>{
  try{await document.fonts.ready}catch(e){}
  await carregaPeriodo();
  if(usaPix()){try{await carregaQR()}catch(e){}}
  ofereceCobranca();
  const c=desenha();
  const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',0.92));
  const nome=`CFF-${semAcento(cliAtual().nome).replace(/ +/g,'-').slice(0,30)||'fechamento'}-${$('ini').value||ym()}.jpg`;
  $('img').src=URL.createObjectURL(blob);$('prev2').style.display='block';
  if(DESK){
    try{
      const du=await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(String(f.result));f.readAsDataURL(blob)});
      await cffDesk.copiarImagem(du);
      const pth=await cffDesk.salvar(nome,du.split(',')[1],{name:'Imagem JPEG',extensions:['jpg']});
      $('msg').textContent=pth?'Imagem salva em '+pth+' e copiada. No WhatsApp, cole com Ctrl+V.':'Imagem copiada. No WhatsApp, cole com Ctrl+V.';
    }catch(e){$('msg').textContent='Não consegui salvar. A imagem está logo abaixo: clique com o botão direito para copiar.'}
    return;
  }
  if(NATIVO){
    try{
      const b64=await new Promise(ok=>{const f=new FileReader();f.onload=()=>ok(String(f.result).split(',')[1]);f.readAsDataURL(blob)});
      const w=await Cap.Filesystem.writeFile({path:nome,data:b64,directory:'CACHE'});
      await Cap.Share.share({title:'Fechamento CFF',files:[w.uri],dialogTitle:'Enviar imagem'});
      $('msg').textContent='Pronto. Escolha o WhatsApp na lista para enviar.';return;
    }catch(e){if(String(e).toLowerCase().includes('cancel'))return;$('msg').textContent='Não consegui abrir o compartilhamento. A imagem está logo abaixo.'}
  }
  if(navigator.canShare){
    const arq=new File([blob],nome,{type:'image/jpeg'});
    if(navigator.canShare({files:[arq]})){
      arqPronto=arq;
      try{await navigator.share({files:[arq],title:'Fechamento CFF'});$('msg').textContent='Pronto. Escolha o WhatsApp na lista para enviar.';return}
      catch(e){if(e&&e.name==='AbortError')return;$('shareBtn').hidden=false;$('msg').textContent='Imagem pronta. Toque em "Enviar imagem" logo abaixo.';$('prev2').scrollIntoView({behavior:'smooth'});return}
    }
  }
  if(dl){try{await dl.save({filename:nome,data:blob});$('msg').textContent='Imagem salva. Abra o WhatsApp e anexe da galeria/arquivos.';return}catch(e){}}
  $('msg').textContent='Imagem pronta logo abaixo: toque e segure para salvar ou compartilhar.';
  $('prev2').scrollIntoView({behavior:'smooth'});
});

renderCli();renderPix();renderRec();render();

// ---------- banco online (por pessoa) ----------
if(window.claude&&claude.use)(async()=>{
  try{
    const [u,d]=await Promise.all([claude.use('user'),claude.use('db')]);
    if(!u||!d)return;
    const id=await u.id();if(!id)return;
    db=d;base='data/users/'+id;
    const s=await db.doc(base+'/config').get();
    if(s.exists){const v=s.data();cfg=normaliza(v.clientes?v:Object.assign({},cfgDoc(),{titulo:v.titulo||cfg.titulo,clientes:[Object.assign({},cfg.clientes[0],{precos:Object.assign({},PADRAO,v.precos||{})})].concat(cfg.clientes.slice(1))}));for(const k in meses)congela(k)}
    renderCli();render();renderRec();
    await carregaMes(ym());
  }catch(e){}
})();

// ===== Itens personalizados por cliente =====
function itUsado(k){for(const mk in meses){if(cliDaChave(mk)!==cfg.cli)continue;const ds=meses[mk].dias||{};for(const d in ds)if(ds[d][k]>0)return true}return false}
function itAplica(){salva('cfg');tabSig='';render();if(!$('itPan').hidden)renderItens()}
function renderItens(){
  const hs=IT.filter(it=>it.tipo==='hora'&&!it.extra&&!it.oculto);
  $('itExtra').hidden=!hs.length;
  $('itRows').innerHTML=IT.map((it,i)=>`<div class="itR${it.oculto?' oc':''}" data-i="${i}">
    <input type="color" class="cor" value="${it.cor}" aria-label="Cor de ${esc(it.nome)}">
    <input class="nm" value="${esc(it.nome)}" maxlength="24" aria-label="Nome do item">
    <select class="tp" aria-label="Cobrança de ${esc(it.nome)}">${Object.entries(UN_IT).map(([v,l])=>`<option value="${v}"${it.tipo===v?' selected':''}>${l}</option>`).join('')}</select>
    <button class="rm" aria-label="${it.oculto?'Mostrar':'Remover'} ${esc(it.nome)}">${it.oculto?'↺':'×'}</button></div>${it.extra?`<p class="small" style="margin:-4px 0 8px 40px">+${it.extra.pct}% sobre ${esc((itDe(it.extra.de)||{nome:'?'}).nome)}</p>`:''}`).join('');
}
$('itEd').addEventListener('click',()=>{const p=$('itPan');p.hidden=!p.hidden;if(!p.hidden)renderItens();$('itMsg').textContent=''});
$('itOk').addEventListener('click',()=>{$('itPan').hidden=true});
$('itRows').addEventListener('input',e=>{const row=e.target.closest('.itR');if(!row)return;const it=IT[+row.dataset.i];
  if(e.target.classList.contains('cor'))it.cor=e.target.value;
  if(e.target.classList.contains('nm')){it.nome=e.target.value;it.fixoL=false;prepIt(it);if(!e.target.value.trim())it.nome=''}
  salva('cfg');tabSig='';render()});
$('itRows').addEventListener('change',e=>{const row=e.target.closest('.itR');if(!row)return;const it=IT[+row.dataset.i];
  if(e.target.classList.contains('tp')){it.tipo=e.target.value;itAplica()}
  if(e.target.classList.contains('nm')){prepIt(it);itAplica()}});
$('itRows').addEventListener('click',e=>{const b=e.target.closest('.rm');if(!b)return;const i=+b.closest('.itR').dataset.i,it=IT[i];
  if(it.oculto){if(ITV().length>=10){$('itMsg').textContent='Máximo de 10 itens visíveis.';return}delete it.oculto;$('itMsg').textContent=it.nome+' voltou.'}
  else if(ITV().length<=1){$('itMsg').textContent='Deixe pelo menos um item.';return}
  else if(itUsado(it.k)||IT_PADRAO.some(x=>x.k===it.k)){it.oculto=true;$('itMsg').textContent=it.nome+' foi ocultado (os lançamentos antigos continuam). Toque em ↺ para mostrar.'}
  else{IT.splice(i,1);delete cfg.precos[it.k];$('itMsg').textContent=it.nome+' apagado.'}
  itAplica()});
$('itNovo').addEventListener('click',()=>{if(ITV().length>=10){$('itMsg').textContent='Máximo de 10 itens visíveis.';return}
  const usadas=IT.map(x=>x.cor),k='i'+Date.now().toString(36);
  IT.push(prepIt({k,nome:'Novo item',tipo:'un',cor:CORES_IT.find(c=>!usadas.includes(c))||CORES_IT[IT.length%CORES_IT.length]}));cfg.precos[k]=0;itAplica();
  const ns=$('itRows').querySelectorAll('.nm');const n=ns[ns.length-1];if(n){n.focus();n.select()}});
$('itExtraB').addEventListener('click',()=>{const base=IT.find(it=>it.tipo==='hora'&&!it.extra&&!it.oculto);if(!base)return;
  if(ITV().length>=10){$('itMsg').textContent='Máximo de 10 itens visíveis.';return}
  const pct=Math.max(1,Math.min(300,Math.round(num($('itPct').value)||50)));
  const k='i'+Date.now().toString(36);
  IT.push(prepIt({k,nome:'Hora extra'+(pct!==50?' '+pct+'%':''),tipo:'hora',cor:'#af52de',extra:{de:base.k,pct}}));
  cfg.precos[k]=Math.round((cfg.precos[base.k]||0)*(1+pct/100)*100)/100;itAplica();$('itMsg').textContent='Hora extra criada: '+brl(cfg.precos[k])+' por hora.'});
$('emDoc').addEventListener('input',e=>{cfg.emissor=cfg.emissor||{};cfg.emissor.doc=e.target.value;salva('cfg')});

// ===== Valor por extenso =====
function extenso(v){
  const U=['','um','dois','três','quatro','cinco','seis','sete','oito','nove','dez','onze','doze','treze','quatorze','quinze','dezesseis','dezessete','dezoito','dezenove'];
  const D=['','','vinte','trinta','quarenta','cinquenta','sessenta','setenta','oitenta','noventa'];
  const C=['','cento','duzentos','trezentos','quatrocentos','quinhentos','seiscentos','setecentos','oitocentos','novecentos'];
  const ate999=n=>{if(n===100)return 'cem';const c=Math.floor(n/100),r=n%100,p=[];if(c)p.push(C[c]);if(r<20){if(r)p.push(U[r])}else{p.push(D[Math.floor(r/10)]+(r%10?' e '+U[r%10]:''))}return p.join(' e ')};
  const inteiro=n=>{if(!n)return 'zero';const g=[[1e9,'bilhão','bilhões'],[1e6,'milhão','milhões'],[1e3,'mil','mil']],ps=[];let resto=n;
    for(const [b,s1,sp] of g){const q=Math.floor(resto/b);if(q){ps.push(b===1e3&&q===1?'mil':ate999(q)+' '+(q>1?sp:s1));resto%=b}}
    if(resto)ps.push(ate999(resto));
    if(ps.length>1){const ult=ps.pop();return ps.join(', ')+((resto&&(resto<100||resto%100===0))?' e ':' ')+ult}return ps[0]};
  v=Math.round(v*100);const r=Math.floor(v/100),c=v%100,p=[];
  if(r){const t=inteiro(r);p.push(t+((r%1e6===0)?' de':'')+(r===1?' real':' reais'))}
  if(c)p.push(ate999(c)+(c===1?' centavo':' centavos'));
  return p.length?p.join(' e '):'zero real';
}

// ===== PDF do fechamento e recibo =====
function cabecalhoPDF(doc,titulo,sub){const W=210,M=14;
  doc.setFillColor(11,15,22);doc.rect(0,0,W,34,'F');
  doc.setFillColor(0,122,255);doc.roundedRect(M,8,18,18,4,4,'F');doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(8.5);doc.text('CFF',M+9,18.6,{align:'center'});
  doc.setFontSize(17);doc.text(titulo,M+24,15.5);doc.setFont('helvetica','normal');doc.setFontSize(10.5);doc.setTextColor(185,203,230);doc.text(sub,M+24,22.5);
  doc.setFontSize(8);doc.text('CONTROLE FINANCEIRO PARA FREELANCERS · by LHDF',W-M,29,{align:'right'})}
const nomeArq=s=>semAcento(s).toLowerCase().replace(/[^A-Za-z0-9 _.-]/g,'').replace(/\s+/g,'-').slice(0,40);
$('fechPdf').addEventListener('click',async()=>{
  $('msg').textContent='Gerando PDF…';await carregaPeriodo();
  const p=periodo(),t=totaisPer(p);if(!t.g){$('msg').textContent='Esse período não tem lançamentos.';return}
  try{await carregaPDF()}catch(e){$('msg').textContent='Não consegui carregar o gerador de PDF.';return}
  const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a4'}),W=210,M=14,fim=p[p.length-1],cli=cliAtual();
  const per=dstr(p[0])+'/'+p[0].getFullYear()+' a '+dstr(fim)+'/'+fim.getFullYear();
  cabecalhoPDF(doc,'Fechamento '+per,cli.nome+(cfg.titulo?' · '+cfg.titulo:''));
  const tema={theme:'grid',styles:{font:'helvetica',fontSize:9,cellPadding:2,lineColor:[216,216,221]},headStyles:{fillColor:[0,122,255],textColor:255},footStyles:{fillColor:[242,242,247],textColor:[11,15,22],fontStyle:'bold'},margin:{left:M,right:M}};
  const linhas=[];for(const dt of p){const r=diaDe(dt);const its=IT.filter(it=>r[it.k]>0);const re=reembDia(r);if(!its.length&&!re)continue;
    linhas.push([dstr(dt)+' '+['dom','seg','ter','qua','qui','sex','sáb'][dt.getDay()],its.map(it=>fq(it,r[it.k])+' '+it.nome.toLowerCase()).join(', ')+(re?(its.length?', ':'')+'reembolso '+brl(re):''),r.obs||'',brl(totDia(r)+re)])}
  doc.autoTable(Object.assign({},tema,{startY:42,head:[['Dia','Lançamentos','Obs.','Valor']],body:linhas,columnStyles:{0:{cellWidth:22},3:{halign:'right',cellWidth:28}}}));
  const res=IT.filter(it=>t[it.k].q>0).map(it=>[it.nome,fq(it,t[it.k].q),brl(t[it.k].q?t[it.k].v/t[it.k].q:0),brl(t[it.k].v)]);
  if(t.re)res.push(['Reembolso de despesas','','',brl(t.re)]);
  doc.autoTable(Object.assign({},tema,{startY:doc.lastAutoTable.finalY+8,head:[['Resumo','Qtd.','Valor médio','Total']],body:res,foot:[['Total a receber','','',brl(t.g)]],columnStyles:{1:{halign:'right'},2:{halign:'right'},3:{halign:'right'}}}));
  let y=doc.lastAutoTable.finalY+10;
  if(usaPix()){if(y>220){doc.addPage();y=20}
    try{const cv=document.createElement('canvas');cv.width=cv.height=300;desenhaQR(cv.getContext('2d'),pixPayload(t.g),0,0,300);doc.addImage(cv.toDataURL('image/png'),'PNG',M,y,42,42)}catch(e){}
    doc.setTextColor(0,168,104);doc.setFont('helvetica','bold');doc.setFontSize(14);doc.text('Pague com Pix',M+48,y+10);
    doc.setTextColor(11,15,22);doc.setFontSize(18);doc.text(brl(t.g),M+48,y+20);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(110,110,115);
    doc.text('Chave: '+cfg.pix.chave+(cfg.pix.nome?' · '+cfg.pix.nome:''),M+48,y+28);doc.text('Abra o app do banco e leia o QR Code.',M+48,y+34);y+=50}
  if(nf&&$('nfInc').checked){try{const cv=document.createElement('canvas');cv.width=nf.width;cv.height=nf.height;cv.getContext('2d').drawImage(nf,0,0);
    const w=Math.min(W-2*M,120),h=w*nf.height/nf.width;if(y+h>285){doc.addPage();y=20}
    doc.setTextColor(11,15,22);doc.setFontSize(11);doc.setFont('helvetica','bold');doc.text('Comprovante anexado',M,y);doc.addImage(cv.toDataURL('image/jpeg',.85),'JPEG',M,y+4,w,Math.min(h,270-y))}catch(e){}}
  const blob=doc.output('blob');
  await entregaArquivo(blob,'CFF-fechamento-'+nomeArq(cli.nome)+'-'+iso(p[0])+'.pdf','Fechamento '+per);
  $('msg').textContent='PDF do fechamento pronto.';
});
async function geraRecibo(f){
  const em=cfg.emissor||{},nomeE=(cfg.pix.nome||'').trim();
  if(!nomeE){$('msg').textContent='Para o recibo, preencha seu nome em "Pix e dados do recibo".';$('pixNome').focus();return}
  try{await carregaPDF()}catch(e){$('msg').textContent='Não consegui carregar o gerador de PDF.';return}
  if(!f.recibo){cfg.reciboSeq=(+cfg.reciboSeq||0)+1;f.recibo=cfg.reciboSeq;salva('cfg')}
  const v=f.status==='pago'?f.total:(+f.recebido||0),cli=(cfg.clientes.find(k=>k.id===f.cli)||{nome:'—'}).nome;
  const dt=new Date(f.pagoEm||Date.now()),MESX=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  const {jsPDF}=window.jspdf,doc=new jsPDF({unit:'mm',format:'a4'}),W=210,M=18;
  cabecalhoPDF(doc,'Recibo nº '+String(f.recibo).padStart(3,'0'),nomeE);
  doc.setFillColor(242,242,247);doc.roundedRect(M,44,W-2*M,22,3,3,'F');
  doc.setTextColor(110,110,115);doc.setFontSize(9);doc.text('VALOR',M+5,51);doc.setTextColor(11,15,22);doc.setFont('helvetica','bold');doc.setFontSize(20);doc.text(brl(v),M+5,61);
  doc.setFont('helvetica','normal');doc.setFontSize(12);doc.setTextColor(11,15,22);
  const texto=`Recebi de ${cli} a importância de ${brl(v)} (${extenso(v)}), referente aos serviços prestados no período de ${br(f.ini)} a ${br(f.fim)}${f.status!=='pago'?', como pagamento parcial de um total de '+brl(f.total):''}.`;
  const ls=doc.splitTextToSize(texto,W-2*M);doc.text(ls,M,80,{lineHeightFactor:1.5});
  let y=80+ls.length*7.5+6;
  doc.text('Para maior clareza, firmo o presente recibo.',M,y);y+=18;
  doc.text(((cfg.pix.cidade||'').trim()?cfg.pix.cidade.trim()+', ':'')+`${dt.getDate()} de ${MESX[dt.getMonth()]} de ${dt.getFullYear()}.`,M,y);y+=34;
  doc.setDrawColor(11,15,22);doc.line(W/2-45,y,W/2+45,y);doc.setFontSize(11);doc.text(nomeE,W/2,y+6,{align:'center'});
  if((em.doc||'').trim()){doc.setFontSize(10);doc.setTextColor(110,110,115);doc.text((em.doc.replace(/\D/g,'').length>11?'CNPJ: ':'CPF: ')+em.doc.trim(),W/2,y+12,{align:'center'})}
  doc.setFontSize(8);doc.setTextColor(150,150,155);doc.text('Gerado pelo CFF · by LHDF',W/2,287,{align:'center'});
  await entregaArquivo(doc.output('blob'),'CFF-recibo-'+String(f.recibo).padStart(3,'0')+'-'+nomeArq(cli)+'.pdf','Recibo '+brl(v));
  $('msg').textContent='Recibo nº '+f.recibo+' pronto.';
}
}
