"use strict";

/*
 * Official broker integration placeholder.
 * Implement this only with a broker API that you are authorized to use.
 * Must return { ok: true, orderId: "..." } only after the broker confirms an order.
 */
async function executeTrade(_order) {
  throw new Error("Connect an authorized broker API in broker-adapter.js first.");
}
module.exports = { executeTrade };
