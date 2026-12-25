import { useMemo } from 'react';
import { LANGUAGE_COLORS } from '../types';

interface LanguageBarProps {
  languages: string[];
  title?: string;
}

export function LanguageBar({ languages, title }: LanguageBarProps) {
  const breakdown = useMemo(() => {
    if (languages.length === 0) return [];
    const counts = new Map<string, number>();
    for (const l of languages) {
      if (!l) continue;
      counts.set(l, (counts.get(l) || 0) + 1);
    }
    const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
    if (total === 0) return [];
    return Array.from(counts.entries())
      .map(([name, count]) => ({
        name,
        pct: Math.round((count / total) * 1000) / 10,
        color: LANGUAGE_COLORS[name] || 'var(--accent)'
      }))
      .sort((a, b) => b.pct - a.pct);
  }, [languages]);

  if (breakdown.length === 0) return null;

  return (
    <div className="space-y-2">
      {title && (
        <div className="flex items-center justify-between text-[11px] font-medium text-[var(--muted)]">
          <span>{title}</span>
          <span className="mono">{breakdown.length} dil</span>
        </div>
      )}
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg)] gap-0.5">
        {breakdown.map((item) => (
          <div
            key={item.name}
            title={`${item.name}: %${item.pct}`}
            className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
            style={{
              width: `${Math.max(item.pct, 4)}%`,
              backgroundColor: item.color
            }}
          />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--muted)]">
        {breakdown.slice(0, 5).map((item) => (
          <span key={item.name} className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="text-[var(--fg)] font-medium">{item.name}</span>
            <span className="mono">%{item.pct}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
