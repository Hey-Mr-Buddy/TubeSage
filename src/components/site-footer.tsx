import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="site-footer section-wrap">
      <div className="footer-brand">
        <Link className="wordmark" href="/"><img className="brand-logo" src="/logo.png" alt="TubeSage logo" /> TubeSage</Link>
        <p>Your video library, made interactive. Search, ask, and verify — every answer linked to the exact moment.</p>
      </div>
      <div>
        <b>PRODUCT</b>
        <Link href="/#features">Features</Link>
        <Link href="/#how">How it works</Link>
        <Link href="/#pricing">Pricing</Link>
        <Link href="/#use-cases">Use cases</Link>
      </div>
      <div>
        <b>RESOURCES</b>
        <Link href="/docs">Documentation</Link>
        <Link href="/dashboard">Workspace</Link>
      </div>
      <div>
        <b>COMPANY</b>
        <Link href="/contact">Contact</Link>
        <Link href="/#faq">FAQ</Link>
      </div>
      <div>
        <b>LEGAL</b>
        <Link href="/legal/terms">Terms</Link>
        <Link href="/legal/privacy">Privacy</Link>
        <Link href="/legal/security">Security</Link>
      </div>
      <small className="copyright">© 2026 TubeSage · Captions are the source. You stay in control.</small>
    </footer>
  );
}
