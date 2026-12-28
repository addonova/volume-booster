import { SpeakerAnimation } from './anime.js';
import { i18n, runtime, storage, tabs, windows } from '@addonova/browser';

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

const EQ_PRESETS = [
  { id: 'flat', group: 'general', bass: 0, mid: 0, treble: 0 },
  { id: 'rock', group: 'music', bass: 5, mid: -2, treble: 4 },
  { id: 'pop', group: 'music', bass: 3, mid: 2, treble: 3 },
  { id: 'jazz', group: 'music', bass: 3, mid: 1, treble: 4 },
  { id: 'classical', group: 'music', bass: 2, mid: 0, treble: 4 },
  { id: 'hiphop', group: 'bass', bass: 8, mid: -2, treble: 2 },
  { id: 'edm', group: 'bass', bass: 9, mid: -1, treble: 6 },
  { id: 'bassboost', group: 'bass', bass: 10, mid: 0, treble: 0 },
  { id: 'trebleboost', group: 'bass', bass: 0, mid: 0, treble: 10 },
  { id: 'vocal', group: 'media', bass: -3, mid: 6, treble: 2 },
  { id: 'podcast', group: 'media', bass: -4, mid: 7, treble: 1 },
  { id: 'movie', group: 'media', bass: 6, mid: -2, treble: 5 },
  { id: 'gaming', group: 'media', bass: 5, mid: 3, treble: 5 },
  { id: 'acoustic', group: 'music', bass: 3, mid: 3, treble: 5 },
  { id: 'metal', group: 'music', bass: 6, mid: -3, treble: 7 },
  { id: 'dance', group: 'music', bass: 8, mid: -1, treble: 6 },
];
const EQ_GROUPS = ['general', 'music', 'bass', 'media'];
const EQ_PRESET_MAP = Object.fromEntries(EQ_PRESETS.map((preset) => [preset.id, preset]));

const POPUP_ID = new URLSearchParams(window.location.search).get('tabId');
const DISMISSED_TIPS_KEY = 'dismissedTips';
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
  return POPUP_ID ? POPUP_ID : await getActiveTabId();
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
  runtime.onMessage.addListener(backgroundListener);
}

function receiveFromBackground(method, callback) {
  if (method && typeof callback === 'function') backgroundHandlers.set(method, callback);
}

function sendQuery(type) {
  const tabId = POPUP_ID ? POPUP_ID : getActiveTabId();
  Promise.resolve(tabId).then((resolvedTabId) => {
    sendToBackground('query', {
      type,
      tabId: resolvedTabId,
      popup: POPUP_ID != null,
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

async function updateStoredEqValue(type, value) {
  if (!['bass', 'mid', 'treble'].includes(type)) return;
  const current = (await getStorage('eqValues')) || { ...EQ_PRESET_MAP.flat };
  await setStorage('eqValues', { ...current, [type]: value });
}

function setQuery(data) {
  if (!data || !data.type || data.val === undefined) return;
  if (['bass', 'mid', 'treble'].includes(data.type)) void updateStoredEqValue(data.type, data.val);
  const value = Number.isInteger(data.val) ? data.val : 0;
  const slider = $('.volume-slider');
  const current = $('.volume-current-value');
  if (slider) slider.value = value;
  if (current) current.innerText = value;
  updateSliderFill(value);
  if (data.type === 'volume' && speakerAnimation) speakerAnimation.gain(value);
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
      if (tab.id == POPUP_ID || tab.active) tabElement.classList.add('is-active');
      const icon = fragment.querySelector('.tab__icon-image');
      if (icon && tab.favIconUrl) icon.src = tab.favIconUrl;

      const tabTitle = fragment.querySelector('.tab__title');
      if (tabTitle) tabTitle.textContent = tab.title;

      if (tab.id == POPUP_ID && $('title')) $('title').textContent = tab.title;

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
  if (POPUP_ID && POPUP_ID == tabId) window.close();
}

function initSize() {
  if (POPUP_ID != null) return;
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
    element.addEventListener('click', open);
    element.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });
  });
}

async function initButton() {
  const label = $('.popupbtn span');
  if (label) label.textContent = i18n.getMessage(POPUP_ID ? 'close' : 'popup');

  if (POPUP_ID) {
    $('.popupbtn')?.classList.add('is-close');
    const img = $('.popupbtn img');
    if (img) img.src = asset('icons/close.svg');
  }

  const darkMode = await getStorage('darkMode');
  const toggle = $('#toogle');
  if (toggle) toggle.checked = darkMode;
  $('body')?.classList.toggle('dark', Boolean(darkMode));
}

function initSecurity() {
  document.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('keydown', (event) => {
    if (event.key === 'F12') {
      event.preventDefault();
    }
    if (
      (event.ctrlKey || event.metaKey) &&
      event.shiftKey &&
      event.key.toLowerCase() === 'i'
    ) {
      event.preventDefault();
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'u') {
      event.preventDefault();
    }
  });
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

function getTipMessage(key) {
  const message = i18n.getMessage(key);
  if (!message) return '';
  let result = message.replace(/__REVIEW_LINK__/g, LINKS.review || '#');
  for (const [token, { icons, label, chipClass }] of Object.entries(TIP_ICON_TOKENS)) {
    const chipClasses = chipClass ? `notification__chip ${chipClass}` : 'notification__chip';
    const markup = icons
      .map((icon) => `<span class="${chipClasses}" role="img" aria-label="${label}"><img src="${asset('icons/' + icon)}" alt=""></span>`)
      .join('');
    result = result.split(token).join(markup);
  }
  return result;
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
  const messageHtml = getTipMessage(tip.messageKey);
  if (!titleText || !messageHtml) {
    description?.classList.remove('is-hidden');
    return;
  }

  title.textContent = titleText;
  message.innerHTML = messageHtml;
  notification.classList.add('is-active');
  description?.classList.add('is-hidden');

  closeButton.addEventListener('click', async () => {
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

async function getStoredEqPreset() {
  const stored = (await getStorage('eqValues')) || {};
  return {
    bass: clampEqValue(stored.bass),
    mid: clampEqValue(stored.mid),
    treble: clampEqValue(stored.treble),
  };
}

function clampEqValue(value) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(-12, Math.min(12, num)) : 0;
}

let currentPresetId = 'custom';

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
};

function presetIconSvg(id) {
  const body = PRESET_ICONS[id] || PRESET_ICONS.custom;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function getPresetLabel(id) {
  const preset = EQ_PRESET_MAP[id];
  return preset
    ? (i18n.getMessage('eq_' + preset.id) || preset.id)
    : (i18n.getMessage('eq_custom') || 'Custom');
}

function updatePresetUI() {
  const btn = $('#eq-preset-btn');
  if (btn) btn.classList.toggle('is-active', currentPresetId !== 'custom');
  document.querySelectorAll('.eq-preset-tile').forEach((tile) => {
    const selected = tile.dataset.presetId === currentPresetId;
    tile.classList.toggle('is-selected', selected);
    tile.setAttribute('aria-pressed', String(selected));
  });
}

function setCurrentPreset(id) {
  currentPresetId = EQ_PRESET_MAP[id] ? id : 'custom';
  updatePresetUI();
}

async function applyEqPreset(id) {
  const preset = EQ_PRESET_MAP[id];
  currentPresetId = preset ? id : 'custom';
  updatePresetUI();
  await setStorage('eqPreset', currentPresetId);
  const values = preset
    ? { bass: preset.bass, mid: preset.mid, treble: preset.treble }
    : await getStoredEqPreset();
  await setStorage('eqValues', values);
  sendToBackground('eq', { preset: values, tabId: await getTargetTabId() });
}

async function markCustomPreset() {
  if (currentPresetId !== 'custom') {
    currentPresetId = 'custom';
    updatePresetUI();
    await setStorage('eqPreset', 'custom');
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
  icon.innerHTML = presetIconSvg(id);

  const name = document.createElement('span');
  name.className = 'eq-preset-tile__name';
  name.textContent = getPresetLabel(id);
  name.title = name.textContent;

  tile.append(icon, name);
  return tile;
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
  modal.hidden = false;
  btn.setAttribute('aria-expanded', 'true');
  const selected = modal.querySelector('.eq-preset-tile.is-selected');
  (selected || modal.querySelector('.eq-modal__close'))?.focus();
}

function closePresetModal(restoreFocus) {
  const modal = $('#eq-preset-modal');
  if (!modal || modal.hidden) return;
  modal.hidden = true;
  $('#eq-preset-btn')?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('#eq-preset-btn')?.focus();
}

function initPresetModal() {
  const modal = $('#eq-preset-modal');
  const grid = $('#eq-preset-grid');
  const btn = $('#eq-preset-btn');
  const closeBtn = $('#eq-preset-close');
  if (!modal || !grid || !btn || !closeBtn) return;

  grid.innerHTML = '';
  grid.appendChild(createPresetTile('custom'));
  EQ_PRESETS.forEach((preset) => grid.appendChild(createPresetTile(preset.id)));
  updatePresetUI();

  btn.addEventListener('click', () => {
    if (isPresetModalOpen()) closePresetModal(true);
    else openPresetModal();
  });

  closeBtn.addEventListener('click', () => closePresetModal(true));

  modal.addEventListener('click', (event) => {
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

  modal.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusables = Array.from(modal.querySelectorAll('button'));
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

  document.addEventListener('keydown', (event) => {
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
  $('.tabs__list')?.addEventListener('click', (event) => {
    event.preventDefault();
    const ele = event.target.closest('.tab');
    if (!ele) return;
    const tabId = parseInt(ele.dataset.tabId, 10);
    tabs.update(tabId, { active: true }).then((tab) => {
      if (tab && tab.windowId != null) {
        windows.update(tab.windowId, { focused: true }).catch(() => {});
      }
      if (POPUP_ID == null) closePopup(tabId);
    }).catch(() => {});
  }, false);
}

function initStars() {
  document.querySelectorAll('.star').forEach((element) => {
    element.addEventListener('click', (target) => {
      const action = target.currentTarget.getAttribute('data-action');
      if (action === 'support') sendToBackground('url', { url: LINKS.support });
      else if (action === 'review') sendToBackground('url', { url: LINKS.review });
    });
  });
}

function initModeToggle() {
  $('#toogle')?.addEventListener('click', async (event) => {
    const darkMode = event.currentTarget.checked;
    await setStorage('darkMode', darkMode);
    $('body')?.classList.toggle('dark', darkMode);
  });
}

function initMute() {
  $('#volume')?.addEventListener('click', async () => {
    if (speakerAnimation) speakerAnimation.gain(0);
    const slider = $('.volume-slider');
    if (slider) slider.value = 0;
    const current = $('.volume-current-value');
    if (current) current.innerText = 0;
    updateSliderFill(0);
    sendToBackground('boost', {
      type: 'volume',
      value: 0,
      tabId: await getTargetTabId(),
    });
  });
}

function initPopupButton() {
  $('.popupbtn')?.addEventListener('click', async () => {
    const data = POPUP_ID == null ? { tabId: await getActiveTabId() } : null;
    sendToBackground('popup', data);
    window.close();
  });
}

function initReset() {
  $('.resetbtn')?.addEventListener('click', async () => {
    const boosterMode = await getStorage('boosterMode');
    const mode = SETTINGS[boosterMode != undefined ? boosterMode : 0] || SETTINGS[0];
    const slider = $('.volume-slider');
    if (slider) slider.value = mode.default;
    const current = $('.volume-current-value');
    if (current) current.innerText = mode.default;
    updateSliderFill(mode.default);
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
    await updateStoredEqValue(mode.name, clamped);
    await markCustomPreset();
  }
  sendToBackground('boost', {
    type: mode.name,
    value: clamped,
    tabId: await getTargetTabId(),
  });
  if (mode.name === 'volume' && speakerAnimation) speakerAnimation.gain(clamped);
}

function initSlider() {
  $('.volume-slider')?.addEventListener('input', async (event) => {
    await applyCurrentModeValue(Number(event.currentTarget.value));
  });
}

function initKeyboardTips() {
  document.addEventListener('keydown', async (event) => {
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
  $('.left-arrow')?.addEventListener('click', async () => {
    const boosterMode = await getStorage('boosterMode');
    const mode = boosterMode != undefined ? boosterMode : 0;
    await setStorage('boosterMode', mode === 0 ? 3 : mode - 1);
    await initBooster();
  });

  $('.right-arrow')?.addEventListener('click', async () => {
    const boosterMode = await getStorage('boosterMode');
    const mode = boosterMode != undefined ? boosterMode : 0;
    await setStorage('boosterMode', mode === 3 ? 0 : mode + 1);
    await initBooster();
  });
}

function initModeDots() {
  document.querySelectorAll('.mode-dot').forEach((dot) => {
    dot.addEventListener('click', async () => {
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
  tabs.onUpdated.addListener(scheduleTabList);

  initSize();
  initLinks();
  await initButton();
  // initSecurity();
  initCopyright();
  initTranslate();
  initDataIcons();
  initPresetModal();
  setCurrentPreset(await getStorage('eqPreset'));
  await initTip();
  await initBooster();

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
  window.addEventListener('load', () => void load(), { once: true });
}
