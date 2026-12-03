import Link from 'next/link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Contact',
  description: 'Get in touch with the TubeSage team.',
};

export default function ContactPage() {
  return (
    <>
      <SiteHeader />
      <main className="legal-body">
        <div className="eyebrow">CONTACT</div>
        <h1>Talk to us</h1>
        <p className="legal-updated">We&apos;d love to hear from you — questions, feedback, bug reports, or partnership ideas.</p>

        <h2>Reach the team</h2>
        <ul>
          <li>
            <b>Email</b> —{' '}
            <a href="mailto:vikramaditya.i.528@gmail.com">vikramaditya.i.528@gmail.com</a>
          </li>
          <li>
            <b>Phone</b> —{' '}
            <a href="tel:+919350682997">+91 9350682997</a>
          </li>
          <li>
            <b>LinkedIn</b> —{' '}
            <a href="https://www.linkedin.com/in/vikramaditya-me" target="_blank" rel="noreferrer">linkedin</a>
          </li>
        </ul>

        <h2>What to include</h2>
        <p>For the fastest response, include your account email, the video URL involved (if any), and what you expected to happen versus what did. For billing questions, mention your plan and approximate signup date.</p>

        <h2>Looking for answers first?</h2>
        <p>Check the <Link href="/docs">documentation</Link> for setup and troubleshooting, or the <Link href="/#faq">FAQ</Link> on the home page for common questions about plans, limits, and citations.</p>
      </main>
      <SiteFooter />
    </>
  );
}
