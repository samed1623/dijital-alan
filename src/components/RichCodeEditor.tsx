import { useMemo, useRef, useState } from 'react';
import { AlignLeft, Minus, Plus, Sparkles, WrapText } from 'lucide-react';
import { tokenizeLine } from '../utils/syntax';
import { playTap } from '../utils/sound';

export type EditorLanguage = 'js' | 'html' | 'css' | 'md';

interface RichCodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  language: EditorLanguage;
  minHeight?: number;
  onRun?: () => void;
  onQuickSave?: () => void;
  placeholder?: string;
}

const TOKEN_COLORS: Record<string, string> = {
  keyword: '#FF7B72',
  string: '#79C0FF',
  comment: '#8B949E',
  number: '#E3B341',
  func: '#3FB950',
  tag: '#7EE787',
  attr: '#79C0FF',
  plain: 'var(--fg)'
};

const AUTO_PAIRS: Record<string, string> = {
  '{': '}',
  '(': ')',
  '[': ']',
  '"': '"',
  "'": "'",
  '`': '`'
};

const QUICK_KEYS: { label: string; insert: string; cursorOffset?: number }[] = [
  { label: 'Tab', insert: '  ' },
  { label: '{ }', insert: '{}', cursorOffset: 1 },
  { label: '( )', insert: '()', cursorOffset: 1 },
  { label: '[ ]', insert: '[]', cursorOffset: 1 },
  { label: '=>', insert: ' => ' },
  { label: ';', insert: ';' },
  { label: '""', insert: '""', cursorOffset: 1 },
  { label: '``', insert: '``', cursorOffset: 1 },
  { label: '</>', insert: '<div></div>', cursorOffset: 5 },
  { label: 'log()', insert: 'console.log();', cursorOffset: 12 }
];

function renderHtmlTokens(line: string) {
  const parts: { text: string; type: string }[] = [];
  const re = /(<!--.*?-->|<\/?[a-zA-Z0-9-]+|\/?>|[a-zA-Z-]+(?==)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      parts.push({ text: line.slice(last, m.index), type: 'plain' });
    }
    const tok = m[0];
    if (tok.startsWith('<!--')) parts.push({ text: tok, type: 'comment' });
    else if (tok.startsWith('<') || tok === '>' || tok === '/>')
      parts.push({ text: tok, type: 'tag' });
    else if (tok.startsWith('"') || tok.startsWith("'"))
      parts.push({ text: tok, type: 'string' });
    else parts.push({ text: tok, type: 'attr' });
    last = m.index + tok.length;
  }
  if (last < line.length) {
    parts.push({ text: line.slice(last), type: 'plain' });
  }
  return parts.length > 0 ? parts : [{ text: ' ', type: 'plain' }];
}

function renderCssTokens(line: string) {
  const parts: { text: string; type: string }[] = [];
  const re = /(\/\*.*?\*\/|#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|vh|vw|%|s|ms|deg)?\b|[a-z-]+(?=\s*:)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      parts.push({ text: line.slice(last, m.index), type: 'plain' });
    }
    const tok = m[0];
    if (tok.startsWith('/*')) parts.push({ text: tok, type: 'comment' });
    else if (tok.startsWith('#') || /^\d/.test(tok))
      parts.push({ text: tok, type: 'number' });
    else if (tok.startsWith('"') || tok.startsWith("'"))
      parts.push({ text: tok, type: 'string' });
    else parts.push({ text: tok, type: 'attr' });
    last = m.index + tok.length;
  }
  if (last < line.length) {
    parts.push({ text: line.slice(last), type: 'plain' });
  }
  return parts.length > 0 ? parts : [{ text: ' ', type: 'plain' }];
}

function autoFormatCode(code: string, lang: EditorLanguage): string {
  if (lang === 'md') {
    return code
      .split('\n')
      .map((l) => l.replace(/\s+$/, ''))
      .join('\n');
  }
  const lines = code.split('\n');
  let indent = 0;
  const out: string[] = [];
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      out.push('');
      continue;
    }
    const closesFirst =
      /^[\}\]\)]/.test(trimmed) || (lang === 'html' && /^<\//.test(trimmed));
    if (closesFirst) indent = Math.max(0, indent - 1);
    out.push(`${'  '.repeat(indent)}${trimmed}`);

    const opens = (trimmed.match(/[\{\(\[]/g) || []).length;
    const closes = (trimmed.match(/[\}\)\]]/g) || []).length;
    if (lang === 'html') {
      const isOpeningTag =
        /^<[a-zA-Z][^>]*>$/.test(trimmed) &&
        !/^<(img|br|hr|input|meta|link|!doctype)/i.test(trimmed) &&
        !/\/>$/.test(trimmed) &&
        !trimmed.includes('</');
      if (isOpeningTag) indent++;
    } else {
      const delta = opens - closes;
      if (delta > 0) indent += delta;
      else if (delta < 0 && !closesFirst) indent = Math.max(0, indent + delta);
    }
  }
  return out.join('\n');
}

export function RichCodeEditor({
  value,
  onChange,
  language,
  minHeight = 230,
  onRun,
  onQuickSave,
  placeholder
}: RichCodeEditorProps) {
  const [fontSize, setFontSize] = useState(13);
  const [wordWrap, setWordWrap] = useState(false);
  const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1 });
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const lines = useMemo(() => value.split('\n'), [value]);
  const lineHeight = Math.round(fontSize * 1.62);

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const updateCursorInfo = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const pos = ta.selectionStart || 0;
    const before = value.slice(0, pos);
    const split = before.split('\n');
    setCursorInfo({
      line: split.length,
      col: split[split.length - 1].length + 1
    });
  };

  const insertAtCursor = (snippet: string, cursorOffset?: number) => {
    playTap(560);
    const ta = textareaRef.current;
    if (!ta) {
      onChange(value + snippet);
      return;
    }
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const next = value.slice(0, start) + snippet + value.slice(end);
    onChange(next);
    const nextCaret =
      cursorOffset !== undefined ? start + cursorOffset : start + snippet.length;
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(nextCaret, nextCaret);
      updateCursorInfo();
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;

    // Run shortcut: Cmd/Ctrl + Enter
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun?.();
      return;
    }

    // Save shortcut: Cmd/Ctrl + S
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onQuickSave?.();
      return;
    }

    // Tab / Shift+Tab indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        if (value.slice(lineStart, lineStart + 2) === '  ') {
          const next = value.slice(0, lineStart) + value.slice(lineStart + 2);
          onChange(next);
          requestAnimationFrame(() => {
            ta.setSelectionRange(Math.max(lineStart, start - 2), Math.max(lineStart, end - 2));
            updateCursorInfo();
          });
        }
      } else {
        const next = value.slice(0, start) + '  ' + value.slice(end);
        onChange(next);
        requestAnimationFrame(() => {
          ta.setSelectionRange(start + 2, start + 2);
          updateCursorInfo();
        });
      }
      return;
    }

    // Smart Enter auto-indent
    if (e.key === 'Enter') {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const currLine = value.slice(lineStart, start);
      const baseIndent = (currLine.match(/^\s*/) || [''])[0];
      const charBefore = value[start - 1];
      const charAfter = value[end];
      const opensBlock =
        charBefore === '{' || charBefore === '(' || charBefore === '[';

      e.preventDefault();
      if (opensBlock && charAfter === AUTO_PAIRS[charBefore]) {
        const insert = `\n${baseIndent}  \n${baseIndent}`;
        const next = value.slice(0, start) + insert + value.slice(end);
        onChange(next);
        const caret = start + 1 + baseIndent.length + 2;
        requestAnimationFrame(() => {
          ta.setSelectionRange(caret, caret);
          updateCursorInfo();
        });
      } else {
        const extra = opensBlock ? '  ' : '';
        const insert = `\n${baseIndent}${extra}`;
        const next = value.slice(0, start) + insert + value.slice(end);
        onChange(next);
        const caret = start + insert.length;
        requestAnimationFrame(() => {
          ta.setSelectionRange(caret, caret);
          updateCursorInfo();
        });
      }
      return;
    }

    // Auto-close brackets & quotes
    if (AUTO_PAIRS[e.key] && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const closeChar = AUTO_PAIRS[e.key];
      const selected = value.slice(start, end);
      e.preventDefault();
      const next =
        value.slice(0, start) + e.key + selected + closeChar + value.slice(end);
      onChange(next);
      requestAnimationFrame(() => {
        if (selected) {
          ta.setSelectionRange(start + 1, end + 1);
        } else {
          ta.setSelectionRange(start + 1, start + 1);
        }
        updateCursorInfo();
      });
    }
  };

  const renderedLines = useMemo(() => {
    return lines.map((line, idx) => {
      if (language === 'md') {
        const isHeading = /^#{1,6}\s/.test(line);
        const isBullet = /^\s*[-*]\s/.test(line);
        return (
          <div key={idx}>
            <span
              style={{
                color: isHeading
                  ? '#79C0FF'
                  : isBullet
                    ? '#3FB950'
                    : 'var(--fg)',
                fontWeight: isHeading ? 700 : 400
              }}
            >
              {line || ' '}
            </span>
          </div>
        );
      }

      const tokens =
        language === 'html'
          ? renderHtmlTokens(line)
          : language === 'css'
            ? renderCssTokens(line)
            : tokenizeLine(line);

      return (
        <div
          key={idx}
          style={{
            backgroundColor:
              !wordWrap && cursorInfo.line === idx + 1
                ? 'color-mix(in srgb, var(--link) 8%, transparent)'
                : 'transparent'
          }}
        >
          {tokens.map((tok, tIdx) => (
            <span key={tIdx} style={{ color: TOKEN_COLORS[tok.type] || 'var(--fg)' }}>
              {tok.text}
            </span>
          ))}
        </div>
      );
    });
  }, [lines, language, wordWrap, cursorInfo.line]);

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
      {/* Editor Mini Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
        <div className="flex items-center gap-2 mono">
          <span>
            Sat {cursorInfo.line} · Süt {cursorInfo.col}
          </span>
          <span className="opacity-50">|</span>
          <span>{lines.length} satır</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              playTap(560);
              onChange(autoFormatCode(value, language));
            }}
            className="btn-spring inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] text-[var(--fg)]"
            title="Girintileri düzenle"
          >
            <Sparkles className="h-3 w-3 text-[var(--star)]" />
            <span>Biçimlendir</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTap(500);
              setWordWrap((w) => !w);
            }}
            className="btn-spring inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)]"
            style={{ color: wordWrap ? 'var(--accent)' : 'var(--muted)' }}
            title="Satır kaydırma (Word Wrap)"
            aria-label="Satır kaydırma"
          >
            {wordWrap ? (
              <WrapText className="h-3 w-3" />
            ) : (
              <AlignLeft className="h-3 w-3" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              playTap(480);
              setFontSize((s) => Math.max(11, s - 1));
            }}
            className="btn-spring inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
            aria-label="Yazı boyutunu küçült"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="mono w-6 text-center text-[10px]">{fontSize}</span>
          <button
            type="button"
            onClick={() => {
              playTap(520);
              setFontSize((s) => Math.min(18, s + 1));
            }}
            className="btn-spring inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
            aria-label="Yazı boyutunu büyüt"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Syntax-Highlighted Editor Canvas */}
      <div className="relative flex" style={{ height: `${minHeight}px` }}>
        {/* Synchronized Line Numbers */}
        <div
          ref={gutterRef}
          aria-hidden="true"
          className="select-none overflow-hidden border-r border-[var(--border)]/70 bg-[var(--surface)]/50 py-3 pr-2.5 pl-2 text-right mono text-[var(--muted)]/65 shrink-0"
          style={{
            width: lines.length >= 100 ? '44px' : '38px',
            fontSize: `${fontSize}px`,
            lineHeight: `${lineHeight}px`
          }}
        >
          {lines.map((_, idx) => (
            <div
              key={idx}
              style={{
                color:
                  cursorInfo.line === idx + 1 ? 'var(--accent)' : undefined,
                fontWeight: cursorInfo.line === idx + 1 ? 700 : 400
              }}
            >
              {idx + 1}
            </div>
          ))}
        </div>

        {/* Highlight Layer + Caret Textarea Overlay */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="mono pointer-events-none absolute inset-0 m-0 overflow-hidden p-3"
            style={{
              fontSize: `${fontSize}px`,
              lineHeight: `${lineHeight}px`,
              tabSize: 2,
              whiteSpace: wordWrap ? 'pre-wrap' : 'pre',
              wordBreak: wordWrap ? 'break-word' : 'normal',
              overflowWrap: wordWrap ? 'break-word' : 'normal'
            }}
          >
            {renderedLines}
          </pre>

          <textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              requestAnimationFrame(updateCursorInfo);
            }}
            onScroll={syncScroll}
            onKeyDown={handleKeyDown}
            onKeyUp={updateCursorInfo}
            onClick={updateCursorInfo}
            onSelect={updateCursorInfo}
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            placeholder={placeholder}
            className="code-scroll mono relative z-10 h-full w-full resize-none border-0 bg-transparent p-3 text-transparent caret-[var(--accent)] outline-none selection:bg-[var(--link)]/30"
            style={{
              fontSize: `${fontSize}px`,
              lineHeight: `${lineHeight}px`,
              tabSize: 2,
              whiteSpace: wordWrap ? 'pre-wrap' : 'pre',
              wordBreak: wordWrap ? 'break-word' : 'normal',
              overflowWrap: wordWrap ? 'break-word' : 'normal'
            }}
          />
        </div>
      </div>

      {/* Mobile-First Quick Symbol Bar */}
      <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap border-t border-[var(--border)] bg-[var(--surface-2)]/85 px-2.5 py-1.5">
        {QUICK_KEYS.map((k) => (
          <button
            key={k.label}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insertAtCursor(k.insert, k.cursorOffset)}
            className="btn-spring mono min-h-[30px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--fg)] active:border-[var(--accent)]"
          >
            {k.label}
          </button>
        ))}
      </div>
    </div>
  );
}
