import { action, management, offscreen, runtime, storage, supports, tabCapture, tabs, windows } from '@addonova/browser';
import { defineBackground } from 'addonova/defines';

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

const POPUP_PATH = runtime.getURL('popup.html');
const DEFAULT_INTERFACE_SIZE = { width: 425, height: 650 };

const streams = new Map();
const popupHandlers = new Map();
const pageHandlers = new Map();
let offscreenCreation = null;

function isAutomated() {
  return typeof navigator !== 'undefined' && navigator.webdriver === true;
}

async function getStorage(key) {
  const result = await storage.local.get([key]);
  return result ? result[key] : undefined;
}

async function setStorage(key, value) {
  await storage.local.set({ [key]: value });
}

async function getInterfaceSize() {
  return (await getStorage('interface.size')) ?? DEFAULT_INTERFACE_SIZE;
}

async function getLastUpdate() {
  return (await getStorage('lastupdate')) ?? 0;
}

async function getInstallType() {
  if (!supports('management.getSelf')) return undefined;
  try {
    const result = await management.getSelf();
    return result && result.installType;
  } catch {
    return undefined;
  }
}

async function openUrl(url, index, active) {
  if (!url) return;
  const properties = {
    url,
    active: active !== undefined ? active : true,
  };
  if (index !== undefined && typeof index === 'number') {
    properties.index = index + 1;
  }
  await tabs.create(properties);
}

async function createInterface(tabId) {
  const win = await windows.getCurrent();
  if (!win) return;
  await setStorage('window.id', win.id);
  const size = await getInterfaceSize();
  const width = size.width;
  const height = size.height;
  const top = size.top || (win.top + Math.round((win.height - height) / 2));
  const left = size.left || (win.left + Math.round((win.width - width) / 2));
  const url = tabId ? POPUP_PATH + '?tabId=' + tabId : POPUP_PATH;
  const created = await windows.create({
    url,
    top,
    left,
    width,
    height,
    type: 'popup',
  });
  if (created && created.id != null) {
    await setStorage('interface.id', created.id);
  }
}

async function openWelcomeTab(reason, previousVersion, installType) {
  if (installType !== 'normal' || isAutomated()) return;
  const manifestVersion = (() => {
    try {
      const m = runtime.getManifest();
      return m && m.version ? m.version : '';
    } catch {
      return '';
    }
  })();
  const previous = previousVersion !== undefined && previousVersion !== manifestVersion;
  const daysSinceUpdate = (Date.now() - Number(await getLastUpdate())) / (24 * 3600 * 1000);
  const shouldOpen = reason === 'install' || (reason === 'update' && previous && parseInt(daysSinceUpdate) > 45);
  if (!shouldOpen) return;
  const [activeTab] = await tabs.query({ active: true, currentWindow: true });
  await openUrl(LINKS.support, activeTab ? activeTab.index : undefined, reason === 'install');
  await setStorage('lastupdate', Date.now());
}

function sendToPopup(method, data) {
  runtime.sendMessage({
    data,
    method,
    path: 'background-to-popup',
  }).catch(() => {});
}

function sendToPage(method, data) {
  runtime.sendMessage({
    method,
    data: data ?? {},
    path: 'background-to-page',
  }).catch(() => {});
}

function dispatch(handlers, method, data) {
  const handler = handlers.get(method);
  if (typeof handler === 'function') {
    handler(data);
  }
}

async function hasOffscreenDocument(url) {
  try {
    const response = await runtime.sendMessage({
      method: 'ping',
      path: 'background-to-page',
    });
    return Boolean(response && response.url === url);
  } catch {
    return false;
  }
}

async function createOffscreenDocument(url) {
  if (offscreenCreation) return offscreenCreation;
  if (!supports('offscreen.createDocument')) return false;
  offscreenCreation = (async () => {
    try {
      await offscreen.createDocument({
        url,
        reasons: [offscreen.Reason.USER_MEDIA],
        justification: 'Recording from tabCapture API',
      });
      for (let i = 0; i < 6; i++) {
        if (await hasOffscreenDocument(url)) return true;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return false;
    } catch {
      return hasOffscreenDocument(url);
    } finally {
      offscreenCreation = null;
    }
  })();
  return offscreenCreation;
}

async function withOffscreen(url, callback) {
  try {
    const ready = (await hasOffscreenDocument(url)) || (await createOffscreenDocument(url));
    callback(ready);
  } catch (e) {
    console.error(e);
    callback(false);
  }
}

async function closeOffscreenDocument(url, callback) {
  try {
    if (!(await hasOffscreenDocument(url))) {
      callback(false);
      return;
    }
    if (!supports('offscreen.closeDocument')) {
      callback(false);
      return;
    }
    await offscreen.closeDocument();
    callback(true);
  } catch (e) {
    console.error(e);
    callback(false);
  }
}

async function getMediaStreamId(tabId, callback) {
  try {
    if (!supports('tabCapture.getMediaStreamId')) return;
    const sid = await tabCapture.getMediaStreamId({
      targetTabId: Number(tabId),
    });
    callback(sid);
  } catch (error) {
    console.error('Failed to get media stream ID for tab', tabId, error);
    callback(null);
  }
}

function registerFullscreenSync() {
  try {
    if (!supports('tabCapture.onStatusChanged')) return;
    tabCapture.onStatusChanged.addListener(async (info) => {
      if (!info || info.status !== 'active' || !info.tabId) return;
      try {
        const win = await windows.getCurrent();
        if (!win) return;
        const windowId = win.id;
        if (info.fullscreen == 1) {
          if (win.state !== 'fullscreen') {
            try {
              await storage.local.set({ windowState: win.state });
            } catch (error) {
              console.error('Failed to save window state', error);
            }
          }
          windows.update(windowId, { state: 'fullscreen' }).catch(() => {});
        } else {
          const ws = await storage.local.get('windowState').catch(() => ({}));
          const windowState = ws ? ws.windowState : undefined;
          if (windowState != null) {
            windows.update(windowId, { state: windowState }).catch(() => {});
            await storage.local.remove('windowState').catch(() => {});
          }
        }
      } catch (error) {
        console.error('Fullscreen sync failed', error);
      }
    });
  } catch (e) {
    console.error(e);
  }
}

function setBadge(data) {
  const tabId = Number(data.tabId);
  if (Number.isInteger(tabId)) {
    action.setBadgeText({
      text: String(Number(data.value)),
      tabId,
    }).catch(() => {});
  }
}

function resetStreams() {
  closeOffscreenDocument(LINKS.options, async () => {
    for (const [id] of streams) {
      const tabId = Number(id);
      try {
        const tab = await tabs.get(tabId);
        if (tab && !tab.discarded) {
          action.setBadgeText({ text: '', tabId }).catch(() => {});
        }
      } catch (error) {
        console.error('Failed to get tab', tabId, error);
      }
      console.log('delete stream Id: ' + id);
      streams.delete(id);
    }
  });
}

function normalizeTabId(value) {
  const tabId = Number(value);
  return Number.isInteger(tabId) && tabId >= 0 ? tabId : null;
}

function boost(data) {
  const tabId = data ? normalizeTabId(data.tabId) : null;
  if (tabId === null) return;
  withOffscreen(LINKS.options, () => {
    if (streams.has(tabId)) {
      sendToPage('boost', { ...data, tabId, streamId: streams.get(tabId) });
    } else {
      getMediaStreamId(tabId, (sid) => {
        if (sid) streams.set(tabId, sid);
        sendToPage('boost', { ...data, tabId, streamId: sid });
      });
    }
  });
}

function applyEq(data) {
  const tabId = data ? normalizeTabId(data.tabId) : null;
  if (tabId === null || !Array.isArray(data.values) || data.values.length !== 10) return;
  withOffscreen(LINKS.options, () => {
    if (streams.has(tabId)) {
      sendToPage('eq', { ...data, tabId, streamId: streams.get(tabId) });
    } else {
      getMediaStreamId(tabId, (sid) => {
        if (sid) streams.set(tabId, sid);
        sendToPage('eq', { ...data, tabId, streamId: sid });
      });
    }
  });
}

function handlePopupQuery(data) {
  if (data && data.tabId != null) {
    const tabId = normalizeTabId(data.tabId);
    if (tabId !== null) sendToPage('query', { ...data, tabId });
  }
  if (!data || !data.popup) {
    const tabId = data && data.tabId != null ? normalizeTabId(data.tabId) : null;
    sendToPopup('close', tabId === null ? undefined : tabId);
  }
}

function handlePageQuery(data) {
  sendToPopup('query', data);
}

export default defineBackground(() => {
  storage.local.remove('fullScreen').catch(() => {});
  popupHandlers.set('reset', resetStreams);
  popupHandlers.set('url', (data) => {
    if (data && data.url) void openUrl(data.url).catch(() => {});
  });
  popupHandlers.set('popup', (data) => {
    if (data && data.tabId) void createInterface(data.tabId).catch(() => {});
  });
  popupHandlers.set('query', handlePopupQuery);
  popupHandlers.set('boost', boost);
  popupHandlers.set('eq', applyEq);
  pageHandlers.set('query', handlePageQuery);
  pageHandlers.set('badge', setBadge);
  pageHandlers.set('capture-failed', (data) => {
    const tabId = data ? normalizeTabId(data.tabId) : null;
    if (tabId !== null) streams.delete(tabId);
  });

  tabs.onRemoved.addListener((tabId) => {
    const id = normalizeTabId(tabId);
    if (id === null) return;
    sendToPopup('close', id);
    if (streams.has(id)) {
      sendToPage('remove', id);
      streams.delete(id);
    }
  });

  runtime.onMessage.addListener((request, sender) => {
    if (request) {
      if (request.path === 'popup-to-background') {
        dispatch(popupHandlers, request.method, request.data);
      }
      if (request.path === 'page-to-background') {
        const data = request.data || {};
        if (sender) {
          data.frameId = sender.frameId;
          if (sender.tab) {
            if (data.tabId === undefined) data.tabId = sender.tab.id;
            if (data.title === undefined) data.title = sender.tab.title ? sender.tab.title : '';
            if (data.top === undefined) data.top = sender.tab.url ? sender.tab.url : (sender.url ? sender.url : '');
          }
        }
        dispatch(pageHandlers, request.method, data);
      }
    }
    return true;
  });

  runtime.onInstalled.addListener((details) => {
    void (async () => {
      const installType = await getInstallType();
      try {
        await openWelcomeTab(details.reason, details.previousVersion, installType);
      } catch (error) {
        console.error('Volume Booster welcome tab failed', error);
      }
    })();
  });

  if (!isAutomated()) {
    try {
      void runtime.setUninstallURL(LINKS.support).catch(() => {});
    } catch (error) {
      console.error('Failed to set uninstall URL', error);
    }
  }

  registerFullscreenSync();
});
