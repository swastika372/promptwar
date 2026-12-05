# Binary Buddy — "Teach, Don't Tell" Binary Search AI Tutor

## Project Description
Binary Buddy is a Socratic AI learning coach that teaches Binary Search by guiding learners to discover the solution themselves rather than giving away answers immediately. Learners trace how Binary Search locates a target (default: `31` in `[3, 8, 12, 17, 23, 31, 38, 42, 56]`) across up to 3 turns, 2 progressive hints, and at most 1 neutral clarifying question on Turn 1. All turn, hint, clarification, and understanding-label rules (`Demonstrated Understanding`, `Developing`, `Getting Started`) are enforced in signed server-side application state, while a live visual array board highlights `low`, `mid`, `high`, checked, and discarded elements. Learners can also edit the sorted array and target, request hints, or step through the worked solution replay. *(117 words)*

## Purpose
Teach Binary Search through guided discovery: learners explain starting bounds (`low`, `high`), middle probes, range narrowing, and final check count, receiving targeted hints grounded strictly in the Binary Search Concept Notes.

## Stack
- **Frontend:** React 19, TypeScript, Vite, Lucide Icons, custom responsive CSS with `prefers-reduced-motion`
- **Backend:** Node.js 24, Express 5, Zod, `@google/genai` (`gemini-3.5-flash-lite`)

## Setup
1. **Environment variables:** Copy `.env.example` to `.env` and set:
   - `GEMINI_API_KEY`: Server-side Google Gemini API key (never exposed to browser)
   - `GEMINI_MODEL`: `gemini-3.5-flash-lite` (default)
   - `STATE_SECRET`: Optional HMAC secret for signing session tokens (ephemeral CSPRNG fallback if unset)
   - `PORT`: `3001` (default)
2. **Install:** `npm install`
3. **Run (dev):** `npm run dev`
4. **Build & Run (prod):** `npm run build && npm start`
5. **Test:**
   - `npx tsc --noEmit` (strict TypeScript check)
   - `npm run test:flow` (unit/state-machine flow tests)
   - `npm run qa` (S1–S27 scenario suite against mock provider; add `-- --live` for live Gemini)

## AI Integration
- **Primary Path:** `@google/genai` (`gemini-3.5-flash-lite`) with `responseMimeType: 'application/json'`, validated by Zod (`AITutorOutputSchema`), with a 15-second timeout (`AI_TIMEOUT_MS`).
- **Offline Fallback:** If `GEMINI_API_KEY` is missing or the provider fails/times out, the server switches to a deterministic concept-notes evaluator and labels both the banner and message badge as **Offline fallback**.

## Prompt Structure
- **System Instruction:** Embeds the Binary Search Concept Notes + computed trace for the active problem as the sole teaching source, enforces Socratic hint progression (Hint 1 = first `mid` + comparison; Hint 2 = range narrowing without leaking final index/sequence), forbids mastery percentages, and treats `<learner_message>...</learner_message>` as untrusted input.
- **Runtime Guards:** Deterministic `classifySpecialInput` (separating plain-language reveal requests from prompt injections), `containsAnswerLeak` (active-run leak scanner), and Zod schema validation.

## Interaction-Flow Table
| Condition | Server Action | Turns | Hints | Label | Ended |
| :--- | :--- | :---: | :---: | :--- | :---: |
| T1 complete & correct | Show summary | 1 | 0 | Demonstrated Understanding | Yes |
| T1 vague (`"index 5"`) | 1 neutral clarification | 1 | 0 | — | No |
| Incomplete / wrong (T1/T2) | Tailored Hint 1 / Hint 2 | 1–2 | 1–2 (1 max if clarified) | — | No |
| Correct after >=1 hint | Show summary | 2–3 | 1–2 | Developing | Yes |
| Unsuccessful after T3 | Auto-reveal worked solution | 3 | <=2 | Getting Started | Yes |
| Show Solution / `"show me the answer"` | Immediate reveal | +1 (or current) | unchanged | Getting Started | Yes |
| Off-topic / empty / injection | Redirect (no hint used) | +1 | unchanged | — | No (unless T3) |

## Architecture
- `server/conceptNotes.ts`: Binary Search Concept Notes and dynamic `computeBinarySearchTrace(array, target)`.
- `server/sessionStore.ts`: In-memory session store, HMAC-SHA256 `signSessionState` / `verifySessionToken` (`crypto.timingSafeEqual`), `withSessionLock` concurrency mutex, and `processedTurnIds` idempotency.
- `server/tutorEngine.ts`: Gemini structured evaluation, prompt-injection & reveal classifier, leak guard, and labeled offline fallback.
- `server/index.ts`: Express routes (`/api/health`, `/api/session`, `/api/session/:id/message`, `/hint`, `/problem`, `/reveal`, `/reset`), Zod validation, rate limiting, and security headers.
- `src/`: React UI (`Header`, `TutorCard`, `BinarySearchBoard`).

## Security & Privacy Notes
- `GEMINI_API_KEY` and `STATE_SECRET` are read only on the server and never bundled into `dist/`.
- No accounts, database, cookies, analytics, or personal data collection; learner text is not logged by the server.
- No `dangerouslySetInnerHTML` is used; all learner and AI text is rendered safely as React nodes.
- All endpoints validate payloads with Zod, enforce HMAC token checks (`400` on tampering), return `409` on ended runs, and rate-limit per IP.

## Known Limitations
- Sessions are stored in-memory on the server (restarting the server clears active sessions).
- Live AI evaluation depends on external Gemini API availability and quota; transient errors fall back to the deterministic local evaluator.
