'use strict';
const el = id => document.getElementById(id);
const percent = n => (100*n).toLocaleString(undefined,{maximumFractionDigits:1})+'%';
const workerURL = URL.createObjectURL(new Blob(['('+detectorWorker.toString()+')()'],{type:'text/javascript'}));
let worker, docs=[], ranked=[], weak=[], pair, evidence, current=0, skipped=0;
const rendered={ranked:0,weak:0};
const articles=Array.from(document.querySelectorAll('.columns article'));
function item(parent,tag,text){
  const node=document.createElement(tag);node.textContent=text;parent.append(node);return node;
}
function showPage(kind) {
  const insufficient=kind==='weak', rows=insufficient?weak:ranked;
  const parent=insufficient?el('weak').querySelector('ul'):el('pairs');
  const end=Math.min(rendered[kind]+25,rows.length);
  for(let i=rendered[kind];i<end;i++){
    const row=rows[i], a=docs[row.a], b=docs[row.b];
    if(insufficient){
      const why=[a,b].filter(doc=>doc.reason).map(doc=>doc.name+' — '+doc.reason);
      item(parent,'li',a.name+' / '+b.name+'. '+why.join('. '));
    }else{
      const line=item(parent,'div','');line.className='pair';
      item(line,'strong',percent(row.score)+' shared wording');
      item(line,'span',a.name);item(line,'span',b.name);
      item(line,'button','Review passages').onclick=()=>{
        pair=row;worker.postMessage({type:'review',left:row.a,right:row.b});
      };
    }
  }
  rendered[kind]=end;
  el(insufficient?'moreWeak':'more').hidden=end===rows.length;
}
function mergedRanges(matches,side){
  const intervals=matches.map(m=>m[side]).sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const [start,end] of intervals){
    const last=merged.at(-1);
    if(last && last[1]>=start) last[1]=Math.max(last[1],end);
    else merged.push([start,end]);
  }
  return merged;
}
function paint(){
  articles.forEach((article,side)=>{
    const pre=article.querySelector('pre'), text=evidence.texts[side], active=evidence.matches[current]?.[side];
    const fragment=document.createDocumentFragment();
    let offset=0, target;
    for(const [start,end] of evidence.ranges[side]){
      fragment.append(text.slice(offset,start));
      if(active && start<=active[0] && active[1]<=end){
        if(start<active[0]) item(fragment,'mark',text.slice(start,active[0]));
        target=item(fragment,'mark',text.slice(...active));target.className='active';
        if(active[1]<end) item(fragment,'mark',text.slice(active[1],end));
      }else item(fragment,'mark',text.slice(start,end));
      offset=end;
    }
    fragment.append(text.slice(offset));pre.replaceChildren(fragment);
    pre.scrollTop=target?pre.scrollTop+target.getBoundingClientRect().top-pre.getBoundingClientRect().top-pre.clientHeight*.2:0;
  });
  const count=evidence.matches.length;
  el('position').textContent=count?'Shared passage '+(current+1)+' of '+count:'No shared passages';
  el('prev').disabled=current===0;el('next').disabled=current+1>=count;
}
function choose(files){
  worker?.terminate();
  const activeWorker=new Worker(workerURL);worker=activeWorker;
  docs=[];ranked=[];weak=[];pair=null;evidence=null;rendered.ranked=rendered.weak=0;
  el('analyze').disabled=true;
  for(const id of ['results','issues','weak','evidence'])el(id).hidden=true;
  el('pairs').replaceChildren();
  for(const id of ['weak','issues']){el(id).open=false;el(id).querySelector('ul').replaceChildren()}
  for(const article of articles) article.querySelector('pre').replaceChildren();
  el('status').textContent='Reading '+files.length+' files…';
  activeWorker.onerror=()=>{if(worker===activeWorker){el('status').textContent='Analysis interrupted. Select your files again.';el('analyze').disabled=true}};
  activeWorker.onmessage=({data})=>{
    if(worker!==activeWorker)return;
    const total=docs.length*(docs.length-1)/2;
    if(data.type==='loaded'){
      docs=data.docs;skipped=data.skipped.length;
      const notes=[...data.skipped,...docs.filter(d=>d.reason).map(d=>d.name+' — '+d.reason+' ('+d.count+' words)')];
      for(const note of notes)item(el('issues').querySelector('ul'),'li',note);
      el('issues').hidden=!notes.length;el('issues').open=!!notes.length;
      el('status').textContent=docs.length+' files loaded · '+skipped+' skipped.'+(docs.length<2?' Select at least two readable submissions.':' Ready to analyze.');
      el('analyze').disabled=docs.length<2;
    }else if(data.type==='progress') el('status').textContent='Compared '+data.done+' of '+total+' pairs…';
    else if(data.type==='results'){
      ranked=data.ranked;weak=data.weak;
      el('status').textContent=docs.length+' files loaded · '+skipped+' skipped · '+total+(total===1?' pair · ':' pairs · ')+ranked.length+' scored · '+weak.length+' insufficient text';
      el('results').hidden=!ranked.length;el('weak').hidden=!weak.length;
      showPage('ranked');showPage('weak');
    }else if(data.type==='review' && pair && pair.a===data.left && pair.b===data.right){
      evidence=data;current=0;evidence.ranges=[0,1].map(side=>mergedRanges(data.matches,side));
      articles.forEach((article,side)=>{
        const doc=docs[side?pair.b:pair.a], covered=side?pair.cb:pair.ca;
        article.querySelector('h3').textContent=doc.name;
        article.querySelector('.coverage').textContent=covered+' of '+doc.count+' words covered ('+percent(covered/doc.count)+')';
      });
      el('summary').textContent=percent(pair.score)+' shared wording';
      el('evidence').hidden=false;el('evidence').focus();paint();
    }
  };
  worker.postMessage({type:'load',files:files.map(file=>({file,path:file.webkitRelativePath}))});
}
for(const id of ['folder','files']){
  el(id+'Button').onclick=()=>el(id).click();
  el(id).onchange=()=>{const files=Array.from(el(id).files);el(id).value='';if(files.length)choose(files)};
}
el('folderButton').hidden=!('webkitdirectory' in el('folder'));
el('analyze').onclick=()=>{el('analyze').disabled=true;el('status').textContent='Comparing pairs…';worker.postMessage({type:'analyze'})};
el('more').onclick=()=>showPage('ranked');el('moreWeak').onclick=()=>showPage('weak');
el('prev').onclick=()=>{current--;paint()};el('next').onclick=()=>{current++;paint()};
const dropZone=document.querySelector('.drop');
dropZone.ondragover=event=>{event.preventDefault();dropZone.classList.add('over')};
dropZone.ondragleave=()=>dropZone.classList.remove('over');
dropZone.ondrop=event=>{
  event.preventDefault();dropZone.classList.remove('over');
  const files=Array.from(event.dataTransfer.files);
  if(files.length)choose(files);
};
