// StepLens user interface. Plain DOM, no framework, no network at runtime.
import { analyzeWorking, checkAnswer } from '../core/checker.js';
import { MISCONCEPTIONS } from '../core/misconceptions.js';
import { TOPICS, detectTopic, topicName } from '../core/topics.js';
import {
  loadProfile,
  saveProfile,
  addSession,
  addFollowUp,
  clearProgress,
  summarize,
  streakDays,
} from '../core/storage.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const state = {
  profile: loadProfile(),
  tab: 'check',
  current: null, // { result, session, topic, detected }
  activeClass: null,
  bench: null,
  benchRunning: false,
};

const EXAMPLES = [
  { label: 'Sign error', text: '5x - 7 = 18\n5x = 18 - 7\n5x = 11\nx = 2.2' },
  { label: 'All correct', text: '2x + 3 = 11\n2x = 11 - 3\n2x = 8\nx = 4' },
  { label: 'Brackets', text: '3(x + 4) - 2x\n3x + 4 - 2x\nx + 4' },
  { label: 'Fractions', text: '1/2 + 1/3\n2/5' },
  { label: 'Percentage', text: 'Discount = 20% of 800\n= 20/100 × 800\n= 160\nFinal price = 800 - 160\n= 640' },
  { label: 'BODMAS', text: '2 + 3 × 4\n20' },
  { label: 'Triangle area', text: 'Area of triangle = 1/2 × 8 × 5\n= 8 × 5\n= 40' },
];

const TOPIC_TIPS = {
  'linear-equations':
    'Reteach balance: do the same operation on both sides, and flip the sign of a term when it crosses the equals sign. Use two worked examples, then five minutes of paired practice.',
  'simplifying-expressions':
    'Reteach like terms and brackets: multiply every term inside a bracket, and remember that a minus in front flips both signs. Use algebra tiles for one example.',
  fractions:
    'Reteach common denominators: rewrite both fractions with the LCM first, then scale each numerator by the same factor.',
  percentages:
    'Reteach percent as "out of 100" and percentage change as change divided by the ORIGINAL amount, times 100.',
  'ratio-proportion':
    'Reteach equivalent ratios: multiply or divide both parts by the same number. Adding or subtracting changes the ratio.',
  bodmas: 'Reteach BODMAS order: brackets, powers, then × and ÷ from left to right, then + and − from left to right.',
  'number work': 'Do a short fluency drill on number facts and ask students to check each calculation twice.',
  general: 'Recheck the step together on the board and ask the student to explain each move.',
};

// ------------------------------------------------------------------ tabs
function setTab(tab) {
  if (!['check', 'dashboard', 'teacher', 'about'].includes(tab)) tab = 'check';
  state.tab = tab;
  $$('.tab').forEach((b) => {
    if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  $$('.view').forEach((v) => (v.hidden = v.id !== 'view-' + tab));
  if (tab === 'dashboard') renderDashboard();
  if (tab === 'teacher') renderTeacher();
  if (tab === 'about') renderAbout();
  if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab);
  window.scrollTo({ top: 0 });
}

// ------------------------------------------------------------------ check tab
function renderTopicOptions() {
  const sel = $('#topic');
  sel.innerHTML =
    '<option value="auto">Detect the topic for me</option>' +
    TOPICS.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join('');
}

function renderExampleChips() {
  const box = $('#examples');
  box.innerHTML =
    '<span class="small muted" style="align-self:center">Try:</span>' +
    EXAMPLES.map((e, i) => `<button type="button" class="chip" data-ex="${i}">${esc(e.label)}</button>`).join('');
}

function pickTopic(selected, text) {
  if (selected && selected !== 'auto') return { topic: selected, detected: false };
  return { topic: detectTopic(text) ?? 'bodmas', detected: true };
}

function runCheck() {
  const text = $('#working').value;
  const topicSel = $('#topic').value;
  const result = analyzeWorking(text);
  if (result.empty) {
    $('#result').innerHTML = `<div class="result-card"><p class="note" role="status">${esc(result.message)}</p></div>`;
    return;
  }
  const pick = pickTopic(topicSel, text);
  state.current = { result, topic: pick.topic, detected: pick.detected, checkedAt: Date.now() };
  if (!result.unreadable) {
    const session = addSession(state.profile, {
      topic: pick.topic,
      ok: result.ok,
      firstWrong: result.firstWrong,
      totalSteps: result.totalSteps,
      misconceptionId: result.ok ? null : result.misconceptionId,
    });
    state.current.session = session;
    state.current.answered = false;
  }
  renderResult();
  if (window.innerWidth < 920) $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderResult() {
  const box = $('#result');
  const cur = state.current;
  if (!cur) {
    box.innerHTML = '';
    return;
  }
  const { result, topic, detected } = cur;
  // click handling for [data-goto] / [data-focus] is bound once in initApp()
  const topicLabel = topicName(topic);

  if (result.unreadable) {
    box.innerHTML = `
      <div class="result-card bad" data-testid="result-bad">
        <div class="verdict">
          <div class="verdict-icon" aria-hidden="true">!</div>
          <div>
            <h2>Line ${result.firstWrong} could not be read</h2>
            <p class="muted small">${esc(result.message || '')}</p>
          </div>
        </div>
        <p class="note">StepLens reads numbers, letters (variables), <code>+ - × ÷ ^ ( )</code>, <code>%</code> and the word <code>of</code>.
        Check that line for a missing number, bracket or operator, then check again.</p>
      </div>`;
    return;
  }

  const rawLines = $('#working').value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

  if (result.ok) {
    const steps = rawLines
      .map(
        (l, i) => `<li class="good"><span class="n">${i + 1}</span><span class="mark" aria-hidden="true">✓</span><span>${esc(l)}</span></li>`,
      )
      .join('');
    box.innerHTML = `
      <div class="result-card ok" data-testid="result-ok">
        <div class="verdict">
          <div class="verdict-icon" aria-hidden="true">✓</div>
          <div>
            <h2>All steps correct</h2>
            <p class="muted small">Every one of the ${result.totalSteps} steps follows from the line before it. Topic: ${esc(topicLabel)}${detected ? ' (detected)' : ''}.</p>
          </div>
        </div>
        <ol class="steps" aria-label="Your steps">${steps}</ol>
        <div class="result-foot">
          <button type="button" class="btn ghost small" data-goto="dashboard">See your dashboard</button>
          <span class="small muted">A harder problem will help more than repeating this one.</span>
        </div>
      </div>`;
    return;
  }

  const m = result.misconception;
  const fw = result.firstWrong;
  const steps = rawLines
    .map((l, i) => {
      const n = i + 1;
      const cls = n < fw ? 'good' : n === fw ? 'wrong' : 'later';
      const mark = n < fw ? '✓' : n === fw ? '✕' : '·';
      const suffix = n === fw ? ' <span class="small" style="font-family:system-ui;color:#b42318">← first wrong step</span>' : '';
      return `<li class="${cls}"><span class="n">${n}</span><span class="mark" aria-hidden="true">${mark}</span><span>${esc(l)}${suffix}</span></li>`;
    })
    .join('');

  box.innerHTML = `
    <div class="result-card bad" data-testid="result-bad">
      <div class="verdict">
        <div class="verdict-icon" aria-hidden="true">✕</div>
        <div>
          <h2 data-testid="verdict">Line ${fw} is the first wrong step</h2>
          <p class="muted small">${fw === 1 ? 'The first problem is on line 1' : fw === 2 ? 'Line 1 is fine. The first problem is on line 2' : `Lines 1–${fw - 1} are fine. The first problem is on line ${fw}`}${result.inLine ? ', inside the line' : ''}. Topic: ${esc(topicLabel)}${detected ? ' (detected)' : ''}.</p>
        </div>
      </div>
      <ol class="steps" aria-label="Your steps">${steps}</ol>
      ${result.note ? `<p class="note">${esc(result.note)}</p>` : ''}
      <div class="diag" data-testid="diagnosis">
        <p class="diag-label">Likely misconception</p>
        <p class="diag-name"><span data-testid="misconception-name">${esc(m.name)}</span><span class="tag">${esc(m.topic)}</span></p>
        <p>${esc(m.explanation)}</p>
        <p><button type="button" class="link-btn" id="hint-toggle" aria-expanded="false">Show a hint</button></p>
        <div class="hint-box" id="hint-box" hidden><strong>Hint:</strong> ${esc(m.hint)}</div>
        <p class="diag-label" style="margin-top:10px">Worked correction</p>
        <ol class="correction">${m.correction.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
      </div>
      <div class="followup" id="followup">
        <p class="diag-label">Quick check: prove you fixed it</p>
        <p class="q" data-testid="followup-question">${esc(m.followUp.question)}</p>
        <div class="followup-row">
          <label class="visually-hidden" for="fu-input">Your answer</label>
          <input id="fu-input" class="input" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer" />
          <button type="button" class="btn primary" id="fu-btn">Check answer</button>
        </div>
        <div id="fu-feedback" class="feedback" role="status" hidden></div>
        <p style="margin-top:8px"><button type="button" class="link-btn" id="fu-hint-toggle" aria-expanded="false">Need a hint?</button></p>
        <div class="hint-box" id="fu-hint" hidden>${esc(m.followUp.hint)}</div>
      </div>
      <div class="result-foot">
        <button type="button" class="btn ghost small" data-focus="working">Edit my working</button>
        <button type="button" class="btn ghost small" data-goto="dashboard">Open dashboard</button>
      </div>
    </div>`;

  const hintToggle = $('#hint-toggle', box);
  hintToggle.addEventListener('click', () => {
    const hb = $('#hint-box', box);
    const open = hb.hidden;
    hb.hidden = !open;
    hintToggle.setAttribute('aria-expanded', String(open));
    hintToggle.textContent = open ? 'Hide the hint' : 'Show a hint';
  });
  const fuHint = $('#fu-hint-toggle', box);
  fuHint.addEventListener('click', () => {
    const hb = $('#fu-hint', box);
    const open = hb.hidden;
    hb.hidden = !open;
    fuHint.setAttribute('aria-expanded', String(open));
    fuHint.textContent = open ? 'Hide the hint' : 'Need a hint?';
  });
  const input = $('#fu-input', box);
  const submit = () => submitFollowUp(input.value, m, cur);
  $('#fu-btn', box).addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  });
}

function submitFollowUp(value, m, cur) {
  const box = $('#result');
  const fb = $('#fu-feedback', box);
  if (!fb) return;
  fb.hidden = false;
  if (!String(value ?? '').trim()) {
    fb.className = 'feedback info';
    fb.textContent = 'Type an answer first.';
    $('#fu-input', box)?.focus();
    return;
  }
  const res = checkAnswer(value, m.followUp.expected);
  if (state.current?.session) addFollowUp(state.profile, state.current.session.id, state.current.result.misconceptionId, res.correct);
  if (res.correct) {
    fb.className = 'feedback good';
    fb.innerHTML = `✓ Correct. Your dashboard now marks "<strong>${esc(m.name)}</strong>" as reviewed. <button type="button" class="link-btn" data-goto="dashboard">Open dashboard</button>`;
    $('#fu-btn', box).disabled = true;
    $('#fu-input', box).disabled = true;
  } else {
    fb.className = 'feedback badfb';
    fb.textContent = '✕ ' + (res.message || 'Not yet. Try again.') + ' Open the hint if you need it.';
    $('#fu-input', box)?.focus();
  }
}

function onDelegatedClick(e) {
  const t = e.target.closest('[data-goto], [data-focus]');
  if (!t) return;
  if (t.dataset.goto) setTab(t.dataset.goto);
  if (t.dataset.focus) {
    const el = document.getElementById(t.dataset.focus);
    el?.focus();
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// ------------------------------------------------------------------ dashboard
function renderDashboard() {
  const box = $('#dash');
  const p = state.profile;
  const sum = summarize(p.sessions, p.followUps);
  const streak = streakDays(p);

  const stats = `
    <div class="stat-grid">
      <div class="stat"><div class="v" data-testid="stat-sessions">${sum.total}</div><div class="k">Sessions checked</div></div>
      <div class="stat"><div class="v" data-testid="stat-correct">${sum.correct}</div><div class="k">All steps correct</div></div>
      <div class="stat"><div class="v" data-testid="stat-streak">${streak}${streak === 1 ? ' day' : ' days'}</div><div class="k">Daily streak</div></div>
      <div class="stat"><div class="v" data-testid="stat-review">${sum.review.length}</div><div class="k">To review</div></div>
    </div>`;

  if (sum.total === 0) {
    box.innerHTML =
      stats +
      `<div class="card"><div class="empty-note">No sessions yet. Go to <button type="button" class="link-btn" data-goto="check">Check</button> and check your first piece of working. Your progress is saved on this device.</div></div>`;
    return;
  }

  // mistakes per topic
  const topicRows = Object.entries(sum.byTopic)
    .filter(([, v]) => v.wrong > 0)
    .sort((a, b) => b[1].wrong - a[1].wrong);
  const maxTopic = Math.max(1, ...topicRows.map(([, v]) => v.wrong));
  const topicBars = topicRows.length
    ? topicRows
        .map(
          ([id, v]) => `
        <div class="bar-row">
          <span>${esc(topicName(id))}</span>
          <div class="bar" role="img" aria-label="${v.wrong} mistakes in ${esc(topicName(id))}"><span style="width:${Math.max(6, Math.round((v.wrong / maxTopic) * 100))}%"></span></div>
          <span class="cnt">${v.wrong}</span>
        </div>`,
        )
        .join('')
    : '<div class="empty-note">No mistakes yet. Every session so far was correct.</div>';

  // misconceptions
  const misRows = Object.entries(sum.byMis).sort((a, b) => b[1].count - a[1].count);
  const maxMis = Math.max(1, ...misRows.map(([, v]) => v.count));
  const misHtml = misRows.length
    ? misRows
        .map(
          ([id, v]) => `
        <div class="bar-row">
          <span>${esc(MISCONCEPTIONS[id]?.name ?? id)}</span>
          <div class="bar" role="img" aria-label="${v.count} times: ${esc(MISCONCEPTIONS[id]?.name ?? id)}"><span style="width:${Math.max(6, Math.round((v.count / maxMis) * 100))}%"></span></div>
          <span class="cnt">${v.count}</span>
        </div>`,
        )
        .join('')
    : '<div class="empty-note">No misconceptions found yet.</div>';

  // review list
  const reviewHtml = sum.review.length
    ? `<ul class="review-list" data-testid="review-list">${sum.review
        .map(
          (r) => `
        <li class="review-item">
          <div>
            <div class="name">${esc(MISCONCEPTIONS[r.id]?.name ?? r.id)}</div>
            <div class="small muted">Missed ${r.count} ${r.count === 1 ? 'time' : 'times'} · ${esc(topicName(r.topic))} · not fixed yet</div>
          </div>
          <button type="button" class="btn primary small" data-practice="${esc(r.id)}">Practise now</button>
        </li>`,
        )
        .join('')}</ul>`
    : '<div class="empty-note">Nothing to review. Every mistake has a correct follow-up, or you have no mistakes yet.</div>';

  const shareCard = `
    <div class="card" data-testid="share-card">
      <h2>Share with your teacher</h2>
      <p class="muted small">Teachers have no server. Copy this summary as JSON and send it to your teacher any way you like (chat, email, or show your phone). It contains only topic names, which step was wrong and the misconception name. It does not contain your working text.</p>
      <div class="followup-row">
        <label class="visually-hidden" for="share-name">Your name</label>
        <input id="share-name" class="input" type="text" placeholder="Your name (for your teacher)" maxlength="40" autocomplete="off" />
        <button type="button" class="btn ghost" id="share-show">Show my summary</button>
      </div>
      <div id="share-out" hidden style="margin-top:8px">
        <label class="visually-hidden" for="share-json">Your summary JSON</label>
        <textarea id="share-json" class="area" rows="7" readonly spellcheck="false"></textarea>
        <button type="button" class="btn primary small" id="share-copy" style="margin-top:6px">Copy JSON</button>
        <span id="share-msg" class="small muted" role="status"></span>
      </div>
    </div>`;

  box.innerHTML =
    stats +
    `<div class="card"><h2>Mistakes per topic</h2><p class="muted small">Where the first wrong step appeared.</p><div class="bars">${topicBars}</div></div>
     <div class="card"><h2>Most common misconceptions</h2><p class="muted small">Named from the first wrong step of each session.</p><div class="bars">${misHtml}</div></div>
     <div class="card"><h2>Review these</h2><p class="muted small">A misconception leaves this list when you answer its quick check correctly.</p>${reviewHtml}</div>` +
    shareCard;
  $$('[data-practice]', box).forEach((b) => b.addEventListener('click', () => openPractice(b.dataset.practice)));
  $('#share-show', box)?.addEventListener('click', () => {
    const name = $('#share-name', box).value.trim() || 'Student';
    const payload = {
      name,
      sessions: state.profile.sessions.map((s) => ({
        date: s.date,
        topic: s.topic,
        ok: s.ok,
        firstWrong: s.firstWrong,
        totalSteps: s.totalSteps,
        misconceptionId: s.misconceptionId,
      })),
    };
    $('#share-json', box).value = JSON.stringify(payload, null, 2);
    $('#share-out', box).hidden = false;
  });
  $('#share-copy', box)?.addEventListener('click', async () => {
    const ta = $('#share-json', box);
    const msg = $('#share-msg', box);
    ta.select();
    try {
      await navigator.clipboard.writeText(ta.value);
      msg.textContent = 'Copied.';
    } catch {
      try {
        document.execCommand('copy');
        msg.textContent = 'Copied.';
      } catch {
        msg.textContent = 'Select the text above and copy it.';
      }
    }
  });
}

function openPractice(id) {
  const m = MISCONCEPTIONS[id];
  if (!m) return;
  const root = $('#modal-root');
  root.innerHTML = `
    <div class="modal-back" data-close="1">
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="practice-title">
        <h2 id="practice-title">${esc(m.name)}</h2>
        <p class="muted small">${esc(m.topic)}</p>
        <p>${esc(m.explanation)}</p>
        <p class="diag-label">Worked correction</p>
        <ol class="correction">${m.correction.map((c) => `<li>${esc(c)}</li>`).join('')}</ol>
        <div class="followup">
          <p class="q">${esc(m.followUp.question)}</p>
          <div class="followup-row">
            <label class="visually-hidden" for="modal-input">Your answer</label>
            <input id="modal-input" class="input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer" />
            <button type="button" class="btn primary" id="modal-btn">Check answer</button>
          </div>
          <div id="modal-fb" class="feedback" role="status" hidden></div>
          <p style="margin-top:8px"><button type="button" class="link-btn" id="modal-hint-btn" aria-expanded="false">Need a hint?</button></p>
          <div class="hint-box" id="modal-hint" hidden>${esc(m.followUp.hint)}</div>
        </div>
        <div class="result-foot"><button type="button" class="btn ghost small" id="modal-close">Close</button></div>
      </div>
    </div>`;
  const close = () => {
    root.innerHTML = '';
    renderDashboard();
  };
  $('#modal-close', root).addEventListener('click', close);
  $('.modal-back', root).addEventListener('click', (e) => {
    if (e.target.dataset.close) close();
  });
  document.addEventListener('keydown', function onEsc(e) {
    if (e.key === 'Escape') {
      document.removeEventListener('keydown', onEsc);
      close();
    }
  });
  $('#modal-hint-btn', root).addEventListener('click', () => {
    const hb = $('#modal-hint', root);
    hb.hidden = !hb.hidden;
  });
  const input = $('#modal-input', root);
  const fb = $('#modal-fb', root);
  const submit = () => {
    fb.hidden = false;
    const res = checkAnswer(input.value, m.followUp.expected);
    addFollowUp(state.profile, null, id, res.correct);
    if (res.correct) {
      fb.className = 'feedback good';
      fb.textContent = '✓ Correct. Marked as reviewed.';
      input.disabled = true;
      $('#modal-btn', root).disabled = true;
    } else {
      fb.className = 'feedback badfb';
      fb.textContent = '✕ ' + (res.message || 'Not yet. Try again.');
      input.focus();
    }
  };
  $('#modal-btn', root).addEventListener('click', submit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  });
  input.focus();
}

// ------------------------------------------------------------------ teacher tab
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function newClassCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return 'SL-' + s;
}

const SAMPLE_STUDENTS = [
  {
    name: 'Asha',
    sessions: [
      { topic: 'linear-equations', ok: false, misconceptionId: 'sign_error_move' },
      { topic: 'linear-equations', ok: false, misconceptionId: 'sign_error_move' },
      { topic: 'fractions', ok: false, misconceptionId: 'fraction_add_denominators' },
      { topic: 'bodmas', ok: true },
    ],
  },
  {
    name: 'Bilal',
    sessions: [
      { topic: 'linear-equations', ok: false, misconceptionId: 'sign_error_move' },
      { topic: 'simplifying-expressions', ok: false, misconceptionId: 'distribute_negative' },
      { topic: 'area-perimeter', ok: true },
    ],
  },
  {
    name: 'Chitra',
    sessions: [
      { topic: 'fractions', ok: false, misconceptionId: 'fraction_add_denominators' },
      { topic: 'fractions', ok: false, misconceptionId: 'fraction_forgot_scale' },
      { topic: 'percentages', ok: true },
    ],
  },
  {
    name: 'Dev',
    sessions: [
      { topic: 'bodmas', ok: false, misconceptionId: 'bodmas_left_to_right' },
      { topic: 'percentages', ok: false, misconceptionId: 'percent_wrong_base' },
      { topic: 'linear-equations', ok: true },
    ],
  },
  {
    name: 'Esha',
    sessions: [
      { topic: 'linear-equations', ok: false, misconceptionId: 'sign_error_move' },
      { topic: 'bodmas', ok: false, misconceptionId: 'bodmas_left_to_right' },
      { topic: 'ratio-proportion', ok: false, misconceptionId: 'ratio_added_parts' },
    ],
  },
  {
    name: 'Farid',
    sessions: [
      { topic: 'fractions', ok: false, misconceptionId: 'fraction_add_denominators' },
      { topic: 'percentages', ok: false, misconceptionId: 'percent_wrong_base' },
      { topic: 'area-perimeter', ok: true },
      { topic: 'area-perimeter', ok: false, misconceptionId: 'area_forgot_half' },
    ],
  },
];

function activeClass() {
  return state.profile.classes.find((c) => c.code === state.activeClass) ?? null;
}

function validateStudents(data) {
  const list = Array.isArray(data) ? data : [data];
  const out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') throw new Error('Each student must be an object with a name and sessions.');
    const name = String(raw.name ?? '').trim();
    if (!name) throw new Error('A student is missing "name".');
    const sessions = Array.isArray(raw.sessions) ? raw.sessions : [];
    out.push({
      name,
      importedAt: new Date().toISOString(),
      sessions: sessions.map((s) => ({
        date: s.date || new Date().toISOString(),
        topic: String(s.topic ?? ''),
        ok: !!s.ok,
        firstWrong: s.firstWrong ?? null,
        totalSteps: s.totalSteps ?? 0,
        misconceptionId: s.ok ? null : (s.misconceptionId ?? null),
      })),
    });
  }
  return out;
}

function addStudentsToClass(cls, students) {
  for (const st of students) {
    const existing = cls.students.find((x) => x.name.toLowerCase() === st.name.toLowerCase());
    if (existing) {
      existing.sessions.push(...st.sessions);
      existing.importedAt = st.importedAt;
    } else {
      cls.students.push(st);
    }
  }
  saveProfile(state.profile);
}

function classSummary(cls) {
  const mis = {};
  const topicCount = {};
  let totalSessions = 0;
  let wrong = 0;
  const perStudent = [];
  for (const st of cls.students) {
    const s = summarize(st.sessions, []);
    totalSessions += s.total;
    wrong += s.wrong;
    for (const [id, v] of Object.entries(s.byMis)) {
      mis[id] ??= { count: 0, students: new Set() };
      mis[id].count += v.count;
      mis[id].students.add(st.name);
      mis[id].topic = v.topic;
    }
    for (const [t, v] of Object.entries(s.byTopic)) topicCount[t] = (topicCount[t] ?? 0) + v.total;
    const top = Object.entries(s.byMis).sort((a, b) => b[1].count - a[1].count)[0];
    perStudent.push({
      name: st.name,
      sessions: s.total,
      wrong: s.wrong,
      top: top ? { id: top[0], count: top[1].count } : null,
    });
  }
  const topMis = Object.entries(mis)
    .map(([id, v]) => ({ id, count: v.count, students: v.students.size, topic: v.topic }))
    .sort((a, b) => b.count - a.count || b.students - a.students);
  return { totalSessions, wrong, topMis, perStudent, topicCount };
}

function renderTeacher() {
  const box = $('#teacher');
  const classes = state.profile.classes;
  if (!state.activeClass || !activeClass()) state.activeClass = classes[0]?.code ?? null;
  const cls = activeClass();

  const createCard = `
    <div class="card">
      <h2>1. Create a class</h2>
      <p class="muted small">StepLens has no server. A class code is just a label for this device's local data.</p>
      <div class="followup-row">
        <label class="visually-hidden" for="class-name">Class name</label>
        <input id="class-name" class="input" type="text" placeholder="For example: Class 8B" maxlength="40" />
        <button type="button" class="btn primary" id="class-create">Create class code</button>
      </div>
      <div id="class-msg" class="feedback info" role="status" hidden></div>
    </div>`;

  const classesCard = `
    <div class="card">
      <h2>Your classes</h2>
      ${
        classes.length
          ? `<div class="stack" style="gap:8px">${classes
              .map(
                (c) => `
          <div class="class-item ${c.code === state.activeClass ? 'active' : ''}">
            <div><span class="code-pill">${esc(c.code)}</span> <strong>${esc(c.name)}</strong>
              <div class="small muted">${c.students.length} ${c.students.length === 1 ? 'student' : 'students'}</div></div>
            <button type="button" class="btn ghost small" data-open-class="${esc(c.code)}">${c.code === state.activeClass ? 'Open' : 'View'}</button>
          </div>`,
              )
              .join('')}</div>`
          : '<div class="empty-note">No class yet. Create one to see the class view.</div>'
      }
    </div>`;

  let detail = '';
  if (cls) {
    const sum = classSummary(cls);
    const topHtml = sum.topMis.length
      ? `<table class="tbl" data-testid="class-misconceptions">
          <thead><tr><th>Misconception</th><th>Topic</th><th class="num">Times</th><th class="num">Students</th></tr></thead>
          <tbody>${sum.topMis
            .map(
              (m) => `<tr><td><strong>${esc(MISCONCEPTIONS[m.id]?.name ?? m.id)}</strong></td><td>${esc(topicName(m.topic))}</td><td class="num">${m.count}</td><td class="num">${m.students}</td></tr>`,
            )
            .join('')}</tbody></table>`
      : '<div class="empty-note">No misconceptions in the imported sessions yet.</div>';

    const lessons = sum.topMis
      .slice(0, 3)
      .map((m, i) => {
        const mis = MISCONCEPTIONS[m.id];
        const key = mis?.topic ?? 'general';
        const tip = TOPIC_TIPS[key] ?? TOPIC_TIPS.general;
        return `<div class="suggest" data-testid="suggested-lesson"><strong>Next lesson ${i + 1}: ${esc(mis?.name ?? m.id)}</strong><br />${esc(tip)} <span class="small muted">(${m.count} ${m.count === 1 ? 'answer' : 'answers'} from ${m.students} ${m.students === 1 ? 'student' : 'students'})</span></div>`;
      })
      .join('');

    const studentRows = sum.perStudent
      .map(
        (s) => `<tr><td>${esc(s.name)}</td><td class="num">${s.sessions}</td><td class="num">${s.wrong}</td><td>${s.top ? esc(MISCONCEPTIONS[s.top.id]?.name ?? s.top.id) + ' <span class="muted">× ' + s.top.count + '</span>' : '<span class="muted">none</span>'}</td></tr>`,
      )
      .join('');

    detail = `
      <div class="card" data-testid="class-detail">
        <div class="row wrap gap" style="justify-content:space-between;margin-bottom:8px">
          <div><span class="code-pill">${esc(cls.code)}</span> <strong>${esc(cls.name)}</strong></div>
          <button type="button" class="btn ghost small" id="export-class">Export class JSON</button>
        </div>
        <div class="stat-grid" style="margin-bottom:12px">
          <div class="stat"><div class="v" data-testid="class-students">${cls.students.length}</div><div class="k">Students</div></div>
          <div class="stat"><div class="v" data-testid="class-sessions">${sum.totalSessions}</div><div class="k">Sessions imported</div></div>
          <div class="stat"><div class="v">${sum.wrong}</div><div class="k">Wrong first steps</div></div>
          <div class="stat"><div class="v" data-testid="class-top-count">${sum.topMis[0]?.count ?? 0}</div><div class="k">Top misconception ×</div></div>
        </div>
        <h2>Most common misconceptions</h2>
        ${topHtml}
        <h2 style="margin-top:14px">Suggested next lesson</h2>
        ${lessons || '<div class="empty-note">Import student sessions to get lesson suggestions.</div>'}
        <h2 style="margin-top:14px">Students</h2>
        ${
          cls.students.length
            ? `<table class="tbl" data-testid="class-students-table"><thead><tr><th>Student</th><th class="num">Sessions</th><th class="num">Wrong</th><th>Top misconception</th></tr></thead><tbody>${studentRows}</tbody></table>`
            : '<div class="empty-note">No students yet. Import a JSON summary or load the sample students.</div>'
        }
      </div>`;
  }

  box.innerHTML = `
    <div class="teach-grid">
      <div class="stack">${createCard}${classesCard}</div>
      <div class="stack">
        ${
          cls
            ? `<div class="card">
          <h2>2. Import students' session summaries</h2>
          <p class="muted small">Paste JSON (an array of students, or one student). Shape:
          <code>{"name":"Asha","sessions":[{"topic":"linear-equations","ok":false,"misconceptionId":"sign_error_move"}]}</code>.
          Students can copy this from their dashboard with "Copy my summary".</p>
          <label class="visually-hidden" for="import-json">Student summaries JSON</label>
          <textarea id="import-json" class="area" spellcheck="false" placeholder='[{"name":"Asha","sessions":[{"topic":"linear-equations","ok":false,"misconceptionId":"sign_error_move"}]}]'></textarea>
          <div class="row wrap gap actions" style="margin-top:8px">
            <button type="button" class="btn primary" id="import-btn">Import JSON</button>
            <button type="button" class="btn ghost" id="sample-btn">Load sample students</button>
            <label class="btn ghost" for="import-file" style="margin:0">Import file…</label>
            <input id="import-file" type="file" accept=".json,application/json" class="visually-hidden" />
          </div>
          <div id="import-msg" class="feedback" role="status" hidden></div>
        </div>`
            : ''
        }
        ${detail}
      </div>
    </div>`;

  // wire events
  $('#class-create', box)?.addEventListener('click', () => {
    const name = $('#class-name', box).value.trim() || 'My class';
    let code = newClassCode();
    while (classes.some((c) => c.code === code)) code = newClassCode();
    classes.push({ code, name, createdAt: new Date().toISOString(), students: [] });
    state.activeClass = code;
    saveProfile(state.profile);
    renderTeacher();
  });
  $$('[data-open-class]', box).forEach((b) =>
    b.addEventListener('click', () => {
      state.activeClass = b.dataset.openClass;
      renderTeacher();
    }),
  );
  const showMsg = (kind, text) => {
    // the whole teacher view is re-rendered after an import, so look the node up fresh
    const msg = $('#import-msg', box);
    if (!msg) return;
    msg.hidden = false;
    msg.className = 'feedback ' + kind;
    msg.textContent = text;
  };
  const doImport = (text) => {
    try {
      const data = JSON.parse(text);
      const students = validateStudents(data);
      addStudentsToClass(cls, students);
      renderTeacher();
      showMsg('good', `Imported ${students.length} ${students.length === 1 ? 'student' : 'students'} into ${cls.code}.`);
    } catch (e) {
      showMsg('badfb', 'Could not import: ' + (e.message || 'invalid JSON') + '. Check the format and try again.');
    }
  };
  $('#import-btn', box)?.addEventListener('click', () => doImport($('#import-json', box).value));
  $('#sample-btn', box)?.addEventListener('click', () => {
    $('#import-json', box).value = JSON.stringify(SAMPLE_STUDENTS, null, 2);
    doImport(JSON.stringify(SAMPLE_STUDENTS));
  });
  $('#import-file', box)?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      $('#import-json', box).value = String(reader.result);
      doImport(String(reader.result));
    };
    reader.onerror = () => showMsg('badfb', 'Could not read that file.');
    reader.readAsText(file);
  });
  $('#export-class', box)?.addEventListener('click', () => {
    const payload = JSON.stringify(cls, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `steplens-class-${cls.code}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

// ------------------------------------------------------------------ about tab
const ABOUT_HTML = `
  <div class="card">
    <h2>What StepLens does</h2>
    <p>StepLens reads a student's step-by-step maths working and finds the <strong>first line that is mathematically wrong</strong>. It then names the likely misconception, explains it in plain words, shows a short worked correction, and asks one quick practice question on the same misconception. When the student answers it correctly, the misconception is marked as reviewed on their dashboard.</p>
    <p class="muted">For students in classes 6 to 10 and their teachers. Free, no account, no network calls at runtime.</p>
  </div>
  <div class="card">
    <h2>How the checker works</h2>
    <ol class="about-list">
      <li><strong>Parse (no eval).</strong> Each line is cleaned (units, labels, <code>× ÷ −</code>, ratios written with <code>:</code>) and read by a small recursive-descent parser. It handles numbers, one-letter variables, <code>+ - * / ^</code>, brackets, implicit multiplication like <code>2x</code> or <code>3(x+1)</code>, percent and the word <code>of</code>. Numbers are exact fractions (BigInt), so no floating-point drift.</li>
      <li><strong>Compare each line with the one before.</strong> Expressions are compared as functions: exact linear forms first, then numeric sampling for powers. Equations are compared by solution set (linear) or by proportional sampling. Lines with no variables must be numerically true. A label such as <code>Area =</code> starts a new, independent calculation.</li>
      <li><strong>Find the first wrong line.</strong> StepLens stops at the first line that does not follow and names it, for example "line 3 is the first wrong step". Lines after it are not judged.</li>
      <li><strong>Diagnose.</strong> For the wrong line, StepLens tests a library of typical wrong rewrites against the student's line: moving a term without flipping its sign, dividing only one side, distributing a negative wrongly, adding fractions without a common denominator, treating a percent as a plain amount, using the wrong percentage base, multiplying before the brackets, working left to right, cancelling added terms, combining unlike terms, dropping the 1/2 in a triangle area, treating a square as times two. If one of these rewrites produces the student's line exactly, that is the named misconception. If none matches, it reports an arithmetic slip or a general "does not follow" step.</li>
      <li><strong>Follow up.</strong> The student answers one practice question. The answer is parsed and checked the same way; the result updates the local profile.</li>
    </ol>
    <div class="topic-grid">
      ${TOPICS.map((t) => `<div class="topic-tile"><strong>${esc(t.name)}</strong><code>${esc(t.example.split('\n').join(' ; '))}</code></div>`).join('')}
    </div>
  </div>
  <div class="card">
    <h2>Benchmark: how accurate is it?</h2>
    <p class="muted small">40 labelled samples written for StepLens, one step per line. Each has the expected first wrong line (or "all correct") and the expected misconception. The same check runs in your browser below.</p>
    <div class="row wrap gap" style="margin-bottom:8px">
      <button type="button" class="btn primary" id="bench-run">Run benchmark in this browser</button>
      <span class="small muted" id="bench-status"></span>
    </div>
    <div id="bench-out" class="empty-note">No result yet. Press the button to run the 40 samples locally.</div>
  </div>
  <div class="card">
    <h2>Limits: what StepLens cannot do</h2>
    <ul class="about-list">
      <li>The benchmark is <strong>authored by the project author</strong> to cover the same misconception patterns that the library targets. It is a coverage and regression check, not an unbiased measure on real classroom work. Expect lower accuracy on messy, real student writing.</li>
      <li>StepLens checks whether each line follows from the line before. It does not understand the word problem. A wrong formula that is applied consistently from the first line (for example using the perimeter formula for area) cannot be caught unless the numbers stop matching.</li>
      <li>Supported maths: arithmetic, fractions, percentages, two-part ratios, order of operations, linear expressions and equations in one variable, and simple powers such as <code>r^2</code> in area formulas. Not supported: two or more variables in an equation, factorising, quadratics, simultaneous equations, inequalities, trigonometry, proofs, units conversion, mixed numbers, three-part ratios, and graphs.</li>
      <li>One step per line. A line normally compares as a whole; a valid step that changes the form of an equation in an unusual way (for example squaring both sides, or multiplying by a variable) is reported as a wrong or general step.</li>
      <li>Answers rounded to two decimal places are accepted (tolerance 0.005). Exact fractions are preferred. A wrong value that is within 0.005 of the right value will be accepted.</li>
      <li>Labels such as <code>Area =</code> or <code>Final price =</code> start a new independent calculation, so the line before a label is not compared with it.</li>
      <li>All progress, follow-ups and class data stay in this browser's localStorage. Clearing browser data removes them. There is no sync between devices; students share a summary with their teacher as JSON.</li>
    </ul>
  </div>
  <div class="card">
    <h2>AI assistant disclosure</h2>
    <p>StepLens was built by Udipta Patgiri (solo, age 13+) for ConstructEd 2026 with heavy help from an AI coding assistant (Freebuff, based on a large language model). The assistant helped design the misconception library, wrote large parts of the parser, checker, tests, benchmark and demo script, and helped debug them. All decisions about the idea, scope, honesty of the claims and the final submission were made by the participant, who tested the app and can explain how it works.</p>
  </div>
  <div class="card">
    <h2>Privacy</h2>
    <p>No sign-up, no cookies, no analytics, no external fonts or scripts, no server. The only storage is your browser's localStorage. The service worker caches the app files so it opens without internet after the first visit.</p>
  </div>`;

function renderAbout() {
  const box = $('#about');
  if (!box.dataset.ready) {
    box.innerHTML = ABOUT_HTML;
    box.dataset.ready = '1';
    $('#bench-run', box).addEventListener('click', runBenchmarkInBrowser);
  }
  if (state.bench) renderBench(state.bench);
}

async function loadBenchmark() {
  const base = import.meta.env.BASE_URL || './';
  const url = new URL(base + 'benchmark/benchmark.json', location.href).toString();
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load the benchmark file');
  return res.json();
}

async function runBenchmarkInBrowser() {
  const status = $('#bench-status');
  status.textContent = 'Running…';
  try {
    const data = await loadBenchmark();
    const rows = data.samples.map((s) => {
      const r = analyzeWorking(s.steps.join('\n'));
      const gotLine = r.ok ? null : r.firstWrong;
      const gotMis = r.ok ? null : r.misconceptionId;
      return {
        id: s.id,
        expectedLine: s.firstWrong,
        gotLine,
        expectedMis: s.misconception,
        gotMis,
        lineOk: gotLine === s.firstWrong,
        misOk: gotLine === s.firstWrong && gotMis === s.misconception,
      };
    });
    state.bench = { total: rows.length, rows, note: data.note };
    status.textContent = 'Done.';
    renderBench(state.bench);
  } catch (e) {
    status.textContent = '';
    $('#bench-out', box).textContent = 'Benchmark could not run: ' + (e.message || 'unknown error');
  }
}

function renderBench(b) {
  const out = $('#bench-out');
  if (!out) return;
  const lineHits = b.rows.filter((r) => r.lineOk).length;
  const misHits = b.rows.filter((r) => r.misOk).length;
  const correct = b.rows.filter((r) => r.expectedLine === null);
  const correctHits = correct.filter((r) => r.lineOk).length;
  const wrong = b.rows.filter((r) => r.expectedLine !== null);
  const wrongHits = wrong.filter((r) => r.lineOk).length;
  const misses = b.rows.filter((r) => !r.misOk);
  const pct = (a, t) => (t ? ((100 * a) / t).toFixed(1) + '%' : '0%');
  out.className = 'stack';
  out.innerHTML = `
    <div class="kv" data-testid="bench-kv">
      <span>Samples</span><span class="v">${b.total}</span>
      <span>First wrong line found</span><span class="v">${lineHits}/${b.total} (${pct(lineHits, b.total)})</span>
      <span>Misconception named (line also right)</span><span class="v">${misHits}/${b.total} (${pct(misHits, b.total)})</span>
      <span>Correct samples accepted as correct</span><span class="v">${correctHits}/${correct.length} (${pct(correctHits, correct.length)})</span>
      <span>Wrong samples: first wrong line right</span><span class="v">${wrongHits}/${wrong.length} (${pct(wrongHits, wrong.length)})</span>
    </div>
    ${misses.length ? `<div class="note"><strong>Misses:</strong> ${misses.map((m) => `${esc(m.id)} (expected line ${m.expectedLine} / ${esc(m.expectedMis)}, got ${m.gotLine} / ${esc(m.gotMis)})`).join('; ')}</div>` : '<p class="small muted">No misses on this authored benchmark. That does not mean it is perfect on real student work: see the limits below.</p>'}
    <p class="small muted">These 40 samples were authored for this project, so this number is a coverage check, not real-world accuracy.</p>`;
}

// ------------------------------------------------------------------ init
export function initApp() {
  renderTopicOptions();
  renderExampleChips();

  $$('.tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
  window.addEventListener('hashchange', () => setTab(location.hash.slice(1)));

  $('#result').addEventListener('click', onDelegatedClick);
  $('#dash').addEventListener('click', onDelegatedClick);
  $('#check-btn').addEventListener('click', runCheck);
  $('#clear-btn').addEventListener('click', () => {
    $('#working').value = '';
    $('#topic').value = 'auto';
    state.current = null;
    $('#result').innerHTML = '';
    $('#working').focus();
  });
  $('#examples').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ex]');
    if (!b) return;
    const ex = EXAMPLES[Number(b.dataset.ex)];
    $('#working').value = ex.text;
    $('#working').focus();
  });
  $('#working').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      runCheck();
    }
  });
  $('#reset-btn').addEventListener('click', () => {
    if (confirm('Delete all sessions, follow-ups and review progress on this device?')) {
      clearProgress(state.profile);
      renderDashboard();
    }
  });

  const initial = location.hash.slice(1);
  setTab(initial || 'check');
}
