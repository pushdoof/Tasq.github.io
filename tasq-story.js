const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const panels = document.querySelectorAll('.story-panel');
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => entry.target.classList.toggle('visible', entry.isIntersecting));
}, {threshold: .18});
panels.forEach((panel) => observer.observe(panel));
if (!reduceMotion) {
  document.querySelectorAll('.hub-node').forEach((node, index) => node.animate([
    {transform:'translateY(0)'},{transform:`translateY(${index%2?-7:6}px) rotate(${index%2?-2:2}deg)`},{transform:'translateY(0)'}
  ], {duration:3100 + index * 450, iterations:Infinity, easing:'ease-in-out'}));
}
