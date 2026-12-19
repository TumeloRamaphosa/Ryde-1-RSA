/* Studex guide: a free narrated tour, and a live voice chat.
   Voice in and out runs in the visitor's browser (Web Speech API).
   The thinking runs on our Ollama Cloud model through /api/guide; the key never reaches the browser. */
{
const $ = i => document.getElementById(i);
const synth = window.speechSynthesis;
const cap = $('cap'), play = $('play'), pause = $('pause'), next = $('next');
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

function pickVoice() {
  const v = (synth && synth.getVoices()) || [];
  const en = v.filter(x => /^en/i.test(x.lang));
  const african = /^en-(ZA|NG|KE|TZ|GH|UG)/i;
  const female = /female|leah|ezinne|asilia|imani|tessa|luna|abeo|zola|thando|samantha|karen|moira|serena|susan|libby|sonia|natasha|aria|jenny|zira|google uk english female/i;
  const male = /\bmale\b|daniel|luke|chilemba|elimu|abeo|fred|alex|tom|ryan|guy|david|mark|george|james/i;
  return en.find(x => african.test(x.lang) && female.test(x.name) && /natural|online|neural/i.test(x.name))
    || en.find(x => african.test(x.lang) && female.test(x.name))
    || en.find(x => african.test(x.lang) && !male.test(x.name))
    || en.find(x => female.test(x.name) && /natural|online|neural/i.test(x.name))
    || en.find(x => female.test(x.name))
    || en.find(x => /en-(GB|ZA|AU)/i.test(x.lang)) || en[0] || null;
}
if (synth) synth.onvoiceschanged = () => {};
function setCap(label, text) {
  cap.innerHTML = '<small></small>';
  cap.firstChild.textContent = label;
  cap.append(text);
}

/* ---------- Tour ---------- */
const tour = [
 ['hello', (window.STUDEX_FOR ? "Hi " + window.STUDEX_FOR.name + ", welcome. " : "Hi, ") + "I'm the Studex guide. Think of me as the friendly replicant at the front desk, minus the existential crisis. In about ninety seconds I'll show you what your own AI agent team does, what it costs, and how to try it free for five days."],
 ['gets', "First, what you get. Agents that learn your business, your prices, templates and past work, and answer in your voice. Customers reach them by text or by phone, and anything tricky goes straight to your team."],
 ['gets', "Every morning you get a short brief: what's due, what's at risk, what needs your approval, and one number to watch. And you stay in control. The agents ask before anything sensitive, like money, pricing, or messaging someone new. Your data stays yours. It's never shared with other clients."],
 ['trial', "Now the trial. Five days. Day one, a quick onboarding call and we connect your files and channels. Day two, your agents do a real task for your business. Days three and four, a daily huddle and summary. Day five, we review it together. There's a usage cap, so no surprise costs, and if you sign before it ends, we cut or waive the setup fee."],
 ['plans', "The plans. Starter is ninety-nine dollars a month: one agent, unlimited text chat, and an hour of voice a week. Team is two hundred and ninety-nine, and it's the popular one: a whole crew of agents with different roles, plus your own file vault and team workspace. Enterprise starts at a thousand a month, with your own private server and private AI models running on it."],
 ['plans', "Every plan includes setup, hosting, updates and support. There's a one-time setup fee of five hundred to fifteen hundred dollars, depending on how many systems we connect, and extra voice hours are agreed with you upfront."],
 ['rollout', "Rollout is step by step, and you see it working before we move on: onboarding, your private space goes live, a first real task, then a daily rhythm of briefs and a weekly numbers report. Grow when you're ready."],
 ['start', "That's the tour. To start your five-day trial, reply to the person who sent you this page, or email support dot super agents at studex dash group dot com. Got a question? Tap Ask live, and talk to me."]
];
let i = -1, on = false, lit = null, tok = 0;

function say(n) {
  if (n >= tour.length) { stop(true); return; }
  i = n; const [sec, line] = tour[i];
  if (lit) lit.classList.remove('lit');
  lit = $(sec); if (lit) { lit.classList.add('lit'); lit.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
  setCap('Studex guide · ' + (i + 1) + ' of ' + tour.length, line);
  const my = ++tok, t0 = Date.now(), min = line.length * 55;
  const go = () => { if (my !== tok || !on) return; setTimeout(() => { if (my === tok && on) say(i + 1); }, Math.max(0, min - (Date.now() - t0))); };
  if (!synth) { go(); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(line); const v = pickVoice(); if (v) u.voice = v; u.rate = 1; u.pitch = 1.05;
  u.onend = u.onerror = go;
  setTimeout(() => synth.speak(u), 60);
}
function start() { closeChat(); on = true; play.hidden = true; pause.hidden = false; next.hidden = false; say(i < 0 || i >= tour.length - 1 ? 0 : i); }
function stop(done) {
  on = false; tok++; if (synth) synth.cancel();
  play.hidden = false; pause.hidden = true; next.hidden = true;
  play.textContent = done ? '↺ Replay' : '▶ Tour';
  if (lit) lit.classList.remove('lit'); if (done) i = -1;
}
play.addEventListener('click', start);
const tourBtn = $('tourBtn'); if (tourBtn) tourBtn.addEventListener('click', start);
pause.addEventListener('click', () => { stop(); play.textContent = '▶ Resume'; });
next.addEventListener('click', () => say(i + 1));


/* Built-in answers: the guide still talks when the model line is down. */
const FAQ = [
 [/start.?mech|\bmechs?\b/i, "StartMech is where your company profile lives inside Studex. Your agents, and any partners you approve, work from that one profile, so they know your business, your products and how you like things done, without you repeating yourself. Want to know what goes into it?"],
 [/studbot|station|studio floor|approval card|task wall/i, "StudBot is your AI company, live. You open one screen and see your studio floor: which agents are online and what each one is doing. When an agent needs your yes, it waits at the approval card. There's a task wall, a goal tracker, and you can simply ask your team what they handled today. Want to see how approvals work?"],
 [/approv|in control|permission|sign.?off/i, "Nothing sensitive happens without you. When an agent wants to send money, change a price, message someone new or ship work, it stops and asks in StudBot. You tap approve, or ask to see the changes first. Which decisions would you want to keep for yourself?"],
 [/global markets|trade floor|trade week|ecosystem|matchmaking|directory/i, "Studex Global Markets is a permanent virtual trade floor for international business. There's a shared ecosystem with a company directory, matchmaking and market intelligence, a private agent workspace for each member, and the Studex Super Agents working for you around the clock. It launched at SA-Russia Trade Week in Johannesburg in June 2026. Are you trading across borders?"],
 [/super ?agents?|which agents|roles|specialist|what agents/i, "The Studex Super Agents are specialists: strategy, market intelligence, outreach, content, partnerships, deal structuring, analytics and market navigation. They run continuously and learn your business as they go. Which of those would help you most right now?"],
 [/design|video|image|content|studio|creative|marketing/i, "Designs, images and videos are made in the Studex Studio, a private studio on Studex hardware. Finished work comes to you in StudBot for approval before anything goes out, like a weekly recap video of what your agents did. What would you want made first?"],
 [/partner|integrat|revenue share|pilot|resell/i, "There are three common ways to work together: a pilot project, connecting your systems to Studex, or a revenue-share arrangement. The terms are agreed with your Studex host. Which fits you best?"],
 [/what is studex|who (are|is) (you|studex)|about studex|how (does )?(studex|it) work/i, "Studex builds agent-powered businesses. We give your company a private team of AI agents with lasting business memory, approvals for anything sensitive, and a live view of it all in StudBot. We set it up, host it and run it. Want the ninety-second tour?"],
 [/fx|stablecoin|payments?|fintech|remit|compliance|kyc/i, "For a payments or FX business, agents can take repeatable work like customer questions, onboarding follow-ups, partner outreach, market updates and reporting, while anything touching money or customer data waits for your approval. Teams that handle sensitive data often start on Team and move to Enterprise for a dedicated private server. What eats most of your team's time today?"],
 [/enterprise|own server|private server|dedicated|regulat|compliance/i, "Enterprise starts at a thousand dollars a month. You get a dedicated private server, private AI models running on it, and custom integrations, plus everything in Team. It suits regulated or high-volume businesses. Is data control a big deal for you?"],
 [/team plan|\bteam\b|crew|popular|299/i, "Team is two hundred and ninety-nine dollars a month and it's the popular one. You get a crew of agents with different roles, your own file vault and shared drive, and a team workspace, plus everything in Starter. How many people are on your team?"],
 [/starter|cheap|smallest|99\b|solo|just me/i, "Starter is ninety-nine dollars a month: one agent, unlimited text chat, an hour of voice a week, memory, a workspace and the morning brief. Great for one person or a small shop. Want to try it free for five days?"],
 [/setup|fee|one.?time|onboarding cost/i, "There's a one-time setup fee of five hundred to fifteen hundred dollars, depending on how many systems we connect. Sign during your trial and we cut it or waive it. Shall I explain the trial?"],
 [/trial|free|try|test it|5.?day|five.?day/i, "The trial is five days. Day one is an onboarding call where we connect your files and channels. Day two your agents do a real task. Days three and four bring a daily huddle and summary, and day five we review together. It has a usage cap, so no surprise costs. Ready to start?"],
 [/price|cost|how much|plan|pricing|pay/i, "There are three plans. Starter is ninety-nine dollars a month, Team is two hundred and ninety-nine, and Enterprise starts at a thousand. Each one includes setup, hosting, updates and support. Which sounds closest to your business?"],
 [/data|privacy|private|secure|safe|share/i, "Your data stays yours. Everything runs in your own private space and is never shared with other clients. The agents also ask before anything sensitive, like money, pricing or messaging someone new. What kind of data would they handle?"],
 [/voice|phone|call|whatsapp|text|chat/i, "Your customers can reach the agents by text or by phone, and anything tricky goes straight to your team. Which channels do your customers use most?"],
 [/brief|morning|report|summary/i, "Every morning you get a short brief: what's due, what's at risk, what needs your approval, and one number to watch. There's also a weekly numbers report. What number would you want to watch?"],
 [/what (do|does|will) (i|you|it)|what.*get|features|do for me|how.*work|explain/i, "You get a private team of AI agents that learn your business, answer your customers by text and voice, brief you every morning and ask before anything sensitive. We set it all up and run it for you. Want to hear about the plans or the trial?"],
 [/start|sign up|begin|book|contact|email|next step|interested/i, "Easy. Reply to the person who sent you this page, or email support dot super agents at studex dash group dot com. We'll book your onboarding call and start your five-day trial."],
 [/human|real person|are you (an )?ai|robot|bot/i, "I'm an AI guide, no existential crisis included. A real person follows up on every request. What would you like to know?"],
 [/^(hi|hey|hello|yo|good (morning|afternoon|evening))\b/i, "Hey! Ask me about the plans, the five-day trial or what the agents can do for your business."]
];
function localAnswer(q) {
  for (const [re, a] of FAQ) if (re.test(q)) return a;
  return "Good question. The team will cover that on your onboarding call. Meanwhile I can tell you about the plans, the five-day trial, or what the agents do. Which one?";
}

/* ---------- Live voice chat ---------- */
const chat = $('chat'), log = $('log'), q = $('q'), mic = $('mic'), live = $('live');
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const history = [];
let busy = false, rec = null, listening = false, greeted = false;

function add(cls, text) {
  const p = document.createElement('p'); p.className = cls; p.textContent = text;
  log.append(p); log.scrollTop = log.scrollHeight; return p;
}
function speak(text, then) {
  if (!synth) { then && then(); return; }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text); const v = pickVoice(); if (v) u.voice = v; u.rate = 1; u.pitch = 1.05;
  u.onend = u.onerror = () => then && then();
  setTimeout(() => synth.speak(u), 60);
}
function openChat() {
  stop(); chat.hidden = false; live.setAttribute('aria-expanded', 'true'); live.textContent = '✕ Close';
  if (!greeted) {
    greeted = true;
    const hi = "Hey" + (window.STUDEX_FOR ? " " + window.STUDEX_FOR.name : "") + ", I'm the Studex guide. Ask me anything about the plans, the 5-day trial or what the agents do. Tap the mic and talk, or type.";
    add('g', hi); history.push({ role: 'assistant', content: hi }); speak(hi);
    if (!SR) add('s', 'Voice input works in Chrome, Edge and Safari. Here you can type.');
  }
  setCap('Studex guide · live', 'Tap 🎙 and speak, or type your question.');
  if (!SR) q.focus();
}
function closeChat() {
  if (chat.hidden) return;
  chat.hidden = true; live.setAttribute('aria-expanded', 'false'); live.textContent = '🎙 Ask live';
  if (rec && listening) rec.abort(); if (synth) synth.cancel();
}
live.addEventListener('click', () => chat.hidden ? openChat() : closeChat());

async function ask(text) {
  text = text.trim().slice(0, 500);
  if (!text || busy) return;
  busy = true; add('u', text); history.push({ role: 'user', content: text });
  const wait = add('s', 'Thinking…');
  let reply;
  try {
    const r = await fetch('/api/guide', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history.slice(-10) }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.reply) reply = j.reply;
    else if (r.status === 429) reply = "You're quicker than my circuits. Give me a minute, then ask again.";
    else reply = localAnswer(text);
  } catch { reply = localAnswer(text); }
  wait.remove();
  add('g', reply); history.push({ role: 'assistant', content: reply });
  busy = false;
  speak(reply);
}
$('ask').addEventListener('submit', e => { e.preventDefault(); const t = q.value; q.value = ''; ask(t); });

if (SR) {
  rec = new SR(); rec.lang = navigator.language && /^en/i.test(navigator.language) ? navigator.language : 'en-US';
  rec.interimResults = true; rec.continuous = false;
  let heard = '';
  rec.onstart = () => { listening = true; heard = ''; mic.classList.add('on'); setCap('Studex guide · listening', 'Go ahead, I\u2019m listening…'); };
  rec.onresult = e => { heard = Array.from(e.results).map(r => r[0].transcript).join(' '); q.value = heard; };
  rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') add('s', 'Microphone is blocked. Allow it in your browser, or type instead.'); };
  rec.onend = () => { listening = false; mic.classList.remove('on'); q.value = ''; if (heard.trim()) ask(heard); else setCap('Studex guide · live', 'Tap 🎙 and speak, or type your question.'); };
  mic.addEventListener('click', () => {
    if (listening) { rec.stop(); return; }
    if (synth) synth.cancel();
    try { rec.start(); } catch (e) { /* already started */ }
  });
} else {
  mic.hidden = true;
}
}
