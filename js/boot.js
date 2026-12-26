/* Single-file router · page bootstrap. Runs first in every page document (an iframe srcdoc built by
 * shell.js), before the page's own scripts. window.__SFC is set just before it:
 *   { base, path, search, hash, store: { l: {}, s: {} }, embed, gpuMs }
 * It gives the page what a multi-page site gets from a real server and a real origin, inside a
 * sandbox that may have neither:
 * - localStorage / sessionStorage: in-memory copies seeded by the shell; every write is mirrored to
 *   the shell, so the bag survives page changes (and the browser session when real storage exists).
 * - __L / __H: the page's location and history calls are rewritten to these at build time. The page
 *   "lives" at a virtual URL under the CDN folder (the same folder the <base> points to), so URL maths
 *   in the page code keeps working. location.hash stays native (in-page anchors, checkout steps).
 * - links, GET forms and iframe src: site pages become shell routes; nothing navigates the top.
 * - navigator.gpu.requestAdapter is raced against a timeout (it never settles in aura's preview), so
 *   three.js falls back to WebGL2 instead of waiting forever.
 * No URL-shaped literals here on purpose: aura rewrites those when it saves a project.
 */
(function () {
  'use strict';
  var C = window.__SFC || {};
  // small data files (e.g. a JSON manifest) ride in the payload; answer fetch() for them locally
  if (C.data && Object.keys(C.data).length) {
    var dfetch = window.fetch;
    window.fetch = function (input) {
      var u = typeof input === 'string' ? input : input instanceof URL ? input.href : input instanceof Request ? input.url : null;
      if (u) u = u.split(/[?#]/)[0]; // a version query (?v=hash) does not change the file
      if (u) for (var k in C.data) if (u === k || u === './' + k || u.slice(-(k.length + 1)) === '/' + k) return Promise.resolve(new Response(C.data[k], { status: 200, headers: { 'content-type': 'application/json' } }));
      return dfetch.apply(this, arguments);
    };
  }
  var W = window;
  var NATIVE = location.href.split('#')[0];
  var send = function (m) {
    m.__sf = 1;
    try { parent.postMessage(m, '*'); } catch (e) { /* detached */ }
  };
  var errs = (W.__sfErrors = []);
  var report = function (msg) {
    errs.push(msg);
    send({ t: 'err', v: msg });
  };
  addEventListener('error', function (e) { report(String(e.message || (e.target && e.target.src) || 'error')); }, true);
  addEventListener('unhandledrejection', function (e) { report(String((e.reason && e.reason.message) || e.reason)); });

  if (C.hash) { try { history.replaceState(null, '', NATIVE + C.hash); } catch (e) { /* keep going */ } }

  /* ---- storage ---- */
  function makeStore(area, seed) {
    var m = Object.create(null);
    for (var k in seed || {}) m[k] = String(seed[k]);
    return {
      getItem: function (k) { k = String(k); return k in m ? m[k] : null; },
      setItem: function (k, v) { k = String(k); v = String(v); m[k] = v; send({ t: 'st', a: area, op: 'set', k: k, v: v }); },
      removeItem: function (k) { k = String(k); delete m[k]; send({ t: 'st', a: area, op: 'del', k: k }); },
      clear: function () { for (var k in m) delete m[k]; send({ t: 'st', a: area, op: 'clr' }); },
      key: function (i) { var ks = Object.keys(m); return i < ks.length ? ks[i] : null; },
      get length() { return Object.keys(m).length; },
    };
  }
  var store = C.store || {};
  try { Object.defineProperty(W, 'localStorage', { value: makeStore('l', store.l), configurable: true }); } catch (e) { report('storage shim: ' + e.message); }
  try { Object.defineProperty(W, 'sessionStorage', { value: makeStore('s', store.s), configurable: true }); } catch (e) { report('storage shim: ' + e.message); }

  /* ---- virtual location + history ---- */
  var V = { path: C.path != null ? C.path : 'index.html', search: C.search || '' };
  var basePath = new URL(C.base).pathname;
  var vhref = function () { return C.base + V.path + V.search + location.hash; };
  var abs = function (u) { return new URL(String(u), vhref()); };
  var inSite = function (x) { return x.href.indexOf(C.base) === 0; };
  function nav(u, rep, reload) {
    var x = abs(u);
    var here = new URL(vhref());
    if (!reload && x.href.split('#')[0] === here.href.split('#')[0] && x.hash) { location.hash = x.hash; return; }
    if (!inSite(x)) { try { W.open(x.href, '_blank', 'noopener'); } catch (e) { /* no popups in a sandbox */ } return; }
    send({ t: 'nav', href: x.href, rep: !!rep });
  }
  var L = {
    get href() { return vhref(); },
    set href(u) { nav(u); },
    get search() { return V.search; },
    set search(s) { s = String(s); nav(C.base + V.path + (s && s[0] !== '?' ? '?' + s : s)); },
    get pathname() { return basePath + V.path; },
    get origin() { return new URL(C.base).origin; },
    get host() { return new URL(C.base).host; },
    get hostname() { return new URL(C.base).hostname; },
    get protocol() { return new URL(C.base).protocol; },
    get port() { return ''; },
    get hash() { return location.hash; },
    set hash(h) { location.hash = h; },
    assign: function (u) { nav(u); },
    replace: function (u) { nav(u, true); },
    reload: function () { nav(vhref(), true, true); },
    toString: function () { return vhref(); },
  };
  function setUrl(s, u, push) {
    if (u == null || u === '') { history[push ? 'pushState' : 'replaceState'](s, ''); return; }
    var x = abs(u);
    var np = inSite(x) ? x.pathname.slice(basePath.length) || 'index.html' : V.path;
    var changed = np !== V.path || x.search !== V.search;
    V.path = np;
    V.search = x.search;
    if (changed) {
      history.replaceState(s, '', NATIVE + x.hash);
      send({ t: 'url', href: vhref(), push: !!push });
    } else {
      history[push ? 'pushState' : 'replaceState'](s, '', NATIVE + x.hash);
    }
  }
  W.__L = L;
  W.__H = {
    pushState: function (s, t, u) { setUrl(s, u, true); },
    replaceState: function (s, t, u) { setUrl(s, u, false); },
    back: function () { history.back(); },
    forward: function () { history.forward(); },
    go: function (n) { history.go(n); },
    get state() { return history.state; },
    get length() { return history.length; },
  };

  /* ---- links and forms: bubble phase, so page handlers that preventDefault win ---- */
  addEventListener('click', function (e) {
    if (e.defaultPrevented) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var raw = a.getAttribute('href');
    if (raw == null || /^\s*(mailto|tel|sms|javascript):/i.test(raw)) return;
    e.preventDefault();
    if (raw.charAt(0) === '#') { if (raw.length > 1) location.hash = raw; return; }
    nav(raw);
  });
  addEventListener('submit', function (e) {
    if (e.defaultPrevented) return;
    var f = e.target;
    e.preventDefault();
    if ((f.getAttribute('method') || 'get').toLowerCase() !== 'get') return;
    var x = abs(f.getAttribute('action') || V.path);
    var q = new URLSearchParams(new FormData(f, e.submitter || undefined)).toString();
    nav(x.href.split(/[?#]/)[0] + (q ? '?' + q : ''));
  });

  /* ---- iframes that point at a site page (Kerrline's on-demand live 3D) get it as srcdoc ---- */
  var pending = {}, reqId = 0;
  var srcDesc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
  Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
    configurable: true,
    enumerable: srcDesc.enumerable,
    get: function () { return srcDesc.get.call(this); },
    set: function (v) {
      var x = abs(v);
      if (inSite(x) && /\.html$/.test(x.pathname)) {
        var id = ++reqId, fr = this;
        pending[id] = function (doc) { fr.srcdoc = doc; };
        send({ t: 'doc', id: id, href: x.href });
        return;
      }
      srcDesc.set.call(this, v);
    },
  });
  addEventListener('message', function (e) {
    var d = e.data;
    if (!d || d.__sf !== 1) return;
    if (e.source === parent) {
      if (d.t === 'doc' && pending[d.id]) { pending[d.id](d.doc); delete pending[d.id]; }
      return;
    }
    // from an embedded page: storage writes and errors go up to the shell, page events do not
    if (d.t === 'st' || d.t === 'err') send(d);
  });

  /* ---- relative URLs set from code: resolved against the CDN folder, not the document ----
   * aura's CSP (base-uri) leaves <base> inert, so a relative src would load from aura's own host. */
  if (C.base && C.base.indexOf('.example/') < 0 && !C.noUrlPatch) {
    var REL = /^(?![a-z][a-z0-9+.-]*:|\/\/|#|\/|$)/i;
    // routes (shell.js): files matching prefix|suffix live on another media tag
    var routes = C.routes || [];
    var route = function (u) {
      if (!routes.length || u.indexOf(C.base) !== 0) return u;
      var rel = u.slice(C.base.length), bare = rel.split(/[?#]/)[0];
      for (var i = 0; i < routes.length; i++) if (bare.indexOf(routes[i].pre) === 0 && bare.slice(bare.length - routes[i].suf.length) === routes[i].suf) return routes[i].base + rel;
      return u;
    };
    var fix = function (u) { return typeof u === 'string' && REL.test(u) ? route(new URL(u, C.base).href) : u; };
    // when jsDelivr cannot fetch a file from GitHub (it happens during GitHub trouble), the same tag from raw
    var CDN = ['ht', 'tps:', '//', 'cdn', '.js', 'delivr', '.net', '/gh/'].join('');
    var RAW = ['ht', 'tps:', '//', 'raw', '.githubusercontent', '.com/'].join('');
    var toRaw = function (u) {
      if (!C.raw || typeof u !== 'string' || u.indexOf(CDN) !== 0) return null;
      var rest = u.slice(CDN.length), at = rest.indexOf('@'), sl = rest.indexOf('/', at);
      return at < 0 || sl < 0 ? null : RAW + rest.slice(0, at) + '/' + rest.slice(at + 1, sl) + rest.slice(sl);
    };
    W.__sfRaw = toRaw;
    // media written in the markup (no setter ran): the error reaches the window in the capture phase
    if (C.raw) addEventListener('error', function (e) {
      var el = e.target;
      if (!(el instanceof HTMLImageElement || el instanceof HTMLMediaElement) || el.__sfRawArmed || !retry(el, e)) return;
      el.__sfRawDone = 1; el.setAttribute('src', toRaw(el.currentSrc || el.getAttribute('src') || ''));
      if (el instanceof HTMLMediaElement) el.load();
    }, true);
    // the page's own error listeners on an image or video wait while the raw copy is tried (three's loaders listen
    // before src is set, so they would reject first); they run only when the raw copy fails too
    var retry = function (el, e) {
      if (e.__sfRetry == null) e.__sfRetry = !!(C.raw && !el.__sfRawDone && toRaw(el.currentSrc || el.getAttribute('src') || ''));
      return e.__sfRetry;
    };
    if (C.raw) [HTMLImageElement, HTMLMediaElement].forEach(function (K) {
      var ael = K.prototype.addEventListener;
      K.prototype.addEventListener = function (t, fn, o) {
        if (t !== 'error' || !fn || fn.__sfOwn) return ael.call(this, t, fn, o);
        var el = this, w = function (e) { if (retry(el, e)) return; return typeof fn === 'function' ? fn.call(el, e) : fn.handleEvent(e); };
        return ael.call(this, t, w, o);
      };
      var od = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'onerror');
      Object.defineProperty(K.prototype, 'onerror', { configurable: true, get: function () { return this.__sfOnerror || null; }, set: function (fn) {
        var el = this; el.__sfOnerror = fn;
        od.set.call(el, fn ? function (e) { if (retry(el, e)) return; return fn.call(el, e); } : null);
      } });
    });
    // img.decode() rejects when the first copy failed, even while the raw copy loads: wait for that one instead
    if (C.raw) {
      var dec = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function () {
        var el = this;
        return dec.call(el).catch(function (err) {
          if (!el.__sfRawDone && !toRaw(el.currentSrc || el.getAttribute('src') || '')) throw err;
          return new Promise(function (res, rej) {
            var go = function () { dec.call(el).then(res, function () { rej(err); }); };
            if (el.__sfRawDone && el.complete && el.naturalWidth) return go();
            el.addEventListener('load', go, { once: true });
            var bad = function (e) { if (!retry(el, e)) rej(err); else el.addEventListener('error', bad, { once: true }); };
            bad.__sfOwn = 1;
            el.addEventListener('error', bad, { once: true });
          });
        });
      };
    }
    var cross = function (el, u) {
      // CORS mode for media on another origin, so canvases and WebGL textures made from it stay untainted
      if (C.cors && typeof u === 'string' && /^https?:/i.test(u) && !el.hasAttribute('crossorigin')) el.crossOrigin = 'anonymous';
      if (C.raw && !el.__sfRawArmed) {
        el.__sfRawArmed = 1;
        var own = function (e) {
          if (!retry(el, e)) return;
          el.__sfRawDone = 1; el.setAttribute('src', toRaw(el.currentSrc || el.getAttribute('src') || ''));
          if (el instanceof HTMLMediaElement) el.load();
        };
        own.__sfOwn = 1;
        el.addEventListener('error', own);
      }
    };
    W.__sfAbs = fix;
    [[HTMLImageElement, ['src', 'srcset']], [HTMLSourceElement, ['src', 'srcset']], [HTMLMediaElement, ['src']], [HTMLVideoElement, ['poster']],
     [HTMLLinkElement, ['href']], [HTMLScriptElement, ['src']], [HTMLTrackElement, ['src']]].forEach(function (pair) {
      pair[1].forEach(function (prop) {
        var d = Object.getOwnPropertyDescriptor(pair[0].prototype, prop);
        if (!d || !d.set) return;
        Object.defineProperty(pair[0].prototype, prop, {
          configurable: true, enumerable: d.enumerable, get: d.get,
          set: function (v) { if (prop === 'src' && (this instanceof HTMLImageElement || this instanceof HTMLMediaElement)) cross(this, fix(v)); d.set.call(this, prop === 'srcset' ? String(v).split(',').map(function (p) { var t = p.trim().split(/\s+/); t[0] = fix(t[0]); return t.join(' '); }).join(', ') : fix(v)); },
        });
      });
    });
    var setAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (n, v) {
      var k = String(n).toLowerCase();
      if ((k === 'src' || k === 'poster' || (k === 'href' && this.tagName === 'LINK')) && !(this instanceof HTMLIFrameElement)) v = fix(String(v));
      if (k === 'src' && (this instanceof HTMLImageElement || this instanceof HTMLMediaElement)) cross(this, v);
      return setAttr.call(this, n, v);
    };
    // markup built in code (innerHTML templates) carries relative src/href/url() too
    var absHtml = function (h) {
      if (typeof h !== 'string' || !/(src|href|poster|srcset)\s*=|url\(/i.test(h)) return h;
      return h
        .replace(/(\s(?:src|poster|data-src)\s*=\s*)(["'])([^"']*)\2/gi, function (m, a, q, u) { return a + q + fix(u) + q; })
        .replace(/(<link\b[^>]*\shref\s*=\s*)(["'])([^"']*)\2/gi, function (m, a, q, u) { return a + q + fix(u) + q; })
        .replace(/(\ssrcset\s*=\s*)(["'])([^"']*)\2/gi, function (m, a, q, v) { return a + q + v.split(',').map(function (p) { var t = p.trim().split(/\s+/); t[0] = fix(t[0]); return t.join(' '); }).join(', ') + q; })
        .replace(/url\(\s*(&quot;|['"]?)([^'")&]+)\1\s*\)/gi, function (m, q, u) { return 'url(' + q + fix(u) + q + ')'; });
    };
    ['innerHTML', 'outerHTML'].forEach(function (prop) {
      var d = Object.getOwnPropertyDescriptor(Element.prototype, prop);
      Object.defineProperty(Element.prototype, prop, { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { d.set.call(this, absHtml(v)); } });
    });
    var iah = Element.prototype.insertAdjacentHTML;
    Element.prototype.insertAdjacentHTML = function (pos, h) { return iah.call(this, pos, absHtml(h)); };
    var ccf = Range.prototype.createContextualFragment;
    Range.prototype.createContextualFragment = function (h) { return ccf.call(this, absHtml(h)); };
    // three's FileLoader fetches a Request built from the relative URL; resolve it the same way
    var OR = W.Request;
    W.Request = function (input, init) { return new OR(typeof input === 'string' ? fix(input) : input, init); };
    W.Request.prototype = OR.prototype;
    var of = W.fetch;
    W.fetch = function (input, init) {
      var self = this, a = typeof input === 'string' ? fix(input) : input;
      var p = of.call(self, a, init);
      if (!C.raw) return p;
      var u = typeof a === 'string' ? a : a instanceof URL ? a.href : a instanceof Request ? a.url : '';
      var r = toRaw(u);
      if (!r) return p;
      var again = function () { return of.call(self, r, init && init.signal ? { signal: init.signal } : undefined); };
      return p.then(function (res) { return res.ok || res.status === 206 ? res : again(); }, function (e) { return e && e.name === 'AbortError' ? Promise.reject(e) : again(); });
    };
    var xo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, u) { var a = [].slice.call(arguments); a[1] = fix(typeof u === 'string' ? u : String(u)); return xo.apply(this, a); };
    // a <style> written from code (a component's @font-face) carries relative url() too
    var tcd = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
    Object.defineProperty(Node.prototype, 'textContent', { configurable: true, enumerable: tcd.enumerable, get: tcd.get, set: function (v) {
      if (this instanceof HTMLStyleElement && typeof v === 'string' && v.indexOf('url(') >= 0) v = v.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, function (m, q, u) { return 'url(' + q + fix(u) + q + ')'; });
      tcd.set.call(this, v);
    } });
    var sty = CSSStyleDeclaration.prototype.setProperty;
    CSSStyleDeclaration.prototype.setProperty = function (n, v, p) {
      if (typeof v === 'string' && v.indexOf('url(') >= 0) v = v.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, function (m, q, u) { return 'url(' + q + fix(u) + q + ')'; });
      return sty.call(this, n, v, p);
    };
  }

  /* ---- workers: built from source as blob URLs this document owns (works in an opaque origin) ---- */
  var workerUrls = {};
  W.__sfWorkerUrl = function (name) {
    if (!workerUrls[name]) workerUrls[name] = URL.createObjectURL(new Blob([(C.workers || {})[name] || ''], { type: 'text/javascript' }));
    return workerUrls[name];
  };

  /* ---- WebGPU: never wait forever for an adapter ---- */
  try {
    var g = navigator.gpu;
    if (g && g.requestAdapter) {
      var ra = g.requestAdapter.bind(g);
      g.requestAdapter = function (o) {
        return Promise.race([ra(o), new Promise(function (r) { setTimeout(function () { r(null); }, C.gpuMs || 1500); })]);
      };
    }
  } catch (e) { /* no WebGPU */ }

  if (!C.embed) {
    var title = function () { send({ t: 'title', v: document.title }); };
    document.addEventListener('DOMContentLoaded', function () { send({ t: 'ready', v: document.title }); });
    addEventListener('load', title);
  }
})();
