import fs from "node:fs";
import { fileURLToPath } from "node:url";

const fixture = new URL("../uiux-design/tests/fixtures/ordinary-requests.json", import.meta.url);

export function prompts() {
  const cases = JSON.parse(fs.readFileSync(fixture, "utf8"));
  return cases.map(({ query, evidence }) => ({ query, evidence }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(prompts(), null, 2));
