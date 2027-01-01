window.__ModuleLoader__.load({
  id: 'dsh-lan-qq-bridge',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect } = React;

    const C = {
      primary: 'var(--dsw-alias-label-primary, currentColor)',
      secondary: 'var(--dsw-alias-label-secondary, rgba(128,128,128,.9))',
      border: 'var(--dsw-alias-border-l1, rgba(128,128,128,.35))',
      bg1: 'var(--dsw-alias-bg-layer-1, rgba(128,128,128,.08))',
      bg2: 'var(--dsw-alias-bg-layer-2, rgba(128,128,128,.14))',
      // --dsw-alias-brand-primary 在暗色主题下是近白色，用作按钮底色会让白字消失在白底里；
      // 主按钮统一使用静态蓝（明暗主题一致，白字对比度足够）。
      brand: 'var(--dsw-static-blue-600, #2563eb)',
      err: 'var(--dsw-alias-state-error-primary, #ef4444)',
      ok: 'var(--dsw-alias-state-success-primary, #10b981)',
    };
    const panel = {
      display: 'flex', flexDirection: 'column', gap: 10, padding: 14, borderRadius: 12,
      border: `1px solid ${C.border}`, background: C.bg1, color: C.primary, fontSize: 13,
      lineHeight: 1.55, maxWidth: 620,
    };
    const input = {
      width: '100%', boxSizing: 'border-box', padding: '6px 8px', borderRadius: 8,
      border: `1px solid ${C.border}`, background: C.bg2, color: C.primary, fontSize: 13, outline: 'none',
    };
    const btn = {
      padding: '6px 12px', borderRadius: 8, border: `1px solid ${C.border}`,
      background: 'transparent', color: C.primary, cursor: 'pointer', fontSize: 13,
    };
    const btnPrimary = Object.assign({}, btn, { background: C.brand, borderColor: C.brand, color: '#fff' });
    const btnDisabled = Object.assign({}, btn, { opacity: 0.38, cursor: 'not-allowed' });
    const codeBox = {
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontSize: 12,
      padding: '8px 10px', borderRadius: 8, background: C.bg2, wordBreak: 'break-all',
      userSelect: 'all', color: C.primary,
    };
    const row = { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' };

    async function copyText(text) {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
      } catch {}
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy');
        ta.remove(); return ok;
      } catch { return false; }
    }

    function Field({ label, hint, children }) {
      return h('label', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
        h('span', { style: { color: C.primary, fontSize: 12.5 } }, label),
        children,
        hint ? h('span', { style: { color: C.secondary, fontSize: 11.5 } }, hint) : null);
    }

    function LANQQSettings() {
      const [data, setData] = useState(null);
      const [loadError, setLoadError] = useState('');
      const [appId, setAppId] = useState('');
      const [secret, setSecret] = useState('');
      const [pubEnabled, setPubEnabled] = useState(false);
      const [pubRequireAuth, setPubRequireAuth] = useState(true);
      const [lanLock, setLanLock] = useState(false);
      const [localLock, setLocalLock] = useState(false);
      const [coverLan, setCoverLan] = useState(true);
      const [coverLocal, setCoverLocal] = useState(true);
      const [coverPublic, setCoverPublic] = useState(true);
      const [loginEnter, setLoginEnter] = useState(false);
      const [ignoreLan, setIgnoreLan] = useState(false);
      const [ignoreLocal, setIgnoreLocal] = useState(false);
      const [ignorePublic, setIgnorePublic] = useState(false);
      const [pubUser, setPubUser] = useState('');
      const [pubPassword, setPubPassword] = useState('');
      const [accName, setAccName] = useState('');
      const [accPassword, setAccPassword] = useState('');
      const [busy, setBusy] = useState('');
      const [notice, setNotice] = useState('');
      const [copied, setCopied] = useState('');

      function apply(j, resetForm) {
        setData(j);
        if (resetForm) {
          setAppId(j.qq?.appId || '');
          setSecret('');
          setPubEnabled(j.public?.enabled === true);
          setPubRequireAuth(j.locks ? j.locks.public === true : j.public?.requireAuth !== false);
          setLanLock(j.locks ? j.locks.lan === true : false);
          setLocalLock(j.locks ? j.locks.local === true : false);
          setCoverLan(j.gate ? j.gate.lan !== false : true);
          setCoverLocal(j.gate ? j.gate.local !== false : true);
          setCoverPublic(j.gate ? j.gate.public !== false : true);
          setLoginEnter(j.loginEnter === true);
          setIgnoreLan(j.ignoreToken ? j.ignoreToken.lan === true : false);
          setIgnoreLocal(j.ignoreToken ? j.ignoreToken.local === true : false);
          setIgnorePublic(j.ignoreToken ? j.ignoreToken.public === true : false);
          setPubUser('');
          setPubPassword('');
        }
      }

      async function refresh(resetForm) {
        try {
          const r = await fetch('/dsh-lan/state', { cache: 'no-store' });
          const j = await r.json().catch(() => null);
          if (!r.ok || !j) throw new Error((j && j.error) || `HTTP ${r.status}`);
          apply(j, resetForm !== false);
          setLoadError('');
        } catch (err) {
          setLoadError(String((err && err.message) || err));
        }
      }

      useEffect(() => {
        refresh(true);
        const t = setTimeout(() => refresh(false), 1500);
        return () => clearTimeout(t);
      }, []);

      useEffect(() => {
        if (!data || !data.public || !data.public.starting) return undefined;
        const t = setInterval(() => refresh(false), 2000);
        return () => clearInterval(t);
      }, [data && data.public && data.public.starting]);
      useEffect(() => {
        if (!data || !data.public || !data.public.enabled) return undefined;
        const t = setInterval(() => refresh(false), 8000);
        return () => clearInterval(t);
      }, [data && data.public && data.public.enabled]);

      async function post(path, payload, label) {
        setBusy(label); setNotice(''); setLoadError('');
        try {
          const r = await fetch(path, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload || {}),
          });
          const j = await r.json().catch(() => null);
          if (j) apply(j, false);
          if (!r.ok) throw new Error((j && j.error) || `HTTP ${r.status}`);
          if (payload && payload.appSecret !== undefined) setSecret('');
          if (payload && payload.password !== undefined) setPubPassword('');
          if (path === '/dsh-lan/accounts') { setAccName(''); setAccPassword(''); }
          if (path === '/dsh-lan/reconnect') setNotice(label + '已执行');
          else setNotice(label + '成功');
          if (path === '/dsh-lan/qq' || path === '/dsh-lan/reconnect') setTimeout(() => refresh(false), 1800);
        } catch (err) {
          setNotice(label + '失败：' + String((err && err.message) || err));
        } finally {
          setBusy('');
        }
      }

      async function doCopy(text, tag) {
        const ok = await copyText(text);
        setCopied(ok ? tag : '复制失败，请长按选择');
        setTimeout(() => setCopied(''), 1800);
      }

      if (!data && !loadError) return h('div', { style: panel }, '正在读取局域网入口…');
      if (!data) {
        return h('div', { style: panel },
          h('div', { style: { color: C.err } }, '读取失败：' + loadError),
          h('div', { style: row }, h('button', { style: btn, onClick: () => refresh(true) }, '重试')));
      }

      const lan = data.lan || {};
      const qq = data.qq || {};
      const pub = data.public || {};
      const allLocked = pubRequireAuth && lanLock && localLock;
      const stripToken = function(u){ if (!u) return ''; try { const x = new URL(u); x.searchParams.delete('token'); return x.toString(); } catch { return u; } };
      const url = !lan.url ? '' : (ignoreLan ? stripToken(lan.url) : lan.url);
      const pubUrl = !pub.url ? '' : (ignorePublic ? stripToken(pub.url) : pub.url);
      const gwText = qq.gatewayOk ? '已连接' : (!qq.appId ? '未绑定' : (qq.gatewayError ? '未连接' : '连接中…'));
      const lastMsg = qq.lastMessageAt ? new Date(qq.lastMessageAt).toLocaleString() : '';
      const lastReply = qq.lastReplyAt ? new Date(qq.lastReplyAt).toLocaleString() : '';

      return h('div', { style: panel },
        h('div', { style: { fontSize: 15, fontWeight: 600 } }, 'DSH 开放网关'),
        h('div', { style: { color: C.secondary, fontSize: 12 } },
          'DSH 仍只监听本机，由本插件在局域网地址上开一个带 Token 校验的入口；打开的仍是同一个 DSH 网页（沿用 DSH 自己的登录 Cookie）。'),

        lan.error ? h('div', { style: { color: C.err } }, lan.error) : null,
        !url
          ? h('div', { style: { color: C.secondary } }, lan.error ? '' : '正在启动局域网入口…')
          : h(React.Fragment, null,
            h('div', { style: { fontSize: 12.5, color: C.secondary } }, '手机 / 电脑在同一 Wi-Fi 下打开：'),
            h('div', { style: codeBox }, url),
            h('div', { style: row },
              h('button', { style: btnPrimary, onClick: () => doCopy(url, '已复制完整链接') }, '复制链接'),
              h('button', { style: ignoreLan ? btnDisabled : btn, disabled: ignoreLan, title: ignoreLan ? '已开启忽略 Token' : '', onClick: () => doCopy(lan.token, '已复制 Token') }, '复制 Token')),
            h('div', { style: { color: C.secondary, fontSize: 11.5 } },
              `局域网 IP ${lan.ip} · 端口 ${lan.port} · 转发到 ${lan.target || '本机 DSH'}`)),

        h('div', { style: { height: 1, background: C.border, margin: '4px 0' } }),

        h('div', { style: { fontSize: 15, fontWeight: 600 } }, '加载界面与访问锁'),
        h('div', { style: { color: C.secondary, fontSize: 12 } }, '替换且上锁的入口显示登录界面；替换但未上锁的入口显示“进入”按钮；未替换界面时，即使上锁也直接加载，上锁不生效。'),
        (function(){
          var items = [
            { key: 'lan', name: '局域网', cover: coverLan, setCover: setCoverLan, ignore: ignoreLan, setIgnore: setIgnoreLan, locked: lanLock, setLocked: setLanLock },
            { key: 'local', name: '本机', cover: coverLocal, setCover: setCoverLocal, ignore: ignoreLocal, setIgnore: setIgnoreLocal, locked: localLock, setLocked: setLocalLock },
            { key: 'public', name: '公网', cover: coverPublic, setCover: setCoverPublic, ignore: ignorePublic, setIgnore: setIgnorePublic, locked: pubRequireAuth, setLocked: setPubRequireAuth },
          ];
          var cell = { padding: '0 4px', textAlign: 'center', fontSize: 12, minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' };
          var nameCell = Object.assign({}, cell, { textAlign: 'center', fontWeight: 500 });
          var lockSvg = function(locked){ return h('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true' },
            h('rect', { x: 5, y: 11, width: 14, height: 9, rx: 2 }),
            h('path', { d: locked ? 'M8 11V8a4 4 0 018 0v3' : 'M8 11V8a4 4 0 017.5-2' })); };
          return h('div', { style: { border: '1px solid ' + C.border, borderRadius: 10, overflow: 'hidden', width: '100%' } },
            h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 68px 92px 52px', alignItems: 'stretch', background: C.bg2, height: 44, borderBottom: '1px solid ' + C.border } },
              h('div', { style: Object.assign({}, nameCell, { fontWeight: 600 }) }, '入口'),
              h('div', { style: Object.assign({}, cell, { fontWeight: 600 }) }, '替换'),
              h('div', { style: Object.assign({}, cell, { fontWeight: 600 }) }, '忽略Token'),
              h('div', { style: Object.assign({}, cell, { fontWeight: 600 }) }, '锁')),
            ...items.map(function(it, idx){ return h('div', { key: it.key, style: { display: 'grid', gridTemplateColumns: '1fr 68px 92px 52px', alignItems: 'stretch', height: 54, borderBottom: idx === items.length - 1 ? 'none' : '1px solid ' + C.border } },
              h('div', { style: nameCell }, it.name),
              h('div', { style: cell }, h('input', { type: 'checkbox', checked: it.cover, style: { margin: 0, width: 17, height: 17, verticalAlign: 'middle', accentColor: C.brand, cursor: 'pointer' }, onChange: function(e){ it.setCover(e.target.checked); } })),
              h('div', { style: cell }, h('input', { type: 'checkbox', checked: it.ignore, title: '忽略 Token', style: { margin: 0, width: 17, height: 17, verticalAlign: 'middle', accentColor: C.brand, cursor: 'pointer' }, onChange: function(e){ it.setIgnore(e.target.checked); } })),
              h('div', { style: cell }, h('button', { title: it.locked ? '点击解锁' : '点击上锁', 'aria-label': it.locked ? '点击解锁' : '点击上锁', style: Object.assign({}, it.locked ? btnPrimary : btn, { width: 40, height: 34, padding: 0, borderRadius: 9, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }), disabled: busy !== '', onClick: function(){ it.setLocked(!it.locked); } }, lockSvg(it.locked)))
            ); })
          );
        })(),
        h('div', { style: { color: C.secondary, fontSize: 11.5, lineHeight: 1.55 } }, '忽略 Token：勾选后入口链接不需要再接 ?token=...，Token 会隐藏、相关按钮置灰；代理会自动用 DSH 启动令牌换取登录 Cookie。登录门禁和上锁仍然有效。未勾选时必须带正确 Token，且局域网与公网使用同一个 Token。'),
        h('div', { style: { color: C.secondary, fontSize: 11.5, lineHeight: 1.55 } }, '本机上锁后，在这台手机上直接打开 DSH 也需要输入用户名和密码；请先确认凭据已记住。'),
        h('label', { style: { display: 'flex', gap: 8, alignItems: 'center', fontSize: 12.5 } }, h('input', { type: 'checkbox', checked: loginEnter, onChange: (e) => setLoginEnter(e.target.checked) }), '登录即进入'),
        h('div', { style: { color: C.secondary, fontSize: 11.5, lineHeight: 1.55 } }, '作用于全部入口：勾选后登录成功直接加载 DSH，已登录设备刷新也直接进入；未勾选时停在“进入”按钮，需要手动点击。'),
        h('div', { style: row }, h('button', { style: btnPrimary, disabled: busy !== '', onClick: () => post('/dsh-lan/locks', { lan: lanLock, public: pubRequireAuth, local: localLock, cover: { lan: coverLan, local: coverLocal, public: coverPublic }, ignoreToken: { lan: ignoreLan, local: ignoreLocal, public: ignorePublic }, loginEnter }, '保存访问锁') }, busy === '保存访问锁' ? '保存中…' : '保存访问锁')),

        h('div', { style: { height: 1, background: C.border, margin: '4px 0' } }),
        h('div', { style: { fontSize: 15, fontWeight: 600 } }, '登录账户'),
        h('div', { style: { color: C.secondary, fontSize: 11.5, lineHeight: 1.55 } }, '默认保留一个账户，也可以添加多个。每个账户同一时间只能登录一台设备；新设备登录会让该账户之前的设备下线。'),
        ...(Array.isArray(data.accounts) ? data.accounts : []).map((a) => h('div', { key: a.id, style: { border: '1px solid ' + C.border, borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 } },
          h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 } },
            h('div', { style: { fontSize: 12.5, fontWeight: 600 } }, a.username, a.default ? ' · 默认' : ''),
            h('span', { style: { fontSize: 11, color: C.secondary } }, a.hasPassword ? '已设密码' : '未设密码')),
          h('div', { style: row },
            a.default ? null : h('button', { style: btn, disabled: busy !== '', onClick: () => post('/dsh-lan/accounts', { action: 'default', id: a.id }, '设为默认账户') }, '设为默认'),
            h('button', { style: btn, disabled: busy !== '', onClick: () => { const v = window.prompt('输入账户 ' + a.username + ' 的新密码'); if (v) post('/dsh-lan/accounts', { action: 'update', id: a.id, password: v }, '修改账户密码'); } }, '改密码'),
            h('button', { style: btn, disabled: busy !== '', onClick: () => { const v = window.prompt('输入新的账户名', a.username); if (v && v.trim()) post('/dsh-lan/accounts', { action: 'update', id: a.id, username: v }, '修改账户名'); } }, '改名'),
            data.accounts.length > 1 ? h('button', { style: btn, disabled: busy !== '', onClick: () => { if (window.confirm('删除账户 ' + a.username + '？该账户当前登录设备也会下线。')) post('/dsh-lan/accounts', { action: 'remove', id: a.id }, '删除账户'); } }, '删除') : null))),
        h('div', { style: row },
          h('input', { style: Object.assign({}, input, { flex: '1 1 130px', width: 'auto' }), value: accName, placeholder: '新增账户名', onChange: (e) => setAccName(e.target.value) }),
          h('input', { style: Object.assign({}, input, { flex: '1 1 130px', width: 'auto' }), type: 'password', value: accPassword, placeholder: '新增账户密码', onChange: (e) => setAccPassword(e.target.value) }),
          h('button', { style: btnPrimary, disabled: busy !== '', onClick: () => post('/dsh-lan/accounts', { action: 'add', username: accName, password: accPassword }, '添加账户') }, busy === '添加账户' ? '添加中…' : '添加账户')),

        h('div', { style: { height: 1, background: C.border, margin: '4px 0' } }),
        h('div', { style: { fontSize: 15, fontWeight: 600 } }, '登录的设备'),
        h('div', { style: { color: C.secondary, fontSize: 11.5 } }, '取消某个设备的登录后，该设备刷新就需要重新登录；浏览器里勾选的“记住密码”是否保留由该设备决定。'),
        ...(Array.isArray(data.devices) && data.devices.length ? data.devices.map((d) => h('div', { key: d.id, style: { border: '1px solid ' + C.border, borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6 } },
          h('div', { style: { fontSize: 12.5, fontWeight: 600 } }, (d.account ? '账户 ' + d.account + ' · ' : '') + (d.ua ? String(d.ua).slice(0, 72) : '未知设备') + (d.auto ? ' · 自动登录' : '')),
          h('div', { style: { fontSize: 11, color: C.secondary } }, '最近：' + new Date(Number(d.lastSeen || d.createdAt || 0)).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) + (d.ip ? ' · ' + d.ip : '')),
          h('div', { style: { display: 'flex', justifyContent: 'flex-end' } }, h('button', { style: btn, disabled: busy !== '', onClick: () => post('/dsh-lan/devices/revoke', { id: d.id }, '取消登录设备') }, busy === '取消登录设备' ? '取消中…' : '取消登录设备'))
        )) : [h('div', { key: 'none', style: { color: C.secondary, fontSize: 12 } }, '暂无登录设备')]),

        h('div', { style: { height: 1, background: C.border, margin: '4px 0' } }),

        h('div', { style: { fontSize: 15, fontWeight: 600 } }, '互联网访问（Cloudflare 临时隧道）'),
        h('div', { style: { color: C.secondary, fontSize: 12 } },
          '公网入口通过随插件打包的 cloudflared 启动临时隧道；链接每次启动会变化。是否要求用户名密码由上面的访问锁决定。'),
        h('label', { style: { display: 'flex', gap: 8, alignItems: 'center', fontSize: 12.5 } },
          h('input', { type: 'checkbox', checked: pubEnabled, onChange: (e) => setPubEnabled(e.target.checked) }),
          '启用公网访问'),
        pub.error ? h('div', { style: { color: C.err, fontSize: 12, wordBreak: 'break-all' } }, pub.error) : null,
        pub.starting ? h('div', { style: { color: C.secondary, fontSize: 12 } }, '正在启动 Cloudflare 隧道…') : null,
        pub.url ? h(React.Fragment, null,
          h('div', { style: { fontSize: 12.5, color: C.secondary } }, '公网入口：'),
          h('div', { style: codeBox }, pubUrl),
          h('div', { style: row },
            h('button', { style: btnPrimary, onClick: () => doCopy(pubUrl, '已复制公网链接') }, '复制公网链接'),
            h('button', { style: ignorePublic ? btnDisabled : btn, disabled: ignorePublic, title: ignorePublic ? '已开启忽略 Token' : '', onClick: () => doCopy(pub.token, '已复制公网 Token') }, '复制公网 Token'))) : null,
        h('div', { style: { color: C.secondary, fontSize: 11.5 } },
          `公网代理：127.0.0.1:${pub.port || '—'} · 隧道：${pub.provider || '—'} · 认证：${pub.requireAuth ? (ignorePublic ? '用户名密码' : '用户名密码 + Token') : (ignorePublic ? '无需 Token' : '仅 Token')} · cloudflared 随插件提供`),
        h('div', { style: row },
          h('button', { style: btnPrimary, disabled: busy !== '', onClick: () => post('/dsh-lan/public', { enabled: pubEnabled, requireAuth: pubRequireAuth }, '保存公网设置') }, busy === '保存公网设置' ? '保存中…' : (pubEnabled ? '保存并启动公网' : '保存公网设置')),
          h('button', { style: ignorePublic ? btnDisabled : btn, disabled: ignorePublic || busy !== '', title: ignorePublic ? '已开启忽略 Token' : '', onClick: () => post('/dsh-lan/public', { resetToken: true }, '重置公网 Token') }, '重置公网 Token'),
          h('button', { style: btn, disabled: busy !== '', onClick: () => post('/dsh-lan/public/retry', {}, '重新获取公网地址') }, busy === '重新获取公网地址' ? '获取中…' : '重新获取公网地址'),
          h('button', { style: btn, onClick: () => refresh(false) }, '刷新')),

        h('div', { style: { height: 1, background: C.border, margin: '4px 0' } }),

        h('div', { style: { fontSize: 15, fontWeight: 600 } }, 'QQ 官方机器人 · 对话即回入口'),
        h('div', { style: { color: C.secondary, fontSize: 12 } },
          '在 QQ 开放平台为机器人开启 WebSocket 事件订阅（单聊消息、群 @ 消息）后，填 AppID + AppSecret 保存并连接。之后在手机 QQ 给机器人发任意内容，它都会把上面的入口回复给你（被动回复；官方主动推送能力已停用，所以以回复为准）。'),
        h(Field, { label: 'AppID' },
          h('input', { style: input, value: appId, placeholder: 'QQ 机器人 AppID', onChange: (e) => setAppId(e.target.value) })),
        h(Field, { label: 'AppSecret', hint: data.secretSet ? '已保存；留空表示不修改' : '保存在 DSH 凭据中（没有凭据服务时存本机私有配置）' },
          h('input', { style: input, type: 'password', value: secret, placeholder: data.secretSet ? '已保存（留空不变）' : 'QQ 机器人 AppSecret', onChange: (e) => setSecret(e.target.value) })),

        h('div', { style: row },
          h('button', { style: btnPrimary, disabled: busy !== '', onClick: () => post('/dsh-lan/qq', { appId, appSecret: secret }, '保存并连接') }, busy === '保存并连接' ? '连接中…' : '保存并连接'),
          h('button', { style: btn, disabled: busy !== '', onClick: () => post('/dsh-lan/reconnect', {}, '重新连接') }, busy === '重新连接' ? '连接中…' : '重新连接'),
          h('button', { style: btn, onClick: () => refresh(false) }, '刷新')),

        h('div', { style: { color: qq.gatewayOk ? C.ok : C.secondary, fontSize: 12 } }, 'QQ 网关：' + gwText),
        qq.gatewayError ? h('div', { style: { color: C.err, fontSize: 12, wordBreak: 'break-all' } }, '网关错误：' + qq.gatewayError) : null,
        lastMsg ? h('div', { style: { color: C.secondary, fontSize: 12 } }, `最近收到 QQ 消息：${lastMsg}`) : null,
        lastReply ? h('div', { style: { color: qq.lastReplyOk ? C.ok : C.err, fontSize: 12 } }, `最近回复：${lastReply}（${qq.lastReplyOk ? '成功' : '失败'}）`) : null,
        qq.lastError ? h('div', { style: { color: C.err, fontSize: 12, wordBreak: 'break-all' } }, '最近回复错误：' + qq.lastError) : null,
        notice ? h('div', { style: { color: notice.includes('失败') ? C.err : C.ok, fontSize: 12, wordBreak: 'break-all' } }, notice) : null,
        copied ? h('div', { style: { color: C.ok, fontSize: 12 } }, copied) : null,
        h('div', { style: { color: C.secondary, fontSize: 11.5 } },
          '提示：若机器人回复因包含网址被拦截，请到 QQ 开放平台「开发设置 → 消息URL配置」放行；插件也会自动改用不含完整网址的文案重试一次。'));
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: 'dsh-lan-qq', order: 20, label: 'DSH 开放网关',
        }, LANQQSettings));
      },
    };
  },
});
