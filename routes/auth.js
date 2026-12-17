'use strict';

const express = require('express');
const { readDb, writeDb } = require('../src/db');
const { hashPassword, verifyPassword, createToken, optionalAuth } = require('../src/auth');

const router = express.Router();

router.post('/signup', (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const db = readDb();

  if (db.users.some(u => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const newUser = {
    id: 'usr-' + Date.now(),
    name: String(name).trim(),
    email: normalizedEmail,
    role: role === 'client' ? 'client' : 'freelancer',
    passwordHash: hashPassword(String(password)),
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  writeDb(db);

  const safeUser = { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role };
  const token = createToken(safeUser);
  return res.status(201).json({ token, user: safeUser });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const db = readDb();
  const found = db.users.find(u => u.email === normalizedEmail);

  if (!found || !verifyPassword(String(password), found.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const safeUser = { id: found.id, name: found.name, email: found.email, role: found.role };
  const token = createToken(safeUser);
  return res.json({ token, user: safeUser });
});

router.get('/me', optionalAuth, (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  return res.json({ user: req.user });
});

module.exports = router;