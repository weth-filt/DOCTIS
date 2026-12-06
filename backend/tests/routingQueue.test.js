const { test } = require("node:test");
const assert = require("node:assert/strict");
const Job = require("../models/RoutingJob"), Control = require("../models/RoutingControl");
const queue = require("../services/routing/routingQueue");
const config = { enabled: true, hospitalIds: ["synthetic"], maxAttempts: 6, leaseMs: 30000 };

test("disabled or paused routing never claims a job or spends an attempt", async t => {
  let writes = 0;
  t.mock.method(Job, "findOneAndUpdate", () => { writes++; throw new Error("Unexpected claim"); });
  t.mock.method(Control, "findById", () => ({ session: () => ({ lean: async () => ({ paused: true }) }) }));
  assert.equal(await queue.claim({ config: { ...config, enabled: false } }), null);
  assert.equal(await queue.claim({ config }), null);
  assert.equal(writes, 0);
});

test("pause after claim returns the same job without consuming its retry budget", async t => {
  let write;
  t.mock.method(Job, "updateOne", async (filter, update) => { write = { filter, update }; return { modifiedCount: 1 }; });
  const now = new Date("2026-12-05T00:00:00Z"), job = { _id: "fixture", leaseToken: "current-lease", attempts: 1 };
  assert.equal(await queue.retry(job, "ROUTING_PAUSED", { config, now }), true);
  assert.deepEqual(write.filter, { _id: job._id, status: "running", leaseToken: job.leaseToken });
  assert.equal(write.update.$inc.attempts, -1);
  assert.equal(write.update.$set.status, "queued");
  assert.equal(write.update.$set.leaseToken, null);
  assert.equal(write.update.$set.nextAttemptAt, now);
});

test("age promotion precedes priority, ties retain FIFO ordering", async t => {
  const calls = [], now = new Date("2026-12-05T01:00:00Z");
  t.mock.method(Control, "findById", () => ({ session: () => ({ lean: async () => null }) }));
  t.mock.method(Job, "findOneAndUpdate", (filter, update, options) => { calls.push({ filter, update, options }); return { lean: async () => calls.length === 1 ? null : { _id: "claimed" } }; });
  assert.deepEqual(await queue.claim({ config, now }), { _id: "claimed" });
  assert.equal(calls[0].filter.createdAt.$lte.toISOString(), "2026-12-05T00:30:00.000Z");
  assert.deepEqual(calls[0].options.sort, { createdAt: 1, _id: 1 });
  assert.deepEqual(calls[1].options.sort, { priority: -1, createdAt: 1, _id: 1 });
  assert.equal(calls[1].filter.attempts.$lt, config.maxAttempts);
});
