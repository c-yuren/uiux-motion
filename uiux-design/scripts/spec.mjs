import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validate, build, checkHtml, approve, extract } from "./spec-core.mjs";
import { fromDtcg, toCss, toTailwind, toTailwind3, toDtcg } from "./tokens-core.mjs";

const example = fileURLToPath(new URL("../assets/defaults/design-spec.example.json", import.meta.url));
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const opt = (args, name) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};
const usage =
  'Usage: spec.mjs init OUT.json | validate SPEC.json | build SPEC.json OUT.html | check SHEET.html | approve SPEC.json --by NAME --quote "user\'s words" [--html OUT.html] | import TOKENS.json OUT.json [--dark DARK.json] | export SPEC.json css|tailwind|tailwind3|dtcg [OUT]';
// Import and export need valid tokens; component problems matter only for build.
const tokenOnly = ({ errors, warnings }) => ({
  errors: errors.filter((e) => !/^component|^components/.test(e)),
  warnings: [
    ...warnings,
    ...errors.filter((e) => /^component|^components/.test(e)).map((e) => e + " (needed for build)"),
  ].slice(0, 6),
});
const EXPORTS = {
  css: toCss,
  tailwind: toTailwind,
  tailwind3: toTailwind3,
  dtcg: (s) => JSON.stringify(toDtcg(s), null, 2) + "\n",
};
const report = ({ errors, warnings }) => {
  for (const w of warnings) console.error("warning: " + w);
  for (const e of errors) console.error("error: " + e);
  if (errors.length) process.exitCode = 1;
};
try {
  const [cmd, ...a] = process.argv.slice(2);
  switch (cmd) {
    case "init": {
      if (!a[0]) throw Error(usage);
      if (fs.existsSync(a[0])) throw Error(`Refusing to overwrite ${a[0]}`);
      fs.copyFileSync(example, a[0]);
      console.log(`Wrote ${a[0]}. Replace the neutral example tokens with the project's own, then run build.`);
      break;
    }
    case "validate": {
      const r = validate(read(a[0]));
      report(r);
      if (!r.errors.length) console.log("Spec is valid.");
      break;
    }
    case "build": {
      if (!a[0] || !a[1]) throw Error(usage);
      const html = build(read(a[0]));
      fs.writeFileSync(a[1], html);
      const r = checkHtml(html);
      report(r);
      console.log(
        `Wrote ${a[1]} (${Math.round(html.length / 1024)} KB). Status: ${extract(html).approval.status}. Stop here and ask the user to review it.`,
      );
      break;
    }
    case "check": {
      const r = checkHtml(fs.readFileSync(a[0], "utf8"));
      report(r);
      if (!r.errors.length) console.log(`Sheet is consistent. Approval status: ${r.spec.approval.status}.`);
      break;
    }
    case "approve": {
      const spec = approve(read(a[0]), { by: opt(a, "--by"), quote: opt(a, "--quote"), at: new Date().toISOString() });
      fs.writeFileSync(a[0], JSON.stringify(spec, null, 2) + "\n");
      const out = opt(a, "--html");
      if (out) fs.writeFileSync(out, build(spec));
      console.log(`Recorded approval by ${spec.approval.by}${out ? ` and rebuilt ${path.basename(out)}` : ""}.`);
      break;
    }
    case "import": {
      if (!a[0] || !a[1] || a[1].startsWith("--")) throw Error(usage);
      if (fs.existsSync(a[1])) throw Error(`Refusing to overwrite ${a[1]}`);
      const dark = opt(a, "--dark");
      const { spec, skipped, missing, dropped } = fromDtcg(read(a[0]), read(example), dark ? read(dark) : null);
      fs.writeFileSync(a[1], JSON.stringify(spec, null, 2) + "\n");
      report(tokenOnly(validate(spec)));
      console.log(
        `Wrote ${a[1]}: ${Object.keys(spec.color).length} colours, ${spec.type.scale.length} type styles, ${Object.keys(spec.space).length} spacing, ${Object.keys(spec.radius).length} radii, ${Object.keys(spec.motion).length} motion tokens. Approval is pending.`,
      );
      if (skipped.length) console.log(`Not imported (no matching section): ${skipped.join(", ")}`);
      if (dropped.length)
        console.log(
          `Left out example components that need tokens your file does not define (${missing.join(", ")}): ${dropped.join(", ")}. Add components that use your token names before build; export works now.`,
        );
      break;
    }
    case "export": {
      const fn = EXPORTS[a[1]];
      if (!a[0] || !fn) throw Error(usage);
      const spec = read(a[0]);
      const r = tokenOnly(validate(spec));
      report(r);
      if (r.errors.length) break;
      if (spec.approval?.status !== "approved")
        console.error("warning: this spec is not approved yet; treat the output as a draft.");
      const text = fn(spec);
      if (!a[2]) process.stdout.write(text);
      else if (fs.existsSync(a[2])) throw Error(`Refusing to overwrite ${a[2]}`);
      else {
        fs.writeFileSync(a[2], text);
        console.log(`Wrote ${a[2]}.`);
      }
      break;
    }
    default:
      throw Error(usage);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
