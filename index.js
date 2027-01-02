/**
 * dsh-open-gateway (internal id: dsh-lan-qq-bridge) — LAN/public entry for the DSH Web UI + QQ official-bot auto reply.
 *
 * Host responsibilities:
 *   1. A small reverse proxy bound to the phone's LAN IPv4 address, forwarding to
 *      DSH's own loopback listener. DSH's signed browser cookie stays the real
 *      credential; the plugin token only gates the initial `/?token=` hand-off.
 *   2. JSON routes on DSH's web server (`/dsh-lan/*`) for the settings UI.
 *   3. QQ official bot: WebSocket gateway (intents GROUP_AND_C2C_EVENT) receives
 *      C2C / group-@ messages and passively replies (msg_id) with the LAN entry.
 *      Official proactive push is no longer offered, so replies are the reliable
 *      way to get the entry to the phone QQ app.
 *
 * Compatible with DSH 0.2.0-rc.2 … 0.2.2-rc.1: only long-standing host APIs are
 * used (`webServer.register`, `webServer.host/port`,
 * `connection.authenticatedUrl`, `connection.requestRejection/admit`).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { randomBytes, createHash, createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const inject = ['webServer', 'connection'];

const DSH_HOME = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
const CONFIG_PATH = path.join(DSH_HOME, 'dsh-lan-qq-bridge.json');
const SECRET_REF = 'DSH_LAN_QQ_APP_SECRET';
const TOKEN_URLS = ['https://api.bot.qq.com/app/getAppAccessToken', 'https://bots.qq.com/app/getAppAccessToken'];
const API_BASES = ['https://api.bot.qq.com', 'https://api.sgroup.qq.com'];
const GROUP_AND_C2C_INTENTS = 1 << 25;
const PORT_START = 42520;
const PORT_SPAN = 20;
const PUBLIC_PORT_START = 42540;
const PUBLIC_PORT_SPAN = 20;
const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url));
const CLOUDFLARED_BIN = path.join(PLUGIN_DIR, 'vendor', 'cloudflared-linux-arm64');
const GATE_HTML = (() => { try { return fs.readFileSync(path.join(PLUGIN_DIR, 'gate.html'), 'utf8'); } catch (err) { return ''; } })();
const BOOT_GATE_JS = (() => { try { return fs.readFileSync(path.join(PLUGIN_DIR, 'boot-gate.js'), 'utf8'); } catch (err) { return ''; } })();
const TOKEN_GATE_HTML = (() => { try { return fs.readFileSync(path.join(PLUGIN_DIR, 'token-gate.html'), 'utf8'); } catch (err) { return ''; } })();
const TOKEN_WHALE_PATH = (() => {
  try {
    const m = BOOT_GATE_JS.match(/var WHALE_SRC = "([^"]+)"/);
    if (!m) return '';
    const svg = Buffer.from(m[1].split(',')[1] || '', 'base64').toString('utf8');
    const d = svg.match(/\sd="([^"]+)"/);
    return d ? d[1] : '';
  } catch { return ''; }
})();

function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: scryptSync(String(password), salt, 32).toString('hex') };
}

function verifyPassword(password, salt, hash) {
  try {
    const got = Buffer.from(scryptSync(String(password), salt, 32).toString('hex'), 'hex');
    const want = Buffer.from(String(hash), 'hex');
    return got.length === want.length && timingSafeEqual(got, want);
  } catch { return false; }
}


function newAccountId() { return randomBytes(12).toString('base64url'); }
function normalizeAccounts(raw, pub) {
  let list = Array.isArray(raw) ? raw.filter((a) => a && typeof a.username === 'string').map((a) => ({
    id: typeof a.id === 'string' && a.id ? a.id : newAccountId(),
    username: String(a.username || '').trim(),
    passwordSalt: typeof a.passwordSalt === 'string' ? a.passwordSalt : '',
    passwordHash: typeof a.passwordHash === 'string' ? a.passwordHash : '',
    createdAt: Number(a.createdAt) || Date.now(),
    updatedAt: Number(a.updatedAt) || Number(a.createdAt) || Date.now(),
    default: a.default === true,
  })).filter((a) => a.username) : [];
  if (!list.length) {
    list = [{
      id: 'default',
      username: (pub && pub.username) || 'dsh',
      passwordSalt: (pub && pub.passwordSalt) || '',
      passwordHash: (pub && pub.passwordHash) || '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      default: true,
    }];
  }
  const ids = new Set();
  list = list.filter((a) => (ids.has(a.id) ? false : (ids.add(a.id), true)));
  let def = list.findIndex((a) => a.default === true);
  if (def < 0) def = 0;
  list.forEach((a, i) => { a.default = i === def; });
  return list;
}
function defaultAccount(cfg) { return cfg.accounts.find((a) => a.default === true) || cfg.accounts[0]; }
function syncPublicAccount(cfg) {
  const a = defaultAccount(cfg);
  if (!a) return;
  cfg.public.username = a.username;
  cfg.public.passwordSalt = a.passwordSalt;
  cfg.public.passwordHash = a.passwordHash;
}
function findAccountByName(cfg, name) {
  const n = String(name || '').trim();
  return cfg.accounts.find((a) => a.username === n) || null;
}
function findAccountById(cfg, id) { return cfg.accounts.find((a) => a.id === id) || null; }
function keepOneDevicePerAccount(cfg) {
  const defaultId = defaultAccount(cfg) ? defaultAccount(cfg).id : 'default';
  const sorted = cfg.devices.slice().sort((a, b) => Number(b.lastSeen || b.createdAt || 0) - Number(a.lastSeen || a.createdAt || 0));
  const seen = new Set();
  cfg.devices = sorted.filter((d) => {
    const aid = d.accountId || defaultId;
    if (!d.accountId) d.accountId = defaultId;
    if (seen.has(aid)) return false;
    seen.add(aid); return true;
  });
}

function loadConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    const cfg = {
      token: typeof raw.token === 'string' && raw.token.length >= 16 ? raw.token : '',
      secretFallback: typeof raw.secretFallback === 'string' ? raw.secretFallback : '',
      access: {
        lan: raw.access?.lan !== false,
        local: raw.access?.local === true,
        proxySecret: typeof raw.access?.proxySecret === 'string' ? raw.access.proxySecret : '',
      },
      gate: {
        lan: raw.gate?.lan !== false,
        local: raw.gate?.local !== false,
        public: raw.gate?.public !== false,
      },
      loginEnter: raw.loginEnter === true,
      ignoreToken: {
        lan: raw.ignoreToken?.lan === true,
        local: raw.ignoreToken?.local === true,
        public: raw.ignoreToken?.public === true,
      },
      devices: Array.isArray(raw.devices) ? raw.devices.filter((d) => d && typeof d.id === 'string') : [],
      accounts: [],
      qq: {
        appId: typeof raw.qq?.appId === 'string' ? raw.qq.appId : '',
        lastMessageAt: Number(raw.qq?.lastMessageAt) || 0,
        lastReplyAt: Number(raw.qq?.lastReplyAt) || 0,
        lastReplyOk: raw.qq?.lastReplyOk === true,
        lastError: typeof raw.qq?.lastError === 'string' ? raw.qq.lastError : '',
        lastTargetPath: typeof raw.qq?.lastTargetPath === 'string' ? raw.qq.lastTargetPath : '',
      },
      public: {
        enabled: raw.public?.enabled === true,
        requireAuth: raw.public?.requireAuth !== false,
        username: typeof raw.public?.username === 'string' && raw.public.username.trim() ? raw.public.username.trim() : 'dsh',
        passwordSalt: typeof raw.public?.passwordSalt === 'string' ? raw.public.passwordSalt : '',
        passwordHash: typeof raw.public?.passwordHash === 'string' ? raw.public.passwordHash : '',
        token: typeof raw.public?.token === 'string' && raw.public.token.length >= 16 ? raw.public.token : '',
      },
    };
    cfg.accounts = normalizeAccounts(raw.accounts, cfg.public);
    syncPublicAccount(cfg);
    return cfg;
  } catch {
    return { token: '', secretFallback: '', access: { lan: true, local: false, proxySecret: '' }, gate: { lan: true, local: true, public: true }, loginEnter: false, ignoreToken: { lan: false, local: false, public: false }, devices: [], accounts: normalizeAccounts(null, { username: 'dsh' }), qq: { appId: '', lastMessageAt: 0, lastReplyAt: 0, lastReplyOk: false, lastError: '', lastTargetPath: '' }, public: { enabled: false, requireAuth: true, username: 'dsh', passwordSalt: '', passwordHash: '', token: '' } };
  }
}

function saveConfig(cfg) {
  try {
    fs.mkdirSync(DSH_HOME, { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), { mode: 0o600 });
  } catch (err) {
    console.warn('[dsh-lan-qq] cannot save config:', err && err.message);
  }
}

function lanIPv4() {
  const list = [];
  try {
    for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
      for (const a of addrs || []) {
        if (a && a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) list.push({ name, address: a.address });
      }
    }
  } catch {}
  if (list.length === 0) return '';
  const preferred = list.find((x) => /^(wlan|wlp|en|eth|ap)/i.test(x.name)) || list[0];
  return preferred.address;
}

function hostForUrl(host) {
  return String(host).includes(':') && !String(host).startsWith('[') ? `[${host}]` : String(host);
}

function sendJson(res, status, value) {
  try {
    const body = Buffer.from(JSON.stringify(value), 'utf8');
    // DSH 0.2.0-rc.2 + compression:gzip 下，带 Content-Length 且 <1024 字节的响应会被卡住；
    // 不写 Content-Length，走压缩/分块路径，设置页的小 JSON 才能正常返回。
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {}
}

function readJson(req, limit = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) { reject(new Error('request body too large')); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) { resolve({}); return; }
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(new Error('invalid JSON')); }
    });
    req.on('error', reject);
  });
}

export function apply(ctx) {
  const cfg = loadConfig();
  if (!cfg.token) {
    cfg.token = randomBytes(18).toString('base64url');
    saveConfig(cfg);
  }
  if (!cfg.public) cfg.public = { enabled: false, requireAuth: true, username: 'dsh', passwordSalt: '', passwordHash: '', token: '' };
  if (!cfg.access) cfg.access = { lan: true, local: false, proxySecret: '' };
  if (!cfg.gate) cfg.gate = { lan: true, local: true, public: true };
  if (!cfg.ignoreToken) cfg.ignoreToken = { lan: false, local: false, public: false };
  if (!cfg.access.proxySecret) cfg.access.proxySecret = randomBytes(32).toString('base64url');
  if (!Array.isArray(cfg.devices)) cfg.devices = [];
  cfg.accounts = normalizeAccounts(cfg.accounts, cfg.public);
  syncPublicAccount(cfg);
  keepOneDevicePerAccount(cfg);
  if (!cfg.public.token || cfg.public.token !== cfg.token) {
    cfg.public.token = cfg.token;
  }
  saveConfig(cfg);
  const webServer = ctx.webServer;
  const connection = ctx.connection;
  let credentials;
  try { credentials = ctx.get ? ctx.get('credentials') : undefined; } catch { credentials = undefined; }

  const state = {
    disposed: false,
    server: null,
    port: 0,
    ip: lanIPv4(),
    error: '',
    target: '',
    public: { server: null, port: 0, url: '', error: '', tunnel: null, starting: false, provider: '' },
  };

  const gw = {
    ws: null,
    run: 0,
    heartbeat: null,
    hello: null,
    seq: null,
    connected: false,
    error: '',
    reconnectTimer: null,
    delay: 5000,
    seen: new Set(),
    seenOrder: [],
  };

  function getSecret() {
    return (async () => {
      try {
        if (credentials && typeof credentials.resolve === 'function') {
          const hit = await credentials.resolve(SECRET_REF);
          if (hit && hit.value) return String(hit.value);
        }
      } catch {}
      return cfg.secretFallback || '';
    })();
  }

  async function setSecret(value) {
    try {
      if (credentials && typeof credentials.set === 'function') {
        await credentials.set(SECRET_REF, value);
        cfg.secretFallback = '';
        return true;
      }
    } catch (err) {
      console.warn('[dsh-lan-qq] credential store failed, using private config fallback:', err && err.message);
    }
    cfg.secretFallback = value;
    return false;
  }

  function urlOf() {
    if (!state.port || !state.ip) return '';
    return cfg.ignoreToken.lan ? `http://${state.ip}:${state.port}/` : `http://${state.ip}:${state.port}/?token=${cfg.token}`;
  }
  let publicHealthTimer = null;
  let publicHealthBusy = false;
  function publicUrlOf() {
    if (!state.public.url) return '';
    let u;
    try { u = new URL(state.public.url + '/'); } catch { return ''; }
    if (cfg.ignoreToken.public) {
      if (state.public.provider === 'serveo') u.searchParams.set('serveo-skip-browser-warning', 'true');
    } else {
      u.searchParams.set('token', cfg.public.token);
    }
    return u.toString();
  }
  function tokenTrustValue() {
    return createHmac('sha256', String(cfg.access.proxySecret || 'dsh-open-gateway')).update('dsh-open-token-verified').digest('base64url');
  }
  function hasTokenCookie(req) {
    try {
      const needle = 'dsh-lan-token-ok=';
      const raw = String(req.headers.cookie || '');
      for (const part of raw.split(';')) {
        const t = part.trim();
        if (!t.startsWith(needle)) continue;
        const got = Buffer.from(t.slice(needle.length));
        const want = Buffer.from(tokenTrustValue());
        return got.length === want.length && timingSafeEqual(got, want);
      }
    } catch {}
    return false;
  }
  function tokenCookieHeader(remember, secure) {
    return 'dsh-lan-token-ok=' + tokenTrustValue() + '; Path=/; HttpOnly; SameSite=Lax' + (remember ? '; Max-Age=2592000' : '') + (secure ? '; Secure' : '');
  }
  function tokenGatePage(publicMode) {
    const locked = publicMode ? (cfg.public.requireAuth === true && cfg.gate.public !== false) : (cfg.access.lan === true && cfg.gate.lan !== false);
    const covered = publicMode ? cfg.gate.public !== false : cfg.gate.lan !== false;
    const label = (locked && covered) ? '登录' : '进入';
    let html = TOKEN_GATE_HTML || '';
    html = html.replace('__WHALE_PATH__', TOKEN_WHALE_PATH || '').replace('__FINAL_LABEL__', label);
    return html;
  }

  function publicHealthUrl() {
    if (!state.public.url) return '';
    return state.public.url + '/' + (cfg.ignoreToken.public ? '' : '?token=' + cfg.public.token);
  }
  async function checkPublicHealth() {
    if (publicHealthBusy || state.disposed || !cfg.public.enabled || state.public.starting || !publicHealthUrl()) return;
    publicHealthBusy = true;
    try {
      const r = await fetch(publicHealthUrl(), { redirect: 'manual', signal: AbortSignal.timeout(45000), headers: { 'user-agent': 'dsh-lan-health' } });
      const text = await r.text().catch(() => '');
      const missingGate = r.status === 200 && (!text.includes('dsh-gate-pre-css') || !text.includes('dsh-open-remember'));
      const dead = /This tunnel isn't connected|no localhost\.run tunnel connected/i.test(text) || missingGate;
      if (dead || r.status === 404 || r.status >= 500 || r.status === 302) {
        state.public.url = '';
        state.public.error = '当前公网地址未获取，正在重新加载…';
        await restartPublic();
      }
    } catch (err) {
      if (cfg.public.enabled && publicHealthUrl()) {
        state.public.url = '';
        state.public.error = '当前公网地址未获取，正在重新加载…';
        await restartPublic().catch(() => {});
      }
    } finally {
      publicHealthBusy = false;
    }
  }
  function startPublicHealth() {
    if (publicHealthTimer) clearInterval(publicHealthTimer);
    publicHealthTimer = setInterval(() => { checkPublicHealth().catch(() => {}); }, 30000);
    if (publicHealthTimer && typeof publicHealthTimer.unref === 'function') publicHealthTimer.unref();
  }
  async function waitForPublicUrl(timeoutMs = 45000) {
    if (!cfg.public.enabled) return '';
    if (publicUrlOf()) await checkPublicHealth();
    const current = publicUrlOf();
    if (current) return current;
    return new Promise((resolve) => {
      const started = Date.now();
      let idle = 0;
      const timer = setInterval(() => {
        const url = publicUrlOf();
        if (url) { clearInterval(timer); resolve(url); return; }
        if (state.public.starting) idle = 0;
        else idle += 1;
        if (idle >= 8 || Date.now() - started >= timeoutMs) {
          clearInterval(timer);
          resolve('');
        }
      }, 400);
    });
  }

  async function probePublicUrl() {
    if (!cfg.public.enabled) return true;
    const url = publicUrlOf();
    if (!url) return false;
    try {
      const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'dsh-lan-probe' } });
      const text = await r.text().catch(() => '');
      const dead = /This tunnel isn't connected|no localhost\.run tunnel connected/i.test(text);
      return !(dead || r.status === 404 || r.status >= 500);
    } catch (err) {
      return false;
    }
  }
  let qqDeployJob = null;
  function stateView() {
    return {
      ok: !state.error,
      lan: {
        ip: state.ip,
        port: state.port,
        token: cfg.token,
        url: urlOf(),
        target: state.target,
        error: state.error,
      },
      qq: {
        appId: cfg.qq.appId,
        gatewayOk: gw.connected,
        gatewayError: gw.error,
        lastMessageAt: cfg.qq.lastMessageAt,
        lastReplyAt: cfg.qq.lastReplyAt,
        lastReplyOk: cfg.qq.lastReplyOk,
        lastError: cfg.qq.lastError,
      },
      locks: {
        lan: cfg.access.lan === true,
        public: cfg.public.requireAuth === true,
        local: cfg.access.local === true,
      },
      gate: { lan: cfg.gate.lan !== false, local: cfg.gate.local !== false, public: cfg.gate.public !== false },
      loginEnter: cfg.loginEnter === true,
      ignoreToken: { lan: cfg.ignoreToken.lan === true, local: cfg.ignoreToken.local === true, public: cfg.ignoreToken.public === true },
      accounts: cfg.accounts.map((a) => ({
        id: a.id,
        username: a.username,
        default: a.default === true,
        hasPassword: Boolean(a.passwordHash),
        createdAt: Number(a.createdAt || 0),
        updatedAt: Number(a.updatedAt || 0),
      })),
      devices: cfg.devices.slice().sort((a, b) => Number(b.lastSeen || b.createdAt || 0) - Number(a.lastSeen || a.createdAt || 0)).map((d) => ({
        id: d.id,
        createdAt: Number(d.createdAt || 0),
        lastSeen: Number(d.lastSeen || d.createdAt || 0),
        auto: d.auto === true,
        accountId: String(d.accountId || ''),
        account: (findAccountById(cfg, d.accountId) || {}).username || '',
        ip: String(d.ip || ''),
        ua: String(d.ua || ''),
      })),
      public: {
        enabled: cfg.public.enabled,
        requireAuth: cfg.public.requireAuth,
        hasUsername: Boolean(cfg.public.username),
        hasPassword: Boolean(cfg.public.passwordHash),
        token: cfg.public.token,
        port: state.public.port,
        url: publicUrlOf(),
        tunnelUrl: state.public.url,
        error: state.public.error,
        starting: state.public.starting,
        provider: state.public.provider,
      },
      compatible: 'DSH 0.2.0-rc.2 - 0.2.2-rc.1',
    };
  }

  // ---------- QQ official bot: token + messages ----------
  let accessCache = { value: '', expiresAt: 0, key: '' };

  async function qqAccessToken(appId, secret) {
    const cacheKey = createHash('sha256').update(String(appId) + '\0' + String(secret)).digest('hex');
    if (accessCache.value && accessCache.key === cacheKey && accessCache.expiresAt > Date.now() + 30_000) return accessCache.value;
    let lastErr = '';
    for (const url of TOKEN_URLS) {
      try {
        const resp = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ appId: String(appId), clientSecret: String(secret) }),
        });
        const text = await resp.text();
        let data;
        try { data = JSON.parse(text); } catch { data = null; }
        if (data && data.access_token) {
          const ttl = Math.max(60, Number(data.expires_in) || 7200);
          accessCache = { value: data.access_token, expiresAt: Date.now() + ttl * 1000, key: cacheKey };
          return data.access_token;
        }
        const detail = data && (data.code !== undefined || data.message)
          ? `code=${data.code} ${data.message || ''}`.trim()
          : text.slice(0, 200);
        lastErr = `获取 QQ access_token 失败（HTTP ${resp.status}）：${detail}`;
        if (data && data.code !== undefined) break; // business error: another host returns the same answer
      } catch (err) {
        lastErr = `获取 QQ access_token 失败：${(err && err.message) || err}`;
      }
    }
    throw new Error(lastErr || '获取 QQ access_token 失败');
  }

  /** Try the current official host first, then the retired sgroup host. */
  async function qqApi(want, path, init, token) {
    let lastErr = '';
    for (const base of API_BASES) {
      try {
        const resp = await fetch(base + path, Object.assign({}, init, {
          headers: Object.assign({ Authorization: `QQBot ${token}` }, init.headers || {}),
        }));
        const text = await resp.text();
        let data;
        try { data = JSON.parse(text); } catch { data = null; }
        const businessError = data && data.code !== undefined && !data.id && !data.url && !data.access_token;
        if (resp.ok && !businessError) return data;
        lastErr = `${want}失败（HTTP ${resp.status}）：${businessError ? `code=${data.code} ${data.message || ''}`.trim() : text.slice(0, 300)}`;
        if (businessError) throw new Error(lastErr);
      } catch (err) {
        if (String(err && err.message || '').startsWith(want + '失败')) throw err;
        lastErr = `${want}失败：${(err && err.message) || err}`;
      }
    }
    throw new Error(lastErr || `${want}失败`);
  }

  async function gatewayUrl(token) {
    let lastErr = '';
    for (const path of ['/gateway', '/gateway/bot']) {
      try {
        const data = await qqApi('获取 QQ 网关地址', path, { method: 'GET' }, token);
        if (data && typeof data.url === 'string' && data.url) return data.url;
      } catch (err) { lastErr = String((err && err.message) || err); }
    }
    throw new Error(lastErr || '获取 QQ 网关地址失败');
  }

  function entryText(url, token, withFullLink, publicUrl) {
    const host = (() => { try { return new URL(url).host; } catch { return ''; } })();
    const pubHost = (() => { try { return publicUrl ? new URL(publicUrl).host : ''; } catch { return ''; } })();
    if (withFullLink) {
      const lines = ['DSH 入口'];
      if (publicUrl) {
        lines.push(`公网地址：${publicUrl}`);
        lines.push(`公网认证：用户名 ${cfg.public.username} + 密码（需要用户名密码时）` + (cfg.ignoreToken.public ? '；无需 Token' : '；Token 已包含在链接里'));
      } else if (cfg.public.enabled) {
        lines.push('公网地址：当前公网地址未获取，请给我发「重新获取公网地址」重试');
      }
      lines.push('局域网地址：' + url);
      if (!cfg.ignoreToken.lan) lines.push(`局域网 Token：${token}`);
      lines.push('（公网链接由 Cloudflare/备用 SSH 临时隧道生成，重启后可能变化；如果公网地址失效，给我发「重新获取公网地址」会自动重新获取。）');
      return lines.join('\n');
    }
    // Some bots have URL-message restrictions; this variant avoids a literal URL.
    const lines = ['DSH 入口'];
    if (pubHost) {
      lines.push(`公网主机：${pubHost}`);
      if (!cfg.ignoreToken.public) lines.push(`公网 Token：${cfg.public.token}`);
      lines.push(`公网认证：用户名 ${cfg.public.username} + 密码`);
    } else if (cfg.public.enabled) {
      lines.push('公网地址：当前公网地址未获取，请给我发「重新获取公网地址」重试');
    }
    lines.push('（发「重新获取公网地址」可以重新加载公网地址。）');
    lines.push(`局域网主机：${host}`);
    if (!cfg.ignoreToken.lan) lines.push(`局域网 Token：${token}`);
    lines.push('打开方式：浏览器地址栏输入 http 协议的主机 + /?token=...');
    return lines.join('\n');
  }

  function isRefreshPublicCommand(text) {
    const s = String(text || '').replace(/\s+/g, '');
    return s.includes('重新获取公网地址') || s.includes('刷新公网地址') || s.includes('更新公网地址');
  }
  function rememberMessage(id) {
    if (!id) return false;
    if (gw.seen.has(id)) return true;
    gw.seen.add(id);
    gw.seenOrder.push(id);
    if (gw.seenOrder.length > 200) {
      const old = gw.seenOrder.shift();
      gw.seen.delete(old);
    }
    return false;
  }

  async function sendQQText(targetPath, msgId, content, seq) {
    const appId = String(cfg.qq.appId || '').trim();
    const secret = await getSecret();
    if (!appId || !secret) throw new Error('请先填写 QQ 机器人 AppID、AppSecret');
    const token = await qqAccessToken(appId, secret);
    return qqApi('发送 QQ 消息', targetPath, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msg_type: 0, content, msg_id: msgId, msg_seq: seq || 1 }),
    }, token);
  }
  async function sendQQActive(targetPath, content) {
    const appId = String(cfg.qq.appId || '').trim();
    const secret = await getSecret();
    if (!appId || !secret) throw new Error('请先填写 QQ 机器人 AppID、AppSecret');
    const token = await qqAccessToken(appId, secret);
    return qqApi('发送 QQ 主动消息', targetPath, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msg_type: 0, content }),
    }, token);
  }
  async function sendEntryNow(targetPath, msgId, publicUrl, seq, note) {
    const url = urlOf();
    if (!url) throw new Error(state.error || '局域网代理尚未启动');
    const appId = String(cfg.qq.appId || '').trim();
    const secret = await getSecret();
    if (!appId || !secret) throw new Error('请先填写 QQ 机器人 AppID、AppSecret');
    const token = await qqAccessToken(appId, secret);
    const send = async (content) => qqApi('发送 QQ 消息', targetPath, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ msg_type: 0, content, msg_id: msgId, msg_seq: seq || 1 }),
    }, token);
    const prefix = note ? String(note) + '\n' : '';
    let data;
    try {
      data = await send(prefix + entryText(url, cfg.token, true, publicUrl));
    } catch (err) {
      data = await send(prefix + entryText(url, cfg.token, false, publicUrl));
    }
    cfg.qq.lastReplyAt = Date.now();
    cfg.qq.lastReplyOk = true;
    cfg.qq.lastError = '';
    saveConfig(cfg);
    return data;
  }
  async function notifyRestart() {
    if (!cfg.qq.lastTargetPath) return;
    try {
      const publicUrl = cfg.public.enabled ? await waitForPublicUrl(45000) : '';
      const lan = urlOf();
      if (!lan) return;
      const lines = ['DSH 已重启。'];
      if (publicUrl) lines.push('公网地址：' + publicUrl);
      else if (cfg.public.enabled) lines.push('公网地址：当前未获取，请发送「重新获取公网地址」重试。');
      lines.push('局域网地址：' + lan);
      lines.push('发送「开启公网地址」/「关闭公网地址」可控制公网入口。');
      await sendQQActive(cfg.qq.lastTargetPath, lines.join('\n'));
    } catch (err) {
      cfg.qq.lastError = '重启通知失败：' + String((err && err.message) || err);
      saveConfig(cfg);
    }
  }
  async function replyWithEntry(targetPath, msgId) {
    const publicUrl = await waitForPublicUrl(45000);
    return sendEntryNow(targetPath, msgId, publicUrl, 1);
  }
  async function deployThenEntry(job) {
    try {
      await restartPublic();
      if (job.cancelled) { stopPublic(); return; }
      if (qqDeployJob !== job) return;
      const publicUrl = await waitForPublicUrl(45000);
      if (job.cancelled) { stopPublic(); return; }
      if (qqDeployJob !== job) return;
      await sendEntryNow(job.targetPath, job.msgId, publicUrl, 2);
    } catch (err) {
      cfg.qq.lastReplyAt = Date.now();
      cfg.qq.lastReplyOk = false;
      cfg.qq.lastError = String((err && err.message) || err);
      saveConfig(cfg);
    } finally {
      if (qqDeployJob === job) qqDeployJob = null;
    }
  }

  async function handleDispatch(type, d) {
    if (!d || typeof d !== 'object') return;
    if (d.author && d.author.bot === true) return;
    const msgId = typeof d.id === 'string' || typeof d.id === 'number' ? String(d.id) : '';
    if (rememberMessage(msgId)) return;
    cfg.qq.lastMessageAt = Date.now();
    let targetPath = '';
    if (type === 'C2C_MESSAGE_CREATE') {
      const openId = d.author && d.author.user_openid;
      if (openId) targetPath = `/v2/users/${encodeURIComponent(openId)}/messages`;
    } else if (type === 'GROUP_AT_MESSAGE_CREATE') {
      if (d.group_openid) targetPath = `/v2/groups/${encodeURIComponent(d.group_openid)}/messages`;
    }
    if (!targetPath) return;
    cfg.qq.lastTargetPath = targetPath;
    saveConfig(cfg);
    try {
      const content = typeof d.content === 'string' ? d.content : '';
      const trimmed = content.trim();
      const wantEnable = /开启公网地址|打开公网地址/.test(trimmed);
      const wantDisable = /关闭公网地址|关掉公网地址/.test(trimmed);
      const wantRefresh = isRefreshPublicCommand(trimmed);
      const wantCancel = trimmed === '取消' || /取消部署|取消公网/.test(trimmed);
      if (wantDisable) {
        if (qqDeployJob) { qqDeployJob.cancelled = true; qqDeployJob = null; }
        cfg.public.enabled = false;
        saveConfig(cfg);
        stopPublic();
        await sendEntryNow(targetPath, msgId, '', 1, '已关闭公网地址，仅保留局域网地址。');
        return;
      }
      const deploying = Boolean(qqDeployJob) || state.public.starting;
      if (wantCancel && deploying) {
        if (qqDeployJob) { qqDeployJob.cancelled = true; qqDeployJob = null; }
        cfg.public.enabled = false;
        saveConfig(cfg);
        stopPublic();
        await sendEntryNow(targetPath, msgId, '', 1, '已取消公网地址部署，仅保留局域网地址。发送「开启公网地址」可重新开启。');
        return;
      }
      if (wantEnable && !cfg.public.enabled) {
        cfg.public.enabled = true;
        saveConfig(cfg);
      }
      if (wantRefresh && !cfg.public.enabled) {
        cfg.public.enabled = true;
        saveConfig(cfg);
      }
      const needDeploy = cfg.public.enabled && (wantRefresh || !(await probePublicUrl()));
      if (needDeploy) {
        if (qqDeployJob) {
          try { await sendQQText(targetPath, msgId, '正在部署公网地址，请稍候。发送「取消」可取消部署。', 1); } catch (err) {}
          return;
        }
        state.public.url = '';
        state.public.error = '正在重新获取公网地址…';
        try { await sendQQText(targetPath, msgId, '正在部署公网地址，请稍候。发送「取消」可取消部署。', 1); } catch (err) {}
        const job = { targetPath, msgId, cancelled: false };
        qqDeployJob = job;
        deployThenEntry(job);
        return;
      }
      await sendEntryNow(targetPath, msgId, cfg.public.enabled ? publicUrlOf() : '', 1);
    } catch (err) {
      cfg.qq.lastReplyAt = Date.now();
      cfg.qq.lastReplyOk = false;
      cfg.qq.lastError = String((err && err.message) || err);
      saveConfig(cfg);
      try { console.warn('[dsh-lan-qq] reply failed:', cfg.qq.lastError); } catch {}
    }
  }

  // ---------- QQ official bot: WebSocket gateway ----------
  function stopGateway() {
    gw.run += 1;
    gw.connected = false;
    if (gw.heartbeat) { clearInterval(gw.heartbeat); gw.heartbeat = null; }
    if (gw.hello) { clearTimeout(gw.hello); gw.hello = null; }
    if (gw.reconnectTimer) { clearTimeout(gw.reconnectTimer); gw.reconnectTimer = null; }
    const ws = gw.ws;
    gw.ws = null;
    try { if (ws) ws.close(); } catch {}
  }

  function scheduleReconnect(run) {
    if (gw.run !== run || state.disposed) return;
    if (gw.reconnectTimer) return;
    const delay = gw.delay;
    gw.delay = Math.min(60_000, gw.delay * 2);
    gw.reconnectTimer = setTimeout(() => {
      gw.reconnectTimer = null;
      if (gw.run === run && !state.disposed) connectGateway().catch((err) => { gw.error = String((err && err.message) || err); });
    }, delay);
  }

  function wsSend(ws, payload) {
    try { ws.send(JSON.stringify(payload)); } catch {}
  }

  async function connectGateway() {
    stopGateway();
    const run = gw.run;
    gw.delay = 5000;
    gw.error = '';
    const appId = String(cfg.qq.appId || '').trim();
    const secret = await getSecret();
    if (!appId || !secret) { gw.error = appId ? '未配置 QQ 机器人 AppSecret' : ''; return; }
    const WebSocketImpl = globalThis.WebSocket;
    if (typeof WebSocketImpl !== 'function') { gw.error = '当前 Node 运行时不支持 WebSocket'; return; }
    const token = await qqAccessToken(appId, secret);
    if (gw.run !== run) return;
    const url = await gatewayUrl(token);
    if (gw.run !== run) return;
    const ws = new WebSocketImpl(url);
    gw.ws = ws;

    const onHello = (interval) => {
      const ms = Math.max(5000, Number(interval) || 30000);
      if (gw.heartbeat) clearInterval(gw.heartbeat);
      gw.heartbeat = setInterval(() => {
        if (gw.ws === ws && ws.readyState === 1) wsSend(ws, { op: 1, d: gw.seq });
      }, ms);
    };

    gw.hello = setTimeout(() => {
      if (gw.run === run && !gw.connected) { try { ws.close(); } catch {} }
    }, 20000);

    ws.addEventListener('message', async (ev) => {
      if (gw.run !== run || gw.ws !== ws) return;
      let text;
      try {
        if (typeof ev.data === 'string') text = ev.data;
        else if (ev.data instanceof ArrayBuffer) text = Buffer.from(ev.data).toString('utf8');
        else if (ev.data && typeof ev.data.text === 'function') text = await ev.data.text();
        else text = String(ev.data);
      } catch { return; }
      let frame;
      try { frame = JSON.parse(text); } catch { return; }
      const op = frame.op;
      if (op === 10) {
        onHello(frame.d && frame.d.heartbeat_interval);
        wsSend(ws, {
          op: 2,
          d: {
            token: `QQBot ${token}`,
            intents: GROUP_AND_C2C_INTENTS,
            shard: [0, 1],
            properties: { $os: 'linux', $browser: 'dsh-lan-qq-bridge', $device: 'dsh-lan-qq-bridge' },
          },
        });
      } else if (op === 1) {
        wsSend(ws, { op: 1, d: gw.seq });
      } else if (op === 0) {
        if (typeof frame.s === 'number') gw.seq = frame.s;
        if (frame.t === 'READY') {
          gw.connected = true;
          gw.error = '';
          gw.delay = 5000;
          if (gw.hello) { clearTimeout(gw.hello); gw.hello = null; }
        } else if (frame.t === 'RESUMED') {
          gw.connected = true;
          gw.error = '';
        } else if (frame.t === 'C2C_MESSAGE_CREATE' || frame.t === 'GROUP_AT_MESSAGE_CREATE') {
          void handleDispatch(frame.t, frame.d);
        }
      } else if (op === 7 || op === 9) {
        try { ws.close(); } catch {}
      }
    });
    ws.addEventListener('close', () => {
      if (gw.ws !== ws) return;
      gw.ws = null;
      gw.connected = false;
      if (gw.heartbeat) { clearInterval(gw.heartbeat); gw.heartbeat = null; }
      scheduleReconnect(run);
    });
    ws.addEventListener('error', () => { if (gw.run === run) gw.error = 'QQ 网关连接错误'; });
  }

  // ---------- access gate ----------
  const GATE_COOKIE = 'dsh-open-gate';
  const PROXY_HEADER = 'x-dsh-open-proxy';
  function dshThemePreference() {
    const dir = process.env.DSH_PROFILE_DIR || path.join(process.env.DSH_HOME || '/root/.dsh', 'profiles', process.env.DSH_PROFILE || 'web');
    for (const name of ['cordis.patch.yml', 'cordis.yml']) {
      try {
        const text = fs.readFileSync(path.join(dir, name), 'utf8');
        const m = text.match(/- id:\s*ui-theme[\s\S]*?preference:\s*(light|dark|system)/);
        if (m) return m[1];
      } catch (err) {}
    }
    return 'system';
  }
  function deviceSig(id) {
    return createHmac('sha256', cfg.access.proxySecret).update('device:' + id).digest('base64url');
  }
  function pruneDevices() {
    const now = Date.now();
    cfg.devices = cfg.devices.filter((d) => d && typeof d.id === 'string' && now - Number(d.createdAt || 0) < 30 * 86400000);
    if (cfg.devices.length > 50) cfg.devices = cfg.devices.slice(-50);
  }
  function gateCookieHeader(req, deviceId, persistent) {
    let secure = Boolean((req.socket && req.socket.encrypted) || String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https');
    try {
      const host = String(req.headers.host || '').split(':')[0];
      if (state.public.url && host === new URL(state.public.url).hostname) secure = true;
    } catch (err) {}
    return GATE_COOKIE + '=' + deviceId + '.' + deviceSig(deviceId) + '; Path=/; HttpOnly; SameSite=Lax' + (persistent ? '; Max-Age=2592000' : '') + (secure ? '; Secure' : '');
  }
  function clearGateCookieHeader(req) {
    let secure = Boolean((req.socket && req.socket.encrypted) || String(req.headers['x-forwarded-proto'] || '').toLowerCase() === 'https');
    try {
      const host = String(req.headers.host || '').split(':')[0];
      if (state.public.url && host === new URL(state.public.url).hostname) secure = true;
    } catch (err) {}
    return GATE_COOKIE + '=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + (secure ? '; Secure' : '');
  }
  function proxyHeaderValue() {
    return createHmac('sha256', cfg.access.proxySecret).update('proxy').digest('base64url');
  }
  function isProxyRequest(req) {
    try {
      const got = String(req.headers[PROXY_HEADER] || '');
      const want = proxyHeaderValue();
      return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
    } catch { return false; }
  }
  function deviceFromRequest(req) {
    try {
      const raw = String(req.headers.cookie || '');
      for (const part of raw.split(';')) {
        const t = part.trim();
        if (!t.startsWith(GATE_COOKIE + '=')) continue;
        const value = t.slice(GATE_COOKIE.length + 1);
        const idx = value.lastIndexOf('.');
        if (idx <= 0) return null;
        const id = value.slice(0, idx);
        const sig = value.slice(idx + 1);
        const want = deviceSig(id);
        if (sig.length !== want.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return null;
        const d = cfg.devices.find((x) => x.id === id);
        if (!d) return null;
        d.lastSeen = Date.now();
        return d;
      }
    } catch {}
    return null;
  }
  function hasGateCookie(req) { return Boolean(deviceFromRequest(req)); }
  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function injectBootGate(html) {
    const marker = '(globalThis.__DSH_BOOT_READY__ ??= Promise.withResolvers()).resolve()';
    if (!BOOT_GATE_JS || !html.includes(marker)) return html;
    const pre = '<style id="dsh-gate-pre-css">html.dsh-gate-pre #root{visibility:hidden!important}html.dsh-gate-pre body>*:not(#root):not(script):not(style):not(link){visibility:hidden!important}</style><script>document.documentElement.classList.add(\'dsh-gate-pre\')</script>';
    let out = html.replace('<head>', '<head>' + pre).replace(marker, () => BOOT_GATE_JS);
    return out;
  }
  function safeNext(v) {
    const s = String(v || '/');
    return s.startsWith('/') && !s.startsWith('//') ? s : '/';
  }
  function gatePage(next, error) {
    const err = error ? '<div class="err">' + escHtml(error) + '</div>' : '';
    return String(GATE_HTML || '<!doctype html><meta charset="utf-8"><title>HARNESS</title><body style="background:#151517;color:#f9fafb;font-family:sans-serif;display:grid;place-items:center;min-height:100vh">HARNESS</body>')
      .replace('__THEME__', escHtml(dshThemePreference()))
      .replace('__ERROR__', err).replace('__NEXT__', escHtml(safeNext(next)));
  }
  function serveGate(res, next, error, status) {
    res.writeHead(status || 200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(gatePage(next, error));
  }
  async function readForm(req) {
    return new Promise((resolve) => {
      let data = '';
      req.on('data', (chunk) => { data += String(chunk); if (data.length > 20000) req.destroy(); });
      req.on('end', () => { try { resolve(Object.fromEntries(new URLSearchParams(data).entries())); } catch { resolve({}); } });
      req.on('error', () => resolve({}));
    });
  }
  async function handleGateUnlock(req, res) {
    const form = await readForm(req);
    const next = safeNext(form.next);
    const wantsJson = String(req.headers['x-dsh-gate-json'] || '') === '1';
    const account = findAccountByName(cfg, form.username);
    if (account && verifyPassword(String(form.password || ''), account.passwordSalt, account.passwordHash)) {
      const persistent = form.auto === '1';
      const id = randomBytes(18).toString('base64url');
      const now = Date.now();
      pruneDevices();
      cfg.devices = cfg.devices.filter((d) => d.accountId !== account.id);
      cfg.devices.push({
        id,
        accountId: account.id,
        createdAt: now,
        lastSeen: now,
        auto: persistent,
        ip: String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '').slice(0, 80),
        ua: String(req.headers['user-agent'] || '').slice(0, 220),
      });
      saveConfig(cfg);
      if (wantsJson) {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': gateCookieHeader(req, id, persistent), 'Cache-Control': 'no-store' });
        res.end('{"ok":true}');
        return;
      }
      res.writeHead(303, { Location: next, 'Set-Cookie': gateCookieHeader(req, id, persistent), 'Cache-Control': 'no-store' });
      res.end();
      return;
    }
    if (wantsJson) { res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end('{"ok":false,"error":"用户名或密码不正确。"}'); return; }
    serveGate(res, next, '用户名或密码不正确。', 401);
  }

  // ---------- LAN reverse proxy ----------
  function createProxy({ token, publicMode = false, requireAuth = false }) {
    const webHost = String(webServer.host || '127.0.0.1');
    // DSH 的 Host 围栏不接受 0.0.0.0：上游连接和 Host 头都改用回环地址，
    // 否则页面（index）能打开，但 API/WebSocket 会被拒，页面一直停在 Reconnecting。
    const targetHost = (webHost === 'localhost' || webHost === '0.0.0.0' || webHost === '::' || webHost === '[::]') ? '127.0.0.1' : webHost;
    const targetPort = Number(webServer.port);
    const secure = webServer.protocol === 'https:' || webServer.tls !== undefined && webServer.tls !== null;
    const authority = `${hostForUrl(targetHost)}:${targetPort}`;
    const backendOrigin = `${secure ? 'https' : 'http'}://${authority}`;
    state.target = backendOrigin;

    let launchToken = '';
    try {
      const authed = connection.authenticatedUrl(backendOrigin);
      launchToken = new URL(authed).searchParams.get('token') || '';
    } catch (err) {
      state.error = `无法取得 DSH 启动令牌：${(err && err.message) || err}`;
      return null;
    }
    if (!launchToken) { state.error = '无法取得 DSH 启动令牌'; return null; }

    let dshAuthCookie = '';
    let dshAuthCookiePromise = null;
    async function getDshAuthCookie() {
      if (dshAuthCookie) return dshAuthCookie;
      if (!dshAuthCookiePromise) {
        dshAuthCookiePromise = (async () => {
          const r = await fetch(backendOrigin + '/?token=' + encodeURIComponent(launchToken), { redirect: 'manual', signal: AbortSignal.timeout(12000) });
          const raw = typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [r.headers.get('set-cookie')].filter(Boolean);
          for (const sc of raw) {
            const m = String(sc || '').match(/^(dsh-auth-[^=;]+=[^;]+)/);
            if (m) { dshAuthCookie = m[1]; break; }
          }
          if (!dshAuthCookie) throw new Error('无法取得 DSH 登录 Cookie');
          return dshAuthCookie;
        })();
      }
      try { return await dshAuthCookiePromise; } catch (err) { dshAuthCookiePromise = null; throw err; }
    }

    function ignoreTokenOn() { return publicMode ? cfg.ignoreToken.public === true : cfg.ignoreToken.lan === true; }
    function hasDshAuthCookie(req) { return /(?:^|;\s*)dsh-auth-/.test(String(req.headers.cookie || '')); }
    function stripDshAuthCookie(cookie) {
      return String(cookie || '').split(';').map((x) => x.trim()).filter((x) => x && !x.startsWith('dsh-auth-')).join('; ');
    }
    function gateOf(rawUrl) {
      try {
        const u = new URL(rawUrl || '/', 'http://lan.invalid');
        const tokens = u.searchParams.getAll('token');
        if (tokens.length === 0) return { url: rawUrl, hasToken: false, ok: true, pathname: u.pathname };
        if (ignoreTokenOn()) return { url: u, hasToken: true, ok: true, pathname: u.pathname };
        return { url: u, hasToken: true, ok: tokens.length === 1 && tokens[0] === token, pathname: u.pathname };
      } catch { return { hasToken: true, ok: false }; }
    }

    function cookieValue() {
      const a = defaultAccount(cfg);
      return createHmac('sha256', cfg.public.token).update('dsh-public:' + (a ? a.username : '') + ':' + (a ? a.passwordHash : '')).digest('base64url');
    }
    function hasAuthCookie(req) {
      try {
        const needle = 'dsh-lan-public-auth=';
        const raw = String(req.headers.cookie || '');
        for (const part of raw.split(';')) {
          const t = part.trim();
          if (t.startsWith(needle)) {
            const got = Buffer.from(t.slice(needle.length));
            const want = Buffer.from(cookieValue());
            return got.length === want.length && timingSafeEqual(got, want);
          }
        }
      } catch {}
      return false;
    }
    function verifyBasic(req) {
      try {
        const h = String(req.headers.authorization || '');
        if (!/^Basic\s+/i.test(h)) return false;
        const raw = Buffer.from(h.replace(/^Basic\s+/i, ''), 'base64').toString('utf8');
        const idx = raw.indexOf(':');
        if (idx < 0) return false;
        const user = raw.slice(0, idx);
        const pass = raw.slice(idx + 1);
        const a = findAccountByName(cfg, user);
        return Boolean(a) && verifyPassword(pass, a.passwordSalt, a.passwordHash);
      } catch { return false; }
    }
    function authCookieHeader() {
      const secureCookie = /^https:/i.test(String(state.public.url || ''));
      return 'dsh-lan-public-auth=' + cookieValue() + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000' + (secureCookie ? '; Secure' : '');
    }
    function gateRequired() {
      return publicMode ? (cfg.public.requireAuth === true && cfg.gate.public !== false) : (cfg.access.lan === true && cfg.gate.lan !== false);
    }
    function bootGatePath(p) {
      return p === '/' || p === '/index.html' || p.startsWith('/assets/') || p.startsWith('/plugins/')
        || p === '/manifest.webmanifest' || p.startsWith('/favicon') || p === '/dsh-lan/gate-info';
    }

    async function proxyRequest(req, res) {
      if (state.disposed) { res.writeHead(503); res.end(); return; }
      let proxyPath = '/';
      try { proxyPath = new URL(req.url || '/', 'http://lan.invalid').pathname; } catch {}
      if (req.method === 'POST' && proxyPath === '/dsh-lan/token-unlock') {
        (async () => {
          try {
            const body = await readJson(req);
            const got = String(body && body.token || '').trim();
            const want = String(cfg.token || '');
            const ok = got.length > 0 && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
            if (!ok) { res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify({ ok: false, error: 'Token 不正确' })); return; }
            const secure = publicMode && /^https:/i.test(String(state.public.url || ''));
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Set-Cookie': tokenCookieHeader(body.remember === true, secure) });
            res.end(JSON.stringify({ ok: true }));
          } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
            res.end(JSON.stringify({ ok: false, error: String((err && err.message) || err) }));
          }
        })();
        return;
      }
      if (req.method === 'POST' && proxyPath === '/_dsh_gate_unlock') { handleGateUnlock(req, res).catch(() => { try { res.writeHead(500); res.end(); } catch {} }); return; }
      if (gateRequired() && !hasGateCookie(req) && !bootGatePath(proxyPath)) {
        res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('authentication required');
        return;
      }
      const gate = gateOf(req.url);
      const tokenCookie = !ignoreTokenOn() && hasTokenCookie(req);
      const tokenOk = ignoreTokenOn() || tokenCookie || (gate.hasToken && gate.ok);
      if (!tokenOk) {
        if (req.method === 'GET' && (proxyPath === '/' || proxyPath === '/index.html')) {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
          res.end(tokenGatePage(publicMode));
          return;
        }
        res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end('Invalid token');
        return;
      }
      let reqUrl = req.url || '/';
      const dshAuthed = hasDshAuthCookie(req);
      if (ignoreTokenOn() || tokenCookie) {
        const u = new URL(reqUrl, 'http://lan.invalid');
        if (u.searchParams.has('token')) { u.searchParams.delete('token'); reqUrl = u.pathname + u.search; }
      } else if (gate.hasToken) {
        if (gate.pathname !== '/') { res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Token is only accepted at /'); return; }
        const u = new URL(reqUrl, 'http://lan.invalid');
        u.searchParams.set('token', launchToken);
        reqUrl = u.pathname + u.search;
      }
      const headers = Object.assign({}, req.headers);
      if ((ignoreTokenOn() || tokenCookie) && !dshAuthed) {
        try {
          const cookie = await getDshAuthCookie();
          const rest = stripDshAuthCookie(headers.cookie);
          headers.cookie = rest ? rest + '; ' + cookie : cookie;
        } catch (err) {
          res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('DSH backend unavailable: ' + ((err && err.message) || err));
          return;
        }
      }
      headers.host = authority;
      headers[PROXY_HEADER] = proxyHeaderValue();
      headers['x-dsh-open-entry'] = publicMode ? 'public' : 'lan';
      if (headers.origin) headers.origin = backendOrigin;
      if (headers.referer) {
        try {
          const r = new URL(headers.referer);
          if (r.host === `${state.ip}:${state.port}` || (publicMode && state.public.url && r.host === new URL(state.public.url).host)) headers.referer = backendOrigin + r.pathname + r.search;
        } catch {}
      }
      const fail = (err) => {
        try { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('DSH backend unavailable: ' + ((err && err.message) || 'error')); } catch {}
      };
      const up = (secure ? https : http).request({
        host: targetHost, port: targetPort, method: req.method, path: reqUrl, headers,
        rejectUnauthorized: false,
      }, (upRes) => {
        const rh = Object.assign({}, upRes.headers);
        if (typeof rh.location === 'string' && rh.location.startsWith(backendOrigin)) {
          if (publicMode) rh.location = rh.location.slice(backendOrigin.length) || '/';
          else rh.location = `http://${state.ip}:${state.port}` + rh.location.slice(backendOrigin.length);
        }
        try { res.writeHead(upRes.statusCode || 502, rh); } catch { return; }
        upRes.pipe(res);
      });
      up.on('error', fail);
      res.on('close', () => { try { up.destroy(); } catch {} });
      req.pipe(up);
    }

    async function proxyUpgrade(req, socket, head) {
      try {
        if (state.disposed) { socket.destroy(); return; }
        if (gateRequired() && !hasGateCookie(req)) {
          try { socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n'); } catch {}
          socket.destroy(); return;
        }
        const gate = gateOf(req.url);
        if (!gate.ok) { socket.destroy(); return; }
        let wsUrl = req.url || '/';
        if (ignoreTokenOn()) {
          const u = new URL(wsUrl, 'http://lan.invalid');
          if (u.searchParams.has('token')) { u.searchParams.delete('token'); wsUrl = u.pathname + u.search; }
        }
        const headers = Object.assign({}, req.headers);
        headers.host = authority;
        headers[PROXY_HEADER] = proxyHeaderValue();
        headers['x-dsh-open-entry'] = publicMode ? 'public' : 'lan';
        if (headers.origin) headers.origin = backendOrigin;
        const tokenCookieUpgrade = !ignoreTokenOn() && hasTokenCookie(req);
        if ((ignoreTokenOn() || tokenCookieUpgrade) && !hasDshAuthCookie(req)) {
          try {
            const cookie = await getDshAuthCookie();
            const rest = stripDshAuthCookie(headers.cookie);
            headers.cookie = rest ? rest + '; ' + cookie : cookie;
          } catch (err) { try { socket.destroy(); } catch {} return; }
        }
        const upstream = net.connect(targetPort, targetHost, () => {
          const lines = [`${req.method} ${wsUrl} HTTP/${req.httpVersion}`];
          for (const [k, v] of Object.entries(headers)) {
            if (v === undefined) continue;
            if (Array.isArray(v)) for (const x of v) lines.push(`${k}: ${x}`);
            else lines.push(`${k}: ${v}`);
          }
          lines.push('', '');
          upstream.write(lines.join('\r\n'));
          if (head && head.length) upstream.write(head);
          upstream.pipe(socket);
          socket.pipe(upstream);
        });
        upstream.on('error', () => socket.destroy());
        socket.on('error', () => upstream.destroy());
      } catch { try { socket.destroy(); } catch {} }
    }

    const server = http.createServer((req, res) => { proxyRequest(req, res).catch((err) => { try { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('DSH backend unavailable: ' + ((err && err.message) || err)); } catch {} }); });
    server.on('upgrade', proxyUpgrade);
    server.on('clientError', (err, socket) => { try { socket.destroy(); } catch {} });
    return server;
  }

  async function listen(server, ip, start = PORT_START, span = PORT_SPAN, label = '局域网') {
    for (let port = start; port < start + span; port++) {
      try {
        await new Promise((resolve, reject) => {
          const onError = (err) => { server.removeListener('listening', onListening); reject(err); };
          const onListening = () => { server.removeListener('error', onError); resolve(); };
          server.once('error', onError);
          server.once('listening', onListening);
          server.listen(port, ip);
        });
        return port;
      } catch (err) {
        if (err && err.code === 'EADDRINUSE') continue;
        throw err;
      }
    }
    throw new Error(`${label}端口 ${start}-${start + span - 1} 全部被占用`);
  }

  function stopPublic() {
    const proc = state.public.tunnel;
    state.public.tunnel = null;
    if (proc) { try { proc.kill('SIGTERM'); } catch {} }
    const server = state.public.server;
    state.public.server = null;
    if (server) {
      try { if (typeof server.closeAllConnections === 'function') server.closeAllConnections(); } catch {}
      try { server.close(); } catch {}
    }
    state.public.port = 0;
    state.public.url = '';
    state.public.starting = false;
    state.public.provider = '';
  }

  function startServeoFallback(port) {
    return new Promise((resolve) => {
      const proc = spawn('ssh', [
        '-o', 'StrictHostKeyChecking=no', '-o', 'UserKnownHostsFile=/dev/null',
        '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=3',
        '-R', '80:127.0.0.1:' + port, 'serveo.net',
      ], { stdio: ['ignore', 'pipe', 'pipe'] });
      state.public.tunnel = proc;
      state.public.provider = 'serveo';
      state.public.url = '';
      state.public.starting = true;
      state.public.error = '';
      let buffer = '';
      const onData = (chunk) => {
        if (state.public.tunnel !== proc) return;
        buffer = (buffer + String(chunk)).slice(-30000);
        const m = buffer.match(/https:\/\/[a-z0-9-]+\.serveousercontent\.com/i);
        if (m) {
          state.public.url = m[0].toLowerCase();
          state.public.error = '';
          state.public.starting = false;
          try { console.log('[dsh-lan-qq] public entry (serveo fallback): ' + publicUrlOf()); } catch {}
        }
      };
      proc.stdout.on('data', onData);
      proc.stderr.on('data', onData);
      const fallback = () => {
        if (state.disposed || !cfg.public.enabled) { resolve(false); return; }
        state.public.provider = '';
        startSshFallback(port).then(resolve).catch(() => resolve(false));
      };
      proc.on('error', (err) => {
        if (state.public.tunnel === proc) {
          state.public.starting = false;
          state.public.error = 'Serveo 隧道启动失败：' + String((err && err.message) || err);
        }
        fallback();
      });
      proc.on('exit', (code) => {
        if (state.public.tunnel !== proc) { resolve(false); return; }
        state.public.tunnel = null;
        state.public.url = '';
        state.public.starting = false;
        if (state.disposed || !cfg.public.enabled) { resolve(false); return; }
        state.public.error = 'Serveo 隧道退出（' + (code ?? '?') + '），尝试备用 SSH 隧道…';
        fallback();
      });
      const timer = setTimeout(() => {
        if (state.public.tunnel === proc && !state.public.url) {
          state.public.starting = false;
          state.public.error = 'Serveo 隧道启动超时，尝试备用 SSH 隧道…';
          try { proc.kill('SIGTERM'); } catch {}
        }
      }, 30000);
      if (timer && typeof timer.unref === 'function') timer.unref();
      const check = setInterval(() => {
        if (state.public.url) { clearInterval(check); resolve(true); }
        if (state.public.tunnel !== proc) { clearInterval(check); resolve(false); }
      }, 500);
      if (check && typeof check.unref === 'function') check.unref();
    });
  }

  function startSshFallback(port) {
    return new Promise((resolve) => {
      const proc = spawn('ssh', [
        '-o', 'StrictHostKeyChecking=no', '-o', 'UserKnownHostsFile=/dev/null',
        '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=3',
        // localhost.run 的服务端现在解析不了 localhost（报 unknown host），显式写 127.0.0.1 才通。
        '-R', `80:127.0.0.1:${port}`, 'nokey@localhost.run',
      ], { stdio: ['ignore', 'pipe', 'pipe'] });
      state.public.tunnel = proc;
      state.public.provider = 'localhost.run';
      state.public.url = '';
      state.public.starting = true;
      let buffer = '';
      const onData = (chunk) => {
        if (state.public.tunnel !== proc) return;
        buffer = (buffer + String(chunk)).slice(-30000);
        const m = buffer.match(/https:\/\/[a-z0-9-]+\.app\.lhr\.life/i);
        if (m) {
          state.public.url = m[0].toLowerCase();
          state.public.error = '';
          state.public.starting = false;
          try { console.log(`[dsh-lan-qq] public entry (localhost.run fallback): ${publicUrlOf()}`); } catch {}
        }
      };
      proc.stdout.on('data', onData);
      proc.stderr.on('data', onData);
      proc.on('error', (err) => {
        if (state.public.tunnel === proc) {
          state.public.starting = false;
          state.public.error = '备用 SSH 隧道启动失败：' + String((err && err.message) || err);
        }
        resolve(false);
      });
      proc.on('exit', (code) => {
        if (state.public.tunnel !== proc) { resolve(false); return; }
        state.public.tunnel = null;
        state.public.url = '';
        state.public.starting = false;
        if (!state.disposed && cfg.public.enabled) state.public.error = 'localhost.run SSH 隧道已退出（' + (code ?? '?') + '），请重新保存公网设置';
        resolve(false);
      });
      const timer = setTimeout(() => {
        if (state.public.tunnel === proc && !state.public.url) {
          state.public.starting = false;
          state.public.error = '备用 SSH 隧道启动超时（没有取得 lhr.life 地址）';
          try { proc.kill('SIGTERM'); } catch {}
          resolve(false);
        }
      }, 30000);
      if (timer && typeof timer.unref === 'function') timer.unref();
      // If URL already appeared before listeners, resolve true shortly.
      const check = setInterval(() => {
        if (state.public.url) { clearInterval(check); resolve(true); }
        if (state.public.tunnel !== proc) { clearInterval(check); resolve(false); }
      }, 500);
      if (check && typeof check.unref === 'function') check.unref();
    });
  }

  async function startPublic() {
    stopPublic();
    if (!cfg.public.enabled) { state.public.error = ''; return; }
    if (!state.ip) { state.public.error = '未找到局域网 IPv4 地址，无法启动公网隧道'; return; }
    if (cfg.public.requireAuth && cfg.gate.public !== false && !cfg.public.passwordHash) {
      state.public.error = '请先设置公网用户名和密码，或关闭“需要用户名密码”';
      return;
    }
    state.public.starting = true;
    state.public.error = '';
    let server = null;
    try {
      server = createProxy({ token: cfg.public.token, publicMode: true, requireAuth: cfg.public.requireAuth });
      if (!server) { state.public.error = state.error || '无法创建公网代理'; state.public.starting = false; return; }
      const port = await listen(server, '127.0.0.1', PUBLIC_PORT_START, PUBLIC_PORT_SPAN, '公网代理');
      if (state.disposed) { try { server.close(); } catch {} state.public.starting = false; return; }
      state.public.server = server;
      state.public.port = port;
      if (!fs.existsSync(CLOUDFLARED_BIN)) {
        state.public.error = 'cloudflared 二进制未找到：vendor/cloudflared-linux-arm64';
        stopPublic();
        return;
      }
      try { fs.chmodSync(CLOUDFLARED_BIN, 0o755); } catch {}
      const proc = spawn(CLOUDFLARED_BIN, ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', `http://127.0.0.1:${port}`], { stdio: ['ignore', 'pipe', 'pipe'] });
      state.public.tunnel = proc;
      state.public.provider = 'cloudflared';
      state.public.url = '';
      let buffer = '';
      const onData = (chunk) => {
        if (state.public.tunnel !== proc) return;
        buffer = (buffer + String(chunk)).slice(-30000);
        const m = buffer.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
        if (m) {
          state.public.url = m[0].toLowerCase();
          state.public.error = '';
          state.public.starting = false;
          try { console.log(`[dsh-lan-qq] public entry: ${publicUrlOf()}`); } catch {}
        }
      };
      proc.stdout.on('data', onData);
      proc.stderr.on('data', onData);
      proc.on('error', (err) => {
        if (state.public.tunnel === proc) {
          state.public.error = 'Cloudflare 隧道启动失败：' + String((err && err.message) || err);
          state.public.starting = false;
          state.public.tunnel = null;
          if (!state.disposed && cfg.public.enabled) {
            state.public.provider = '';
            startServeoFallback(state.public.port).catch(() => {});
          }
        }
      });
      proc.on('exit', (code) => {
        if (state.public.tunnel !== proc) return;
        state.public.tunnel = null;
        state.public.url = '';
        state.public.starting = false;
        if (!state.disposed && cfg.public.enabled) {
          state.public.error = 'Cloudflare 隧道退出（' + (code ?? '?') + '），尝试备用 SSH 隧道…';
          state.public.provider = '';
          startServeoFallback(state.public.port).then((ok) => {
            if (!ok && !state.public.error) state.public.error = 'Cloudflare 与备用 SSH 隧道都未能启动';
          });
        }
      });
      const timer = setTimeout(() => {
        if (state.public.tunnel === proc && !state.public.url) {
          state.public.starting = false;
          state.public.error = 'Cloudflare 隧道启动超时（没有取得 trycloudflare.com 地址）';
          try { proc.kill('SIGTERM'); } catch {}
        }
      }, 30000);
      if (timer && typeof timer.unref === 'function') timer.unref();
    } catch (err) {
      state.public.starting = false;
      state.public.error = '启动公网访问失败：' + String((err && err.message) || err);
      stopPublic();
    }
  }

  async function restartPublic() {
    stopPublic();
    await startPublic();
  }

  async function startProxy() {
    if (state.disposed) return;
    if (state.ip) {
      const server = createProxy({ token: cfg.token });
      if (server) {
        try {
          state.port = await listen(server, state.ip, PORT_START, PORT_SPAN, '局域网');
          if (state.disposed) { try { server.close(); } catch {} return; }
          state.server = server;
          state.error = '';
          server.on('close', () => { if (state.server === server) { state.server = null; state.port = 0; } });
          try { console.log(`[dsh-lan-qq] LAN entry: ${urlOf()} -> ${state.target}`); } catch {}
        } catch (err) {
          state.error = `启动局域网代理失败：${(err && err.message) || err}`;
          try { server.close(); } catch {}
        }
      }
    } else {
      state.error = '未找到局域网 IPv4 地址（请先连接 Wi-Fi）';
    }
    if (cfg.public.enabled) await startPublic();
    startPublicHealth();
  }

  // ---------- routes for the settings UI ----------
  const isLocalHost = (req) => {
    try {
      const host = String(req.headers.host || '').split(':')[0].replace(/^\[|\]$/g, '');
      return host === '127.0.0.1' || host === 'localhost' || host === '::1' || host === state.ip;
    } catch { return false; }
  };
  const guard = (req, res) => {
    if (isProxyRequest(req)) { sendJson(res, 403, { ok: false, error: 'forbidden' }); return false; }
    if (!isLocalHost(req)) { sendJson(res, 403, { ok: false, error: 'forbidden' }); return false; }
    if (req.headers['sec-fetch-site'] === 'cross-site') { sendJson(res, 403, { ok: false, error: 'cross-site request refused' }); return false; }
    let rejected = true;
    try {
      const verdict = typeof connection.requestRejection === 'function'
        ? connection.requestRejection(req)
        : ('rejection' in connection.admit(req) ? connection.admit(req).rejection : undefined);
      rejected = verdict !== undefined && verdict !== null && verdict !== false;
    } catch { rejected = true; }
    if (rejected) { sendJson(res, 401, { ok: false, error: 'unauthorized' }); return false; }
    return true;
  };

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/state',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'GET') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      const view = stateView();
      view.secretSet = Boolean(await getSecret());
      sendJson(res, 200, view);
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/public',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      try {
        const body = await readJson(req);
        if (typeof body.enabled === 'boolean') cfg.public.enabled = body.enabled;
        if (typeof body.requireAuth === 'boolean') cfg.public.requireAuth = body.requireAuth;
        const dflt = defaultAccount(cfg);
        if (typeof body.username === 'string') {
          const name = body.username.trim();
          if (name && dflt && !cfg.accounts.some((a) => a.id !== dflt.id && a.username === name)) { dflt.username = name; dflt.updatedAt = Date.now(); }
        }
        if (typeof body.password === 'string' && body.password !== '' && dflt) {
          const hashed = hashPassword(body.password);
          dflt.passwordSalt = hashed.salt;
          dflt.passwordHash = hashed.hash;
          dflt.updatedAt = Date.now();
        }
        syncPublicAccount(cfg);
        if (body.resetToken === true) { const t = randomBytes(18).toString('base64url'); cfg.token = t; cfg.public.token = t; }
        if (cfg.public.enabled && cfg.public.requireAuth && cfg.gate.public !== false && !cfg.public.passwordHash) {
          sendJson(res, 400, { ok: false, error: '启用公网前请先设置用户名和密码' });
          return;
        }
        saveConfig(cfg);
        await restartPublic();
        const view = stateView();
        view.secretSet = Boolean(await getSecret());
        sendJson(res, 200, view);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String((err && err.message) || err) });
      }
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/accounts',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      try {
        const body = await readJson(req);
        const action = String(body.action || '');
        if (action === 'add') {
          const name = String(body.username || '').trim();
          if (!name) { sendJson(res, 400, { ok: false, error: '请输入账户名' }); return; }
          if (findAccountByName(cfg, name)) { sendJson(res, 400, { ok: false, error: '账户名已存在' }); return; }
          if (typeof body.password !== 'string' || body.password === '') { sendJson(res, 400, { ok: false, error: '请输入密码' }); return; }
          const hashed = hashPassword(body.password);
          const now = Date.now();
          cfg.accounts.push({ id: newAccountId(), username: name, passwordSalt: hashed.salt, passwordHash: hashed.hash, createdAt: now, updatedAt: now, default: false });
          saveConfig(cfg);
        } else if (action === 'update') {
          const a = findAccountById(cfg, String(body.id || ''));
          if (!a) { sendJson(res, 404, { ok: false, error: '账户不存在' }); return; }
          if (body.username !== undefined) {
            const name = String(body.username || '').trim();
            if (!name) { sendJson(res, 400, { ok: false, error: '账户名不能为空' }); return; }
            if (cfg.accounts.some((x) => x.id !== a.id && x.username === name)) { sendJson(res, 400, { ok: false, error: '账户名已存在' }); return; }
            a.username = name;
          }
          if (typeof body.password === 'string' && body.password !== '') {
            const hashed = hashPassword(body.password); a.passwordSalt = hashed.salt; a.passwordHash = hashed.hash;
          }
          a.updatedAt = Date.now();
          syncPublicAccount(cfg);
          saveConfig(cfg);
        } else if (action === 'remove') {
          const id = String(body.id || '');
          if (cfg.accounts.length <= 1) { sendJson(res, 400, { ok: false, error: '至少保留一个账户' }); return; }
          const target = findAccountById(cfg, id);
          if (!target) { sendJson(res, 404, { ok: false, error: '账户不存在' }); return; }
          cfg.accounts = cfg.accounts.filter((a) => a.id !== id);
          cfg.devices = cfg.devices.filter((d) => d.accountId !== id);
          if (target.default) { cfg.accounts[0].default = true; }
          syncPublicAccount(cfg);
          saveConfig(cfg);
        } else if (action === 'default') {
          const target = findAccountById(cfg, String(body.id || ''));
          if (!target) { sendJson(res, 404, { ok: false, error: '账户不存在' }); return; }
          cfg.accounts.forEach((a) => { a.default = a.id === target.id; });
          syncPublicAccount(cfg);
          saveConfig(cfg);
        } else {
          sendJson(res, 400, { ok: false, error: 'unknown action' }); return;
        }
        const view = stateView();
        view.secretSet = Boolean(await getSecret());
        sendJson(res, 200, view);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String((err && err.message) || err) });
      }
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/qq',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      try {
        const body = await readJson(req);
        if (typeof body.appId === 'string') cfg.qq.appId = body.appId.trim();
        if (typeof body.appSecret === 'string' && body.appSecret.trim() !== '') await setSecret(body.appSecret.trim());
        cfg.qq.lastError = '';
        saveConfig(cfg);
        await connectGateway().catch((err) => { gw.error = String((err && err.message) || err); });
        const view = stateView();
        view.secretSet = Boolean(await getSecret());
        sendJson(res, 200, view);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String((err && err.message) || err) });
      }
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/gate-info',
    handler: (req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      let mode = 'local';
      if (isProxyRequest(req)) mode = String(req.headers['x-dsh-open-entry'] || '') || 'lan';
      const locked = mode === 'public' ? cfg.public.requireAuth === true : mode === 'lan' ? cfg.access.lan === true : mode === 'local' ? cfg.access.local === true : false;
      let covered = mode === 'public' ? cfg.gate.public !== false : mode === 'lan' ? cfg.gate.lan !== false : mode === 'local' ? cfg.gate.local !== false : false;
      const required = locked && covered;
      sendJson(res, 200, { required, covered, loginEnter: cfg.loginEnter === true, valid: hasGateCookie(req) });
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/_dsh_gate_unlock',
    handler: async (req, res) => {
      if (req.method !== 'POST') { res.writeHead(405); res.end('method not allowed'); return; }
      await handleGateUnlock(req, res);
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/gate-auto',
    handler: async (req, res) => {
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      try {
        let enabled = false;
        try { const body = await readJson(req); enabled = body.enabled === true; } catch (err) {}
        const device = deviceFromRequest(req);
        if (enabled) {
          if (!device) { sendJson(res, 400, { ok: false, error: 'no current device' }); return; }
          device.auto = true;
          saveConfig(cfg);
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': gateCookieHeader(req, device.id, true), 'Cache-Control': 'no-store' });
          res.end('{"ok":true}');
          return;
        }
        if (device) {
          cfg.devices = cfg.devices.filter((d) => d.id !== device.id);
          saveConfig(cfg);
        }
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Set-Cookie': clearGateCookieHeader(req), 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, removed: Boolean(device) }));
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String((err && err.message) || err) });
      }
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/devices/revoke',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      try {
        const body = await readJson(req);
        const id = String(body.id || '');
        if (!id) { sendJson(res, 400, { ok: false, error: 'missing device id' }); return; }
        const before = cfg.devices.length;
        cfg.devices = cfg.devices.filter((d) => d.id !== id);
        saveConfig(cfg);
        const view = stateView();
        view.removed = before - cfg.devices.length;
        view.secretSet = Boolean(await getSecret());
        sendJson(res, 200, view);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String((err && err.message) || err) });
      }
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/locks',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      try {
        const body = await readJson(req);
        const next = {
          lan: typeof body.lan === 'boolean' ? body.lan : cfg.access.lan === true,
          public: typeof body.public === 'boolean' ? body.public : cfg.public.requireAuth === true,
          local: typeof body.local === 'boolean' ? body.local : cfg.access.local === true,
        };
        const cover = {
          lan: body.cover && typeof body.cover.lan === 'boolean' ? body.cover.lan : cfg.gate.lan !== false,
          local: body.cover && typeof body.cover.local === 'boolean' ? body.cover.local : cfg.gate.local !== false,
          public: body.cover && typeof body.cover.public === 'boolean' ? body.cover.public : cfg.gate.public !== false,
        };
        const ignore = {
          lan: body.ignoreToken && typeof body.ignoreToken.lan === 'boolean' ? body.ignoreToken.lan : cfg.ignoreToken.lan === true,
          local: body.ignoreToken && typeof body.ignoreToken.local === 'boolean' ? body.ignoreToken.local : cfg.ignoreToken.local === true,
          public: body.ignoreToken && typeof body.ignoreToken.public === 'boolean' ? body.ignoreToken.public : cfg.ignoreToken.public === true,
        };
        if (((next.lan && cover.lan) || (next.public && cover.public) || (next.local && cover.local)) && !cfg.public.passwordHash) {
          sendJson(res, 400, { ok: false, error: '开启任何入口锁之前，请先设置用户名和密码' });
          return;
        }
        cfg.access.lan = next.lan;
        cfg.access.local = next.local;
        cfg.public.requireAuth = next.public;
        cfg.gate.lan = cover.lan;
        cfg.gate.local = cover.local;
        cfg.gate.public = cover.public;
        cfg.ignoreToken.lan = ignore.lan;
        cfg.ignoreToken.local = ignore.local;
        cfg.ignoreToken.public = ignore.public;
        if (typeof body.loginEnter === 'boolean') cfg.loginEnter = body.loginEnter;
        saveConfig(cfg);
        const view = stateView();
        view.secretSet = Boolean(await getSecret());
        sendJson(res, 200, view);
      } catch (err) {
        sendJson(res, 400, { ok: false, error: String((err && err.message) || err) });
      }
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/public/retry',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      if (!cfg.public.enabled) { sendJson(res, 400, { ok: false, error: '公网访问未启用' }); return; }
      state.public.error = '正在重新获取公网地址…';
      await restartPublic();
      const view = stateView();
      view.secretSet = Boolean(await getSecret());
      sendJson(res, 200, view);
    },
  }));

  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/reconnect',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      await connectGateway().catch((err) => { gw.error = String((err && err.message) || err); });
      const view = stateView();
      view.secretSet = Boolean(await getSecret());
      sendJson(res, 200, view);
    },
  }));

  // Compatibility alias for pages cached before the QQ flow switched to gateway replies.
  ctx.effect(() => webServer.register({
    kind: 'exact', path: '/dsh-lan/send',
    handler: async (req, res) => {
      if (!guard(req, res)) return;
      if (req.method !== 'POST') { sendJson(res, 405, { ok: false, error: 'method not allowed' }); return; }
      await connectGateway().catch((err) => { gw.error = String((err && err.message) || err); });
      const view = stateView();
      view.secretSet = Boolean(await getSecret());
      sendJson(res, 200, view);
    },
  }));

  ctx.effect(() => () => {
    state.disposed = true;
    if (publicHealthTimer) { clearInterval(publicHealthTimer); publicHealthTimer = null; }
    stopGateway();
    stopPublic();
    const server = state.server;
    state.server = null;
    if (server) {
      try { if (typeof server.closeAllConnections === 'function') server.closeAllConnections(); } catch {}
      try { server.close(); } catch {}
    }
    state.port = 0;
  });

  // Start the proxy first (replies need a URL), then the QQ gateway.
  ctx.effect(() => webServer.tapIndex(injectBootGate));

  // 本机入口锁：包住 DSH 自己的准入检查。代理内部请求带签名头，不受影响。
  if (typeof connection.requestRejection === 'function') {
    const originalRequestRejection = connection.requestRejection.bind(connection);
    connection.requestRejection = function (req) {
      if (cfg.access.local && cfg.gate.local !== false && !isProxyRequest(req) && !hasGateCookie(req)) return 401;
      return originalRequestRejection(req);
    };
    ctx.effect(() => () => { connection.requestRejection = originalRequestRejection; });
  }

  startProxy().then(() => {
    if (state.disposed) return;
    return connectGateway();
  }).then(() => {
    if (state.disposed) return;
    setTimeout(() => { notifyRestart().catch(() => {}); }, 1500);
  }).catch((err) => {
    if (!state.error) state.error = String((err && err.message) || err);
    if (!gw.error) gw.error = String((err && err.message) || err);
  });
}
