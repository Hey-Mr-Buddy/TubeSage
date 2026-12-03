import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';

export const dynamic = 'force-dynamic';

export default function SecurityPage() {
  return (
    <>
      <SiteHeader />
      <main className="legal-body">
        <div className="eyebrow">SECURITY</div>
        <h1>Security practices</h1>
        <p className="legal-updated">Last updated: December 2026</p>

        <h2>Authentication</h2>
        <p>Sign-in and session management are handled by Clerk. The Service never sees or stores your password. All dashboard and API routes require an authenticated session.</p>

        <h2>Server-side trust boundary</h2>
        <ul>
          <li>Supabase service credentials are used only in server-side code and are never exposed to the browser.</li>
          <li>Requests between the Next.js server and the RAG backend are signed with an HMAC derived from the Clerk secret; unsigned or stale requests are rejected.</li>
          <li>Every conversation and vector index is scoped to your user ID — cross-account access is denied at the database layer.</li>
        </ul>

        <h2>Data isolation</h2>
        <p>Row-level security is enabled on all tables, and no anonymous access policies exist. Chat vectors are filtered by both conversation and video ID, so one conversation can never retrieve another&apos;s passages.</p>

        <h2>Transport and storage</h2>
        <p>All traffic is served over HTTPS. Session cookies are HTTP-only and SameSite=Lax. Database backups and provider infrastructure follow Supabase and Clerk security programs.</p>

        <h2>Reporting</h2>
        <p>Found a vulnerability? Email <a href="mailto:vikramaditya.i.528@gmail.com">vikramaditya.i.528@gmail.com</a> — we&apos;ll acknowledge and investigate promptly.</p>
      </main>
      <SiteFooter />
    </>
  );
}
