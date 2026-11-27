const bubbles = document.querySelectorAll('.bubble');
bubbles.forEach((bubble) => {
  bubble.addEventListener('click', () => {
    bubbles.forEach((other) => other.classList.remove('selected'));
    bubble.classList.add('selected');
    bubble.animate([
      { transform: 'scale(1)' },
      { transform: 'scale(1.16) rotate(-4deg)' },
      { transform: 'scale(1)' },
    ], { duration: 420, easing: 'ease-out' });
  });
});

const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) entry.target.classList.add('in-view');
  });
}, { threshold: 0.15 });
document.querySelectorAll('.feature-card, .hub-demo, .quote-section, .download-card').forEach((element) => observer.observe(element));
