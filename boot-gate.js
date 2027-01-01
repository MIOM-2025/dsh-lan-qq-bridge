(function(){
  var ready = (globalThis.__DSH_BOOT_READY__ ??= Promise.withResolvers());
  var __lang=String(document.documentElement.lang||navigator.language||'en').toLowerCase();
  var TXT=/^zh\b/i.test(__lang)?{user:'用户名',pw:'密码',remember:'记住密码',auto:'自动登录',login:'登录',enter:'进入',show:'显示密码',hide:'隐藏密码',clear:'清空记住的密码',bad:'用户名或密码不正确'}:{user:'Username',pw:'Password',remember:'Remember password',auto:'Auto login',login:'Login',enter:'Enter',show:'Show password',hide:'Hide password',clear:'Clear saved password',bad:'Incorrect username or password'};
  var CSS = "\n.dsh-gate-root{position:absolute;-webkit-tap-highlight-color:transparent;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92vw,270px);display:flex;flex-direction:column;align-items:center;color:#0f1115;--fg:#0f1115;--muted:#61666b;--line:#0f1115;--input:#81858c;--btn:#0f1115;--btnfg:#fff;--err:#b42318;--brand-badge-fg:#fff;transition:transform .32s cubic-bezier(.16,1,.3,1)}\n.dsh-gate-root.expanded{transform:translate(-50%,calc(-50% - 45px));transition-duration:.52s}\nbody.dsh-gate-active{overflow:hidden!important}\nbody.dsh-gate-active>div:not(#root):not(.dsh-gate-overlay):not(.dsh-whale-fly){visibility:hidden!important;opacity:0!important}\nbody.dsh-gate-active #root>div:not([data-dsh-boot]){visibility:hidden!important;opacity:0!important}\nbody.dsh-gate-flying [data-slot='conversation.composer.bar'] button:last-of-type{visibility:hidden!important}\nbody[data-ds-dark-theme] .dsh-gate-root{color:#f9fafb;--fg:#f9fafb;--muted:#cfd3d6;--line:#f9fafb;--input:#adb2b8;--btn:#f9fafb;--btnfg:#0e1012;--err:#ff8a8a;--brand-badge-fg:#0e1012}\n.dsh-gate-root *{box-sizing:border-box}\n.dsh-gate-root .brand{display:flex;flex-direction:column;align-items:center}\n.dsh-gate-root .whale{width:40px;height:40px;display:block;margin-bottom:8px;filter:none}\nbody[data-ds-dark-theme] .dsh-gate-root .whale{filter:invert(1)}\n.dsh-gate-root .brand-logo{height:22px;width:auto;display:block;color:var(--fg)}\n.dsh-gate-root .panel{position:relative;width:100%;display:flex;flex-direction:column;align-items:center}\n.dsh-gate-root .fields{width:100%;height:0;overflow:visible;pointer-events:none;transition:height .32s cubic-bezier(.16,1,.3,1)}\n.dsh-gate-root.expanded .fields{height:146px;pointer-events:auto;transition-duration:.52s}\n.dsh-gate-root .field{position:relative;width:100%;margin-top:16px;margin-bottom:8px;transform:translateY(-14px) scale(.9);transform-origin:center;transition:transform .32s cubic-bezier(.16,1,.3,1)}\n.dsh-gate-root.expanded .field{transform:none;transition-duration:.52s}\n.dsh-gate-root.expanded .field.two{transition-delay:.08s}\n.dsh-gate-root .input{width:100%;height:40px;border-radius:20px;border:1px solid transparent;background:transparent;color:var(--fg);padding:0 17px;font:inherit;font-size:12.5px;outline:none}\n.dsh-gate-root .input::placeholder{color:var(--input)}\n.dsh-gate-root .field .input{padding-right:42px}\n.dsh-gate-root .field .draw{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;opacity:0;transition:opacity .01s linear .3s}\n.dsh-gate-root .field .draw rect{fill:none;stroke:var(--line);stroke-width:1;vector-effect:non-scaling-stroke;stroke-linecap:butt;stroke-linejoin:round;stroke-dasharray:1.015;stroke-dashoffset:1.015;transition:stroke-dashoffset .3s cubic-bezier(.16,1,.3,1)}\n.dsh-gate-root .field.two .draw rect{transition-duration:.22s}\n.dsh-gate-root.expanded .field.two .draw rect{transition-delay:.08s}\n.dsh-gate-root.expanded .field .draw{opacity:1;transition:opacity .01s linear}\n.dsh-gate-root.expanded .field .draw rect{stroke-dashoffset:0;transition-duration:.52s}\n.dsh-gate-root .field .input,.dsh-gate-root .field .eye{opacity:0;transition:opacity .12s ease}\n.dsh-gate-root.expanded .field.two .input,.dsh-gate-root.expanded .field.two .eye{transition-delay:.16s}\n.dsh-gate-root.expanded .field .input,.dsh-gate-root.expanded .field .eye{opacity:1;transition-duration:.28s}\n.dsh-gate-root .eye{position:absolute;right:12px;top:50%;transform:translateY(-50%);width:26px;height:26px;border:0;background:transparent;padding:0;cursor:pointer;color:var(--input);display:flex;align-items:center;justify-content:center}\n.dsh-gate-root .eye svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}\n.dsh-gate-root .eye .off,.dsh-gate-root .eye .x{display:none}\n.dsh-gate-root .eye.on .off{display:block}.dsh-gate-root .eye.on .on{display:none}\n.dsh-gate-root .eye.clear .x{display:block}.dsh-gate-root .eye.clear .on,.dsh-gate-root .eye.clear .off{display:none}\n.dsh-gate-root .opts{width:100%;display:flex;justify-content:space-between;align-items:center;margin:1px 0 10px;padding:0 5px;font-size:11.5px;color:var(--muted);opacity:0;transform:translateY(-8px);transition:opacity .16s ease,transform .32s cubic-bezier(.16,1,.3,1)}\n.dsh-gate-root.expanded .opts{opacity:1;transform:none;transition:opacity .28s ease,transform .52s cubic-bezier(.16,1,.3,1)}\n.dsh-gate-root .opt{display:flex;align-items:center;gap:6px;cursor:pointer}\n.dsh-gate-root .opt input{-webkit-appearance:none;appearance:none;width:16px;height:16px;margin:0;border:1px solid var(--line);border-radius:4px;background:transparent;position:relative;cursor:pointer;transition:background .18s ease,border-color .18s ease,transform .12s ease;outline:none}\n.dsh-gate-root .opt input::after{content:\"\";position:absolute;left:5px;top:2px;width:4px;height:7px;border:1.5px solid var(--btnfg);border-top:0;border-left:0;transform:rotate(45deg) scale(0);opacity:0;transition:transform .2s cubic-bezier(.2,.9,.3,1.2),opacity .12s ease}\n.dsh-gate-root .opt input:checked{background:var(--btn);border-color:var(--btn)}\n.dsh-gate-root .opt input:checked::after{transform:rotate(45deg) scale(1);opacity:1}\n.dsh-gate-root .opt input:active{transform:scale(.88)}\n.dsh-gate-root .enteropt{position:absolute;left:50%;top:100%;transform:translateX(-50%);display:none;margin-top:14px;font-size:11.5px;color:var(--muted);opacity:0;white-space:nowrap;transition:opacity .22s ease}\n.dsh-gate-root.enter .enteropt{display:flex;opacity:1}\n.dsh-gate-root.guest .enteropt{display:none}\n.dsh-gate-root .login{position:relative;width:132px;height:40px;border:0;border-radius:20px;background:var(--btn);color:var(--btnfg);font:inherit;font-size:12.5px;font-weight:650;cursor:pointer;margin-top:32px;display:flex;align-items:center;justify-content:center;gap:8px;transition:width .32s cubic-bezier(.16,1,.3,1),margin-top .32s cubic-bezier(.16,1,.3,1),background-color .18s ease,opacity .18s ease,transform .12s ease}\n.dsh-gate-root.expanded .login{width:270px;margin-top:10px;transition:width .52s cubic-bezier(.16,1,.3,1),margin-top .52s cubic-bezier(.16,1,.3,1),background-color .18s ease,opacity .18s ease,transform .12s ease}\n.dsh-gate-root .login:active{transform:scale(.985)}\n.dsh-gate-root .login{animation:dshGatePop .45s cubic-bezier(.16,1,.3,1) .18s backwards}\n.dsh-gate-root .login .ring{display:none;width:14px;height:14px}\n.dsh-gate-root .login .ring svg{display:block;width:100%;height:100%}\n.dsh-gate-root .login .ring circle{fill:none;stroke-width:2}\n.dsh-gate-root .login .ring .track{stroke:color-mix(in srgb,var(--btnfg) 28%,transparent)}\n.dsh-gate-root .login .ring .arc{stroke:var(--btnfg);stroke-linecap:round;stroke-dasharray:28 72;stroke-dashoffset:0;animation:dshGateDash .7s linear infinite}\n.dsh-gate-root .login.loading .ring{display:inline-block}\n.dsh-gate-root .labels{position:relative;display:inline-block;min-width:28px;height:18px;line-height:18px;overflow:hidden}\n.dsh-gate-root .labels span{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);white-space:nowrap;width:auto;transition:opacity .22s ease,transform .28s cubic-bezier(.22,1,.36,1)}\n.dsh-gate-root .labels .l2{opacity:0;transform:translate(-50%,-50%) translateY(8px)}\n.dsh-gate-root .login.enter .labels .l1{opacity:0;transform:translate(-50%,-50%) translateY(-8px)}\n.dsh-gate-root .login.enter .labels .l2{opacity:1;transform:translate(-50%,-50%)}\n.dsh-gate-root .error{position:absolute;left:50%;top:100%;width:100%;margin-top:8px;height:22px;line-height:22px;font-size:11px;color:var(--err);text-align:center;opacity:0;transform:translateX(-50%) scale(.78);transform-origin:top center;pointer-events:none;transition:opacity .18s ease,transform .22s cubic-bezier(.2,.9,.3,1.12)}\n.dsh-gate-root .error.show{opacity:1;transform:translateX(-50%) scale(1)}\n.dsh-gate-root .error.fast{transition:opacity .1s linear,transform .1s linear}\n.dsh-gate-root button:focus,.dsh-gate-root button:focus-visible,.dsh-gate-root button:active,.dsh-gate-root input:focus,.dsh-gate-root input:focus-visible,.dsh-gate-root .opt input:focus-visible,.dsh-gate-root .opt input:focus,.dsh-gate-root button::-moz-focus-inner{outline:none!important;box-shadow:none!important}\n.dsh-gate-root .brand .whale{animation:dshGateRise .5s cubic-bezier(.16,1,.3,1) .04s backwards}\n.dsh-gate-root .brand-logo{animation:dshGateRise .5s cubic-bezier(.16,1,.3,1) .12s backwards}\n.dsh-gate-root.settled .brand .whale,.dsh-gate-root.settled .brand-logo,.dsh-gate-root.settled .login{animation:none}\n.dsh-gate-root.leaving .brand-logo{transform:translateY(-36px);opacity:0;transition:transform .5s cubic-bezier(.16,1,.3,1),opacity .45s ease}\n.dsh-gate-root.leaving .panel{transform:translateY(-10px);opacity:0;transition:transform .45s cubic-bezier(.16,1,.3,1),opacity .32s ease}\n.dsh-gate-overlay{position:fixed;inset:0;z-index:2147483000;background:#151517;transition:background-color .35s ease}\nbody:not([data-ds-dark-theme]) .dsh-gate-overlay{background:#fff}\n.dsh-gate-overlay.leaving{background:transparent;transition:background-color .25s ease}\n.dsh-whale-fly{position:fixed !important;z-index:2147483001;pointer-events:none;margin:0 !important;transition:left .55s cubic-bezier(.2,.8,.2,1),top .55s cubic-bezier(.2,.8,.2,1),width .55s cubic-bezier(.2,.8,.2,1),height .55s cubic-bezier(.2,.8,.2,1),opacity .28s ease}\nbody[data-ds-dark-theme] .dsh-whale-fly{filter:invert(1)}\n@keyframes dshGateRise{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}\n@keyframes dshGateSpin{to{transform:rotate(360deg)}}\n@keyframes dshGateDash{to{stroke-dashoffset:-100}}\n@keyframes dshGatePop{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:scale(1)}}\n";
  var BRAND_SVG = "<svg class=\"brand-logo\" width=\"156\" height=\"24\" viewBox=\"26 0 156 24\" fill=\"none\" aria-hidden=\"true\"><path d=\"M68.416 18.2447H67.0501V16.1272H68.416C69.2619 16.1272 70.1166 15.9163 70.6671 15.3304C71.2181 14.7444 71.426 13.8455 71.426 12.9471C71.426 12.0487 71.2268 11.1498 70.6671 10.5643C70.1083 9.97831 69.2619 9.76744 68.416 9.76744C67.5701 9.76744 66.7154 9.97831 66.1639 10.5643C65.6129 11.1503 65.4049 12.0487 65.4049 12.9471V21.6435H63.009V7.6582H65.4049V8.54883H65.8442C65.8918 8.49393 65.9394 8.44728 65.9875 8.40064C66.5871 7.85353 67.5049 7.6582 68.4072 7.6582C69.8212 7.6582 71.2341 8.00998 72.1607 8.98662C73.0868 9.96325 73.4143 11.4632 73.4143 12.9558C73.4143 14.4485 73.0785 15.9406 72.1607 16.925C71.2424 17.9094 69.8212 18.2457 68.416 18.2457V18.2447Z\" fill=\"currentColor\"></path><path d=\"M31.9551 8.03497H33.3204V10.1525H31.9551C31.1087 10.1525 30.2545 10.3633 29.7035 10.9493C29.1525 11.5353 28.945 12.4342 28.945 13.3326C28.945 14.231 29.1447 15.1294 29.7035 15.7154C30.2623 16.3014 31.1087 16.5122 31.9551 16.5122C32.8015 16.5122 33.6562 16.3014 34.2072 15.7154C34.7582 15.1294 34.9657 14.231 34.9657 13.3326V4.62842H37.3611V18.6219H34.9657V17.7313H34.5264C34.4783 17.7857 34.4307 17.8329 34.3826 17.8795C33.7835 18.4261 32.8652 18.6219 31.9629 18.6219C30.5494 18.6219 29.136 18.2707 28.2099 17.294C27.2838 16.3174 26.9563 14.817 26.9563 13.3248C26.9563 11.8327 27.2916 10.34 28.2099 9.35561C29.136 8.37898 30.5494 8.03497 31.9551 8.03497Z\" fill=\"currentColor\"></path><path d=\"M49.3786 13.1431V13.9948H42.9984V12.2996H47.2305C47.1348 11.6825 46.9113 11.1043 46.5119 10.682C45.9371 10.0727 45.0503 9.85409 44.1723 9.85409C43.2943 9.85409 42.4076 10.0727 41.8328 10.682C41.258 11.2913 41.05 12.2213 41.05 13.1435C41.05 14.0658 41.2575 15.003 41.8328 15.6046C42.4076 16.2061 43.2939 16.433 44.1723 16.433C45.0508 16.433 45.9371 16.2143 46.5119 15.6046C46.5916 15.5186 46.6635 15.4248 46.7354 15.331H49.0992C48.8918 16.0657 48.5643 16.7299 48.0691 17.2454C47.111 18.2531 45.6339 18.6205 44.1723 18.6205C42.7108 18.6205 41.2337 18.2609 40.2755 17.2454C39.3174 16.2299 38.9661 14.6828 38.9661 13.1435C38.9661 11.6043 39.3096 10.0494 40.2755 9.04168C41.242 8.03396 42.7108 7.66663 44.1723 7.66663C45.6339 7.66663 47.111 8.02618 48.0691 9.04168C49.0351 10.0572 49.3786 11.6043 49.3786 13.1435V13.1431Z\" fill=\"currentColor\"></path><path d=\"M61.4045 13.1431V13.9948H55.0243V12.2996H59.2564C59.1602 11.6825 58.9372 11.1043 58.5378 10.682C57.963 10.0727 57.0762 9.85409 56.1982 9.85409C55.3202 9.85409 54.4335 10.0727 53.8587 10.682C53.2839 11.2913 53.0759 12.2213 53.0759 13.1435C53.0759 14.0658 53.2834 15.003 53.8587 15.6046C54.4335 16.2061 55.3202 16.433 56.1982 16.433C57.0762 16.433 57.963 16.2143 58.5378 15.6046C58.6179 15.5186 58.6894 15.4248 58.7608 15.331H61.1251C60.9171 16.0657 60.5897 16.7299 60.0945 17.2454C59.1364 18.2531 57.6593 18.6205 56.1982 18.6205C54.7372 18.6205 53.2596 18.2609 52.3014 17.2454C51.3432 16.2299 50.9919 14.6828 50.9919 13.1435C50.9919 11.6043 51.3355 10.0494 52.3014 9.04168C53.2678 8.03396 54.7367 7.66663 56.1982 7.66663C57.6598 7.66663 59.1364 8.02618 60.0945 9.04168C61.061 10.0572 61.4045 11.6043 61.4045 13.1435V13.1431Z\" fill=\"currentColor\"></path><path d=\"M80.242 18.6214C81.7035 18.6214 83.1801 18.4105 84.1383 17.809C85.0965 17.2075 85.4482 16.2931 85.4482 15.3869C85.4482 14.4807 85.1042 13.5585 84.1383 12.9647C83.1801 12.371 81.703 12.1518 80.242 12.1518C79.6186 12.1518 79.0438 12.0658 78.6366 11.8394C78.2294 11.6047 78.0778 11.2534 78.0778 10.9017C78.0778 10.5499 78.2216 10.1908 78.6366 9.9639C79.0438 9.72921 79.6749 9.65147 80.2973 9.65147C80.9198 9.65147 81.5509 9.73747 81.9591 9.9639C82.3663 10.1986 82.5179 10.5499 82.5179 10.9017H84.9531C84.9531 9.99499 84.6421 9.07327 83.7719 8.47951C82.9017 7.88576 81.5679 7.66663 80.2424 7.66663C78.9169 7.66663 77.5837 7.8775 76.713 8.47951C75.8427 9.08104 75.5308 9.99499 75.5308 10.9017C75.5308 11.8083 75.8423 12.73 76.713 13.3238C77.5832 13.9176 78.9165 14.1367 80.2424 14.1367C80.929 14.1367 81.688 14.2227 82.1428 14.4491C82.5985 14.676 82.7579 15.0351 82.7579 15.3869C82.7579 15.7387 82.5985 16.0977 82.1428 16.3246C81.688 16.5511 80.9931 16.6371 80.3066 16.6371C79.62 16.6371 78.9169 16.5511 78.4694 16.3246C78.0224 16.0982 77.8543 15.7387 77.8543 15.3869H75.0435C75.0435 16.2935 75.3865 17.2153 76.3534 17.809C77.3194 18.4028 78.7809 18.6214 80.2424 18.6214H80.242Z\" fill=\"currentColor\"></path><path d=\"M97.4733 13.1431V13.9948H91.0932V12.2996H95.3252C95.23 11.6825 95.006 11.1043 94.6071 10.682C94.0313 10.0727 93.1456 9.85409 92.2666 9.85409C91.3876 9.85409 90.5018 10.0727 89.927 10.682C89.3522 11.2913 89.1452 12.2213 89.1452 13.1435C89.1452 14.0658 89.3522 15.003 89.927 15.6046C90.5018 16.2061 91.3886 16.433 92.2666 16.433C93.1446 16.433 94.0313 16.2143 94.6071 15.6046C94.6863 15.5186 94.7587 15.4248 94.8301 15.331H97.1935C96.9855 16.0657 96.6585 16.7299 96.1639 17.2454C95.2057 18.2531 93.7281 18.6205 92.2666 18.6205C90.805 18.6205 89.3284 18.2609 88.3703 17.2454C87.4121 16.2299 87.0613 14.6828 87.0613 13.1435C87.0613 11.6043 87.4043 10.0494 88.3703 9.04168C89.3367 8.03396 90.806 7.66663 92.2666 7.66663C93.7272 7.66663 95.2057 8.02618 96.1639 9.04168C97.1298 10.0572 97.4729 11.6043 97.4729 13.1435L97.4733 13.1431Z\" fill=\"currentColor\"></path><path d=\"M109.499 13.1431V13.9948H103.119V12.2996H107.351C107.256 11.6825 107.032 11.1043 106.632 10.682C106.057 10.0727 105.172 9.85409 104.293 9.85409C103.414 9.85409 102.528 10.0727 101.953 10.682C101.378 11.2913 101.17 12.2213 101.17 13.1435C101.17 14.0658 101.378 15.003 101.953 15.6046C102.528 16.2061 103.415 16.433 104.293 16.433C105.171 16.433 106.057 16.2143 106.632 15.6046C106.712 15.5186 106.784 15.4248 106.856 15.331H109.22C109.012 16.0657 108.685 16.7299 108.19 17.2454C107.231 18.2531 105.754 18.6205 104.293 18.6205C102.831 18.6205 101.355 18.2609 100.396 17.2454C99.4382 16.2299 99.0864 14.6828 99.0864 13.1435C99.0864 11.6043 99.4295 10.0494 100.396 9.04168C101.362 8.03396 102.832 7.66663 104.293 7.66663C105.754 7.66663 107.231 8.02618 108.19 9.04168C109.156 10.0572 109.499 11.6043 109.499 13.1435V13.1431Z\" fill=\"currentColor\"></path><path d=\"M113.5 4.62817H111.104V18.6217H113.5V4.62817Z\" fill=\"currentColor\"></path><path d=\"M117.589 12.8154L121.517 18.6208H118.554L114.625 12.8154L118.554 8.15088H121.517L117.589 12.8154Z\" fill=\"currentColor\"></path><g clip-path=\"url(#dsh-wordmark-whale-clip)\"><path d=\"M23.0584 4.95203C22.8129 4.83203 22.7074 5.06103 22.5639 5.17704C22.5149 5.21454 22.4734 5.26354 22.4319 5.30854C22.0734 5.69155 21.6543 5.94306 21.1073 5.91306C20.3073 5.86806 19.6243 6.11957 19.0203 6.73158C18.8918 5.97706 18.4652 5.52655 17.8162 5.23754C17.4767 5.08753 17.1332 4.93703 16.8952 4.61052C16.7292 4.37801 16.6837 4.11901 16.6007 3.8635C16.5477 3.70949 16.4952 3.55199 16.3177 3.52549C16.1252 3.49549 16.0497 3.65699 15.9742 3.792C15.6722 4.34401 15.5552 4.95203 15.5667 5.56805C15.5932 6.95359 16.1782 8.05712 17.3407 8.84215C17.4727 8.93215 17.5067 9.02215 17.4652 9.15366C17.3857 9.42416 17.2917 9.68667 17.2087 9.95718C17.1557 10.1297 17.0767 10.1677 16.8917 10.0922C16.2537 9.82568 15.7027 9.43117 15.2156 8.95465C14.3891 8.15513 13.6416 7.2726 12.7096 6.58158C12.4906 6.42007 12.2716 6.27007 12.045 6.12707C11.094 5.20354 12.1696 4.44502 12.4186 4.35501C12.6791 4.26101 12.5091 3.938 11.6675 3.942C10.826 3.9455 10.056 4.22751 9.07446 4.60302C8.93096 4.65952 8.77995 4.70052 8.62545 4.73452C7.73492 4.56552 6.80989 4.52802 5.84386 4.63702C4.02481 4.83953 2.57177 5.69955 1.50373 7.1676C0.220694 8.93215 -0.0813148 10.9372 0.288196 13.0283C0.676708 15.2323 1.80174 17.0569 3.53029 18.4834C5.32285 19.9625 7.38741 20.6875 9.74298 20.5485C11.1735 20.466 12.7661 20.2745 14.5626 18.7539C15.0156 18.9795 15.4912 19.0695 16.2797 19.137C16.8872 19.1935 17.4722 19.107 17.9252 19.013C18.6347 18.8629 18.5857 18.2059 18.3292 18.0854C16.2497 17.1169 16.7062 17.5109 16.2912 17.1919C17.3477 15.9419 18.9618 13.7198 19.4598 10.6942C19.5088 10.3602 19.5713 9.88968 19.5638 9.61917C19.5598 9.45417 19.5978 9.39016 19.7863 9.37116C20.3073 9.31116 20.8128 9.16866 21.2773 8.91315C22.6249 8.17713 23.1684 6.96809 23.2964 5.51905C23.3154 5.29754 23.2924 5.06853 23.0584 4.95203ZM11.3165 17.9954C9.30097 16.4109 8.32344 15.8894 7.91992 15.9119C7.54241 15.9344 7.61042 16.3664 7.69342 16.6479C7.78042 16.9259 7.89342 17.1174 8.05193 17.3614C8.16143 17.5229 8.23694 17.7629 7.94243 17.9434C7.29341 18.3449 6.16487 17.8084 6.11187 17.7819C4.79833 17.0084 3.7003 15.9874 2.92628 14.5908C2.17875 13.2468 1.74474 11.8047 1.67324 10.2657C1.65424 9.89418 1.76374 9.76267 2.13375 9.69517C2.62077 9.60517 3.12278 9.58617 3.6093 9.65767C5.66636 9.95818 7.41741 10.8777 8.88545 12.3348C9.72348 13.1643 10.3575 14.1558 11.0105 15.1243C11.705 16.1529 12.4521 17.1329 13.4036 17.9364C13.7396 18.2179 14.0076 18.4319 14.2641 18.5899C13.4906 18.6764 12.1996 18.6949 11.3165 17.9964V17.9954ZM12.2826 11.7817C12.2826 11.6167 12.4146 11.4852 12.5806 11.4852C12.6181 11.4852 12.6521 11.4927 12.6826 11.5037C12.7241 11.5187 12.7621 11.5412 12.7921 11.5752C12.8451 11.6277 12.8751 11.7027 12.8751 11.7817C12.8751 11.9467 12.7431 12.0782 12.5771 12.0782C12.4111 12.0782 12.2826 11.9467 12.2826 11.7817ZM15.2831 13.3208C15.0906 13.3998 14.8981 13.4673 14.7131 13.4748C14.4261 13.4898 14.1131 13.3733 13.9431 13.2308C13.6791 13.0093 13.4901 12.8853 13.4111 12.4988C13.3771 12.3338 13.3961 12.0782 13.4261 11.9317C13.4941 11.6162 13.4186 11.4137 13.1961 11.2297C13.0151 11.0797 12.7846 11.0382 12.5316 11.0382C12.4371 11.0382 12.3506 10.9967 12.2861 10.9632C12.1806 10.9107 12.0936 10.7792 12.1766 10.6177C12.2031 10.5652 12.3316 10.4377 12.3616 10.4152C12.7051 10.2197 13.1011 10.2837 13.4676 10.4302C13.8071 10.5692 14.0641 10.8242 14.4336 11.1847C14.8111 11.6202 14.8791 11.7402 15.0941 12.0672C15.2641 12.3228 15.4186 12.5853 15.5247 12.8858C15.5887 13.0733 15.5057 13.2268 15.2831 13.3208Z\" fill=\"currentColor\"></path></g><rect x=\"129.348\" y=\"5.5\" width=\"52\" height=\"14\" rx=\"2\" fill=\"currentColor\"></rect><g clip-path=\"url(#dsh-wordmark-badge-clip)\"><path d=\"M132.848 8.93205H134.08V16.137H132.848V8.93205ZM136.5 8.93205H137.732V16.137H136.5V8.93205ZM133.365 13.024V11.99H137.193V13.024H133.365Z\" fill=\"var(--brand-badge-fg,#fff)\"></path><path d=\"M140.397 14.432L140.672 13.453H143.202L143.532 14.432H140.397ZM140.287 16.137H139.055L141.277 8.93205H142.201L142.146 9.74605L140.947 13.915H140.969L140.287 16.137ZM145.039 16.137H143.741L143.07 13.948L143.081 13.937L141.871 9.74605L141.926 8.93205H142.817L145.039 16.137Z\" fill=\"var(--brand-badge-fg,#fff)\"></path><path d=\"M146.846 8.93205H149.068C149.852 8.93205 150.443 9.11538 150.839 9.48205C151.235 9.84138 151.433 10.3327 151.433 10.956C151.433 11.22 151.396 11.4657 151.323 11.693C151.249 11.9204 151.125 12.1257 150.949 12.309C150.773 12.4924 150.531 12.65 150.223 12.782C149.922 12.9067 149.541 13.0057 149.079 13.079V13.321H146.846V12.639L148.023 12.485C148.631 12.4044 149.09 12.298 149.398 12.166C149.706 12.034 149.915 11.8764 150.025 11.693C150.135 11.5024 150.19 11.2934 150.19 11.066C150.19 10.6994 150.083 10.417 149.871 10.219C149.658 10.021 149.324 9.92205 148.87 9.92205H146.846V8.93205ZM146.395 8.93205H147.627V16.137H146.395V8.93205ZM151.917 16.093V16.137H150.366L149.024 14.322C148.87 14.1094 148.73 13.9407 148.606 13.816C148.481 13.684 148.345 13.5887 148.199 13.53C148.052 13.464 147.872 13.42 147.66 13.398C147.447 13.3687 147.176 13.3504 146.846 13.343V13.145H149.079C149.233 13.211 149.368 13.2844 149.486 13.365C149.61 13.4457 149.735 13.5447 149.86 13.662C149.992 13.7794 150.138 13.937 150.3 14.135L151.917 16.093Z\" fill=\"var(--brand-badge-fg,#fff)\"></path><path d=\"M153.58 9.57005L153.591 8.93205H154.46L157.584 15.51V16.137H156.704L153.58 9.57005ZM158.024 16.137H156.968L156.88 8.93205H158.024V16.137ZM154.24 16.137H153.096V8.93205H154.152L154.24 16.137Z\" fill=\"var(--brand-badge-fg,#fff)\"></path><path d=\"M159.963 8.93205H161.206V16.137H159.963V8.93205ZM160.095 9.96605V8.93205H164.858V9.96605H160.095ZM160.095 16.137V15.103H164.902V16.137H160.095ZM160.095 13.013V11.99H164.374V13.013H160.095Z\" fill=\"var(--brand-badge-fg,#fff)\"></path><path d=\"M169.052 15.257C169.543 15.257 169.895 15.1654 170.108 14.982C170.328 14.7987 170.438 14.5457 170.438 14.223C170.438 14.047 170.405 13.8967 170.339 13.772C170.273 13.6474 170.152 13.5337 169.976 13.431C169.807 13.321 169.558 13.2147 169.228 13.112L168.491 12.881C167.846 12.6757 167.38 12.4044 167.094 12.067C166.808 11.7297 166.665 11.3007 166.665 10.78C166.665 10.428 166.76 10.1017 166.951 9.80105C167.142 9.50038 167.428 9.25838 167.809 9.07505C168.19 8.89172 168.663 8.80005 169.228 8.80005C169.631 8.80005 169.998 8.82938 170.328 8.88805C170.665 8.93938 171.039 9.01638 171.45 9.11905L171.274 10.175C170.834 10.0504 170.442 9.96238 170.097 9.91105C169.76 9.85238 169.463 9.82305 169.206 9.82305C168.737 9.82305 168.403 9.90738 168.205 10.076C168.007 10.2374 167.908 10.439 167.908 10.681C167.908 10.857 167.941 11.0147 168.007 11.154C168.073 11.286 168.19 11.407 168.359 11.517C168.535 11.627 168.784 11.7334 169.107 11.836L169.866 12.078C170.526 12.276 170.995 12.5327 171.274 12.848C171.553 13.156 171.692 13.585 171.692 14.135C171.692 14.5604 171.589 14.9344 171.384 15.257C171.179 15.5797 170.878 15.8327 170.482 16.016C170.093 16.1994 169.609 16.291 169.03 16.291C168.627 16.291 168.212 16.247 167.787 16.159C167.362 16.071 166.9 15.9427 166.401 15.774L166.665 14.718C167.156 14.894 167.6 15.0297 167.996 15.125C168.399 15.213 168.751 15.257 169.052 15.257Z\" fill=\"var(--brand-badge-fg,#fff)\"></path><path d=\"M175.809 15.257C176.3 15.257 176.652 15.1654 176.865 14.982C177.085 14.7987 177.195 14.5457 177.195 14.223C177.195 14.047 177.162 13.8967 177.096 13.772C177.03 13.6474 176.909 13.5337 176.733 13.431C176.564 13.321 176.315 13.2147 175.985 13.112L175.248 12.881C174.603 12.6757 174.137 12.4044 173.851 12.067C173.565 11.7297 173.422 11.3007 173.422 10.78C173.422 10.428 173.517 10.1017 173.708 9.80105C173.899 9.50038 174.185 9.25838 174.566 9.07505C174.947 8.89172 175.42 8.80005 175.985 8.80005C176.388 8.80005 176.755 8.82938 177.085 8.88805C177.422 8.93938 177.796 9.01638 178.207 9.11905L178.031 10.175C177.591 10.0504 177.199 9.96238 176.854 9.91105C176.517 9.85238 176.22 9.82305 175.963 9.82305C175.494 9.82305 175.16 9.90738 174.962 10.076C174.764 10.2374 174.665 10.439 174.665 10.681C174.665 10.857 174.698 11.0147 174.764 11.154C174.83 11.286 174.947 11.407 175.116 11.517C175.292 11.627 175.541 11.7334 175.864 11.836L176.623 12.078C177.283 12.276 177.752 12.5327 178.031 12.848C178.31 13.156 178.449 13.585 178.449 14.135C178.449 14.5604 178.346 14.9344 178.141 15.257C177.936 15.5797 177.635 15.8327 177.239 16.016C176.85 16.1994 176.366 16.291 175.787 16.291C175.384 16.291 174.969 16.247 174.544 16.159C174.119 16.071 173.657 15.9427 173.158 15.774L173.422 14.718C173.913 14.894 174.357 15.0297 174.753 15.125C175.156 15.213 175.508 15.257 175.809 15.257Z\" fill=\"var(--brand-badge-fg,#fff)\"></path></g><defs><clipPath id=\"dsh-wordmark-whale-clip\"><rect width=\"23.16\" height=\"17.0435\" fill=\"white\" transform=\"translate(0.141602 3.52185)\"></rect></clipPath><clipPath id=\"dsh-wordmark-badge-clip\"><rect width=\"46\" height=\"14\" fill=\"white\" transform=\"translate(132.348 5.5)\"></rect></clipPath></defs></svg>";
  var WHALE_SRC = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB3aWR0aD0iNTAuMDAwMDAwIiBoZWlnaHQ9IjUwLjAwMDAwMCIgdmlld0JveD0iMCAwIDUwIDUwIiBmaWxsPSJub25lIj4KCTxwYXRoIGlkPSJwYXRoIiBkPSJNNDguODM1NCAxMC4wNDc5QzQ4LjMyMzIgOS43OTE5OSA0OC4xMDI1IDEwLjI3OTggNDcuODAzMiAxMC41Mjc4QzQ3LjcwMDcgMTAuNjA3OSA0Ny42MTQzIDEwLjcxMTkgNDcuNTI3MyAxMC44MDc2QzQ2Ljc3OTMgMTEuNjI0IDQ1LjkwNDggMTIuMTU5NyA0NC43NjIyIDEyLjA5NTdDNDMuMDkyMyAxMiA0MS42NjYgMTIuNTM1NiA0MC40MDU4IDEzLjgzOThDNDAuMTM3NyAxMi4yMzE5IDM5LjI0NzYgMTEuMjcyIDM3Ljg5MjYgMTAuNjU1OEMzNy4xODM2IDEwLjMzNTkgMzYuNDY2OCAxMC4wMTU2IDM1Ljk3MDIgOS4zMTk4MkMzNS42MjM1IDguODIzNzMgMzUuNTI5MyA4LjI3MTk3IDM1LjM1NiA3LjcyNzU0QzM1LjI0NTYgNy4zOTk5IDM1LjEzNTMgNy4wNjM5NiAzNC43NjUxIDcuMDA3ODFDMzQuMzYzMyA2Ljk0Mzg1IDM0LjIwNTYgNy4yODc2IDM0LjA0NzkgNy41NzU2OEMzMy40MTggOC43NTE5NSAzMy4xNzMzIDEwLjA0NzkgMzMuMTk3MyAxMS4zNTk5QzMzLjI1MjQgMTQuMzEyIDM0LjQ3MzYgMTYuNjY0MSAzNi44OTk5IDE4LjMzNTlDMzcuMTc1OCAxOC41Mjc4IDM3LjI0NjYgMTguNzE5NyAzNy4xNTk3IDE5QzM2Ljk5NDYgMTkuNTc1NyAzNi43OTc0IDIwLjEzNTcgMzYuNjI0IDIwLjcxMTlDMzYuNTEzNyAyMS4wODAxIDM2LjM0ODYgMjEuMTU5NyAzNS45NjI0IDIxQzM0LjYzMDkgMjAuNDMyMSAzMy40ODEgMTkuNTkxOCAzMi40NjQ0IDE4LjU3NTdDMzAuNzM5MyAxNi44NzIxIDI5LjE3OTIgMTQuOTkxNyAyNy4yMzM0IDEzLjUyQzI2Ljc3NjQgMTMuMTc1OCAyNi4zMTkzIDEyLjg1NiAyNS44NDY3IDEyLjU1MThDMjMuODYxOCAxMC41ODQgMjYuMTA2OSA4Ljk2Nzc3IDI2LjYyNyA4Ljc3NTg4QzI3LjE3MDQgOC41NzU2OCAyNi44MTU5IDcuODg3NyAyNS4wNTkxIDcuODk2QzIzLjMwMjIgNy45MDM4MSAyMS42OTUzIDguNTAzOTEgMTkuNjQ3IDkuMzAzNzFDMTkuMzQ3NyA5LjQyMzgzIDE5LjAzMjIgOS41MTE3MiAxOC43MDk1IDkuNTgzOThDMTYuODUwMSA5LjIyMzYzIDE0LjkxOTkgOS4xNDM1NSAxMi45MDMzIDkuMzc1OThDOS4xMDU5NiA5LjgwNzYyIDYuMDcyNzUgMTEuNjM5NiAzLjg0MzI2IDE0Ljc2ODFDMS4xNjQ1NSAxOC41Mjc4IDAuNTM0MTggMjIuNzk5OCAxLjMwNjY0IDI3LjI1NTlDMi4xMTc2OCAzMS45NTIxIDQuNDY1ODIgMzUuODM5OCA4LjA3MzczIDM4Ljg3OTlDMTEuODE1OSA0Mi4wMzIyIDE2LjEyNTUgNDMuNTc2MiAyMS4wNDEgNDMuMjgwM0MyNC4wMjY5IDQzLjEwNCAyNy4zNTE2IDQyLjY5NjMgMzEuMTAxNiAzOS40NTYxQzMyLjA0NjkgMzkuOTM2IDMzLjAzOTYgNDAuMTI3OSAzNC42ODYgNDAuMjcyQzM1Ljk1NDYgNDAuMzkyMSAzNy4xNzU4IDQwLjIwOCAzOC4xMjExIDQwLjAwNzhDMzkuNjAyMSAzOS42ODggMzkuNDk5NSAzOC4yODgxIDM4Ljk2MzkgMzguMDMyMkMzNC42MjMgMzUuOTY3OCAzNS41NzYyIDM2LjgwODEgMzQuNzEgMzYuMTI3OUMzNi45MTU1IDMzLjQ2MzkgNDAuMjQwMiAzMC42OTU4IDQxLjU0IDIxLjcyOEM0MS42NDI2IDIxLjAxNjEgNDEuNTU1NyAyMC41Njc5IDQxLjU0IDE5Ljk5MTdDNDEuNTMyMiAxOS42Mzk2IDQxLjYxMDggMTkuNTAzOSA0Mi4wMDQ5IDE5LjQ2MzlDNDMuMDkyMyAxOS4zMzU5IDQ0LjE0NzkgMTkuMDMxNyA0NS4xMTY3IDE4LjQ4NzhDNDcuOTI5MiAxNi45MTk5IDQ5LjA2NCAxNC4zNDM4IDQ5LjMzMTUgMTEuMjU1OUM0OS4zNzExIDEwLjc4MzcgNDkuMzIzNyAxMC4yOTU5IDQ4LjgzNTQgMTAuMDQ3OVpNMjQuMzI2MiAzNy44Mzk4QzIwLjExOTYgMzQuNDYzOSAxOC4wNzkxIDMzLjM1MjEgMTcuMjM1OCAzMy4zOTk5QzE2LjQ0ODIgMzMuNDQ4MiAxNi41ODk4IDM0LjM2ODIgMTYuNzYzMiAzNC45Njc4QzE2Ljk0NDMgMzUuNTYwMSAxNy4xODEyIDM1Ljk2ODMgMTcuNTExNyAzNi40ODc4QzE3Ljc0MDIgMzYuODMyIDE3Ljg5NzkgMzcuMzQ0MiAxNy4yODMyIDM3LjcyOEMxNS45MjgyIDM4LjU4NCAxMy41NzI4IDM3LjQzOTkgMTMuNDYyNCAzNy4zODM4QzEwLjcyMDcgMzUuNzM1OCA4LjQyODIyIDMzLjU2MDEgNi44MTM0OCAzMC41ODRDNS4yNTM0MiAyNy43MTk3IDQuMzQ3NjYgMjQuNjQ3OSA0LjE5Nzc1IDIxLjM2NzdDNC4xNTgyIDIwLjU3NTcgNC4zODY3MiAyMC4yOTU5IDUuMTU4NjkgMjAuMTUxOUM2LjE3NTI5IDE5Ljk2IDcuMjIzMTQgMTkuOTE5OSA4LjIzOTI2IDIwLjA3MThDMTIuNTMyNyAyMC43MTE5IDE2LjE4ODUgMjIuNjcxOSAxOS4yNTI5IDI1Ljc3NTlDMjEuMDAyIDI3LjU0MzkgMjIuMzI1MiAyOS42NTU4IDIzLjY4ODUgMzEuNzIwMkMyNS4xMzc3IDMzLjkxMjEgMjYuNjk3OCAzNiAyOC42ODMxIDM3LjcxMTlDMjkuMzg0MyAzOC4zMTIgMjkuOTQzNCAzOC43NjgxIDMwLjQ3OSAzOS4xMDRDMjguODY0MyAzOS4yODgxIDI2LjE2OTkgMzkuMzI4MSAyNC4zMjYyIDM3LjgzOThaTTI2LjM0MzMgMjQuNjAwMUMyNi4zNDMzIDI0LjI0OCAyNi42MTkxIDIzLjk2NzggMjYuOTY1OCAyMy45Njc4QzI3LjA0NDQgMjMuOTY3OCAyNy4xMTUyIDIzLjk4MzkgMjcuMTc4MiAyNC4wMDc4QzI3LjI2NTEgMjQuMDQgMjcuMzQzOCAyNC4wODc5IDI3LjQwNjcgMjQuMTYwMkMyNy41MTcxIDI0LjI3MiAyNy41ODAxIDI0LjQzMjEgMjcuNTgwMSAyNC42MDAxQzI3LjU4MDEgMjQuOTUyMSAyNy4zMDQyIDI1LjIzMTkgMjYuOTU3NSAyNS4yMzE5QzI2LjYxMDggMjUuMjMxOSAyNi4zNDMzIDI0Ljk1MjEgMjYuMzQzMyAyNC42MDAxWk0zMi42MDY0IDI3Ljg3OTlDMzIuMjA0NiAyOC4wNDc5IDMxLjgwMjcgMjguMTkxOSAzMS40MTY1IDI4LjIwOEMzMC44MTc5IDI4LjIzOTcgMzAuMTY0MSAyNy45OTIyIDI5LjgwOTYgMjcuNjg4QzI5LjI1ODMgMjcuMjE1OCAyOC44NjQzIDI2Ljk1MjEgMjguNjk4NyAyNi4xMjc5QzI4LjYyNzkgMjUuNzc1OSAyOC42Njc1IDI1LjIzMTkgMjguNzMwNSAyNC45MTk5QzI4Ljg3MjEgMjQuMjQ4IDI4LjcxNDQgMjMuODE1OSAyOC4yNDk1IDIzLjQyMzhDMjcuODcxNiAyMy4xMDQgMjcuMzkxMSAyMy4wMTYxIDI2Ljg2MzMgMjMuMDE2MUMyNi42NjYgMjMuMDE2MSAyNi40ODQ5IDIyLjkyNzcgMjYuMzUxMSAyMi44NTZDMjYuMTMwNCAyMi43NDQxIDI1Ljk0OTIgMjIuNDYzOSAyNi4xMjI2IDIyLjEyMDFDMjYuMTc3NyAyMi4wMDc4IDI2LjQ0NTggMjEuNzM1OCAyNi41MDg4IDIxLjY4OEMyNy4yMjU2IDIxLjI3MiAyOC4wNTI3IDIxLjQwNzcgMjguODE2OSAyMS43MTk3QzI5LjUyNTkgMjIuMDE2MSAzMC4wNjE1IDIyLjU2MDEgMzAuODM0IDIzLjMyODFDMzEuNjIxNiAyNC4yNTU5IDMxLjc2MzIgMjQuNTExNyAzMi4yMTI0IDI1LjIwOEMzMi41NjY5IDI1Ljc1MiAzMi44OTAxIDI2LjMxMiAzMy4xMTA0IDI2Ljk1MjFDMzMuMjQ0NiAyNy4zNTIxIDMzLjA3MTMgMjcuNjgwMiAzMi42MDY0IDI3Ljg3OTlaIiBmaWxsPSIjMDAwIiBmaWxsLW9wYWNpdHk9IjEuMDAwMDAwIiBmaWxsLXJ1bGU9Im5vbnplcm8iLz4KPC9zdmc+Cg==";
  var KEY='dsh-open-remember', SEEN='dsh-open-seen';
  var root=null, panel=null, loginBtn=null, user=null, pw=null, eye=null, error=null, remember=null, auto=null, autoEnter=null, whale=null;
  var stage='closed', saved=null, errorTimer=null, errorHideTimer=null, errorHiding=false, pendingError=null, info={required:false,covered:false,loginEnter:false,valid:false}, rememberedAuto=false, revokePromise=Promise.resolve(), needAutoAuth=false, autoTransitionTimer=null;
  function read(){ try { return JSON.parse(localStorage.getItem(KEY)||'null'); } catch(e) { return null; } }
  function written(){ try { return localStorage.getItem(SEEN)==='1'; } catch(e) { return false; } }
  function persistSeen(){ try { localStorage.setItem(SEEN,'1'); } catch(e) {} }
  function persistSaved(){
    if (auto.checked) remember.checked=true;
    try {
      if (remember.checked || auto.checked) {
        saved={username:user.value,password:pw.value,auto:auto.checked,remember:remember.checked};
        localStorage.setItem(KEY,JSON.stringify(saved));
      } else { saved=null; localStorage.removeItem(KEY); }
      persistSeen();
    } catch(e) {}
  }
  function fillCreds(){
    if (!saved) return;
    user.value=saved.username||''; pw.value=saved.password||''; remember.checked=true;
    if (saved.auto === true) { eye.classList.add('clear'); eye.setAttribute('aria-label',TXT.clear); }
  }
  function style(){
    if (document.getElementById('dsh-gate-style')) return;
    var s=document.createElement('style'); s.id='dsh-gate-style'; s.textContent=CSS; document.head.appendChild(s);
  }
  function html(){
    var draw='<svg class="draw" viewBox="0 0 270 40" preserveAspectRatio="none" aria-hidden="true"><rect x="0.5" y="0.5" width="269" height="39" rx="19.5" pathLength="1"></rect></svg>';
    return '<div class="brand"><img class="whale" alt="" src="'+WHALE_SRC+'">'+BRAND_SVG+'</div>'
      + '<form class="panel" novalidate>'
      + '<div class="fields">'
      + '<div class="field one"><input class="input" data-k="user" type="text" placeholder="'+TXT.user+'" autocomplete="username" autocapitalize="off" spellcheck="false">'+draw+'</div>'
      + '<div class="field two"><input class="input" data-k="pw" type="password" placeholder="'+TXT.pw+'" autocomplete="current-password">'+draw+'<button type="button" class="eye" aria-label="'+TXT.show+'"><svg class="on" viewBox="0 0 24 24"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.5"/></svg><svg class="off" viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 6.2A10.7 10.7 0 0112 6c6 0 9.5 6 9.5 6a17.6 17.6 0 01-3.1 3.7M6.2 6.4C4 8 2.5 12 2.5 12s3.5 6 9.5 6c1.3 0 2.5-.3 3.6-.7"/></svg><svg class="x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<div class="opts"><label class="opt"><input type="checkbox" data-k="remember"> '+TXT.remember+'</label><label class="opt"><input type="checkbox" data-k="auto"> '+TXT.auto+'</label></div>'
      + '</div>'
      + '<button class="login" type="button"><span class="ring"><svg viewBox="0 0 16 16" aria-hidden="true"><circle class="track" cx="8" cy="8" r="6.5"></circle><circle class="arc" cx="8" cy="8" r="6.5" pathLength="100"></circle></svg></span><span class="labels"><span class="l1">'+TXT.login+'</span><span class="l2">'+TXT.enter+'</span></span></button>'
      + '<label class="opt enteropt"><input type="checkbox" data-k="autoEnter"> '+TXT.auto+'</label>'
      + '<div class="error" role="alert"></div>'
      + '</form>';
  }
  function bind(){
    panel=root.querySelector('.panel'); loginBtn=root.querySelector('.login');
    user=root.querySelector('[data-k="user"]'); pw=root.querySelector('[data-k="pw"]'); eye=root.querySelector('.eye');
    error=root.querySelector('.error'); remember=root.querySelector('[data-k="remember"]'); auto=root.querySelector('[data-k="auto"]'); autoEnter=root.querySelector('[data-k="autoEnter"]'); whale=root.querySelector('.whale');
    eye.addEventListener('click', function(){
      if (eye.classList.contains('clear')) {
        pw.value=''; pw.type='password'; eye.classList.remove('clear','on'); eye.setAttribute('aria-label',TXT.show);
        try { localStorage.removeItem(KEY); } catch(e) {}
        saved=null; remember.checked=false; auto.checked=false; pw.focus(); return;
      }
      var show=pw.type==='password'; pw.type=show?'text':'password'; eye.classList.toggle('on',show);
      eye.setAttribute('aria-label',show?TXT.hide:TXT.show); pw.focus();
    });
    pw.addEventListener('input', function(){
      if (saved && pw.value!==saved.password) { eye.classList.remove('clear','on'); eye.setAttribute('aria-label',TXT.show); }
    });
    auto.addEventListener('change', function(){
      if (autoEnter) autoEnter.checked=auto.checked;
      if (auto.checked) remember.checked=true;
      if (!auto.checked && stage==='enter') cancelAutoOptions();
      if (auto.checked && stage==='enter') {
        saved=saved||{username:user.value,password:pw.value,auto:true,remember:true};
        saved.auto=true; saved.remember=true;
        try { localStorage.setItem(KEY,JSON.stringify(saved)); } catch(e) {}
        fetch('/dsh-lan/gate-auto',{method:'POST',headers:{'content-type':'application/json','x-dsh-gate-json':'1'},body:'{"enabled":true}',credentials:'same-origin',cache:'no-store'}).catch(function(){});
      }
    });
    autoEnter.addEventListener('change', function(){
      auto.checked=autoEnter.checked;
      if (autoEnter.checked) {
        remember.checked=true; saved=saved||{username:user.value,password:pw.value,remember:true}; saved.auto=true; saved.remember=true;
        try { localStorage.setItem(KEY,JSON.stringify(saved)); } catch(e) {}
        fetch('/dsh-lan/gate-auto',{method:'POST',headers:{'content-type':'application/json','x-dsh-gate-json':'1'},body:'{"enabled":true}',credentials:'same-origin',cache:'no-store'}).catch(function(){});
      } else if (stage==='enter') { cancelAutoOptions(); }
    });
    remember.addEventListener('change', function(){
      if (!remember.checked) {
        auto.checked=false;
        if (stage==='form') { saved=null; try { localStorage.removeItem(KEY); } catch(e) {} }
      }
    });
    loginBtn.addEventListener('click', function(){ if (stage==='closed') openGate(); else if (stage==='form') verify(); else if (stage==='enter') enterDsh(); });
    panel.addEventListener('submit', function(e){ e.preventDefault(); if (stage==='closed') openGate(); else if (stage==='form') verify(); });
  }
  var armLoginTimer=null;
  function armLogin(delay){
    loginBtn.disabled=true;
    if (armLoginTimer) clearTimeout(armLoginTimer);
    armLoginTimer=setTimeout(function(){ armLoginTimer=null; if (stage==='form' || stage==='enter') loginBtn.disabled=false; }, delay || 560);
  }
  function openGate(){
    if (stage!=='closed') return;
    needAutoAuth=false; stage='form'; root.classList.remove('form-initial','short','auto','enter','guest'); root.classList.add('settled','expanded');
    loginBtn.classList.remove('enter','loading'); armLogin(560);
    setTimeout(function(){ user.focus(); },420);
  }
  function hideError(fast, done){
    if (!error.classList.contains('show') && !errorHiding) { if (done) done(); return; }
    clearTimeout(errorTimer); errorHiding=true;
    if (fast) error.classList.add('fast');
    error.classList.remove('show');
    errorHideTimer=setTimeout(function(){
      errorHiding=false; error.classList.remove('fast'); error.textContent='';
      if (done) done();
      if (pendingError) { var t=pendingError; pendingError=null; showError(t); }
    }, fast ? 100 : 190);
  }
  function showError(text){
    if (errorHiding) { pendingError=text; return; }
    clearTimeout(errorTimer); error.classList.remove('fast'); error.textContent=text;
    requestAnimationFrame(function(){ error.classList.add('show'); });
    errorTimer=setTimeout(function(){ hideError(false); },2500);
  }
  function reverseFail(){
    stage='returning'; root.classList.remove('short','auto','enter','guest'); root.classList.add('expanded'); panel.classList.remove('collapsed','verifying'); loginBtn.classList.remove('enter','loading'); loginBtn.disabled=true;
    setTimeout(function(){ stage='form'; armLogin(520); showError(TXT.bad); },430);
  }
  function finishSuccess(){
    needAutoAuth=false; persistSaved(); panel.classList.remove('verifying'); loginBtn.classList.remove('loading'); loginBtn.disabled=true; loginBtn.classList.add('enter');
    root.classList.remove('expanded'); root.classList.add('short','enter'); panel.classList.add('collapsed'); error.classList.remove('show'); autoEnter.checked=auto.checked; stage='settling';
    if (info.loginEnter === true) { root.classList.add('guest'); autoEnterSoon(); }
    setTimeout(function(){ stage='enter'; loginBtn.disabled=false; },520);
  }
  function verify(){
    if (stage!=='form') return;
    needAutoAuth=false;
    if (error.classList.contains('show') || errorHiding) hideError(true);
    stage='verify'; root.classList.remove('expanded','enter','guest'); root.classList.add('short'); loginBtn.classList.add('enter','loading'); loginBtn.disabled=true; panel.classList.add('collapsed','verifying');
    var body=new URLSearchParams(); body.set('username',user.value); body.set('password',pw.value); body.set('auto',auto.checked?'1':'0'); body.set('next','/');
    Promise.resolve(revokePromise).then(function(){
      return fetch('/_dsh_gate_unlock',{method:'POST',headers:{'x-dsh-gate-json':'1'},body:body,credentials:'same-origin',cache:'no-store'});
    })
      .then(function(res){ return res.json().catch(function(){return {};}).then(function(data){
        if (res.ok) { finishSuccess(); }
        else { reverseFail(); }
      }); })
      .catch(function(){ reverseFail(); });
  }
  function cancelAutoOptions(){
    needAutoAuth=false;
    if (saved) { saved.auto=false; saved.remember=true; try { localStorage.setItem(KEY,JSON.stringify(saved)); } catch(e) {} }
    root.classList.remove('auto','short','enter','guest'); root.classList.add('form-initial'); panel.classList.remove('collapsed','verifying'); loginBtn.classList.remove('enter','loading'); loginBtn.disabled=false;
    auto.checked=false; autoEnter.checked=false; remember.checked=true; root.classList.add('expanded'); stage='form'; armLogin(560);
    fetch('/dsh-lan/gate-auto',{method:'POST',headers:{'content-type':'application/json','x-dsh-gate-json':'1'},body:'{"enabled":false}',credentials:'same-origin',cache:'no-store'}).catch(function(){});
    setTimeout(function(){ user.focus(); },420);
  }
  function autoEnterSoon(){
    if (autoTransitionTimer) return;
    autoTransitionTimer=setTimeout(function(){ autoTransitionTimer=null; startDshTransition(); }, 0);
  }
  function setFreeEnterMode(){
    needAutoAuth=false; stage='enter';
    root.classList.remove('expanded','form-initial','auto','guest'); root.classList.add('short','enter','guest');
    panel.classList.add('collapsed'); panel.classList.remove('verifying'); loginBtn.classList.add('enter'); loginBtn.classList.remove('loading'); armLogin(900);
    auto.checked=false; autoEnter.checked=false; remember.checked=false;
  }
  function setFormMode(){
    needAutoAuth=false;
    root.classList.remove('auto','short','enter','guest'); root.classList.add('form-initial','expanded'); panel.classList.remove('collapsed','verifying'); loginBtn.classList.remove('enter','loading'); stage='form'; armLogin(900);
  }
  function setEnterMode(){
    root.classList.remove('expanded','form-initial','guest'); root.classList.add('auto','short','enter'); panel.classList.add('collapsed'); panel.classList.remove('verifying'); loginBtn.classList.add('enter'); loginBtn.classList.remove('loading'); armLogin(900); auto.checked=true; autoEnter.checked=true; remember.checked=true; stage='enter';
  }
  function target(){
    var sels=[
      '[data-slot="conversation.hero.brand.mark"] svg',
      '[data-slot="conversation.hero.brand.mark"] img',
      '[data-slot="conversation.hero.brand.mark"] canvas',
      '[data-slot="conversation.hero.brand.mark"]',
      '[data-slot*="conversation.hero.brand.mark"] svg',
      '[data-slot*="hero.brand.mark"] svg',
      '[data-slot*="hero.brand"] svg'
    ];
    for (var i=0;i<sels.length;i++){
      var list=document.querySelectorAll(sels[i]);
      for (var j=0;j<list.length;j++){
        var n=list[j], r=n.getBoundingClientRect();
        if (r.width>1 && r.height>1) return n;
      }
    }
    return null;
  }
  function enterDsh(){
    if (stage!=='enter') return;
    if (needAutoAuth) {
      stage='loading'; loginBtn.classList.add('loading'); loginBtn.disabled=true;
      var body=new URLSearchParams(); body.set('username',saved&&saved.username||''); body.set('password',saved&&saved.password||''); body.set('auto','1'); body.set('next','/');
      Promise.resolve(revokePromise).then(function(){
        return fetch('/_dsh_gate_unlock',{method:'POST',headers:{'x-dsh-gate-json':'1'},body:body,credentials:'same-origin',cache:'no-store'});
      }).then(function(res){ return res.json().catch(function(){return {};}).then(function(){
        if (res.ok) { needAutoAuth=false; startDshTransition(); }
        else { needAutoAuth=false; reverseFail(); }
      }); }).catch(function(){ needAutoAuth=false; reverseFail(); });
      return;
    }
    startDshTransition();
  }
  function startDshTransition(){
    stage='loading'; loginBtn.classList.add('loading'); loginBtn.disabled=true;
    root.classList.add('settled');
    var overlay=document.querySelector('.dsh-gate-overlay');
    if (!overlay) { overlay=document.createElement('div'); overlay.className='dsh-gate-overlay'; overlay.appendChild(root); document.body.appendChild(overlay); }
    ready.resolve();
    var started=false, tries=0, lastTargetKey='', stableTries=0;
    var timer=setInterval(function(){
      if (started) return;
      tries++;
      if (tries>90) { clearInterval(timer); document.body.classList.remove('dsh-gate-active'); document.body.style.overflow=''; var oldOverlay=document.querySelector('.dsh-gate-overlay'); if(oldOverlay) oldOverlay.remove(); return; }
      var t=target(); var r=t&&t.getBoundingClientRect();
      if (!t || !r || !r.width) { if (tries>90) { clearInterval(timer); document.body.classList.remove('dsh-gate-active'); document.body.style.overflow=''; overlay.remove(); } return; }
      var key=[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)].join(':');
      if (key===lastTargetKey) stableTries++; else { lastTargetKey=key; stableTries=0; }
      if (document.readyState !== 'complete') return;
      if (!document.querySelector('[data-slot="conversation.composer.bar"]') || !document.querySelector('[data-slot="sidebar.brand.mark"]')) return;
      if (document.fonts && document.fonts.status !== 'loaded') { try { document.fonts.ready.then(function(){}); } catch(e) {} return; }
      if (stableTries<6 && tries<70) return;
      started=true; clearInterval(timer);
      var tr=t.getBoundingClientRect(), wr=whale.getBoundingClientRect();
      var startW=wr.width, startH=startW*tr.height/tr.width;
      var sx=wr.left+wr.width/2-startW/2, sy=wr.top+wr.height/2-startH/2;
      var targetColor=getComputedStyle(t).color;
      var clone=t.cloneNode(true); clone.classList.add('dsh-whale-fly'); clone.style.visibility=''; clone.style.color=targetColor; clone.style.filter='none';
      clone.style.left=sx+'px'; clone.style.top=sy+'px'; clone.style.width=startW+'px'; clone.style.height=startH+'px';
      t.style.visibility='hidden';
      document.body.appendChild(clone);
      document.body.classList.remove('dsh-gate-active'); document.body.style.overflow='';
      document.body.classList.add('dsh-gate-flying');
      root.style.display='none';
      overlay.classList.add('leaving'); whale.style.opacity='0';
      requestAnimationFrame(function(){ requestAnimationFrame(function(){
        clone.style.left=tr.left+'px'; clone.style.top=tr.top+'px'; clone.style.width=tr.width+'px'; clone.style.height=tr.height+'px';
      }); });
      setTimeout(function(){ document.body.classList.remove('dsh-gate-flying'); clone.remove(); t.style.visibility=''; overlay.remove(); },820);
    },120);
  }
  function revokeCurrent(){
    revokePromise=fetch('/dsh-lan/gate-auto',{method:'POST',headers:{'content-type':'application/json','x-dsh-gate-json':'1'},body:'{"enabled":false}',credentials:'same-origin',cache:'no-store'}).catch(function(){});
  }
  function applyInitial(){
    saved=read();
    var locked=info.required===true, covered=info.covered===true, loginEnter=info.loginEnter===true;
    if (!covered) { stage='closed'; return; }
    if (!locked) { setFreeEnterMode(); if (loginEnter) autoEnterSoon(); return; }
    if (info.valid===true && loginEnter) { setFreeEnterMode(); autoEnterSoon(); return; }
    if (info.valid===true) revokeCurrent();
    if (saved && typeof saved.password==='string' && saved.auto===true && info.valid===true) {
      fillCreds(); rememberedAuto=true; setEnterMode(); needAutoAuth=true;
    } else if (saved && typeof saved.password==='string') {
      if (saved.auto===true && info.valid!==true) { rememberedAuto=true; saved.auto=false; try { localStorage.setItem(KEY,JSON.stringify(saved)); } catch(e) {} }
      fillCreds(); auto.checked=false; setFormMode(); if (rememberedAuto) { eye.classList.add('clear'); eye.setAttribute('aria-label','清空记住的密码'); }
    } else { stage='closed'; }
  }
  function install(){
    var boot=document.querySelector('[data-dsh-boot]'); if (!boot) return false;
    var card=boot.firstElementChild; if (!card) return false;
    if (document.querySelector('.dsh-gate-overlay .dsh-gate-root')) return true;
    style();
    card.style.position='absolute'; card.style.inset='0'; card.style.display='block'; card.style.width='auto'; card.style.height='auto'; card.style.gap='0';
    Array.prototype.forEach.call(card.children, function(el){ el.style.display='none'; });
    root=document.createElement('div'); root.className='dsh-gate-root short'; root.innerHTML=html();
    var overlay=document.createElement('div'); overlay.className='dsh-gate-overlay'; overlay.appendChild(root); document.body.appendChild(overlay);
    document.body.classList.add('dsh-gate-active'); document.body.style.overflow='hidden';
    bind(); applyInitial(); revealRoot(); setTimeout(function(){ if(root) root.classList.add('settled'); },900); return true;
  }
  function revealRoot(){ try { document.documentElement.classList.remove('dsh-gate-pre'); } catch(e) {} }
  function waitForBoot(){
    if (install()) return;
    var ob=new MutationObserver(function(){ if (install()) { ob.disconnect(); } });
    ob.observe(document.documentElement,{childList:true,subtree:true});
  }
  fetch('/dsh-lan/gate-info',{headers:{'x-dsh-gate-info':'1'},credentials:'same-origin',cache:'no-store'})
    .then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); })
    .then(function(d){ info=d||{required:false,covered:false,loginEnter:false,valid:false}; if(info.required!==true && info.covered!==true){ revealRoot(); ready.resolve(); return; } waitForBoot(); })
    .catch(function(){ info={required:true,covered:true,loginEnter:false,valid:false}; waitForBoot(); });
})();