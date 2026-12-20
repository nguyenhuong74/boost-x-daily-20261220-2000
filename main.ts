// Validates POSTS.json for the boost-x-daily-20261220-2000 entry and
// copies it unchanged into the output directory once every check passes.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const sourceDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const sourcePath = join(sourceDir, "POSTS.json");
const targetPath = join(outputDir, "POSTS.json");

function fail(reason: string): never {
  console.error(`POSTS.json rejected: ${reason}`);
  process.exit(1);
}

const raw = await readFile(sourcePath).catch(() => fail(`cannot read ${sourcePath}`));
const text = raw.toString("utf8");

let parsed: unknown;
try {
  parsed = JSON.parse(text);
} catch {
  fail("file is not valid JSON");
}

if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
  fail("top level must be an object");
}
const extraKeys = Object.keys(parsed).filter((key) => key !== "posts");
if (extraKeys.length > 0) fail(`unexpected top-level key(s): ${extraKeys.join(", ")}`);
const posts = (parsed as Record<string, unknown>).posts;
if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
  fail("posts must be a list of 1 to 4 URLs");
}

const banned = ["<", ">", "placeholder", "todo", "example"];
const pattern = /^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/;
let expectedHandle: string | null = null;
const seenIds = new Set<string>();

for (const entry of posts) {
  if (typeof entry !== "string") fail("every post must be a string URL");
  const lowered = entry.toLowerCase();
  for (const marker of banned) {
    if (lowered.includes(marker)) fail(`placeholder marker "${marker}" found`);
  }
  const match = pattern.exec(entry);
  if (!match) fail(`not an x.com status URL: ${entry}`);
  const [, handle, id] = match;
  if (handle.toLowerCase() === "makefunai") {
    fail("posts must be quote posts, not @makefunai originals");
  }
  if (expectedHandle === null) expectedHandle = handle.toLowerCase();
  else if (handle.toLowerCase() !== expectedHandle) {
    fail("all posts must share one handle");
  }
  if (seenIds.has(id)) fail(`duplicate status id ${id}`);
  seenIds.add(id);
}

await mkdir(outputDir, { recursive: true });
await writeFile(targetPath, raw);
const copied = await readFile(targetPath);
if (!copied.equals(raw)) fail("copied file does not match the source bytes");
console.log(`OK: ${posts.length} post(s) validated, POSTS.json copied to ${targetPath}`);
