const home = document.getElementById('home')!;
const camera = home.querySelector<HTMLElement>('.camera')!;
const hint = home.querySelector<HTMLAnchorElement>('.scroll-hint')!;
const preference = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x:number) => Math.max(0, Math.min(1,x));
const ease = (x:number) => x*x*(3-2*x);
let pending = false;
function render(){
  pending=false;
  const progress=clamp(-home.getBoundingClientRect().top / Math.max(1,home.offsetHeight-camera.offsetHeight));
  const t=ease(clamp(progress/.88));
  const motion=preference.matches?0:t;
  const far=ease(clamp((t-.22)/.6));
  const css=camera.style;
  css.setProperty('--horizon-pan',(-5+20*motion)+'%');
  css.setProperty('--horizon-scale',String(preference.matches?1:1.55-.49*t));
  css.setProperty('--globe-x',(-28+56*motion)+'vw');
  css.setProperty('--globe-y',(13-26*motion)+'svh');
  css.setProperty('--globe-scale',String(preference.matches?1:2.15-1.23*t));
  css.setProperty('--far',String(far));
  css.setProperty('--close',String(1-far));
  css.setProperty('--logo',String(1-ease(clamp(t/.45))));
  css.setProperty('--copy',String(ease(clamp((t-.4)/.48))));
  hint.href=t>.58?'#analysis':'#about';
  hint.lastChild!.textContent=t>.58?' Explore LEXORA':' Scroll to explore';
}
function schedule(){if(!pending){pending=true;requestAnimationFrame(render)}}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);preference.addEventListener('change',schedule);render();
