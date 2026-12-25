import { useState } from 'react';
import { Eye, Pencil, Save, X } from 'lucide-react';
import { MarkdownView } from './MarkdownView';
import { playTap } from '../utils/sound';

interface ReadmeEditorProps {
  initialValue: string;
  onSave: (nextReadme: string) => Promise<void>;
  onCancel: () => void;
}

const SNIPPET_BUTTONS: { label: string; insert: string }[] = [
  { label: 'H2', insert: '\n## Başlık\n' },
  { label: 'Kalın', insert: '**kalın metin**' },
  { label: 'Kod', insert: '\n```ts\nconsole.log("SamedHub");\n```\n' },
  { label: 'Liste', insert: '\n- Madde 1\n- Madde 2\n' },
  { label: 'Link', insert: '[SamedHub](https://samedbinay.cloud.run)' }
];

export function ReadmeEditor({
  initialValue,
  onSave,
  onCancel
}: ReadmeEditorProps) {
  const [draft, setDraft] = useState(initialValue);
  const [view, setView] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 animate-spring">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg)] p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              playTap(520);
              setView('write');
            }}
            className="btn-spring inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium"
            style={{
              backgroundColor: view === 'write' ? 'var(--surface-2)' : 'transparent',
              color: view === 'write' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <Pencil className="h-3 w-3" />
            <span>Yaz</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTap(540);
              setView('preview');
            }}
            className="btn-spring inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium"
            style={{
              backgroundColor: view === 'preview' ? 'var(--surface-2)' : 'transparent',
              color: view === 'preview' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <Eye className="h-3 w-3" />
            <span>Önizle</span>
          </button>
        </div>

        {view === 'write' && (
          <div className="flex flex-wrap items-center gap-1">
            {SNIPPET_BUTTONS.map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => {
                  playTap(500);
                  setDraft((prev) => `${prev}${btn.insert}`.slice(0, 12000));
                }}
                className="btn-spring mono rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] text-[var(--muted)] hover:text-[var(--fg)]"
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {view === 'write' ? (
        <textarea
          rows={11}
          maxLength={12000}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          spellCheck={false}
          className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--accent)]"
        />
      ) : (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-4 min-h-[200px]">
          <MarkdownView content={draft} />
        </div>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="btn-spring inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)]"
        >
          <X className="h-3.5 w-3.5" />
          <span>Vazgeç</span>
        </button>
        <button
          type="submit"
          disabled={saving}
          className="btn-spring inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          <Save className="h-3.5 w-3.5" />
          <span>{saving ? 'Kaydediliyor...' : 'README Kaydet'}</span>
        </button>
      </div>
    </form>
  );
}
