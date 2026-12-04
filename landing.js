const home=document.querySelector('#home');
const scene=document.querySelector('.camera');
const horizon=document.querySelector('.earthrise'), globe=document.querySelector('.globe');
const identity=document.querySelector('.identity'), intro=document.querySelector('.about-copy');
const hint=document.querySelector('.scroll-hint');
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=x=>Math.max(0,Math.min(1,x));
function updateScene(){
  const p=clamp(-home.getBoundingClientRect().top/Math.max(1,home.offsetHeight-scene.offsetHeight));
  const t=p*p*(3-2*p), calm=motionPreference.matches;
  horizon.style.transform=calm?'none':'scale('+(1.34-.34*t)+')';
  horizon.style.opacity=1-clamp((t-.2)/.58);
  globe.style.transform=calm?'none':'scale('+(1.75-.75*t)+')';
  identity.style.opacity=1-clamp(t/.44);
  intro.style.opacity=clamp((t-.42)/.40);
  const about=p>.6;
  hint.href=about?'#analysis':'#about';
  hint.lastChild.textContent=about?' Explore LEXORA':' Scroll to explore';
}
addEventListener('scroll',updateScene,{passive:true});
addEventListener('resize',updateScene);motionPreference.addEventListener('change',updateScene);updateScene();
document.querySelector('#demo').onclick=()=>{
  const shared='Our class recorded the water level at the same point along the river each morning for two weeks.';
  const samples=[
    ['River survey A.txt','We wanted to learn how rainfall changes the stream near our school. '+shared+' Water levels rose after the weekend storm.'],
    ['River survey B.txt',shared+' The chart shows a sharp rise on Monday followed by a steady decline as the rain stopped.']
  ];
  choose(samples.map(([name,text])=>new File([text],name,{type:'text/plain'})));
  location.hash='workspace';document.getElementById('workspace').focus({preventScroll:true});
};
