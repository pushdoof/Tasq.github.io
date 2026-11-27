const story = document.querySelector('.walkthrough');
const stage = story.querySelector('.walkthrough-stage');
const inner = story.querySelector('.walkthrough-inner');
const device = story.querySelector('.device');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const backgroundVideo = document.querySelector('.site-background-video');
const narrowLayout = matchMedia('(max-width: 720px)');
const scenes = [...story.querySelectorAll('.scene')].map((scene) => {
  const cue = scene.querySelector('.scene-cue');
  return {
    element: scene,
    copy: scene.querySelector('.scene-copy'),
    screen: scene.querySelector('.scene-screen'),
    detail: scene.querySelector('.scene-detail'),
    demo: scene.querySelector('.charty-demo'),
    cue,
    cueBefore: cue.textContent,
    frameCues: cue.dataset.reply
      ? [cue.textContent, cue.dataset.reply, cue.dataset.applied, cue.dataset.after]
      : null,
    side: scene.dataset.side,
    color: scene.dataset.color.match(/[\da-f]{2}/gi).map((channel) => parseInt(channel, 16)),
  };
});

const clamp = (value) => Math.min(1, Math.max(0, value));
const between = (from, to, value) => from + (to - from) * value;
const ease = (value) => {
  const progress = clamp(value);
  return progress * progress * (3 - 2 * progress);
};

const entryLength = 1.30;
const sceneLength = 1.15;
const lastHold = 0.65;
const length = entryLength + sceneLength * (scenes.length - 1) + lastHold;

let frame = 0;
let width;
let phoneWidth;
let height;
let shown = [];

function placeCopy(scene, opacity, offset) {
  const mobile = narrowLayout.matches;
  const inset = mobile ? .055 : .14;
  const rightColumn = mobile ? .525 : .49;
  const x = width * (scene.side === 'left' ? rightColumn : inset);
  scene.copy.style.setProperty('--copy-x', `${x + offset}px`);
  scene.copy.style.setProperty('--copy-y', `${(1 - opacity) * 14}px`);
  scene.copy.style.opacity = opacity;
}

function loadRecording(scene) {
  const canvas = document.createElement('canvas');
  canvas.className = 'scene-motion';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = 504;
  canvas.height = 1090;
  scene.element.append(canvas);

  const atlas = new Image();
  scene.recording = { canvas, context: canvas.getContext('2d'), atlas, lastFrame: -1 };
  atlas.addEventListener('load', scheduleRender, { once: true });
  atlas.src = scene.element.dataset.motion;
}

function drawScreen(scene, opacity, local = 0) {
  const detail = ease((local - .06) / .28);
  scene.screen.style.opacity = opacity;
  if (scene.detail) scene.detail.style.opacity = opacity * detail;

  if (opacity > 0 && scene.element.dataset.motion && !scene.recording) loadRecording(scene);
  const recording = scene.recording;
  let actionProgress = detail;
  if (recording) {
    const { canvas, context, atlas } = recording;
    const reveal = opacity * ease((local - .04) / .14);
    const ready = Boolean(context && atlas.naturalWidth);
    canvas.style.opacity = ready ? reveal : 0;
    actionProgress = ready ? clamp((local - .14) / .40) : 0;

    if (ready && reveal > 0) {
      // The Simulator frame sheet has four columns. Scroll selects the frame.
      const index = Math.round(actionProgress * 15);
      if (index !== recording.lastFrame) {
        context.drawImage(atlas, index % 4 * canvas.width, Math.floor(index / 4) * canvas.height,
          canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        recording.lastFrame = index;
      }
    }
  }

  if (scene.demo) {
    actionProgress = clamp((local - .08) / .46);
    scene.demo.dataset.demoStep = Math.round(actionProgress * (scene.frameCues.length - 1));
  }

  const cue = scene.frameCues
    ? scene.frameCues[Math.round(actionProgress * (scene.frameCues.length - 1))]
    : (scene.cue.dataset.after && actionProgress >= .55 ? scene.cue.dataset.after : scene.cueBefore);
  if (scene.cue.textContent !== cue) scene.cue.textContent = cue;
}

function render() {
  frame = 0;
  if (motion.matches) return;

  // The scroll position is the clock. Stopping or reversing scroll does the same to the scene.
  const time = clamp(-story.getBoundingClientRect().top / (height * length)) * length;
  const entry = time < entryLength;
  const entryProgress = time / entryLength;
  const position = Math.max(0, (time - entryLength) / sceneLength);
  const index = Math.min(scenes.length - 1, Math.floor(position));
  const current = scenes[index];
  const next = scenes[Math.min(index + 1, scenes.length - 1)];
  const local = position - index;
  const crossing = next.side !== current.side;
  const sideCrop = narrowLayout.matches
    ? Math.max(phoneWidth * .08, phoneWidth - width * .48)
    : phoneWidth * .09;
  const left = -sideCrop;
  const right = width - phoneWidth + sideCrop;
  const edge = (scene) => scene.side === 'right' ? right : left;
  const hasAction = Boolean(current.element.dataset.motion || current.demo);
  const phoneTravel = ease((local - (hasAction ? .54 : .21)) / (hasAction ? .43 : .73));
  const phoneX = entry
    ? between(left, right, ease(entryProgress / .63))
    : between(edge(current), edge(next), phoneTravel);
  inner.style.setProperty('--phone-x', `${phoneX}px`);

  const blendStart = hasAction ? .60 : crossing ? .28 : .39;
  const blend = ease((local - blendStart) / (hasAction ? .34 : .48));
  const color = current.color.map((channel, i) => Math.round(between(channel, next.color[i], blend)));
  stage.style.backgroundColor = `rgb(${color.join(' ')} / .40)`;

  for (const scene of shown) {
    if (scene === current || scene === next) continue;
    scene.copy.style.opacity = 0;
    drawScreen(scene, 0);
  }
  drawScreen(current, 1, local);

  if (entry || next === current) {
    const reveal = entry ? ease((entryProgress - .63) / .34) : 1;
    placeCopy(current, reveal, (reveal - 1) * width * .12);
    if (next !== current) {
      drawScreen(next, 0);
      next.copy.style.opacity = 0;
    }
  } else {
    const hide = crossing ? ease((phoneTravel - .04) / .26) : ease(blend / .56);
    const reveal = crossing ? ease((phoneTravel - .68) / .30) : ease((blend - .44) / .56);
    const direction = current.side === 'right' ? 1 : -1;
    drawScreen(next, blend);
    placeCopy(current, 1 - hide, hide * width * .07 * direction);
    placeCopy(next, reveal, (reveal - 1) * width * .07 * direction);
  }
  shown = [current, next];
}

function scheduleRender() {
  if (!frame && !motion.matches) frame = requestAnimationFrame(render);
}

function resize() {
  width = inner.clientWidth;
  phoneWidth = device.offsetWidth;
  height = stage.clientHeight;
  story.style.height = `${height * (1 + length)}px`;
  scheduleRender();
}

function configure() {
  story.classList.toggle('is-scrubbable', !motion.matches);
  if (!motion.matches) {
    resize();
    return;
  }
  story.style.removeProperty('height');
  stage.style.removeProperty('background-color');
  for (const scene of scenes) {
    scene.copy.style.removeProperty('opacity');
    scene.screen.style.removeProperty('opacity');
    scene.detail?.style.removeProperty('opacity');
    if (scene.demo) scene.demo.dataset.demoStep = '0';
    scene.cue.textContent = scene.cueBefore;
  }
}

function configureBackground() {
  if (motion.matches) {
    backgroundVideo.pause();
    return;
  }
  if (!backgroundVideo.hasAttribute('src')) backgroundVideo.src = backgroundVideo.dataset.src;
  backgroundVideo.play().catch(() => {
    // The poster remains visible if the browser blocks autoplay.
  });
}

motion.addEventListener('change', configureBackground);
configureBackground();

window.addEventListener('scroll', scheduleRender, { passive: true });
window.addEventListener('resize', () => {
  if (!motion.matches) resize();
});
motion.addEventListener('change', configure);
configure();
