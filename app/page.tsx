import Link from 'next/link';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { PricingPlans } from '@/components/pricing-plans';

const features = [
  ['01', 'Instant transcript ingestion', 'Available captions become timestamped passages, ready to search and cite.'],
  ['02', 'Context-aware semantic search', 'Ask in your own words and find the relevant ideas across a long video.'],
  ['03', 'Timestamped citations', 'Jump straight to the source moment and verify the answer in context.'],
  ['04', 'Multilingual understanding', 'Explore videos through the caption languages available for each source.'],
];

const steps = [
  ['01', 'Paste a YouTube link', 'Any public video with captions becomes a private, searchable knowledge base in seconds.'],
  ['02', 'We build the index', 'Transcripts are split into timestamped passages and embedded for hybrid retrieval.'],
  ['03', 'Ask and verify', 'Answers cite the exact moment they came from, so you can check the source yourself.'],
];

const bizCards = [
  ['◷', 'Research teams', 'Mine hours of interviews and lectures for claims, quotes, and evidence without rewatching.', 'Hours → minutes'],
  ['◈', 'Educators', 'Turn recorded lectures into study companions students can interrogate at 2× speed.', '1 video = 1 tutor'],
  ['⌘', 'Product teams', 'Make demos, webinars, and onboarding recordings searchable for the whole team.', 'Knowledge stays searchable'],
  ['↗', 'Content creators', 'Repurpose long videos into clips, summaries, and FAQs grounded in what was actually said.', 'Every claim traceable'],
];

const faqs = [
  ['What kinds of videos work?', <>Any public YouTube video with captions. TubeSage uses the caption tracks the creator published — manual or auto-generated. Private, members-only, or caption-less videos can&apos;t be indexed. See the <Link href="/docs">docs</Link> for details.</>],
  ['How accurate are the answers?', 'Answers are generated only from retrieved transcript passages, and every claim is mapped to a timestamped citation you can verify on YouTube. If the video doesn\'t cover a topic, TubeSage says so instead of guessing.'],
  ['Is my data private?', 'Conversations and video indexes are scoped to your account. Clerk handles authentication and Supabase stores your data with row-level isolation. Read the <Link href="/legal/privacy">privacy policy</Link> and <Link href="/legal/security">security practices</Link>.'],
  ['What are the plan limits?', 'Starter is free with videos up to 15 minutes and a daily chat allowance. Pro removes length and chat caps and adds exports and priority processing. Enterprise adds team workspaces and custom integrations.'],
  ['Can I export what TubeSage finds?', 'Pro and Enterprise plans support transcript and summary exports, so insights can move into your notes, docs, or workflows.'],
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="hero section-wrap" id="home">
          <div className="hero-copy">
            <div className="eyebrow"><span className="pulse-dot" /> VIDEO KNOWLEDGE, ON DEMAND</div>
            <h1>Turn any video into a <em>conversation.</em></h1>
            <p className="hero-lede">Search hours of YouTube in seconds. Get grounded answers, clear citations, and a link back to the moment that matters.</p>
            <div className="hero-actions"><Link className="button button-mint" href="/dashboard">Start free <span>→</span></Link><Link className="button button-glass" href="#pricing">Explore plans</Link></div>
            <p className="hero-caption">Start with a public YouTube link · No setup required</p>
          </div>
          <div className="product-card" aria-label="TubeSage product preview">
            <div className="product-top"><span><i /><i /><i /></span><small>tubesage / workspace</small><b>● READY</b></div>
            <div className="preview-video"><div className="preview-play">▶</div><div className="preview-video-label"><b>THE SCIENCE OF FOCUS</b><small>18:42 · 12 chapters</small></div><div className="preview-progress"><i /></div></div>
            <div className="preview-chat"><p className="preview-question">What does the speaker recommend for deep work?</p><div className="preview-answer"><span>✳</span><div><p>Protect a focused block, remove distractions, then take a real break between sessions.</p><small>◷ &nbsp; 04:12 · Focused work</small></div></div><div className="preview-input">Ask anything about this video <b>↑</b></div></div>
            <div className="preview-float">↗ &nbsp; Answer linked to 04:12</div>
          </div>
        </section>

        <section className="audience-strip section-wrap"><span>BUILT FOR PEOPLE WHO LEARN FROM VIDEO</span><div>CREATORS <i /> EDUCATORS <i /> RESEARCHERS <i /> PRODUCT TEAMS</div></section>

        <section className="section-wrap features-section" id="features"><div className="section-title"><div className="eyebrow">LESS SEARCHING. MORE UNDERSTANDING.</div><h2>Your video has the answer.<br /><span>Now you can find it.</span></h2><p>Move from passive watching to source-linked knowledge in a few clicks.</p></div><div className="feature-grid">{features.map(([index, title, body]) => <article className="feature-card" key={index}><span className="feature-number">{index}</span><div className={`feature-glyph glyph-${index}`}>{['↯', '⌕', '◷', '文'][Number(index) - 1]}</div><h3>{title}</h3><p>{body}</p></article>)}</div></section>

        <section className="steps-section section-wrap" id="how"><div className="section-title"><div className="eyebrow">HOW IT WORKS</div><h2>From link to insight<br />in three steps.</h2><p>No extensions, no manual timestamps, no rewatching. Just paste and ask.</p></div><div className="steps-grid">{steps.map(([num, title, body]) => <article className="step-card" key={num}><span className="step-num">{num}</span><h3>{title}</h3><p>{body}</p><span className="step-tag">TUBESAGE</span></article>)}</div></section>

        <section className="use-cases section-wrap" id="use-cases"><div><div className="eyebrow">ONE WORKFLOW. MANY WAYS TO LEARN.</div><h2>Make every minute<br />of video count.</h2></div><div className="use-case-list"><article><span>01</span><div><b>Learning</b><p>Review lectures and tutorials without replaying the whole thing.</p></div></article><article><span>02</span><div><b>Research</b><p>Find claims, examples, and sources buried in long interviews.</p></div></article><article><span>03</span><div><b>Teams</b><p>Make demos and recorded explainers easier to search and share.</p></div></article></div></section>

        <section className="biz-section section-wrap" id="teams"><div className="section-title"><div className="eyebrow">FOR TEAMS THAT RUN ON VIDEO</div><h2>Turn your video library<br />into a knowledge base.</h2><p>Every recorded meeting, lecture, and demo becomes searchable, citable, and shareable — without building anything new.</p></div><div className="biz-grid">{bizCards.map(([icon, title, body, stat]) => <article className="biz-card" key={title}><div className="biz-icon">{icon}</div><h3>{title}</h3><p>{body}</p><span className="biz-stat">{stat}</span></article>)}</div></section>

        <section className="proof section-wrap"><div><div className="eyebrow">BUILT FOR VERIFICATION</div><h2>Every answer<br />can be checked.</h2><p>TubeSage is designed so you never have to take an answer on faith — the source is always one click away.</p></div><div className="proof-grid"><article><b>◷</b><span>Timestamped citations</span><small>Jump to the exact second in the video</small></article><article><b>❝</b><span>Caption-grounded</span><small>Answers come only from the transcript</small></article><article><b>✓</b><span>Honest about gaps</span><small>Says &quot;not covered&quot; instead of guessing</small></article><article className="quote-placeholder"><strong>“</strong><p>If the video doesn&apos;t cover it, TubeSage tells you — then points you to the moment that comes closest.</p><Link href="/sign-up">Try it on your own video ↗</Link></article></div></section>

        <PricingPlans />

        <section className="faq-section section-wrap" id="faq"><div className="section-title"><div className="eyebrow">QUESTIONS, ANSWERED</div><h2>Before you ask<br />the video.</h2></div><div className="faq-list">{faqs.map(([q, a]) => <details className="faq-item" key={q as string}><summary>{q}</summary><div className="faq-body">{a}</div></details>)}</div></section>

        <section className="final-cta section-wrap"><div><div className="eyebrow">YOUR NEXT INSIGHT IS ALREADY IN THERE</div><h2>Stop scrubbing.<br />Start asking.</h2></div><Link className="button button-mint" href="/dashboard">Start with a video →</Link></section>
      </main>
      <SiteFooter />
    </>
  );
}
