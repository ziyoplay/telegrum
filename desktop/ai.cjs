const fs = require('fs');
const path = require('path');

const PROVIDERS = {
  openai: { baseUrl: 'https://api.openai.com/v1' },
  anthropic: { baseUrl: 'https://api.anthropic.com/v1' },
  gemini: { baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  groq: { baseUrl: 'https://api.groq.com/openai/v1' },
  openrouter: { baseUrl: 'https://openrouter.ai/api/v1' },
  ollama: { baseUrl: 'http://localhost:11434/v1', isKeyless: true },
  custom: { isKeyless: true },
};
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const ANTHROPIC_VERSION = '2026-10-21';
const ANTHROPIC_MAX_TOKENS = 16000;
const NOT_CHAT_MODEL = /embed|tts|whisper|dall-e|image|audio|moderation|realtime|transcribe|sora|guard/i;
const TIMEOUT = 120000;
const MAX_ERROR_LENGTH = 300;
const MAX_INPUT_LENGTH = 400000;

/** Returns the address without the slash at the end. A key must not travel unencrypted, except to this computer */
function parseBaseUrl(value) {
  try {
    const url = new URL(String(value).trim());
    const isAllowed = url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname));
    if (!isAllowed || url.username || url.password || url.search || url.hash) return undefined;
    return url.href.replace(/\/+$/, '');
  } catch {
    return undefined;
  }
}

function createAi({ file, safeStorage, fetch }) {
  let settings = readSettings();

  function readSettings() {
    try {
      const {
        provider, baseUrl, model, encryptedKey,
      } = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!Object.hasOwn(PROVIDERS, provider) || !parseBaseUrl(baseUrl)) return undefined;
      return {
        provider, baseUrl: parseBaseUrl(baseUrl), model, encryptedKey,
      };
    } catch {
      return undefined;
    }
  }

  function writeSettings(next) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(next), { mode: 0o600 });
    fs.renameSync(`${file}.tmp`, file);
    settings = next;
  }

  /** What the page may know. The key itself never leaves this process */
  function getSettings() {
    if (!settings) return undefined;
    const { provider, baseUrl, model, encryptedKey } = settings;
    return {
      provider, baseUrl, model, host: new URL(baseUrl).host, hasKey: Boolean(encryptedKey),
    };
  }

  function save({ provider, baseUrl, key, model } = {}) {
    if (!Object.hasOwn(PROVIDERS, provider)) return { error: 'address' };
    const url = parseBaseUrl(PROVIDERS[provider].baseUrl || baseUrl);
    if (!url) return { error: 'address' };

    // Another address would receive the key that was given for the previous one
    const isSameAddress = settings?.provider === provider && settings.baseUrl === url;
    let encryptedKey = isSameAddress ? settings.encryptedKey : undefined;
    const newKey = typeof key === 'string' ? key.trim() : '';
    if (newKey) {
      if (/[^\x21-\x7e]/.test(newKey)) return { error: 'auth' };
      if (!safeStorage.isEncryptionAvailable()) return { error: 'storage' };
      encryptedKey = safeStorage.encryptString(newKey).toString('base64');
    }
    if (!encryptedKey && !PROVIDERS[provider].isKeyless) return { error: 'auth' };

    writeSettings({
      provider,
      baseUrl: url,
      model: typeof model === 'string' ? model : (isSameAddress ? settings.model : undefined),
      encryptedKey,
    });
    return { settings: getSettings() };
  }

  function reset() {
    fs.rmSync(file, { force: true });
    settings = undefined;
  }

  function buildHeaders() {
    let key;
    if (settings.encryptedKey) key = safeStorage.decryptString(Buffer.from(settings.encryptedKey, 'base64'));
    const headers = { 'content-type': 'application/json' };
    if (settings.provider === 'anthropic') {
      return { ...headers, 'x-api-key': key, 'anthropic-version': ANTHROPIC_VERSION };
    }
    return key ? { ...headers, authorization: `Bearer ${key}` } : headers;
  }

  async function request(endpoint, body) {
    if (!settings) return { error: 'settings' };

    let headers;
    try {
      headers = buildHeaders();
    } catch {
      // The key was encrypted by another Windows account
      return { error: 'auth' };
    }

    try {
      const response = await fetch(`${settings.baseUrl}${endpoint}`, {
        method: body ? 'POST' : 'GET',
        headers,
        body: body && JSON.stringify(body),
        // The key must not follow a redirect to another address
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT),
      });
      const data = await response.json().catch(() => undefined);
      if (response.ok && data) return { data };

      const message = data?.error?.message || data?.message;
      return {
        error: response.status === 401 || response.status === 403 ? 'auth'
          : response.status === 429 ? 'limit' : 'provider',
        message: typeof message === 'string' ? message.slice(0, MAX_ERROR_LENGTH) : `HTTP ${response.status}`,
      };
    } catch {
      return { error: 'network' };
    }
  }

  async function fetchModels() {
    const { data, error, message } = await request(
      settings?.provider === 'anthropic' ? '/models?limit=1000' : '/models',
    );
    if (error) return { error, message };
    const models = (Array.isArray(data.data) ? data.data : [])
      .map(({ id }) => String(id).replace(/^models\//, ''))
      .filter((id) => !NOT_CHAT_MODEL.test(id));
    return { models: [...new Set(models)] };
  }

  async function complete({ system, text } = {}) {
    if (typeof system !== 'string' || typeof text !== 'string' || system.length + text.length > MAX_INPUT_LENGTH) {
      return { error: 'provider' };
    }
    if (!settings?.model) return { error: 'settings' };

    const { model } = settings;
    if (settings.provider === 'anthropic') {
      const { data, error, message } = await request('/messages', {
        model, max_tokens: ANTHROPIC_MAX_TOKENS, system, messages: [{ role: 'user', content: text }],
      });
      if (error) return { error, message };
      if (data.stop_reason === 'refusal') return { error: 'refusal' };
      if (data.stop_reason === 'max_tokens') return { error: 'cutoff' };
      return finish((data.content || []).filter(({ type }) => type === 'text').map((block) => block.text).join(''));
    }

    const { data, error, message } = await request('/chat/completions', {
      model, messages: [{ role: 'system', content: system }, { role: 'user', content: text }],
    });
    if (error) return { error, message };
    const choice = data.choices?.[0];
    if (choice?.message?.refusal || choice?.finish_reason === 'content_filter') return { error: 'refusal' };
    if (choice?.finish_reason === 'length') return { error: 'cutoff' };
    return finish(choice?.message?.content);
  }

  function finish(value) {
    // Local reasoning models put their thoughts before the answer
    const text = typeof value === 'string' ? value.replace(/^\s*<think>[\s\S]*?<\/think>/, '').trim() : '';
    return text ? { text } : { error: 'provider' };
  }

  return {
    getSettings, save, reset, fetchModels, complete,
  };
}

module.exports = { createAi, parseBaseUrl };
