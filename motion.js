const motionReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const motionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add('in-view');
  });
}, { threshold: 0.15 });
document.querySelectorAll('.feature-card, .hub-demo, .quote-section, .download-card').forEach((item) => motionObserver.observe(item));

document.querySelectorAll('.bubble').forEach((bubble) => {
  bubble.addEventListener('click', () => {
    bubble.animate([{transform:'scale(1)'},{transform:'scale(1.16) rotate(-4deg)'},{transform:'scale(1)'}], {duration:620,easing:'cubic-bezier(.22,1.15,.32,1)'});
  });
});

const heroArt = document.querySelector('.hero-art');
if (heroArt && !motionReduce) {
  heroArt.addEventListener('pointermove', (event) => {
    const rect = heroArt.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    heroArt.style.transform = `perspective(900px) rotateY(${x * 3}deg) rotateX(${y * -3}deg)`;
  });
  heroArt.addEventListener('pointerleave', () => { heroArt.style.transform = ''; });
}
