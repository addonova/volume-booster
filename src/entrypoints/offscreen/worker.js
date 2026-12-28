import { runtime } from '@addonova/browser';

const handlers = new Map();
const audioStates = new Map();
const MIN_GAIN_DB = -12;
const MAX_GAIN_DB = 12;
const EQ_BANDS_HZ = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const MODE_BAND_INDEX = { bass: 1, mid: 5, treble: 8 };
const pendingEqByTab = new Map();

function stateKey(tabId) {
  return String(tabId);
}

function clampGainDb(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(MIN_GAIN_DB, Math.min(MAX_GAIN_DB, num));
}

function normalizeEq(values) {
  if (!Array.isArray(values) || values.length !== EQ_BANDS_HZ.length) return null;
  return values.map((value) => Math.round(clampGainDb(value)));
}

function sendToBackground(method, data) {
  if (!method) return;
  runtime.sendMessage({
    method,
    data,
    path: 'page-to-background',
  }).catch(() => undefined);
}

function backgroundListener(request, sender, sendResponse) {
  if (!request || request.path !== 'background-to-page') return;
  if (request.method === 'ping') {
    sendResponse({ url: location.href });
    return;
  }
  const handler = handlers.get(request.method);
  if (typeof handler === 'function') handler(request.data);
}

function receiveFromBackground(method, callback) {
  if (method && typeof callback === 'function') handlers.set(method, callback);
}

function applyEqValues(state, eq) {
  const bands = normalizeEq(eq);
  if (!bands) return;
  const now = state.audioContext.currentTime;
  bands.forEach((value, index) => {
    state.filters[index].gain.setTargetAtTime(value, now, 0.02);
  });
  state.eq = bands;
}

async function createContext(data) {
  if (!data || data.tabId == null || !data.streamId) return null;
  const key = stateKey(data.tabId);
  if (audioStates.has(key)) return audioStates.get(key);
  audioStates.set(key, null);
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: data.streamId,
        },
      },
      video: false,
    });
    const audioCtx = new window.AudioContext();
    const source = audioCtx.createMediaStreamSource(stream);

    const filters = EQ_BANDS_HZ.map((freq, index) => {
      const filter = audioCtx.createBiquadFilter();
      filter.type = index === 0 ? 'lowshelf' : index === EQ_BANDS_HZ.length - 1 ? 'highshelf' : 'peaking';
      filter.frequency.value = freq;
      if (filter.type === 'peaking') filter.Q.value = 1.4;
      filter.gain.value = 0;
      return filter;
    });

    const gain = audioCtx.createGain();
    gain.gain.value = 1.0;

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 30;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;

    source.connect(filters[0]);
    for (let i = 0; i < filters.length - 1; i++) {
      filters[i].connect(filters[i + 1]);
    }
    filters[filters.length - 1].connect(gain);
    gain.connect(compressor);
    compressor.connect(audioCtx.destination);

    const initialEq = pendingEqByTab.get(key) || EQ_BANDS_HZ.map(() => 0);
    const state = {
      stream,
      audioContext: audioCtx,
      gainNode: gain,
      filters,
      eq: [...initialEq],
      compressorNode: compressor,
    };
    audioStates.set(key, state);
    applyEqValues(state, initialEq);
    return state;
  } catch (error) {
    console.error('Error capturing tab:', error);
    audioStates.delete(key);
    sendToBackground('capture-failed', { tabId: data.tabId });
    return null;
  }
}

function removeContext(tabId) {
  const key = stateKey(tabId);
  const state = audioStates.get(key);
  if (state == null) return;
  state.stream?.getTracks().forEach((track) => track.stop());
  state.audioContext?.close();
  audioStates.delete(key);
}

function getQueryValue(tabId, type) {
  const state = audioStates.get(stateKey(tabId));
  switch (type) {
    case 'volume': {
      const val = state ? state.gainNode.gain.value : 1;
      return Math.round(100 * Number(val));
    }
    case 'bass':
    case 'mid':
    case 'treble': {
      const idx = MODE_BAND_INDEX[type];
      if (state) return state.eq[idx];
      const pending = pendingEqByTab.get(stateKey(tabId));
      return pending ? pending[idx] : 0;
    }
    case 'eq':
      if (state) return [...state.eq];
      return pendingEqByTab.get(stateKey(tabId)) || EQ_BANDS_HZ.map(() => 0);
    default:
      return false;
  }
}

function handleQuery(data) {
  if (!data || data.type === undefined || data.tabId === undefined) return;
  sendToBackground('query', {
    type: data.type,
    tabId: data.tabId,
    val: getQueryValue(data.tabId, data.type),
  });
}

async function handleBoost(data) {
  if (
    !data ||
    data.tabId === undefined ||
    data.value === undefined ||
    data.type === undefined
  ) {
    return;
  }
  let state = audioStates.get(stateKey(data.tabId));
  if (!state) {
    state = await createContext(data);
    if (!state) return;
  }
  sendToBackground('badge', data);
  if (data.type === 'volume') {
    state.gainNode.gain.value = Number(data.value) / 100;
    return;
  }
  if (Object.prototype.hasOwnProperty.call(MODE_BAND_INDEX, data.type)) {
    const idx = MODE_BAND_INDEX[data.type];
    const value = Math.round(clampGainDb(data.value));
    state.filters[idx].gain.setTargetAtTime(value, state.audioContext.currentTime, 0.02);
    state.eq[idx] = value;
    pendingEqByTab.set(stateKey(data.tabId), [...state.eq]);
  }
}

async function handleEq(data) {
  if (!data || data.tabId === undefined) return;
  const eq = normalizeEq(data.values);
  if (!eq) return;
  pendingEqByTab.set(stateKey(data.tabId), eq);
  let state = audioStates.get(stateKey(data.tabId));
  if (!state) {
    if (!data.streamId) return;
    state = await createContext(data);
    if (!state) return;
  }
  applyEqValues(state, eq);
}

runtime.onMessage.addListener(backgroundListener);
receiveFromBackground('remove', removeContext);
receiveFromBackground('query', handleQuery);
receiveFromBackground('boost', handleBoost);
receiveFromBackground('eq', handleEq);
