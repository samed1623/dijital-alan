import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ChevronDown,
  Minus,
  Plus,
  Redo2,
  Replace,
  Search,
  Sparkles,
  Undo2,
  WrapText,
  X
} from 'lucide-react';
import { tokenizeLine } from '../utils/syntax';
import { playTap } from '../utils/sound';

export type EditorLanguage = 'js' | 'ts' | 'html' | 'css' | 'py' | 'md';

interface RichCodeEditorProps {
  value: string;
  onChange: (next: string) => void;
  language: EditorLanguage;
  minHeight?: number;
  onRun?: () => void;
  onQuickSave?: () => void;
  placeholder?: string;
}

interface CompletionItem {
  label: string;
  insert: string;
  kind: 'fn' | 'kw' | 'prop' | 'var';
  cursorOffset?: number;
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

const QUICK_KEYS_DEFAULT: { label: string; insert: string; cursorOffset?: number }[] = [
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

const QUICK_KEYS_PY: { label: string; insert: string; cursorOffset?: number }[] = [
  { label: 'Tab', insert: '  ' },
  { label: ':', insert: ':' },
  { label: '( )', insert: '()', cursorOffset: 1 },
  { label: '[ ]', insert: '[]', cursorOffset: 1 },
  { label: '{ }', insert: '{}', cursorOffset: 1 },
  { label: '""', insert: '""', cursorOffset: 1 },
  { label: 'f""', insert: 'f"{}"', cursorOffset: 3 },
  { label: 'def', insert: 'def fn():\n  ', cursorOffset: 4 },
  { label: 'for', insert: 'for i in range():\n  ', cursorOffset: 15 },
  { label: 'print()', insert: 'print()', cursorOffset: 6 }
];

const COMPLETION_CATALOG: Record<EditorLanguage, CompletionItem[]> = {
  js: [
    { label: 'console.log()', insert: 'console.log()', kind: 'fn', cursorOffset: 12 },
    { label: 'console.table()', insert: 'console.table()', kind: 'fn', cursorOffset: 14 },
    { label: 'console.time()', insert: 'console.time("")', kind: 'fn', cursorOffset: 14 },
    { label: 'document.querySelector()', insert: 'document.querySelector("")', kind: 'fn', cursorOffset: 24 },
    { label: 'document.getElementById()', insert: 'document.getElementById("")', kind: 'fn', cursorOffset: 25 },
    { label: 'addEventListener()', insert: 'addEventListener("click", () => {\n  \n})', kind: 'fn', cursorOffset: 36 },
    { label: 'fetch()', insert: 'const res = await fetch("");\nconst data = await res.json();', kind: 'fn', cursorOffset: 25 },
    { label: 'setTimeout()', insert: 'setTimeout(() => {\n  \n}, 500);', kind: 'fn', cursorOffset: 21 },
    { label: 'setInterval()', insert: 'setInterval(() => {\n  \n}, 1000);', kind: 'fn', cursorOffset: 22 },
    { label: 'requestAnimationFrame()', insert: 'requestAnimationFrame()', kind: 'fn', cursorOffset: 22 },
    { label: 'JSON.stringify()', insert: 'JSON.stringify(, null, 2)', kind: 'fn', cursorOffset: 15 },
    { label: 'Array.from()', insert: 'Array.from({ length: 5 }, (_, i) => i)', kind: 'fn' },
    { label: 'function', insert: 'function ad() {\n  \n}', kind: 'kw', cursorOffset: 9 },
    { label: 'async function', insert: 'async function ad() {\n  \n}', kind: 'kw', cursorOffset: 15 },
    { label: 'return', insert: 'return ', kind: 'kw' },
    { label: 'forEach()', insert: 'forEach((item) => {\n  \n})', kind: 'fn', cursorOffset: 22 },
    { label: 'filter()', insert: 'filter((item) => )', kind: 'fn', cursorOffset: 17 },
    { label: 'reduce()', insert: 'reduce((acc, cur) => acc + cur, 0)', kind: 'fn' }
  ],
  ts: [
    { label: 'interface', insert: 'interface Model {\n  id: string;\n}', kind: 'kw', cursorOffset: 10 },
    { label: 'type', insert: 'type Durum = "acik" | "kapali";', kind: 'kw' },
    { label: 'Promise<T>', insert: 'Promise<void>', kind: 'kw' },
    { label: 'Record<string, unknown>', insert: 'Record<string, unknown>', kind: 'kw' },
    { label: 'console.log()', insert: 'console.log()', kind: 'fn', cursorOffset: 12 },
    { label: 'console.table()', insert: 'console.table()', kind: 'fn', cursorOffset: 14 },
    { label: 'fetch()', insert: 'const res = await fetch("");\nconst data = await res.json();', kind: 'fn', cursorOffset: 25 },
    { label: 'async function', insert: 'async function calistir(): Promise<void> {\n  \n}', kind: 'kw', cursorOffset: 45 },
    { label: 'return', insert: 'return ', kind: 'kw' }
  ],
  py: [
    { label: 'print()', insert: 'print()', kind: 'fn', cursorOffset: 6 },
    { label: 'range()', insert: 'range()', kind: 'fn', cursorOffset: 6 },
    { label: 'enumerate()', insert: 'enumerate()', kind: 'fn', cursorOffset: 10 },
    { label: 'def fonksiyon():', insert: 'def fonksiyon(x):\n  return x', kind: 'kw', cursorOffset: 4 },
    { label: 'for i in range():', insert: 'for i in range(10):\n  print(i)', kind: 'kw', cursorOffset: 15 },
    { label: 'import math', insert: 'import math', kind: 'kw' },
    { label: 'import json', insert: 'import json', kind: 'kw' },
    { label: 'import random', insert: 'import random', kind: 'kw' },
    { label: 'import statistics', insert: 'import statistics', kind: 'kw' },
    { label: 'class Model:', insert: 'class Model:\n  def __init__(self, ad):\n    self.ad = ad', kind: 'kw' },
    { label: 'lambda x:', insert: 'lambda x: x', kind: 'kw' },
    { label: 'try / except', insert: 'try:\n  \nexcept Exception as e:\n  print(e)', kind: 'kw', cursorOffset: 7 },
    { label: 'sorted()', insert: 'sorted()', kind: 'fn', cursorOffset: 7 },
    { label: 'len()', insert: 'len()', kind: 'fn', cursorOffset: 4 },
    { label: 'sum()', insert: 'sum()', kind: 'fn', cursorOffset: 4 }
  ],
  html: [
    { label: '<div class="">', insert: '<div class="">\n  \n</div>', kind: 'prop', cursorOffset: 12 },
    { label: '<button id="">', insert: '<button id="">Tıkla</button>', kind: 'prop', cursorOffset: 12 },
    { label: '<canvas id="">', insert: '<canvas id="c"></canvas>', kind: 'prop', cursorOffset: 12 },
    { label: '<section>', insert: '<section>\n  \n</section>', kind: 'prop', cursorOffset: 12 },
    { label: '<input type="text" />', insert: '<input type="text" placeholder="" />', kind: 'prop', cursorOffset: 32 },
    { label: '<img src="" alt="" />', insert: '<img src="" alt="" />', kind: 'prop', cursorOffset: 10 },
    { label: '<a href="">', insert: '<a href="" target="_blank">Bağlantı</a>', kind: 'prop', cursorOffset: 9 }
  ],
  css: [
    { label: 'display: flex;', insert: 'display: flex;', kind: 'prop' },
    { label: 'display: grid;', insert: 'display: grid;', kind: 'prop' },
    { label: 'place-items: center;', insert: 'place-items: center;', kind: 'prop' },
    { label: 'justify-content: space-between;', insert: 'justify-content: space-between;', kind: 'prop' },
    { label: 'align-items: center;', insert: 'align-items: center;', kind: 'prop' },
    { label: 'border-radius: 16px;', insert: 'border-radius: 16px;', kind: 'prop' },
    { label: 'background: linear-gradient();', insert: 'background: linear-gradient(135deg, #3fb950, #58a6ff);', kind: 'prop' },
    { label: 'box-shadow:', insert: 'box-shadow: 0 14px 32px rgba(0, 0, 0, 0.35);', kind: 'prop' },
    { label: 'transition:', insert: 'transition: transform 0.25s cubic-bezier(.34,1.56,.64,1);', kind: 'prop' },
    { label: 'backdrop-filter: blur(10px);', insert: 'backdrop-filter: blur(10px);', kind: 'prop' },
    { label: '@keyframes', insert: '@keyframes anim {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}', kind: 'kw' }
  ],
  md: [
    { label: '## Başlık', insert: '## ', kind: 'kw' },
    { label: '```ts kod bloğu', insert: '```ts\n\n```', kind: 'kw', cursorOffset: 6 },
    { label: '[Link](https://)', insert: '[Metin](https://)', kind: 'prop', cursorOffset: 1 }
  ]
};

const PY_KEYWORDS = new Set([
  'def', 'class', 'return', 'if', 'elif', 'else', 'for', 'while', 'in', 'not',
  'and', 'or', 'import', 'from', 'as', 'try', 'except', 'finally', 'with',
  'yield', 'lambda', 'pass', 'break', 'continue', 'True', 'False', 'None',
  'async', 'await', 'raise', 'global', 'nonlocal', 'is', 'del'
]);

function renderPythonTokens(line: string) {
  const parts: { text: string; type: string }[] = [];
  const re = /(#.*$|[fFrRbB]?(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b(?=\s*\()|\b[A-Za-z_][A-Za-z0-9_]*\b)/gm;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    if (m.index > last) {
      parts.push({ text: line.slice(last, m.index), type: 'plain' });
    }
    const tok = m[0];
    if (tok.startsWith('#')) parts.push({ text: tok, type: 'comment' });
    else if (tok.includes('"') || tok.includes("'"))
      parts.push({ text: tok, type: 'string' });
    else if (/^\d/.test(tok)) parts.push({ text: tok, type: 'number' });
    else if (PY_KEYWORDS.has(tok)) parts.push({ text: tok, type: 'keyword' });
    else if (line[m.index + tok.length] === '(')
      parts.push({ text: tok, type: 'func' });
    else parts.push({ text: tok, type: 'plain' });
    last = m.index + tok.length;
  }
  if (last < line.length) {
    parts.push({ text: line.slice(last), type: 'plain' });
  }
  return parts.length > 0 ? parts : [{ text: ' ', type: 'plain' }];
}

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
  if (lang === 'md' || lang === 'py') {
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
  const [cursorInfo, setCursorInfo] = useState({ line: 1, col: 1, pos: 0 });

  // Undo/Redo history stack
  const [history, setHistory] = useState<string[]>([value]);
  const [histIdx, setHistIdx] = useState(0);
  const skipHistoryPushRef = useRef(false);

  // Find & Replace
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const lastFindPosRef = useRef(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  // Reset history cleanly if value jumps from outside (template/tab switch)
  useEffect(() => {
    if (skipHistoryPushRef.current) {
      skipHistoryPushRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      setHistory((prev) => {
        if (prev[histIdx] === value) return prev;
        const sliced = prev.slice(0, histIdx + 1);
        const next = [...sliced, value].slice(-50);
        setHistIdx(next.length - 1);
        return next;
      });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [value, histIdx]);

  const canUndo = histIdx > 0;
  const canRedo = histIdx < history.length - 1;

  const handleUndo = () => {
    if (!canUndo) return;
    playTap(480);
    const nextIdx = histIdx - 1;
    skipHistoryPushRef.current = true;
    setHistIdx(nextIdx);
    onChange(history[nextIdx]);
  };

  const handleRedo = () => {
    if (!canRedo) return;
    playTap(560);
    const nextIdx = histIdx + 1;
    skipHistoryPushRef.current = true;
    setHistIdx(nextIdx);
    onChange(history[nextIdx]);
  };

  const lines = useMemo(() => value.split('\n'), [value]);
  const lineHeight = Math.round(fontSize * 1.62);

  // Live Autocomplete Engine (Catalog + Current Buffer Symbols)
  const { activeWord, wordStart, suggestions } = useMemo(() => {
    const pos = cursorInfo.pos;
    const before = value.slice(0, pos);
    const match = before.match(/([A-Za-z_@<#][A-Za-z0-9_.-]*)$/);
    if (!match || match[1].length < 2) {
      return { activeWord: '', wordStart: pos, suggestions: [] as CompletionItem[] };
    }
    const word = match[1];
    const lower = word.toLowerCase();
    const start = pos - word.length;

    const catalog = COMPLETION_CATALOG[language] || COMPLETION_CATALOG.js;
    const seen = new Set<string>();
    const results: CompletionItem[] = [];

    for (const item of catalog) {
      if (
        item.label.toLowerCase().includes(lower) &&
        item.insert.toLowerCase() !== lower
      ) {
        seen.add(item.label);
        results.push(item);
      }
      if (results.length >= 4) break;
    }

    // Scrape identifiers from current code buffer
    const idMatches = value.match(/\b[A-Za-z_][A-Za-z0-9_]{2,28}\b/g) || [];
    for (const id of idMatches) {
      if (
        id.toLowerCase().startsWith(lower) &&
        id !== word &&
        !seen.has(id)
      ) {
        seen.add(id);
        results.push({ label: id, insert: id, kind: 'var' });
      }
      if (results.length >= 6) break;
    }

    return { activeWord: word, wordStart: start, suggestions: results };
  }, [value, cursorInfo.pos, language]);

  const applyCompletion = (item: CompletionItem) => {
    playTap(640);
    const ta = textareaRef.current;
    const end = ta ? ta.selectionEnd : cursorInfo.pos;
    const next = value.slice(0, wordStart) + item.insert + value.slice(end);
    onChange(next);
    const caret =
      item.cursorOffset !== undefined
        ? wordStart + item.cursorOffset
        : wordStart + item.insert.length;
    requestAnimationFrame(() => {
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(caret, caret);
      updateCursorInfo();
    });
  };

  // Find matches count
  const findCount = useMemo(() => {
    if (!findQuery) return 0;
    const q = findQuery.toLowerCase();
    const text = value.toLowerCase();
    let count = 0;
    let idx = 0;
    while ((idx = text.indexOf(q, idx)) !== -1) {
      count++;
      idx += q.length;
    }
    return count;
  }, [value, findQuery]);

  const jumpToNextFind = () => {
    if (!findQuery || !textareaRef.current) return;
    playTap(540);
    const lowerVal = value.toLowerCase();
    const lowerQ = findQuery.toLowerCase();
    let pos = lowerVal.indexOf(lowerQ, lastFindPosRef.current);
    if (pos === -1) pos = lowerVal.indexOf(lowerQ, 0);
    if (pos === -1) return;
    lastFindPosRef.current = pos + findQuery.length;
    const ta = textareaRef.current;
    ta.focus();
    ta.setSelectionRange(pos, pos + findQuery.length);
    const lineIdx = value.slice(0, pos).split('\n').length - 1;
    ta.scrollTop = Math.max(0, lineIdx * lineHeight - 60);
    syncScroll();
    updateCursorInfo();
  };

  const handleReplaceOne = () => {
    if (!findQuery) return;
    const ta = textareaRef.current;
    const start = ta ? ta.selectionStart : 0;
    const end = ta ? ta.selectionEnd : 0;
    const selected = value.slice(start, end);
    if (selected.toLowerCase() === findQuery.toLowerCase()) {
      playTap(600);
      const next = value.slice(0, start) + replaceQuery + value.slice(end);
      onChange(next);
      lastFindPosRef.current = start + replaceQuery.length;
      return;
    }
    const idx = value.toLowerCase().indexOf(findQuery.toLowerCase(), start);
    if (idx === -1) return;
    playTap(600);
    const next =
      value.slice(0, idx) + replaceQuery + value.slice(idx + findQuery.length);
    onChange(next);
    lastFindPosRef.current = idx + replaceQuery.length;
  };

  const handleReplaceAll = () => {
    if (!findQuery) return;
    playTap(640);
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const next = value.replace(new RegExp(escaped, 'gi'), replaceQuery);
    onChange(next);
  };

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
      col: split[split.length - 1].length + 1,
      pos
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

    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onRun?.();
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onQuickSave?.();
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      setShowFind((v) => !v);
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) handleRedo();
      else handleUndo();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        if (value.slice(lineStart, lineStart + 2) === '  ') {
          const next = value.slice(0, lineStart) + value.slice(lineStart + 2);
          onChange(next);
          requestAnimationFrame(() => {
            ta.setSelectionRange(
              Math.max(lineStart, start - 2),
              Math.max(lineStart, end - 2)
            );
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

    if (e.key === 'Enter') {
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const currLine = value.slice(lineStart, start);
      const baseIndent = (currLine.match(/^\s*/) || [''])[0];
      const charBefore = value[start - 1];
      const charAfter = value[end];
      const opensBlock =
        charBefore === '{' ||
        charBefore === '(' ||
        charBefore === '[' ||
        (language === 'py' && charBefore === ':');

      e.preventDefault();
      if (
        charBefore !== ':' &&
        opensBlock &&
        charAfter === AUTO_PAIRS[charBefore]
      ) {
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
            : language === 'py'
              ? renderPythonTokens(line)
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

  const quickKeys = language === 'py' ? QUICK_KEYS_PY : QUICK_KEYS_DEFAULT;

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
      {/* Editor Mini Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
        <div className="flex items-center gap-1.5 mono">
          <span>
            Sat {cursorInfo.line}:{cursorInfo.col}
          </span>
          <span className="opacity-45">|</span>
          <span>{lines.length} satır</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={!canUndo}
            onClick={handleUndo}
            className="btn-spring inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] disabled:opacity-35"
            title="Geri Al (Ctrl+Z)"
            aria-label="Geri Al"
          >
            <Undo2 className="h-3 w-3" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={handleRedo}
            className="btn-spring inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)] disabled:opacity-35"
            title="İleri Al (Ctrl+Shift+Z)"
            aria-label="İleri Al"
          >
            <Redo2 className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={() => {
              playTap(520);
              setShowFind((v) => !v);
            }}
            className="btn-spring inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)]"
            style={{ color: showFind ? 'var(--accent)' : 'var(--fg)' }}
            title="Bul ve Değiştir (Ctrl+F)"
            aria-label="Bul ve Değiştir"
          >
            <Search className="h-3 w-3" />
          </button>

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
            <span className="hidden xs:inline sm:inline">Biçimle</span>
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
          <span className="mono w-5 text-center text-[10px]">{fontSize}</span>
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

      {/* Find & Replace Drawer */}
      {showFind && (
        <div className="border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 space-y-1.5 animate-spring">
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={findQuery}
              onChange={(e) => {
                setFindQuery(e.target.value);
                lastFindPosRef.current = 0;
              }}
              placeholder="Kodda bul..."
              className="mono flex-1 min-w-0 min-h-[30px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
            <span className="mono text-[10px] text-[var(--accent)] shrink-0 min-w-[48px] text-right">
              {findQuery ? `${findCount} bulgu` : ''}
            </span>
            <button
              type="button"
              onClick={jumpToNextFind}
              className="btn-spring inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
              title="Sonraki eşleşme"
              aria-label="Sonraki eşleşme"
            >
              <ChevronDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowFind(false)}
              className="btn-spring inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]"
              aria-label="Bul çubuğunu kapat"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={replaceQuery}
              onChange={(e) => setReplaceQuery(e.target.value)}
              placeholder="Bununla değiştir..."
              className="mono flex-1 min-w-0 min-h-[30px] rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={handleReplaceOne}
              className="btn-spring inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-1 text-[11px] font-medium text-[var(--fg)]"
            >
              <Replace className="h-3 w-3 text-[var(--link)]" />
              <span>Değiştir</span>
            </button>
            <button
              type="button"
              onClick={handleReplaceAll}
              className="btn-spring min-h-[30px] rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-fg)]"
            >
              Tümü
            </button>
          </div>
        </div>
      )}

      {/* Syntax-Highlighted Editor Canvas */}
      <div className="relative flex" style={{ height: `${minHeight}px` }}>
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

      {/* Live Autocomplete Suggestion Strip (Mobile & Desktop friendly!) */}
      {activeWord && suggestions.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap border-t border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 animate-spring">
          <span className="mono text-[10px] text-[var(--accent)] font-bold shrink-0">
            Öneri:
          </span>
          {suggestions.map((item) => (
            <button
              key={item.label}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyCompletion(item)}
              className="btn-spring inline-flex items-center gap-1 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-2 py-0.5 text-[11px] font-medium text-[var(--fg)]"
            >
              <span className="mono text-[9px] uppercase text-[var(--accent)]">
                {item.kind}
              </span>
              <span className="mono">{item.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Mobile-First Quick Symbol Bar */}
      <div className="flex items-center gap-1 overflow-x-auto whitespace-nowrap border-t border-[var(--border)] bg-[var(--surface-2)]/85 px-2.5 py-1.5">
        {quickKeys.map((k) => (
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
