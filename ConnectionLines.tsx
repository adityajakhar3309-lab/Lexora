import React,{useLayoutEffect,useRef,useState} from 'react';

type Point={x:number,y:number};
type Line={start:Point,end:Point,index:number};
export function ConnectionLines({visible,scene,onInspect}:{visible:number[],scene:number,onInspect:(index:number)=>void}){
  const svg=useRef<SVGSVGElement>(null);
  const [lines,setLines]=useState<Line[]>([]);
  useLayoutEffect(()=>{
    const stage=svg.current?.parentElement;
    if(!stage)return;
    const measure=()=>{
      const bounds=stage.getBoundingClientRect();
      function anchor(side:number,index:number):Point{
        const row=stage!.querySelectorAll('.p'+side+' .excerpt')[index].getBoundingClientRect();
        return {x:100*((side?row.left:row.right)-bounds.left)/bounds.width,y:100*((row.top+row.bottom)/2-bounds.top)/bounds.height};
      }
      setLines([0,1,2].map(index=>({index,start:anchor(0,index),end:anchor(1,index)})));
    };
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(stage);
    stage.querySelectorAll('.paper').forEach(p=>observer.observe(p));
    stage.addEventListener('transitionend',measure);
    return ()=>{observer.disconnect();stage.removeEventListener('transitionend',measure)};
  },[scene]);
  return <svg ref={svg} className="wires" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Passage connections">{lines.filter(l=>visible.includes(l.index)).map(({start:a,end:b,index})=>{
    const d=`M ${a.x} ${a.y} C 42 ${a.y}, 52 ${b.y}, ${b.x} ${b.y}`;
    return <g key={index} className={'c'+index}><path className="wire" d={d}/><path className="hit" d={d} role="button" tabIndex={0} aria-label={'Inspect '+['Exact','Near-exact','Semantic'][index]+' connection'} onClick={()=>onInspect(index)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onInspect(index)}}}/></g>
  })}</svg>
}
