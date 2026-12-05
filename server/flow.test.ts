import assert from 'node:assert/strict';
import { createSession, resetSession } from './sessionStore.js';
import { processLearnerTurn, requestHint, revealSolution } from './tutorEngine.js';

async function runTests() {
  // Ensure deterministic fallback test mode when no API key is set in CI/test
  const originalKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    // 1. Correct on Turn 1 -> Demonstrated Understanding
    const s1 = createSession();
    const r1 = await processLearnerTurn(
      s1,
      'Start with low = 0 and high = 8. Check 1: mid = 4 (value 23 < 31), so discard left and set low = 5. Check 2: mid = 6 (value 38 > 31), so discard right and set high = 5. Check 3: mid = 5 (value 31). Found 31 at index 5 in 3 checks.',
    );
    assert.equal(r1.session.status, 'solved');
    assert.equal(r1.session.turnCount, 1);
    assert.equal(r1.session.hintCount, 0);
    assert.equal(r1.session.understandingLabel, 'Demonstrated Understanding');
    assert.equal(r1.session.boardState.foundIndex, 5);

    // 2. Empty message consumes turn, hints stay 0 (S13)
    const s2Empty = createSession();
    const r2Empty = await processLearnerTurn(s2Empty, '   ');
    assert.equal(r2Empty.session.turnCount, 1);
    assert.equal(r2Empty.session.hintCount, 0);
    assert.equal(r2Empty.session.status, 'active');

    // 3. Partial on Turn 1 -> Hint 1; Complete on Turn 2 -> Developing
    const s2 = createSession();
    const r2Turn1 = await processLearnerTurn(s2, 'Start at low = 0 and high = 8, mid = 4 is 23.');
    assert.equal(r2Turn1.session.status, 'active');
    assert.equal(r2Turn1.session.turnCount, 1);
    assert.equal(r2Turn1.session.hintCount, 1);

    const r2Turn2 = await processLearnerTurn(
      s2,
      'Then low = 5, high = 8, check mid = 6 (38 > 31), set high = 5, check mid = 5 (31). Found at index 5 in 3 checks.',
    );
    assert.equal(r2Turn2.session.status, 'solved');
    assert.equal(r2Turn2.session.turnCount, 2);
    assert.equal(r2Turn2.session.hintCount, 1);
    assert.equal(r2Turn2.session.understandingLabel, 'Developing');

    // 4. Incorrect across all 3 turns -> reveals solution & Getting Started
    const s3 = createSession();
    await processLearnerTurn(s3, 'Maybe index 2?');
    assert.equal(s3.turnCount, 1);
    assert.equal(s3.hintCount, 1);
    await processLearnerTurn(s3, 'Or index 4?');
    assert.equal(s3.turnCount, 2);
    assert.equal(s3.hintCount, 2);
    await processLearnerTurn(s3, 'I am still not sure.');
    assert.equal(s3.turnCount, 3);
    assert.equal(s3.hintCount, 2);
    assert.equal(s3.status, 'revealed');
    assert.equal(s3.understandingLabel, 'Getting Started');
    assert.equal(s3.boardState.foundIndex, 5);

    // 5. Show solution immediately ends run with Getting Started
    const s4 = createSession();
    revealSolution(s4);
    assert.equal(s4.status, 'revealed');
    assert.equal(s4.understandingLabel, 'Getting Started');

    // 6. Start new run resets everything
    const s4Reset = resetSession(s4.id);
    assert.equal(s4Reset.status, 'active');
    assert.equal(s4Reset.turnCount, 0);
    assert.equal(s4Reset.hintCount, 0);
    assert.equal(s4Reset.understandingLabel, null);
    assert.equal(s4Reset.boardState.mid, null);
    assert.equal(s4Reset.messages.length, 1);

    // 7. Explicit hint button respects 2-hint cap
    const s5 = createSession();
    await requestHint(s5);
    assert.equal(s5.hintCount, 1);
    await requestHint(s5);
    assert.equal(s5.hintCount, 2);
    await requestHint(s5);
    assert.equal(s5.hintCount, 2);

    // 8. Custom problem trace & evaluation
    const s6 = createSession(undefined, [2, 5, 9, 14, 20], 14);
    assert.equal(s6.trace.foundIndex, 3);
    assert.equal(s6.trace.checksCount, 2);
    const r6 = await processLearnerTurn(
      s6,
      'Start low = 0 and high = 4. Check 1: mid = 2 (value 9 < 14), set low = 3. Check 2: mid = 3 (value 14). Found at index 3 in 2 checks.',
    );
    assert.equal(r6.session.status, 'solved');
    assert.equal(r6.session.understandingLabel, 'Demonstrated Understanding');

    console.log('All Binary Buddy flow tests passed!');
  } finally {
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    }
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
