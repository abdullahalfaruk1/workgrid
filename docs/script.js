'use strict';

const STORAGE_KEYS = {
  theme: 'workgrid-emerald-theme',
  token: 'workgrid-token',
  user: 'workgrid-user',
  applied: 'workgrid-applied-jobs'
};

const CATEGORY_LABELS = {
  design: 'DESIGN & CREATIVE',
  development: 'DEVELOPMENT & IT',
  writing: 'WRITING & CONTENT',
  marketing: 'MARKETING',
  business: 'BUSINESS',
  ai: 'AI SERVICES'
};

const CATEGORY_ICONS = {
  design: { symbol: '✳', tone: 'lavender' },
  development: { symbol: '⌘', tone: 'peach' },
  writing: { symbol: '◈', tone: 'mint' },
  marketing: { symbol: '▧', tone: 'peach' },
  business: { symbol: '◎', tone: 'lavender' },
  ai: { symbol: '✦', tone: 'mint' }
};

const FREELANCERS = {
  'maya-chen': {
    id: 'maya-chen',
    initials: 'MC',
    tone: 'purple',
    name: 'Maya Chen',
    role: 'Product Designer',
    rating: '★ 4.9',
    projects: '28 completed',
    rate: '$55/hr',
    bio: 'Senior UI/UX & Design Systems specialist focused on fintech, SaaS dashboards, and clean user onboarding flows.',
    skills: ['UI/UX', 'Figma', 'Design Systems', 'Prototyping']
  },
  'ryan-kim': {
    id: 'ryan-kim',
    initials: 'RK',
    tone: 'orange',
    name: 'Ryan Kim',
    role: 'Full-stack Developer',
    rating: '★ 5.0',
    projects: '41 completed',
    rate: '$75/hr',
    bio: 'Full-stack engineer experienced with React, Node.js, REST APIs, and scalable cloud web applications.',
    skills: ['React', 'Node.js', 'TypeScript', 'PostgreSQL']
  },
  'sara-ahmed': {
    id: 'sara-ahmed',
    initials: 'SA',
    tone: 'purple',
    name: 'Sara Ahmed',
    role: 'AI & Automation Specialist',
    rating: '★ 4.9',
    projects: '19 completed',
    rate: '$65/hr',
    bio: 'Builds custom LLM support workflows, prompt pipelines, and structured data extraction tools for modern teams.',
    skills: ['LLM Workflows', 'Python', 'Prompt Engineering', 'APIs']
  },
  'david-okafor': {
    id: 'david-okafor',
    initials: 'DO',
    tone: 'orange',
    name: 'David Okafor',
    role: 'SaaS Content Strategist',
    rating: '★ 4.8',
    projects: '34 completed',
    rate: '$45/hr',
    bio: 'Conversion-focused copywriter helping B2B startups turn complex product features into clear customer stories.',
    skills: ['Copywriting', 'SEO', 'Product Messaging', 'Content Strategy']
  }
};

let jobsState = [];
let workspaceState = null;
let appliedJobIds = new Set(JSON.parse(localStorage.getItem(STORAGE_KEYS.applied) || '[]'));
let activeJobForProposal = null;
let selectedFreelancerName = '';
let toastTimer = null;

function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.hidden = true;
  }, 3500);
}

/* ---------- DESKTOP INTEGRATION (ELECTRON BRIDGE) ---------- */
function initDesktopBridge() {
  if (window.workgridDesktop && window.workgridDesktop.isDesktop) {
    const badge = document.getElementById('desktopModeBadge');
    if (badge) {
      badge.textContent = `Desktop (${window.workgridDesktop.platform})`;
      badge.hidden = false;
    }
  }
}

/* ---------- THEME TOGGLE ---------- */
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const themeLabel = document.getElementById('themeLabel');
const metaThemeColor = document.getElementById('metaThemeColor');

function applyTheme(theme) {
  if (theme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    themeIcon.textContent = '☀';
    themeLabel.textContent = 'Light';
    if (metaThemeColor) metaThemeColor.setAttribute('content', '#0B1F1A');
  } else {
    document.documentElement.removeAttribute('data-theme');
    themeIcon.textContent = '☾';
    themeLabel.textContent = 'Dark';
    if (metaThemeColor) metaThemeColor.setAttribute('content', '#F4FBF8');
  }
  localStorage.setItem(STORAGE_KEYS.theme, theme);
}

applyTheme(localStorage.getItem(STORAGE_KEYS.theme) || 'light');

themeToggle.addEventListener('click', () => {
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  applyTheme(isDark ? 'light' : 'dark');
});

/* ---------- MOBILE NAVIGATION ---------- */
const menuToggle = document.getElementById('menuToggle');
const navLinks = document.getElementById('navLinks');

menuToggle.addEventListener('click', () => {
  const open = navLinks.classList.toggle('show');
  menuToggle.setAttribute('aria-expanded', String(open));
});

/* ---------- MODALS ---------- */
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

document.querySelectorAll('[data-close-modal]').forEach(btn => {
  btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
});

document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', event => {
    if (event.target === overlay) closeModal(overlay.id);
  });
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    document.querySelectorAll('.modal-overlay.open').forEach(modal => closeModal(modal.id));
    document.getElementById('chatWindow').classList.remove('open');
  }
});

/* ---------- TEMPLATE HELPERS (ZERO HTML IN JS) ---------- */
function populateTags(container, tags) {
  container.replaceChildren();
  const tagTemplate = document.getElementById('tagTemplate');
  tags.forEach(tagText => {
    const clone = tagTemplate.content.cloneNode(true);
    clone.querySelector('.tag-item').textContent = tagText;
    container.appendChild(clone);
  });
}

/* ---------- JOBS API & RENDERING ---------- */
async function fetchJobsFromBackend(query = '', category = '') {
  const params = new URLSearchParams();
  if (query.trim()) params.set('q', query.trim());
  if (category) params.set('category', category);

  const res = await fetch(`/api/jobs?${params.toString()}`);
  if (!res.ok) throw new Error('Failed to load jobs');
  jobsState = await res.json();
  renderJobs();
}

function renderJobs() {
  const grid = document.getElementById('jobGrid');
  const noResults = document.getElementById('noResults');
  const summary = document.getElementById('jobsSummaryText');
  const cardTemplate = document.getElementById('jobCardTemplate');

  grid.replaceChildren();

  jobsState.forEach(job => {
    const clone = cardTemplate.content.cloneNode(true);
    const iconMeta = CATEGORY_ICONS[job.category] || { symbol: '✳', tone: 'lavender' };
    const iconEl = clone.querySelector('.job-icon');
    iconEl.textContent = iconMeta.symbol;
    iconEl.classList.add(iconMeta.tone);

    clone.querySelector('.job-posted').textContent = job.posted;
    clone.querySelector('.job-category-label').textContent = CATEGORY_LABELS[job.category] || job.category.toUpperCase();
    clone.querySelector('.job-title').textContent = job.title;
    clone.querySelector('.job-desc').textContent = job.description;
    clone.querySelector('.job-budget').textContent = job.budget;

    populateTags(clone.querySelector('.job-tags'), job.tags || []);

    const detailsBtn = clone.querySelector('.arrow-btn');
    const applyBtn = clone.querySelector('.apply-btn');

    if (appliedJobIds.has(job.id)) {
      applyBtn.textContent = 'Applied ✓';
      applyBtn.classList.add('applied');
    }

    detailsBtn.addEventListener('click', () => openJobModal(job));
    applyBtn.addEventListener('click', () => openJobModal(job));

    grid.appendChild(clone);
  });

  noResults.hidden = jobsState.length > 0;
  summary.textContent = `Showing ${jobsState.length} live opportunities from Workgrid backend.`;
}

function openJobModal(job) {
  activeJobForProposal = job;
  document.getElementById('jobModalTitle').textContent = job.title;
  document.getElementById('jobModalDesc').textContent = job.description;
  document.getElementById('jobModalBudget').textContent = job.budget;
  document.getElementById('jobModalCategory').textContent = CATEGORY_LABELS[job.category] || job.category;
  document.getElementById('jobModalPosted').textContent = job.posted;
  populateTags(document.getElementById('jobModalTags'), job.tags || []);
  openModal('jobModal');
}

document.getElementById('proposalForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (!activeJobForProposal) return;

  const bid = document.getElementById('proposalBid').value.trim();
  const note = document.getElementById('proposalNote').value.trim();
  const token = localStorage.getItem(STORAGE_KEYS.token);

  const res = await fetch(`/api/jobs/${encodeURIComponent(activeJobForProposal.id)}/apply`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ bid, note })
  });

  if (!res.ok) {
    const err = await res.json();
    showToast(err.error || 'Could not submit proposal');
    return;
  }

  appliedJobIds.add(activeJobForProposal.id);
  localStorage.setItem(STORAGE_KEYS.applied, JSON.stringify([...appliedJobIds]));
  event.target.reset();
  closeModal('jobModal');
  renderJobs();
  showToast(`Proposal ($${bid}) saved in database!`);
});

/* ---------- SEARCH & FILTERS ---------- */
function applyCurrentFilters() {
  const query = document.getElementById('jobSearch').value;
  const category = document.getElementById('categoryFilter').value;
  fetchJobsFromBackend(query, category).catch(() => showToast('Could not connect to backend API'));
}

function resetAllFilters() {
  document.getElementById('jobSearch').value = '';
  document.getElementById('categoryFilter').value = '';
  fetchJobsFromBackend('', '').catch(() => {});
}

document.getElementById('searchForm').addEventListener('submit', event => {
  event.preventDefault();
  applyCurrentFilters();
  document.getElementById('jobs').scrollIntoView({ behavior: 'smooth' });
});

document.getElementById('categoryFilter').addEventListener('change', applyCurrentFilters);

document.querySelectorAll('[data-filter-category]').forEach(card => {
  card.addEventListener('click', () => {
    document.getElementById('categoryFilter').value = card.dataset.filterCategory;
    applyCurrentFilters();
    document.getElementById('jobs').scrollIntoView({ behavior: 'smooth' });
  });
});

['resetFiltersTop', 'resetFiltersBtn', 'clearSearchBtn'].forEach(btnId => {
  const el = document.getElementById(btnId);
  if (el) el.addEventListener('click', resetAllFilters);
});

/* ---------- POST NEW JOB ---------- */
['postJobNavBtn', 'postJobSectionBtn'].forEach(id => {
  const btn = document.getElementById(id);
  if (btn) btn.addEventListener('click', () => openModal('postJobModal'));
});

document.getElementById('postJobForm').addEventListener('submit', async event => {
  event.preventDefault();
  const token = localStorage.getItem(STORAGE_KEYS.token);
  const payload = {
    title: document.getElementById('newJobTitle').value.trim(),
    category: document.getElementById('newJobCategory').value,
    budget: document.getElementById('newJobBudget').value.trim(),
    tags: document.getElementById('newJobTags').value.split(',').map(t => t.trim()).filter(Boolean),
    description: document.getElementById('newJobDesc').value.trim()
  };

  const res = await fetch('/api/jobs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const err = await res.json();
    showToast(err.error || 'Failed to publish project');
    return;
  }

  event.target.reset();
  closeModal('postJobModal');
  resetAllFilters();
  document.getElementById('jobs').scrollIntoView({ behavior: 'smooth' });
  showToast('New project saved to Workgrid database!');
});

/* ---------- WORKSPACE & ESCROW API ---------- */
function renderWorkspace(ws) {
  workspaceState = ws;
  const ms3 = ws.milestones.find(m => m.id === 'ms-3');
  const isCompleted = ms3 && ms3.status === 'approved';

  document.getElementById('wsProjectTitle').textContent = ws.projectTitle;
  document.getElementById('wsProjectMeta').textContent = `${ws.clientName} · ${ws.projectCode}`;
  document.getElementById('heroProgressText').textContent = isCompleted ? '100%' : '72%';
  document.getElementById('heroProgressBar').style.width = isCompleted ? '100%' : '72%';

  const status = document.getElementById('heroProjectStatus');
  status.textContent = isCompleted ? 'Completed' : 'In progress';
  status.classList.toggle('completed', isCompleted);

  const badge = document.getElementById('milestoneThreeBadge');
  badge.textContent = isCompleted ? '✓' : '3';
  badge.classList.toggle('done', isCompleted);
  badge.classList.toggle('current', !isCompleted);

  document.getElementById('milestoneThreeMeta').textContent = isCompleted ? 'Approved · $650' : 'In progress · $650';
  document.getElementById('escrowTitle').textContent = isCompleted ? 'Escrow released' : 'Milestone protected';
  document.getElementById('escrowSub').textContent = isCompleted ? `Total released: $${ws.releasedTotal}` : 'Funds held securely in escrow';
  document.getElementById('escrowAmount').textContent = isCompleted ? `$${ws.releasedTotal}` : `$${ws.escrowHeld}`;

  const approveBtn = document.getElementById('approveMilestoneBtn');
  approveBtn.textContent = isCompleted ? 'Approved' : 'Approve';
  approveBtn.disabled = isCompleted;
}

async function loadWorkspace() {
  const res = await fetch('/api/workspace');
  if (res.ok) {
    renderWorkspace(await res.json());
  }
}

document.getElementById('approveMilestoneBtn').addEventListener('click', async () => {
  const res = await fetch('/api/workspace/milestones/ms-3/approve', { method: 'POST' });
  if (res.ok) {
    const updated = await res.json();
    renderWorkspace(updated);
    showToast('Milestone 3 approved and escrow funds released!');
    if (window.workgridDesktop && window.workgridDesktop.notify) {
      window.workgridDesktop.notify('Escrow Released', '$650 released for Final Development (#WG-2048).');
    }
  }
});

document.getElementById('resetWorkspaceBtn').addEventListener('click', async () => {
  const res = await fetch('/api/workspace/reset', { method: 'POST' });
  if (res.ok) {
    renderWorkspace(await res.json());
    showToast('Demo workspace reset to initial state.');
  }
});

document.getElementById('exportWorkspaceBtn').addEventListener('click', async () => {
  if (!workspaceState) return;
  if (window.workgridDesktop && window.workgridDesktop.exportReport) {
    const result = await window.workgridDesktop.exportReport(workspaceState);
    if (!result.canceled) {
      showToast(`Exported report to ${result.filePath}`);
    }
    return;
  }
  const blob = new Blob([JSON.stringify(workspaceState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'workgrid-escrow-summary.json';
  link.click();
  URL.revokeObjectURL(url);
  showToast('Downloaded escrow summary JSON.');
});

/* ---------- FREELANCER DIRECTORY ---------- */
function openFreelancerProfile(freelancerId) {
  const person = FREELANCERS[freelancerId];
  if (!person) return;
  selectedFreelancerName = person.name;
  document.getElementById('profileModalTitle').textContent = person.name;
  document.getElementById('profileModalRole').textContent = person.role;
  document.getElementById('profileModalBio').textContent = person.bio;
  document.getElementById('profileModalRating').textContent = person.rating;
  document.getElementById('profileModalProjects').textContent = person.projects;
  document.getElementById('profileModalRate').textContent = person.rate;
  populateTags(document.getElementById('profileModalTags'), person.skills);
  openModal('profileModal');
}

document.querySelectorAll('[data-freelancer-id]').forEach(card => {
  card.addEventListener('click', () => openFreelancerProfile(card.dataset.freelancerId));
});

document.getElementById('hireFreelancerBtn').addEventListener('click', () => {
  closeModal('profileModal');
  showToast(`Hire invitation sent to ${selectedFreelancerName}!`);
});

document.getElementById('openDirectoryBtn').addEventListener('click', () => {
  const grid = document.getElementById('directoryGrid');
  const template = document.getElementById('directoryItemTemplate');
  grid.replaceChildren();

  Object.values(FREELANCERS).forEach(person => {
    const clone = template.content.cloneNode(true);
    const avatar = clone.querySelector('.person');
    avatar.textContent = person.initials;
    avatar.classList.add(person.tone);
    clone.querySelector('.dir-name').textContent = person.name;
    clone.querySelector('.dir-role').textContent = `${person.role} · ${person.rating}`;
    clone.querySelector('.dir-rate').textContent = person.rate;
    clone.querySelector('.dir-bio').textContent = person.bio;
    populateTags(clone.querySelector('.dir-tags'), person.skills);
    clone.querySelector('.dir-select-btn').addEventListener('click', () => {
      closeModal('directoryModal');
      openFreelancerProfile(person.id);
    });
    grid.appendChild(clone);
  });

  openModal('directoryModal');
});

/* ---------- AUTHENTICATION ---------- */
function switchAuthTab(tab) {
  document.querySelectorAll('.modal-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.getElementById('loginForm').hidden = tab !== 'login';
  document.getElementById('signupForm').hidden = tab !== 'signup';
  document.getElementById('authTitle').textContent = tab === 'login' ? 'Welcome back' : 'Create your account';
}

function openAuth(tab) {
  switchAuthTab(tab);
  openModal('authModal');
}

function updateAuthUI() {
  const rawUser = localStorage.getItem(STORAGE_KEYS.user);
  const guestControls = document.getElementById('guestControls');
  const userControls = document.getElementById('userControls');
  const userBadge = document.getElementById('userBadge');

  if (rawUser) {
    try {
      const user = JSON.parse(rawUser);
      guestControls.hidden = true;
      userControls.hidden = false;
      userBadge.textContent = `${user.name} (${user.role})`;
      return;
    } catch (_) {
      localStorage.removeItem(STORAGE_KEYS.user);
    }
  }
  guestControls.hidden = false;
  userControls.hidden = true;
}

document.getElementById('loginBtn').addEventListener('click', () => openAuth('login'));
document.getElementById('signupBtn').addEventListener('click', () => openAuth('signup'));
document.getElementById('ctaSignupBtn').addEventListener('click', () => openAuth('signup'));

document.querySelectorAll('.modal-tab').forEach(tab => {
  tab.addEventListener('click', () => switchAuthTab(tab.dataset.tab));
});

document.getElementById('loginForm').addEventListener('submit', async event => {
  event.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();

  if (!res.ok) {
    showToast(data.error || 'Login failed');
    return;
  }

  localStorage.setItem(STORAGE_KEYS.token, data.token);
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(data.user));
  updateAuthUI();
  event.target.reset();
  closeModal('authModal');
  showToast(`Welcome back, ${data.user.name}!`);
});

document.getElementById('signupForm').addEventListener('submit', async event => {
  event.preventDefault();
  const name = document.getElementById('signupName').value.trim();
  const role = document.getElementById('signupRole').value;
  const email = document.getElementById('signupEmail').value.trim();
  const password = document.getElementById('signupPassword').value;

  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, role, email, password })
  });
  const data = await res.json();

  if (!res.ok) {
    showToast(data.error || 'Registration failed');
    return;
  }

  localStorage.setItem(STORAGE_KEYS.token, data.token);
  localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(data.user));
  updateAuthUI();
  event.target.reset();
  closeModal('authModal');
  showToast(`Account created for ${data.user.name}!`);
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.user);
  updateAuthUI();
  showToast('Logged out.');
});

/* ---------- CURRENCY RATES ---------- */
async function loadCurrencyRates() {
  const rateEl = document.getElementById('usdBdtRate');
  const timeEl = document.getElementById('rateUpdatedTime');
  try {
    const res = await fetch('/api/currency');
    if (res.ok) {
      const data = await res.json();
      rateEl.textContent = Number(data.BDT).toFixed(2);
      timeEl.textContent = data.source === 'live' ? 'Live FX' : 'Cached FX';
    }
  } catch (_) {
    // Keep default rate
  }
}

/* ---------- CHATBOT ---------- */
const chatWindow = document.getElementById('chatWindow');
const chatMessages = document.getElementById('chatMessages');
const chatInput = document.getElementById('chatInput');

document.getElementById('chatLaunch').addEventListener('click', () => chatWindow.classList.toggle('open'));
document.getElementById('chatClose').addEventListener('click', () => chatWindow.classList.remove('open'));

function getBotReply(question) {
  const q = question.toLowerCase();
  if (q.includes('escrow') || q.includes('payment')) {
    return 'Funds are held in milestone escrow and released only when you approve the deliverable in the workspace.';
  }
  if (q.includes('post') || q.includes('job')) {
    return 'Click “+ Post a job” to publish a new project directly to the Node.js backend database.';
  }
  if (q.includes('milestone')) {
    return 'You can test approving Milestone 3 inside the hero workspace card or export the JSON report.';
  }
  return 'I can help with jobs, proposals, milestone escrow, and USD/BDT exchange rates.';
}

function addChatMessage(text, sender) {
  const template = document.getElementById('chatMsgTemplate');
  const clone = template.content.cloneNode(true);
  const bubble = clone.querySelector('.chat-bubble');
  bubble.className = sender === 'user' ? 'user-message' : 'bot-message';
  bubble.textContent = text;
  chatMessages.appendChild(clone);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function sendChat(text) {
  const question = text.trim();
  if (!question) return;
  addChatMessage(question, 'user');
  window.setTimeout(() => addChatMessage(getBotReply(question), 'bot'), 200);
}

document.getElementById('chatForm').addEventListener('submit', event => {
  event.preventDefault();
  sendChat(chatInput.value);
  chatInput.value = '';
});

document.querySelectorAll('.quick-questions button').forEach(btn => {
  btn.addEventListener('click', () => sendChat(btn.textContent));
});

/* ---------- INIT ---------- */
document.addEventListener('DOMContentLoaded', () => {
  initDesktopBridge();
  updateAuthUI();
  loadCurrencyRates();
  loadWorkspace();
  fetchJobsFromBackend().catch(() => showToast('Start the Node server to load live jobs'));
});