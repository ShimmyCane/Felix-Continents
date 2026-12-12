// Builds tools/answer_app.html: a single offline page to answer the questions in a convo file.
// Usage: node tools/build_answer_app.js "convo/convo v0.3.md"   (default). No network. Answers stay in the browser (localStorage).
const fs=require('fs'),path=require('path');
const src=process.argv[2]||'convo/convo v0.3.md';
const lines=fs.readFileSync(src,'utf8').split('\n');
const qs=[];let sec='',cur=null;
for(const l of lines){
  let m;
  if((m=l.match(/^## (.*)/))){sec=m[1];cur=null;continue;}
  if((m=l.match(/^(\d+b?)\. (.*)/))){cur={id:m[1],sec,text:[m[2]],has:false};qs.push(cur);continue;}
  if(cur&&/^\s+A:/.test(l)){cur.has=true;cur=null;continue;}
  if(cur&&/^\s{2,}\S/.test(l))cur.text.push(l.trim());
  else if(cur&&l.trim()==='')cur=null;
}
const data=qs.map(q=>({id:q.id,sec:q.sec,text:q.text.join('\n')}));
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Answer the convo questions</title><style>
body{font:17px/1.5 system-ui,sans-serif;margin:0;background:#fdf6ec;color:#2b2540}
header{position:sticky;top:0;background:#fff;border-bottom:2px solid #2b2540;padding:10px 16px;z-index:2;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
header b{flex:1}progress{width:160px}
main{max-width:820px;margin:0 auto;padding:12px 16px 80px}
h2{margin:28px 0 6px;font-size:19px;color:#6b4fbb}
.q{background:#fff;border:2px solid #2b2540;border-radius:14px;padding:12px 14px;margin:12px 0}
.q.done{border-color:#2e9e6b;background:#f1fbf5}
.q p{margin:6px 0}.num{font-weight:700;color:#6b4fbb}
.btns{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}
button{font:inherit;padding:8px 14px;border:2px solid #2b2540;border-radius:10px;background:#fff;cursor:pointer;min-height:44px}
button.on{background:#ffd666}button.pri{background:#2e9e6b;color:#fff;border-color:#1f6f4a}
textarea{width:100%;box-sizing:border-box;font:inherit;min-height:70px;padding:8px;border:2px solid #2b2540;border-radius:10px}
code{background:#f0eadf;padding:0 4px;border-radius:4px}
.note{background:#fff3cd;border:2px solid #c9a227;border-radius:10px;padding:8px 12px;margin:12px 0;font-size:15px}
</style></head><body>
<header><b>Convo questions</b><progress id="pg" max="1" value="0"></progress><span id="cnt"></span>
<button id="copy" class="pri">Copy answers</button><button id="dl">Download .md</button></header>
<main><div class="note">Public repo: please don't type surnames, school, place names or photos in answers. Answers stay in this browser until you copy or download them. "Take proposal" = my suggested option. Then paste the copied text back to me.</div><div id="list"></div></main>
<script>
const Q=${JSON.stringify(data)};const KEY='fc-convo-answers:${path.basename(src)}';
let A=JSON.parse(localStorage.getItem(KEY)||'{}');
const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const md=s=>esc(s).replace(/\\*\\*(.+?)\\*\\*/g,'<b>$1</b>').replace(/\`(.+?)\`/g,'<code>$1</code>').replace(/\\n/g,'<br>');
function save(){localStorage.setItem(KEY,JSON.stringify(A));upd()}
function upd(){const d=Q.filter(q=>A[q.id]&&A[q.id].v).length;pg.max=Q.length;pg.value=d;cnt.textContent=d+' / '+Q.length;
 document.querySelectorAll('.q').forEach(e=>e.classList.toggle('done',!!(A[e.dataset.id]&&A[e.dataset.id].v)))}
function setA(id,v,kind){A[id]={v,kind};save();render(false)}
function render(){const list=document.getElementById('list');let last='',h='';
 for(const q of Q){if(q.sec!==last){h+='<h2>'+esc(q.sec)+'</h2>';last=q.sec}
  const a=A[q.id]||{};const k=a.kind;
  h+='<div class="q" data-id="'+q.id+'"><p><span class="num">'+q.id+'.</span> '+md(q.text)+'</p><div class="btns">'+
  '<button data-a="p" class="'+(k=='p'?'on':'')+'">✓ Take proposal</button>'+
  '<button data-a="y" class="'+(k=='y'?'on':'')+'">Yes</button><button data-a="n" class="'+(k=='n'?'on':'')+'">No</button>'+
  '<button data-a="s" class="'+(k=='s'?'on':'')+'">Later</button></div>'+
  '<textarea placeholder="Your own answer (optional)">'+esc(k=='c'?a.v:(a.note||''))+'</textarea></div>'}
 list.innerHTML=h;upd()}
const L={p:'Take proposal',y:'Yes',n:'No',s:'Later'};
document.getElementById('list').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const id=b.closest('.q').dataset.id;
 const ta=b.closest('.q').querySelector('textarea');const t=ta.value.trim();
 A[id]={v:L[b.dataset.a]+(t?': '+t:''),kind:b.dataset.a,note:t};save();render()});
document.getElementById('list').addEventListener('change',e=>{if(e.target.tagName!=='TEXTAREA')return;const id=e.target.closest('.q').dataset.id;const t=e.target.value.trim();
 if(!t){delete A[id];}else A[id]={v:t,kind:'c',note:t};save();render()});
function out(){return '# Answers to ${path.basename(src)}\\n\\n'+Q.map(q=>q.id+'. A: '+((A[q.id]&&A[q.id].v)||'(not answered)')).join('\\n')+'\\n'}
copy.onclick=async()=>{try{await navigator.clipboard.writeText(out());copy.textContent='Copied ✓'}catch(e){prompt('Copy this:',out())}setTimeout(()=>copy.textContent='Copy answers',2000)};
dl.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([out()],{type:'text/markdown'}));a.download='convo-answers.md';a.click()};
render();
</script></body></html>`;
fs.writeFileSync(path.join(__dirname,'answer_app.html'),html);
console.log('questions:',data.length,'-> tools/answer_app.html');
