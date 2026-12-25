// SamedHub Python 3.12 Background Web Worker (Brython 3.12.4)
// Supports real-time streaming print(), os.system('cls'/'clear'), time.sleep(),
// infinite animation loops (while True), and instant worker.terminate() stop!

const send = (type, payload) => self.postMessage({ type, ...(payload || {}) });
const stripAnsi = (str) =>
  String(str || '').replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '');

let pyReady = false;
const queue = [];

self.__pyClear = function () {
  send('clear', {});
};

self.__pyFlush = function (kind, text) {
  const clean = stripAnsi(text).replace(/\n$/, '');
  if (clean.length > 0) {
    send('out', { kind: kind || 'log', text: clean });
  }
};

function runCommand(msg) {
  const start = performance.now();
  send('running', { running: true });
  try {
    self.__pyExec(msg.code, Boolean(msg.isRepl));
  } catch (err) {
    send('out', {
      kind: 'error',
      text: err && err.message ? err.message : String(err)
    });
  } finally {
    if (!msg.isRepl) {
      send('out', {
        kind: 'info',
        text:
          'Python 3.12 tamamlandı (' +
          (performance.now() - start).toFixed(1) +
          ' ms)'
      });
    }
    send('running', { running: false });
  }
}

self.onmessage = function (ev) {
  const msg = ev.data;
  if (!msg || msg.source !== 'samedhub-py-cmd') return;
  if (!pyReady) {
    queue.push(msg);
    return;
  }
  runCommand(msg);
};

function bootPython() {
  try {
    send('status', { text: 'Python 3.12 çekirdeği yükleniyor...' });
    try {
      importScripts('https://cdn.jsdelivr.net/npm/brython@3.12.4/brython.min.js');
    } catch (_e1) {
      importScripts('https://unpkg.com/brython@3.12.4/brython.min.js');
    }

    send('status', { text: 'Standart kütüphane hazırlanıyor...' });
    try {
      importScripts('https://cdn.jsdelivr.net/npm/brython@3.12.4/brython_stdlib.js');
    } catch (_e2) {
      importScripts('https://unpkg.com/brython@3.12.4/brython_stdlib.js');
    }

    self.brython({ debug: 1, indexedDB: false });

    const bootstrapPy = [
      'import sys, io, os, time, builtins, traceback',
      'from browser import self as js_self',
      '_ns = {}',
      '_buf = []',
      '',
      'def _flush_buf(kind="log"):',
      '    if _buf:',
      '        text = "".join(_buf)',
      '        _buf.clear()',
      '        js_self.__pyFlush(kind, text)',
      '',
      'class _LiveOut:',
      '    def write(self, s):',
      '        if not s:',
      '            return 0',
      '        _buf.append(str(s))',
      '        if len(_buf) >= 120:',
      '            _flush_buf("log")',
      '        return len(s)',
      '    def flush(self):',
      '        _flush_buf("log")',
      '',
      'class _LiveErr:',
      '    def write(self, s):',
      '        if s:',
      '            js_self.__pyFlush("error", str(s))',
      '        return len(s)',
      '    def flush(self):',
      '        pass',
      '',
      'def _web_system(cmd=""):',
      '    c = str(cmd).strip().lower()',
      '    if c in ("cls", "clear", "cls || clear", "clear || cls"):',
      '        _buf.clear()',
      '        js_self.__pyClear()',
      '        return 0',
      '    return 0',
      'os.system = _web_system',
      '',
      'def _web_sleep(secs=0):',
      '    _flush_buf("log")',
      '    try:',
      '        s = min(max(float(secs), 0.0), 10.0)',
      '    except Exception:',
      '        s = 0.0',
      '    if s > 0:',
      '        end_t = time.time() + s',
      '        while time.time() < end_t:',
      '            pass',
      'time.sleep = _web_sleep',
      '',
      'def _web_input(prompt=""):',
      '    _flush_buf("log")',
      '    if prompt:',
      '        js_self.__pyFlush("log", str(prompt))',
      '    return ""',
      'builtins.input = _web_input',
      '',
      'def _run(code, is_repl):',
      '    _buf.clear()',
      '    old_o, old_e = sys.stdout, sys.stderr',
      '    sys.stdout = _LiveOut()',
      '    sys.stderr = _LiveErr()',
      '    try:',
      '        if is_repl:',
      '            try:',
      '                val = eval(code, _ns)',
      '                _flush_buf("log")',
      '                if val is not None:',
      '                    js_self.__pyFlush("repl", "← " + repr(val))',
      '            except SyntaxError:',
      '                exec(code, _ns)',
      '                _flush_buf("log")',
      '        else:',
      '            _ns.clear()',
      '            exec(code, _ns)',
      '            _flush_buf("log")',
      '    except SystemExit:',
      '        _flush_buf("log")',
      '    except KeyboardInterrupt:',
      '        _flush_buf("log")',
      '        js_self.__pyFlush("info", "Program durduruldu.")',
      '    except Exception:',
      '        _flush_buf("log")',
      '        js_self.__pyFlush("error", traceback.format_exc())',
      '    finally:',
      '        sys.stdout, sys.stderr = old_o, old_e',
      '',
      'js_self.__pyExec = _run'
    ].join('\n');

    self.__BRYTHON__.runPythonSource(bootstrapPy, '__samedhub_worker__');
    pyReady = true;
    send('ready', { text: 'Python 3.12 hazır' });
    while (queue.length > 0) {
      runCommand(queue.shift());
    }
  } catch (err) {
    send('error', {
      text:
        err && err.message ? err.message : 'Python 3.12 motoru başlatılamadı.'
    });
  }
}

bootPython();
