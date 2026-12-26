import { useMemo, useState } from 'react';
import { Columns2, Rows3 } from 'lucide-react';
import { playTap } from '../utils/sound';

interface CommitDiffViewProps {
  patch?: string;
  filePath: string;
  additions: number;
  deletions: number;
}

interface ParsedDiffRow {
  type: 'add' | 'del' | 'ctx' | 'meta';
  oldNo: number | null;
  newNo: number | null;
  text: string;
}

interface SplitDiffRow {
  left: ParsedDiffRow | null;
  right: ParsedDiffRow | null;
}

export function CommitDiffView({
  patch,
  filePath,
  additions,
  deletions
}: CommitDiffViewProps) {
  const [mode, setMode] = useState<'unified' | 'split'>('unified');

  const parsedRows = useMemo<ParsedDiffRow[]>(() => {
    if (!patch || !patch.trim()) return [];
    const rawLines = patch.split('\n');
    let oldLine = 1;
    let newLine = 1;
    const rows: ParsedDiffRow[] = [];

    for (const raw of rawLines) {
      if (raw.startsWith('@@')) {
        const match = raw.match(/@@\s*-(\d+)(?:,\d+)?\s*\+(\d+)(?:,\d+)?\s*@@/);
        if (match) {
          oldLine = Number.parseInt(match[1], 10) || oldLine;
          newLine = Number.parseInt(match[2], 10) || newLine;
        }
        rows.push({ type: 'meta', oldNo: null, newNo: null, text: raw });
      } else if (raw.startsWith('+') && !raw.startsWith('+++')) {
        rows.push({
          type: 'add',
          oldNo: null,
          newNo: newLine++,
          text: raw.slice(1)
        });
      } else if (raw.startsWith('-') && !raw.startsWith('---')) {
        rows.push({
          type: 'del',
          oldNo: oldLine++,
          newNo: null,
          text: raw.slice(1)
        });
      } else if (raw.startsWith('+++') || raw.startsWith('---')) {
        rows.push({ type: 'meta', oldNo: null, newNo: null, text: raw });
      } else {
        const text = raw.startsWith(' ') ? raw.slice(1) : raw;
        rows.push({
          type: 'ctx',
          oldNo: oldLine++,
          newNo: newLine++,
          text
        });
      }
    }
    return rows;
  }, [patch]);

  const splitRows = useMemo<SplitDiffRow[]>(() => {
    const pairs: SplitDiffRow[] = [];
    let i = 0;
    while (i < parsedRows.length) {
      const row = parsedRows[i];
      if (row.type === 'meta') {
        pairs.push({ left: row, right: row });
        i++;
      } else if (row.type === 'ctx') {
        pairs.push({ left: row, right: row });
        i++;
      } else {
        const dels: ParsedDiffRow[] = [];
        const adds: ParsedDiffRow[] = [];
        while (i < parsedRows.length && parsedRows[i].type === 'del') {
          dels.push(parsedRows[i++]);
        }
        while (i < parsedRows.length && parsedRows[i].type === 'add') {
          adds.push(parsedRows[i++]);
        }
        const maxLen = Math.max(dels.length, adds.length);
        for (let k = 0; k < maxLen; k++) {
          pairs.push({
            left: dels[k] || null,
            right: adds[k] || null
          });
        }
      }
    }
    return pairs;
  }, [parsedRows]);

  // Authentic GitHub 5-block diffstat indicator
  const totalChanges = additions + deletions;
  const greenBlocks =
    totalChanges === 0
      ? 0
      : Math.min(5, Math.round((additions / totalChanges) * 5));
  const redBlocks =
    totalChanges === 0
      ? 0
      : Math.min(5 - greenBlocks, Math.round((deletions / totalChanges) * 5));
  const neutralBlocks = Math.max(0, 5 - greenBlocks - redBlocks);

  if (!patch || !patch.trim()) {
    return (
      <div className="mt-2.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 text-xs text-[var(--muted)]">
        <span className="mono text-[var(--fg)]">{filePath}</span> için özet: +{additions} / -{deletions} satır.
      </div>
    );
  }

  return (
    <div className="mt-2.5 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)]">
      {/* Authentic GitHub Diff File Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-1.5 text-[11px]">
        <div className="flex items-center gap-2 min-w-0">
          {/* 5-Square GitHub Diffstat */}
          <span
            className="inline-flex items-center gap-0.5 shrink-0"
            title={`+${additions} ekleme, -${deletions} silme`}
          >
            <span className="mono font-semibold text-[#3FB950] mr-0.5">
              +{additions}
            </span>
            <span className="mono font-semibold text-[#F85149] mr-1">
              -{deletions}
            </span>
            {Array.from({ length: greenBlocks }).map((_, i) => (
              <span
                key={`g${i}`}
                className="h-2 w-2 rounded-[1px] bg-[#3FB950]"
              />
            ))}
            {Array.from({ length: redBlocks }).map((_, i) => (
              <span
                key={`r${i}`}
                className="h-2 w-2 rounded-[1px] bg-[#F85149]"
              />
            ))}
            {Array.from({ length: neutralBlocks }).map((_, i) => (
              <span
                key={`n${i}`}
                className="h-2 w-2 rounded-[1px] bg-[var(--border)]"
              />
            ))}
          </span>
          <span className="mono font-medium text-[var(--fg)] truncate">
            {filePath}
          </span>
        </div>

        {/* Unified / Split Segmented Switch */}
        <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playTap(520);
              setMode('unified');
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor:
                mode === 'unified' ? 'var(--surface-2)' : 'transparent',
              color: mode === 'unified' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <Rows3 className="h-3 w-3" />
            <span>Unified</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTap(520);
              setMode('split');
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor:
                mode === 'split' ? 'var(--surface-2)' : 'transparent',
              color: mode === 'split' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <Columns2 className="h-3 w-3" />
            <span>Split</span>
          </button>
        </div>
      </div>

      {/* Unified View */}
      {mode === 'unified' ? (
        <div className="code-scroll max-h-72 overflow-auto mono text-[11px] leading-5">
          <table className="w-full border-collapse">
            <tbody>
              {parsedRows.map((row, idx) => {
                const bg =
                  row.type === 'add'
                    ? 'rgba(46, 160, 67, 0.15)'
                    : row.type === 'del'
                      ? 'rgba(248, 81, 73, 0.15)'
                      : row.type === 'meta'
                        ? 'rgba(56, 139, 253, 0.12)'
                        : 'transparent';
                const gutterBg =
                  row.type === 'add'
                    ? 'rgba(46, 160, 67, 0.24)'
                    : row.type === 'del'
                      ? 'rgba(248, 81, 73, 0.24)'
                      : 'transparent';
                const fg =
                  row.type === 'add'
                    ? '#3FB950'
                    : row.type === 'del'
                      ? '#F85149'
                      : row.type === 'meta'
                        ? 'var(--link)'
                        : 'var(--fg)';

                return (
                  <tr key={idx} style={{ backgroundColor: bg }}>
                    <td
                      className="w-9 select-none px-2 text-right text-[10px] text-[var(--muted)]/70"
                      style={{ backgroundColor: gutterBg }}
                    >
                      {row.oldNo ?? ''}
                    </td>
                    <td
                      className="w-9 select-none px-2 text-right text-[10px] text-[var(--muted)]/70 border-r border-[var(--border)]/50"
                      style={{ backgroundColor: gutterBg }}
                    >
                      {row.newNo ?? ''}
                    </td>
                    <td
                      className="w-5 select-none text-center font-semibold"
                      style={{ color: fg }}
                    >
                      {row.type === 'add' ? '+' : row.type === 'del' ? '-' : ''}
                    </td>
                    <td
                      className="pr-3 whitespace-pre"
                      style={{
                        color: row.type === 'meta' ? 'var(--link)' : 'var(--fg)'
                      }}
                    >
                      {row.text || ' '}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Authentic GitHub Side-by-Side Split Diff View */
        <div className="code-scroll max-h-72 overflow-auto mono text-[11px] leading-5">
          <table className="w-full min-w-[540px] border-collapse table-fixed">
            <tbody>
              {splitRows.map((pair, idx) => {
                if (pair.left?.type === 'meta') {
                  return (
                    <tr
                      key={idx}
                      style={{ backgroundColor: 'rgba(56, 139, 253, 0.12)' }}
                    >
                      <td
                        colSpan={4}
                        className="px-3 py-0.5 text-[10px] text-[var(--link)] whitespace-pre"
                      >
                        {pair.left.text}
                      </td>
                    </tr>
                  );
                }

                const lBg =
                  pair.left?.type === 'del'
                    ? 'rgba(248, 81, 73, 0.15)'
                    : !pair.left
                      ? 'var(--surface-2)'
                      : 'transparent';
                const rBg =
                  pair.right?.type === 'add'
                    ? 'rgba(46, 160, 67, 0.15)'
                    : !pair.right
                      ? 'var(--surface-2)'
                      : 'transparent';

                return (
                  <tr key={idx}>
                    <td
                      className="w-9 select-none px-1.5 text-right text-[10px] text-[var(--muted)]/70"
                      style={{ backgroundColor: lBg }}
                    >
                      {pair.left?.oldNo ?? ''}
                    </td>
                    <td
                      className="w-1/2 border-r border-[var(--border)] px-2 whitespace-pre overflow-hidden text-ellipsis"
                      style={{ backgroundColor: lBg }}
                    >
                      {pair.left?.type === 'del' && (
                        <span className="text-[#F85149] mr-1 font-semibold">-</span>
                      )}
                      <span className="text-[var(--fg)]">
                        {pair.left ? pair.left.text || ' ' : ''}
                      </span>
                    </td>
                    <td
                      className="w-9 select-none px-1.5 text-right text-[10px] text-[var(--muted)]/70"
                      style={{ backgroundColor: rBg }}
                    >
                      {pair.right?.newNo ?? ''}
                    </td>
                    <td
                      className="w-1/2 px-2 whitespace-pre overflow-hidden text-ellipsis"
                      style={{ backgroundColor: rBg }}
                    >
                      {pair.right?.type === 'add' && (
                        <span className="text-[#3FB950] mr-1 font-semibold">+</span>
                      )}
                      <span className="text-[var(--fg)]">
                        {pair.right ? pair.right.text || ' ' : ''}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
