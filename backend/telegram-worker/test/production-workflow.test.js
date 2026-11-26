import test from "node:test";
import assert from "node:assert/strict";
import { getProductionStages, buildStageInstruction } from "../src/production-workflow.js";

test("PRB workflow has ordered strategy-to-QC stages", () => {
  const stages = getProductionStages("PRB");
  assert.deepEqual(stages.map(x => x.key), ["strategy", "creative", "script", "edit", "qc"]);
  assert.deepEqual(stages.map(x => x.order), [1, 2, 3, 4, 5]);
  assert.equal(stages[0].agent, "research-analyst");
  assert.equal(stages.at(-1).agent, "qa-reviewer");
});

test("Nara workflow keeps story and continuity responsibilities distinct", () => {
  const stages = getProductionStages("NARA");
  assert.deepEqual(stages.map(x => x.key), ["story", "creative", "script", "storyboard", "qc"]);
  assert.ok(stages.every(x => x.agent === "research-analyst" || x.agent === "nara-creative" || x.agent === "qa-reviewer"));
});

test("stage instruction includes brief, specialist, output, and truthful media boundary", () => {
  const stage = getProductionStages("PRB")[2];
  const prompt = buildStageInstruction("PRB", "Promo potong rambut anak sekolah", stage);
  assert.match(prompt, /Promo potong rambut anak sekolah/);
  assert.match(prompt, /SPECIALIST: prb-operations/);
  assert.match(prompt, /Naskah 30-60 detik/);
  assert.match(prompt, /Do not invent completed work/);
});

test("unsupported workspace is rejected", () => {
  assert.throws(() => getProductionStages("HQ"), /Unsupported production workspace/);
});
