import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';

export const dynamic = 'force-dynamic';

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="legal-body">
        <div className="eyebrow">LEGAL</div>
        <h1>Privacy policy</h1>
        <p className="legal-updated">Last updated: December 2026</p>

        <h2>What we collect</h2>
        <ul>
          <li><b>Account data</b> — email, name, and profile details provided through Clerk authentication.</li>
          <li><b>Conversation data</b> — the questions you ask, answers generated, citations, and video indexes tied to your account.</li>
          <li><b>Usage data</b> — request metadata needed to operate, secure, and rate-limit the Service.</li>
        </ul>

        <h2>How we use it</h2>
        <ul>
          <li>Provide the Service: ingest captions, retrieve passages, and generate cited answers.</li>
          <li>Secure the Service: authenticate requests, enforce plan limits, and prevent abuse.</li>
          <li>Improve the product: evaluate answer quality and pipeline performance.</li>
        </ul>

        <h2>Processors</h2>
        <ul>
          <li><b>Clerk</b> — authentication and account management.</li>
          <li><b>Supabase</b> — database and vector storage for conversations and indexes.</li>
          <li><b>Anthropic</b> — language model generation and embeddings for answers.</li>
          <li><b>YouTube</b> — public caption tracks for videos you choose to index.</li>
        </ul>

        <h2>Retention and control</h2>
        <p>Conversations and indexes persist until you delete them or close your account. You can start a new conversation at any time; your workspace keeps your five most recent conversations. To request deletion of your data, email <a href="mailto:vikramaditya.i.528@gmail.com">vikramaditya.i.528@gmail.com</a>.</p>

        <h2>Your rights</h2>
        <p>Depending on your jurisdiction, you may have rights to access, correct, export, or delete your personal data. Contact us to exercise them.</p>

        <h2>Contact</h2>
        <p>Privacy questions: <a href="mailto:vikramaditya.i.528@gmail.com">vikramaditya.i.528@gmail.com</a>.</p>
      </main>
      <SiteFooter />
    </>
  );
}
