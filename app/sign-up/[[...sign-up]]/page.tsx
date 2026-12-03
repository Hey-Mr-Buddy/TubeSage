import { SignUp } from '@clerk/nextjs';
import Link from 'next/link';

export default function SignUpPage() {
  return <main className="auth-page"><div className="auth-copy"><Link className="wordmark" href="/"><img className="brand-logo" src="/logo.png" alt="TubeSage logo" /> TubeSage</Link><h1>Your next insight<br />starts here.</h1><p>Create an account and make your video library searchable.</p><div className="auth-points"><span><i /> Free Starter plan, no card required</span><span><i /> Answers grounded in the actual transcript</span><span><i /> Citations that link to the exact moment</span></div></div><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" signInFallbackRedirectUrl="/dashboard" fallbackRedirectUrl="/dashboard" /></main>;
}
