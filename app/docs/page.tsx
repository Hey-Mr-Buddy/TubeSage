import Link from 'next/link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { PLAN_ORDER, PLANS } from '@/config/plans';

const sections = [
  { id: 'quickstart', label: 'Quickstart' },
  { id: 'how-answers-work', label: 'How answers work' },
  { id: 'plans', label: 'Plans & limits' },
  { id: 'troubleshooting', label: 'Troubleshooting' },
  { id: 'privacy', label: 'Data & privacy' },
];

export default function DocsPage() {
  return (
    <>
      <SiteHeader />
      <div className="docs-layout">
        <nav className="docs-nav" aria-label="Documentation">
          <b>DOCUMENTATION</b>
          {sections.map((s) => <a key={s.id} href={`#${s.id}`}>{s.label}</a>)}
          <Link href="/dashboard">Open workspace →</Link>
        </nav>
        <article className="docs-body">
          <div className="eyebrow">TUBESAGE DOCUMENTATION</div>
          <h1>From video link to cited answers.</h1>
          <p className="hero-lede">TubeSage turns any public YouTube video into a searchable, citable knowledge base. This guide covers the workspace, how answers are grounded, plan limits, and what to do when something doesn&apos;t work.</p>

          <h2 id="quickstart">Quickstart</h2>
          <ol>
            <li>Create a free account — new users start on the Starter plan automatically.</li>
            <li>Open your <Link href="/dashboard">workspace</Link> and paste a public YouTube URL.</li>
            <li>Wait for indexing to finish — TubeSage fetches captions, splits the transcript into timestamped passages, and builds the retrieval index.</li>
            <li>Ask a question and follow the citation chips to verify the answer at the exact moment on YouTube.</li>
          </ol>
          <div className="docs-callout"><b>Tip:</b> every conversation is tied to one video. To explore a different video, start a new conversation from the sidebar — your last five conversations are kept for quick access.</div>

          <h2 id="how-answers-work">How answers work</h2>
          <p>When you ask a question, TubeSage runs a hybrid retrieval pipeline over the video&apos;s transcript:</p>
          <ul>
            <li><b>Dense retrieval</b> finds passages that are semantically similar to your question.</li>
            <li><b>Keyword retrieval (BM25)</b> catches exact terms, names, and numbers.</li>
            <li><b>Rank fusion + reranking</b> merges both signals and keeps the most relevant passages.</li>
            <li><b>Grounded generation</b> writes the answer using only those passages, then maps each claim to a timestamped citation.</li>
          </ul>
          <p>If the video doesn&apos;t cover your question, TubeSage tells you instead of inventing an answer. Citation chips open the video on YouTube at the supporting timestamp, so you can always check the source.</p>

          <h2 id="plans">Plans &amp; limits</h2>
          <div className="table-scroll">
          <table className="docs-table">
            <thead><tr><th>Plan</th><th>Price</th><th>New conversations / day</th><th>Messages per conversation / day</th><th>Max video length</th></tr></thead>
            <tbody>
              {PLAN_ORDER.map((tier) => {
                const plan = PLANS[tier];
                return (
                  <tr key={tier}>
                    <td>{plan.name}{plan.comingSoon ? ' (coming soon)' : ''}</td>
                    <td>{plan.comingSoon ? 'Custom' : plan.intervals?.monthly ? `₹${plan.intervals.monthly.inrPrice.toLocaleString('en-IN')}/mo or ₹${plan.intervals.yearly.effectiveMonthlyInr.toLocaleString('en-IN')}/mo yearly` : 'Free'}</td>
                    <td>{plan.sessionsPerDay === null ? 'Custom' : plan.sessionsPerDay}</td>
                    <td>{plan.messagesPerSessionPerDay === null ? 'Custom' : plan.messagesPerSessionPerDay}</td>
                    <td>{plan.videoMinutesLimit === null ? 'Custom' : plan.videoMinutesLimit >= 120 ? '2 hours' : plan.videoMinutesLimit >= 60 ? `${plan.videoMinutesLimit / 60} hour` : `${plan.videoMinutesLimit} min`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          <p>Daily limits reset at midnight UTC. Pro passes are 30 days (₹{PLANS.pro.intervals?.monthly.inrPrice.toLocaleString('en-IN')} monthly) or 365 days (₹{PLANS.pro.intervals?.yearly.yearlyTotalInr?.toLocaleString('en-IN')} yearly, ~₹{PLANS.pro.intervals?.yearly.effectiveMonthlyInr.toLocaleString('en-IN')}/mo) and stack on renewal. Each conversation is permanently locked to the video it was started with — to explore a different video, start a new conversation (which counts toward your daily conversation allowance). Revisit any conversation on later days to get a fresh daily message allowance.</p>
          <p>Transcript availability depends on the video and its caption tracks. Videos without captions can&apos;t be indexed, and private or region-restricted videos may be inaccessible.</p>

          <h2 id="troubleshooting">Troubleshooting</h2>
          <ul>
            <li><b>Video won&apos;t index?</b> Confirm it&apos;s public and has captions. Try a different video to isolate the issue.</li>
            <li><b>Answer seems off?</b> Check the citation timestamps — answers are only as good as the captions they came from. Auto-captions can contain errors.</li>
            <li><b>Hit a plan limit?</b> Daily conversation and message limits reset at midnight UTC. Starter supports videos up to {PLANS.starter.videoMinutesLimit} minutes; Pro supports videos up to {PLANS.pro.videoMinutesLimit === 120 ? '2 hours' : `${PLANS.pro.videoMinutesLimit} minutes`}.</li>
            <li><b>Still stuck?</b> Email <a href="mailto:vikramaditya.i.528@gmail.com">vikramaditya.i.528@gmail.com</a> with the video URL and what you expected to happen.</li>
          </ul>

          <h2 id="privacy">Data &amp; privacy</h2>
          <p>Your conversations, messages, and video indexes are stored per account and isolated with row-level security. Authentication is handled by Clerk; data lives in Supabase. Video content is processed through caption tracks and language models under our <Link href="/legal/privacy">privacy policy</Link> and <Link href="/legal/security">security practices</Link>.</p>
        </article>
      </div>
      <SiteFooter />
    </>
  );
}
