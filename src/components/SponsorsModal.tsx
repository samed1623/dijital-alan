import { useState } from 'react';
import { Check, Copy, FilePlus2, Heart, Sparkles, X } from 'lucide-react';
import { playTap } from '../utils/sound';

interface SponsorsModalProps {
  open: boolean;
  targetName: string;
  canCreateFunding?: boolean;
  onCreateFundingFile?: () => Promise<void>;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const COMMUNITY_TIERS = [
  {
    emoji: '⭐',
    title: 'Topluluk Destekçisi',
    desc: 'Repoları yıldızla, sorunları bildir ve açık kaynak ekosistemini büyüt.'
  },
  {
    emoji: '🔧',
    title: 'Kod Katkıcısı',
    desc: 'Fork et, Pull Request aç, dokümantasyon ve Wiki sayfalarına destek ver.'
  },
  {
    emoji: '💜',
    title: 'Açık Kaynak Sponsoru',
    desc: '.github/FUNDING.yml ile topluluk destek bağlantılarını projenin üst barına ekle.'
  }
];

export function SponsorsModal({
  open,
  targetName,
  canCreateFunding = false,
  onCreateFundingFile,
  onClose,
  onNotify
}: SponsorsModalProps) {
  const [copied, setCopied] = useState(false);
  const [creating, setCreating] = useState(false);

  if (!open) return null;

  const fundingYaml = `# SamedHub / GitHub Sponsors destek yapılandırması\ngithub: [${targetName}]\ncustom: ["https://samedbinay.cloud.run"]\n`;

  const handleCopy = async () => {
    playTap(580);
    try {
      await navigator.clipboard.writeText(fundingYaml);
      setCopied(true);
      onNotify('FUNDING.yml şablonu kopyalandı');
      setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Açık Kaynak Sponsorluk"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-md border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-spring">
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <Heart className="h-4 w-4 text-[#DB61A2]" fill="#DB61A2" />
            <span>Sponsor {targetName}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--muted)] hover:text-[var(--fg)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="space-y-2">
            {COMMUNITY_TIERS.map((t) => (
              <div
                key={t.title}
                className="flex items-start gap-2.5 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3"
              >
                <span className="text-base">{t.emoji}</span>
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-[var(--fg)]">
                    {t.title}
                  </div>
                  <p className="m-0 text-[11px] text-[var(--muted)] leading-relaxed">
                    {t.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--fg)]">
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-[#DB61A2]" />
                <span>.github/FUNDING.yml</span>
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="gh-btn h-6 px-2 text-[11px]"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-[#3FB950]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>Kopyala</span>
              </button>
            </div>
            <pre className="m-0 rounded-md border border-[var(--border)] bg-[var(--bg)] p-2.5 mono text-[11px] text-[var(--muted)] overflow-x-auto">
              {fundingYaml}
            </pre>

            {canCreateFunding && onCreateFundingFile && (
              <button
                type="button"
                disabled={creating}
                onClick={async () => {
                  setCreating(true);
                  try {
                    await onCreateFundingFile();
                    onClose();
                  } finally {
                    setCreating(false);
                  }
                }}
                className="gh-btn-green w-full h-8 disabled:opacity-60"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                <span>
                  {creating
                    ? 'Ekleniyor...'
                    : 'Bu repoya .github/FUNDING.yml ekle'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
