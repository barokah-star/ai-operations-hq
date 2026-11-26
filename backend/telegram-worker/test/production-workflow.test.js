import test from "node:test";
import assert from "node:assert/strict";
import { getProductionStages, buildStageInstruction, formatPreviousStageContext } from "../src/production-workflow.js";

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

test("approved previous-stage artifact is formatted as explicit handoff context", () => {
  const context = formatPreviousStageContext({
    title: "Strategi konten",
    content: "Target: siswa dan pekerja. Hook: potong rapi sebelum sekolah.",
  });
  assert.match(context, /PREVIOUS APPROVED STAGE ARTIFACT/);
  assert.match(context, /Strategi konten/);
  assert.match(context, /Target: siswa dan pekerja/);
  assert.match(context, /BEGIN PREVIOUS ARTIFACT/);
  assert.match(context, /END PREVIOUS ARTIFACT/);
});

test("missing or empty previous-stage artifact produces no handoff context", () => {
  assert.equal(formatPreviousStageContext(null), "");
  assert.equal(formatPreviousStageContext({ title: "Empty", content: "  " }), "");
});

test("previous-stage artifact context is bounded to protect model input size", () => {
  const context = formatPreviousStageContext({ title: "Large", content: "x".repeat(9000) });
  assert.ok(context.length < 7200);
  assert.ok(context.includes("x".repeat(7000)));
});
