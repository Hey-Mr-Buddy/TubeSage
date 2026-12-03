import { SignIn } from '@clerk/nextjs';
import Link from 'next/link';

export default function SignInPage() {
  return <main className="auth-page"><div className="auth-copy"><Link className="wordmark" href="/"><img className="brand-logo" src="/logo.png" alt="TubeSage logo" /> TubeSage</Link><h1>Welcome back.</h1><p>Pick up where your questions left off.</p><div className="auth-points"><span><i /> Timestamped answers you can verify</span><span><i /> Your last five conversations, always handy</span><span><i /> Search any captioned YouTube video</span></div></div><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" fallbackRedirectUrl="/dashboard" signUpFallbackRedirectUrl="/dashboard" /></main>;
}
