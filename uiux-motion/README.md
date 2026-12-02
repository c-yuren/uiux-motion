# Legacy motion tooling

The active skill is [uiux-design](../uiux-design/SKILL.md). This directory is **not** a skill and contains no logic of its own: `scripts/motion.mjs`, `scripts/browser.mjs` and `scripts/core.mjs` only forward to `uiux-design/modules/motion/scripts/`, so existing commands such as `node uiux-motion/scripts/motion.mjs init` keep working.

The reference material, schemas, playground and tests now live only under [`uiux-design/modules/motion/`](../uiux-design/modules/motion/guide.md). New work should use the unified `.uiux/` registry via `uiux-design/scripts/uiux.mjs`. Do not run both registry writers as if they synchronize automatically; migration (`uiux.mjs migrate`) is a one-time copy, not live sync.

You can delete this directory once nothing in your projects calls `uiux-motion/scripts/*`.
