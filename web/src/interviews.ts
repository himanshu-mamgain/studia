import { URLS } from './plan.ts'

// The Interviews page (/interviews): what each round of a product-company interview is, how it
// is scored, how to prepare for it in Structura, DSA Atlas and Schemata, and the usual mistakes.
// Written for Studia in Simple English.

interface Round {
  id: string
  name: string
  /** How long it usually takes and who runs it. */
  shape: string
  what: string
  scored: string[]
  prepare: { text: string; app?: 'structura' | 'dsa-atlas' | 'schemata'; url?: string }[]
  mistakes: string[]
}

export const ROUNDS: Round[] = [
  {
    id: 'online-assessment',
    name: 'Online assessment',
    shape: '60 to 90 minutes, alone, on a coding website',
    what: 'Two or three coding problems, often an easy one and a medium or hard one. Hidden tests run your code and give a score. Many companies use it to cut a long list of applicants down to a short one.',
    scored: ['How many hidden tests pass', 'Whether your code runs fast enough on big inputs', 'Sometimes a short multiple-choice section on basics'],
    prepare: [
      { text: 'Solve your checklist problems against a timer: 20 minutes for an easy, 35 for a medium', app: 'dsa-atlas', url: `${URLS['dsa-atlas']}/?page=checklist` },
      { text: 'Before you submit, test an empty input, one element, and the largest input the problem allows' },
    ],
    mistakes: ['Spending 40 minutes on one problem and leaving the other blank', 'Ignoring the input limits, so an O(n²) answer times out on hidden tests'],
  },
  {
    id: 'coding',
    name: 'DSA (coding) round',
    shape: '45 to 60 minutes, with an engineer, sharing a screen or an online editor',
    what: 'One or two problems, solved while you talk. The interviewer cares as much about how you think as about the final code.',
    scored: ['Asking clarifying questions before coding', 'A working brute force, then a better approach, with time and space complexity', 'Clean code that you dry-run with an example', 'Testing edge cases without being asked'],
    prepare: [
      { text: 'For every checklist problem: say the brute force aloud, then the optimal one, then code it', app: 'dsa-atlas', url: `${URLS['dsa-atlas']}/?page=checklist` },
      { text: 'Revise the problems DSA Atlas says are due: solving them again without notes is what makes patterns stick', app: 'dsa-atlas', url: `${URLS['dsa-atlas']}/?page=revise` },
      { text: 'Use the order: clarify → examples → brute force → optimise → code → dry run → edge cases' },
    ],
    mistakes: ['Coding in silence for 15 minutes', 'Jumping to an optimal idea you can\'t explain or finish', 'Not knowing the complexity of your own code'],
  },
  {
    id: 'machine-coding',
    name: 'Machine coding (low-level design)',
    shape: '60 to 120 minutes, building a small working program',
    what: 'You build something like a parking lot, an expense splitter or an in-memory rate limiter, in a language you choose. It has to run. Then you walk the interviewer through it and they ask for a change.',
    scored: ['A working program with the main features', 'Classes and modules with clear jobs, and names that read well', 'How easily your code takes the change they ask for', 'Handling bad input'],
    prepare: [
      { text: 'Build two or three small systems end to end at home, in 90 minutes each, with a timer' },
      { text: 'Learn the designs behind them, such as the rate limiter and the job scheduler', app: 'structura', url: `${URLS.structura}/topic/rate-limiter/?read` },
    ],
    mistakes: ['Designing for an hour and running out of time to make it work', 'One giant class that does everything'],
  },
  {
    id: 'system-design',
    name: 'System design (high-level design)',
    shape: '45 to 60 minutes, on a whiteboard or a drawing tool',
    what: 'An open question such as "Design a URL shortener" or "Design WhatsApp". You lead: requirements, numbers, boxes and arrows, data, then how it scales and fails.',
    scored: ['Asking for requirements and scale before drawing', 'Rough numbers: requests a second, storage', 'A clear design with the data model', 'Trade-offs: why this database, this cache, this queue', 'What happens when something fails'],
    prepare: [
      { text: 'Follow the roadmap one topic a day, and do each topic\'s walkthrough and lesson', app: 'structura', url: `${URLS.structura}/?page=roadmap` },
      { text: 'Once a week, design one system on paper in 45 minutes, then compare with the topic' },
      { text: 'Answer the Interview Q&As at the end of each deep note out loud' },
    ],
    mistakes: ['Drawing boxes before asking what the system must do', 'Naming technologies (Kafka, Redis) without saying why', 'Never mentioning failures or limits'],
  },
  {
    id: 'databases',
    name: 'Databases and SQL',
    shape: 'Often 20 to 40 minutes inside another round, sometimes its own round',
    what: 'Write SQL on a schema they give you, and explain indexes, transactions and how you\'d model some data.',
    scored: ['Correct queries: joins, GROUP BY, window functions, CASE WHEN', 'Knowing why a query is slow and which index fixes it', 'Transactions and isolation in plain words'],
    prepare: [
      { text: 'Do the Schemata lessons in order, and every practice question in them', app: 'schemata', url: URLS.schemata },
    ],
    mistakes: ['Forgetting NULL rules (= NULL is never true)', 'Saying "add an index" without saying which columns, in which order'],
  },
  {
    id: 'ai',
    name: 'AI and LLM round',
    shape: 'Newer, at companies building with AI: 45 to 60 minutes',
    what: 'Questions on how agents, tool calling and RAG (retrieval-augmented generation) work, and a small design such as "an agent that handles refunds safely".',
    scored: ['Knowing what the model does and what your code must do', 'Safety: permissions, approvals, prompt injection', 'Cost and evaluation, not only "it works in a demo"'],
    prepare: [
      { text: 'Read the AI track: tool calling, agents, LangChain, LangGraph, RAG', app: 'structura', url: `${URLS.structura}/?page=roadmap&area=ai` },
      { text: 'Answer the 16 agentic AI interview questions', app: 'structura', url: `${URLS.structura}/?page=prep#agentic` },
    ],
    mistakes: ['Saying "the LLM calls the API"', 'No plan for what happens when the model is wrong'],
  },
  {
    id: 'project',
    name: 'Project deep-dive (hiring manager)',
    shape: '30 to 60 minutes, usually with your future manager',
    what: 'They pick something from your CV and keep asking "why?" and "what happened next?" until they reach what you actually did.',
    scored: ['What you personally built and decided', 'Numbers: users, requests, time saved, bugs fixed', 'Trade-offs you made and what you\'d change now'],
    prepare: [
      { text: 'Pick your two best projects. For each, write: the problem, your part, one hard decision, one number, what you learnt' },
      { text: 'Draw each project\'s architecture the way Structura draws topics, and explain it in 2 minutes' },
    ],
    mistakes: ['Saying "we" for everything, so they can\'t tell what you did', 'No numbers at all'],
  },
  {
    id: 'behavioural',
    name: 'HR and behavioural',
    shape: '30 to 45 minutes, with HR or a senior person',
    what: 'Questions like "Tell me about a conflict with a teammate" or "Why are you leaving?". They check how you work with people.',
    scored: ['Clear stories in the STAR order: situation, task, action, result', 'Owning mistakes', 'A reason for moving that is about growth, not about running away'],
    prepare: [
      { text: 'Write 6 short stories: a conflict, a failure, a tight deadline, a time you led, a time you learnt fast, your proudest work' },
      { text: 'Say each one aloud in under 2 minutes' },
    ],
    mistakes: ['Criticising your current company', 'Stories with no result at the end'],
  },
]

const STEPS = [
  ['Apply or get referred', 'A referral from someone inside is the fastest way to be noticed.'],
  ['Recruiter call', '15 to 30 minutes: your experience, notice period and what you want.'],
  ['Online assessment', 'Some companies; the cut before the real interviews.'],
  ['Technical rounds', 'Usually 2 to 4: coding, machine coding or system design, often a SQL or AI part.'],
  ['Manager and HR', 'Your projects, how you work with people, and why this move.'],
  ['Offer', 'Read it fully, ask questions, and get everything in writing before you resign.'],
]

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const APP_LABEL = { structura: 'Structura', 'dsa-atlas': 'DSA Atlas', schemata: 'Schemata' } as const

export function renderInterviews(): string {
  return `
    <section class="hero">
      <h1>Interviews, round by round</h1>
      <p class="muted">What each round of a product-company interview is, what they score, and how to get ready for it with your three apps.</p>
      <p class="row"><a class="btn" href="/today">Today's plan</a><a class="btn" href="/why">Why you're doing this</a></p>
    </section>
    <section class="card iv-steps">
      <h2>How it usually goes</h2>
      <p class="muted">From first call to offer often takes 2 to 6 weeks.</p>
      <ol>${STEPS.map(([t, d]) => `<li><strong>${esc(t)}</strong><span class="muted">${esc(d)}</span></li>`).join('')}</ol>
    </section>
    <nav class="iv-jump" aria-label="Rounds">${ROUNDS.map((r) => `<a href="#${r.id}" class="chip">${esc(r.name)}</a>`).join('')}</nav>
    ${ROUNDS.map(
      (r, i) => `
    <section class="card iv-round" id="${r.id}">
      <p class="eyebrow">Round ${i + 1}</p>
      <h2>${esc(r.name)}</h2>
      <p class="iv-shape">${esc(r.shape)}</p>
      <p>${esc(r.what)}</p>
      <h3>What they score</h3>
      <ul>${r.scored.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      <h3>How to prepare</h3>
      <ul class="iv-prep">${r.prepare
        .map((p) => `<li>${p.url ? `<a href="${esc(p.url)}">${esc(p.text)}</a>` : esc(p.text)}${p.app ? ` <span class="chip">${APP_LABEL[p.app]}</span>` : ''}</li>`)
        .join('')}</ul>
      <h3>Weak answers</h3>
      <ul class="iv-miss">${r.mistakes.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
    </section>`,
    ).join('')}`
}
