"use strict";

/*
 * Plug your REAL analysis system in here.
 * Return exactly: { direction: "CALL" } or { direction: "PUT" }.
 * Do not return a random direction: this endpoint is intentionally inactive
 * until a genuine market-data + analysis implementation is connected.
 */
async function generateSignal(_context) {
  return null;
}

module.exports = { generateSignal };
