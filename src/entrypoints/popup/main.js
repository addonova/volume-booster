import { SpeakerAnimation } from './anime.js';
import { i18n, runtime, storage, tabs, windows } from '@addonova/browser';

const listenerDisposers = [];

function listen(target, type, handler, options) {
  if (!target) return;
  target.addEventListener(type, handler, options);
  listenerDisposers.push(() => target.removeEventListener(type, handler, options));
}

function listenExtension(event, handler) {
  event.addListener(handler);
  listenerDisposers.push(() => event.removeListener(handler));
}

function cleanupListeners() {
  for (const dispose of listenerDisposers.splice(0)) dispose();
}

const EXT_ID = (() => {
  try {
    return runtime.id || '';
  } catch {
    return '';
  }
})();

const LINKS = {
  options: runtime.getURL('offscreen.html'),
  support: (() => {
    try {
      const m = runtime.getManifest();
      return m && m.homepage_url ? m.homepage_url : '';
    } catch {
      return '';
    }
  })(),
  review: __REVIEW_LINK__.replace('__EXT_ID__', EXT_ID),
  facebook: 'https://www.facebook.com/codehemu/',
  youtube: 'https://www.youtube.com/@CodeHemu',
  twitter: 'https://x.com/CodeHemu',
};

const SETTINGS = [
  { name: 'volume', min: 0, max: 600, default: 100, unit: '%' },
  { name: 'bass', min: -12, max: 12, default: 0, unit: 'dB', icon: runtime.getURL('icons/drum.svg') },
  { name: 'mid', min: -12, max: 12, default: 0, unit: 'dB', icon: runtime.getURL('icons/mic.svg') },
  { name: 'treble', min: -12, max: 12, default: 0, unit: 'dB', icon: runtime.getURL('icons/hi-hat.svg') },
];

const EQ_BANDS_HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const EQ_BAND_LABELS = ['31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
const MODE_BAND_INDEX = { bass: 1, mid: 5, treble: 8 };

const EQ_PRESETS = [
  { id: 'flat', group: 'general', values: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'rock', group: 'music', values: [4, 5, 3, 0, -2, -2, 0, 2, 3, 2] },
  { id: 'pop', group: 'music', values: [1, 2, 3, 1, -1, 0, 2, 3, 2, 1] },
  { id: 'jazz', group: 'music', values: [3, 4, 3, 1, -1, -1, -1, -2, -3, -4] },
  { id: 'classical', group: 'music', values: [2, 2, 1, 0, 0, 0, -1, 1, 2, 2] },
  { id: 'acoustic', group: 'music', values: [2, 3, 2, 0, -2, 0, 2, 3, 3, 2] },
  { id: 'metal', group: 'music', values: [4, 5, 3, -3, -5, -4, 1, 4, 5, 4] },
  { id: 'hiphop', group: 'bass', values: [5, 6, 3, -2, -1, 1, 2, 2, 1, 0] },
  { id: 'edm', group: 'bass', values: [5, 5, 2, -2, -3, -1, 1, 2, 3, 3] },
  { id: 'dance', group: 'bass', values: [4, 5, 2, -1, -2, 0, 1, 2, 3, 3] },
  { id: 'bassboost', group: 'bass', values: [9, 9, 6, 2, 0, -2, -2, -1, -1, -1] },
  { id: 'trebleboost', group: 'bass', values: [-2, -2, -2, -1, -1, 2, 4, 5, 6, 6] },
  { id: 'vocal', group: 'media', values: [-4, -5, -3, -4, -2, 3, 5, 5, 3, 1] },
  { id: 'podcast', group: 'media', values: [-6, -6, -3, -4, -1, 3, 5, 4, 2, -2] },
  { id: 'movie', group: 'media', values: [4, 4, 1, -2, -1, 2, 3, 3, 2, 1] },
  { id: 'gaming', group: 'media', values: [2, 2, 0, -2, -2, 2, 4, 5, 3, 1] },
  { id: 'lofi', group: 'music', values: [3, 4, 3, 1, 0, -1, -2, -3, -4, -5] },
];
const EQ_PRESET_MAP = Object.fromEntries(EQ_PRESETS.map((preset) => [preset.id, preset]));

const POPUP_ID = (() => {
  const raw = new URLSearchParams(window.location.search).get('tabId');
  if (raw == null) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id >= 0 ? id : null;
})();
const DISMISSED_TIPS_KEY = 'dismissedTips';
const MUTE_STATE_KEY = 'volumeMuteState';
const LEGACY_TIP_IDS = {
  'shortcut-alt-shift-v': 'cvifms5exdmqy2g3ar4kzhmxi4zepvvq',
};
const TIPS = [
  {
    id: 'e4p9z2q8w7r3t6y1u5i0o9p8a7s6d4f3',
    priority: 800,
    titleKey: 'tip_eq_presets_title',
    messageKey: 'tip_eq_presets_message',
  },
  {
    id: 'cvifms5exdmqy2g3ar4kzhmxi4zepvvq',
    priority: 750,
    titleKey: 'tip_shortcut_title',
    messageKey: 'tip_shortcut_message',
  },
  {
    id: 'h6s5u6eqgjpxwqasujret4vz2pnkj945',
    priority: 500,
    titleKey: 'tip_keys_title',
    messageKey: 'tip_keys_message',
  },
  {
    id: 'tk7tse8yedvsdyve2dtpzd349hkbnugk',
    priority: 250,
    titleKey: 'tip_arrows_title',
    messageKey: 'tip_arrows_message',
  },
  {
    id: 'eq8m2p4qwd7x1n6b5rc3t9vz0hkls2y',
    priority: 200,
    titleKey: 'tip_eq_title',
    messageKey: 'tip_eq_message',
  },
  {
    id: 'pw3f7j2k9m5n1b8v6cx4z0q8trwly3d',
    priority: 150,
    titleKey: 'tip_popup_title',
    messageKey: 'tip_popup_message',
  },
  {
    id: 'mt6c1v8b4n2x9z7q3l5k0j8hgrwdy4e',
    priority: 100,
    titleKey: 'tip_mute_title',
    messageKey: 'tip_mute_message',
  },
  {
    id: 'rs9k3n7p1m5b2v8c4x6z0l3qtwyhr5f',
    priority: 50,
    titleKey: 'tip_reset_title',
    messageKey: 'tip_reset_message',
  },
  {
    id: 'v3za9vcy6rji3kx3t32wzjdqi7ztqmxw',
    priority: 1,
    titleKey: 'tip_rate_title',
    messageKey: 'tip_rate_message',
  },
];

const $ = (selector) => {
  if (typeof selector !== 'string' || typeof document === 'undefined') return null;
  try {
    const elements = document.querySelectorAll(selector);
    if (elements.length === 0) return null;
    return elements.length === 1 ? elements[0] : elements;
  } catch {
    console.error(`Invalid selector: ${selector}`);
    return null;
  }
};

function asset(path) {
  return runtime.getURL(path.replace(/^\//, ''));
}

async function getStorage(key) {
  const result = await storage.local.get([key]);
  return result ? result[key] : undefined;
}

async function setStorage(key, value) {
  await storage.local.set({ [key]: value });
}

async function getActiveTabId() {
  try {
    const list = await tabs.query({ active: true, currentWindow: true });
    return list && list.length ? list[0].id : null;
  } catch (error) {
    console.error('Error fetching active tab:', error);
    return null;
  }
}

async function getAudibleTabs() {
  try {
    const list = await tabs.query({ audible: true, windowType: 'normal' });
    return list && list.length ? list : [];
  } catch {
    return [];
  }
}

async function getTargetTabId() {
  return POPUP_ID !== null ? POPUP_ID : await getActiveTabId();
}

let speakerAnimation = null;
let oldTabsSignature = '';
let tabListTimer = null;
const backgroundHandlers = new Map();

function sendToBackground(method, data) {
  if (!method) return;
  runtime.sendMessage({
    method,
    data,
    path: 'popup-to-background',
  }).catch(() => {});
}

function backgroundListener(message) {
  if (!message || message.path !== 'background-to-popup') return;
  const callback = backgroundHandlers.get(message.method);
  if (typeof callback === 'function') callback(message.data);
}

function connectBackground() {
  listenExtension(runtime.onMessage, backgroundListener);
}

function receiveFromBackground(method, callback) {
  if (method && typeof callback === 'function') backgroundHandlers.set(method, callback);
}

function muteKey(tabId) {
  return String(tabId);
}

async function readMuteMap() {
  const stored = await getStorage(MUTE_STATE_KEY);
  return stored && typeof stored === 'object' && !Array.isArray(stored) ? { ...stored } : {};
}

function setMuteVisual(muted) {
  const speaker = $('#volume');
  if (!speaker) return;
  speaker.classList.toggle('is-muted', Boolean(muted));
  speaker.setAttribute('aria-pressed', String(Boolean(muted)));
}

function queryVolume(tabId) {
  return new Promise((resolve) => {
    const previous = backgroundHandlers.get('query');
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      backgroundHandlers.set('query', previous);
      resolve(value);
    };
    const timeout = setTimeout(() => finish(null), 500);
    backgroundHandlers.set('query', (data) => {
      if (!data || data.type !== 'volume' || Number(data.tabId) !== Number(tabId)) return;
      finish(Math.round(Number(data.val) || 0));
    });
    sendToBackground('query', { type: 'volume', tabId, popup: POPUP_ID !== null });
  });
}

function sendQuery(type) {
  const tabId = POPUP_ID !== null ? POPUP_ID : getActiveTabId();
  Promise.resolve(tabId).then((resolvedTabId) => {
    sendToBackground('query', {
      type,
      tabId: resolvedTabId,
      popup: POPUP_ID !== null,
    });
  });
}

function updateSliderFill(value) {
  const slider = $('.volume-slider');
  if (!slider) return;
  const min = Number(slider.min || 0);
  const max = Number(slider.max || 600);
  const fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
  slider.style.setProperty('--fill', `${Math.max(0, Math.min(100, fill))}%`);
}

async function setQuery(data) {
  if (!data || !data.type || data.val === undefined) return;
  if (data.tabId != null) {
    const targetTabId = await getTargetTabId();
    if (Number(data.tabId) !== Number(targetTabId)) return;
  }
  if (data.type === 'eq') {
    if (Array.isArray(data.val) && data.val.length === EQ_BANDS_HZ.length) {
      currentEqBands = normalizeEqBands(data.val);
      syncEqBandsPanel();
    }
    return;
  }
  if (Object.prototype.hasOwnProperty.call(MODE_BAND_INDEX, data.type)) {
    currentEqBands[MODE_BAND_INDEX[data.type]] = clampEqBand(data.val);
    syncBandColumnUI(MODE_BAND_INDEX[data.type]);
  }
  const value = Math.round(Number(data.val) || 0);
  if (data.type === 'volume' && speakerAnimation) speakerAnimation.gain(value);
  const boosterMode = await getStorage('boosterMode');
  const activeMode = SETTINGS[boosterMode != undefined ? boosterMode : 0] || SETTINGS[0];
  if (activeMode.name !== data.type) return;
  const slider = $('.volume-slider');
  const current = $('.volume-current-value');
  if (slider) slider.value = value;
  if (current) current.innerText = value;
  updateSliderFill(value);
}

function getTabsSignature(list) {
  return list
    .map((t) => `${t.id}-${t.url}-${t.title}`)
    .sort()
    .join('|');
}

function removeTabList() {
  document.querySelectorAll('a.tab').forEach((element) => {
    element.parentNode?.removeChild(element);
  });
}

function renderTabList(list = []) {
  if (list.length) {
    const signature = getTabsSignature(list);
    if (signature === oldTabsSignature) return;
    oldTabsSignature = signature;
    removeTabList();

    const title = $('.tabs__title');
    if (title) title.textContent = i18n.getMessage('active_tabs');

    list.sort((currentTab, oldTab) => currentTab.id - oldTab.id);

    list.forEach((tab) => {
      const fragment = $('#template-tab').content.cloneNode(true);
      const tabElement = fragment.querySelector('.tab');
      if (!tabElement) return;

      tabElement.dataset.tabId = tab.id;
      if (tab.id === POPUP_ID || tab.active) tabElement.classList.add('is-active');
      const icon = fragment.querySelector('.tab__icon-image');
      if (icon && tab.favIconUrl) icon.src = tab.favIconUrl;

      const tabTitle = fragment.querySelector('.tab__title');
      if (tabTitle) tabTitle.textContent = tab.title;

      if (tab.id === POPUP_ID && $('title')) $('title').textContent = tab.title;

      $('.tabs__list')?.appendChild(document.importNode(fragment, true));
    });

    $('.tabs__list')?.classList.toggle('more', list.length > 2);
  } else {
    removeTabList();
  }
}

async function updateTabList() {
  renderTabList(await getAudibleTabs());
}

function scheduleTabList() {
  if (tabListTimer) clearTimeout(tabListTimer);
  tabListTimer = setTimeout(() => {
    tabListTimer = null;
    void updateTabList();
  }, 500);
}

function closePopup(tabId) {
  if (POPUP_ID !== null && POPUP_ID === Number(tabId)) window.close();
}

function initSize() {
  if (POPUP_ID !== null) return;
  if (document.body && document.documentElement) {
    document.body.style.width = '410px';
    document.documentElement.style.height = 'auto';
  }
}

function initLinks() {
  $('#header-icons')?.setAttribute('href', LINKS.support);
  const helpers = [
    ['.footer-fb', LINKS.facebook],
    ['.footer-yt', LINKS.youtube],
    ['.footer-web', LINKS.twitter],
  ];
  helpers.forEach(([selector, url]) => {
    const element = $(selector);
    if (!element) return;
    const open = () => sendToBackground('url', { url });
    listen(element, 'click', open);
    listen(element, 'keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });
  });
}

async function initButton() {
  const label = $('.popupbtn span');
  if (label) label.textContent = i18n.getMessage(POPUP_ID !== null ? 'close' : 'popup');

  if (POPUP_ID !== null) {
    $('.popupbtn')?.classList.add('is-close');
    const img = $('.popupbtn img');
    if (img) img.src = asset('icons/close.svg');
  }

  const darkMode = await getStorage('darkMode');
  const toggle = $('#toogle');
  if (toggle) toggle.checked = darkMode;
  $('body')?.classList.toggle('dark', Boolean(darkMode));
}

function initCopyright() {
  try {
    const m = runtime.getManifest();
    const name = m && m.name ? m.name : '';
    const version = m && m.version ? m.version : '';
    const text = $('.footer-text');
    if (text) text.innerText = `${name} v.${version}`;
  } catch {
    const text = $('.footer-text');
    if (text) text.innerText = '';
  }
}

function initTranslate() {
  document.querySelectorAll('[data-message]').forEach((element) => {
    const key = element.dataset.message;
    const message = i18n.getMessage(key);
    if (!message) {
      console.error('Missing chrome.i18n message:', key);
      return;
    }
    element.textContent = message;
  });

  document.querySelectorAll('[data-message-aria-label]').forEach((element) => {
    const key = element.getAttribute('data-message-aria-label');
    const message = i18n.getMessage(key);
    if (message) element.setAttribute('aria-label', message);
  });
}

const TIP_ICON_TOKENS = {
  __ARROW_ICONS__: { icons: ['arrow-left.svg', 'arrow-right.svg'], label: 'arrow buttons' },
  __POPUP_ICON__: { icons: ['popup.svg'], label: 'popup button' },
  __RESET_ICON__: { icons: ['reset.svg'], label: 'reset button' },
  __SPEAKER_ICON__: { icons: ['speaker.svg'], label: 'speaker icon' },
  __EQ_ICON__: { icons: ['eq.svg'], label: 'EQ presets button', chipClass: 'notification__chip--eq' },
};

const TIP_MARKUP_PATTERN = /(<strong>|<\/strong>|<a href="__REVIEW_LINK__" target="_blank" rel="noopener noreferrer">|<\/a>|__[A-Z][A-Z0-9_]*__)/g;

function createTipChip(token) {
  const spec = TIP_ICON_TOKENS[token];
  if (!spec) return null;
  const { icons, label, chipClass } = spec;
  const chip = document.createElement('span');
  chip.className = chipClass ? `notification__chip ${chipClass}` : 'notification__chip';
  chip.setAttribute('role', 'img');
  chip.setAttribute('aria-label', label);
  for (const icon of icons) {
    const img = document.createElement('img');
    img.src = asset('icons/' + icon);
    img.alt = '';
    chip.appendChild(img);
  }
  return chip;
}

function renderTipMessage(container, key) {
  const message = i18n.getMessage(key);
  if (!message) return false;
  const fragment = document.createDocumentFragment();
  const stack = [fragment];
  const append = (node) => stack[stack.length - 1].appendChild(node);
  let lastIndex = 0;
  for (const match of message.matchAll(TIP_MARKUP_PATTERN)) {
    if (match.index > lastIndex) {
      append(document.createTextNode(message.slice(lastIndex, match.index)));
    }
    const token = match[0];
    if (token === '</strong>' || token === '</a>') {
      if (stack.length > 1) stack.pop();
    } else if (token === '<strong>') {
      const element = document.createElement('strong');
      append(element);
      stack.push(element);
    } else if (token.startsWith('<a ')) {
      const element = document.createElement('a');
      element.href = LINKS.review || '#';
      element.target = '_blank';
      element.rel = 'noopener noreferrer';
      append(element);
      stack.push(element);
    } else {
      append(createTipChip(token) || document.createTextNode(token));
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < message.length) {
    append(document.createTextNode(message.slice(lastIndex)));
  }
  container.replaceChildren(fragment);
  return true;
}

async function initTip() {
  const notification = $('#tip-notification');
  const closeButton = $('#tip-close');
  const title = $('#tip-title');
  const message = $('#tip-message');
  const description = $('.des');
  if (!notification || !closeButton || !title || !message) return;

  const storedDismissed = await getStorage(DISMISSED_TIPS_KEY);
  const dismissedTips = Array.isArray(storedDismissed) ? [...storedDismissed] : [];
  let migrated = false;
  for (const [legacyId, currentId] of Object.entries(LEGACY_TIP_IDS)) {
    if (dismissedTips.includes(legacyId) && !dismissedTips.includes(currentId)) {
      dismissedTips.push(currentId);
      migrated = true;
    }
  }

  if (migrated) await setStorage(DISMISSED_TIPS_KEY, dismissedTips);

  const eligible = TIPS
    .filter((tip) => !dismissedTips.includes(tip.id))
    .filter((tip) => tip.id !== 'v3za9vcy6rji3kx3t32wzjdqi7ztqmxw' || Boolean(LINKS.review))
    .sort((a, b) => b.priority - a.priority);

  const tip = eligible[0];
  if (!tip) {
    description?.classList.remove('is-hidden');
    return;
  }

  const titleText = i18n.getMessage(tip.titleKey);
  if (!titleText || !renderTipMessage(message, tip.messageKey)) {
    description?.classList.remove('is-hidden');
    return;
  }

  title.textContent = titleText;
  notification.classList.add('is-active');
  description?.classList.add('is-hidden');

  listen(closeButton, 'click', async () => {
    notification.classList.remove('is-active');
    description?.classList.remove('is-hidden');
    const current = await getStorage(DISMISSED_TIPS_KEY);
    const currentTips = Array.isArray(current) ? [...current] : [];
    for (const [legacyId, currentId] of Object.entries(LEGACY_TIP_IDS)) {
      if (currentTips.includes(legacyId) && !currentTips.includes(currentId)) {
        currentTips.push(currentId);
      }
    }
    if (!currentTips.includes(tip.id)) currentTips.push(tip.id);
    await setStorage(DISMISSED_TIPS_KEY, currentTips);
  }, { once: true });
}

function clampEqBand(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(-12, Math.min(12, Math.round(num))) : 0;
}

function normalizeEqBands(values) {
  const source = Array.isArray(values) ? values : [];
  return EQ_BANDS_HZ.map((_, index) => clampEqBand(source[index]));
}

async function getStoredEqBands() {
  const stored = await getStorage('eqBands');
  if (Array.isArray(stored) && stored.length === EQ_BANDS_HZ.length) {
    return normalizeEqBands(stored);
  }
  const legacy = await getStorage('eqValues');
  if (legacy && typeof legacy === 'object') {
    const migrated = EQ_BANDS_HZ.map(() => 0);
    migrated[MODE_BAND_INDEX.bass] = clampEqBand(legacy.bass);
    migrated[MODE_BAND_INDEX.mid] = clampEqBand(legacy.mid);
    migrated[MODE_BAND_INDEX.treble] = clampEqBand(legacy.treble);
    return migrated;
  }
  return EQ_BANDS_HZ.map(() => 0);
}

function formatBandDb(value) {
  return value > 0 ? `+${value}` : String(value);
}

let currentPresetId = 'custom';
let currentEqBands = EQ_BANDS_HZ.map(() => 0);
let eqSendSeq = 0;

const PRESET_ICONS = {
  custom: '<line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.5"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.5"/>',
  flat: '<path d="M3 12h18"/><path d="M7 8V6M12 8V6M17 8V6" opacity="0.45"/>',
  rock: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  pop: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3z"/>',
  jazz: '<path d="M9 18V6l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  classical: '<path d="M12 3c-3 4-4 8-4 11a4 4 0 0 0 8 0c0-3-1-7-4-11z"/><path d="M12 3v18"/>',
  hiphop: '<rect x="3" y="8" width="18" height="11" rx="2"/><path d="M7 8V5h10v3"/><circle cx="8" cy="13.5" r="2"/><circle cx="16" cy="13.5" r="2"/>',
  edm: '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>',
  bassboost: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8c1.5 2 1.5 6 0 8M19 6c2.5 3 2.5 9 0 12"/>',
  trebleboost: '<path d="m5 16 7-7 7 7"/><path d="m5 10 7-7 7 7"/>',
  vocal: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  podcast: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  movie: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  gaming: '<rect x="2.5" y="7" width="19" height="11" rx="5"/><path d="M8 10v4M6 12h4"/><circle cx="15.5" cy="11" r="0.9" fill="currentColor"/><circle cx="17.5" cy="13" r="0.9" fill="currentColor"/>',
  acoustic: '<circle cx="8" cy="16" r="4.5"/><circle cx="8" cy="16" r="1.5"/><path d="m11.5 12.5 8-8M17 4l3 3"/>',
  metal: '<path d="M12 3c4.5 0 8 2.5 8 6 0 4-5 12-8 12S4 13 4 9c0-3.5 3.5-6 8-6z"/>',
  dance: '<circle cx="12" cy="13" r="7"/><path d="M12 3v3M5 13h14M8 7.5c2 1.5 6 1.5 8 0M8 18.5c2-1.5 6-1.5 8 0"/>',
  lofi: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="12" r="2"/><circle cx="15.5" cy="12" r="2"/><path d="M8.5 12h7M7 19v-2M17 19v-2"/>',
};

function presetIconSvg(id) {
  const body = PRESET_ICONS[id] || PRESET_ICONS.custom;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function getPresetLabel(id) {
  const preset = EQ_PRESET_MAP[id];
  return preset
    ? (i18n.getMessage('eq_' + preset.id) || preset.id)
    : (i18n.getMessage('eq_custom') || 'Custom');
}

function renderEqCurve() {
  const lineEl = $('#eq-curve-line');
  const areaEl = $('#eq-curve-area');
  const dotsEl = $('#eq-curve-dots');
  if (!lineEl || !areaEl || !dotsEl) return;
  const points = currentEqBands.map((value, index) => [
    14 + (index * 272) / 9,
    24 - clampEqBand(value) * 1.5,
  ]);
  let path = `M ${points[0][0].toFixed(1)} ${points[0][1].toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    path += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  lineEl.setAttribute('d', path);
  areaEl.setAttribute('d', `${path} L ${points[points.length - 1][0].toFixed(1)} 48 L ${points[0][0].toFixed(1)} 48 Z`);
  const ns = 'http://www.w3.org/2000/svg';
  while (dotsEl.childNodes.length !== points.length) {
    if (dotsEl.childNodes.length > points.length) dotsEl.lastChild.remove();
    else dotsEl.appendChild(document.createElementNS(ns, 'circle'));
  }
  points.forEach(([x, y], i) => {
    const dot = dotsEl.childNodes[i];
    dot.setAttribute('cx', x.toFixed(1));
    dot.setAttribute('cy', y.toFixed(1));
    dot.setAttribute('r', '2.3');
  });
}

function updateBandsStatus() {
  const status = $('#eq-bands-status');
  if (status) status.textContent = getPresetLabel(currentPresetId);
}

function syncBandSliderVisual(slider, value) {
  if (!slider) return;
  slider.style.setProperty('--fill', `${((value + 12) / 24) * 100}%`);
  slider.title = `${slider.getAttribute('aria-label') || ''}: ${formatBandDb(value)} dB`;
}

function syncBandColumnUI(index) {
  const column = document.querySelector(`.eq-band[data-band-index="${index}"]`);
  if (!column) return;
  const slider = column.querySelector('.eq-band__slider');
  const valueText = column.querySelector('.eq-band__value');
  const value = currentEqBands[index];
  if (slider) {
    if (Number(slider.value) !== value) slider.value = String(value);
    syncBandSliderVisual(slider, value);
  }
  if (valueText) valueText.textContent = formatBandDb(value);
}

function syncEqBandsPanel() {
  for (let i = 0; i < EQ_BANDS_HZ.length; i++) syncBandColumnUI(i);
}

function updatePresetUI() {
  const btn = $('#eq-preset-btn');
  if (btn) btn.classList.toggle('is-active', currentPresetId !== 'custom');
  document.querySelectorAll('.eq-preset-tile').forEach((tile) => {
    const selected = tile.dataset.presetId === currentPresetId;
    tile.classList.toggle('is-selected', selected);
    tile.setAttribute('aria-pressed', String(selected));
  });
  renderEqCurve();
  updateBandsStatus();
}

function setCurrentPreset(id) {
  currentPresetId = EQ_PRESET_MAP[id] ? id : 'custom';
  updatePresetUI();
  syncEqBandsPanel();
}

function persistEqState() {
  setStorage('eqPreset', currentPresetId).catch(() => {});
  setStorage('eqBands', [...currentEqBands]).catch(() => {});
}

async function sendCurrentEqBands() {
  const seq = ++eqSendSeq;
  const values = [...currentEqBands];
  const tabId = await getTargetTabId();
  if (seq !== eqSendSeq) return;
  sendToBackground('eq', { values, tabId });
}

async function applyEqPreset(id) {
  const preset = EQ_PRESET_MAP[id];
  currentPresetId = preset ? id : 'custom';
  currentEqBands = preset ? [...preset.values] : normalizeEqBands(currentEqBands);
  updatePresetUI();
  syncEqBandsPanel();
  persistEqState();
  await sendCurrentEqBands();
}

function handleBandInput(index, rawValue) {
  if (!Number.isInteger(index) || index < 0 || index >= EQ_BANDS_HZ.length) return;
  currentEqBands[index] = clampEqBand(rawValue);
  currentPresetId = 'custom';
  updatePresetUI();
  const column = document.querySelector(`.eq-band[data-band-index="${index}"]`);
  const valueText = column?.querySelector('.eq-band__value');
  if (valueText) valueText.textContent = formatBandDb(currentEqBands[index]);
  syncBandSliderVisual(column?.querySelector('.eq-band__slider'), currentEqBands[index]);
  persistEqState();
  void sendCurrentEqBands();
}

async function markCustomPreset() {
  if (currentPresetId !== 'custom') {
    currentPresetId = 'custom';
    updatePresetUI();
    persistEqState();
  } else {
    setStorage('eqBands', [...currentEqBands]).catch(() => {});
  }
}

function createPresetTile(id) {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.className = 'eq-preset-tile';
  tile.dataset.presetId = id;
  tile.setAttribute('aria-pressed', 'false');

  const icon = document.createElement('span');
  icon.className = 'eq-preset-tile__icon';
  const svg = new DOMParser().parseFromString(presetIconSvg(id), 'image/svg+xml').documentElement;
  icon.replaceChildren(document.importNode(svg, true));

  const name = document.createElement('span');
  name.className = 'eq-preset-tile__name';
  name.textContent = getPresetLabel(id);
  name.title = name.textContent;

  tile.append(icon, name);
  return tile;
}

function createBandColumn(index) {
  const column = document.createElement('div');
  column.className = 'eq-band';
  column.dataset.bandIndex = String(index);

  const valueText = document.createElement('span');
  valueText.className = 'eq-band__value';
  valueText.textContent = formatBandDb(currentEqBands[index]);

  const track = document.createElement('div');
  track.className = 'eq-band__track';

  const slider = document.createElement('input');
  slider.type = 'range';
  slider.className = 'eq-band__slider';
  slider.min = '-12';
  slider.max = '12';
  slider.step = '1';
  slider.value = String(currentEqBands[index]);
  slider.setAttribute('aria-label', `${EQ_BANDS_HZ[index]} Hz`);
  syncBandSliderVisual(slider, currentEqBands[index]);
  listen(slider, 'input', (event) => handleBandInput(index, Number(event.currentTarget.value)));
  listen(slider, 'dblclick', () => handleBandInput(index, 0));
  track.appendChild(slider);

  const freqLabel = document.createElement('span');
  freqLabel.className = 'eq-band__freq';
  freqLabel.textContent = EQ_BAND_LABELS[index];

  column.append(valueText, track, freqLabel);
  return column;
}

function setModalTab(tab) {
  const isBands = tab === 'bands';
  const presetsTabBtn = $('#eq-tab-presets');
  const bandsTabBtn = $('#eq-tab-bands');
  const presetGrid = $('#eq-preset-grid');
  const bandsPanel = $('#eq-bands-panel');
  if (!presetsTabBtn || !bandsTabBtn || !presetGrid || !bandsPanel) return;

  presetsTabBtn.classList.toggle('is-active', !isBands);
  presetsTabBtn.setAttribute('aria-selected', String(!isBands));
  bandsTabBtn.classList.toggle('is-active', isBands);
  bandsTabBtn.setAttribute('aria-selected', String(isBands));
  presetGrid.hidden = isBands;
  bandsPanel.hidden = !isBands;
  if (isBands) {
    syncEqBandsPanel();
    sendQuery('eq');
  }
}

function isPresetModalOpen() {
  const modal = $('#eq-preset-modal');
  return Boolean(modal && !modal.hidden);
}

function openPresetModal() {
  const modal = $('#eq-preset-modal');
  const btn = $('#eq-preset-btn');
  if (!modal || !btn) return;
  updatePresetUI();
  syncEqBandsPanel();
  modal.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
  const focusTarget = modal.querySelector('#eq-preset-grid:not([hidden]) .eq-preset-tile.is-selected')
    || modal.querySelector('.eq-modal__tab.is-active');
  focusTarget?.focus();
}

function closePresetModal(restoreFocus) {
  const modal = $('#eq-preset-modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  $('#eq-preset-btn')?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('#eq-preset-btn')?.focus();
}

function initEqCurveTouch() {
  const curve = $('.eq-curve');
  if (!curve) return;

  let activePointerId = null;
  let activeTouchId = null;
  let lastPoint = null;

  function getCurvePoint(source) {
    if (source.clientX == null || source.clientY == null) return null;
    if (typeof curve.createSVGPoint === 'function' && typeof curve.getScreenCTM === 'function') {
      try {
        const ctm = curve.getScreenCTM();
        if (ctm) {
          const point = curve.createSVGPoint();
          point.x = source.clientX;
          point.y = source.clientY;
          const local = point.matrixTransform(ctm.inverse());
          return { x: local.x, y: local.y };
        }
      } catch (error) {
        console.warn('SVG curve transform failed, using bounding box', error);
      }
    }
    const rect = curve.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return null;
    return {
      x: ((source.clientX - rect.left) / rect.width) * 300,
      y: ((source.clientY - rect.top) / rect.height) * 48,
    };
  }

  function getBandIndex(x) {
    const index = Math.round(((x - 14) * 9) / 272);
    return Math.max(0, Math.min(EQ_BANDS_HZ.length - 1, index));
  }

  function applyPoint(point) {
    if (!point) return;
    const endIndex = getBandIndex(point.x);
    const startIndex = lastPoint ? getBandIndex(lastPoint.x) : endIndex;
    const from = Math.min(startIndex, endIndex);
    const to = Math.max(startIndex, endIndex);
    for (let i = from; i <= to; i++) {
      let y = point.y;
      if (lastPoint && endIndex !== startIndex) {
        y = lastPoint.y + ((point.y - lastPoint.y) * (i - startIndex)) / (endIndex - startIndex);
      }
      handleBandInput(i, (24 - y) / 1.5);
      syncBandColumnUI(i);
    }
    lastPoint = point;
  }

  function findTouch(touchList, identifier) {
    if (!touchList) return null;
    for (let i = 0; i < touchList.length; i++) {
      if (touchList[i].identifier === identifier) return touchList[i];
    }
    return null;
  }

  listen(curve, 'pointerdown', (event) => {
    if (activePointerId !== null || activeTouchId !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.isPrimary === false) return;
    activePointerId = event.pointerId;
    lastPoint = null;
    try {
      curve.setPointerCapture(event.pointerId);
    } catch (error) {
      console.warn('Failed to capture pointer on EQ curve', error);
    }
    if (event.cancelable) event.preventDefault();
    applyPoint(getCurvePoint(event));
  });

  listen(curve, 'pointermove', (event) => {
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    if (event.cancelable) event.preventDefault();
    const samples = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : null;
    if (samples && samples.length) {
      samples.forEach((sample) => applyPoint(getCurvePoint(sample)));
    } else {
      applyPoint(getCurvePoint(event));
    }
  });

  const endPointer = (event) => {
    if (activePointerId === null || event.pointerId !== activePointerId) return;
    if (event.type !== 'lostpointercapture') {
      try {
        if (curve.hasPointerCapture && curve.hasPointerCapture(event.pointerId)) {
          curve.releasePointerCapture(event.pointerId);
        }
      } catch (error) {
        console.warn('Failed to release pointer capture on EQ curve', error);
      }
    }
    activePointerId = null;
    lastPoint = null;
  };
  listen(curve, 'pointerup', endPointer);
  listen(curve, 'pointercancel', endPointer);
  listen(curve, 'lostpointercapture', endPointer);

  listen(curve, 'touchstart', (event) => {
    if (event.cancelable) event.preventDefault();
    if (activePointerId !== null || activeTouchId !== null) return;
    const touch = (event.changedTouches && event.changedTouches[0])
      || (event.touches && event.touches[0]);
    if (!touch) return;
    activeTouchId = touch.identifier;
    lastPoint = null;
    applyPoint(getCurvePoint(touch));
  }, { passive: false });

  listen(curve, 'touchmove', (event) => {
    if (event.cancelable) event.preventDefault();
    if (activePointerId !== null || activeTouchId === null) return;
    const touch = findTouch(event.touches, activeTouchId)
      || findTouch(event.changedTouches, activeTouchId);
    if (!touch) return;
    applyPoint(getCurvePoint(touch));
  }, { passive: false });

  const endTouch = (event) => {
    if (activeTouchId === null) return;
    if (findTouch(event.changedTouches, activeTouchId)) {
      activeTouchId = null;
      lastPoint = null;
    }
  };
  listen(curve, 'touchend', endTouch);
  listen(curve, 'touchcancel', endTouch);
}

function initPresetModal() {
  const modal = $('#eq-preset-modal');
  const grid = $('#eq-preset-grid');
  const bandsGrid = $('#eq-bands-grid');
  const flatBtn = $('#eq-bands-flat');
  const btn = $('#eq-preset-btn');
  const closeBtn = $('#eq-preset-close');
  const presetsTabBtn = $('#eq-tab-presets');
  const bandsTabBtn = $('#eq-tab-bands');
  if (!modal || !grid || !bandsGrid || !flatBtn || !btn || !closeBtn || !presetsTabBtn || !bandsTabBtn) return;

  grid.innerHTML = '';
  grid.appendChild(createPresetTile('custom'));
  EQ_PRESETS.forEach((preset) => grid.appendChild(createPresetTile(preset.id)));

  bandsGrid.innerHTML = '';
  EQ_BANDS_HZ.forEach((_, index) => bandsGrid.appendChild(createBandColumn(index)));

  updatePresetUI();
  syncEqBandsPanel();

  listen(presetsTabBtn, 'click', () => setModalTab('presets'));
  listen(bandsTabBtn, 'click', () => setModalTab('bands'));
  listen(flatBtn, 'click', () => void applyEqPreset('flat'));
  initEqCurveTouch();

  listen(btn, 'click', () => {
    if (isPresetModalOpen()) closePresetModal(true);
    else openPresetModal();
  });

  listen(closeBtn, 'click', () => closePresetModal(true));

  listen(modal, 'click', (event) => {
    if (event.target === modal) {
      closePresetModal(true);
      return;
    }
    const tile = event.target.closest('.eq-preset-tile');
    if (!tile || !grid.contains(tile)) return;
    const id = tile.dataset.presetId;
    closePresetModal(true);
    void applyEqPreset(id);
  });

  listen(modal, 'keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusables = Array.from(modal.querySelectorAll('button, input[type="range"]'))
      .filter((element) => element.getClientRects().length > 0);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  listen(document, 'keydown', (event) => {
    if (event.key === 'Escape' && isPresetModalOpen()) {
      event.preventDefault();
      closePresetModal(true);
    }
  });
}

function setMode(mode, initialValue) {
  const value = initialValue !== undefined && initialValue !== null ? initialValue : mode.default;
  const slider = $('.volume-slider');
  if (slider) {
    slider.setAttribute('min', mode.min);
    slider.setAttribute('max', mode.max);
    slider.setAttribute('value', value);
    slider.value = value;
  }
  const current = $('.volume-current-value');
  if (current) current.innerText = value;
  updateSliderFill(value);

  sendQuery(mode.name);
  if (mode.name !== 'volume') sendQuery('volume');

  const min = $('.volume-min');
  if (min) min.innerText = `${mode.min} ${mode.unit}`;
  const max = $('.volume-max');
  if (max) max.innerText = `${mode.name === 'volume' ? '' : '+'}${mode.max} ${mode.unit}`;
  const units = $('.units');
  if (units) units.innerText = ` ${mode.unit}`;
  const name = $('.volume-name');
  if (name) name.innerText = i18n.getMessage(mode.name);

  const others = $('#others');
  if (others) others.style.display = mode.name === 'volume' ? 'none' : 'flex';
  if (mode.name === 'volume') {
    if (speakerAnimation) speakerAnimation.gain(value);
  } else {
    const img = $('#others img');
    if (img) img.src = mode.icon;
  }

  const modeIndex = SETTINGS.indexOf(mode);
  document.querySelectorAll('.mode-dot').forEach((dot, index) => {
    const active = index === modeIndex;
    dot.classList.toggle('is-active', active);
    dot.setAttribute('aria-selected', String(active));
    dot.title = i18n.getMessage(SETTINGS[index].name);
    dot.setAttribute('aria-label', i18n.getMessage(SETTINGS[index].name));
  });
}

async function initBooster() {
  const boosterMode = await getStorage('boosterMode');
  const mode = boosterMode != undefined ? SETTINGS[boosterMode] : SETTINGS[0];
  setMode(mode || SETTINGS[0]);
}

function initTabListClick() {
  listen($('.tabs__list'), 'click', (event) => {
    event.preventDefault();
    const ele = event.target.closest('.tab');
    if (!ele) return;
    const tabId = parseInt(ele.dataset.tabId, 10);
    tabs.update(tabId, { active: true }).then((tab) => {
      if (tab && tab.windowId != null) {
        windows.update(tab.windowId, { focused: true }).catch(() => {});
      }
      if (POPUP_ID === null) closePopup(tabId);
    }).catch(() => {});
  }, false);
}

function initStars() {
  document.querySelectorAll('.star').forEach((element) => {
    listen(element, 'click', (target) => {
      const action = target.currentTarget.getAttribute('data-action');
      if (action === 'support') sendToBackground('url', { url: LINKS.support });
      else if (action === 'review') sendToBackground('url', { url: LINKS.review });
    });
  });
}

function initModeToggle() {
  listen($('#toogle'), 'click', async (event) => {
    const darkMode = event.currentTarget.checked;
    await setStorage('darkMode', darkMode);
    $('body')?.classList.toggle('dark', darkMode);
  });
}

function setVolumeUi(value) {
  const slider = $('.volume-slider');
  const current = $('.volume-current-value');
  if (slider) slider.value = value;
  if (current) current.innerText = value;
  updateSliderFill(value);
  if (speakerAnimation) speakerAnimation.gain(value);
}

let muteTogglePending = false;

function initMute() {
  listen($('#volume'), 'click', async () => {
    if (muteTogglePending) return;
    muteTogglePending = true;
    try {
      const tabId = await getTargetTabId();
      if (tabId == null) return;
      const key = muteKey(tabId);
      const muteMap = await readMuteMap();
      const entry = muteMap[key];
      const boosterMode = await getStorage('boosterMode');
      const isVolumeMode = (boosterMode != undefined ? boosterMode : 0) === 0;

      if (entry && entry.muted) {
        const previousVolume = Math.max(0, Math.min(600, Math.round(Number(entry.previousVolume) || 0)));
        delete muteMap[key];
        await setStorage(MUTE_STATE_KEY, muteMap);
        if (isVolumeMode) setVolumeUi(previousVolume);
        else if (speakerAnimation) speakerAnimation.gain(previousVolume);
        setMuteVisual(false);
        sendToBackground('boost', {
          type: 'volume',
          value: previousVolume,
          tabId,
        });
        return;
      }

      let previousVolume = isVolumeMode
        ? Math.round(Number($('.volume-slider')?.value) || 0)
        : await queryVolume(tabId);
      if (previousVolume == null) {
        previousVolume = Math.round(Number($('.volume-current-value')?.innerText) || 0);
      }
      previousVolume = Math.max(0, Math.min(600, Math.round(previousVolume)));
      if (previousVolume <= 0) previousVolume = SETTINGS[0].default;

      muteMap[key] = { muted: true, previousVolume };
      await setStorage(MUTE_STATE_KEY, muteMap);

      setMuteVisual(true);
      if (isVolumeMode) setVolumeUi(0);
      else if (speakerAnimation) speakerAnimation.gain(0);
      sendToBackground('boost', {
        type: 'volume',
        value: 0,
        tabId,
      });
    } finally {
      muteTogglePending = false;
    }
  });
}

function initPopupButton() {
  listen($('.popupbtn'), 'click', async () => {
    const data = POPUP_ID === null ? { tabId: await getActiveTabId() } : null;
    sendToBackground('popup', data);
    window.close();
  });
}

function initReset() {
  listen($('.resetbtn'), 'click', async () => {
    const boosterMode = await getStorage('boosterMode');
    const mode = SETTINGS[boosterMode != undefined ? boosterMode : 0] || SETTINGS[0];
    const slider = $('.volume-slider');
    if (slider) slider.value = mode.default;
    const current = $('.volume-current-value');
    if (current) current.innerText = mode.default;
    updateSliderFill(mode.default);
    if (mode.name !== 'volume') {
      currentEqBands = EQ_BANDS_HZ.map(() => 0);
      currentPresetId = 'flat';
      persistEqState();
      updatePresetUI();
      syncEqBandsPanel();
    }
    await setStorage(MUTE_STATE_KEY, {});
    setMuteVisual(false);
    sendToBackground('reset');
    const img = $('.resetbtn img');
    if (img) img.style.transform = img.style.transform === '' ? 'rotate(720deg) translateZ(0)' : '';
  });
}

async function applyCurrentModeValue(value) {
  const boosterMode = await getStorage('boosterMode');
  const mode = SETTINGS[boosterMode != undefined ? boosterMode : 0] || SETTINGS[0];
  const min = Number(mode.min);
  const max = Number(mode.max);
  const clamped = Math.max(min, Math.min(max, Number(value)));
  const slider = $('.volume-slider');
  if (slider) slider.value = clamped;
  const current = $('.volume-current-value');
  if (current) current.innerText = clamped;
  updateSliderFill(clamped);
  if (mode.name !== 'volume') {
    const bandIndex = MODE_BAND_INDEX[mode.name];
    currentEqBands[bandIndex] = clampEqBand(clamped);
    currentPresetId = 'custom';
    updatePresetUI();
    syncBandColumnUI(bandIndex);
    await markCustomPreset();
  }
  const tabId = await getTargetTabId();
  if (mode.name === 'volume' && tabId != null) {
    const muteMap = await readMuteMap();
    const key = muteKey(tabId);
    if (muteMap[key]) {
      delete muteMap[key];
      await setStorage(MUTE_STATE_KEY, muteMap);
    }
    setMuteVisual(false);
  }
  sendToBackground('boost', {
    type: mode.name,
    value: clamped,
    tabId,
  });
  if (mode.name === 'volume' && speakerAnimation) speakerAnimation.gain(clamped);
}

function initSlider() {
  listen($('.volume-slider'), 'input', async (event) => {
    await applyCurrentModeValue(Number(event.currentTarget.value));
  });
}

function initKeyboardTips() {
  listen(document, 'keydown', async (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    if (isPresetModalOpen()) return;
    const target = event.target;
    const tag = target && target.tagName ? target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (target && target.isContentEditable)) return;

    if (event.key >= '0' && event.key <= '6') {
      event.preventDefault();
      const boosterMode = await getStorage('boosterMode');
      if ((boosterMode != undefined ? boosterMode : 0) !== 0) {
        await setStorage('boosterMode', 0);
        await initBooster();
      }
      await applyCurrentModeValue(Number(event.key) * 100);
      return;
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
      const slider = $('.volume-slider');
      if (!slider) return;
      event.preventDefault();
      await applyCurrentModeValue(Number(slider.value) + 10);
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
      const slider = $('.volume-slider');
      if (!slider) return;
      event.preventDefault();
      await applyCurrentModeValue(Number(slider.value) - 10);
    }
  });
}

function initArrows() {
  listen($('.left-arrow'), 'click', async () => {
    const boosterMode = await getStorage('boosterMode');
    const mode = boosterMode != undefined ? boosterMode : 0;
    await setStorage('boosterMode', mode === 0 ? 3 : mode - 1);
    await initBooster();
  });

  listen($('.right-arrow'), 'click', async () => {
    const boosterMode = await getStorage('boosterMode');
    const mode = boosterMode != undefined ? boosterMode : 0;
    await setStorage('boosterMode', mode === 3 ? 0 : mode + 1);
    await initBooster();
  });
}

function initModeDots() {
  document.querySelectorAll('.mode-dot').forEach((dot) => {
    listen(dot, 'click', async () => {
      const mode = Number(dot.dataset.mode);
      if (!Number.isInteger(mode) || mode < 0 || mode >= SETTINGS.length) return;
      await setStorage('boosterMode', mode);
      await initBooster();
    });
  });
}

function initDataIcons() {
  document.querySelectorAll('[data-icon]').forEach((image) => {
    image.src = asset('icons/' + image.getAttribute('data-icon'));
  });
}

async function load() {
  speakerAnimation = new SpeakerAnimation('#volume');

  void updateTabList();
  listenExtension(tabs.onUpdated, scheduleTabList);

  initSize();
  initLinks();
  await initButton();
  initCopyright();
  initTranslate();
  initDataIcons();
  currentEqBands = await getStoredEqBands();
  initPresetModal();
  setCurrentPreset(await getStorage('eqPreset'));
  await initTip();
  await initBooster();

  const targetTabId = await getTargetTabId();
  const muteMap = await readMuteMap();
  const muteEntry = targetTabId != null ? muteMap[muteKey(targetTabId)] : null;
  const isMuted = Boolean(muteEntry && muteEntry.muted);
  setMuteVisual(isMuted);
  if (isMuted && speakerAnimation) speakerAnimation.gain(0);
  sendQuery('volume');

  initTabListClick();
  initStars();
  initModeToggle();
  initMute();
  initPopupButton();
  initReset();
  initSlider();
  initArrows();
  initModeDots();
  initKeyboardTips();
}

connectBackground();
receiveFromBackground('query', setQuery);
receiveFromBackground('close', closePopup);

if (document.readyState === 'complete') {
  void load();
} else {
  listen(window, 'load', () => void load(), { once: true });
}
window.addEventListener('pagehide', () => cleanupListeners(), { once: true });
