# Repair

Reproduce the defect with safe data, identify root cause in layout/state/rendering/interaction, preserve intentional appearance. Minimal fix; prefer no redesign or new dependencies. Test the reproduction, neighboring cases and regression. If not reproducible, record conditions and uncertainty; do not pretend solved.
If the report is vague ("something is off"), start with `uiux.mjs check` to find likely causes, then reproduce in the real render before fixing.
