# Design criteria: focus, feedback, cut, check

Use the problem you observed to choose a row. Open only guides needed to make a decision. A local fix, a read-only critique or a locked design keeps its own scope; nothing here widens it.

## Method

1. **Find the focus.** Name the one number, state or action this screen exists for, for this user at this moment. Everything else is supporting evidence, navigation or noise. If two things tie, say so and ask or show both options.
2. **Choose the feedback.** Ask what the user needs to know after acting: that it was received, that it is working, that it finished, what changed, how to undo. Pick the lightest response that answers it (color, text, shape, position, then motion). See [feedback patterns](../interaction/feedback-patterns.md) and [loading](../motion/references/loading.md).
3. **Cut.** A treatment stays only if removing it loses information, grouping, state or a brand cue you can name. Decoration, duplicated values, second primary buttons, equal-weight cards and effects that only show off are candidates. Never cut a comparison baseline, a unit, an error message or a non-motion alternative.
4. **Check the result.** Every criterion below ends in something observable: a measured gap, a count of filled buttons, a state reached by keyboard, an observed transition. If you could not observe it, report it as unverified (see [quality](../../core/quality.md)).

Use product motion tokens or label timing and easing as hypotheses to test. A still cannot establish timing, curves or hidden behavior.

## Choose by situation

| Situation | Decision | Check | Guide |
| --- | --- | --- | --- |
| Changing sections disrupts orientation | Keep navigation mounted, group first entry only if useful | Interrupt twice and verify the last route and focus | [Stable frame](../information/dashboard-redesign.md#stable-frame-and-staged-entry) |
| Hierarchy is lost between themes | Separate base, structure, action and data roles | Measure adjacent colors in each theme | [Color roles](../visual/color-roles.md) |
| Work outlasts the initial press | Use measured progress only with a known total | Resolve near the indicator delay and retry failures | [Waiting](../motion/references/loading.md) |
| An action can fail or be cancelled | Define feedback, commitment and recovery | Interrupt before commitment and repeat after it | [Operations](../interaction/feedback-patterns.md) |
| Competing metrics obscure the next action | Merge duplicates, align peers, keep comparisons | Trace the action and reconcile totals against source | [Dashboard](../information/dashboard-redesign.md) |
| Layers merge or controls clip | Match geometry to available space and input | Try long labels at edges without advanced CSS | [Surface detail](../visual/surfaces.md) |
| Destinations compete with content | Trade persistent access against width, depth and frequency | Reach every destination by touch and keyboard | [Navigation](../interaction/navigation-patterns.md) |
| Movement competes with reading | Keep state cues and drop optional effects first | Repeat with reduced motion and compare results | [Motion purpose](../interaction/feedback-patterns.md#meaningful-and-optional-effects) |

The same action can call for different feedback. In a bulk editor keep the edited row in place and show a retry beside it. After submitting a single application, show a durable receipt with next steps. Check that both preserve input on failure. Keep examples original and respect asset rights.
