import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

/**
 * Mirror of shouldAcceptMissionStatus in src/lib/mission-socket.ts.
 * Kept as a pure node:test so el dashboard no dependa de un bundler para este watermark.
 */
const STATUS_RANK = {
  pending: 0,
  paused: 1,
  running: 2,
  completed: 3,
  failed: 3,
};

function shouldAcceptMissionStatus(current, incoming) {
  if (current === null) {
    return true;
  }
  return STATUS_RANK[incoming] >= STATUS_RANK[current];
}

describe('shouldAcceptMissionStatus', () => {
  it('acepta el primer status', () => {
    assert.equal(shouldAcceptMissionStatus(null, 'pending'), true);
    assert.equal(shouldAcceptMissionStatus(null, 'running'), true);
  });

  it('rechaza un snapshot pending tras running', () => {
    assert.equal(shouldAcceptMissionStatus('running', 'pending'), false);
  });

  it('acepta completed tras running', () => {
    assert.equal(shouldAcceptMissionStatus('running', 'completed'), true);
  });

  it('no permite resucitar running tras completed', () => {
    assert.equal(shouldAcceptMissionStatus('completed', 'running'), false);
  });
});
