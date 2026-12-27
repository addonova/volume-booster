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

const POPUP_ID = new URLSearchParams(window.location.search).get('tabId');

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

function setQuery(data) {
  if (!data || !data.type || !data.val) return;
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
    if (message) element.textContent = message;
    else console.error('Missing chrome.i18n message:', key);
  });
}

function setMode(mode) {
  const slider = $('.volume-slider');
  if (slider) {
    slider.setAttribute('min', mode.min);
    slider.setAttribute('max', mode.max);
    slider.setAttribute('value', mode.default);
    slider.value = mode.default;
  }
  const current = $('.volume-current-value');
  if (current) current.innerText = mode.default;
  updateSliderFill(mode.default);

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
    if (speakerAnimation) speakerAnimation.gain(mode.default);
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

function initSlider() {
  $('.volume-slider')?.addEventListener('input', async (event) => {
    const value = Number(event.currentTarget.value);
    const current = $('.volume-current-value');
    if (current) current.innerText = value;
    updateSliderFill(value);
    const boosterMode = await getStorage('boosterMode');
    const mode = SETTINGS[boosterMode != undefined ? boosterMode : 0] || SETTINGS[0];
    sendToBackground('boost', {
      type: mode.name,
      value,
      tabId: await getTargetTabId(),
    });
    if (mode.name === 'volume' && speakerAnimation) speakerAnimation.gain(value);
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
  initSecurity();
  initCopyright();
  initTranslate();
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
}

connectBackground();
receiveFromBackground('query', setQuery);
receiveFromBackground('close', closePopup);
initDataIcons();

if (document.readyState === 'complete') {
  void load();
} else {
  window.addEventListener('load', () => void load(), { once: true });
}
