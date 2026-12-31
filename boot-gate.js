(function () {
  var ready = (globalThis.__DSH_BOOT_READY__ ??= Promise.withResolvers());
  var KEY = 'dsh-open-remember';
  var injected = false;
  var observer = null;

  function readSaved() {
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (err) { return null; }
  }
  function writeSaved(remember, auto, username, password) {
    try {
      if (remember || auto) localStorage.setItem(KEY, JSON.stringify({ username: username, password: password, auto: auto }));
      else localStorage.removeItem(KEY);
    } catch (err) {}
  }
  function style() {
    if (document.getElementById('dsh-gate-style')) return;
    var s = document.createElement('style');
    s.id = 'dsh-gate-style';
    s.textContent = `
.dsh-gate { width: 300px; max-width: 86vw; display: flex; flex-direction: column; align-items: center; margin-top: 2px; }
.dsh-gate .field { position: relative; width: 100%; margin-bottom: 14px; }
.dsh-gate input.input { width: 100%; height: 40px; border-radius: 21px; border: 1px solid #0f1115; background: transparent; color: #0f1115; padding: 0 17px; font: inherit; font-size: 12.5px; outline: none; }
.dsh-gate input.input::placeholder { color: #81858c; }
.dsh-gate input.input:focus { box-shadow: 0 0 0 2px rgba(128,128,128,.18); }
.dsh-gate .field input.input { padding-right: 42px; }
.dsh-gate .eye { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); width: 25px; height: 25px; border: 0; background: transparent; padding: 0; cursor: pointer; color: #81858c; display: flex; align-items: center; justify-content: center; }
.dsh-gate .eye svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.dsh-gate .eye .off { display: none; }
.dsh-gate .eye.on .off { display: block; }
.dsh-gate .eye.on .on { display: none; }
.dsh-gate .eye .x { display: none; }
.dsh-gate .eye.clear .x { display: block; }
.dsh-gate .eye.clear .on, .dsh-gate .eye.clear .off { display: none; }
.dsh-gate .opts { width: 100%; display: flex; justify-content: space-between; align-items: center; margin: 1px 0 14px; padding: 0 5px; font-size: 11.5px; color: #61666b; }
.dsh-gate .opt { display: flex; align-items: center; gap: 6px; cursor: pointer; }
.dsh-gate .opt input { accent-color: #0f1115; margin: 0; }
.dsh-gate .btn { width: 100%; height: 40px; border: 0; border-radius: 21px; background: #0f1115; color: #fff; font: inherit; font-size: 12.5px; font-weight: 650; cursor: pointer; margin-top: 2px; }
.dsh-gate .btn:disabled { opacity: .6; cursor: default; }
.dsh-gate .err { width: 100%; font-size: 11px; color: #b42318; margin-bottom: 12px; line-height: 1.5; text-align: center; }
.dsh-gate .verify { display: none; color: #61666b; font-size: 12px; margin-top: 10px; }
.dsh-gate.verifying .field, .dsh-gate.verifying .opts, .dsh-gate.verifying .btn { display: none; }
.dsh-gate.verifying .verify { display: block; }
.dsh-gate .small { font-size: 10.5px; color: #61666b; line-height: 1.6; margin-top: 15px; text-align: center; }
body[data-ds-dark-theme] .dsh-gate input.input { border-color: #f9fafb; color: #f9fafb; }
body[data-ds-dark-theme] .dsh-gate input.input::placeholder { color: #adb2b8; }
body[data-ds-dark-theme] .dsh-gate .opts { color: #cfd3d6; }
body[data-ds-dark-theme] .dsh-gate .opt input { accent-color: #f9fafb; }
body[data-ds-dark-theme] .dsh-gate .btn { background: #f9fafb; color: #0e1012; }
body[data-ds-dark-theme] .dsh-gate .err { color: #ff8a8a; }
body[data-ds-dark-theme] .dsh-gate .verify, body[data-ds-dark-theme] .dsh-gate .small { color: #cfd3d6; }
`;
    document.head.appendChild(s);
  }
  function markClear(e) { e.classList.add('clear'); e.setAttribute('aria-label', '清空记住的密码'); }
  function bind(form) {
    var u = form.querySelector('#dsh-gate-user'), p = form.querySelector('#dsh-gate-pw');
    var e = form.querySelector('#dsh-gate-eye'), b = form.querySelector('#dsh-gate-go');
    var r = form.querySelector('#dsh-gate-remember'), a = form.querySelector('#dsh-gate-auto');
    var err = form.querySelector('.err'), saved = readSaved();
    if (saved && typeof saved.password === 'string') {
      u.value = saved.username || ''; p.value = saved.password; p.type = 'password';
      if (saved.auto === true) markClear(e);
      r.checked = true;
    }
    e.addEventListener('click', function () {
      if (e.classList.contains('clear')) {
        p.value = ''; p.type = 'password'; e.classList.remove('clear'); e.classList.remove('on');
        e.setAttribute('aria-label', '显示密码');
        try { localStorage.removeItem(KEY); } catch (x) {}
        saved = null; r.checked = false; a.checked = false; p.focus(); return;
      }
      var show = p.type === 'password';
      p.type = show ? 'text' : 'password'; e.classList.toggle('on', show);
      e.setAttribute('aria-label', show ? '隐藏密码' : '显示密码'); p.focus();
    });
    p.addEventListener('input', function () {
      if (saved && p.value !== saved.password) { e.classList.remove('clear'); e.classList.remove('on'); e.setAttribute('aria-label', '显示密码'); }
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (form.classList.contains('verifying')) return;
      err.textContent = '';
      form.classList.add('verifying');
      b.disabled = true;
      writeSaved(r.checked, a.checked, u.value, p.value);
      var body = new URLSearchParams(new FormData(form));
      body.set('next', '/');
      fetch('/_dsh_gate_unlock', { method: 'POST', headers: { 'x-dsh-gate-json': '1' }, body: body, credentials: 'same-origin', cache: 'no-store' })
        .then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!res.ok) throw new Error(data.error || '用户名或密码不正确。');
            form.remove();
            if (observer) { observer.disconnect(); observer = null; }
            ready.resolve();
          });
        })
        .catch(function (x) {
          if (!readSaved() || !(saved && saved.auto === true)) {
            form.classList.remove('verifying'); b.disabled = false;
          } else {
            form.classList.remove('verifying'); b.disabled = false;
          }
          err.textContent = String((x && x.message) || '登录失败，请重试。');
        });
    });
  }
  function install() {
    var boot = document.querySelector('[data-dsh-boot]');
    if (!boot) return false;
    var card = boot.firstElementChild || boot;
    if (card.querySelector('.dsh-gate')) return true;
    style();
    var form = document.createElement('form');
    form.className = 'dsh-gate';
    form.method = 'post'; form.action = '/_dsh_gate_unlock';
    form.innerHTML = '<input type="hidden" name="next" value="/">'
      + '<div class="err"></div>'
      + '<div class="field"><input id="dsh-gate-user" class="input" name="username" type="text" placeholder="用户名" autocomplete="username" autocapitalize="off" spellcheck="false" required></div>'
      + '<div class="field"><input id="dsh-gate-pw" class="input" name="password" type="password" placeholder="密码" autocomplete="current-password" required><button type="button" id="dsh-gate-eye" class="eye" aria-label="显示密码"><svg class="on" viewBox="0 0 24 24"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.5"/></svg><svg class="off" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.2A10.7 10.7 0 0112 6c6 0 9.5 6 9.5 6a17.6 17.6 0 01-3.1 3.7M6.2 6.4C4 8 2.5 12 2.5 12s3.5 6 9.5 6c1.3 0 2.5-.3 3.6-.7"/></svg><svg class="x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<div class="opts"><label class="opt"><input type="checkbox" id="dsh-gate-remember" name="remember" value="1"> 记住密码</label><label class="opt"><input type="checkbox" id="dsh-gate-auto" name="auto" value="1"> 自动登录</label></div>'
      + '<button class="btn" type="submit" id="dsh-gate-go">确认并继续</button>'
      + '<div class="verify">正在验证并加载 DSH…</div>'
      + '<div class="small">验证在本机完成。记住密码仅保存在此浏览器本地。</div>';
    card.appendChild(form);
    bind(form);
    return true;
  }
  function waitForBoot() {
    if (injected) return;
    if (install()) { injected = true; return; }
    observer = new MutationObserver(function () { if (install()) { injected = true; observer.disconnect(); observer = null; } });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }
  fetch('/dsh-lan/gate-info', { headers: { 'x-dsh-gate-info': '1' }, credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (info) {
      if (!info || info.required !== true || info.valid === true) { ready.resolve(); return; }
      waitForBoot();
    })
    .catch(function () {
      waitForBoot();
    });
})();