'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'workgrid.json');

const INITIAL_DATA = {
  users: [],
  jobs: [
    {
      id: 'job-1',
      category: 'design',
      posted: '5 days ago',
      title: 'Redesign a clean SaaS dashboard in Figma',
      description: 'Looking for a product designer to improve the user experience and component hierarchy of our analytics platform.',
      tags: ['Figma', 'UI/UX', 'Dashboard'],
      budget: '$450 – $700',
      proposals: []
    },
    {
      id: 'job-2',
      category: 'development',
      posted: '2 hours ago',
      title: 'Build a responsive React landing page',
      description: 'A fast, accessible marketing website with reusable components and a polished mobile layout.',
      tags: ['React', 'TypeScript', 'Tailwind'],
      budget: '$800 – $1,200',
      proposals: []
    },
    {
      id: 'job-3',
      category: 'writing',
      posted: '1 day ago',
      title: 'Write website copy for a new tech brand',
      description: 'Create clear homepage and product page copy for an early-stage software company.',
      tags: ['Copywriting', 'SEO', 'SaaS'],
      budget: '$180 – $300',
      proposals: []
    },
    {
      id: 'job-4',
      category: 'marketing',
      posted: '3 hours ago',
      title: 'Plan a social media campaign for a D2C brand',
      description: 'Create a 4-week content calendar and ad strategy for a fast-growing consumer brand.',
      tags: ['Social Media', 'Ads', 'Strategy'],
      budget: '$500 – $900',
      proposals: []
    },
    {
      id: 'job-5',
      category: 'business',
      posted: '2 days ago',
      title: 'Build a financial model for a startup pitch',
      description: 'Create a 3-year revenue and expense model in Excel for an early-stage SaaS startup.',
      tags: ['Excel', 'Finance', 'Modeling'],
      budget: '$600 – $1,000',
      proposals: []
    },
    {
      id: 'job-6',
      category: 'ai',
      posted: '6 hours ago',
      title: 'Fine-tune a customer support chatbot',
      description: 'Improve responses and tone for an AI support assistant using sample conversations.',
      tags: ['AI', 'Chatbot', 'Prompting'],
      budget: '$700 – $1,100',
      proposals: []
    }
  ],
  workspace: {
    projectCode: '#WG-2048',
    projectTitle: 'Website redesign',
    clientName: 'Northstar Studio',
    escrowHeld: 650,
    releasedTotal: 750,
    milestones: [
      { id: 'ms-1', title: 'Discovery & strategy', amount: 300, status: 'approved' },
      { id: 'ms-2', title: 'Visual direction', amount: 450, status: 'approved' },
      { id: 'ms-3', title: 'Final development', amount: 650, status: 'in_progress' }
    ]
  }
};

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(INITIAL_DATA, null, 2), 'utf8');
  }
}

function readDb() {
  ensureDb();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (_) {
    fs.writeFileSync(DB_FILE, JSON.stringify(INITIAL_DATA, null, 2), 'utf8');
    return JSON.parse(JSON.stringify(INITIAL_DATA));
  }
}

function writeDb(data) {
  ensureDb();
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = {
  readDb,
  writeDb,
  INITIAL_DATA
};