const story = document.querySelector('.walkthrough');
const stage = story.querySelector('.walkthrough-stage');
const inner = story.querySelector('.walkthrough-inner');
const device = story.querySelector('.device');
const phoneGesture = story.querySelector('.phone-gesture');
const textSizeButtons = [...story.querySelectorAll('.walkthrough-text-size')];
const textSizeValue = story.querySelector('.walkthrough-size-value');
const scrollHint = story.querySelector('.walkthrough-scroll-hint');
const peekHint = story.querySelector('.walkthrough-peek-hint');
const peekArrow = peekHint.querySelector('.peek-arrow');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const backgroundVideo = document.querySelector('.site-background-video');
const narrowLayout = matchMedia('(max-width: 720px)');
const scenes = [...story.querySelectorAll('.scene')].map((scene) => {
  const cue = scene.querySelector('.scene-cue');
  cue.dataset.copyBase = cue.textContent;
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

const tourNav = story.querySelector('.tour-nav');
const featurePicker = tourNav.querySelector('select');
const previousFeature = tourNav.querySelector('[data-tour-prev]');
const nextFeature = tourNav.querySelector('[data-tour-next]');

function syncFeatureNames() {
  scenes.forEach((scene, index) => {
    featurePicker.options[index].text = `${index + 1}/${scenes.length} · ${scene.copy.querySelector('h2').textContent}`;
  });
}
scenes.forEach((_, index) => featurePicker.add(new Option('', String(index))));
syncFeatureNames();

function showFeatureIndex(index) {
  if (featurePicker.selectedIndex !== index) featurePicker.selectedIndex = index;
  previousFeature.disabled = index === 0;
  nextFeature.disabled = index === scenes.length - 1;
}

function jumpToFeature(index) {
  if (motion.matches) {
    scenes[index].element.scrollIntoView({ behavior: 'instant' });
  } else {
    const start = story.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: start + height * (entryLength + sceneLength * index + .02), behavior: 'instant' });
  }
  showFeatureIndex(index);
}
featurePicker.addEventListener('change', () => jumpToFeature(featurePicker.selectedIndex));
previousFeature.addEventListener('click', () => jumpToFeature(featurePicker.selectedIndex - 1));
nextFeature.addEventListener('click', () => jumpToFeature(featurePicker.selectedIndex + 1));
for (const link of document.querySelectorAll('a[href="#walkthrough"]')) {
  link.addEventListener('click', event => {
    if (event.button || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    jumpToFeature(0);
    featurePicker.focus({ preventScroll: true });
  });
}
showFeatureIndex(0);
tourNav.hidden = false;

let frame = 0;
let width;
let phoneWidth;
let height;
let shown = [];
const textSizes = [.8, .9, 1, 1.1, 1.2];
const peekOvertravel = 24;
let textSizeIndex = textSizes.indexOf(1);
let peekLimit = 0;
let peekOffset = 0;
let drag = null;
let releaseTimer;
let springFrame;
let scrollHintTimer;
let peekHintTimer;

scenes.forEach((scene, index) => {
  scene.copy.id = `walkthrough-copy-${index + 1}`;
});
for (const button of textSizeButtons) {
  button.setAttribute('aria-controls', scenes.map(scene => scene.copy.id).join(' '));
  button.addEventListener('click', () => {
    textSizeIndex += Number(button.dataset.sizeStep);
    const scale = textSizes[textSizeIndex];
    inner.style.setProperty('--copy-scale', scale);
    textSizeValue.textContent = `${Math.round(scale * 100)}%`;
    for (const control of textSizeButtons) {
      const next = textSizeIndex + Number(control.dataset.sizeStep);
      control.disabled = next < 0 || next >= textSizes.length;
    }
  });
}

function setPeek(offset) {
  peekOffset = offset;
  inner.style.setProperty('--phone-peek', `${offset}px`);
  const revealed = peekLimit ? clamp(Math.abs(offset / peekLimit)) : 0;
  inner.style.setProperty('--peek-copy-opacity', String(1 - revealed));
}

function stopSpring() {
  clearTimeout(releaseTimer);
  cancelAnimationFrame(springFrame);
}

function releasePeek() {
  stopSpring();
  const offset = peekOffset;
  if (!offset || motion.matches) {
    setPeek(0);
    return;
  }
  const start = performance.now();
  function spring(now) {
    const progress = clamp((now - start) / 560);
    const rebound = (1 - progress) ** 3 * Math.cos(progress * Math.PI * 2.5);
    setPeek(progress === 1 ? 0 : offset * rebound);
    if (progress < 1) springFrame = requestAnimationFrame(spring);
  }
  springFrame = requestAnimationFrame(spring);
}

function movePeek(offset) {
  const direction = Math.sign(peekLimit);
  const edge = Math.abs(peekLimit);
  const distance = Math.min(edge + peekOvertravel, Math.max(0, offset * direction));
  setPeek(distance * direction);
  if (distance >= edge * .3 && !peekHintTimer) {
    peekHintTimer = setTimeout(() => peekHint.classList.add('is-learned'), 1500);
  }
}

function updatePeekGeometry(phoneX) {
  const rightOverflow = phoneX + phoneWidth - width;
  peekLimit = phoneX < -.5 ? -phoneX : rightOverflow > .5 ? -rightOverflow : 0;
  const cropped = peekLimit !== 0;
  if (phoneGesture.hidden === cropped) {
    phoneGesture.hidden = !cropped;
    phoneGesture.tabIndex = cropped ? 0 : -1;
    peekHint.hidden = !cropped;
    if (!cropped) {
      drag = null;
      stopSpring();
      setPeek(0);
    }
  }
  if (cropped) peekArrow.textContent = peekLimit < 0 ? '←' : '→';
}

function placeCopy(scene, opacity, offset) {
  const mobile = narrowLayout.matches;
  const inset = mobile ? .055 : .14;
  const rightColumn = mobile ? .525 : .49;
  const x = width * (scene.side === 'left' ? rightColumn : inset);
  scene.copy.style.setProperty('--copy-x', `${x + offset}px`);
  scene.copy.style.setProperty('--copy-y', `${(1 - opacity) * 14}px`);
  scene.copy.style.opacity = opacity;
  scene.copy.style.visibility = opacity === 0 ? 'hidden' : 'visible';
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
  if (motion.matches) {
    const firstBelow = scenes.findIndex(scene => scene.element.getBoundingClientRect().bottom > tourNav.offsetHeight + 1);
    showFeatureIndex(firstBelow < 0 ? scenes.length - 1 : firstBelow);
    return;
  }

  // The scroll position is the clock. Stopping or reversing scroll does the same to the scene.
  const time = clamp(-story.getBoundingClientRect().top / (height * length)) * length;
  const entry = time < entryLength;
  const entryProgress = time / entryLength;
  if (entryProgress >= .75 && !scrollHintTimer) {
    scrollHintTimer = setTimeout(() => scrollHint.classList.add('is-learned'), 700);
  }
  const position = Math.max(0, (time - entryLength) / sceneLength);
  const index = Math.min(scenes.length - 1, Math.floor(position));
  const current = scenes[index];
  const next = scenes[Math.min(index + 1, scenes.length - 1)];
  const local = position - index;
  const crossing = next.side !== current.side;
  const phoneSlot = width * (narrowLayout.matches ? .48 : .45);
  const freeSpace = phoneSlot - phoneWidth;
  const inset = freeSpace >= 0 ? Math.min(28, Math.max(8, freeSpace / 2)) : freeSpace;
  const left = inset;
  const right = width - phoneWidth - inset;
  const edge = (scene) => scene.side === 'right' ? right : left;
  const hasAction = Boolean(current.element.dataset.motion || current.demo);
  const phoneTravel = ease((local - (hasAction ? .54 : .21)) / (hasAction ? .43 : .73));
  const phoneX = entry
    ? between(left, right, ease(entryProgress / .63))
    : between(edge(current), edge(next), phoneTravel);
  inner.style.setProperty('--phone-x', `${phoneX}px`);
  updatePeekGeometry(phoneX);

  const blendStart = hasAction ? .60 : crossing ? .28 : .39;
  const blend = ease((local - blendStart) / (hasAction ? .34 : .48));
  const activeIndex = blend < .5 ? index : Math.min(index + 1, scenes.length - 1);
  showFeatureIndex(activeIndex);
  for (const [i, scene] of scenes.entries()) {
    scene.element.toggleAttribute('inert', i !== activeIndex);
  }
  const color = current.color.map((channel, i) => Math.round(between(channel, next.color[i], blend)));
  stage.style.backgroundColor = `rgb(${color.join(' ')} / .40)`;

  for (const scene of shown) {
    if (scene === current || scene === next) continue;
    placeCopy(scene, 0, 0);
    drawScreen(scene, 0);
  }
  drawScreen(current, 1, local);

  if (entry || next === current) {
    const reveal = entry ? ease((entryProgress - .63) / .34) : 1;
    placeCopy(current, reveal, (reveal - 1) * width * .12);
    if (next !== current) {
      drawScreen(next, 0);
      placeCopy(next, 0, 0);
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
  if (!frame) frame = requestAnimationFrame(render);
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
    scrollHint.hidden = false;
    resize();
    return;
  }
  story.style.removeProperty('height');
  drag = null;
  stopSpring();
  setPeek(0);
  updatePeekGeometry(0);
  phoneGesture.hidden = true;
  peekHint.hidden = true;
  stage.style.removeProperty('background-color');
  scheduleRender();
  for (const scene of scenes) {
    scene.element.removeAttribute('inert');
    scene.copy.style.removeProperty('opacity');
    scene.copy.style.removeProperty('visibility');
    scene.screen.style.removeProperty('opacity');
    scene.detail?.style.removeProperty('opacity');
    if (scene.demo) scene.demo.dataset.demoStep = '0';
    scene.cue.textContent = scene.cueBefore;
  }
}

phoneGesture.addEventListener('pointerdown', (event) => {
  if (!peekLimit || !event.isPrimary || event.button !== 0) return;
  stopSpring();
  drag = { id: event.pointerId, startX: event.clientX, offset: peekOffset };
  phoneGesture.setPointerCapture(event.pointerId);
});
phoneGesture.addEventListener('pointermove', (event) => {
  if (peekLimit && drag?.id === event.pointerId) {
    movePeek(drag.offset + event.clientX - drag.startX);
  }
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  phoneGesture.addEventListener(eventName, (event) => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    releasePeek();
  });
}

stage.addEventListener('wheel', (event) => {
  if (!peekLimit || drag || event.ctrlKey) return;
  const delta = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
  if (!delta || (!event.shiftKey && Math.abs(delta) <= Math.abs(event.deltaY))) return;
  event.preventDefault();
  stopSpring();
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? width : 1;
  movePeek(peekOffset - delta * unit);
  releaseTimer = setTimeout(releasePeek, 140);
}, { passive: false });

phoneGesture.addEventListener('keydown', (event) => {
  if (!peekLimit || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  stopSpring();
  const direction = event.key === 'ArrowLeft' ? -1 : 1;
  movePeek((Math.abs(peekLimit) + peekOvertravel) * direction);
});
phoneGesture.addEventListener('keyup', (event) => {
  if (['ArrowLeft', 'ArrowRight'].includes(event.key)) releasePeek();
});
phoneGesture.addEventListener('blur', () => {
  if (!drag) releasePeek();
});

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
document.addEventListener('tasq-copy-updated', () => {
  syncFeatureNames();
  for (const scene of scenes) {
    const { copyBase, reply, applied, after } = scene.cue.dataset;
    scene.cueBefore = copyBase;
    if (scene.frameCues) scene.frameCues = [copyBase, reply, applied, after];
    if (motion.matches) scene.cue.textContent = copyBase;
  }
  scheduleRender();
});
window.addEventListener('resize', () => {
  if (!motion.matches) resize();
});
motion.addEventListener('change', configure);
configure();
