import { useState } from 'react';
import {
  Award,
  Bell,
  CheckCheck,
  CircleDot,
  GitCommitHorizontal,
  GitPullRequest,
  Keyboard,
  Star,
  Tag,
  X
} from 'lucide-react';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';

/* ---------------- 1. Authentic GitHub Emoji Reactions ---------------- */

const REACTION_EMOJIS = ['👍', '❤️', '🚀', '🎉', '👀'] as const;

export function EmojiReactionBar({ targetKey }: { targetKey: string }) {
  const storageKey = `samedhub-react-${targetKey}`;
  const [counts, setCounts] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return {};
  });

  const toggle = (emoji: string) => {
    playTap(600);
    setCounts((prev) => {
      const next = { ...prev, [emoji]: !prev[emoji] };
      if (!next[emoji]) delete next[emoji];
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-1 pt-1">
      {REACTION_EMOJIS.map((emoji) => {
        const active = Boolean(counts[emoji]);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => toggle(emoji)}
            className="inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] transition-colors"
            style={{
              borderColor: active ? 'var(--link)' : 'var(--border)',
              backgroundColor: active
                ? 'rgba(56, 139, 253, 0.16)'
                : 'var(--surface)',
              color: active ? 'var(--link)' : 'var(--muted)'
            }}
            aria-pressed={active}
            title={`${emoji} tepkisi ver`}
          >
            <span>{emoji}</span>
            {active && <span className="font-semibold text-[10px]">1</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- 2. Authentic GitHub Notifications Inbox ---------------- */

export interface NotificationItem {
  id: string;
  kind: 'star' | 'commit' | 'issue' | 'pr' | 'release';
  title: string;
  repoId: string;
  repoName: string;
  targetTab: 'code' | 'commits' | 'issues' | 'prs' | 'releases';
  createdAt: string;
}

interface NotificationsInboxProps {
  items: NotificationItem[];
  onSelect: (item: NotificationItem) => void;
}

export function NotificationsBell({ items, onSelect }: NotificationsInboxProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('samedhub-read-notifs');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const readSet = new Set(readIds);
  const unreadCount = items.filter((i) => !readSet.has(i.id)).length;
  const visible =
    filter === 'unread' ? items.filter((i) => !readSet.has(i.id)) : items;

  const markRead = (ids: string[]) => {
    setReadIds((prev) => {
      const merged = Array.from(new Set([...prev, ...ids])).slice(-120);
      try {
        localStorage.setItem('samedhub-read-notifs', JSON.stringify(merged));
      } catch {
        // ignore
      }
      return merged;
    });
  };

  const renderIcon = (kind: NotificationItem['kind']) => {
    if (kind === 'star') return <Star className="h-3.5 w-3.5 text-[#E3B341] shrink-0" />;
    if (kind === 'issue') return <CircleDot className="h-3.5 w-3.5 text-[#3FB950] shrink-0" />;
    if (kind === 'pr') return <GitPullRequest className="h-3.5 w-3.5 text-[#A371F7] shrink-0" />;
    if (kind === 'release') return <Tag className="h-3.5 w-3.5 text-[#58A6FF] shrink-0" />;
    return <GitCommitHorizontal className="h-3.5 w-3.5 text-[var(--muted)] shrink-0" />;
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          playTap(540);
          setOpen((prev) => !prev);
        }}
        className="relative inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-transparent text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--fg)]"
        aria-label="Bildirimler"
        title="Notifications"
      >
        <Bell className="h-3.5 w-3.5" />
        {unreadCount > 0 && (
          <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#1F6FEB] ring-2 ring-[var(--header-bg)]" />
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {open && (
        <div className="absolute right-0 top-10 z-50 w-80 max-w-[92vw] rounded-md border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-spring">
          <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[var(--fg)]">Notifications</span>
              <div className="inline-flex rounded border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[10px] font-semibold">
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="rounded px-1.5 py-0.5"
                  style={{
                    backgroundColor:
                      filter === 'all' ? 'var(--surface-2)' : 'transparent',
                    color: filter === 'all' ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setFilter('unread')}
                  className="rounded px-1.5 py-0.5"
                  style={{
                    backgroundColor:
                      filter === 'unread' ? 'var(--surface-2)' : 'transparent',
                    color: filter === 'unread' ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  Unread ({unreadCount})
                </button>
              </div>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  playTap(580);
                  markRead(items.map((i) => i.id));
                }}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--link)] hover:underline"
                title="Tümünü okundu işaretle"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Done</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
            {visible.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--muted)]">
                Tüm bildirimler temiz! 🎉
              </div>
            ) : (
              visible.slice(0, 15).map((item) => {
                const isUnread = !readSet.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      playTap(520);
                      markRead([item.id]);
                      setOpen(false);
                      onSelect(item);
                    }}
                    className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left hover:bg-[var(--surface-2)]/70 transition-colors"
                    style={{
                      backgroundColor: isUnread
                        ? 'rgba(56, 139, 253, 0.06)'
                        : undefined
                    }}
                  >
                    <span className="mt-0.5">{renderIcon(item.kind)}</span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-[11px] font-semibold text-[var(--muted)] truncate">
                        {item.repoName}
                      </div>
                      <div className="text-xs text-[var(--fg)] line-clamp-2">
                        {item.title}
                      </div>
                      <div className="text-[10px] text-[var(--muted)]">
                        {formatRelativeTimeTr(item.createdAt)}
                      </div>
                    </div>
                    {isUnread && (
                      <span className="mt-1.5 h-2 w-2 rounded-full bg-[#1F6FEB] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- 3. Authentic GitHub Profile Achievements ---------------- */

interface ProfileAchievementsProps {
  repoCount: number;
  starCount: number;
  commitCount: number;
  snippetCount: number;
  languageCount: number;
}

export function ProfileAchievements({
  repoCount,
  starCount,
  commitCount,
  snippetCount,
  languageCount
}: ProfileAchievementsProps) {
  const badges = [
    {
      id: 'builder',
      emoji: '🏗️',
      name: 'Repo Builder',
      desc: `${repoCount} aktif repository`,
      earned: repoCount >= 1,
      gradient: 'from-[#238636] to-[#3FB950]'
    },
    {
      id: 'shark',
      emoji: '🦈',
      name: 'Pull Shark',
      desc: `${commitCount} commit katkısı`,
      earned: commitCount >= 3,
      gradient: 'from-[#1F6FEB] to-[#58A6FF]'
    },
    {
      id: 'starstruck',
      emoji: '🌟',
      name: 'Starstruck',
      desc: `${starCount} yıldız toplandı`,
      earned: starCount >= 1,
      gradient: 'from-[#9E6A03] to-[#E3B341]'
    },
    {
      id: 'polyglot',
      emoji: '🧬',
      name: 'Polyglot',
      desc: `${languageCount} farklı dilde proje`,
      earned: languageCount >= 2,
      gradient: 'from-[#8957E5] to-[#D2A8FF]'
    },
    {
      id: 'gist',
      emoji: '⚡',
      name: 'Quickdraw',
      desc: `${snippetCount} Gist kod parçacığı`,
      earned: snippetCount >= 1,
      gradient: 'from-[#DB6D28] to-[#FFA657]'
    }
  ].filter((b) => b.earned);

  if (badges.length === 0) return null;

  return (
    <div className="border-t border-[var(--border)] pt-3 space-y-2">
      <h3 className="m-0 flex items-center gap-1.5 text-xs font-semibold text-[var(--fg)]">
        <Award className="h-3.5 w-3.5 text-[var(--muted)]" />
        <span>Achievements</span>
      </h3>
      <div className="flex flex-wrap gap-2">
        {badges.map((b) => (
          <div
            key={b.id}
            title={`${b.name}: ${b.desc}`}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${b.gradient} text-lg shadow-sm border-2 border-[var(--bg)] ring-1 ring-[var(--border)] cursor-default transition-transform hover:scale-110`}
          >
            <span role="img" aria-label={b.name}>
              {b.emoji}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 4. Authentic GitHub '?' Keyboard Shortcuts Modal ---------------- */

export function ShortcutsHelpModal({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  const groups = [
    {
      title: 'Site Genel Kısayolları',
      items: [
        { keys: ['/'], desc: 'Hızlı arama komut paletini aç' },
        { keys: ['⌘', 'K'], desc: 'Komut paleti (Mac/Windows Ctrl+K)' },
        { keys: ['?'], desc: 'Bu klavye kısayolları penceresini aç' },
        { keys: ['Esc'], desc: 'Açık modal veya çekmeceyi kapat' }
      ]
    },
    {
      title: 'Repository İçi Gezinme (GitHub g + tuş & . IDE)',
      items: [
        { keys: ['.'], desc: 'SamedHub.dev tam ekran Web IDE aç (github.dev)' },
        { keys: ['t'], desc: 'Go to file — repo içi dosya bulucuyu aç' },
        { keys: ['g', 'c'], desc: 'Code sekmesine git' },
        { keys: ['g', 'i'], desc: 'Issues sekmesine git' },
        { keys: ['g', 'p'], desc: 'Pull requests sekmesine git' },
        { keys: ['g', 'd'], desc: 'Discussions sekmesine git' },
        { keys: ['g', 'a'], desc: 'Actions sekmesine git' },
        { keys: ['g', 'b'], desc: 'Projects (Kanban) sekmesine git' },
        { keys: ['g', 'w'], desc: 'Wiki sekmesine git' },
        { keys: ['g', 'e'], desc: 'Security sekmesine git' },
        { keys: ['g', 's'], desc: 'Settings (sahip isen) sekmesine git' }
      ]
    }
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Klavye kısayolları"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-md border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl overflow-hidden animate-spring">
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <Keyboard className="h-4 w-4 text-[var(--muted)]" />
            <span>Keyboard shortcuts</span>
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

        <div className="p-4 space-y-4 max-h-[75vh] overflow-y-auto">
          {groups.map((g) => (
            <div key={g.title} className="space-y-2">
              <h3 className="m-0 text-xs font-semibold text-[var(--fg)]">
                {g.title}
              </h3>
              <div className="rounded-md border border-[var(--border)] divide-y divide-[var(--border)] bg-[var(--bg)]">
                {g.items.map((row) => (
                  <div
                    key={row.desc}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                  >
                    <span className="text-[var(--muted)]">{row.desc}</span>
                    <span className="flex items-center gap-1 shrink-0">
                      {row.keys.map((k, idx) => (
                        <kbd
                          key={`${k}-${idx}`}
                          className="mono rounded border border-[var(--border-strong)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--fg)]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 5. Authentic GitHub Profile Status Emoji Pill ---------------- */

const STATUS_PRESETS = [
  { emoji: '🎯', text: 'Odaklanıyor' },
  { emoji: '🚀', text: 'Yayınlıyor' },
  { emoji: '☕', text: 'Kod yazıyor' },
  { emoji: '🤝', text: 'Açık kaynağa katkı yapıyor' },
  { emoji: '🏝️', text: 'Tatilde' }
] as const;

export function ProfileStatusBadge() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<{ emoji: string; text: string }>(() => {
    try {
      const raw = localStorage.getItem('samedhub-profile-status');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.emoji && parsed?.text) return parsed;
      }
    } catch {
      // ignore
    }
    return { emoji: '🚀', text: 'Kod yazıyor' };
  });

  const choose = (next: { emoji: string; text: string }) => {
    playTap(580);
    setStatus(next);
    setOpen(false);
    try {
      localStorage.setItem('samedhub-profile-status', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          playTap(520);
          setOpen((p) => !p);
        }}
        className="w-full flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs text-[var(--fg)] hover:border-[var(--border-strong)] transition-colors"
        title="Durumunu değiştir"
      >
        <span>{status.emoji}</span>
        <span className="truncate">{status.text}</span>
        <span className="ml-auto text-[10px] text-[var(--muted)]">Edit</span>
      </button>

      {open && (
        <div className="mt-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] p-1.5 shadow-xl space-y-0.5 animate-spring">
          {STATUS_PRESETS.map((p) => (
            <button
              key={p.text}
              type="button"
              onClick={() => choose(p)}
              className="w-full flex items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-[var(--fg)] hover:bg-[var(--surface-2)]"
            >
              <span>{p.emoji}</span>
              <span>{p.text}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- 6. Authentic GitHub Star Lists ---------------- */

interface StarListEntry {
  id: string;
  name: string;
  repoIds: string[];
}

export function StarListsPanel({
  starredRepos,
  onOpenRepo
}: {
  starredRepos: { id: string; name: string; ownerName: string }[];
  onOpenRepo: (id: string) => void;
}) {
  const [lists, setLists] = useState<StarListEntry[]>(() => {
    try {
      const raw = localStorage.getItem('samedhub-star-lists');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      { id: 'fav', name: '⭐ Favoriler', repoIds: [] },
      { id: 'tools', name: '🛠️ Topluluk Araçları', repoIds: [] }
    ];
  });
  const [creating, setCreating] = useState(false);
  const [listName, setListName] = useState('');
  const [activeListId, setActiveListId] = useState<string | null>(null);

  const persist = (next: StarListEntry[]) => {
    setLists(next);
    try {
      localStorage.setItem('samedhub-star-lists', JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = listName.trim().slice(0, 40);
    if (!clean) return;
    playTap(580);
    persist([...lists, { id: `sl-${Date.now()}`, name: clean, repoIds: [] }]);
    setListName('');
    setCreating(false);
  };

  const toggleRepoInList = (listId: string, repoId: string) => {
    playTap(540);
    persist(
      lists.map((l) => {
        if (l.id !== listId) return l;
        const has = l.repoIds.includes(repoId);
        return {
          ...l,
          repoIds: has
            ? l.repoIds.filter((x) => x !== repoId)
            : [...l.repoIds, repoId]
        };
      })
    );
  };

  const activeList = lists.find((l) => l.id === activeListId) || null;

  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden space-y-0">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2">
        <span className="text-xs font-semibold text-[var(--fg)]">
          Lists ({lists.length})
        </span>
        <button
          type="button"
          onClick={() => {
            playTap(520);
            setCreating((p) => !p);
          }}
          className="gh-btn-green h-6 px-2 text-[11px]"
        >
          Create list
        </button>
      </div>

      {creating && (
        <form
          onSubmit={handleCreate}
          className="flex items-center gap-2 border-b border-[var(--border)] bg-[var(--bg)] p-2.5"
        >
          <input
            type="text"
            autoFocus
            maxLength={40}
            value={listName}
            onChange={(e) => setListName(e.target.value)}
            placeholder="Liste adı (ör: Python Araçları)..."
            className="h-7 flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
          <button type="submit" className="gh-btn-green h-7 px-2.5 text-[11px]">
            Oluştur
          </button>
        </form>
      )}

      <div className="divide-y divide-[var(--border)]">
        {lists.map((list) => {
          const isOpen = activeListId === list.id;
          return (
            <div key={list.id} className="p-3 bg-[var(--bg)]">
              <button
                type="button"
                onClick={() => {
                  playTap(500);
                  setActiveListId(isOpen ? null : list.id);
                }}
                className="w-full flex items-center justify-between gap-2 text-left text-xs"
              >
                <span className="font-semibold text-[var(--fg)] hover:text-[var(--link)]">
                  {list.name}
                </span>
                <span className="text-[11px] text-[var(--muted)]">
                  {list.repoIds.length} repository
                </span>
              </button>

              {isOpen && (
                <div className="mt-2.5 pt-2.5 border-t border-[var(--border)]/70 space-y-2 text-xs">
                  {starredRepos.length === 0 ? (
                    <p className="m-0 text-[11px] text-[var(--muted)]">
                      Önce birkaç repoyu yıldızla, sonra bu listeye ekleyebilirsin.
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {starredRepos.map((sr) => {
                        const checked = list.repoIds.includes(sr.id);
                        return (
                          <div
                            key={`${list.id}-${sr.id}`}
                            className="flex items-center justify-between gap-2"
                          >
                            <label className="flex items-center gap-2 cursor-pointer min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleRepoInList(list.id, sr.id)}
                                className="accent-[#3FB950]"
                              />
                              <span className="mono text-[11px] text-[var(--fg)] truncate">
                                {sr.ownerName}/{sr.name}
                              </span>
                            </label>
                            {checked && (
                              <button
                                type="button"
                                onClick={() => onOpenRepo(sr.id)}
                                className="text-[10px] text-[var(--link)] hover:underline shrink-0"
                              >
                                Aç
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {activeList && activeList.repoIds.length > 0 && (
        <div className="border-t border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-1.5 text-[10px] text-[var(--muted)]">
          {activeList.name} içinde {activeList.repoIds.length} repo kayıtlı
        </div>
      )}
    </div>
  );
}
