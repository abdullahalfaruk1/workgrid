'use strict';

const express = require('express');

const router = express.Router();

let cachedRate = {
  USD: 1,
  BDT: Number(process.env.USD_TO_BDT_FALLBACK || 119.5),
  updated: new Date().toISOString(),
  source: 'fallback'
};
let lastFetchTime = 0;

router.get('/', async (_req, res) => {
  const now = Date.now();
  // Cache for 30 minutes
  if (now - lastFetchTime < 30 * 60 * 1000 && cachedRate.source === 'live') {
    return res.json(cachedRate);
  }

  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD');
    if (response.ok) {
      const json = await response.json();
      if (json && json.rates && json.rates.BDT) {
        cachedRate = {
          USD: 1,
          BDT: Number(json.rates.BDT),
          updated: new Date().toISOString(),
          source: 'live'
        };
        lastFetchTime = now;
      }
    }
  } catch (_) {
    // Keep fallback or previous cached rate if offline
  }

  return res.json(cachedRate);
});

module.exports = router;