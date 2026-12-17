import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { loadApp, pipeline, syntheticChat } from '../scripts/bench_long_chat.mjs';

// Captured from the unmodified application before optimization.
const expected = '14a687eafd0f87564cebd6e5ae516868347a4b986dabae97da73234d2ac2844e';
const { times, ...output } = pipeline(loadApp(), syntheticChat(5000));
const actual = createHash('sha256').update(JSON.stringify(output)).digest('hex');
assert.equal(actual, expected, 'Synthetic pipeline output changed');
