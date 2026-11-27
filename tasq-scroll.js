const story = document.querySelector('.scroll-story');
const phoneA = document.querySelector('.image-a');
const phoneB = document.querySelector('.image-b');
const copy = document.querySelector('.story-copy');
const kicker = document.querySelector('#story-kicker');
const title = document.querySelector('#story-title');
const description = document.querySelector('#story-description');
const caption = document.querySelector('#story-caption');
const count = document.querySelector('.story-count');
const progressBar = document.querySelector('.story-progress i');
const steps = [
  {label:'routines', title:'Your routines.', description:'Small steps, at your own pace.', caption:'build a routine', image:'./assets/app/routines.png'},
  {label:'dynamic routines', title:'Plans that move.', description:'Shape the routine around the day you actually have.', caption:'dynamic routine', image:'./assets/app/routine-editor.png'},
  {label:'progress charts', title:'See your momentum.', description:'Progress you can feel, not another number to chase.', caption:'progress charts', image:'./assets/app/weekly.png'},
  {label:'calendar & diary', title:'Make room for\nwhat’s coming.', description:'Plans, events, and the space between them.', caption:'calendar & diary', image:'./assets/app/calendar.png'},
  {label:'a little reflection', title:'Notice the day.', description:'A quiet place to check in with yourself.', caption:'diary', image:'./assets/app/diary.png'},
  {label:'friend hub', title:'Your little\nuniverse.', description:'Drag a bubble. Drop in on your people.', caption:'friend hub', image:'./assets/app/friends.png'},
  {label:'charty', title:'A little help.', description:'When you need a nudge, Charty is there.', caption:'charty', image:'./assets/app/charty.png'}
];
let lastIndex = -1;
let ticking = false;
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
function render(){
  ticking = false;
  const rect = story.getBoundingClientRect();
  const maxScroll = story.offsetHeight - window.innerHeight;
  const progress = clamp(-rect.top / maxScroll, 0, 1);
  const position = progress * (steps.length - 1);
  const index = Math.min(steps.length - 1, Math.floor(position));
  const local = index === steps.length - 1 ? 0 : position - index;
  const current = steps[index];
  const next = steps[Math.min(index + 1, steps.length - 1)];
  if (index !== lastIndex) {
    phoneA.style.backgroundImage = `url("${current.image}")`;
    phoneB.style.backgroundImage = `url("${next.image}")`;
    lastIndex = index;
  }
  const x = -32 + progress * 64;
  const tilt = 4 - progress * 8;
  phoneA.style.transform = `translate3d(${x}vw,0,0) rotate(${tilt}deg)`;
  phoneB.style.transform = `translate3d(${x + 4}vw,0,0) rotate(${tilt - 2}deg)`;
  phoneA.style.opacity = String(1 - local * .9);
  phoneB.style.opacity = String(local * .9);
  const shown = local > .5 ? next : current;
  const shownIndex = local > .5 ? Math.min(index + 1, steps.length - 1) : index;
  kicker.textContent = `${String(shownIndex + 1).padStart(2,'0')} / ${shown.label}`;
  title.innerHTML = shown.title.replace('\n','<br>');
  description.textContent = shown.description;
  caption.textContent = shown.caption;
  count.textContent = `${String(shownIndex + 1).padStart(2,'0')} / ${String(steps.length).padStart(2,'0')}`;
  progressBar.style.width = `${progress * 100}%`;
  copy.style.transform = `translate3d(0,${Math.sin(local * Math.PI) * -8}px,0)`;
}
function onScroll(){ if(!ticking){ ticking=true; requestAnimationFrame(render); } }
window.addEventListener('scroll', onScroll, {passive:true});
window.addEventListener('resize', render);
render();
