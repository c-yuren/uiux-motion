import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validate, build, checkHtml, approve, extract } from "./spec-core.mjs";

const example = fileURLToPath(new URL("../assets/defaults/design-spec.example.json", import.meta.url));
const read = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const opt = (args, name) => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};
const usage =
  'Usage: spec.mjs init OUT.json | validate SPEC.json | build SPEC.json OUT.html | check SHEET.html | approve SPEC.json --by NAME --quote "user\'s words" [--html OUT.html]';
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
    default:
      throw Error(usage);
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
