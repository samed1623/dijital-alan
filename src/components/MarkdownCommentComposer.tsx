import { useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  Code,
  Eye,
  Heading,
  Italic,
  Link2,
  Pencil,
  Quote,
  Send,
  Zap
} from 'lucide-react';
import { MarkdownView } from './MarkdownView';
import { playTap } from '../utils/sound';

interface MarkdownCommentComposerProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  placeholder?: string;
  submitLabel?: string;
}

const SAVED_REPLIES = [
  {
    label: 'İnceliyorum',
    body: 'Bildirim için teşekkürler! Bunu inceleyip kısa süre içinde dönüş yapacağım.'
  },
  {
    label: 'Çözüldü ✅',
    body: 'Bu sorun son commit ile çözüldü ve ana dala eklendi. Kontrol edip doğrulayabilirsin ✅'
  },
  {
    label: 'Ek Bilgi İste',
    body: 'Bu durumu yeniden üretebilmem için hangi tarayıcı/cihazda aldığını ve varsa hata çıktısını paylaşabilir misin?'
  }
];

export function MarkdownCommentComposer({
  value,
  onChange,
  onSubmit,
  placeholder = 'Markdown destekli yorum yaz...',
  submitLabel = 'Comment'
}: MarkdownCommentComposerProps) {
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const [showReplies, setShowReplies] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const insertWrap = (before: string, after = '', sample = '') => {
    playTap(480);
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${sample}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || sample;
    const next =
      value.slice(0, start) + before + selected + after + value.slice(end);
    onChange(next.slice(0, 2000));
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = start + before.length;
      el.selectionEnd = start + before.length + selected.length;
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim()) return;
        onSubmit();
        setTab('write');
      }}
      className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden"
    >
      {/* Authentic GitHub Write | Preview + Markdown Formatting Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-2 pt-1.5">
        <div className="flex items-center gap-1 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setTab('write')}
            className="inline-flex items-center gap-1 rounded-t px-2.5 py-1"
            style={{
              backgroundColor: tab === 'write' ? 'var(--bg)' : 'transparent',
              color: tab === 'write' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <Pencil className="h-3 w-3" />
            <span>Write</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('preview')}
            className="inline-flex items-center gap-1 rounded-t px-2.5 py-1"
            style={{
              backgroundColor: tab === 'preview' ? 'var(--bg)' : 'transparent',
              color: tab === 'preview' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <Eye className="h-3 w-3" />
            <span>Preview</span>
          </button>
        </div>

        {tab === 'write' && (
          <div className="flex items-center gap-0.5 pb-1 text-[var(--muted)]">
            <button
              type="button"
              onClick={() => insertWrap('### ', '', 'Başlık')}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg)] hover:text-[var(--fg)]"
              title="Başlık"
            >
              <Heading className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertWrap('**', '**', 'kalın')}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg)] hover:text-[var(--fg)]"
              title="Kalın"
            >
              <Bold className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertWrap('_', '_', 'italik')}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg)] hover:text-[var(--fg)]"
              title="İtalik"
            >
              <Italic className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertWrap('> ', '', 'alıntı')}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg)] hover:text-[var(--fg)]"
              title="Alıntı"
            >
              <Quote className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertWrap('`', '`', 'kod')}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg)] hover:text-[var(--fg)]"
              title="Kod"
            >
              <Code className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertWrap('[', '](https://)', 'bağlantı')}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg)] hover:text-[var(--fg)]"
              title="Link"
            >
              <Link2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => insertWrap('- [ ] ', '', 'görev')}
              className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-[var(--bg)] hover:text-[var(--fg)]"
              title="Görev listesi"
            >
              <CheckSquare className="h-3.5 w-3.5" />
            </button>

            {/* Saved Replies Popover */}
            <div className="relative ml-1">
              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  setShowReplies((p) => !p);
                }}
                className="inline-flex h-6 items-center gap-1 rounded px-1.5 text-[10px] font-semibold hover:bg-[var(--bg)] hover:text-[var(--fg)]"
                title="Hazır yanıtlar (Saved replies)"
              >
                <Zap className="h-3 w-3 text-[#E3B341]" />
                <span className="hidden sm:inline">Saved replies</span>
              </button>

              {showReplies && (
                <div className="absolute right-0 top-7 z-30 w-56 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] p-1 shadow-xl space-y-0.5">
                  {SAVED_REPLIES.map((sr) => (
                    <button
                      key={sr.label}
                      type="button"
                      onClick={() => {
                        playTap(560);
                        onChange(value ? `${value}\n${sr.body}` : sr.body);
                        setShowReplies(false);
                      }}
                      className="w-full rounded px-2 py-1.5 text-left text-[11px] hover:bg-[var(--surface-2)]"
                    >
                      <div className="font-semibold text-[var(--fg)]">{sr.label}</div>
                      <div className="text-[10px] text-[var(--muted)] truncate">
                        {sr.body}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {tab === 'write' ? (
        <textarea
          ref={textareaRef}
          rows={3}
          maxLength={2000}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-[var(--bg)] p-2.5 text-xs text-[var(--fg)] outline-none resize-y"
        />
      ) : (
        <div className="min-h-[76px] p-3 text-xs bg-[var(--bg)]">
          {value.trim() ? (
            <MarkdownView content={value} />
          ) : (
            <span className="text-[var(--muted)]">Önizlenecek içerik yok.</span>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface)]/60 px-2.5 py-1.5">
        <span className="text-[10px] text-[var(--muted)]">
          Markdown desteklenir · {value.length}/2000
        </span>
        <button
          type="submit"
          disabled={!value.trim()}
          className="gh-btn-green h-7 px-3 disabled:opacity-45"
        >
          <Send className="h-3 w-3" />
          <span>{submitLabel}</span>
        </button>
      </div>
    </form>
  );
}
