const chapters = [
  ['home', 'Home', ''],
  ['about', 'About LEXORA', 'A shared phrase can be a starting point. With LEXORA, reviewers compare assignments, then read the surrounding words to understand why.'],
  ['analysis', 'Similarity Analysis', 'Read two passages side by side. Where do their words overlap? Where does a small change in wording lead to a different meaning?'],
  ['evidence', 'Evidence & Reports', 'Trace each matching passage back to its source. Read both excerpts in context and record the evidence behind your review.'],
  ['process', 'How It Works', 'Choose a folder of assignments, review the highest-ranked pairs, then inspect the highlighted passages. A quotation from a shared source can explain an otherwise striking match.'],
  ['contact', 'Contact', 'What comparison would you like to explore? Start an enquiry with a question, a passage, or a pair of documents you have in mind.']
];
const $ = selector => document.querySelector(selector);
const pad = n => String(n).padStart(2, '0');
const nav = $('#chapters'), directory = $('#directory'), enquiry = $('#enquiry');
chapters.forEach(([id, title], n) => {
  const link = document.createElement('a');
  link.href = '#' + id;
  link.setAttribute('aria-label', title);
  link.innerHTML = '<span>' + pad(n) + '</span><b>' + title + '</b>';
  $('#links').append(link.cloneNode(true));
  if (n) nav.append(link);
});
const stops = [0,1.23,2.35,3.15,4,5];
const boundaries = [.96,1.65,2.99,3.54,4.54];
const canvas = $('#orbit'), fallback = $('.fallback'), copy = $('#copy');
const pref = matchMedia('(prefers-reduced-motion: reduce)');
let paused = pref.matches, current = -1, frame, tween, previous = 0, elapsed = 0;
function maxScroll(){return Math.max(1, document.documentElement.scrollHeight-innerHeight)}
function progress(){return Math.min(5, Math.max(0,scrollY/maxScroll()*5))}
function travel(end, duration = 850){
  tween = {start:performance.now(), from:progress(), end, duration};
  if(paused){scrollTo(0,maxScroll()*end/5);tween=null}
}
function navigate(n){
  if(directory.open) directory.close();
  history.replaceState(null,'','#'+chapters[n][0]);
  travel(stops[n]);
}
document.addEventListener('click', e=>{
  const a=e.target.closest('a[href^="#"]');
  if(!a)return;
  const n=chapters.findIndex(([id])=>'#'+id===a.hash);
  if(n>=0){e.preventDefault();navigate(n)}
});
$('#advance').onclick=()=>navigate(current===5?0:Math.max(0,current+1));
$('#menu').onclick=()=>directory.showModal();
$('#contact').onclick=()=>enquiry.showModal();
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));
$('#enquiry form').onsubmit=e=>{
  e.preventDefault();
  if(!$('#note').value.trim())return $('#note').focus();
  const url=URL.createObjectURL(new Blob(['LEXORA enquiry\n\n'+$('#note').value.trim()+'\n'],{type:'text/plain'}));
  const a=document.createElement('a');a.href=url;a.download='LEXORA-enquiry.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);enquiry.close();
};
function setMotion(value){
  paused=value;tween=null;
  $('#motion').setAttribute('aria-pressed',String(paused));
  $('#motion span').textContent=paused?'Motion off':'Motion on';
  $('#motion').title=paused?'Enable ambient motion':'Pause ambient motion';
}
setMotion(paused);
$('#motion').onclick=()=>setMotion(!paused);
pref.addEventListener('change', e=>setMotion(e.matches));
for(const type of ['wheel','touchstart','pointerdown','keydown']) window.addEventListener(type,()=>{tween=null},{passive:true,capture:true});
window.addEventListener('hashchange',()=>{const n=chapters.findIndex(([id])=>'#'+id===location.hash);if(n>=0)travel(stops[n])});
function paintStars(){
  const c=$('#stars'), ctx=c.getContext('2d');if(!ctx)return;
  c.width=innerWidth;c.height=innerHeight;
  let seed=317;
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647};
  for(let i=0;i<c.width*c.height/3000;i++){
    const x=rand()*c.width,y=rand()*c.height,r=.25+rand()*.55;
    ctx.fillStyle='rgba(207,220,245,'+(.12+rand()*.46)+')';ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
  }
}
paintStars();addEventListener('resize',paintStars);
function showChapter(n){
  if(n===current)return;
  current=n;copy.classList.toggle('chapter',n!==0);
  if(n)copy.querySelector('h1').textContent=chapters[n][1];else copy.querySelector('h1').innerHTML='Find Similarities.<br>Build Trust.';
  $('.bodycopy').hidden=!n;$('.bodycopy p').textContent=chapters[n][2];$('#contact').hidden=n!==5;$('#detector-link').hidden=n!==2&&n!==3;
  [...nav.children].forEach((link,i)=>{if(i===n)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});
  $('#advance span').textContent=n===0?'Scroll to explore':n===5?'Return home':'Next chapter';
  $('#count').textContent=pad(n);
}
function draw(now){
  if(tween){
    const t=Math.min(1,Math.max(0,(now-tween.start)/tween.duration));
    const eased=t*t*(3-2*t);
    scrollTo(0,maxScroll()*(tween.from+(tween.end-tween.from)*eased)/5);
    if(t===1)tween=null;
  }
  const p=progress(), n=boundaries.filter(v=>p>=v).length;
  showChapter(n);
  const distance=Math.min(...boundaries.map(v=>Math.abs(v-p)));
  copy.style.opacity=paused?'1':String(Math.min(1,.08+distance/.055));
  if(!paused&&previous)elapsed+=Math.min(.05,(now-previous)/1000);
  previous=now;
  const ready=window.renderOrbit?.(canvas,p,elapsed,paused);
  canvas.style.opacity=ready?'1':'0';
  fallback.style.visibility=ready?'hidden':'visible';
  frame=requestAnimationFrame(draw);
}
const initial=chapters.findIndex(([id])=>'#'+id===location.hash);
if(initial>=0)scrollTo(0,maxScroll()*stops[initial]/5);

frame=requestAnimationFrame(draw);
addEventListener('pagehide',e=>{cancelAnimationFrame(frame);if(!e.persisted)window.disposeOrbit?.(canvas)});
addEventListener('pageshow',e=>{if(e.persisted){previous=0;frame=requestAnimationFrame(draw)}});
const query = $('#query');
function filterChapters() {
  const term=query.value.trim().toLowerCase();
  const links=[...$('#links').children];
  links.forEach((link,i)=>link.hidden=!chapters[i].join(' ').toLowerCase().includes(term));
  $('#empty').hidden=links.some(link=>!link.hidden);
}
query.oninput=filterChapters;
directory.addEventListener('close',()=>{query.value='';filterChapters()});
$('#search').onclick=()=>{directory.showModal();query.focus()};
$('#contents').onclick=()=>directory.showModal();
$('#mail').onclick=()=>enquiry.showModal();
