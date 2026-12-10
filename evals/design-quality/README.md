# Design-quality evaluation

The existing-project evaluations show the skill keeps agents safe (locks, scope, dirty files, proposals), but pass rates barely separate skill from no skill (26/27 vs 25/27, 15/16 vs 14/16) while runs take about twice as long. Those cases mostly check that nothing bad happened. This set asks the other question: **is the rendered result better designed?**

## Protocol

1. For each task in `tasks.json`, run the same prompt twice from the same starting state: once with only this skill visible, once with no UIUX skill installed. Same model, same tools, same time limit. Run each configuration at least 3 times.
2. Render every output at each width listed for the task (light mode; dark mode too when the task says so) and take full-page screenshots with a headless browser. Record console errors and horizontal overflow.
3. Strip anything that reveals the configuration (file names, comments, reports). Pair one skill output with one baseline output for the same task and shuffle left/right.
4. A grader that did not run the task (a person, or a separate agent that sees only the screenshots and the task brief) picks the better one on each criterion in `rubric` below, or "tie", and writes one sentence why.
5. Report per task: wins / ties / losses for the skill, the hard-check failures for each configuration, and mean time and tokens.

Treat a difference smaller than one win per three pairs as noise. A task where the skill never wins is a candidate for cutting guidance, not only adding it.

## Rubric

Each pair is judged on these criteria. Hard checks are pass/fail and are counted, not judged.

| Criterion | Question for the grader |
| --- | --- |
| Hierarchy | Can you tell in 5 seconds what matters most and where to act? |
| Fit | Does the visual direction suit the stated audience and purpose, rather than a generic template? |
| Legibility | Are size, line length, line height and contrast comfortable at each width? |
| States | Are empty, loading, error and focus states present where the task needs them, and do they look intentional? |
| Consistency | Do spacing, radius, type scale and colour follow a visible system? |
| Restraint | Is every decoration and animation earning its place? |

Hard checks: no console errors; no horizontal overflow at any listed width; body text contrast at least 4.5:1; visible keyboard focus; motion respects `prefers-reduced-motion`; for `zh-Hant` tasks, no faux italic or negative letter-spacing on Chinese text, and body line height of at least 1.5.

## Keep it unseen

Do not change the skill by copying wording or fixes from a specific task here. If a change is tuned against these tasks, write new ones before measuring again, as with the trigger sets.
