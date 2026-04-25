// ─── State ────────────────────────────────────────────────────────────────────
const state = {
  user: null,
  periods: [],
  currentPeriodIndex: 0,
  simNotes: [],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function show(id) { $(id).classList.add('active'); }
function hide(id) { $(id).classList.remove('active'); }
function showEl(el) { el.classList.remove('hidden'); }
function hideEl(el) { el.classList.add('hidden'); }

function gradeColor(val, outOf = 20) {
  const pct = (val / outOf) * 20;
  if (pct >= 14) return 'grade-color-high';
  if (pct >= 10) return 'grade-color-mid';
  return 'grade-color-low';
}

function gradeHex(val, outOf = 20) {
  const pct = (val / outOf) * 20;
  if (pct >= 14) return 'var(--green)';
  if (pct >= 10) return 'var(--yellow)';
  return 'var(--red)';
}

function fmt(val, decimals = 2) {
  if (val === null || val === undefined || isNaN(val)) return '—';
  return Number(val).toFixed(decimals);
}

function fmtDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

function currentPeriod() {
  return state.periods[state.currentPeriodIndex] || null;
}

// ─── API ──────────────────────────────────────────────────────────────────────
async function apiFetch(path, opts = {}) {
  const res = await fetch(path, { credentials: 'include', ...opts });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erreur inconnue');
  return data;
}

// ─── Login ────────────────────────────────────────────────────────────────────
$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#loginBtn');
  const err = $('#loginError');
  hideEl(err);
  btn.disabled = true;
  $('.btn-text').classList.add('hidden');
  $('.btn-loader').classList.remove('hidden');

  try {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: $('#pronoteUrl').value.trim(),
        username: $('#pronoteUser').value.trim(),
        password: $('#pronotePass').value,
        accountType: $('#accountType').value,
      })
    });
    state.user = data.user;
    await initDashboard();
  } catch (e) {
    showEl(err);
    err.textContent = e.message;
    btn.disabled = false;
    $('.btn-text').classList.remove('hidden');
    $('.btn-loader').classList.add('hidden');
  }
});

// ─── Init Dashboard ───────────────────────────────────────────────────────────
async function initDashboard() {
  hide('#page-login');
  show('#page-dashboard');
  showEl($('#loadingOverlay'));

  // Set user info
  const u = state.user;
  if (u) {
    $('#userName').textContent = u.name || 'Élève';
    $('#userClass').textContent = u.class || '';
    $('#userAvatar').textContent = (u.name || 'E')[0].toUpperCase();
  }

  try {
    const data = await apiFetch('/api/grades');
    state.periods = data.periods || [];
    buildPeriodSelector();
    renderAll();
  } catch (e) {
    alert('Erreur lors du chargement des notes: ' + e.message);
  } finally {
    hideEl($('#loadingOverlay'));
  }
}

function buildPeriodSelector() {
  const sel = $('#periodSelect');
  sel.innerHTML = '';
  state.periods.forEach((p, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = p.name;
    sel.appendChild(opt);
  });
  sel.addEventListener('change', () => {
    state.currentPeriodIndex = +sel.value;
    renderAll();
  });
}

function renderAll() {
  renderOverview();
  renderSubjects();
  renderSimulator();
  renderStats();
}

// ─── Overview ─────────────────────────────────────────────────────────────────
function renderOverview() {
  const p = currentPeriod();
  if (!p) return;

  $('#overviewSubtitle').textContent = p.name;

  // KPIs
  $('#kpiGeneral').textContent = fmt(p.generalAverage);
  $('#kpiGeneralClass').textContent = `Classe : ${fmt(p.classAverage)}`;

  const subjects = p.subjects.filter(s => s.average !== null);
  const sorted = [...subjects].sort((a, b) => (b.average / b.outOf) - (a.average / a.outOf));
  const best = sorted.slice(0, 2).map(s => s.name.split(' ')[0]).join(', ');
  const worst = sorted.slice(-2).map(s => s.name.split(' ')[0]).join(', ');

  $('#kpiBest').textContent = best || '—';
  $('#kpiWorst').textContent = worst || '—';

  const totalGrades = subjects.reduce((acc, s) => acc + s.grades.filter(g => !g.isAbsent && !g.isExempted && g.value !== null).length, 0);
  $('#kpiCount').textContent = totalGrades;

  // Bar chart
  const bar = $('#barChartSubjects');
  bar.innerHTML = '';
  const maxAvg = Math.max(...subjects.map(s => s.average || 0));
  subjects.slice(0, 10).forEach(s => {
    const pct = maxAvg > 0 ? ((s.average || 0) / maxAvg) * 100 : 0;
    const div = document.createElement('div');
    div.className = 'bar-item';
    div.innerHTML = `
      <span class="bar-name" title="${s.name}">${s.name}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;background:${s.color || gradeHex(s.average, s.outOf)}"></div></div>
      <span class="bar-val ${gradeColor(s.average, s.outOf)}">${fmt(s.average)}</span>
    `;
    bar.appendChild(div);
  });

  // Distribution chart
  const allGrades = subjects.flatMap(s => s.grades.filter(g => g.value !== null && !g.isAbsent && !g.isExempted).map(g => (g.value / g.outOf) * 20));
  const ranges = [
    { label: '0–4', min: 0, max: 4 },
    { label: '5–7', min: 5, max: 7 },
    { label: '8–9', min: 8, max: 9 },
    { label: '10–11', min: 10, max: 11 },
    { label: '12–13', min: 12, max: 13 },
    { label: '14–15', min: 14, max: 15 },
    { label: '16–17', min: 16, max: 17 },
    { label: '18–20', min: 18, max: 20 },
  ];
  const maxCount = Math.max(...ranges.map(r => allGrades.filter(g => g >= r.min && g <= r.max).length), 1);
  const dist = $('#distChart');
  dist.innerHTML = '';
  ranges.forEach(r => {
    const count = allGrades.filter(g => g >= r.min && g <= r.max).length;
    const pct = (count / maxCount) * 100;
    dist.innerHTML += `
      <div class="dist-item">
        <span class="dist-label">${r.label}</span>
        <div class="dist-bar-track"><div class="dist-bar-fill" style="width:${pct}%"></div></div>
        <span class="dist-count">${count}</span>
      </div>`;
  });

  // Recent grades
  const recentGrades = subjects
    .flatMap(s => s.grades.filter(g => g.value !== null && !g.isAbsent && !g.isExempted).map(g => ({ ...g, subjectName: s.name, color: s.color })))
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 8);

  const list = $('#recentGradesList');
  list.innerHTML = '';
  recentGrades.forEach(g => {
    const val = fmt(g.value);
    const div = document.createElement('div');
    div.className = 'grade-row';
    div.innerHTML = `
      <div class="grade-dot" style="background:${g.color || '#6366f1'}"></div>
      <span class="grade-subject">${g.subjectName}</span>
      <span class="grade-desc">${g.description || ''}</span>
      <span class="grade-date">${fmtDate(g.date)}</span>
      <span class="grade-value ${gradeColor(g.value, g.outOf)}">${val}/${g.outOf}</span>
    `;
    list.appendChild(div);
  });
  if (recentGrades.length === 0) list.innerHTML = '<p style="color:var(--text3);font-size:13px;text-align:center;padding:20px">Aucune note trouvée.</p>';
}

// ─── Subjects ─────────────────────────────────────────────────────────────────
function renderSubjects() {
  const p = currentPeriod();
  if (!p) return;
  const grid = $('#subjectsGrid');
  grid.innerHTML = '';

  p.subjects.forEach(s => {
    const card = document.createElement('div');
    card.className = 'subject-card';
    card.style.setProperty('--subj-color', s.color || '#6366f1');
    card.style.borderColor = (s.color || '#6366f1') + '33';
    card.innerHTML = `<div style="position:absolute;top:0;left:0;right:0;height:3px;background:${s.color || '#6366f1'};border-radius:14px 14px 0 0"></div>
      <div class="subject-header">
        <span class="subject-name">${s.name}</span>
        <span class="subject-avg ${gradeColor(s.average, s.outOf)}">${fmt(s.average)}<small style="font-size:13px;color:var(--text3)">/${s.outOf}</small></span>
      </div>
      <div class="subject-meta">
        <span>Classe : ${fmt(s.classAverage)}</span>
        <span>Min : ${fmt(s.min)}</span>
        <span>Max : ${fmt(s.max)}</span>
        <span>Coef : ${s.coefficient}</span>
      </div>
      <div class="subject-grades">
        ${s.grades.filter(g => !g.isAbsent && !g.isExempted && g.value !== null).map(g => `
          <div class="subject-grade-item">
            <span>${g.description || '—'} <small style="color:var(--text3)">(${fmtDate(g.date)})</small></span>
            <span class="subject-grade-val ${gradeColor(g.value, g.outOf)}">${fmt(g.value)}/${g.outOf}</span>
          </div>`).join('')}
        ${s.grades.filter(g => !g.isAbsent && !g.isExempted && g.value !== null).length === 0 ? '<p style="color:var(--text3);font-size:12px">Aucune note</p>' : ''}
      </div>`;
    grid.appendChild(card);
  });
}

// ─── Simulator ────────────────────────────────────────────────────────────────
function renderSimulator() {
  const p = currentPeriod();
  if (!p) return;
  const sel = $('#simSubject');
  sel.innerHTML = '';
  p.subjects.forEach((s, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = s.name;
    sel.appendChild(opt);
  });
  updateSimResults();
}

function calcSubjectAvg(grades) {
  const valid = grades.filter(g => !g.isAbsent && !g.isExempted && g.value !== null);
  if (valid.length === 0) return null;
  let sum = 0, coefSum = 0;
  valid.forEach(g => {
    sum += (g.value / g.outOf) * 20 * g.coefficient;
    coefSum += g.coefficient;
  });
  return coefSum > 0 ? sum / coefSum : null;
}

function calcGeneralAvg(subjects) {
  const valid = subjects.filter(s => calcSubjectAvg(s.grades) !== null);
  if (valid.length === 0) return null;
  let sum = 0, coefSum = 0;
  valid.forEach(s => {
    const avg = calcSubjectAvg(s.grades);
    sum += avg * s.coefficient;
    coefSum += s.coefficient;
  });
  return coefSum > 0 ? sum / coefSum : null;
}

function updateSimResults() {
  const p = currentPeriod();
  if (!p) return;

  const results = $('#simResults');
  if (state.simNotes.length === 0) {
    results.innerHTML = '<p class="sim-empty">Ajoutez des notes pour voir l\'impact sur vos moyennes.</p>';
    return;
  }

  // Build modified subjects
  const modifiedSubjects = JSON.parse(JSON.stringify(p.subjects));
  state.simNotes.forEach(n => {
    if (modifiedSubjects[n.subjectIdx]) {
      modifiedSubjects[n.subjectIdx].grades.push({
        value: n.grade, outOf: n.outOf, coefficient: n.coef, isAbsent: false, isExempted: false
      });
    }
  });

  const origGeneral = calcGeneralAvg(p.subjects);
  const simGeneral = calcGeneralAvg(modifiedSubjects);
  const delta = simGeneral - origGeneral;

  let html = `<div class="sim-result-item">
    <span class="sim-result-name" style="font-weight:800">Moyenne générale</span>
    <span>
      <span class="sim-result-delta ${delta > 0 ? 'positive' : delta < 0 ? 'negative' : 'neutral'}">${delta >= 0 ? '+' : ''}${fmt(delta)} → ${fmt(simGeneral)}</span>
    </span>
  </div>`;

  // Per subject deltas
  const affectedIdxs = [...new Set(state.simNotes.map(n => n.subjectIdx))];
  affectedIdxs.forEach(idx => {
    const orig = calcSubjectAvg(p.subjects[idx].grades);
    const sim = calcSubjectAvg(modifiedSubjects[idx].grades);
    const d = sim - (orig || 0);
    html += `<div class="sim-result-item">
      <span class="sim-result-name">${p.subjects[idx].name}</span>
      <span class="sim-result-delta ${d > 0 ? 'positive' : d < 0 ? 'negative' : 'neutral'}">${d >= 0 ? '+' : ''}${fmt(d)} → ${fmt(sim)}</span>
    </div>`;
  });

  results.innerHTML = html;
}

$('#addSimBtn').addEventListener('click', () => {
  const p = currentPeriod();
  if (!p) return;
  const subjectIdx = +$('#simSubject').value;
  const grade = parseFloat($('#simGrade').value);
  const outOf = parseFloat($('#simOutOf').value) || 20;
  const coef = parseFloat($('#simCoef').value) || 1;
  if (isNaN(grade)) return alert('Entrez une note valide.');

  const note = { subjectIdx, grade, outOf, coef, id: Date.now() };
  state.simNotes.push(note);
  renderSimTags();
  updateSimResults();
});

$('#clearSimBtn').addEventListener('click', () => {
  state.simNotes = [];
  renderSimTags();
  updateSimResults();
});

function renderSimTags() {
  const p = currentPeriod();
  const list = $('#simAddedList');
  list.innerHTML = '';
  state.simNotes.forEach(n => {
    const tag = document.createElement('div');
    tag.className = 'sim-tag';
    tag.innerHTML = `<span>${p.subjects[n.subjectIdx]?.name}: ${n.grade}/${n.outOf} (×${n.coef})</span><button onclick="removeSimNote(${n.id})">×</button>`;
    list.appendChild(tag);
  });
}

window.removeSimNote = (id) => {
  state.simNotes = state.simNotes.filter(n => n.id !== id);
  renderSimTags();
  updateSimResults();
};

// ─── Stats ────────────────────────────────────────────────────────────────────
function renderStats() {
  const p = currentPeriod();
  if (!p) return;

  const allGrades = p.subjects.flatMap(s =>
    s.grades.filter(g => g.value !== null && !g.isAbsent && !g.isExempted)
      .map(g => ({ val: (g.value / g.outOf) * 20, subject: s.name, desc: g.description }))
  );

  if (allGrades.length === 0) return;

  const vals = allGrades.map(g => g.val).sort((a, b) => a - b);
  const max = allGrades.find(g => g.val === vals[vals.length - 1]);
  const min = allGrades.find(g => g.val === vals[0]);
  const median = vals[Math.floor(vals.length / 2)];
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const stdDev = Math.sqrt(vals.map(v => (v - mean) ** 2).reduce((a, b) => a + b, 0) / vals.length);

  $('#statMax').textContent = fmt(max.val);
  $('#statMaxDetail').textContent = `${max.desc || max.subject}`;
  $('#statMin').textContent = fmt(min.val);
  $('#statMinDetail').textContent = `${min.desc || min.subject}`;
  $('#statMedian').textContent = fmt(median);
  $('#statStdDev').textContent = fmt(stdDev);

  // VS Chart
  const vs = $('#vsChart');
  vs.innerHTML = `<div class="vs-legend">
    <div class="vs-legend-item"><div class="vs-legend-dot" style="background:var(--accent)"></div>Moi</div>
    <div class="vs-legend-item"><div class="vs-legend-dot" style="background:var(--text3)"></div>Classe</div>
  </div>`;

  const subjects = p.subjects.filter(s => s.average !== null);
  const maxAvg = 20;
  subjects.forEach(s => {
    const myPct = ((s.average || 0) / maxAvg) * 100;
    const classPct = ((s.classAverage || 0) / maxAvg) * 100;
    const row = document.createElement('div');
    row.className = 'vs-row';
    row.innerHTML = `
      <span class="vs-name" title="${s.name}">${s.name}</span>
      <div class="vs-bars">
        <div class="vs-bar me" style="width:${myPct}%"></div>
        <div class="vs-bar class" style="width:${classPct}%"></div>
      </div>
    `;
    vs.appendChild(row);
  });

  // Coef chart
  const coef = $('#coefChart');
  coef.innerHTML = '';
  const maxCoef = Math.max(...subjects.map(s => s.coefficient || 1), 1);
  subjects.forEach(s => {
    const pct = ((s.coefficient || 1) / maxCoef) * 100;
    coef.innerHTML += `
      <div class="coef-item">
        <span class="coef-name" title="${s.name}">${s.name}</span>
        <span class="coef-val">×${s.coefficient}</span>
        <div class="coef-track"><div class="coef-fill" style="width:${pct}%"></div></div>
      </div>`;
  });
}

// ─── Navigation ───────────────────────────────────────────────────────────────
$$('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const view = btn.dataset.view;
    $$('.view').forEach(v => v.classList.remove('active'));
    $(`#view-${view}`).classList.add('active');
  });
});

$('#logoutBtn').addEventListener('click', async () => {
  await apiFetch('/auth/logout', { method: 'POST' });
  state.periods = [];
  state.user = null;
  state.simNotes = [];
  hide('#page-dashboard');
  show('#page-login');
});

$('#refreshBtn').addEventListener('click', async () => {
  showEl($('#loadingOverlay'));
  try {
    const data = await apiFetch('/api/grades');
    state.periods = data.periods || [];
    buildPeriodSelector();
    renderAll();
  } catch (e) {
    alert('Erreur: ' + e.message);
  } finally {
    hideEl($('#loadingOverlay'));
  }
});

// ─── Check session on load ────────────────────────────────────────────────────
(async () => {
  try {
    const data = await apiFetch('/auth/me');
    if (data.loggedIn) {
      state.user = data.user;
      await initDashboard();
    }
  } catch { /* not logged in */ }
})();
