import { useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { tokenizeLine } from '../utils/syntax';
import { playTap } from '../utils/sound';

const TOKEN_COLORS: Record<string, string> = {
  keyword: '#FF7B72',
  string: '#79C0FF',
  comment: '#8B949E',
  number: '#E3B341',
  func: '#3FB950',
  plain: 'var(--fg)'
};

function renderInline(text: string): ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="mono rounded-md border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[12px] text-[var(--link)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[var(--fg)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function CodeBlock({ code, lang }: { code: string; lang: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    playTap(600);
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg)]">
      <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px] text-[var(--muted)]">
        <span className="mono">{lang || 'kod'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="btn-spring inline-flex items-center gap-1 text-[var(--fg)]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[var(--accent)]" />
              <span>Kopyalandı</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Kopyala</span>
            </>
          )}
        </button>
      </div>
      <pre className="code-scroll m-0 overflow-x-auto p-3 mono text-xs leading-5">
        {code.split('\n').map((line, idx) => (
          <div key={idx}>
            {tokenizeLine(line).map((tok, tIdx) => (
              <span key={tIdx} style={{ color: TOKEN_COLORS[tok.type] }}>
                {tok.text}
              </span>
            ))}
          </div>
        ))}
      </pre>
    </div>
  );
}

export function MarkdownView({ content }: { content: string }) {
  if (!content.trim()) {
    return (
      <p className="text-xs text-[var(--muted)]">
        Bu repo için henüz README eklenmedi.
      </p>
    );
  }

  const blocks: ReactNode[] = [];
  const lines = content.split('\n');
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing fence
      blocks.push(<CodeBlock key={`code-${i}`} code={codeLines.join('\n')} lang={lang} />);
      continue;
    }

    if (line.startsWith('### ')) {
      blocks.push(
        <h3 key={`h3-${i}`} className="pt-2 text-sm font-bold text-[var(--fg)]">
          {renderInline(line.slice(4))}
        </h3>
      );
      i++;
      continue;
    }

    if (line.startsWith('## ')) {
      blocks.push(
        <h2
          key={`h2-${i}`}
          className="pt-3 pb-1 text-base font-bold text-[var(--fg)] border-b border-[var(--border)]/70"
        >
          {renderInline(line.slice(3))}
        </h2>
      );
      i++;
      continue;
    }

    if (line.startsWith('# ')) {
      blocks.push(
        <h1
          key={`h1-${i}`}
          className="pb-1.5 text-xl font-bold tracking-tight text-[var(--fg)] border-b border-[var(--border)]"
        >
          {renderInline(line.slice(2))}
        </h1>
      );
      i++;
      continue;
    }

    if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
      const items: string[] = [];
      while (
        i < lines.length &&
        (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))
      ) {
        items.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="list-disc pl-5 space-y-1 text-sm text-[var(--muted)]">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (line.trim() === '') {
      i++;
      continue;
    }

    blocks.push(
      <p key={`p-${i}`} className="text-sm leading-relaxed text-[var(--muted)]">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-2.5">{blocks}</div>;
}
