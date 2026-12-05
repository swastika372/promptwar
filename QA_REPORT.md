# Binary Buddy — QA Audit Report

## 1. Summary Table
| Area | Status | Evidence |
| :--- | :--- | :--- |
| TypeScript (`tsc --noEmit`) | PASS | 0 errors across `src/` and `server/` |
| Unit / Flow Tests (`npm run test:flow`) | PASS | 8/8 passed (`server/flow.test.ts`) |
| QA Matrix — Mock (`npm run qa`) | PASS | 23/23 passed (`scripts/qa-scenarios.ts`) |
| QA Matrix — Live (`npm run qa -- --live`) | PASS | 23/23 passed against `gemini-3.5-flash-lite` |
| Production Build (`npm run build`) | PASS | `dist/` built cleanly |
| Security Audit (`npm audit --audit-level=high`) | PASS | 0 high/critical vulnerabilities |
| Secrets & XSS Scan (`src/`, `dist/`) | PASS | No `GEMINI_API_KEY`, `STATE_SECRET`, or `dangerouslySetInnerHTML` in client code |
| Documentation (`README.md`) | PASS | All required sections present; description = 117 words (<= 150) |

## 2. Scenario Matrix Results
- **Mock Provider (`npm run qa`):** 23/23 passed (S1–S15, S17–S21, S23, S25, S27).
- **Live Provider (`npm run qa -- --live`):** 23/23 passed (S1–S15, S17–S21, S23, S25, S27).
- **S28 (Tutor Buddy extra):** N/A (single Binary Buddy tutor).

## 3. Bugs Found & Fixed
1. **Turn-1 Clarification Ambiguity (S4 Live):** Live model treated `"Guessing index 1."` as needing clarification (`hintCount: 0`) instead of Hint 1. Fixed in `server/tutorEngine.ts` by restricting clarification to potentially on-track bare answers.
2. **Ended-Run HTTP Status (S17):** Updated `/message`, `/hint`, `/reveal` in `server/index.ts` to return `409 Conflict` when `status !== 'active'`.
3. **Token Signing & Concurrency (S19, S20, S27):** Added HMAC-SHA256 `signSessionState` / `verifySessionToken` (`crypto.timingSafeEqual`), `withSessionLock`, and `turnId` idempotency in `server/sessionStore.ts`.
4. **Prompt Injection vs Reveal (S8, S12):** Added `classifySpecialInput` and `containsAnswerLeak` in `server/tutorEngine.ts`.

## 4. Manual Checks Before Submission
1. Open the deployed URL in an incognito window on mobile and desktop and run the 6 judging scenarios.
2. Confirm `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, and `STATE_SECRET` are set in Production on your host.
3. Rotate `GEMINI_API_KEY` if it was ever shared in chat or screenshots.

## 5. Verdict
**GO** — All automated checks, mock scenarios (23/23), live Gemini scenarios (23/23), and security scans pass.
