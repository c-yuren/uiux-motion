# Loading and waiting

Use when a screen, control or upload has to show that something is in progress. Start from what is actually known about the wait, then pick the loader. Read [patterns](patterns.md) (Progress, Skeleton) and [quality](quality.md) for gates.

## Choose by what is known

| Situation | Show | Why | Avoid |
| --- | --- | --- | --- |
| Measurable: bytes sent, steps done, items processed | Determinate bar or ring with the real value, optionally the number | Lets people judge time and decide to wait or cancel | Any percentage not derived from the source; a bar that stalls at 99% on a timer |
| Unknown duration, short to medium | Indeterminate loop in or beside the thing that is waiting, plus a text label | Says "working" without promising a time | A count or fill that implies progress |
| Finishes almost instantly | Delay only the indicator. Cancel its timer on settlement and deliver the result immediately, even just after it appears | Reduces flashes | Any minimum dwell or waiting for a loop to end |
| Page or list content is coming | Skeleton that matches the final layout | Reserves space, reduces layout shift, shows what is coming | Skeleton of a layout that differs from the result; a skeleton that loops for many seconds with no message |
| Button action | Button label changes in place (for example to "Saving") with a small loop or progress, use the pending guard below | Acknowledges the press where the eyes already are | A second click firing the request again |

## Match the signal to the work

| Group | Loops | Use | Trade-off |
| --- | --- | --- | --- |
| Determinate | Count ring, Glide bar | Uploads, imports, multi-step work | Needs a real number; pair with text for accessibility |
| Compact orbit | Comet, Spin, Rings, Infinity, Atom, Echo | Unknown wait inside a button, chip or card | Tiny and cheap, but identical to every other spinner; only a brand reason justifies a novel one |
| Pulse and rhythm | Pulsing dots, Bounce, Wave, Bloom, Tiles, Matrix | Assistant or audio processing, playful products, ambient waiting | More paint; can feel frivolous in finance or health; Matrix and similar grids cost the most |
| Fill and drain | Liquid tide, sand hourglass | Waits that truly have a fixed length (a timer, a cooldown) | Implies a known end; misleading for unknown waits |
| Directional | Shift (chevrons) | Moving on, syncing or transferring direction | Reads as "next" rather than "wait" if placed near navigation |

Reuse a familiar family where the meaning fits. Switch from real byte progress to a labelled indeterminate state when processing continues without a known total.

## Skeleton handoff and button to progress

- **Skeleton to content.** Keep the same boxes. The real content replaces placeholders in place, without moving neighbors, ideally with a brief crossfade. If the response is empty, swap to the empty state, not a blank skeleton. If it fails, show an error with retry in the same area.
- **Button to progress.** Keep the size and position stable. Use a focusable button with `aria-disabled="true"` while pending and an adjacent persistent `role="status"` for working, success and failure. Keep focus on the button. ARIA alone does not block input.
- **Pending guard.** Route pointer, keyboard, form and programmatic activation through one command. Check and set pending synchronously before dispatch. Ignore repeats. Only the active request can update the result, clear pending and restore activation for retry. A successful one-shot action stays settled. If using native disabled instead, move focus to a stable nearby summary before disabling and announce changes through the separate live status. Keep cancellation and retry reachable when available.

## Outcomes that need a visible result

| Case | Result to show |
| --- | --- |
| Nothing returned | Empty state that says so and offers the next step, not a loader that disappears |
| Cancel | Stops the work, shows it stopped, keeps what the user already entered; partial server work is described honestly |
| Timeout | A message with retry after a threshold the project chooses; the loader does not spin indefinitely |
| Some items failed in a multi-file upload | List which succeeded and which failed with the reason; offer retry for the failed ones only; never show a single "done" |
| Retry | Restores the pending state; the previous error clears; repeated taps produce one request |
| Stale response | A late answer for an earlier request is ignored |

## Motion, reduced motion and cost

Loops run continuously, so keep them small, pause them offscreen and when the tab is hidden, and prefer transform and opacity. Under reduced motion replace the loop with a static indicator and a text label such as "Loading…" (or a slow, non-moving state change for determinate bars), and expose the state as a status message. Do not use a loop as the only signal. Durations and easing come from the project's motion tokens.

## Counter-examples

- A count ring that climbs on a timer while the server has reported nothing: it invents progress, so use an indeterminate loop with a label.
- A loader held for a fixed time after the data has arrived so the animation can finish: it forces a wait, so show the content.
- A decorative grid loader in a tax or medical form: the tone is wrong and the cost is high; use a small plain indicator and text.
- A skeleton for a layout that the real page never produces: it promises content that does not arrive.

## Acceptance

| Check | How to observe |
| --- | --- |
| Honest | With a mocked source at 0%, 37% and 100%, the shown value equals the source; an unknown wait never shows a number |
| Indicator boundary | Resolve just before, at and just after the reveal timer. In all three cases render on settlement with no minimum dwell or late indicator |
| Layout stable | Skeleton-to-content swap leaves neighbors in place (measure shift) |
| Failure paths | Empty, cancel, timeout, partial failure and retry each reach a distinct visible result |
| Reduced motion | Preference on: no moving loop; label and status still present |
| Repeat | While pending, keyboard, pointer and programmatic repeats together dispatch once. A stale result cannot unlock a newer request. Verify focus and announcements on failure and retry |
| Cost | Profile on target hardware with the loader on a long wait, or mark cost unverified |
