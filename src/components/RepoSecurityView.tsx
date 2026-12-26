import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileWarning,
  KeyRound,
  Package,
  Plus,
  Shield,
  ShieldAlert,
  ShieldCheck
} from 'lucide-react';
import type { Repo, RepoFile } from '../types';
import { playTap } from '../utils/sound';

interface RepoSecurityViewProps {
  repo: Repo;
  files: RepoFile[];
  canEdit: boolean;
  onOpenFileAtLine: (fileId: string, lineNo?: number) => void;
  onCreateSecurityPolicy: () => Promise<void>;
}

type SecuritySection = 'overview' | 'policy' | 'dependabot' | 'scanning';

interface SecurityFinding {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: 'secret' | 'code';
  rule: string;
  fileId: string;
  filePath: string;
  lineNo: number;
  snippet: string;
}

interface ParsedDep {
  name: string;
  version: string;
  source: string;
  flagged: boolean;
  reason?: string;
}

const RULES: {
  rule: string;
  severity: SecurityFinding['severity'];
  category: SecurityFinding['category'];
  regex: RegExp;
}[] = [
  {
    rule: 'Private Key Material Detected',
    severity: 'critical',
    category: 'secret',
    regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/
  },
  {
    rule: 'Potential Cloud / GitHub Token',
    severity: 'critical',
    category: 'secret',
    regex: /\b(AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9_]{24,}|AIza[0-9A-Za-z_-]{35})\b/
  },
  {
    rule: 'Dynamic Code Execution (eval / new Function)',
    severity: 'high',
    category: 'code',
    regex: /\b(eval\s*\(|new\s+Function\s*\()/
  },
  {
    rule: 'Unsafe DOM Sink (innerHTML / document.write)',
    severity: 'medium',
    category: 'code',
    regex: /(\.innerHTML\s*=|document\.write\s*\(|dangerouslySetInnerHTML)/
  },
  {
    rule: 'Unencrypted HTTP Endpoint',
    severity: 'low',
    category: 'code',
    regex: /http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0|www\.w3\.org)[a-zA-Z0-9.-]+/
  }
];

export function RepoSecurityView({
  repo,
  files,
  canEdit,
  onOpenFileAtLine,
  onCreateSecurityPolicy
}: RepoSecurityViewProps) {
  const [tab, setTab] = useState<SecuritySection>('overview');
  const [creatingPolicy, setCreatingPolicy] = useState(false);

  const securityPolicyFile = useMemo(
    () => files.find((f) => f.path.toLowerCase() === 'security.md') || null,
    [files]
  );

  // Real Code & Secret Scanning over repoFiles
  const findings = useMemo<SecurityFinding[]>(() => {
    const out: SecurityFinding[] = [];
    for (const file of files) {
      if (file.content.startsWith('data:')) continue;
      const lines = file.content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (const r of RULES) {
          if (r.regex.test(line)) {
            out.push({
              id: `${file.id}-${i}-${r.rule}`,
              severity: r.severity,
              category: r.category,
              rule: r.rule,
              fileId: file.id,
              filePath: file.path,
              lineNo: i + 1,
              snippet: line.trim().slice(0, 110)
            });
            if (out.length >= 60) return out;
          }
        }
      }
    }
    return out;
  }, [files]);

  // Real Dependency Graph parsed from package.json, requirements.txt, composer.json
  const dependencies = useMemo<ParsedDep[]>(() => {
    const list: ParsedDep[] = [];
    for (const file of files) {
      if (file.content.startsWith('data:')) continue;
      const lower = file.path.toLowerCase();
      if (lower === 'package.json' || lower.endsWith('/package.json')) {
        try {
          const pkg = JSON.parse(file.content) as {
            dependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
          };
          const combined = {
            ...(pkg.dependencies || {}),
            ...(pkg.devDependencies || {})
          };
          for (const [name, version] of Object.entries(combined)) {
            const v = String(version);
            const flagged = v === '*' || v === 'latest' || v.startsWith('http:');
            list.push({
              name,
              version: v,
              source: file.path,
              flagged,
              reason: flagged ? 'Sabitlenmemiş veya güvensiz sürüm tanımı' : undefined
            });
          }
        } catch {
          // ignore invalid json
        }
      } else if (lower.endsWith('requirements.txt')) {
        for (const raw of file.content.split('\n')) {
          const ln = raw.trim();
          if (!ln || ln.startsWith('#')) continue;
          const [name, ver] = ln.split(/==|>=|<=|~=/);
          const pinned = ln.includes('==');
          list.push({
            name: name.trim(),
            version: ver ? ver.trim() : 'unpinned',
            source: file.path,
            flagged: !pinned,
            reason: !pinned ? 'Sürüm == ile sabitlenmemiş' : undefined
          });
        }
      } else if (lower.endsWith('composer.json')) {
        try {
          const comp = JSON.parse(file.content) as {
            require?: Record<string, string>;
          };
          for (const [name, version] of Object.entries(comp.require || {})) {
            const v = String(version);
            const flagged = v === '*' || v.includes('dev-');
            list.push({
              name,
              version: v,
              source: file.path,
              flagged,
              reason: flagged ? 'Kararsız/dev sürüm aralığı' : undefined
            });
          }
        } catch {
          // ignore
        }
      }
    }
    return list;
  }, [files]);

  const secretCount = findings.filter((f) => f.category === 'secret').length;
  const codeCount = findings.filter((f) => f.category === 'code').length;
  const depAlerts = dependencies.filter((d) => d.flagged).length;

  const severityBadge = (sev: SecurityFinding['severity']) => {
    const map: Record<
      SecurityFinding['severity'],
      { label: string; bg: string; fg: string }
    > = {
      critical: { label: 'Critical', bg: 'rgba(248,81,73,0.18)', fg: '#F85149' },
      high: { label: 'High', bg: 'rgba(219,109,40,0.18)', fg: '#DB6D28' },
      medium: { label: 'Medium', bg: 'rgba(210,153,34,0.18)', fg: '#D29922' },
      low: { label: 'Low', bg: 'rgba(88,166,255,0.16)', fg: '#58A6FF' }
    };
    const m = map[sev];
    return (
      <span
        className="rounded-full px-2 py-0.5 text-[10px] font-semibold"
        style={{ backgroundColor: m.bg, color: m.fg }}
      >
        {m.label}
      </span>
    );
  };

  const navItems: {
    id: SecuritySection;
    label: string;
    Icon: typeof Shield;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', Icon: Shield },
    { id: 'policy', label: 'Security policy', Icon: ShieldCheck },
    {
      id: 'dependabot',
      label: 'Dependabot',
      Icon: Package,
      count: depAlerts || undefined
    },
    {
      id: 'scanning',
      label: 'Code & Secret scanning',
      Icon: KeyRound,
      count: findings.length || undefined
    }
  ];

  const handleCreatePolicy = async () => {
    if (creatingPolicy) return;
    setCreatingPolicy(true);
    try {
      await onCreateSecurityPolicy();
    } finally {
      setCreatingPolicy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)] gap-5 items-start">
      {/* Left GitHub Security Menu */}
      <aside className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-1.5 space-y-0.5 text-xs">
        {navItems.map(({ id, label, Icon, count }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                playTap(500);
                setTab(id);
              }}
              className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left font-medium transition-colors"
              style={{
                backgroundColor: active ? 'var(--surface-2)' : 'transparent',
                color: active ? 'var(--fg)' : 'var(--muted)',
                borderLeft: active
                  ? '3px solid var(--gh-underline)'
                  : '3px solid transparent'
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
              {count !== undefined && <span className="gh-counter">{count}</span>}
            </button>
          );
        })}
      </aside>

      {/* Main Content */}
      <div className="min-w-0 space-y-4">
        {tab === 'overview' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="m-0 text-base font-semibold text-[var(--fg)]">
                Security overview · {repo.name}
              </h2>
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor:
                    secretCount > 0
                      ? 'rgba(248,81,73,0.16)'
                      : 'rgba(63,185,80,0.16)',
                  color: secretCount > 0 ? '#F85149' : '#3FB950'
                }}
              >
                {secretCount > 0 ? (
                  <ShieldAlert className="h-3.5 w-3.5" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                <span>{secretCount > 0 ? 'Dikkat gerekiyor' : 'Güvenli görünüyor'}</span>
              </span>
            </div>

            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] divide-y divide-[var(--border)] overflow-hidden">
              {/* Row 1: Security Policy */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  {securityPolicyFile ? (
                    <CheckCircle2 className="h-5 w-5 text-[#3FB950] shrink-0 mt-0.5" />
                  ) : (
                    <FileWarning className="h-5 w-5 text-[var(--muted)] shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="text-sm font-semibold text-[var(--fg)]">
                      Security policy (SECURITY.md)
                    </div>
                    <p className="m-0 text-xs text-[var(--muted)]">
                      {securityPolicyFile
                        ? 'Aktif — açık bildirimi politikası tanımlı.'
                        : 'Henüz SECURITY.md eklenmemiş.'}
                    </p>
                  </div>
                </div>
                {securityPolicyFile ? (
                  <button
                    type="button"
                    onClick={() => onOpenFileAtLine(securityPolicyFile.id)}
                    className="gh-btn h-7 px-3"
                  >
                    Görüntüle
                  </button>
                ) : canEdit ? (
                  <button
                    type="button"
                    disabled={creatingPolicy}
                    onClick={handleCreatePolicy}
                    className="gh-btn-green h-7 px-3 disabled:opacity-60"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{creatingPolicy ? 'Ekleniyor...' : 'Set up a security policy'}</span>
                  </button>
                ) : null}
              </div>

              {/* Row 2: Dependabot */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <Package
                    className="h-5 w-5 shrink-0 mt-0.5"
                    style={{ color: depAlerts > 0 ? '#D29922' : '#3FB950' }}
                  />
                  <div>
                    <div className="text-sm font-semibold text-[var(--fg)]">
                      Dependabot &amp; Dependency graph
                    </div>
                    <p className="m-0 text-xs text-[var(--muted)]">
                      {dependencies.length} paket tespit edildi · {depAlerts} uyarı
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('dependabot')}
                  className="gh-btn h-7 px-3"
                >
                  Paketleri gör
                </button>
              </div>

              {/* Row 3: Code & Secret Scanning */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <KeyRound
                    className="h-5 w-5 shrink-0 mt-0.5"
                    style={{
                      color:
                        secretCount > 0
                          ? '#F85149'
                          : codeCount > 0
                            ? '#D29922'
                            : '#3FB950'
                    }}
                  />
                  <div>
                    <div className="text-sm font-semibold text-[var(--fg)]">
                      Code scanning &amp; Secret scanning
                    </div>
                    <p className="m-0 text-xs text-[var(--muted)]">
                      {files.length} dosya tarandı · {secretCount} gizli anahtar, {codeCount} kod uyarısı
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('scanning')}
                  className="gh-btn h-7 px-3"
                >
                  Bulguları incele
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'policy' && (
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-5 space-y-3">
            <h2 className="m-0 text-base font-semibold text-[var(--fg)]">
              Security Policy
            </h2>
            {securityPolicyFile ? (
              <div className="space-y-3">
                <pre className="m-0 whitespace-pre-wrap rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 text-xs leading-relaxed text-[var(--fg)] mono">
                  {securityPolicyFile.content}
                </pre>
                <button
                  type="button"
                  onClick={() => onOpenFileAtLine(securityPolicyFile.id)}
                  className="gh-btn h-8 px-3"
                >
                  SECURITY.md dosyasını düzenle
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-[var(--muted)]">
                <p className="m-0">
                  Bu repoda henüz bir <code>SECURITY.md</code> dosyası yok. Güvenlik açıklarının nasıl bildirileceğini tek tıkla ekleyebilirsin.
                </p>
                {canEdit && (
                  <button
                    type="button"
                    disabled={creatingPolicy}
                    onClick={handleCreatePolicy}
                    className="gh-btn-green h-8 px-3.5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>SECURITY.md Oluştur</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {tab === 'dependabot' && (
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs font-semibold text-[var(--fg)]">
              <span>Dependency Graph ({dependencies.length})</span>
              <span className="text-[var(--muted)] font-normal">
                package.json · requirements.txt · composer.json
              </span>
            </div>
            {dependencies.length === 0 ? (
              <div className="p-8 text-center text-xs text-[var(--muted)]">
                Bu repoda manifest dosyası (package.json / requirements.txt / composer.json) bulunamadı.
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {dependencies.map((dep, idx) => (
                  <div
                    key={`${dep.source}-${dep.name}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {dep.flagged ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-[#D29922] shrink-0" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#3FB950] shrink-0" />
                      )}
                      <span className="mono font-semibold text-[var(--fg)]">
                        {dep.name}
                      </span>
                      <span className="mono rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
                        {dep.version}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--muted)] mono">
                      {dep.flagged ? dep.reason : dep.source}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'scanning' && (
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-xs font-semibold text-[var(--fg)]">
              <span>Code &amp; Secret Scanning Alerts ({findings.length})</span>
              <span className="text-[var(--muted)] font-normal">
                Satıra gitmek için bulguya tıkla
              </span>
            </div>
            {findings.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <ShieldCheck className="mx-auto h-8 w-8 text-[#3FB950]" />
                <p className="m-0 text-xs text-[var(--muted)]">
                  Taranan tüm dosyalarda gizli anahtar veya tehlikeli kod kalıbı bulunmadı!
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {findings.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      playTap(540);
                      onOpenFileAtLine(f.fileId, f.lineNo);
                    }}
                    className="w-full block px-4 py-3 text-left hover:bg-[var(--surface)]/70 space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-semibold text-[var(--fg)]">
                        {severityBadge(f.severity)}
                        <span>{f.rule}</span>
                      </span>
                      <span className="mono text-[11px] text-[var(--link)]">
                        {f.filePath}#L{f.lineNo}
                      </span>
                    </div>
                    <div className="mono text-[11px] text-[var(--muted)] truncate rounded bg-[var(--surface)] px-2.5 py-1">
                      {f.snippet}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
