import test from "node:test";
import assert from "node:assert/strict";
import { getProductionSystemPrompt, getProductionPackageLabel } from "../src/content-production.js";

test("PRB prompt requires a complete short-form barber content package", () => {
  const prompt = getProductionSystemPrompt("PRB");
  for (const section of ["HOOK OPTIONS", "SCRIPT", "SHOT LIST", "EDITING PLAN", "CAPTION PACKAGE", "QC", "OWNER APPROVAL"]) {
    assert.ok(prompt.includes(section), "missing PRB section: " + section);
  }
  assert.match(prompt, /Pangkas Rambut Barokah/);
});

test("Nara Quiet prompt requires story, storyboard, visual prompts and continuity", () => {
  const prompt = getProductionSystemPrompt("NARA");
  for (const section of ["STORY BEATS", "NARRATION SCRIPT", "STORYBOARD", "VISUAL PROMPTS", "AUDIO PLAN", "CONTINUITY & QC", "OWNER APPROVAL"]) {
    assert.ok(prompt.includes(section), "missing Nara section: " + section);
  }
  assert.match(prompt, /Do not imitate distinctive protected characters/);
});

test("all workspaces prohibit false claims of completed media actions", () => {
  for (const workspace of ["HQ", "PRB", "NARA"]) {
    assert.match(getProductionSystemPrompt(workspace), /Do not claim that images, audio, video, or posts have been generated/);
  }
});

test("workspace labels remain separate", () => {
  assert.equal(getProductionPackageLabel("PRB"), "PRB CONTENT PRODUCTION PACKAGE");
  assert.equal(getProductionPackageLabel("NARA"), "NARA QUIET PRODUCTION PACKAGE");
  assert.equal(getProductionPackageLabel("HQ"), "HQ EXECUTION BRIEF");
});

test("Nara Quiet defaults preserve faceless production, visual identity, and Owner-controlled canon", () => {
  const prompt = getProductionSystemPrompt("NARA");
  assert.match(prompt, /do not require the Owner to appear on camera or record their own voice/i);
  assert.match(prompt, /black, white, and red palette/i);
  assert.match(prompt, /Gerbang Tak Bernama/);
  assert.match(prompt, /PROPOSED CANON/);
  assert.match(prompt, /phone-first pipeline/i);
  assert.match(prompt, /Javanese cultural atmosphere/i);
});
