const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const revealObserver = new IntersectionObserver((entries) => { entries.forEach((entry) => { if (entry.isIntersecting) entry.target.classList.add('in-view'); }); }, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((element) => revealObserver.observe(element));
document.querySelectorAll('.app-scene').forEach((element) => revealObserver.observe(element));
revealObserver.takeRecords().forEach((entry) => entry.target.classList.add('in-view'));
const sceneObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => entry.target.classList.toggle('is-visible', entry.isIntersecting));
}, { threshold: 0.38 });
document.querySelectorAll('.app-scene').forEach((element) => sceneObserver.observe(element));
if (!reduceMotion) document.querySelectorAll('.hub-bubble').forEach((bubble, index) => bubble.animate([{transform:'translateY(0)'},{transform:`translateY(${index%2?-6:5}px)`},{transform:'translateY(0)'}], {duration:3600+index*520,iterations:Infinity,easing:'ease-in-out'}));
