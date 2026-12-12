/* Registo de erros técnicos do Chance & Claw (envia para o Sentry, servidor na UE).
   Sem SDK de terceiros e sem dados pessoais: só a mensagem do erro, o ficheiro/linha, o caminho da
   página (sem ?parâmetros), o idioma e o tipo de browser. Não envia contas, emails, nomes, IDs nem
   o que o jogador escreve. Máx. 5 erros distintos por sessão. Se o browser bloquear, não acontece nada. */
(function () {
  'use strict';
  var KEY = 'd8951d3c3d38c1ebde4d5c9cd3a9eda9';
  var URL = 'https://o4512590281965568.ingest.de.sentry.io/api/4512590303920208/envelope/?sentry_key=' + KEY + '&sentry_version=7';
  var DSN = 'https://' + KEY + '@o4512590281965568.ingest.de.sentry.io/4512590303920208';
  var RELEASE = 'chanceclaw@web';
  var seen = {}, count = 0, MAX = 5;

  function uid() {
    var a = new Uint8Array(16), s = '';
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < a.length; i++) s += ('0' + a[i].toString(16)).slice(-2);
    return s;
  }
  function frames(stack) {
    var out = [], lines = String(stack || '').split('\n');
    for (var i = 0; i < lines.length && out.length < 30; i++) {
      var m = /^\s*(?:at\s+(?:(.*?)\s+\()?)?(.*?):(\d+):(\d+)\)?\s*$/.exec(lines[i]) || /^\s*(.*?)@(.*?):(\d+):(\d+)\s*$/.exec(lines[i]);
      if (!m) continue;
      var f = (m[2] || '').replace(/[?#].*$/, '');
      out.push({ filename: f.replace(/^https?:\/\/[^/]+/, ''), function: m[1] || '?', lineno: +m[3], colno: +m[4], in_app: true });
    }
    return out.reverse();
  }
  function ignore(msg, file) {
    if (!msg) return true;
    if (/^Script error\.?$/i.test(msg)) return true;                    // erro de outro domínio, sem detalhe
    if (/ResizeObserver loop/i.test(msg)) return true;                  // aviso inofensivo
    if (/extension:\/\/|chrome-extension|moz-extension|safari-extension/i.test(String(file || '') + msg)) return true;
    return false;
  }
  function send(type, value, stack, file) {
    try {
      value = String(value == null ? '' : value).slice(0, 300);
      type = String(type || 'Error').slice(0, 60);
      if (ignore(value, file)) return;
      var k = type + '|' + value;
      if (seen[k] || count >= MAX) return;
      seen[k] = 1; count++;
      var id = uid();
      var ev = {
        event_id: id, timestamp: Date.now() / 1000, platform: 'javascript', level: 'error',
        environment: location.hostname === 'chanceclaw.eu' ? 'production' : 'other', release: RELEASE,
        exception: { values: [{ type: type, value: value, stacktrace: { frames: frames(stack) } }] },
        request: { url: location.origin + location.pathname },
        tags: { lang: (document.documentElement.lang || '').slice(0, 5) },
        contexts: { browser_ua: { ua: String(navigator.userAgent || '').slice(0, 200) } }
      };
      var body = JSON.stringify({ event_id: id, sent_at: new Date().toISOString(), dsn: DSN }) + '\n' +
                 JSON.stringify({ type: 'event' }) + '\n' + JSON.stringify(ev);
      if (window.fetch) fetch(URL, { method: 'POST', body: body, mode: 'cors', keepalive: true, credentials: 'omit',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' } }).catch(function () {});
    } catch (e) { /* o registo nunca pode partir o jogo */ }
  }
  window.addEventListener('error', function (e) {
    if (e && e.error) send(e.error.name, e.error.message, e.error.stack, e.filename);
    else if (e && e.message) send('Error', e.message, '', e.filename);
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    if (r && typeof r === 'object') send(r.name || 'UnhandledRejection', r.message || '[sem mensagem]', r.stack, '');
    else send('UnhandledRejection', r, '', '');
  });
  window.ccReportError = function (err, ctx) { // uso manual: ccReportError(e,'liga')
    try { send((err && err.name) || 'Error', ((ctx ? ctx + ': ' : '') + ((err && err.message) || err)), err && err.stack, ''); } catch (e) {}
  };
})();
