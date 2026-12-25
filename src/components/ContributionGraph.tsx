import { useMemo, useState } from 'react';
import { Flame } from 'lucide-react';
import { playTap } from '../utils/sound';

interface ContributionGraphProps {
  timestamps: string[];
}

interface DayCell {
  key: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export function ContributionGraph({ timestamps }: ContributionGraphProps) {
  const [selected, setSelected] = useState<DayCell | null>(null);

  const { weeks, totalCount, activeDays } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const iso of timestamps) {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    const totalDays = 12 * 7;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days: DayCell[] = [];
    let total = 0;
    let active = 0;

    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const count = counts.get(key) || 0;
      total += count;
      if (count > 0) active += 1;
      const level: 0 | 1 | 2 | 3 | 4 =
        count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
      const label = d.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'short'
      });
      days.push({ key, label, count, level });
    }

    const grouped: DayCell[][] = [];
    for (let w = 0; w < 12; w++) {
      grouped.push(days.slice(w * 7, w * 7 + 7));
    }
    return { weeks: grouped, totalCount: total, activeDays: active };
  }, [timestamps]);

  const heatColor = (level: 0 | 1 | 2 | 3 | 4) => {
    if (level === 0) return 'var(--heat-0)';
    if (level === 1) return 'var(--heat-1)';
    if (level === 2) return 'var(--heat-2)';
    if (level === 3) return 'var(--heat-3)';
    return 'var(--heat-4)';
  };

  return (
    <section
      aria-label="Katkı grafiği"
      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 space-y-3 animate-spring"
      style={{ animationDelay: '90ms' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Flame className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold text-[var(--fg)]">
            Son 12 Hafta Katkıları
          </h2>
        </div>
        <div className="flex items-center gap-3 text-xs text-[var(--muted)] mono">
          <span>
            <strong className="text-[var(--fg)]">{totalCount}</strong> işlem
          </span>
          <span>
            <strong className="text-[var(--fg)]">{activeDays}</strong> aktif gün
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="grid grid-cols-12 gap-1.5 min-w-[290px]">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="grid grid-rows-7 gap-1.5">
              {week.map((day, dIdx) => (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => {
                    playTap(440 + day.level * 70);
                    setSelected(day);
                  }}
                  title={`${day.label}: ${day.count} katkı`}
                  aria-label={`${day.label}, ${day.count} katkı`}
                  className="heat-cell aspect-square w-full rounded-[4px] border border-black/10 cursor-pointer"
                  style={{
                    backgroundColor: heatColor(day.level),
                    animationDelay: `${(wIdx * 7 + dIdx) * 8}ms`,
                    outline:
                      selected?.key === day.key
                        ? '2px solid var(--fg)'
                        : 'none',
                    outlineOffset: '1px'
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
        <span>
          {selected
            ? `${selected.label} · ${selected.count} katkı`
            : 'Detay için karelere dokun'}
        </span>
        <div className="flex items-center gap-1">
          <span>Az</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ backgroundColor: heatColor(lvl) }}
            />
          ))}
          <span>Çok</span>
        </div>
      </div>
    </section>
  );
}
