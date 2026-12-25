#!/usr/bin/env node
/**
 * Fails if `.github/workflows/` exists during Phases 0-10 so pushing
 * never accidentally consumes GitHub Actions CI/CD minutes.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workflowsDir = path.join(root, ".github", "workflows");

if (fs.existsSync(workflowsDir)) {
  const files = fs.readdirSync(workflowsDir);
  if (files.length > 0) {
    console.error(
      `[verify-zero-ci] FAIL: .github/workflows/ contains active workflow(s): ${files.join(", ")}. Move them to docs/ci-templates/ until Phase 12.`,
    );
    process.exit(1);
  }
}

console.log("[verify-zero-ci] OK: No active .github/workflows/ present.");
