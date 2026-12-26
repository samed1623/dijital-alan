import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Play,
  RefreshCw,
  ShieldAlert,
  Terminal,
  Workflow,
  XCircle
} from 'lucide-react';
import type { Repo, RepoFile } from '../types';
import { playCommitSuccess, playTap } from '../utils/sound';

interface RepoActionsViewProps {
  repo: Repo;
  files: RepoFile[];
  onNotify: (msg: string) => void;
}

interface WorkflowStep {
  name: string;
  status: 'success' | 'failure' | 'warning';
  durationMs: number;
  logs: string[];
}

interface WorkflowRun {
  id: string;
  runNumber: number;
  workflowId: 'ci' | 'security' | 'audit';
  workflowName: string;
  trigger: string;
  branch: string;
  status: 'success' | 'failure' | 'warning';
  startedAt: string;
  durationMs: number;
  steps: WorkflowStep[];
}

const WORKFLOW_DEFS: {
  id: 'ci' | 'security' | 'audit';
  name: string;
  file: string;
  description: string;
}[] = [
  {
    id: 'ci',
    name: 'CI / Syntax & Structure Check',
    file: '.github/workflows/ci.yml',
    description: 'JSON/XML sözdizimi, README/LICENSE varlığı ve temel kod sağlığını denetler.'
  },
  {
    id: 'security',
    name: 'CodeQL / Secret Scanner',
    file: '.github/workflows/security.yml',
    description: 'Dosyalarda gizli anahtar, güvensiz eval/innerHTML ve açık http:// bağlantıları tarar.'
  },
  {
    id: 'audit',
    name: 'Bundle & Asset Audit',
    file: '.github/workflows/audit.yml',
    description: 'Repo boyutu, en büyük dosyalar ve ikili/tema dosyalarının bütünlüğünü ölçer.'
  }
];

function executeWorkflow(
  workflowId: 'ci' | 'security' | 'audit',
  repo: Repo,
  files: RepoFile[],
  runNumber: number
): WorkflowRun {
  const startedAt = new Date().toISOString();
  const textFiles = files.filter((f) => !f.content.startsWith('data:'));
  const binaryFiles = files.filter((f) => f.content.startsWith('data:'));
  const branch = repo.defaultBranch || 'main';
  const def = WORKFLOW_DEFS.find((d) => d.id === workflowId) || WORKFLOW_DEFS[0];

  const steps: WorkflowStep[] = [
    {
      name: 'Set up job',
      status: 'success',
      durationMs: 120,
      logs: [
        `Current runner version: 'samedhub-runner-2.320.0'`,
        `Operating System: Ubuntu 24.04 LTS (Browser Edge Sandbox)`,
        `Repository: ${repo.ownerName}/${repo.name} (${repo.isPublic ? 'public' : 'private'})`
      ]
    },
    {
      name: 'Checkout repository',
      status: 'success',
      durationMs: 185,
      logs: [
        `Syncing repository: ${repo.ownerName}/${repo.name}`,
        `Branch: refs/heads/${branch}`,
        `Checked out ${files.length} files (${textFiles.length} text, ${binaryFiles.length} binary)`
      ]
    }
  ];

  let overallStatus: 'success' | 'failure' | 'warning' = 'success';

  if (workflowId === 'ci') {
    const jsonErrors: string[] = [];
    const lintWarnings: string[] = [];
    let consoleLogCount = 0;

    for (const f of textFiles) {
      if (f.path.toLowerCase().endsWith('.json')) {
        try {
          JSON.parse(f.content);
        } catch (err) {
          jsonErrors.push(
            `ERROR ${f.path}: ${(err as Error).message}`
          );
        }
      }
      const logs = f.content.match(/\bconsole\.log\s*\(/g);
      if (logs) consoleLogCount += logs.length;
      if (f.content.includes('TODO:') || f.content.includes('FIXME:')) {
        lintWarnings.push(`WARN ${f.path}: TODO/FIXME yorumu bulundu`);
      }
    }

    const hasReadme =
      Boolean(repo.readme.trim()) ||
      files.some((f) => f.path.toLowerCase() === 'readme.md');
    const hasLicense = files.some((f) =>
      f.path.toLowerCase().startsWith('license')
    );

    if (!hasReadme) lintWarnings.push('WARN README.md eksik — proje açıklaması ekle');
    if (!hasLicense) lintWarnings.push('WARN LICENSE dosyası yok — Add file menüsünden MIT ekleyebilirsin');
    if (consoleLogCount > 0) {
      lintWarnings.push(`INFO Toplam ${consoleLogCount} adet console.log() çağrısı tespit edildi`);
    }

    const stepStatus: 'success' | 'failure' | 'warning' =
      jsonErrors.length > 0 ? 'failure' : lintWarnings.length > 0 ? 'warning' : 'success';
    if (stepStatus === 'failure') overallStatus = 'failure';
    else if (stepStatus === 'warning') overallStatus = 'warning';

    steps.push({
      name: 'Run syntax & structure checks',
      status: stepStatus,
      durationMs: 310 + files.length * 8,
      logs: [
        `Scanning ${textFiles.length} source files...`,
        ...(jsonErrors.length > 0
          ? jsonErrors
          : ['✓ All JSON files parsed cleanly']),
        ...(lintWarnings.length > 0
          ? lintWarnings
          : ['✓ README, LICENSE and code cleanliness checks passed']),
        `Check finished with ${jsonErrors.length} error(s), ${lintWarnings.length} notice(s).`
      ]
    });
  } else if (workflowId === 'security') {
    const findings: string[] = [];
    const secretPatterns: { name: string; regex: RegExp }[] = [
      { name: 'Private Key Header', regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
      { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
      { name: 'GitHub PAT Token', regex: /\bgh[pousr]_[A-Za-z0-9_]{24,}\b/ },
      { name: 'Unsafe eval()', regex: /\beval\s*\(/ },
      { name: 'Direct innerHTML assignment', regex: /\.innerHTML\s*=/ }
    ];

    for (const f of textFiles) {
      for (const pat of secretPatterns) {
        if (pat.regex.test(f.content)) {
          findings.push(`ALERT [${pat.name}] -> ${f.path}`);
        }
      }
    }

    const secStatus: 'success' | 'failure' | 'warning' =
      findings.some((x) => x.includes('Key') || x.includes('Token'))
        ? 'failure'
        : findings.length > 0
          ? 'warning'
          : 'success';
    overallStatus = secStatus;

    steps.push({
      name: 'Run secret & CodeQL pattern scan',
      status: secStatus,
      durationMs: 420 + textFiles.length * 10,
      logs: [
        `Running 5 security rules across ${textFiles.length} text files...`,
        ...(findings.length > 0
          ? findings
          : ['✓ No leaked credentials or dangerous DOM sinks detected!']),
        `Security scan complete: ${findings.length} finding(s).`
      ]
    });
  } else {
    let totalBytes = 0;
    let totalLines = 0;
    const heavyFiles: string[] = [];
    for (const f of files) {
      const isBin = f.content.startsWith('data:');
      const b = isBin ? Math.round((f.content.length * 3) / 4) : f.content.length;
      totalBytes += b;
      if (!isBin) totalLines += f.content.split('\n').length;
      if (b > 120_000) {
        heavyFiles.push(`WARN ${f.path} (${Math.round(b / 1024)} KB) — büyük dosya`);
      }
    }

    const auditStatus: 'success' | 'warning' =
      heavyFiles.length > 0 ? 'warning' : 'success';
    overallStatus = auditStatus;

    steps.push({
      name: 'Analyze repository footprint & assets',
      status: auditStatus,
      durationMs: 260 + files.length * 6,
      logs: [
        `Total files: ${files.length} (${textFiles.length} code/text, ${binaryFiles.length} binary/media)`,
        `Total lines of code: ${totalLines.toLocaleString('tr-TR')}`,
        `Estimated repo footprint: ${Math.max(1, Math.round(totalBytes / 1024))} KB`,
        ...(heavyFiles.length > 0
          ? heavyFiles
          : ['✓ All files are well-sized for fast loading & ZIP export'])
      ]
    });
  }

  steps.push({
    name: 'Complete job',
    status: 'success',
    durationMs: 45,
    logs: [
      `Cleaning up runner state...`,
      `Job completed with status: ${overallStatus.toUpperCase()}`
    ]
  });

  const totalDuration = steps.reduce((acc, s) => acc + s.durationMs, 0);

  return {
    id: `${workflowId}-${Date.now()}`,
    runNumber,
    workflowId,
    workflowName: def.name,
    trigger: 'workflow_dispatch',
    branch,
    status: overallStatus,
    startedAt,
    durationMs: totalDuration,
    steps
  };
}

export function RepoActionsView({
  repo,
  files,
  onNotify
}: RepoActionsViewProps) {
  const storageKey = `samedhub-actions-${repo.id}`;
  const [runs, setRuns] = useState<WorkflowRun[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [executeWorkflow('ci', repo, files, 1)];
  });

  const [selectedFilter, setSelectedFilter] = useState<'all' | 'ci' | 'security' | 'audit'>('all');
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [openStepIdx, setOpenStepIdx] = useState<number>(2);
  const [runningId, setRunningId] = useState<string | null>(null);

  const filteredRuns = useMemo(
    () =>
      selectedFilter === 'all'
        ? runs
        : runs.filter((r) => r.workflowId === selectedFilter),
    [runs, selectedFilter]
  );

  const activeRun = useMemo(
    () => runs.find((r) => r.id === activeRunId) || null,
    [runs, activeRunId]
  );

  const handleDispatch = (workflowId: 'ci' | 'security' | 'audit') => {
    playTap(600);
    setRunningId(workflowId);
    window.setTimeout(() => {
      const nextRunNumber = (runs[0]?.runNumber || 0) + 1;
      const newRun = executeWorkflow(workflowId, repo, files, nextRunNumber);
      setRuns((prev) => {
        const next = [newRun, ...prev].slice(0, 20);
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setActiveRunId(newRun.id);
      setOpenStepIdx(2);
      setRunningId(null);
      playCommitSuccess();
      onNotify(`${newRun.workflowName} #${nextRunNumber} tamamlandı`);
    }, 320);
  };

  const statusIcon = (status: 'success' | 'failure' | 'warning') => {
    if (status === 'success') {
      return <CheckCircle2 className="h-4 w-4 text-[#3FB950] shrink-0" />;
    }
    if (status === 'failure') {
      return <XCircle className="h-4 w-4 text-[#F85149] shrink-0" />;
    }
    return <ShieldAlert className="h-4 w-4 text-[#D29922] shrink-0" />;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-5 items-start">
      {/* Left Sidebar: GitHub Workflows List */}
      <aside className="rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="border-b border-[var(--border)] px-3.5 py-2.5 text-xs font-semibold text-[var(--fg)] flex items-center gap-2">
          <Workflow className="h-4 w-4 text-[var(--muted)]" />
          <span>Actions</span>
        </div>
        <div className="p-1.5 space-y-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              playTap(500);
              setSelectedFilter('all');
              setActiveRunId(null);
            }}
            className="w-full flex items-center justify-between rounded-md px-2.5 py-1.5 text-left font-medium"
            style={{
              backgroundColor:
                selectedFilter === 'all' ? 'var(--surface-2)' : 'transparent',
              color: selectedFilter === 'all' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            <span>All workflows</span>
            <span className="gh-counter">{runs.length}</span>
          </button>

          {WORKFLOW_DEFS.map((wf) => (
            <button
              key={wf.id}
              type="button"
              onClick={() => {
                playTap(500);
                setSelectedFilter(wf.id);
                setActiveRunId(null);
              }}
              className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left font-medium"
              style={{
                backgroundColor:
                  selectedFilter === wf.id ? 'var(--surface-2)' : 'transparent',
                color: selectedFilter === wf.id ? 'var(--fg)' : 'var(--muted)'
              }}
            >
              <span className="truncate">{wf.name}</span>
            </button>
          ))}
        </div>

        {/* Manual Run Workflow Dispatch Box */}
        <div className="border-t border-[var(--border)] p-3 space-y-2">
          <div className="text-[11px] font-semibold text-[var(--muted)]">
            Run workflow ({repo.defaultBranch || 'main'})
          </div>
          <div className="space-y-1.5">
            {WORKFLOW_DEFS.map((wf) => (
              <button
                key={`run-${wf.id}`}
                type="button"
                disabled={runningId !== null}
                onClick={() => handleDispatch(wf.id)}
                className="gh-btn w-full h-7 justify-between px-2.5 text-[11px] disabled:opacity-50"
              >
                <span className="truncate">{wf.name.split('/')[0].trim()}</span>
                {runningId === wf.id ? (
                  <RefreshCw className="h-3 w-3 animate-spin text-[#3FB950]" />
                ) : (
                  <Play className="h-3 w-3 text-[#3FB950]" fill="currentColor" />
                )}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Content: Workflow Run Detail OR Runs List */}
      <div className="min-w-0 space-y-3">
        {activeRun ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                {statusIcon(activeRun.status)}
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[var(--fg)] truncate">
                    {activeRun.workflowName}{' '}
                    <span className="mono font-normal text-[var(--muted)]">
                      #{activeRun.runNumber}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--muted)] flex flex-wrap items-center gap-2">
                    <span className="mono rounded bg-[var(--link)]/15 px-1.5 py-0.5 text-[10px] text-[var(--link)]">
                      {activeRun.branch}
                    </span>
                    <span>Triggered via {activeRun.trigger}</span>
                    <span>· {(activeRun.durationMs / 1000).toFixed(2)}s</span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleDispatch(activeRun.workflowId)}
                  className="gh-btn h-7 px-2.5"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Re-run jobs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveRunId(null)}
                  className="gh-btn h-7 px-2.5"
                >
                  Tüm koşumlar
                </button>
              </div>
            </div>

            {/* Authentic GitHub Actions Black Terminal Log Steps */}
            <div className="rounded-md border border-[var(--border)] bg-[#0d1117] text-[#e6edf3] overflow-hidden divide-y divide-[#30363d]">
              <div className="flex items-center gap-2 bg-[#161b22] px-3.5 py-2 text-xs font-semibold text-[#e6edf3]">
                <Terminal className="h-3.5 w-3.5 text-[#8b949e]" />
                <span>build-and-verify</span>
                <span className="ml-auto mono text-[11px] text-[#8b949e]">
                  {(activeRun.durationMs / 1000).toFixed(2)}s
                </span>
              </div>

              {activeRun.steps.map((step, idx) => {
                const isOpen = openStepIdx === idx;
                return (
                  <div key={step.name}>
                    <button
                      type="button"
                      onClick={() => {
                        playTap(480);
                        setOpenStepIdx(isOpen ? -1 : idx);
                      }}
                      className="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs hover:bg-[#161b22]"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5 text-[#8b949e]" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-[#8b949e]" />
                        )}
                        {statusIcon(step.status)}
                        <span className="font-medium truncate">{step.name}</span>
                      </span>
                      <span className="mono text-[11px] text-[#8b949e] shrink-0">
                        {(step.durationMs / 1000).toFixed(2)}s
                      </span>
                    </button>

                    {isOpen && (
                      <div className="bg-[#010409] px-4 py-2.5 mono text-[11px] leading-5 space-y-0.5 overflow-x-auto">
                        {step.logs.map((line, lIdx) => {
                          const isErr =
                            line.startsWith('ERROR') || line.startsWith('ALERT');
                          const isWarn = line.startsWith('WARN');
                          const isOk = line.startsWith('✓');
                          return (
                            <div key={lIdx} className="flex gap-3 whitespace-pre">
                              <span className="select-none text-[#484f58] w-5 text-right shrink-0">
                                {lIdx + 1}
                              </span>
                              <span
                                style={{
                                  color: isErr
                                    ? '#ff7b72'
                                    : isWarn
                                      ? '#e3b341'
                                      : isOk
                                        ? '#3fb950'
                                        : '#c9d1d9'
                                }}
                              >
                                {line}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
              <span className="text-xs font-semibold text-[var(--fg)]">
                {filteredRuns.length} workflow runs
              </span>
              <button
                type="button"
                disabled={runningId !== null}
                onClick={() =>
                  handleDispatch(selectedFilter === 'all' ? 'ci' : selectedFilter)
                }
                className="gh-btn-green h-7 px-3"
              >
                <Play className="h-3 w-3" fill="currentColor" />
                <span>Run workflow</span>
              </button>
            </div>

            <div className="divide-y divide-[var(--border)]">
              {filteredRuns.map((run) => (
                <button
                  key={run.id}
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setActiveRunId(run.id);
                    setOpenStepIdx(2);
                  }}
                  className="w-full flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--surface)]/70 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="mt-0.5">{statusIcon(run.status)}</span>
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-[var(--fg)] truncate">
                        {run.workflowName}
                      </div>
                      <div className="text-[11px] text-[var(--muted)] flex flex-wrap items-center gap-1.5">
                        <span className="mono">#{run.runNumber}</span>
                        <span>· {run.trigger}</span>
                        <span className="mono rounded bg-[var(--link)]/14 px-1.5 py-0.5 text-[10px] text-[var(--link)]">
                          {run.branch}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--muted)] mono shrink-0">
                    <Clock className="h-3 w-3" />
                    <span>{(run.durationMs / 1000).toFixed(2)}s</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
