(()=>{
const hero=document.querySelector('.hero'), header=document.querySelector('header');
const photo=document.createElement('div');photo.className='hero-image';photo.setAttribute('aria-hidden','true');photo.style.backgroundImage="url(/site/img/foto-4.jpg)";hero.prepend(photo);
const bar=document.createElement('div');bar.className='reading-progress';bar.setAttribute('aria-hidden','true');header.append(bar);
const h=hero.querySelector('h1');h.innerHTML=h.innerHTML.split(/<br\s*\/?\s*>/i).map((line,i)=>`<span class="line"><span style="--delay:${100+i*130}ms">${line}</span></span>`).join('');
['.eyebrow','p','.actions'].forEach((sel,i)=>hero.querySelector(sel).style.setProperty('--delay',[40,470,610][i]+'ms'));
const svg=document.querySelector('.tech .screen svg');if(svg){const frame=document.createElement('div');frame.className='scan-visual';svg.before(frame);frame.append(svg);const line=document.createElement('span');line.className='scan-line';line.setAttribute('aria-hidden','true');frame.append(line)}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
if(!reduced.matches&&'IntersectionObserver' in window){
const groups=['.intro .wrap','#gestao .wrap > .eyebrow','#gestao .wrap > h2','#gestao .wrap > p','.feature','.photo-break .wrap','#aluno .split > div','.tech .split > div','#planos .wrap > h2','#planos .wrap > p','.plan','main section:not([id]):not(.intro):not(.photo-break):not(.tech) .wrap > h2','details','#demo .wrap'];
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -12px 0px'});
groups.forEach(sel=>document.querySelectorAll(sel).forEach((el,i)=>{el.dataset.reveal=sel.includes('split')?(i===0?'left':'right'):'up';el.style.setProperty('--stagger',Math.min(i,3)*85+'ms');observer.observe(el)}));document.documentElement.classList.add('motion');
}
let pending=false;function update(){pending=false;const y=window.scrollY;const max=document.documentElement.scrollHeight-innerHeight;bar.style.transform=`scaleX(${max>0?Math.min(1,y/max):0})`;header.classList.toggle('scrolled',y>20);if(!reduced.matches&&innerWidth>800&&y<hero.offsetHeight+header.offsetHeight)photo.style.setProperty('--parallax',Math.min(38,y*.09)+'px');}function schedule(){if(!pending){pending=true;requestAnimationFrame(update)}}addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule,{passive:true});update();
})();
