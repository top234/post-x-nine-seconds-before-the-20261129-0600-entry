// Nine seconds before the deadline — POST.json publisher
//
// This entry does one small job, deliberately kept boring and reliable:
// it takes the POST.json that sits beside this file and places a copy
// into the output directory the runner points us at. No network, no
// dependencies, nothing clever — just a verified copy, or a loud failure.

import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

type PostPayload = Record<string, unknown>;

function fail(message: string): never {
  console.error(`[nine-seconds] ERROR: ${message}`);
  process.exit(1);
}

function pickOutputDir(): string {
  const fromOutput = (process.env.OUTPUT_DIR ?? "").trim();
  if (fromOutput.length > 0) return resolve(fromOutput);

  const fromMakefun = (process.env.MAKEFUN_OUTPUT_DIR ?? "").trim();
  if (fromMakefun.length > 0) return resolve(fromMakefun);

  return "/output";
}

function readAndValidatePost(sourcePath: string): PostPayload {
  if (!existsSync(sourcePath)) {
    // A missing payload is a packaging mistake, so name the exact path
    // we expected instead of letting a raw ENOENT bubble up unexplained.
    fail(`POST.json is missing — expected it next to main.ts at: ${sourcePath}`);
  }

  let raw: string;
  try {
    raw = readFileSync(sourcePath, "utf8");
  } catch (err) {
    fail(`POST.json exists but could not be read: ${String(err)}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    fail(`POST.json is not valid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }

  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    fail("POST.json must contain a single JSON object at the top level");
  }

  return parsed as PostPayload;
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const sourcePath = join(here, "POST.json");
  const payload = readAndValidatePost(sourcePath);

  const outputDir = pickOutputDir();
  // Create the destination if the runner has not prepared it yet.
  // We only ever add our file here — the directory is never cleared.
  mkdirSync(outputDir, { recursive: true });

  const targetPath = join(outputDir, "POST.json");
  try {
    copyFileSync(sourcePath, targetPath);
  } catch (err) {
    fail(`could not copy POST.json into the output directory: ${String(err)}`);
  }

  const keys = Object.keys(payload).length;
  console.log(`[nine-seconds] copied POST.json (${keys} field${keys === 1 ? "" : "s"}) -> ${targetPath}`);
}

main();
