"""Builds the /guides pages (SEO and AI-answer pages) from the content below. Run: python3 tools/build_guides.py"""
import json, html, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://www.critterkit.com'
DATE = '2026-12-03'

def S(t): return f'<span class="s">{t}</span>'

PAGES = []

PAGES.append(dict(
slug='rive-lottie-alternative',
title='Critterkit vs Rive vs Lottie: which to use for an app mascot',
h1='Critterkit vs Rive vs Lottie for an app mascot',
desc='Rive, Lottie and Critterkit all put animated characters in apps, but they solve different problems. An honest comparison of effort, interactivity and when to pick each.',
intro='Rive, Lottie and Critterkit can all put an animated character in your app. They solve different problems, though, and the right pick depends on how much animation work you want to do yourself.',
body=f"""
<section><h2>The short answer</h2>
<ul class="list">
<li><b>Pick Rive</b> if you (or a designer) want full creative control and are happy to learn an animation editor. It's the most powerful option.</li>
<li><b>Pick Lottie</b> if you already have an animation, from a designer, After Effects or the LottieFiles library, and just need it to play.</li>
<li><b>Pick Critterkit</b> if you want a mascot that reacts to your app on its own and you don't want to animate anything. You describe a character, or upload a designer's drawings, and add it with two lines of code.</li>
</ul></section>

<section><h2>What each one is</h2>
<h3>Rive</h3>
<p>Rive is a design and animation tool with runtimes for web, iOS, Android, Flutter and more. You draw or import a character, rig it, animate it, and build a <i>state machine</i> that switches between animations based on inputs your code sends. Duolingo's character animations are a well-known example of what it can do.</p>
<p>The catch is the learning curve. Rigging, timelines and state machines are a real skill, and every reaction you want has to be designed and wired up.</p>
<h3>Lottie</h3>
<p>Lottie is an animation file format (JSON), usually exported from Adobe After Effects or downloaded from LottieFiles. Players exist for web, iOS and Android. Your code can play, pause, loop or jump to a segment.</p>
<p>A Lottie animation plays the same way every time. It doesn't look at the cursor or react to what's happening in your app unless you build that logic yourself.</p>
<h3>Critterkit</h3>
<p>Critterkit gives you a finished, interactive mascot. You describe a character and it's painted in twelve poses and expressions, or you upload a designer's drawings and Critterkit brings them to life. Then you add two lines of code, or a Swift package on iOS.</p>
<p>Out of the box it watches what's going on (that's <i>autopilot</i>): its eyes follow typing, it covers them on password fields, it points at the form field someone missed, it thinks while things load and cheers when they save. For your own moments, like a streak or a level up, it's one line of code or a rule set up on the dashboard.</p>
</section>

<section><h2>Side by side</h2>
<div class="scroll"><table>
<thead><tr><th></th><th>Rive</th><th>Lottie</th><th>Critterkit</th></tr></thead>
<tbody>
<tr><td>You make the character by</td><td>Drawing and rigging in the Rive editor</td><td>Animating in After Effects, or downloading one</td><td>Describing it, or uploading drawings</td></tr>
<tr><td>Reacts to your app</td><td>Yes, through a state machine you build</td><td>No, plays fixed animations</td><td>Yes, on its own, plus moments you trigger</td></tr>
<tr><td>Skill needed</td><td>Animation and rigging</td><td>Animation (or none if you download)</td><td>None beyond adding a script tag</td></tr>
<tr><td>Time to a working mascot</td><td>Days to weeks</td><td>Hours, if the animation exists</td><td>Minutes</td></tr>
<tr><td>Platforms</td><td>Web, iOS, Android, Flutter, more</td><td>Web, iOS, Android, more</td><td>Web (any site or framework) and iOS</td></tr>
<tr><td>Creative control</td><td>Total</td><td>Total, at design time</td><td>Pick from a set of poses, plus custom ones</td></tr>
</tbody></table></div>
</section>

<section><h2>When Critterkit is the wrong choice</h2>
<p>Be honest with yourself about these:</p>
<ul class="list">
<li><b>You need Android today.</b> Critterkit runs on the web and iOS only.</li>
<li><b>You need frame-by-frame control</b> over every movement. That's Rive's strength.</li>
<li><b>You have a designer.</b> Real artwork has more soul than anything generated. You can still bring a designer's drawings into Critterkit, or have them build it in Rive.</li>
</ul>
</section>

<section><h2>Can you combine them?</h2>
<p>Yes. A common setup is Lottie or Rive for one-off illustrations (an onboarding hero, a loading spinner) and Critterkit for the character that lives across the whole app and reacts to people.</p>
</section>
""",
faq=[
 ('Is Critterkit a Rive alternative?','For app mascots, yes. Rive is a full animation tool where you build every animation and state yourself. Critterkit gives you a finished mascot that already reacts to your app, without animation work. If you need total creative control, Rive is the better tool.'),
 ('Can Lottie animations react to users?','Not on their own. A Lottie file plays a fixed animation. Your code can play, pause or jump between segments, but deciding when to do that is up to you.'),
 ('Does Critterkit export Rive or Lottie files?','No. Critterkit mascots run with Critterkit\'s own player on the web and iOS.'),
 ('Can I use my own artwork with Critterkit?','Yes. Upload a designer\'s drawings and Critterkit brings them to life, or describe a character and it gets painted for you.'),
]))

PAGES.append(dict(
slug='ai-mascot-generator-vs-reactive-mascot',
title='AI mascot generators vs a mascot that reacts to your app',
h1='AI mascot generators vs a mascot that reacts to your app',
desc='AI mascot generators make the character and its animations. A reactive mascot also knows when to use them. What each gives you, and how to pick.',
intro='There are lots of AI mascot generators now. They are great at making a character and animating it. What they hand you, though, is files: what happens in your app, and when, is still up to you. Critterkit takes the other half of the job.',
body=f"""
<section><h2>The short answer</h2>
<ul class="list">
<li><b>Pick a generator</b> (Masko, Mascot Maker and others) if you want the best-looking animations, stickers, logo packs or marketing clips, and you're happy to decide in code when each animation plays.</li>
<li><b>Pick Critterkit</b> if you want a mascot that already behaves in your app: it watches typing, covers its eyes on passwords, points at the field someone missed, notices errors and going offline, and cheers when things work, with no wiring.</li>
</ul></section>

<section><h2>What a generator gives you</h2>
<p>A generator turns a description or your brand into a character, then makes animations of it: usually short videos with a transparent background, GIFs, Lottie files or image sequences. Some include a player and a way to connect animations into states, so your code can say “play celebrate now”.</p>
<p>Because each animation is a rendered clip, it can look very polished. The trade-off is that a clip plays in its own box. Your code decides when to play it, and it can't move around your page or interact with your interface.</p>
</section>

<section><h2>What a reactive mascot gives you</h2>
<p>Critterkit paints your character in twelve poses and expressions, then brings it to life in your app in real time. Because it lives in the page rather than in a video, it can:</p>
<ul class="list">
<li><b>React on its own</b> (autopilot): follow typing, cover its eyes on password fields, point at form errors, notice failed requests and lost connections, celebrate saves.</li>
<li><b>Move around your interface:</b> walk to a button, point at a field, sit on a card.</li>
<li><b>Act on your UI:</b> set a card on fire, polish it, shake the screen or freeze it, then put it back.</li>
<li><b>Take new moments without code:</b> “when someone taps Upgrade, celebrate”, set from a dashboard.</li>
</ul>
<p>Each reaction can be turned on or off, in code or from the dashboard, so it can be as quiet or as lively as your app needs.</p>
</section>

<section><h2>Side by side</h2>
<div class="scroll"><table>
<thead><tr><th></th><th>AI mascot generator</th><th>Critterkit</th></tr></thead>
<tbody>
<tr><td>You get</td><td>Character art and animation files</td><td>A character that runs in your app</td></tr>
<tr><td>Reacts to your app</td><td>When your code tells it to</td><td>On its own, plus moments you add</td></tr>
<tr><td>Moves around your page</td><td>No, plays in a fixed spot</td><td>Yes</td></tr>
<tr><td>Animation look</td><td>Rendered video, very polished</td><td>Painted poses animated live</td></tr>
<tr><td>Platforms</td><td>Varies, often web, iOS and Android</td><td>Web (any site or framework) and iOS</td></tr>
<tr><td>Pricing</td><td>Usually per generation or monthly</td><td>One payment, hosting included</td></tr>
</tbody></table></div>
</section>

<section><h2>When Critterkit is the wrong choice</h2>
<ul class="list">
<li><b>You mostly need marketing assets</b>, like clips, stickers or a logo pack. A generator is built for that.</li>
<li><b>You need Android today.</b> Critterkit runs on the web and iOS.</li>
<li><b>You have a designer.</b> Real artwork has more soul than anything generated. You can bring a designer's drawings into Critterkit, too.</li>
</ul>
</section>
""",
faq=[
 ('What is the best AI mascot generator for apps?','It depends on what you need. If you want polished animation files to place yourself, a generator like Masko is a good fit. If you want a mascot that reacts to your app without wiring each moment, Critterkit does that out of the box.'),
 ('Can an AI mascot react to what users do?','Most generators give you animations that your code triggers. Critterkit has autopilot: it notices typing, passwords, form errors, failed requests and successes on its own.'),
 ('Can I use a mascot from another tool in Critterkit?','You can upload drawings or images of your character, one per pose, and Critterkit brings them to life.'),
 ('Is Critterkit a subscription?','No. One payment, with hosting included.'),
]))

PAGES.append(dict(
slug='duolingo-style-mascot',
title='How to add a Duolingo-style mascot to your app',
h1='How to add a Duolingo-style mascot to your app',
desc='What makes a mascot like Duolingo\'s owl work, and how to add one to your web or iOS app without an animator: reactions, streak celebrations and gentle nudges.',
intro='Duolingo\'s owl is the best-known app mascot for a reason: it reacts to what you do. Here\'s what makes that work, and how to add something similar to your own app without hiring an animator.',
body=f"""
<section><h2>What makes a mascot like that work</h2>
<p>A mascot earns its place when it does more than sit in a corner:</p>
<ul class="list">
<li><b>It reacts.</b> It notices when you type, when something fails, when something succeeds.</li>
<li><b>It celebrates progress.</b> Streaks, first wins and milestones feel bigger with a character cheering.</li>
<li><b>It helps at the right moment.</b> Pointing at the form field someone missed beats a red error message.</li>
<li><b>It knows when to stay quiet.</b> A mascot that talks constantly turns into Clippy.</li>
</ul>
</section>

<section><h2>Step 1: make the character</h2>
<p>With <a href="/get">Critterkit</a>, you describe your character in a sentence (for example "a sleepy baby dragon barista with a tiny apron") and pick a look, like 3D, plush, flat or pixel. It's painted in twelve poses and expressions in about a minute. If you have a designer's drawings, upload those instead.</p>
</section>

<section><h2>Step 2: add it to your app</h2>
<p>On a website, it's two lines, near the end of <code>&lt;body&gt;</code>:</p>
<pre><span class="t">&lt;script</span> <span class="a">src</span>={S('"https://www.critterkit.com/critter.js"')}<span class="t">&gt;&lt;/script&gt;</span>
<span class="t">&lt;critter-mascot</span> <span class="a">mascot</span>={S('"YOUR_MASCOT_ID"')} <span class="a">autopilot</span> <span class="a">greet</span><span class="t">&gt;&lt;/critter-mascot&gt;</span></pre>
<p>In a SwiftUI app, add the <a href="https://github.com/corylarro/CritterKit">CritterKit Swift package</a> and one modifier:</p>
<pre><span class="t">import</span> CritterKit

ContentView()
    .critterMascot(.init(mascotID: {S('"YOUR_MASCOT_ID"')}))</pre>
<p>With <code>autopilot</code> on, it already reacts to typing, password fields, forms that won't go through, saves, failures and going offline. No extra code.</p>
</section>

<section><h2>Step 3: celebrate the moments that matter</h2>
<p>Streaks and milestones are what make a Duolingo-style mascot feel alive. Each is one line:</p>
<pre><span class="c">// web</span>
pip.moment({S("'streak'")}, {{ count: 7 }})
pip.moment({S("'first-purchase'")})
pip.moment({S("'level-up'")}, {{ count: 5 }})

<span class="c">// iOS</span>
Critter.moment(.streak(days: 7))
Critter.moment(.firstPurchase)</pre>
<p>Not a coder, or don't want to touch the code? Set up the same moments as rules on your mascot's page, like "when someone visits /welcome, celebrate."</p>
</section>

<section><h2>Step 4: keep it from getting annoying</h2>
<ul class="list">
<li>Celebrate real events (a streak, a purchase, a goal), not every click.</li>
<li>Keep lines short and in your app's voice.</li>
<li>Turn off reactions you don't need. <code>autopilot="minimal"</code> keeps only typing, form help and the connection, or you can flip switches on your mascot's page.</li>
<li>Let people hide it. Every Critterkit mascot has a hide button built in.</li>
</ul>
</section>
""",
faq=[
 ('What animation software does Duolingo use?','Duolingo has talked publicly about using Rive for its character animations, built by an in-house team of designers and animators.'),
 ('Can I add a mascot to my app without an animator?','Yes. Critterkit paints a mascot from a description and gives you a character that already reacts to your app. You add it with two lines of code on the web or a Swift package on iOS.'),
 ('Will a mascot annoy my users?','It can if it talks too much. Celebrate real progress, keep lines short, and turn off reactions you don\'t need. Critterkit lets you switch each kind of reaction on or off.'),
 ('Does it work on Android?','Not yet. Critterkit works on websites (any framework) and iOS.'),
]))

PAGES.append(dict(
slug='react-mascot',
title='Add an animated mascot to a React or Next.js app',
h1='Add an animated mascot to a React or Next.js app',
desc='Step-by-step: add an interactive, animated mascot to a React or Next.js app with Critterkit, including TypeScript, triggering moments, and choosing what it reacts to.',
intro='Critterkit\'s mascot is a standard web component, so it works in React and Next.js without a wrapper library. Here\'s the whole setup.',
body=f"""
<section><h2>1. Load the script once</h2>
<p>In Next.js (App Router), add it to your root layout with <code>next/script</code>:</p>
<pre><span class="c">// app/layout.tsx</span>
<span class="t">import</span> Script <span class="t">from</span> {S("'next/script'")}

<span class="t">export default function</span> RootLayout({{ children }}: {{ children: React.ReactNode }}) {{
  <span class="t">return</span> (
    &lt;html lang={S('"en"')}&gt;
      &lt;body&gt;
        {{children}}
        &lt;critter-mascot mascot={S('"YOUR_MASCOT_ID"')} autopilot={S('""')} greet={S('""')} /&gt;
        &lt;Script src={S('"https://www.critterkit.com/critter.js"')} strategy={S('"afterInteractive"')} /&gt;
      &lt;/body&gt;
    &lt;/html&gt;
  )
}}</pre>
<p>In a plain React app (Vite, Create React App), put the <code>&lt;script&gt;</code> tag in <code>index.html</code> and render <code>&lt;critter-mascot&gt;</code> once in your top-level component.</p>
<p class="note">In JSX, write boolean attributes with an empty string: <code>autopilot=""</code>, not <code>autopilot</code> or <code>autopilot={{true}}</code>.</p>
</section>

<section><h2>2. Tell TypeScript about the tag</h2>
<pre><span class="c">// critter.d.ts</span>
<span class="t">declare namespace</span> JSX {{
  <span class="t">interface</span> IntrinsicElements {{ {S("'critter-mascot'")}: any }}
}}</pre>
</section>

<section><h2>3. Trigger moments from your components</h2>
<p>Find the element and call it when something worth celebrating happens:</p>
<pre><span class="t">const</span> pip = () =&gt; document.querySelector({S("'critter-mascot'")}) <span class="t">as</span> any

<span class="t">async function</span> onCheckout() {{
  <span class="t">await</span> placeOrder()
  pip()?.moment({S("'first-purchase'")})
}}

useEffect(() =&gt; {{
  <span class="t">if</span> (streak &gt; 0) pip()?.moment({S("'streak'")}, {{ count: streak }})
}}, [streak])</pre>
<p>For your own animations, string moves together with <code>play</code>:</p>
<pre>pip()?.play([
  {{ do: {S("'flip'")} }},
  {{ do: {S("'react'")}, state: {S("'dance'")} }},
  {{ do: {S("'say'")}, text: {S("'Level {level}!'")} }}
], {{ level: user.level }})</pre>
</section>

<section><h2>4. Choose what it reacts to</h2>
<p>With <code>autopilot</code> on, the mascot reacts to typing, forms, requests, errors and more by itself. It only reacts to things the visitor just did, so background requests like analytics don't set it off. To make it quieter:</p>
<pre>&lt;critter-mascot mascot={S('"YOUR_MASCOT_ID"')} autopilot={S('"minimal"')} /&gt;     <span class="c">{{/* typing, forms, connection */}}</span>
&lt;critter-mascot mascot={S('"YOUR_MASCOT_ID"')} autopilot={S('"-extras -nudges"')} /&gt; <span class="c">{{/* all but these */}}</span></pre>
<p>Or leave plain <code>autopilot=""</code> and flip the switches on your mascot's page, no deploy needed.</p>
</section>

<section><h2>Good to know</h2>
<ul class="list">
<li>Render the mascot <b>once</b>, globally, not on every page component.</li>
<li>It works with client-side routing; there's nothing to re-initialize on navigation.</li>
<li>The full API (pointing at elements, tours, events) is in the <a href="/docs">docs</a>.</li>
</ul>
</section>
""",
faq=[
 ('Is there a React component or npm package?','You don\'t need one. The mascot is a standard web component, which React and Next.js render directly. Load the script once and use the critter-mascot tag.'),
 ('Does it work with the Next.js App Router?','Yes. Load the script with next/script and strategy="afterInteractive" in your root layout, and render the tag once there.'),
 ('Will it slow my app down?','The script loads after your page is interactive, and the mascot draws less often while idle and pauses when it\'s scrolled out of view.'),
 ('How do I stop it reacting to everything?','Use autopilot="minimal", list just the reactions you want (autopilot="forms typing"), or switch them off on your mascot\'s page.'),
]))

PAGES.append(dict(
slug='swiftui-mascot',
title='Add an animated mascot to a SwiftUI app',
h1='Add an animated mascot to a SwiftUI app',
desc='Add an interactive animated mascot to a SwiftUI or UIKit app with the CritterKit Swift package: setup, pointing at fields, celebrations, and choosing what it reacts to.',
intro='CritterKit is a Swift package that adds an animated mascot on top of your whole app. It reacts to typing, the keyboard and the connection by itself, and you trigger celebrations with one line.',
body=f"""
<section><h2>1. Add the package</h2>
<p>In Xcode, choose <b>File → Add Package Dependencies</b> and paste:</p>
<pre>https://github.com/corylarro/CritterKit</pre>
</section>

<section><h2>2. Put the mascot on your app</h2>
<pre><span class="t">import</span> SwiftUI
<span class="t">import</span> CritterKit

<span class="t">@main struct</span> MyApp: App {{
    <span class="t">var</span> body: <span class="t">some</span> Scene {{
        WindowGroup {{
            ContentView()
                .critterMascot(.init(mascotID: {S('"YOUR_MASCOT_ID"')}))
        }}
    }}
}}</pre>
<p>Using UIKit? Call <code>Critter.start(.init(mascotID: "YOUR_MASCOT_ID"))</code> once at launch.</p>
</section>

<section><h2>3. Point at fields and celebrate</h2>
<p>Tag the views the mascot should be able to find:</p>
<pre>TextField({S('"Email"')}, text: $email)
    .critterTarget({S('"email"')})

Critter.point(at: {S('"email"')}, say: {S('"That email looks off."')})</pre>
<p>Celebrate progress with moments:</p>
<pre>Critter.moment(.firstPurchase)
Critter.moment(.streak(days: 7))
Critter.moment(.levelUp(5))</pre>
<p>Wrap slow work so it thinks while it runs and reacts to the result:</p>
<pre><span class="t">try await</span> Critter.watch(success: {S('"Saved!"')}) {{
    <span class="t">try await</span> api.save(note)
}}</pre>
</section>

<section><h2>4. Choose what it reacts to</h2>
<p>By default the mascot reacts on its own to typing (its eyes follow the caret), password fields, the keyboard, coming back to the app, screenshots, the connection dropping, and error alerts your app shows. To keep it quieter:</p>
<pre>.critterMascot(.init(mascotID: {S('"YOUR_MASCOT_ID"')}, autopilot: .minimal))          <span class="c">// typing and the connection</span>
.critterMascot(.init(mascotID: {S('"YOUR_MASCOT_ID"')}, autopilot: [.typing, .welcome])) <span class="c">// just these</span></pre>
<p>Leave it on everything and you can flip switches on your mascot's page instead, without shipping an app update.</p>
</section>
""",
faq=[
 ('Does CritterKit work with UIKit?','Yes. Call Critter.start with your mascot ID once at launch. SwiftUI apps can use the critterMascot modifier instead.'),
 ('Does the mascot cover my UI?','It floats in a corner, hops above the keyboard when it opens, and steps out of the way. People can also hide it.'),
 ('Can I change its behavior without an app update?','Yes. With autopilot left on everything, the switches on your mascot\'s page decide what it reacts to, and the app picks up changes the next time it opens.'),
 ('Is there an Android version?','Not yet. Critterkit supports iOS and the web.'),
]))

# ---------- template ----------
CSS = open(os.path.join(ROOT, 'docs.html')).read()
CSS = CSS[CSS.index('<style>') + 7:CSS.index('</style>')]
EXTRA = """
.article{max-width:820px;margin:0 auto;padding:8px 0 120px}
.article .intro{margin:18px 0 28px}
.article main>section,.article>section{background:var(--white);border:2px solid var(--ink);border-radius:22px;padding:26px;margin-bottom:20px}
.article h2{font-size:1.5rem}
.cta{display:flex;flex-wrap:wrap;gap:12px;align-items:center;background:var(--ink);color:#fff;border-radius:22px;padding:24px 26px;margin:26px 0}
.cta p{margin:0;flex:1 1 260px;color:#E7E4FF}.cta b{color:#fff}
.cta a{background:var(--peach);color:var(--ink);font-weight:700;text-decoration:none;padding:12px 18px;border-radius:14px;border:2px solid var(--ink);box-shadow:0 4px 0 #000}
.faq dt{font-weight:700;margin-top:14px}.faq dd{margin:4px 0 0}
.more{display:flex;flex-direction:column;gap:6px}
.crumb{font-size:.9rem;color:var(--ink-2);margin-top:8px}.crumb a{color:var(--ink-2)}
footer{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;color:var(--ink-2);font-size:.92rem;padding:24px 0 40px;border-top:1px solid var(--line)}
.article td:first-child{white-space:normal;font-weight:600;min-width:110px}.article table{min-width:620px}.article th{white-space:nowrap}
@media (max-width:600px){.article main>section,.article>section{padding:20px}}
"""

def page(p, others):
    faq_ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a.replace("\'", "'")}} for q, a in p['faq']]}
    art_ld = {"@context": "https://schema.org", "@type": "TechArticle", "headline": p['h1'], "description": p['desc'].replace("\'", "'"),
              "datePublished": DATE, "dateModified": DATE, "url": f"{SITE}/guides/{p['slug']}",
              "author": {"@type": "Organization", "name": "Critterkit", "url": SITE},
              "publisher": {"@type": "Organization", "name": "Zero to Build LLC", "url": SITE}}
    faq_html = ''.join(f'<dt>{html.escape(q)}</dt><dd>{html.escape(a.replace(chr(92)+chr(39), chr(39)))}</dd>' for q, a in p['faq'])
    more = ''.join(f'<a href="/guides/{o["slug"]}">{html.escape(o["h1"])}</a>' for o in others)
    t = html.escape(p['title']); d = html.escape(p['desc'].replace("\'", "'"))
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t} · Critterkit</title>
<meta name="description" content="{d}">
<link rel="canonical" href="{SITE}/guides/{p['slug']}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:title" content="{t}">
<meta property="og:description" content="{d}">
<meta property="og:image" content="{SITE}/og.png?v=4">
<meta property="og:type" content="article">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,500..800&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
<script src="/critter.js" defer></script>
<script type="application/ld+json">{json.dumps(art_ld)}</script>
<script type="application/ld+json">{json.dumps(faq_ld)}</script>
<style>{CSS}{EXTRA}</style>
</head>
<body>
<div class="wrap">
  <header class="bar">
    <a class="mark" href="/" aria-label="Critterkit home"><i aria-hidden="true"></i>critterkit</a>
    <nav aria-label="Site"><a href="/guides">Guides</a><a href="/docs">Docs</a><a class="opt" href="/landing#pricing">Pricing</a></nav>
  </header>
  <article class="article">
    <p class="crumb"><a href="/guides">Guides</a></p>
    <div class="intro"><h1>{html.escape(p['h1'])}</h1><p>{html.escape(p['intro'].replace(chr(92)+chr(39), chr(39)))}</p></div>
    <main>
{p['body'].replace(chr(92)+chr(39), chr(39))}
    <div class="cta"><p><b>See it on your own app first.</b> Try a mascot on your site with one bookmark, then describe your own.</p><a href="/?ref=guide-{p['slug']}#try">Try it free</a></div>
    <section class="faq"><h2>Questions</h2><dl>{faq_html}</dl></section>
    <section><h2>More guides</h2><div class="more">{more}</div></section>
    </main>
  </article>
  <footer><span>Critterkit is a product of Zero to Build LLC.</span><span><a href="/docs">Docs</a> · <a href="/guides">Guides</a> · <a href="/demo">Live demo</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></span></footer>
</div>
<critter-mascot mascot="e5vy2ewhmfk2" autopilot="minimal" no-ping></critter-mascot>
</body>
</html>
"""

def index():
    items = ''.join(f'<section><h2><a href="/guides/{p["slug"]}">{html.escape(p["h1"])}</a></h2><p>{html.escape(p["desc"].replace(chr(92)+chr(39), chr(39)))}</p></section>' for p in PAGES)
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Guides: animated mascots for web and iOS apps · Critterkit</title>
<meta name="description" content="Guides to adding an animated, interactive mascot to your web or iOS app: comparisons with Rive and Lottie, Duolingo-style mascots, React, Next.js and SwiftUI.">
<link rel="canonical" href="{SITE}/guides">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,500..800&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>{CSS}{EXTRA}.article h2 a{{text-decoration:none}}.article h2 a:hover{{text-decoration:underline}}</style>
</head>
<body>
<div class="wrap">
  <header class="bar">
    <a class="mark" href="/" aria-label="Critterkit home"><i aria-hidden="true"></i>critterkit</a>
    <nav aria-label="Site"><a href="/docs">Docs</a><a class="opt" href="/landing#pricing">Pricing</a></nav>
  </header>
  <div class="article">
    <div class="intro"><h1>Guides</h1><p>How to add an animated mascot to your app, and how Critterkit compares with the other ways to do it.</p></div>
    {items}
  </div>
  <footer><span>Critterkit is a product of Zero to Build LLC.</span><span><a href="/docs">Docs</a> · <a href="/demo">Live demo</a> · <a href="/terms">Terms</a> · <a href="/privacy">Privacy</a></span></footer>
</div>
</body>
</html>
"""

for p in PAGES:
    others = [o for o in PAGES if o is not p]
    open(os.path.join(ROOT, 'guides', p['slug'] + '.html'), 'w').write(page(p, others))
open(os.path.join(ROOT, 'guides.html'), 'w').write(index())
# sitemap
urls = ['', '/get', '/docs', '/demo', '/guides'] + [f'/guides/{p["slug"]}' for p in PAGES] + ['/terms', '/privacy']
sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}{u}</loc><lastmod>{DATE}</lastmod></url>\n' for u in urls) + '</urlset>\n'
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write(sm)
print('built', len(PAGES), 'guides')
