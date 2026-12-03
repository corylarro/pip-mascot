// Install code and the AI builder prompt for a saved mascot. Shared by the paint page and "My mascots".
(function(){
const o=location.origin;
function snipCode(id,kind){return kind==='ios'
  ?`// Xcode: File → Add Package Dependencies… → https://github.com/corylarro/CritterKit\nimport CritterKit\n\nContentView()\n  .critterMascot(.init(mascotID: "${id}"))`
  :`<script src="${o}/critter.js"></script>\n<critter-mascot mascot="${id}" autopilot greet></critter-mascot>`}
function aiPrompt(id,kind,name){name=(name||'').trim()||'our mascot';
  const common=`\n\nThen make ${name} fit THIS app. Before adding any moments, read the codebase and learn what the app is for:\n- What do people come here to do? Find the core action (writing a note, finishing a workout, sending an invoice…).\n- Find the real states around it: first-time and empty states, success after the core action, streaks or counts, milestones (first, 10th, 100th), upgrades or purchases, failures and retries, and long waits.\n\nWire a reaction to each one you find, using the app's real values and words:\n- Built-in moments: welcome, welcome-back, first-purchase, purchase, streak (with the count), level-up, goal, milestone (your own line, next to an element), empty, oops.\n- Your own routines with play: chain flip, dance, say, emote, walk to an element, float, and effects (burn, shine, quake, freeze on a card or element). Fill lines with {placeholders} from real values, e.g. "Note #{n}!".\n- Point at things that need attention, like the next step in onboarding.\n\nRules: keep lines short and in the app's own voice. Only real moments, not every button. Celebrate big things big and small things small. Never block the user or cover important UI.\n\nWhen you're done, give me a short table: the moment you found, where in the code, and what ${name} does. Suggest 2 or 3 more ideas specific to this app that I could add.\nFull API reference: ${o}/llms.txt`;
  return kind==='ios'
  ?`Add ${name}, our animated mascot from Critterkit, to this SwiftUI app.\n\n1. Add the Swift package https://github.com/corylarro/CritterKit (File → Add Package Dependencies…).\n2. import CritterKit, and on the root view add: .critterMascot(.init(mascotID: "${id}"))\n3. Tag views the mascot can walk to with .critterTarget("name").\n4. Call it from app code: Critter.moment(.firstPurchase), Critter.moment(.streak(days: n)), Critter.moment(.levelUp(level)), Critter.moment(.milestone, say: "…", at: "target"), Critter.point(at: "email", say: "…"), try await Critter.watch(success: "Saved!") { … } around saves, Critter.play([["do": "flip"], ["do": "say", "text": "Level {level}!"]], values: ["level": level]), Critter.effect(.burn, on: "streak") (iOS 17+, on a view tagged with .critterTarget).`+common
  :`Add ${name}, our animated mascot from Critterkit, to this web app.\n\n1. Load the script once on every page: <script src="${o}/critter.js"></script>\n   (Next.js: next/script with strategy="afterInteractive" in the root layout.)\n2. Render once, near the end of <body>: <critter-mascot mascot="${id}" autopilot greet></critter-mascot>\n   In React/JSX write autopilot="" greet="" and declare 'critter-mascot' in JSX.IntrinsicElements if using TypeScript.\n3. Autopilot already reacts to typing, invalid forms, slow/failed/successful requests and errors. Don't rebuild that.\n4. Call it from app code with const pip = document.querySelector('critter-mascot'):\n   pip.moment('first-purchase'), pip.moment('streak', { count: n }), pip.moment('level-up', { count: level }), pip.moment('milestone', { say: '…', at: '#selector' }), pip.point(el, 'text'), pip.say('text'), pip.react('love', 2000),\n   pip.play([{ do: 'flip' }, { do: 'react', state: 'dance', ms: 2500 }, { do: 'say', text: 'Level {level}!' }], { level }), pip.effect('burn', '#streak-card').`+common}
// What the mascot does with no extra code, per platform
const AUTO={
  // Each switch matches an autopilot setting (web attribute and Swift option). Missing text = not on that platform.
  switches:[
    {k:'typing',web:'Watches people type, and covers its eyes on password fields',ios:'Watches people type, covers its eyes on passwords, and stays above the keyboard'},
    {k:'forms',web:'Points at the field or error message when a form won’t go through'},
    {k:'requests',web:'Thinks while something loads, cheers when it saves, looks worried when it fails'},
    {k:'problems',web:'Notices frustrated taps and errors on the page',ios:'Looks worried when your app shows an error alert'},
    {k:'connection',web:'Notices when the connection drops and comes back',ios:'Notices when the connection drops and comes back'},
    {k:'nudges',web:'Reminds people about a form they left half-filled'},
    {k:'welcome',web:'Says welcome back when someone returns to the tab',ios:'Says welcome back when someone returns to the app'},
    {k:'extras',web:'Little extras, like a “Copied!” when someone copies text',ios:'Little extras, like posing for screenshots'}],
  minimal:['typing','forms','connection'],
  always:{web:'It also naps when nothing happens and wakes up when poked. Seasonal touches like falling leaves stay off unless you add seasonal to the tag.',
          ios:'It also naps when nothing happens and wakes up when tapped.'}};
// One line each, for the moments only your app knows about
const MOMENTS=[
  {m:'welcome',name:'First visit',desc:'Says hi to someone new.',web:"pip.moment('welcome')",ios:'Critter.moment(.welcome)'},
  {m:'welcome-back',name:'Welcome back',desc:'Greets someone returning after a while.',web:"pip.moment('welcome-back')",ios:'Critter.moment(.welcomeBack)'},
  {m:'first-purchase',name:'First purchase',desc:'A big celebration for a first upgrade or order.',web:"pip.moment('first-purchase')",ios:'Critter.moment(.firstPurchase)'},
  {m:'purchase',name:'Purchase',desc:'A smaller thank-you for repeat orders.',web:"pip.moment('purchase')",ios:'Critter.moment(.purchase)'},
  {m:'streak',o:{count:7},name:'Streak',desc:'Bigger celebrations at 7, 30, 100 days and more.',web:"pip.moment('streak', { count: days })",ios:'Critter.moment(.streak(days: days))'},
  {m:'level-up',o:{count:5},name:'Level up',desc:'Jumps, flips and calls out the new level.',web:"pip.moment('level-up', { count: level })",ios:'Critter.moment(.levelUp(level))'},
  {m:'goal',name:'Goal reached',desc:'Cheers when someone finishes what they set out to do.',web:"pip.moment('goal')",ios:'Critter.moment(.goal)'},
  {m:'milestone',o:{say:'100 notes written!'},name:'Milestone',desc:'Your own line, next to anything on screen.',web:"pip.moment('milestone', { say: '100 notes written!', at: '#notes' })",ios:'Critter.moment(.milestone, say: "100 notes!", at: "notes")'},
  {m:'empty',name:'Empty state',desc:'A gentle nudge when a list has nothing in it.',web:"pip.moment('empty')",ios:'Critter.moment(.empty)'},
  {m:'oops',name:'Something failed',desc:'Owns the mistake so people don’t feel bad.',web:"pip.moment('oops')",ios:'Critter.moment(.oops)'}];
window.CK={snipCode,aiPrompt,AUTO,MOMENTS};
})();
