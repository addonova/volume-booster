import { runtime } from '@addonova/browser';

const handlers = new Map();
const audioStates = new Map();

function stateKey(tabId) {
  return String(tabId);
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

async function createContext(data) {
  if (!data || data.tabId == null || !data.streamId) return;
  const key = stateKey(data.tabId);
  if (audioStates.has(key)) return;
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

    const bass = audioCtx.createBiquadFilter();
    bass.type = 'lowshelf';
    bass.frequency.value = 200;
    bass.gain.value = 0;

    const mid = audioCtx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = 1000;
    mid.Q.value = 1;
    mid.gain.value = 0;

    const treble = audioCtx.createBiquadFilter();
    treble.type = 'highshelf';
    treble.frequency.value = 3000;
    treble.gain.value = 0;

    const gain = audioCtx.createGain();
    gain.gain.value = 1.0;

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -24;
    compressor.knee.value = 30;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.25;

    source.connect(bass);
    bass.connect(mid);
    mid.connect(treble);
    treble.connect(gain);
    gain.connect(compressor);
    compressor.connect(audioCtx.destination);

    audioStates.set(key, {
      stream,
      audioContext: audioCtx,
      gainNode: gain,
      bassNode: bass,
      midNode: mid,
      trebleNode: treble,
      compressorNode: compressor,
    });
  } catch (error) {
    console.error('Error capturing tab:', error);
    audioStates.delete(key);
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
      return state ? state.bassNode.gain.value : 0;
    case 'mid':
      return state ? state.midNode.gain.value : 0;
    case 'treble':
      return state ? state.trebleNode.gain.value : 0;
    default:
      return false;
  }
}

function handleQuery(data) {
  if (!data || data.type === undefined || data.tabId === undefined) return;
  sendToBackground('query', {
    type: data.type,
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
  const state = audioStates.get(stateKey(data.tabId));
  if (!state) {
    await createContext(data);
    return;
  }
  sendToBackground('badge', data);
  switch (data.type) {
    case 'volume':
      state.gainNode.gain.value = data.value / 100;
      break;
    case 'bass':
      state.bassNode.gain.value = data.value;
      break;
    case 'mid':
      state.midNode.gain.value = data.value;
      break;
    case 'treble':
      state.trebleNode.gain.value = data.value;
      break;
  }
}

runtime.onMessage.addListener(backgroundListener);
receiveFromBackground('remove', removeContext);
receiveFromBackground('query', handleQuery);
receiveFromBackground('boost', handleBoost);
