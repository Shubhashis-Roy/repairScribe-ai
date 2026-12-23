import type { CSSProperties } from "react";
import type { Metadata } from "next";
import "./styles/landing.css";
import { CircuitLink } from "./_lib/ui.tsx";
import LandingEnhancer from "./LandingEnhancer.tsx";
import HeroCanvas from "./HeroCanvas.tsx";

// The public website. The markup is static (a server component); everything
// interactive - theme toggle, mobile menu, tabs, hero animation, savings
// calculator, demo dialog, scroll reveal - is wired up by LandingEnhancer.

export const metadata: Metadata = {
  title: "RepairScribe AI · AI operations assistant for HVAC service teams",
  description:
    "AI operations assistant for HVAC, chiller, cold-room and compressed-air service companies.",
};

export default function LandingPage() {
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      
      <header className="nav">
        <div className="wrap">
          <a className="brand" href="#main" aria-label="RepairScribe AI home">{/* eslint-disable-next-line @next/next/no-img-element -- tiny static logo */}
      <img src="/brand/logo-mark.png" alt="" width="32" height="32" /><span>RepairScribe <b>AI</b></span></a>
          <nav className="nav-links" id="menu" aria-label="Main">
            <a href="#product">Product</a><a href="#how">How it works</a><a href="#use-cases">Use cases</a><a href="#savings">Reduce costs</a><a href="#safety">Safety</a><a href="#faq">FAQ</a>
            <div className="menu-extra"><a className="btn" href="/login">Log in</a><button className="btn primary" type="button" data-demo>Book a demo</button></div>
          </nav>
          <button className="icon-btn" type="button" data-theme-toggle aria-label="Switch colour theme"><i className="icon i-sun sun" aria-hidden="true"></i><i className="icon i-moon moon" aria-hidden="true"></i></button>
          <a className="btn ghost desk" href="/login">Log in</a>
          <button className="btn primary desk" type="button" data-demo>Book a demo</button>
          <button className="icon-btn burger" type="button" aria-label="Menu" aria-expanded="false" aria-controls="menu"><i className="icon i-menu" aria-hidden="true"></i><i className="icon i-x" aria-hidden="true"></i></button>
        </div>
      </header>
      
      <main id="main">
      {/* Hero */}
      <section className="hero">
        <HeroCanvas />
        <div className="wrap">
          <div className="hero-copy">
            <p className="eyebrow"><b>Your AI service desk</b> for HVAC &amp; cooling teams</p>
            <h1>
              <span className="h1-line">Every fault, every meter flag.</span>
              <span className="h1-line h1-accent"><span className="h1-tile" aria-hidden="true"><i className="icon i-clipboard-check"></i></span><span className="grad-text">Turned into approved work.</span></span>
            </h1>
            <p className="hero-sub">WhatsApp messages in any language and overnight meter flags become checked tickets and work orders. A person approves each one with a click.</p>
            <div className="action-bar">
              <nav className="action-links" aria-label="Learn more">
                <a href="#how"><i className="icon i-play" aria-hidden="true"></i>See how it works</a>
                <a href="#savings"><i className="icon i-receipt" aria-hidden="true"></i>Reduce costs</a>
              </nav>
              <button className="btn primary action-main" type="button" data-demo>Book a demo<i className="icon i-arrow-right" aria-hidden="true"></i></button>
            </div>
            <p className="trust">Any language · Voice &amp; photos · Human-approved</p>
          </div>
      
          <div className="stage" id="stage">
            <div className="card chat">
              <div className="panel-head"><span>Customer on WhatsApp</span><span className="muted">02:14</span></div>
              <div className="chat-body">
                <div className="bubble voice" data-at="1"><span className="play"><i className="icon i-play" aria-hidden="true"></i></span><span className="wave" role="img" aria-label="Voice note in Hindi"></span><span className="muted">0:09</span></div>
                <div className="bubble plate" data-at="2"><svg viewBox="0 0 230 112" role="img" aria-label="Photo of a machine nameplate"><rect width="230" height="112" fill="#33415a" /><path d="M0 0h230v18L0 60z" fill="#475874" /><g transform="rotate(-3 115 56)"><rect x="28" y="16" width="174" height="82" rx="5" fill="#cfd8e3" /><rect x="28" y="16" width="174" height="20" rx="5" fill="#1e2a40" /><g fill="#7a879b"><circle cx="35" cy="91" r="2.4" /><circle cx="195" cy="91" r="2.4" /></g><g fontFamily="Inter,sans-serif" fontSize="10.5" fontWeight="600"><text x="38" y="30" fill="#e8eef6">Condensing unit</text><g fill="#1e2a40"><text x="38" y="52">Model  CR-40</text><text x="38" y="68">Serial  EX-20417</text><text x="38" y="84">R404A   400 V</text></g></g></g></svg></div>
                <div className="transcript" data-at="3"><p lang="hi">“कोल्ड रूम रात से ठंडा नहीं कर रहा, तापमान 9 डिग्री है।”</p><p>“The cold room hasn’t cooled since last night. It’s at 9 degrees.”</p></div>
              </div>
            </div>
            <CircuitLink />
            <div className="card ticket">
              <div className="panel-head"><span>Draft ticket</span><span className="tag">English</span></div>
              <dl>
                <div><dt>Customer</dt><dd data-at="4">Example Foods, Unit 7</dd><span data-at="4"><i className="icon i-check" aria-hidden="true"></i></span></div>
                <div><dt>Machine</dt><dd data-at="5">Cold room CR-40, serial EX-20417</dd><span data-at="5"><i className="icon i-check" aria-hidden="true"></i></span></div>
                <div><dt>Fault</dt><dd data-at="6">Not cooling since last night, 9 °C</dd><span data-at="6"><i className="icon i-check" aria-hidden="true"></i></span></div>
                <div><dt>Urgency</dt><dd data-at="7"><span className="tag p1">P1</span></dd><span></span></div>
                <div><dt>Status</dt><dd data-at="8"><span className="tag p2"><i className="icon i-clock" aria-hidden="true"></i>Pending dispatcher approval</span></dd><span></span></div>
              </dl>
              <div className="ticket-foot" data-at="8" aria-hidden="true"><span className="btn small primary">Approve</span><span className="btn small">Edit</span><span className="btn small ghost">Reject</span></div>
            </div>
          </div>
          <div className="stage-foot"><p className="note">Example conversation and ticket.</p><button className="btn small ghost" type="button" id="pause"><i className="icon i-pause" aria-hidden="true"></i><span>Pause animation</span></button></div>
        </div>
      </section>
      
      {/* Problem */}
      <section className="band">
        <div className="wrap">
          <div className="sec-head reveal"><h2>The work starts messy, and someone has to clean it up</h2></div>
          <ul className="problems">
            <li className="card reveal"><figure><p className="snip" lang="hi">मशीन बंद है</p><p className="snip" lang="ar" dir="rtl">التبريد ضعيف</p><p className="snip">AC not working pls send someone</p></figure><h3>Fault reports arrive in every language, half complete</h3><p>Which customer? Which machine? The dispatcher has to translate, call back and ask.</p></li>
            <li className="card reveal" style={{ "--n": "1" } as CSSProperties}><figure><div className="flags" role="img" aria-label="A grid of 150 dots, one for each flag"></div></figure><h3>150 meter flags every morning, one analyst</h3><p>Many share one cause, but the list doesn’t say so. The expensive ones look like all the rest.</p></li>
            <li className="card reveal" style={{ "--n": "2" } as CSSProperties}><figure><ul className="visits"><li><span>Visit 1</span><span>Wrong team</span></li><li><span>Visit 2</span><span>No fault found</span></li><li><span>Visit 3</span><span>Same plant problem</span></li></ul></figure><h3>Wasted site visits and lost billing revenue</h3><p>Technicians chase symptoms while bills are held, sent too low or disputed.</p></li>
          </ul>
        </div>
      </section>
      
      {/* How it works */}
      <section id="how">
        <div className="wrap">
          <div className="sec-head reveal"><h2>Four steps from message to approved job</h2><p className="lead">Both products work the same way. AI reads and writes, code checks, and a person decides.</p></div>
          <div className="tabs" role="tablist" aria-label="Choose a product">
            <button type="button" role="tab" id="t1" aria-controls="p1" aria-selected="true">Service Desk</button>
            <button type="button" role="tab" id="t2" aria-controls="p2" aria-selected="false" tabIndex={-1}>Meter Triage</button>
          </div>
          <div id="p1" role="tabpanel" aria-labelledby="t1" tabIndex={0}><ol className="flow4"><li><span className="node"><i className="icon i-message-square grad" aria-hidden="true"></i></span><h3>Message in</h3><p>A customer sends text, a voice note or a photo on WhatsApp, in their own language.</p></li><li><span className="node"><i className="icon i-brain-circuit grad" aria-hidden="true"></i></span><h3>AI understands</h3><p>It transcribes the voice note, reads the nameplate or error code, and identifies the customer and machine.</p></li><li><span className="node"><i className="icon i-cpu grad" aria-hidden="true"></i></span><h3>Code checks</h3><p>Rules find what is missing, set the urgency and catch safety cases. The customer gets two questions at most.</p></li><li><span className="node"><i className="icon i-clipboard-check grad" aria-hidden="true"></i></span><h3>Dispatcher approves</h3><p>A person reads the English ticket, approves it and confirms the visit.</p></li></ol></div>
          <div id="p2" role="tabpanel" aria-labelledby="t2" tabIndex={0} hidden><ol className="flow4"><li><span className="node"><i className="icon i-moon grad" aria-hidden="true"></i></span><h3>Nightly flags</h3><p>Around 150 billing flags come in overnight from about 2,500 BTU meters.</p></li><li><span className="node"><i className="icon i-layers grad" aria-hidden="true"></i></span><h3>Group and price in code</h3><p>Flags with the same root cause become one job, ranked by the AED at risk.</p></li><li><span className="node"><i className="icon i-pencil grad" aria-hidden="true"></i></span><h3>AI writes the work order</h3><p>It drafts the cause, an honest confidence level and the right team to send it to.</p></li><li><span className="node"><i className="icon i-badge-check grad" aria-hidden="true"></i></span><h3>Reviewer approves</h3><p>A person approves, edits or rejects each work order.</p></li></ol></div>
        </div>
      </section>
      
      {/* Features */}
      <section id="product" className="band">
        <div className="wrap">
          <div className="sec-head reveal"><h2>Built for the way service teams really work</h2><p className="lead">The Service Desk Assistant handles incoming faults. Morning Meter Triage handles the overnight flags.</p></div>
          <ul className="features"><li className="card reveal" style={{ "--n": "0" } as CSSProperties}><i className="icon i-languages grad" aria-hidden="true"></i><h3>Any language</h3><p>English, Arabic, Hindi, Urdu and more in. A clear English ticket out.</p></li><li className="card reveal" style={{ "--n": "1" } as CSSProperties}><i className="icon i-mic grad" aria-hidden="true"></i><h3>Voice notes and photos</h3><p>Speech is transcribed. Nameplates and error codes are read from the picture.</p></li><li className="card reveal" style={{ "--n": "2" } as CSSProperties}><i className="icon i-message-circle-question-mark grad" aria-hidden="true"></i><h3>Smart follow-ups</h3><p>Asks only for what is missing, and never more than two questions.</p></li><li className="card reveal" style={{ "--n": "3" } as CSSProperties}><i className="icon i-search grad" aria-hidden="true"></i><h3>Customer and machine lookup</h3><p>Matches the sender to the right account, site and unit.</p></li><li className="card big reveal" style={{ "--n": "0" } as CSSProperties}><div><i className="icon i-triangle-alert grad" aria-hidden="true"></i><h3>Safety escalation</h3><p>Gas smell, smoke or sparks skip the questions and go to a person at once.</p></div><div className="alarm"><strong><i className="icon i-triangle-alert" aria-hidden="true"></i>Escalated now</strong><p>“There is smoke coming from the panel.”</p></div></li><li className="card reveal" style={{ "--n": "1" } as CSSProperties}><i className="icon i-shield-check grad" aria-hidden="true"></i><h3>Guardrails</h3><p>No reply ever promises a visit time, a price or warranty cover.</p></li><li className="card reveal" style={{ "--n": "2" } as CSSProperties}><i className="icon i-list-ordered grad" aria-hidden="true"></i><h3>AED-ranked work orders</h3><p>The costliest problem comes first, split into held, too low and too high.</p></li><li className="card reveal" style={{ "--n": "3" } as CSSProperties}><i className="icon i-badge-check grad" aria-hidden="true"></i><h3>Fact-checked AI text</h3><p>Any meter, number or cause the AI invents is blocked before you see it.</p></li><li className="card reveal" style={{ "--n": "0" } as CSSProperties}><i className="icon i-scroll-text grad" aria-hidden="true"></i><h3>Full audit log</h3><p>Every message, check, edit and approval is recorded.</p></li><li className="card big reveal" style={{ "--n": "1" } as CSSProperties}><div><i className="icon i-layers grad" aria-hidden="true"></i><h3>Root-cause grouping</h3><p>Related flags are treated as the single fault behind them.</p></div><div className="group"><span className="dots" role="img" aria-label="20 separate meter flags"></span><i className="icon i-arrow-right" aria-hidden="true"></i><b>20 meters in Block D: one plant problem, not 20 faults</b></div></li></ul>
        </div>
      </section>
      
      {/* AI vs Code vs Human */}
      <section>
        <div className="wrap">
          <div className="sec-head reveal"><h2>AI understands the language. Code enforces the rules. Humans make the calls.</h2></div>
          <table className="roles reveal">
            <caption className="vh">Which tasks are done by AI, by code and by people</caption>
            <thead><tr><th scope="col"><span className="vh">Task</span></th><th scope="col"><i className="icon i-sparkles grad" aria-hidden="true"></i>AI</th><th scope="col"><i className="icon i-cpu grad" aria-hidden="true"></i>Code</th><th scope="col"><i className="icon i-user grad" aria-hidden="true"></i>Human</th></tr></thead>
            <tbody><tr><th scope="row">Understand the language</th><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td></tr><tr><th scope="row">Transcribe voice notes</th><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td></tr><tr><th scope="row">Word the ticket or work order</th><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td></tr><tr><th scope="row">Spot missing information</th><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td></tr><tr><th scope="row">Apply the rules</th><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td></tr><tr><th scope="row">Do all the arithmetic</th><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td></tr><tr><th scope="row">Check the facts</th><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td></tr><tr><th scope="row">Confirm the visit</th><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td></tr><tr><th scope="row">Approve the work order</th><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><span className="none" aria-hidden="true">–</span><span className="vh">No</span></td><td><i className="icon i-check" aria-hidden="true"></i><span className="vh">Yes</span></td></tr></tbody>
          </table>
        </div>
      </section>
      
      {/* Use cases */}
      <section id="use-cases" className="band">
        <div className="wrap">
          <div className="sec-head reveal"><h2>What happens when…</h2><p className="lead">Four example situations and what your team sees at the end of each.</p></div>
          <ul className="stories"><li className="card reveal"><h3>Cold room fails at night (Hindi voice note)</h3><p className="snip" lang="hi">कोल्ड रूम रात से ठंडा नहीं कर रहा।</p><ul><li><i className="icon i-check" aria-hidden="true"></i><span>The voice note is transcribed and translated.</span></li><li><i className="icon i-check" aria-hidden="true"></i><span>The nameplate photo identifies the unit.</span></li><li><i className="icon i-check" aria-hidden="true"></i><span>Stock is at risk, so the draft is marked P1.</span></li></ul><p className="out">The dispatcher opens a finished ticket, not a voice note.</p></li><li className="card reveal"><h3>Customer asks for 3pm today</h3><p className="snip">Can someone come at 3pm today?</p><ul><li><i className="icon i-check" aria-hidden="true"></i><span>The preferred time is saved on the ticket.</span></li><li><i className="icon i-check" aria-hidden="true"></i><span>The reply says a dispatcher will confirm the visit.</span></li><li><i className="icon i-check" aria-hidden="true"></i><span>Guardrails stop any wording that sounds like a promise.</span></li></ul><p className="out">Nobody is promised a slot you can’t keep.</p></li><li className="card reveal"><h3>Message from an unknown number</h3><p className="snip" lang="ar" dir="rtl">المكيف لا يعمل</p><ul><li><i className="icon i-check" aria-hidden="true"></i><span>No account matches, and the AI does not guess.</span></li><li><i className="icon i-check" aria-hidden="true"></i><span>It asks for the company and the site location.</span></li><li><i className="icon i-check" aria-hidden="true"></i><span>A ticket is still created and marked as unmatched.</span></li></ul><p className="out">The dispatcher links the customer in one step.</p></li><li className="card reveal"><h3>150 meter flags overnight</h3><p className="snip"><span data-count="150">150</span> flags waiting at 6am</p><ul><li><i className="icon i-check" aria-hidden="true"></i><span>Flags are grouped by root cause and priced in code.</span></li><li><i className="icon i-check" aria-hidden="true"></i><span>Each job shows bill held, too low or too high.</span></li><li><i className="icon i-check" aria-hidden="true"></i><span>Where the data can’t show the cause, it says so.</span></li></ul><p className="out">The analyst starts with a short, ranked list.</p></li></ul>
        </div>
      </section>
      
      {/* Savings */}
      <section id="savings">
        <div className="wrap">
          <div className="sec-head reveal"><h2>How you reduce costs</h2></div>
          <div className="savings">
            <ul className="benefits"><li className="reveal"><i className="icon i-clock grad" aria-hidden="true"></i><div><h3>Less staff time</h3><p>Dispatchers stop translating and chasing details. Analysts stop sorting flags by hand.</p></div></li><li className="reveal"><i className="icon i-truck grad" aria-hidden="true"></i><div><h3>Fewer wasted site visits</h3><p>One plant fix instead of 20 apartment visits. The right team goes first, with no duplicate trips.</p></div></li><li className="reveal"><i className="icon i-receipt grad" aria-hidden="true"></i><div><h3>Stop billing leakage</h3><p>Recover under-billing, release held bills sooner, and catch over-billing before it becomes a dispute.</p></div></li><li className="reveal"><i className="icon i-snowflake grad" aria-hidden="true"></i><div><h3>Energy savings</h3><p>Low ΔT and stuck valves show up in the meter data, so they can be fixed.</p></div></li></ul>
            <form className="card roi reveal" id="roi">
              <h3>Estimate your monthly savings</h3>
              <div className="row"><label htmlFor="r-tickets">Tickets per month</label><input className="input" id="r-tickets" type="number" inputMode="numeric" min="0" max="3000" step="any" defaultValue="600" /><input type="range" data-for="r-tickets" min="0" max="3000" step="10" defaultValue="600" aria-label="Tickets per month" /></div><div className="row"><label htmlFor="r-min">Dispatcher minutes per ticket</label><input className="input" id="r-min" type="number" inputMode="numeric" min="0" max="60" step="any" defaultValue="12" /><input type="range" data-for="r-min" min="0" max="60" step="1" defaultValue="12" aria-label="Dispatcher minutes per ticket" /></div><div className="row"><label htmlFor="r-visits">Site visits avoided per month</label><input className="input" id="r-visits" type="number" inputMode="numeric" min="0" max="200" step="any" defaultValue="25" /><input type="range" data-for="r-visits" min="0" max="200" step="1" defaultValue="25" aria-label="Site visits avoided per month" /></div><div className="row"><label htmlFor="r-cost">Cost per visit (AED)</label><input className="input" id="r-cost" type="number" inputMode="numeric" min="0" max="1500" step="any" defaultValue="250" /><input type="range" data-for="r-cost" min="0" max="1500" step="10" defaultValue="250" aria-label="Cost per visit (AED)" /></div><div className="row"><label htmlFor="r-under">Under-billing per night (AED)</label><input className="input" id="r-under" type="number" inputMode="numeric" min="0" max="5000" step="any" defaultValue="400" /><input type="range" data-for="r-under" min="0" max="5000" step="50" defaultValue="400" aria-label="Under-billing per night (AED)" /></div>
              <details><summary>Assumptions</summary><div className="row"><label htmlFor="r-rate">Dispatcher cost per hour (AED)</label><input className="input" id="r-rate" type="number" inputMode="numeric" min="0" max="1000" defaultValue="45" /></div><div className="row"><label htmlFor="r-share">Ticket time saved (%)</label><input className="input" id="r-share" type="number" inputMode="numeric" min="0" max="100" defaultValue="60" /></div><div className="row"><label htmlFor="r-rec">Under-billing recovered (%)</label><input className="input" id="r-rec" type="number" inputMode="numeric" min="0" max="100" defaultValue="50" /></div><p className="note" style={{ marginTop: "12px" } as CSSProperties}>A month is counted as 30 nights.</p></details>
              <div className="total"><p className="muted">Estimated savings per month</p><output id="r-total" aria-live="polite">AED 15,490</output>
                <ul className="split"><li><span>Staff time</span><span><i id="b1"></i></span><span id="v1"></span></li><li><span>Site visits</span><span><i id="b2"></i></span><span id="v2"></span></li><li><span>Billing</span><span><i id="b3"></i></span><span id="v3"></span></li></ul></div>
              <p className="note" style={{ marginTop: "14px" } as CSSProperties}>Estimates for illustration.</p>
            </form>
          </div>
        </div>
      </section>
      
      {/* Safety */}
      <section id="safety" className="band">
        <div className="wrap safety">
          <div className="reveal"><h2>Nothing is sent without approval</h2>
            <ul className="safe-list"><li><i className="icon i-users grad" aria-hidden="true"></i><div><h3>A person approves everything</h3><p>Visits, tickets and work orders wait for a human decision.</p></div></li><li><i className="icon i-shield-check grad" aria-hidden="true"></i><div><h3>Every outgoing message is scanned</h3><p>Guardrails look for promises on time, price and warranty before a reply is sent.</p></div></li><li><i className="icon i-life-buoy grad" aria-hidden="true"></i><div><h3>Safe fallback when AI is down</h3><p>A ticket is still created from the raw message, so no report is lost.</p></div></li><li><i className="icon i-scroll-text grad" aria-hidden="true"></i><div><h3>Everything is logged</h3><p>You can see who said what, what was checked and who approved it.</p></div></li></ul></div>
          <div className="card scan reveal">
            <div className="panel-head"><span>Outgoing message check</span><span className="muted">Example</span></div>
            <p className="muted">AI draft</p>
            <blockquote>Thanks, we have your report. <mark>Our technician will be there at 3pm</mark> and <mark>it’s covered by warranty</mark>.</blockquote>
            <ul><li className="tag p1"><i className="icon i-x" aria-hidden="true"></i>Visit time promised</li><li className="tag p1"><i className="icon i-x" aria-hidden="true"></i>Warranty promised</li></ul>
            <p className="muted">Safe version</p>
            <blockquote className="fixed">Thanks, we have your report and noted that you’d prefer 3pm. A dispatcher will confirm the visit with you.</blockquote>
            <ul><li className="tag ok"><i className="icon i-check" aria-hidden="true"></i>Guardrails passed</li></ul>
          </div>
        </div>
      </section>
      
      {/* Languages */}
      <section className="langs" aria-label="Languages">
        <div className="wrap"><ul><li lang="en">English</li><li lang="ar" dir="rtl">العربية</li><li lang="hi">हिन्दी</li><li lang="ur" dir="rtl">اردو</li><li>and more</li></ul></div>
      </section>
      
      {/* FAQ */}
      <section id="faq" className="band">
        <div className="wrap faq">
          <h2 className="reveal">Questions service teams ask</h2>
          <div className="reveal"><details open><summary>Does it replace dispatchers?<i className="icon i-plus" aria-hidden="true"></i></summary><p>No. It does the reading, translating and typing. Your dispatcher still approves every ticket and confirms every visit.</p></details><details><summary>What if the AI is wrong?<i className="icon i-plus" aria-hidden="true"></i></summary><p>Code checks its work first: missing details, rules, arithmetic and facts. Invented meters, numbers or causes are blocked. Then a person reviews the draft and can edit or reject it.</p></details><details><summary>Which languages does it understand?<i className="icon i-plus" aria-hidden="true"></i></summary><p>English, Arabic, Hindi, Urdu and more, as text or voice notes. Tickets are always written in English.</p></details><details><summary>Does it work with WhatsApp?<i className="icon i-plus" aria-hidden="true"></i></summary><p>Yes. Customers keep messaging on WhatsApp by text, voice note or photo. They have nothing new to install.</p></details><details><summary>How is data kept private?<i className="icon i-plus" aria-hidden="true"></i></summary><p>Access sits behind a login, and every action is recorded in the audit log. We’ll go through hosting, retention and access with you before anything goes live.</p></details><details><summary>What does it cost to run?<i className="icon i-plus" aria-hidden="true"></i></summary><p>It depends on how many messages and meters you handle. Book a demo and we’ll work out an estimate from your own volumes.</p></details></div>
        </div>
      </section>
      
      {/* Final CTA */}
      <section className="final">
        <div className="wrap reveal"><h2>Put your service desk on autopilot — with a human in charge.</h2>
          <div className="ctas"><button className="btn primary" type="button" data-demo>Book a demo</button><a className="btn" href="/login">Log in</a></div></div>
      </section>
      </main>
      
      <footer>
        <div className="wrap">
          <div className="foot">
            <div><a className="brand" href="#main">{/* eslint-disable-next-line @next/next/no-img-element -- tiny static logo */}
      <img src="/brand/logo-mark.png" alt="" width="32" height="32" /><span>RepairScribe <b>AI</b></span></a><p>The AI operations assistant for HVAC, chiller, cold-room and compressed-air service companies.</p></div>
            <div><h2>Product</h2><ul><li><a href="#product">Features</a></li><li><a href="#how">How it works</a></li><li><a href="#use-cases">Use cases</a></li><li><a href="#savings">Reduce costs</a></li></ul></div>
            <div><h2>Company</h2><ul><li><a href="#safety">Safety</a></li><li><a href="#faq">FAQ</a></li><li><button type="button" data-demo>Book a demo</button></li></ul></div>
            <div><h2>Legal</h2><ul><li><button type="button" data-soon="The privacy policy hasn’t been written yet.">Privacy policy</button></li><li><button type="button" data-soon="The terms of service haven’t been written yet.">Terms of service</button></li></ul></div>
          </div>
          <p className="copy">© RepairScribe AI</p>
        </div>
      </footer>
      
      <dialog id="demo" aria-labelledby="demo-h">
        <div className="dlg-top"><h2 id="demo-h">Book a demo</h2><button className="icon-btn" type="button" data-close aria-label="Close"><i className="icon i-x" aria-hidden="true"></i></button></div>
        <form noValidate>
          <div className="field"><label htmlFor="d-name">Name</label><input className="input" id="d-name" autoComplete="name" required /><p className="error" id="d-name-e"></p></div>
          <div className="field"><label htmlFor="d-co">Company</label><input className="input" id="d-co" autoComplete="organization" required /><p className="error" id="d-co-e"></p></div>
          <div className="field"><label htmlFor="d-mail">Work email</label><input className="input" id="d-mail" type="email" autoComplete="email" required /><p className="error" id="d-mail-e"></p></div>
          <button className="btn primary wide" type="submit">Book a demo</button>
        </form>
      </dialog>
      <LandingEnhancer />
    </>
  );
}
