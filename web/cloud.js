// VL Studios: cuentas y proyectos en la nube (Supabase). Va aparte del editor: no toca el WebAssembly.
(function () {
  'use strict';
  var C = window.VL_CLOUD || {
    url: 'https://tmsbdpyzrozehlqalwcd.supabase.co',
    key: 'sb_publishable_loEKYGaKUWLGbSm3xL8UBA_GW6Ih_kN' // clave pública: la seguridad está en las políticas de la base
  };
  var BUCKET = 'vlstudio-projects', MAX = 52428800, QUOTA = 262144000, STORE = 'vlstudio.session';
  var session = null, items = [], current = null, armed = null, view = 'login', msg = null, busy = false, root, body, btn;
  try { session = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (_) {}

  function keep(s) {
    session = s;
    try { s ? localStorage.setItem(STORE, JSON.stringify(s)) : localStorage.removeItem(STORE); } catch (_) {}
  }
  function fromAuth(d) {
    return { access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (d.expires_in || 3600) * 1000, id: d.user && d.user.id, email: d.user && d.user.email };
  }
  var SAY = {
    invalid_credentials: 'Correo o contraseña incorrectos.', email_not_confirmed: 'Confirma tu correo antes de entrar.',
    user_already_exists: 'Ya hay una cuenta con ese correo.', weak_password: 'Usa una contraseña más larga o menos común.',
    over_email_send_rate_limit: 'Demasiados correos enviados. Espera unos minutos.', signup_disabled: 'El registro está cerrado.',
    email_address_invalid: 'Ese correo no es válido.', same_password: 'La contraseña nueva debe ser distinta.'
  };
  async function call(path, o) {
    o = o || {};
    var h = Object.assign({ apikey: C.key }, o.headers);
    if (o.auth !== false) h.Authorization = 'Bearer ' + await token();
    if (o.json !== undefined) { h['Content-Type'] = 'application/json'; o.body = JSON.stringify(o.json); }
    var r;
    try { r = await fetch(C.url + path, { method: o.method || 'GET', headers: h, body: o.body }); }
    catch (_) { throw new Error('Sin conexión con la nube. Revisa tu internet.'); }
    if (!r.ok) {
      var e = await r.json().catch(function () { return {}; }), code = e.error_code || e.code, err;
      if (r.status === 413 || e.statusCode === '413') err = 'El archivo pasa de 50 MB.';
      else if (path.indexOf('/storage/') === 0 && (r.status === 403 || e.statusCode === '403')) err = 'No hay espacio: llegaste al límite de 250 MB.';
      err = new Error(err || SAY[code] || e.msg || e.message || 'Error ' + r.status); err.status = r.status; throw err;
    }
    if (o.blob) return r.blob();
    var t = await r.text(); return t ? JSON.parse(t) : null;
  }
  var refreshing = null;
  function token() {
    if (!session) return Promise.reject(new Error('Inicia sesión.'));
    if (session.exp - Date.now() > 60000) return Promise.resolve(session.access);
    if (!refreshing) refreshing = call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', auth: false, json: { refresh_token: session.refresh } })
      .then(function (d) { keep(fromAuth(d)); return session.access; })
      .catch(function (e) { if (e.status >= 400 && e.status < 500) { keep(null); view = 'login'; throw new Error('Tu sesión venció. Entra otra vez.'); } throw e; })
      .finally(function () { refreshing = null; });
    return refreshing;
  }

  // ---- proyectos ----
  function safe(n) { return n.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80) || 'proyecto'; }
  function filePath(p) { return '/storage/v1/object/' + BUCKET + '/' + p.split('/').map(encodeURIComponent).join('/'); }
  async function load() { items = await call('/rest/v1/vlstudio_projects?select=*&order=updated_at.desc'); }
  function drop(path) { return call('/storage/v1/object/' + BUCKET, { method: 'DELETE', json: { prefixes: [path] } }); }
  async function upload(name, blob) {
    if (!blob.size) throw new Error('El editor entregó un archivo vacío.');
    if (blob.size > MAX) throw new Error('El archivo pesa ' + mb(blob.size) + ' y el máximo es 50 MB. Descárgalo a tu equipo.');
    await load();
    var old = items.find(function (i) { return current && i.id === current && i.name === name; }) || null;
    if (!old) {
      old = items.find(function (i) { return i.name === name; }) || null;
      if (old && !confirm('Ya tienes «' + name + '» en la nube. ¿Reemplazarlo?')) return false;
    }
    await token();
    // Primero sube el archivo nuevo; el anterior se borra solo cuando el registro ya apunta al nuevo.
    var path = session.id + '/' + crypto.randomUUID() + '/' + safe(name);
    await call(filePath(path), { method: 'POST', body: blob, headers: { 'Content-Type': blob.type || 'application/octet-stream' } });
    try {
      var row = { name: name, file_path: path, size_bytes: blob.size };
      var saved = await call('/rest/v1/vlstudio_projects' + (old ? '?id=eq.' + old.id : ''), { method: old ? 'PATCH' : 'POST', json: row, headers: { Prefer: 'return=representation' } });
      if (!saved || !saved[0]) throw new Error('No se pudo guardar el proyecto.');
      current = saved[0].id;
    } catch (e) { drop(path).catch(function () {}); throw e; }
    if (old) await drop(old.file_path).catch(function () {});
    await load();
    return true;
  }

  // ---- puente con el editor ----
  function canvas() { return document.getElementById('photocraft_canvas'); }
  function ready() { return !document.getElementById('photocraft_loading'); }
  // El editor guarda creando un enlace de descarga; si el guardado lo pidió la nube, se sube en su lugar.
  var click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!armed || !this.download || this.href.indexOf('blob:') !== 0) return click.call(this);
    var name = this.download, got = fetch(this.href).then(function (r) { return r.blob(); });
    disarm();
    toast('Subiendo «' + name + '»…');
    got.then(function (b) { return upload(name, b); })
      .then(function (ok) { toast(ok ? '«' + name + '» guardado en la nube.' : 'No se guardó.'); paint(); })
      .catch(function (e) { toast(e.message, 9000); paint(); });
  };
  function disarm() { clearTimeout(armed); armed = null; }
  function saveToCloud() {
    if (!ready()) return say('El editor todavía está cargando.');
    close();
    disarm();
    armed = setTimeout(function () { armed = null; toast('No se guardó nada en la nube. ¿Hay un documento abierto?'); }, 60000);
    toast('Guardando… Si el editor te pregunta, elige PSD para conservar las capas.', 7000);
    var mac = /Mac|iPhone|iPad/.test(navigator.platform), cv = canvas();
    cv.focus({ preventScroll: true });
    ['keydown', 'keyup'].forEach(function (t) {
      cv.dispatchEvent(new KeyboardEvent(t, { key: 's', code: 'KeyS', ctrlKey: !mac, metaKey: mac, bubbles: true, cancelable: true }));
    });
  }
  async function open(it) {
    if (!ready()) throw new Error('El editor todavía está cargando.');
    var b = await call(filePath(it.file_path), { blob: true });
    var dt = new DataTransfer(); dt.items.add(new File([b], it.name, { type: b.type }));
    // Soltar en la esquina del menú abre el archivo en una pestaña (en el lienzo lo pondría como capa).
    ['dragover', 'drop'].forEach(function (t) {
      canvas().dispatchEvent(new DragEvent(t, { dataTransfer: dt, clientX: 2, clientY: 2, bubbles: true, cancelable: true }));
    });
    current = it.id; close(); toast('Abriendo «' + it.name + '»…');
  }

  // ---- interfaz ----
  function el(tag, p, kids) {
    var n = document.createElement(tag); p = p || {};
    for (var k in p) k === 'on' ? n.addEventListener(tag === 'form' ? 'submit' : 'click', p.on) : k in n ? n[k] = p[k] : n.setAttribute(k, p[k]);
    (kids || []).forEach(function (c) { if (c) n.append(c); }); return n;
  }
  function mb(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB'; }
  function toast(t, ms) {
    var old = document.getElementById('vlc-toast'); if (old) old.remove();
    var n = el('div', { id: 'vlc-toast', textContent: t, role: 'status' }); document.body.append(n);
    setTimeout(function () { n.remove(); }, ms || 5000);
  }
  function say(t, ok) { msg = t ? { t: t, ok: ok } : null; paint(); }
  function run(fn) {
    return async function (e) {
      if (e && e.preventDefault) e.preventDefault();
      if (busy) return;
      busy = true; msg = null; root.classList.add('busy');
      try { await fn(e); } catch (x) { msg = { t: x.message }; }
      busy = false; root.classList.remove('busy'); paint();
    };
  }
  function go(v) { return function () { view = v; say(null); }; }
  function field(label, type, name, ac) { return el('label', {}, [label, el('input', { type: type, name: name, autocomplete: ac, required: true, minLength: type === 'password' ? 6 : 0 })]); }
  function here() { return encodeURIComponent(location.origin + location.pathname); }

  var FORMS = {
    login: ['Entrar', async function (f) {
      keep(fromAuth(await call('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, json: { email: f.email.value.trim(), password: f.pass.value } })));
      await load();
    }],
    signup: ['Crear cuenta', async function (f) {
      var d = await call('/auth/v1/signup?redirect_to=' + here(), { method: 'POST', auth: false, json: { email: f.email.value.trim(), password: f.pass.value, data: { full_name: f.nombre.value.trim() } } });
      if (d.access_token) { keep(fromAuth(d)); await load(); } else { view = 'login'; msg = { t: 'Te enviamos un correo. Confírmalo y luego entra aquí.', ok: 1 }; }
    }],
    forgot: ['Enviar enlace', async function (f) {
      await call('/auth/v1/recover?redirect_to=' + here(), { method: 'POST', auth: false, json: { email: f.email.value.trim() } });
      view = 'login'; msg = { t: 'Si esa cuenta existe, recibirás un enlace para cambiar la contraseña.', ok: 1 };
    }],
    reset: ['Guardar contraseña', async function (f) {
      await call('/auth/v1/user', { method: 'PUT', json: { password: f.pass.value } });
      view = 'login'; await load(); msg = { t: 'Contraseña actualizada.', ok: 1 };
    }]
  };
  function paint() {
    if (!root) return;
    btn.classList.toggle('on', !!session);
    var out = [];
    if (session && view !== 'reset') {
      var used = items.reduce(function (a, i) { return a + i.size_bytes; }, 0);
      out.push(el('p', { className: 'sub', textContent: session.email || '' }),
        el('button', { className: 'main', textContent: 'Guardar el documento actual', on: saveToCloud }),
        msg && el('p', { className: msg.ok ? 'ok' : 'err', textContent: msg.t }),
        items.length ? null : el('p', { className: 'sub', textContent: 'Aún no tienes proyectos en la nube.' }));
      items.forEach(function (it) {
        out.push(el('div', { className: 'row' }, [
          el('button', { className: 'name', title: 'Abrir', on: run(function () { return open(it); }) }, [
            el('b', { textContent: it.name }), el('small', { textContent: new Date(it.updated_at).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' }) + ' · ' + mb(it.size_bytes) })]),
          el('button', { textContent: 'Descargar', on: run(async function () {
            var u = URL.createObjectURL(await call(filePath(it.file_path), { blob: true }));
            click.call(el('a', { href: u, download: it.name })); setTimeout(function () { URL.revokeObjectURL(u); }, 10000);
          }) }),
          el('button', { textContent: 'Borrar', on: run(async function () {
            if (!confirm('¿Borrar «' + it.name + '» de la nube? No se puede deshacer.')) return;
            await call('/rest/v1/vlstudio_projects?id=eq.' + it.id, { method: 'DELETE' });
            await drop(it.file_path).catch(function () {}); if (current === it.id) current = null; await load();
          }) })]));
      });
      out.push(el('footer', {}, [el('span', { textContent: mb(used) + ' de ' + mb(QUOTA) }),
        el('button', { textContent: 'Cerrar sesión', on: run(async function () {
          await call('/auth/v1/logout?scope=local', { method: 'POST' }).catch(function () {}); keep(null); items = []; current = null; view = 'login';
        }) })]));
    } else {
      var f = FORMS[view], v = view;
      out.push(el('p', { className: 'sub', textContent: v === 'reset' ? 'Escribe tu contraseña nueva.' : 'Entra para guardar tus proyectos y abrirlos en cualquier equipo. El editor funciona también sin cuenta.' }),
        msg && el('p', { className: msg.ok ? 'ok' : 'err', textContent: msg.t }),
        el('form', { on: run(function (e) { return f[1](e.target.elements); }) }, [
          v === 'signup' && field('Nombre', 'text', 'nombre', 'name'),
          v !== 'reset' && field('Correo', 'email', 'email', 'email'),
          v !== 'forgot' && field('Contraseña', 'password', 'pass', v === 'login' ? 'current-password' : 'new-password'),
          el('button', { className: 'main', textContent: f[0] })]),
        el('footer', {}, v === 'login' ? [el('button', { textContent: 'Crear cuenta', on: go('signup') }), el('button', { textContent: 'Olvidé mi contraseña', on: go('forgot') })]
          : v === 'reset' ? [] : [el('button', { textContent: 'Ya tengo cuenta', on: go('login') })]));
    }
    body.replaceChildren.apply(body, out.filter(Boolean));
  }
  function close() { root.hidden = true; canvas() && canvas().focus({ preventScroll: true }); }
  function show() { root.hidden = false; paint(); if (session && view !== 'reset') run(load)(); }

  // Lo que se escribe en el panel no debe llegar al editor ni a sus atajos.
  ['keydown', 'keyup', 'keypress', 'copy', 'cut', 'paste', 'input', 'beforeinput'].forEach(function (t) {
    window.addEventListener(t, function (e) {
      if (!root || root.hidden || !root.contains(e.target)) return;
      e.stopImmediatePropagation();
      if (t === 'keydown' && e.key === 'Escape') close();
    }, true);
  });

  var CSS = '#vlc-btn{position:fixed;right:38px;bottom:1px;z-index:30;height:22px;padding:0 12px;border-radius:6px;border:1px solid #00c8ff88;background:#0a1628e6;color:#00c8ff;font:12px system-ui,sans-serif;cursor:pointer}#vlc-btn.on{background:#00c8ff;color:#06101c}@media (pointer:coarse){#vlc-btn{height:30px;bottom:4px}}' +
    '#vlc{position:fixed;right:8px;bottom:40px;z-index:31;width:min(360px,calc(100vw - 16px));max-height:calc(100dvh - 56px);overflow:auto;box-sizing:border-box;padding:16px;border-radius:12px;border:1px solid #00c8ff66;background:#0a1628;color:#e8f4ff;font:14px/1.4 system-ui,sans-serif;touch-action:pan-y;-webkit-user-select:text;user-select:text}#vlc[hidden]{display:none}#vlc.busy{opacity:.65;pointer-events:none}' +
    '#vlc header,#vlc footer,#vlc .row{display:flex;align-items:center;gap:8px}#vlc header{justify-content:space-between}#vlc h2{margin:0;font-size:16px}#vlc footer{justify-content:space-between;margin-top:14px;font-size:12px;color:#9db4c8}#vlc .sub{margin:6px 0 12px;color:#9db4c8;font-size:13px}#vlc .err{color:#ff9a9a}#vlc .ok{color:#7ef0c0}' +
    '#vlc button{border:0;background:none;color:#5fdcff;font:inherit;font-size:13px;padding:8px 4px;cursor:pointer}#vlc .main{width:100%;padding:11px;border-radius:8px;background:#00c8ff;color:#06101c;font-weight:600;font-size:14px}#vlc label{display:block;margin-bottom:10px;font-size:13px}#vlc input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:10px;border-radius:8px;border:1px solid #35506a;background:#06101c;color:#fff;font-size:16px}' +
    '#vlc .row{border-top:1px solid #1d3248;margin-top:4px}#vlc .name{flex:1;min-width:0;text-align:left;color:#e8f4ff}#vlc .name b,#vlc .name small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}#vlc .name small{color:#9db4c8}#vlc :focus-visible,#vlc-btn:focus-visible{outline:2px solid #fff;outline-offset:1px}' +
    '#vlc-toast{position:fixed;left:50%;bottom:48px;transform:translateX(-50%);z-index:32;max-width:86vw;padding:10px 14px;border-radius:10px;border:1px solid #00c8ff;background:#0a1628;color:#e8f4ff;font:13px system-ui,sans-serif;text-align:center;pointer-events:none}';
  function start() {
    document.head.append(el('style', { textContent: CSS }));
    body = el('div'); btn = el('button', { id: 'vlc-btn', textContent: 'Nube', title: 'Proyectos en la nube', on: function () { root.hidden ? show() : close(); } });
    root = el('section', { id: 'vlc', hidden: true, 'aria-label': 'Proyectos en la nube' }, [el('header', {}, [el('h2', { textContent: 'Proyectos en la nube' }), el('button', { textContent: 'Cerrar', on: close })]), body]);
    document.body.append(btn, root);
    // Vuelta desde un correo de confirmación o de cambio de contraseña.
    var h = new URLSearchParams(location.hash.slice(1));
    if (h.get('access_token')) {
      history.replaceState(null, '', location.pathname + location.search);
      keep({ access: h.get('access_token'), refresh: h.get('refresh_token'), exp: Date.now() + (+h.get('expires_in') || 3600) * 1000 });
      if (h.get('type') === 'recovery') view = 'reset';
      call('/auth/v1/user').then(function (u) { session.id = u.id; session.email = u.email; keep(session); show(); }).catch(function (e) { keep(null); view = 'login'; show(); say(e.message); });
    } else if (h.get('error_description')) { history.replaceState(null, '', location.pathname + location.search); show(); say('El enlace venció o ya se usó. Pide uno nuevo.'); }
    paint();
  }
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start();
})();
