import { useMemo, useState } from 'react';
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

  const { weeks, monthLabels, totalCount } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const iso of timestamps) {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }

    const totalWeeks = 26;
    const totalDays = totalWeeks * 7;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days: DayCell[] = [];
    let total = 0;

    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const count = counts.get(key) || 0;
      total += count;
      const level: 0 | 1 | 2 | 3 | 4 =
        count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4;
      const label = d.toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
      days.push({ key, label, count, level });
    }

    const grouped: DayCell[][] = [];
    const months: { col: number; name: string }[] = [];
    let lastMonth = -1;

    for (let w = 0; w < totalWeeks; w++) {
      const slice = days.slice(w * 7, w * 7 + 7);
      grouped.push(slice);
      const firstDate = new Date(slice[0].key + 'T00:00:00');
      const m = firstDate.getMonth();
      if (m !== lastMonth) {
        const entry = {
          col: w,
          name: firstDate.toLocaleDateString('tr-TR', { month: 'short' })
        };
        if (months.length > 0 && w - months[months.length - 1].col < 3) {
          if (months[months.length - 1].col === 0) {
            months[months.length - 1] = entry;
          }
        } else {
          months.push(entry);
        }
        lastMonth = m;
      }
    }

    return { weeks: grouped, monthLabels: months, totalCount: total };
  }, [timestamps]);

  const heatColor = (level: 0 | 1 | 2 | 3 | 4) => {
    if (level === 0) return 'var(--heat-0)';
    if (level === 1) return 'var(--heat-1)';
    if (level === 2) return 'var(--heat-2)';
    if (level === 3) return 'var(--heat-3)';
    return 'var(--heat-4)';
  };

  return (
    <section aria-label="Contributions" className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-normal text-[var(--fg)]">
          <strong className="font-semibold">{totalCount}</strong> contributions in the last 6 months
        </h2>
      </div>

      <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 sm:p-4 space-y-2.5">
        <div className="overflow-x-auto pb-1">
          <div className="inline-block min-w-full">
            {/* Month Labels */}
            <div className="flex items-center gap-[3px] pl-[30px] mb-1 text-[10px] text-[var(--muted)]">
              {weeks.map((_, wIdx) => {
                const label = monthLabels.find((m) => m.col === wIdx);
                return (
                  <div
                    key={wIdx}
                    className="w-[11px] shrink-0 overflow-visible whitespace-nowrap"
                  >
                    {label ? label.name : ''}
                  </div>
                );
              })}
            </div>

            {/* Weekday Labels + 26-Week Contribution Grid */}
            <div className="flex items-start gap-1.5">
              <div className="grid grid-rows-7 gap-[3px] text-[10px] text-[var(--muted)] w-6 shrink-0 leading-[11px] pt-0.5">
                <span />
                <span>Pzt</span>
                <span />
                <span>Çar</span>
                <span />
                <span>Cum</span>
                <span />
              </div>

              <div className="flex gap-[3px]">
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                    {week.map((day) => (
                      <button
                        key={day.key}
                        type="button"
                        onClick={() => {
                          playTap(440 + day.level * 70);
                          setSelected(day);
                        }}
                        title={`${day.count === 0 ? 'No' : day.count} contributions on ${day.label}`}
                        aria-label={`${day.label}, ${day.count} katkı`}
                        className="h-[11px] w-[11px] rounded-[2px] border border-white/[0.04] cursor-pointer transition-transform hover:scale-125"
                        style={{
                          backgroundColor: heatColor(day.level),
                          outline:
                            selected?.key === day.key
                              ? '1.5px solid var(--fg)'
                              : 'none',
                          outlineOffset: '1px'
                        }}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Authentic GitHub Bottom Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--muted)] pt-1">
          <span>
            {selected ? (
              <>
                <strong className="text-[var(--fg)]">
                  {selected.count === 0 ? 'Katkı yok' : `${selected.count} katkı`}
                </strong>{' '}
                · {selected.label}
              </>
            ) : (
              'Güne dokunarak katkı detayını gör'
            )}
          </span>

          <div className="flex items-center gap-1">
            <span className="mr-0.5">Less</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className="h-[10px] w-[10px] rounded-[2px] border border-white/[0.05]"
                style={{ backgroundColor: heatColor(lvl) }}
              />
            ))}
            <span className="ml-0.5">More</span>
          </div>
        </div>
      </div>
    </section>
  );
}
