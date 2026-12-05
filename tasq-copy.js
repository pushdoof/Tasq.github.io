import { firebaseConfig } from './tasq-firebase-config.js';
import { currentViewer } from './tasq-web-auth.js';

const page = document.body.dataset.sitePage;
const bindings = new Map();
const copyUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/default/documents/websiteCopy/published`;
const maxTextLength = 2000;
let editorButton;
let viewerRevision = 0;
let copyRevision = 0;

function register(original, scope, apply) {
  const text = original.trim();
  if (!/[\p{L}\p{N}]/u.test(text)) return;
  const key = `${scope}:${text}`;
  if (!bindings.has(key)) bindings.set(key, { text, scope, apply: [] });
  const leading = original.match(/^\s*/)[0];
  const trailing = original.match(/\s*$/)[0];
  bindings.get(key).apply.push(value => apply(leading + value + trailing));
}

function collectCopy() {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const parent = node.parentElement;
    if (parent.closest('script, style, noscript, .scene-cue, [data-account-link], #account-status, #account-identity')) continue;
    const shared = parent.closest('.banner, .site-rail, .site-drawer, .site-footer');
    const textNode = node;
    register(textNode.nodeValue, shared ? 'shared' : page, value => { textNode.nodeValue = value; });
  }
  for (const cue of document.querySelectorAll('.scene-cue')) {
    for (const key of ['copyBase', 'after', 'reply', 'applied']) {
      if (cue.dataset[key]) register(cue.dataset[key], page, value => { cue.dataset[key] = value; });
    }
  }
}

async function loadPublished() {
  const response = await fetch(copyUrl, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (response.status === 404) return { copy: {}, revision: null };
  if (!response.ok) throw new Error('Website copy couldn’t be read');
  const data = await response.json();
  const copy = JSON.parse(data.fields?.text?.stringValue);
  if (!copy || typeof copy !== 'object' || Array.isArray(copy) || !data.updateTime) {
    throw new Error('Website copy could not be loaded');
  }
  return { copy, revision: data.updateTime };
}

async function savePublished(copy, revision, idToken) {
  const text = JSON.stringify(copy);
  if (text.length > 150000) throw new Error('The saved text is too large.');
  const url = new URL(copyUrl);
  if (revision) url.searchParams.set('currentDocument.updateTime', revision);
  else url.searchParams.set('currentDocument.exists', 'false');
  const response = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ fields: { text: { stringValue: text } } }),
    credentials: 'omit',
    signal: AbortSignal.timeout(15000),
  });
  const result = await response.json();
  if (['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED', 'NOT_FOUND'].includes(result.error?.status)) {
    throw new Error('Another edit was published first. Close the editor and open it again to get the latest text.');
  }
  if (!response.ok || !result.updateTime) throw new Error('Tasq couldn’t publish your edits. Try again.');
  return { copy, revision: result.updateTime };
}

function applyPublished(copy) {
  for (const [key, binding] of bindings) {
    const value = Object.hasOwn(copy, key) && typeof copy[key] === 'string' ? copy[key] : binding.text;
    for (const apply of binding.apply) apply(value);
  }
  document.dispatchEvent(new Event('tasq-copy-updated'));
}

function showEditor() {
  const previous = document.activeElement;
  const dialog = document.createElement('dialog');
  dialog.className = 'copy-editor';
  dialog.setAttribute('aria-label', 'Website text editor');
  dialog.innerHTML = `
    <form>
      <header><h2>Edit page text</h2><button type="button" class="account-text-button" data-close>Close</button></header>
      <p>Page text applies here. Shared text applies everywhere it appears.</p>
      <p class="account-status" role="status">Loading published text…</p>
      <div data-fields hidden>
        <label>Find text <input type="search" placeholder="Search this page’s text"></label>
        <fieldset><legend>This page</legend></fieldset>
        <fieldset><legend>Shared menus and footer</legend></fieldset>
      </div>
      <footer><button type="submit" class="ink-button" disabled>Publish text</button></footer>
    </form>`;
  const form = dialog.querySelector('form');
  const search = dialog.querySelector('input');
  const status = dialog.querySelector('[role="status"]');
  const publish = dialog.querySelector('[type="submit"]');
  const [pageFields, sharedFields] = dialog.querySelectorAll('fieldset');
  const fields = [];
  let snapshot;

  function tell(message, error = false) {
    status.textContent = message;
    status.toggleAttribute('data-error', error);
  }

  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (previous?.isConnected) previous.focus({ preventScroll: true });
  }, { once: true });
  search.addEventListener('input', () => {
    const query = search.value.trim().toLowerCase();
    for (const field of fields) field.label.hidden = !`${field.original} ${field.input.value}`.toLowerCase().includes(query);
  });
  document.body.append(dialog);
  dialog.showModal();
  loadPublished().then((result) => {
    snapshot = result;
    for (const [key, binding] of bindings) {
      const label = document.createElement('label');
      const caption = document.createElement('span');
      caption.textContent = binding.text;
      const input = document.createElement('textarea');
      input.rows = binding.text.length > 75 ? 3 : 1;
      input.maxLength = maxTextLength;
      const saved = Object.hasOwn(snapshot.copy, key) ? snapshot.copy[key] : null;
      input.value = typeof saved === 'string' ? saved : binding.text;
      label.append(caption, input);
      (binding.scope === 'shared' ? sharedFields : pageFields).append(label);
      fields.push({ key, label, input, initial: input.value, original: binding.text });
    }
    dialog.querySelector('[data-fields]').hidden = false;
    tell('');
    publish.disabled = false;
  }).catch(() => tell('Tasq couldn’t load the published text. Close the editor and try again.', true));

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!snapshot || publish.disabled) return;
    const changed = fields.filter(field => field.input.value.trim() !== field.initial);
    if (!changed.length) {
      tell('There are no edits to publish.');
      return;
    }
    if (changed.some(field => !field.input.value.trim() || field.input.value.trim().length > maxTextLength)) {
      tell('Keep each edited field between 1 and 2,000 characters.', true);
      return;
    }
    const next = { ...snapshot.copy };
    for (const field of changed) {
      const value = field.input.value.trim();
      if (value === field.original) delete next[field.key];
      else next[field.key] = value;
    }
    publish.disabled = true;
    tell('Publishing…');
    try {
      const viewer = await currentViewer({ fresh: true });
      if (!viewer?.canEdit) throw new Error('Sign in with your editor account to publish.');
      snapshot = await savePublished(next, snapshot.revision, viewer.idToken);
      copyRevision++;
      applyPublished(snapshot.copy);
      for (const field of changed) field.initial = field.input.value.trim();
      tell('Published. Visitors will see your edits.');
    } catch (error) {
      tell(error.message || 'Tasq couldn’t publish your edits.', true);
    } finally {
      publish.disabled = false;
    }
  });
}

function updateViewer({ signedIn, canEdit }) {
  for (const link of document.querySelectorAll('[data-account-link]')) {
    link.textContent = signedIn || page === 'account' ? 'Tasq account' : 'Sign in';
  }
  if (canEdit && !editorButton) {
    editorButton = document.createElement('button');
    editorButton.type = 'button';
    editorButton.className = 'copy-editor-trigger';
    editorButton.textContent = 'Edit page text';
    editorButton.addEventListener('click', showEditor);
    document.body.append(editorButton);
  }
  if (editorButton) editorButton.hidden = !canEdit;
}

collectCopy();
loadPublished().then((result) => {
  if (!copyRevision) applyPublished(result.copy);
}).catch(() => {});
document.addEventListener('tasq-viewer', (event) => {
  viewerRevision++;
  updateViewer(event.detail);
});
const startRevision = viewerRevision;
currentViewer().then((viewer) => {
  if (startRevision === viewerRevision) updateViewer({ signedIn: Boolean(viewer), canEdit: Boolean(viewer?.canEdit) });
}).catch(() => {});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
