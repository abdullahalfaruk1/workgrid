'use strict';

const express = require('express');
const { readDb, writeDb } = require('../src/db');
const { optionalAuth } = require('../src/auth');

const router = express.Router();

router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim().toLowerCase();
  const db = readDb();

  const jobs = db.jobs.filter(job => {
    const matchCategory = !category || job.category === category;
    const text = [job.title, job.description, job.category, ...(job.tags || [])].join(' ').toLowerCase();
    const matchQuery = !q || text.includes(q);
    return matchCategory && matchQuery;
  });

  return res.json(jobs);
});

router.post('/', optionalAuth, (req, res) => {
  const { title, category, budget, tags, description } = req.body || {};
  if (!title || !description || !budget) {
    return res.status(400).json({ error: 'Title, budget, and description are required.' });
  }

  const db = readDb();
  const newJob = {
    id: 'job-' + Date.now(),
    category: String(category || 'development').toLowerCase(),
    posted: 'Just now',
    title: String(title).trim(),
    description: String(description).trim(),
    tags: Array.isArray(tags) && tags.length ? tags.map(t => String(t).trim()) : ['General'],
    budget: String(budget).trim(),
    author: req.user ? req.user.name : 'Verified Client',
    proposals: []
  };

  db.jobs.unshift(newJob);
  writeDb(db);
  return res.status(201).json(newJob);
});

router.post('/:id/apply', optionalAuth, (req, res) => {
  const { bid, note } = req.body || {};
  if (!bid || !note) {
    return res.status(400).json({ error: 'Bid amount and cover note are required.' });
  }

  const db = readDb();
  const job = db.jobs.find(j => j.id === req.params.id);
  if (!job) {
    return res.status(404).json({ error: 'Project not found.' });
  }

  const proposal = {
    id: 'prop-' + Date.now(),
    freelancer: req.user ? req.user.name : 'Guest Freelancer',
    bid: Number(bid),
    note: String(note).trim(),
    submittedAt: new Date().toISOString()
  };

  job.proposals = job.proposals || [];
  job.proposals.push(proposal);
  writeDb(db);

  return res.status(201).json({ message: 'Proposal submitted', proposal });
});

module.exports = router;