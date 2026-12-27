// Botón de descarga de la app de Windows, junto al botón «Nube».
(function () {
  'use strict';
  var FILE = window.VL_APP_URL || 'https://vl-studio-descarga.vercel.app/VL-Studio-Setup.exe';
  function start() {
    var win = /Windows NT/.test(navigator.userAgent), touch = matchMedia('(pointer:coarse)').matches;
    var s = document.createElement('style');
    s.textContent = '#vla{position:fixed;right:100px;bottom:1px;z-index:30;box-sizing:border-box;height:22px;padding:0 12px;border-radius:6px;border:1px solid #00c8ff88;background:#0a1628;color:#00c8ff;font:12px/20px system-ui,sans-serif;text-decoration:none;white-space:nowrap}#vla:focus-visible{outline:2px solid #fff;outline-offset:1px}';
    var a = document.createElement('a');
    a.id = 'vla'; a.href = FILE; a.target = '_blank'; a.rel = 'noopener'; a.textContent = win ? 'Descargar app' : 'App para Windows';
    a.title = 'VL Studio para Windows 10 y 11 (64 bits, 32 MB)';
    if (!touch) { document.head.append(s); document.body.append(a); }
  }
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start();
})();
