'use strict';

const express = require('express');
const { readDb, writeDb, INITIAL_DATA } = require('../src/db');

const router = express.Router();

router.get('/', (_req, res) => {
  const db = readDb();
  return res.json(db.workspace);
});

router.post('/milestones/:id/approve', (req, res) => {
  const db = readDb();
  const ws = db.workspace;
  const milestone = ws.milestones.find(m => m.id === req.params.id);

  if (!milestone) {
    return res.status(404).json({ error: 'Milestone not found.' });
  }

  if (milestone.status !== 'approved') {
    milestone.status = 'approved';
    ws.escrowHeld = Math.max(0, ws.escrowHeld - milestone.amount);
    ws.releasedTotal += milestone.amount;
    writeDb(db);
  }

  return res.json(ws);
});

router.post('/reset', (_req, res) => {
  const db = readDb();
  db.workspace = JSON.parse(JSON.stringify(INITIAL_DATA.workspace));
  writeDb(db);
  return res.json(db.workspace);
});

module.exports = router;