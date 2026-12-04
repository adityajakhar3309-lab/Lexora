'use strict';
function detectorWorker() {
  const width = 5;
  let docs = [];
  function prepare(name, text) {
    const words = Array.from(text.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu), m => ({
      key: m[0].normalize('NFKC').toLowerCase(), start: m.index, end: m.index + m[0].length
    }));
    const phrases = [], first = new Map();
    for (let i = 0; i + width <= words.length; i++) {
      const key = words.slice(i,i+width).map(w=>w.key).join(' ');
      phrases.push(key);
      if (!first.has(key)) first.set(key,i);
    }
    const reason = !text.trim() ? 'Empty submission' : words.length < 20 ? 'Too short for reliable comparison' : '';
    return {name,text,words,phrases,first,reason};
  }
  function coverage(doc, other) {
    let covered = 0, end = 0;
    doc.phrases.forEach((phrase,i)=>{
      if (!other.first.has(phrase)) return;
      covered += i + width - Math.max(end,i);
      end = i + width;
    });
    return covered;
  }
  async function load(files) {
    const skipped = [], counts = new Map(), occurrences = new Map();
    for (const {file,path} of files) {
      if (!path) counts.set(file.name,(counts.get(file.name)||0)+1);
    }
    for (const {file,path} of files) {
      let name = path || file.name;
      if (!path && counts.get(file.name)>1) {
        const n=(occurrences.get(file.name)||0)+1;
        occurrences.set(file.name,n);
        name+=' (selection '+n+')';
      }
      if (!/\.(txt|md|markdown)$/i.test(file.name)) {skipped.push(name+' — unsupported format');continue}
      try {
        const text = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
        if (text.includes('\0')) throw Error();
        docs.push(prepare(name,text));
      } catch { skipped.push(name+' — unreadable UTF-8 text'); }
    }
    docs.sort((a,b)=>a.name.localeCompare(b.name));
    postMessage({type:'loaded',docs:docs.map(({name,reason,words})=>({name,reason,count:words.length})),skipped});
  }
  function analyze() {
    const ranked = [], weak = [];
    let done = 0, updated = performance.now();
    for (let a=0;a<docs.length;a++) for (let b=a+1;b<docs.length;b++) {
      const left=docs[a], right=docs[b];
      if (left.reason || right.reason) weak.push({a,b});
      else {
        const ca=coverage(left,right), cb=coverage(right,left);
        ranked.push({a,b,ca,cb,score:(ca+cb)/(left.words.length+right.words.length)});
      }
      done++;
      if (performance.now()-updated>80) {postMessage({type:'progress',done});updated=performance.now()}
    }
    ranked.sort((a,b)=>b.score-a.score);
    postMessage({type:'results',ranked,weak});
  }
  function review(left,right) {
    const a=docs[left], b=docs[right], matches=[];
    const span=(doc,i,length)=>[doc.words[i].start,doc.words[i+length-1].end];
    const seenB=new Uint8Array(b.phrases.length);
    function scan(doc,other,reverse) {
      for (let i=0;i<doc.phrases.length;i++) {
        if (reverse && seenB[i]) continue;
        const j=other.first.get(doc.phrases[i]);
        if (j===undefined) continue;
        let length=width;
        while(i+length<doc.words.length && j+length<other.words.length &&
          doc.words[i+length].key===other.words[j+length].key) length++;
        const here=span(doc,i,length),there=span(other,j,length);
        matches.push(reverse?[there,here]:[here,there]);
        if (!reverse) seenB.fill(1,j,j+length-width+1);
        i+=length-width;
      }
    }
    scan(a,b,false);scan(b,a,true);
    postMessage({type:'review',left,right,texts:[a.text,b.text],matches});
  }
  self.onmessage=({data})=>{
    if(data.type==='load') load(data.files);
    if(data.type==='analyze') analyze();
    if(data.type==='review') review(data.left,data.right);
  };
}
