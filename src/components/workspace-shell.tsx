'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserButton } from '@clerk/nextjs';
import type { Subscription } from '@/lib/account';
import { parseYoutubeId } from '@/lib/youtube';
import { planForTier, type LimitInfo } from '@/config/plans';
import { RazorpayCheckoutButton } from '@/components/razorpay-checkout';

export type ThreadSummary = {
  id: string;
  video_id: string | null;
  title: string | null;
  status: string;
  created_at: string;
  last_message_at: string | null;
};

type Citation = {
  claim?: string;
  timestamp_label?: string;
  start_seconds?: number;
  quote_snippet?: string;
  url?: string;
};

type TraceInfo = {
  generation?: { provider?: string; model?: string };
  pipeline?: Record<string, unknown> & { total_pipeline_ms?: number; total_ms?: number };
};

type ChatMessage = {
  key: string;
  role: 'user' | 'assistant';
  content: string;
  html?: string;
  citations: Citation[];
  trace?: TraceInfo | null;
  pending?: boolean;
};

type VideoInfo = {
  video_id: string;
  title?: string;
  duration_seconds?: number | null;
  transcript_language?: string;
  transcript_generated?: boolean;
};

type JobStatus = {
  status: string;
  progress_percent: number;
  message: string;
  error?: string | null;
};

type UsageInfo = {
  tier: string;
  plan: {
    name: string;
    sessionsPerDay: number | null;
    messagesPerSessionPerDay: number | null;
    videoMinutesLimit: number | null;
    comingSoon: boolean;
  };
  sessions: { used: number; max: number | null };
  messages: { used: number; max: number | null };
};

type LimitPayload = LimitInfo & { message?: string };

const SUGGESTED_QUESTIONS = [
  'Summarize the key points of this video',
  'What are the main arguments or takeaways?',
  'Explain the most important concept in simple terms',
  'List any actionable recommendations',
];

function formatAge(value: string) {
  const date = new Date(value);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDuration(seconds?: number | null) {
  if (!seconds || !Number.isFinite(seconds)) return '';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function ytThumb(videoId: string) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

function ytWatch(videoId: string) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Minimal markdown renderer for stored history (backend answer_html is used
// for fresh answers; history rows only persist raw markdown text).
function renderMarkdownLite(markdown: string): string {
  const lines = escapeHtml(markdown).split('\n');
  const out: string[] = [];
  let inList = false;
  let inCode = false;
  let codeBuf: string[] = [];

  const inline = (text: string) =>
    text
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');

  const closeList = () => {
    if (inList) { out.push('</ul>'); inList = false; }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.trim().startsWith('```')) {
      if (inCode) { out.push(`<pre><code>${codeBuf.join('\n')}</code></pre>`); codeBuf = []; inCode = false; }
      else { closeList(); inCode = true; }
      continue;
    }
    if (inCode) { codeBuf.push(line); continue; }
    if (/^#{1,4}\s/.test(line)) {
      closeList();
      const level = line.match(/^#+/)![0].length;
      out.push(`<h${level}>${inline(line.replace(/^#+\s*/, ''))}</h${level}>`);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${inline(line.replace(/^\s*[-*]\s+/, ''))}</li>`);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      closeList();
      out.push(`<p>${inline(line)}</p>`);
      continue;
    }
    closeList();
    if (line.trim() === '') { out.push('<p></p>'); continue; }
    out.push(`<p>${inline(line)}</p>`);
  }
  if (inCode) out.push(`<pre><code>${codeBuf.join('\n')}</code></pre>`);
  closeList();
  return out.join('');
}

class ApiError extends Error {
  status: number;
  limit: LimitPayload | null;
  constructor(message: string, status: number, limit: LimitPayload | null) {
    super(message);
    this.status = status;
    this.limit = limit;
  }
}

function normalizeLimit(raw: unknown): LimitPayload | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const candidate = raw as Record<string, unknown>;
  if (typeof candidate.limitType !== 'string') return null;
  return {
    limitType: candidate.limitType as LimitInfo['limitType'],
    currentUsage: typeof candidate.currentUsage === 'number' ? candidate.currentUsage : 0,
    maxLimit: typeof candidate.maxLimit === 'number' ? candidate.maxLimit : 0,
    resetsAt: typeof candidate.resetsAt === 'string' ? candidate.resetsAt : '',
    upgradeRequired: candidate.upgradeRequired === true,
  };
}

async function api<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T> {
  const response = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const record = data as { detail?: unknown; limit?: unknown; message?: string };
    // FastAPI wraps structured errors as { detail: { message, limit } }.
    const nested = typeof record.detail === 'object' && record.detail !== null
      ? record.detail as { message?: string; limit?: unknown }
      : null;
    const message = typeof record.detail === 'string'
      ? record.detail
      : nested?.message || record.message || 'Something went wrong. Please try again.';
    const limit = normalizeLimit(record.limit) ?? normalizeLimit(nested?.limit);
    throw new ApiError(message, response.status, limit);
  }
  return data as T;
}

async function pollJob(jobId: string, onProgress: (job: JobStatus) => void): Promise<void> {
  const deadline = Date.now() + 20 * 60 * 1000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const job = await api<JobStatus>(`/api/jobs/${encodeURIComponent(jobId)}`);
    onProgress(job);
    if (job.status === 'ready') return;
    if (job.status === 'failed') throw new Error(job.error || 'Video processing failed.');
  }
  throw new Error('Video processing timed out. Please try again.');
}

let messageKey = 0;
const nextKey = () => `m${++messageKey}_${Date.now()}`;

export function WorkspaceShell({
  initialThreads,
  subscription,
  initialThreadId,
}: {
  initialThreads: ThreadSummary[];
  subscription: Subscription;
  initialThreadId: string | null;
}) {
  const router = useRouter();
  const [threads, setThreads] = useState<ThreadSummary[]>(initialThreads);
  const [activeThread, setActiveThread] = useState<ThreadSummary | null>(null);
  const [video, setVideo] = useState<VideoInfo | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'ready'>('idle');
  const [progress, setProgress] = useState<{ percent: number; message: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [limitBanner, setLimitBanner] = useState<LimitPayload | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const loadSeq = useRef(0);

  const refreshUsage = useCallback(async (threadId?: string | null) => {
    try {
      const suffix = threadId ? `?thread_id=${encodeURIComponent(threadId)}` : '';
      const data = await api<UsageInfo>(`/api/usage${suffix}`);
      setUsage(data);
    } catch { /* usage badges are best-effort */ }
  }, []);

  const refreshThreads = useCallback(async () => {
    try {
      const data = await api<{ threads?: ThreadSummary[] }>('/api/threads');
      if (data.threads) setThreads(data.threads);
    } catch { /* list refresh is best-effort */ }
  }, []);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }, []);

  useEffect(scrollToBottom, [messages, scrollToBottom]);

  const ensureSession = useCallback(async (url: string, onProgress: (p: { percent: number; message: string }) => void) => {
    const ingest = await api<{ video?: VideoInfo; job_id?: string; status?: string }>(
      '/api/videos', { url },
    );
    let info = ingest.video ?? null;
    if (!info && ingest.job_id) {
      await pollJob(ingest.job_id, (job) => onProgress({ percent: job.progress_percent, message: job.message }));
      const again = await api<{ video?: VideoInfo }>('/api/videos', { url });
      info = again.video ?? null;
    }
    const session = await api<{ session_id: string }>('/api/sessions', { url });
    return { video: info, sessionId: session.session_id };
  }, []);

  const loadThread = useCallback(async (threadId: string) => {
    const seq = ++loadSeq.current;
    setNavOpen(false);
    setPhase('loading');
    setNotice('');
    setNoticeError(false);
    setMessages([]);
    setVideo(null);
    setSessionId(null);
    setActiveThread(null);
    try {
      const detail = await api<{ thread: ThreadSummary; messages?: Array<{ role: string; content: string; citations?: Citation[] }> }>(
        `/api/threads/${encodeURIComponent(threadId)}`,
      );
      if (seq !== loadSeq.current) return;
      const thread = detail.thread;
      setActiveThread(thread);
      setMessages((detail.messages ?? []).map((m) => ({
        key: nextKey(),
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content,
        html: m.role === 'assistant' ? renderMarkdownLite(m.content) : undefined,
        citations: m.citations ?? [],
      })));

      if (!thread.video_id) {
        // Thread exists but has no video yet — let the user add one.
        setPhase('idle');
        setNotice('This conversation has no video yet. Paste a YouTube link below to start.');
        return;
      }

      await api('/api/threads/activate', { thread_id: thread.id });
      const url = ytWatch(thread.video_id);
      const { video: info, sessionId: sid } = await ensureSession(url, (p) => {
        if (seq === loadSeq.current) setProgress(p);
      });
      if (seq !== loadSeq.current) return;
      setVideo(info ?? { video_id: thread.video_id!, title: thread.title ?? undefined });
      setSessionId(sid);
      setPhase('ready');
      setProgress(null);
    } catch (error) {
      if (error instanceof ApiError && error.limit) setLimitBanner(error.limit);
      setPhase('idle');
      setProgress(null);
      setNotice(error instanceof Error ? error.message : 'Could not open that conversation.');
      setNoticeError(true);
    }
  }, [ensureSession]);

  useEffect(() => {
    if (initialThreadId) void loadThread(initialThreadId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialThreadId]);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);

  useEffect(() => {
    void refreshUsage(activeThread?.id ?? sessionId);
  }, [activeThread?.id, sessionId, refreshUsage]);

  async function openThread(thread: ThreadSummary) {
    setNotice('');
    setNavOpen(false);
    router.push(`/dashboard/${thread.id}`);
  }

  async function startNewConversation() {
    setNotice('');
    setNavOpen(false);
    router.push('/dashboard');
  }

  async function submitUrl(rawUrl: string) {
    const url = rawUrl.trim();
    const videoId = parseYoutubeId(url);
    if (!videoId) {
      setNotice('Enter a valid YouTube video URL.');
      setNoticeError(true);
      return;
    }
    setPhase('loading');
    setProgress({ percent: 2, message: 'Preparing your workspace…' });
    setNotice('');
    setNoticeError(false);
    try {
      if (activeThread) {
        // Attaching a video to the currently open (video-less) thread.
        await api('/api/threads/activate', { thread_id: activeThread.id });
        const { video: info, sessionId: sid } = await ensureSession(url, (p) => setProgress(p));
        setVideo(info ?? { video_id: videoId });
        setSessionId(sid);
        setPhase('ready');
        setProgress(null);
        await refreshThreads();
        return;
      }
      // Brand-new conversation: clear thread cookies, ingest, then route to it.
      await api('/api/threads/new', {});
      const { video: info, sessionId: sid } = await ensureSession(url, (p) => setProgress(p));
      setSessionId(sid);
      await refreshThreads();
      const list = await api<{ threads?: ThreadSummary[] }>('/api/threads');
      const created = (list.threads ?? []).find((t) => t.video_id === videoId) ?? list.threads?.[0];
      if (created) {
        router.push(`/dashboard/${created.id}`);
      } else {
        setVideo(info ?? { video_id: videoId });
        setPhase('ready');
        setProgress(null);
        setNotice('Conversation started, but the thread list could not be refreshed.');
      }
    } catch (error) {
      if (error instanceof ApiError && error.limit) setLimitBanner(error.limit);
      setPhase('idle');
      setProgress(null);
      setNotice(error instanceof Error ? error.message : 'Could not load that video.');
      setNoticeError(true);
    }
  }

  async function sendQuestion() {
    const text = question.trim();
    if (!text || !sessionId || sending) return;
    setSending(true);
    setQuestion('');
    const pendingKey = nextKey();
    setMessages((prev) => [
      ...prev,
      { key: nextKey(), role: 'user', content: text, citations: [] },
      { key: pendingKey, role: 'assistant', content: 'Searching the transcript and ranking the most relevant passages…', citations: [], pending: true },
    ]);
    try {
      const result = await api<{
        answer?: string;
        answer_html?: string;
        citations?: Citation[];
        trace?: TraceInfo;
        is_out_of_scope?: boolean;
      }>('/api/chat', { session_id: sessionId, question: text });
      const answer = result.answer ?? '';
      setMessages((prev) => prev.map((m) => (m.key === pendingKey
        ? {
            key: m.key,
            role: 'assistant' as const,
            content: answer,
            html: result.answer_html ?? renderMarkdownLite(answer),
            citations: result.citations ?? [],
            trace: result.trace ?? null,
          }
        : m)));
      void refreshThreads();
    } catch (error) {
      if (error instanceof ApiError && error.limit) {
        setLimitBanner(error.limit);
        void refreshUsage(activeThread?.id ?? sessionId);
      }
      setMessages((prev) => prev.map((m) => (m.key === pendingKey
        ? { ...m, pending: false, content: error instanceof Error ? error.message : 'The answer could not be generated.', html: undefined }
        : m)));
    } finally {
      setSending(false);
      void refreshUsage(activeThread?.id ?? sessionId);
    }
  }

  const plan = planForTier(subscription.tier);
  const tierLabel = subscription.tier === 'starter'
    ? `Starter · videos up to ${plan.videoMinutesLimit ?? '—'} min`
    : subscription.tier === 'enterprise'
      ? 'Enterprise plan'
      : `Pro · videos up to ${plan.videoMinutesLimit ?? '—'} min`;

  const urlLocked = Boolean(activeThread?.video_id || video);
  const sessionsMax = usage?.sessions.max ?? plan.sessionsPerDay;
  const messagesMax = usage?.messages.max ?? plan.messagesPerSessionPerDay;
  const sessionsUsed = usage?.sessions.used ?? 0;
  const messagesUsed = usage?.messages.used ?? 0;
  const sessionsAtCap = sessionsMax !== null && sessionsUsed >= sessionsMax;
  const messagesAtCap = messagesMax !== null && messagesUsed >= messagesMax;

  const showConversation = Boolean(activeThread) || phase !== 'idle' || messages.length > 0;

  return (
    <main className={navOpen ? 'ws nav-open' : 'ws'}>
      <div className="ws-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />
      <aside className="ws-sidebar">
        <div className="ws-brand">
          <Link className="wordmark" href="/"><img className="brand-logo" src="/logo.png" alt="TubeSage logo" /> TubeSage</Link>
        </div>
        <button className="ws-new" onClick={startNewConversation} disabled={phase === 'loading'}>
          ＋ &nbsp; New conversation
        </button>
        <div className="ws-label">RECENT CONVERSATIONS · {threads.length}/5</div>
        <div className="ws-threads">
          {threads.length === 0 && <div className="ws-empty-threads">Your recent videos and chats will appear here.</div>}
          {threads.map((thread) => (
            <button
              key={thread.id}
              className={`ws-thread ${activeThread?.id === thread.id ? 'active' : ''}`}
              onClick={() => openThread(thread)}
            >
              <b>{thread.title || (thread.video_id ? `Video ${thread.video_id}` : 'New conversation')}</b>
              <small>
                {formatAge(thread.last_message_at || thread.created_at)}
                <span className={`ws-status ws-status-${thread.status === 'active' || thread.status === 'ready' ? 'ready' : thread.status === 'failed' ? 'failed' : 'pending'}`}>
                  {thread.status}
                </span>
              </small>
            </button>
          ))}
        </div>
        <div className="ws-plan">
          <small>CURRENT PLAN</small>
          <b>{subscription.tier}</b>
          <Link href="/#pricing">Compare plans →</Link>
        </div>
        <div className="ws-user"><span>Signed in</span><UserButton /></div>
      </aside>

      <section className="ws-main">
        <header className="ws-topbar">
          <button
            type="button"
            className="ws-menu"
            aria-label="Open navigation"
            aria-expanded={navOpen}
            onClick={() => setNavOpen(true)}
          >☰</button>
          <h1>{activeThread ? (activeThread.title || 'Conversation') : 'Your video workspace'}</h1>
          <span className="ws-tier">{tierLabel}</span>
        </header>
        {notice && <div className={`ws-notice ${noticeError ? 'error' : ''}`} role="status">{notice}</div>}
        {limitBanner && (
          <div className="ws-limit-banner" role="alert">
            <div>
              <b>Daily limit reached.</b>{' '}
              {limitBanner.limitType === 'sessions_per_day'
                ? `You've used all ${limitBanner.maxLimit} conversations for today.`
                : limitBanner.limitType === 'video_duration'
                  ? `Videos are limited to ${limitBanner.maxLimit} minutes on your plan.`
                  : `You've used all ${limitBanner.maxLimit} messages in this conversation for today.`}
              {limitBanner.resetsAt && <small> Resets {new Date(limitBanner.resetsAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })} UTC.</small>}
            </div>
            <div className="ws-limit-actions">
              {limitBanner.upgradeRequired && subscription.tier === 'starter' && (
                <RazorpayCheckoutButton className="button button-mint-dark" billingInterval="monthly" onSuccess={() => { setLimitBanner(null); void refreshUsage(activeThread?.id ?? sessionId); router.refresh(); }}>
                  Upgrade to Pro →
                </RazorpayCheckoutButton>
              )}
              <button type="button" onClick={() => setLimitBanner(null)}>Dismiss</button>
            </div>
          </div>
        )}

        {phase === 'loading' && progress ? (
          <div className="ws-scroll">
            <div className="ws-compose">
              <div className="eyebrow"><span className="pulse-dot" /> PROCESSING VIDEO</div>
              <h2>Building your knowledge index…</h2>
              <p>We’re fetching captions, splitting the transcript into searchable passages, and preparing timestamped citations. This usually takes under a minute for captioned videos.</p>
              <div className="ws-progress">
                <div className="ws-progress-top"><span>Ingestion pipeline</span><b>{progress.percent}%</b></div>
                <div className="ws-progress-track"><i style={{ width: `${Math.max(2, Math.min(100, progress.percent))}%` }} /></div>
                <div className="ws-progress-top" style={{ marginTop: 10 }}><span>{progress.message}</span></div>
              </div>
            </div>
          </div>
        ) : showConversation ? (
          <div className="ws-conversation">
            {video && (
              <div className="ws-video-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ytThumb(video.video_id)} alt="" width={128} height={72} />
                <div className="ws-video-meta">
                  <b>{video.title || activeThread?.title || 'YouTube video'}</b>
                  <small>
                    {formatDuration(video.duration_seconds) && `${formatDuration(video.duration_seconds)} · `}
                    {video.transcript_language || 'captions'}
                    {video.transcript_generated ? ' · auto-captions' : ''}
                  </small>
                </div>
                <div className="ws-video-actions">
                  <a className="primary" href={ytWatch(video.video_id)} target="_blank" rel="noreferrer">Watch on YouTube ↗</a>
                </div>
              </div>
            )}

            <div className="ws-messages" ref={scrollRef}>
              {messages.length === 0 && phase === 'ready' && (
                <div className="ws-welcome">
                  <div className="sparkle">✳</div>
                  <h3>Ready when you are.</h3>
                  <p>Ask about a moment, an idea, or the whole video. Every answer links back to the exact timestamp it came from.</p>
                  <div className="ws-suggest">
                    {SUGGESTED_QUESTIONS.map((q) => (
                      <button key={q} type="button" onClick={() => setQuestion(q)}>{q}</button>
                    ))}
                  </div>
                </div>
              )}
              {messages.map((m) => (
                <div key={m.key} className={`ws-msg ${m.role}${m.pending ? ' pending' : ''}`}>
                  <div className="ws-avatar">{m.role === 'user' ? 'You' : '✳'}</div>
                  <div>
                    <div
                      className="ws-bubble"
                      dangerouslySetInnerHTML={{ __html: m.html ?? renderMarkdownLite(m.content) }}
                    />
                    {m.citations.length > 0 && (
                      <div className="ws-cites">
                        {m.citations.map((c, i) => {
                          const label = c.timestamp_label
                            || (typeof c.start_seconds === 'number'
                              ? `${Math.floor(c.start_seconds / 60)}:${String(Math.floor(c.start_seconds % 60)).padStart(2, '0')}`
                              : `Source ${i + 1}`);
                          const href = c.url || (video ? `${ytWatch(video.video_id)}&t=${Math.floor(c.start_seconds ?? 0)}s` : '#');
                          return (
                            <a key={`${m.key}-c${i}`} className="ws-cite" href={href} target="_blank" rel="noreferrer" title={c.quote_snippet || c.claim || 'Open source moment'}>
                              ▶ {label}
                              {c.quote_snippet && <small>{c.quote_snippet.slice(0, 60)}{c.quote_snippet.length > 60 ? '…' : ''}</small>}
                            </a>
                          );
                        })}
                      </div>
                    )}
                    {m.trace && (
                      <details className="ws-trace">
                        <summary>
                          Pipeline trace · {m.trace.generation?.provider || 'RAG'}
                          {typeof m.trace.pipeline?.total_pipeline_ms === 'number' ? ` · ${Math.round(m.trace.pipeline.total_pipeline_ms)}ms` : ''}
                        </summary>
                        <div className="ws-trace-body">
                          <div className="ws-trace-grid">
                            <span>Provider: <b>{m.trace.generation?.provider || '—'}</b></span>
                            <span>Model: <b>{m.trace.generation?.model || '—'}</b></span>
                            <span>Latency: <b>{typeof m.trace.pipeline?.total_pipeline_ms === 'number' ? `${Math.round(m.trace.pipeline.total_pipeline_ms)}ms` : '—'}</b></span>
                            <span>Passages: <b>{Array.isArray((m.trace.pipeline as { retrieved_chunks?: unknown[] })?.retrieved_chunks) ? (m.trace.pipeline as { retrieved_chunks: unknown[] }).retrieved_chunks.length : '—'}</b></span>
                          </div>
                        </div>
                      </details>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="ws-usage-bar">
              {sessionsMax !== null && (
                <span className={`ws-usage-chip ${sessionsAtCap ? 'at-cap' : ''}`} title="New conversations started today (resets midnight UTC)">
                  Sessions today: {sessionsUsed}/{sessionsMax}
                </span>
              )}
              {messagesMax !== null && (
                <span className={`ws-usage-chip ${messagesAtCap ? 'at-cap' : ''}`} title="Messages sent in this conversation today (resets midnight UTC)">
                  Messages today: {messagesUsed}/{messagesMax}
                </span>
              )}
            </div>

            <div className="ws-composer">
              <form
                onSubmit={(e) => { e.preventDefault(); void sendQuestion(); }}
              >
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void sendQuestion(); }
                  }}
                  placeholder={sessionId ? (messagesAtCap ? 'Daily message limit reached — resets at midnight UTC' : 'Ask anything about this video…') : 'Waiting for the video index…'}
                  rows={1}
                  disabled={!sessionId || sending || messagesAtCap}
                />
                <button type="submit" disabled={!sessionId || sending || messagesAtCap || !question.trim()} aria-label="Send question">↑</button>
              </form>
              <p className="ws-composer-hint">Answers are grounded in the video transcript · citations open the exact moment on YouTube{messagesAtCap ? ' · daily limit reached' : ''}</p>
            </div>
          </div>
        ) : (
          <div className="ws-scroll">
            <div className="ws-compose">
              <div className="eyebrow"><span className="pulse-dot" /> VIDEO KNOWLEDGE, ON DEMAND</div>
              <h2>What do you want to<br />learn from a video?</h2>
              <p>Paste a public YouTube link. TubeSage reads the captions, builds a searchable index, and answers your questions with timestamped citations.</p>
              <form
                className="ws-url-form"
                onSubmit={(e) => { e.preventDefault(); if (!urlLocked) void submitUrl(urlInput); }}
              >
                <input
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={urlLocked ? 'This conversation is locked to its video' : 'https://www.youtube.com/watch?v=…'}
                  inputMode="url"
                  disabled={urlLocked}
                />
                <button type="submit" disabled={urlLocked || !urlInput.trim() || sessionsAtCap}>
                  {sessionsAtCap ? 'Daily limit reached' : 'Index this video'}
                </button>
              </form>
              <p className="ws-url-hint">
                {urlLocked
                  ? 'Each conversation stays bound to its original video. Start a new conversation to explore a different one.'
                  : `Works with any public YouTube video that has captions · ${plan.name} plan supports videos up to ${plan.videoMinutesLimit ?? 'custom'} minutes`}
                {sessionsMax !== null && ` · ${sessionsUsed}/${sessionsMax} conversations used today`}
              </p>
              <div className="ws-mini-steps">
                <article><span>01</span><b>Paste a link</b><p>Any public YouTube video with captions becomes a searchable knowledge base.</p></article>
                <article><span>02</span><b>We index it</b><p>Transcripts are split into timestamped passages with dense + keyword retrieval.</p></article>
                <article><span>03</span><b>Ask anything</b><p>Get grounded answers where every claim links to the exact moment.</p></article>
              </div>
            </div>

            {threads.length > 0 && (
              <div className="ws-recent">
                <h3>Jump back in</h3>
                <div className="ws-cards">
                  {threads.map((thread) => (
                    <button key={thread.id} className="ws-card" onClick={() => openThread(thread)}>
                      <div className="ws-card-vid">
                        {thread.video_id
                          // eslint-disable-next-line @next/next/no-img-element
                          ? <img src={ytThumb(thread.video_id)} alt="" width={86} height={48} />
                          : <span>NEW</span>}
                        <span>{thread.status.toUpperCase()}</span>
                      </div>
                      <b>{thread.title || (thread.video_id ? `Video ${thread.video_id}` : 'New conversation')}</b>
                      <small>{formatAge(thread.last_message_at || thread.created_at)}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
