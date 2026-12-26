// Local-first storage. Everything lives in localStorage; there is no server.
const KEY = 'steplens:v1';

export function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function emptyProfile() {
  return { version: 1, sessions: [], followUps: [], classes: [] };
}

export function loadProfile() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyProfile();
    const p = JSON.parse(raw);
    return {
      version: 1,
      sessions: Array.isArray(p.sessions) ? p.sessions : [],
      followUps: Array.isArray(p.followUps) ? p.followUps : [],
      classes: Array.isArray(p.classes) ? p.classes : [],
    };
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
    return true;
  } catch {
    return false;
  }
}

export function newId() {
  return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function addSession(profile, s) {
  profile.sessions.push({
    id: newId(),
    date: new Date().toISOString(),
    day: todayKey(),
    topic: s.topic,
    ok: !!s.ok,
    firstWrong: s.firstWrong ?? null,
    totalSteps: s.totalSteps ?? 0,
    misconceptionId: s.misconceptionId ?? null,
    followUp: null,
  });
  saveProfile(profile);
  return profile.sessions[profile.sessions.length - 1];
}

export function addFollowUp(profile, sessionId, misconceptionId, correct) {
  const entry = {
    id: newId(),
    date: new Date().toISOString(),
    day: todayKey(),
    sessionId: sessionId ?? null,
    misconceptionId,
    correct: !!correct,
  };
  profile.followUps.push(entry);
  if (sessionId) {
    const s = profile.sessions.find((x) => x.id === sessionId);
    if (s) s.followUp = entry.id;
  }
  saveProfile(profile);
  return entry;
}

export function clearProgress(profile) {
  profile.sessions = [];
  profile.followUps = [];
  saveProfile(profile);
}

// Consecutive days with at least one session, ending today or yesterday.
export function streakDays(profile, now = new Date()) {
  const days = new Set(profile.sessions.map((s) => s.day || todayKey(new Date(s.date))));
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(todayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(todayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// Aggregate a profile (or an imported student summary) into dashboard figures.
export function summarize(sessions, followUps = []) {
  const byTopic = {};
  const byMis = {};
  let correct = 0;
  for (const s of sessions) {
    byTopic[s.topic] ??= { total: 0, wrong: 0 };
    byTopic[s.topic].total++;
    if (s.ok) correct++;
    else {
      byTopic[s.topic].wrong++;
      if (s.misconceptionId) {
        byMis[s.misconceptionId] ??= { count: 0, last: 0, topic: s.topic };
        byMis[s.misconceptionId].count++;
        const t = Date.parse(s.date || s.day || 0) || 0;
        byMis[s.misconceptionId].last = Math.max(byMis[s.misconceptionId].last, t);
      }
    }
  }
  const fixed = new Set();
  for (const f of followUps) {
    if (!f.correct) continue;
    const t = Date.parse(f.date || f.day || 0) || 0;
    const m = byMis[f.misconceptionId];
    if (m && t >= m.last) fixed.add(f.misconceptionId);
  }
  const review = Object.entries(byMis)
    .filter(([id]) => !fixed.has(id))
    .map(([id, v]) => ({ id, ...v }))
    .sort((a, b) => b.count - a.count || b.last - a.last);
  return { total: sessions.length, correct, wrong: sessions.length - correct, byTopic, byMis, fixed, review };
}

export function dateKeyOf(iso) {
  const d = iso ? new Date(iso) : new Date();
  return Number.isNaN(d.getTime()) ? '' : todayKey(d);
}
