# Feedback patterns: trigger to recovery

Use when designing or reviewing how a control answers the user: switch, slider, hold-to-confirm, button that becomes progress, upload, save or favorite, search, menu, segmented control. For each operation state the trigger, the feedback, the completion, what happens on interruption and how to recover. Functional state never depends on an animation finishing ([interaction](guide.md)). Loaders are in [loading](../motion/references/loading.md); timing and gates are in the [motion](../motion/guide.md) references.

## Operations

| Operation | Trigger and feedback | Completion | Interruption and recovery |
| --- | --- | --- | --- |
| Switch | Press or Space/Enter; thumb moves from where it is, track changes, state word or icon where meaning is unclear | New state is applied and visible; if it needs the server, show pending on the switch | Reversing mid-move retargets; failure returns the switch to the confirmed state with a message |
| Slider / drag to select | Thumb follows the pointer; value readout and fill update with it; arrows adjust by step | Value committed on release or on a debounce the user can perceive | Escape cancels a drag to the starting value; min and max clamp; a late response does not move the thumb |
| Hold to confirm | See below | Only a completed hold or explicit dialog confirmation can commit | Early release, blur or cancel aborts without acting |
| Button to progress | Press: label changes to the verb in progress, [pending guard](../motion/references/loading.md#skeleton-handoff-and-button-to-progress) blocks repeat submission | Done state with text, then settles | Failure restores the button and shows the error; retry is one tap |
| Drag and drop upload | Hover with a file shows a drop target ("Release to add files"); drop lists files ready with count and size before explicit Upload | Each file shows its own result; a summary says how many succeeded | Cancel before upload keeps nothing; partial failure lists failures and retries only them; a click-to-browse path exists for everyone |
| Save, favorite, bookmark | Icon state and count change immediately (optimistic) with a text or accessible state | Confirmed when the server agrees | On failure roll the icon and count back and say why; rapid toggles end in the last state; a stale reply never overwrites |
| Copy | After clipboard success show "Copied" briefly | Reverts on its own | Clipboard denied: say so and offer manual select |
| Search expand | Activate a labelled trigger to focus the labelled field. Wait for IME composition to finish before searching | Results appear; empty result says so | Escape or blur with no text collapses it; with text it stays. Ignore stale results and retain the query on retry |
| Action menu | Opens from its trigger, at the edge it has room for ([surfaces](../visual/surfaces.md)) | Choosing runs the action and closes | Escape closes and returns focus; destructive items require confirmation before acting |
| Segmented control / tabs | Selected marker moves to the chosen item; content changes at once | New panel visible and marked current | Rapid taps end on the last one; arrow keys move the selection |
| Resizable panel | Handle follows the pointer, cursor and focus ring visible | Size persists if the product says so | Min and max clamp; keyboard arrows resize; double-click or a button resets |
| Publish or submit | Button becomes "Publishing…" with progress; inputs stay | Confirmation with what happened and where | Failure keeps the input and offers retry; double-click sends once |

## Hold to confirm

For a costly action, show the target and consequence ("Hold to delete 3 files"). Keep the hold shortcut separate from a visible **Review deletion** button.

- **Interruption never acts.** Track one pointer and target from press to threshold. Accept only the primary pointer and lock the target for that gesture. Early release, pointer cancel, leaving the control, lost capture, focus loss, window blur or hiding the tab invalidates the gesture, clears its timer and resets the fill. Ignore late timers and every click on the hold surface, including synthetic clicks after release or cancellation.
- **Equivalent without holding.** Click, tap, Enter or Space on Review deletion opens a dialog naming the files and consequence. Focus Cancel first. Escape or Cancel closes it and restores focus without acting. Only explicit Confirm in that dialog authorizes deletion. Undo, when supported, follows success and never substitutes for confirmation.
- **One action.** At the threshold recheck the active gesture and target. Both valid paths use one atomic commit guard before dispatch. Consume the authorization once, reject repeats while pending and after success, and require fresh confirmation on failure. Announce the result and move focus to a surviving row or heading if the trigger disappears.
- **Reduced motion.** Use a text countdown in place of the sweep. Elapsed hold time controls the threshold independently of animation.

## Meaningful and optional effects

Sort every effect before adding it.

| Tier | Carries | Examples | Rule |
| --- | --- | --- | --- |
| Meaningful | State change, origin, continuity, progress or confirmation | Thumb travelling, menu growing from its trigger, a tab marker gliding, a fill during a hold, skeleton keeping its place | Keep; make it interruptible and give a static equivalent |
| Optional | Character, delight | Switch squash, magnetic pull toward the pointer, tilt with drag speed, liquid fill on a heart, springy overshoot | Add only when the product tone wants it; low frequency only; never on destructive or high-frequency controls; skip on touch where the pointer cues do not exist |
| Remove | Nothing the user needs | Motion repeated on every list item, decoration that delays reading | Cut |

Rhythm: respond at once and make the movement short and quiet; let the effect that the user can cause themselves (a drag) follow their input exactly, and let the effect the system causes (a result arriving) be gentler. Exact durations and curves are project tokens or tuned hypotheses.

Reduced motion keeps the feedback and drops the movement: color, text, shape or position changes happen instantly, a toggle swaps state without squash, a menu appears without growing, magnetic and tilt effects are off, and progress is a value, not a sweep.

## Repeats and stale answers

Guard submissions before dispatch, including programmatic calls. For reversible edits, serialize or coalesce writes to the latest intent and ignore stale responses, including errors. A response ID alone cannot prevent duplicate writes. Send an idempotency key with a submit when the server supports it. Optimistic changes carry a rollback. Test: double-click, click then immediately reverse, offline, slow reply arriving after a newer action, navigation away mid-request.

## Acceptance

| Case | Expected, observable |
| --- | --- |
| Early release, pointer cancel, leave, blur or hidden tab, then synthetic click and late timer | Zero deletes, fill reset |
| Completed hold, then synthetic click and second press | Exactly one delete |
| Review deletion by click or keyboard, then Cancel or Escape | Zero deletes, focus restored |
| Review deletion, then Confirm twice | Exactly one delete, result announced |
| Keyboard only | Every operation completes without a long press or drag |
| Reduced motion on | Same outcomes, no squash, tilt, magnet or sweep |
| Two quick favorites then a slow first reply | Final icon and count match the last click and the server |
| Upload of three files, one fails | Summary says 2 of 3, failure reason shown, retry resends one |
| Menu near the bottom edge | Opens upward or fits; fully visible |
| Every effect | Can be assigned to a tier; optional ones can be turned off without losing information |

Counter-example: a magnetic pull added to a destructive "Delete" button. It helps no one and makes the wrong click easier.
