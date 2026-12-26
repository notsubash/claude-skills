#!/usr/bin/env node
// Cursor beforeShellExecution hook: runs the push guard and the test guard on a shell command and
// translates their answer into Cursor's format. File edits aren't covered: Cursor doesn't document
// what an edit looks like before it happens, and afterFileEdit can't stop one.
// It always prints valid JSON, because Cursor blocks the command when a permission hook doesn't.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RANK = { allow: 0, ask: 1, deny: 2 };

function guard(file, input) {
  const r = spawnSync(process.execPath, [fileURLToPath(new URL(file, import.meta.url))], { input: JSON.stringify(input), encoding: 'utf8', timeout: 8000 });
  try { return JSON.parse(r.stdout); } catch { return null; } // silent or broken: nothing to say
}

function main() {
  const input = JSON.parse(readFileSync(0, 'utf8').replace(/^\uFEFF/, ''));
  // Plugin hooks run in the plugin's folder, so the project has to come from the input.
  const cwd = input.cwd || process.env.CURSOR_PROJECT_DIR || input.workspace_roots?.[0];
  const call = { tool_name: 'Bash', tool_input: { command: input.command }, cwd };
  let permission = 'allow';
  const messages = [];
  for (const file of ['./push-guard.mjs', './test-guard.mjs']) {
    const out = guard(file, call);
    if (!out) continue;
    const h = out.hookSpecificOutput || {};
    // systemMessage is the push guard's warning to the user. Cursor shows a message only with a
    // prompt or a block, so ask.
    const want = h.permissionDecision || (out.systemMessage ? 'ask' : 'allow');
    if (RANK[want] > RANK[permission]) permission = want;
    messages.push(h.permissionDecisionReason || out.systemMessage || h.additionalContext);
  }
  const text = messages.filter(Boolean).join('\n\n');
  return { permission, ...(text ? { user_message: text, agent_message: text } : {}) };
}

let result = { permission: 'allow' };
try { result = main(); } catch { /* never break the user's command on a hook bug */ }
process.stdout.write(JSON.stringify(result));
