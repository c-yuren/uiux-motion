# Dashboard redesign: focus, rhythm, cut

Use when a dashboard or admin screen is being redesigned, audited or made to feel less like a template. Read [information](guide.md) and the [dashboard profile](../../profiles/products/dashboard.md) first; this adds a working order and a worked example. Keep the brand, locked regions and data sources the project already has.

## Working order

1. **Primary data and primary action.** Ask what decision the reader makes here. The number that informs it gets the largest type and the most space. One action follows from it and is the only filled button in that decision region; the rest are outlined or text. If the screen serves two jobs (monitor, then act), give each its own region rather than averaging.
2. **One rhythm per level.** Measure gaps between siblings. Items on the same level (cards in a row, rows in a list, sections in a column) share one gap; a different level may use a larger step from the same scale. Mixed values such as 8, 12 and 20 between equal siblings read as accident. Fix the scale before touching color.
3. **Merge repeats.** Count how often each value appears. The same total in a KPI card, a chart header and a table caption is one fact shown three times: keep the place where it is read, and keep a repeat only when the time window, unit or filter differs and the label says so. Merge near-duplicate controls (three small range pickers into one shared range).
4. **Cut decoration.** Remove promotional banners, ornamental gradients, per-card tint and icons that only repeat the label. Keep one emphasized area if it marks the primary data. Keep color for status and for the accent ([color roles](../visual/color-roles.md)).
5. **Keep what comparison needs.** Previous period, target line, zero baseline, units, denominators, last-updated time and the legend that explains a series stay. Simplifying a chart means fewer gridlines and labels, not a truncated axis, a smoothed curve that hides a spike, or a dropped comparison series.
6. **Place navigation after content is settled.** Few top-level destinations with wide content can move to a top bar; many or nested destinations keep a side rail. Choose with [navigation patterns](../interaction/navigation-patterns.md).

## Worked example (original)

A returns-desk dashboard for a warehouse lead, as found: a welcome banner with a promotion, six equal gradient cards (returns today, returns this week, overdue, refunds, restock rate, open tickets), a daily bar chart titled "Returns" with the same total above it, a table captioned "Returns (142)", gaps of 8, 12 and 20 between neighbors, and Export, New return and Refund all filled.

Decision for the lead: which returns are overdue and who needs to act. Redesigned:

- **Focus:** "Overdue returns: 14" in the largest type beside the previous week's 9, with a "Review overdue" filled button. The other metrics become a quiet row of five aligned figures with small labels.
- **Rhythm:** 16px between peer figures in a row, 32px between regions. Check at three widths for two distinct values, one per level.
- **Merge:** Caption the filtered table "Overdue returns by owner" without a count. Show the filtered total only in the lead figure. Title the chart "Returns per day, 30 days" and remove its repeated total.
- **Cut:** banner and gradients removed. Export and New return become outlined. Keep Refund in the existing action area as a secondary button with the same eligibility, selection and confirmation steps. One tint remains on the overdue figure because it is the subject and it also carries text, not color alone.
- **Keep:** previous-week baseline, zero-based bars, units and an "updated 09:40" stamp. Label stale values with their timestamp. Show missing data as unavailable, reserving 0 for a measured zero.
- **Navigation:** keep the fourteen labelled destinations in a persistent panel on wide screens and a scrollable drawer on phones. A top bar would crowd the content.

Counter-example: applying the same recipe to a five-number executive summary read once a week. The equal-weight row may be right there, because no single number dominates. Show both options rather than forcing a hero figure.

## Stable frame and staged entry

- Navigation, top bar and the selected state stay mounted when the route changes; only the content region swaps. Do not re-animate the frame on each visit.
- On first entry, if grouping helps orientation, stage ready regions together by priority: primary figure, then chart, then table. Two or three groups are enough; a long per-item cascade delays reading.
- Content must be readable and operable before any entry finishes. Expose the source value immediately to everyone. Skip count-ups where intermediate values could mislead.
- Skip the stagger on a repeat visit or a fast second click, cancel the previous entry when the user navigates again, and replace movement with a plain fade or no change under reduced motion.
- Timings come from the project's tokens or are proposed as a hypothesis.

## Acceptance

| Check | How to observe |
| --- | --- |
| One primary action | For the desk, Review overdue alone is filled. On monitoring-only views avoid inventing an action |
| One gap per level | Measure sibling gaps at three widths; each level has one value |
| No silent repeats | Count each metric once per filter, period and unit, even across different captions. Check that Refund remains reachable with the original safeguards |
| Comparison intact | Baseline, units and time window visible; axis starts where the marks need it |
| Decoration justified | For each remaining effect, say what breaks if it is removed |
| Frame stable | Record a route change: navigation geometry stays fixed as selection updates. If staged, groups never delay access |
| Reduced motion | With the preference on, no stagger or count-up; values still correct |

A static scan and one screenshot prove layout only. Motion, repeat visits and reduced motion need an actual recording or run; otherwise report them as unverified.
