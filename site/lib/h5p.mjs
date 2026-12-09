// Builds H5P content folders (h5p.json + content/content.json) from small activity definitions.
// Every content type starts from the sample content.json that ships with it in the H5P Hub package, so all of
// its interface strings stay valid; only the task fields are replaced. Media from the samples is removed.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HERE = new URL("..", import.meta.url).pathname;
const EXTRACTED = join(HERE, ".cache/x");
export const TYPES = ["MultiChoice", "TrueFalse", "Blanks", "DragText", "MarkTheWords", "Dialogcards", "Essay", "SortParagraphs"];

const template = (type) => JSON.parse(readFileSync(join(EXTRACTED, `H5P.${type}`, "content/content.json"), "utf8"));
const packageJson = (type) => JSON.parse(readFileSync(join(EXTRACTED, `H5P.${type}`, "h5p.json"), "utf8"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Activity text may contain `code` spans; turn them into <code> and escape everything else.
export const html = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>");
const p = (s) => `<p>${html(s)}</p>`;

// Download each content type's package from the H5P Hub (once) and extract it into .cache/x.
export async function ensureHubPackages() {
  const hub = join(HERE, ".cache/hub");
  mkdirSync(hub, { recursive: true });
  for (const type of TYPES) {
    const file = join(hub, `H5P.${type}.h5p`);
    if (!existsSync(file)) {
      const res = await fetch(`https://api.h5p.org/v1/content-types/H5P.${type}`);
      if (!res.ok) throw new Error(`H5P Hub returned ${res.status} for H5P.${type}`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      console.log(`downloaded H5P.${type} from the H5P Hub`);
    }
    const dir = join(EXTRACTED, `H5P.${type}`);
    if (!existsSync(join(dir, "h5p.json"))) {
      mkdirSync(dir, { recursive: true });
      const r = spawnSync("unzip", ["-q", "-o", file, "-d", dir]);
      if (r.status !== 0) throw new Error(`could not extract ${file}: ${r.stderr}`);
    }
  }
}

// Copy every runtime library (not the editor widgets) from the extracted Hub packages into one shared folder.
export function installLibraries(target) {
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  for (const pkg of readdirSync(EXTRACTED)) {
    for (const lib of readdirSync(join(EXTRACTED, pkg))) {
      if (lib === "content" || lib === "h5p.json" || lib.startsWith("H5PEditor")) continue;
      if (!existsSync(join(target, lib))) {
        // runtime files only: editor translations (language/*.json other than en) and readmes are not used by the player
        cpSync(join(EXTRACTED, pkg, lib), join(target, lib), { recursive: true, filter: (src) => !/\/language\/(?!en\.json$)[^/]+\.json$/.test(src) && !src.endsWith(".md") });
      }
    }
  }
  return readdirSync(target);
}

const builders = {
  // { question, answers: [{ text, correct, feedback }], multi }
  MultiChoice(a) {
    const c = template("MultiChoice");
    delete c.media;
    c.question = p(a.question);
    c.answers = a.answers.map((x) => ({ correct: !!x.correct, text: `<div>${html(x.text)}</div>`, tipsAndFeedback: { tip: "", chosenFeedback: x.feedback ? `<div>${html(x.feedback)}</div>` : "", notChosenFeedback: "" } }));
    c.behaviour = { ...c.behaviour, type: a.multi ? "multi" : "single", singlePoint: !a.multi, randomAnswers: a.random ?? true, enableRetry: true, enableSolutionsButton: true };
    c.overallFeedback = [{ from: 0, to: 100, feedback: a.explain ? html(a.explain) : "" }];
    return c;
  },
  // { question, correct: true|false, explain }
  TrueFalse(a) {
    const c = template("TrueFalse");
    delete c.media;
    c.question = p(a.question);
    c.correct = String(!!a.correct);
    c.behaviour = { ...c.behaviour, feedbackOnCorrect: a.explain ? html(a.explain) : "", feedbackOnWrong: a.explain ? html(a.explain) : "" };
    c.l10n = { ...c.l10n, trueText: "True", falseText: "False" };
    return c;
  },
  // { intro, lines: ["text with *answer* or *a/b:tip*"] }   (a/b = alternative accepted answers)
  Blanks(a) {
    const c = template("Blanks");
    delete c.media;
    c.text = p(a.intro);
    c.questions = a.lines.map((l) => `<p>${html(l)}</p>`);   // *answers* survive escaping
    // Gaps are words, not code: "Yes" and "Newline" are as right as "yes" and "newline".
    c.behaviour = { ...c.behaviour, caseSensitive: false, autoCheck: false, acceptSpellingErrors: false };
    c.overallFeedback = [{ from: 0, to: 100, feedback: a.explain ? html(a.explain) : "" }];
    return c;
  },
  // { task, text: "with *dropped words*", distractors: ["x"] }
  DragText(a) {
    const c = template("DragText");
    c.taskDescription = p(a.task);
    c.textField = a.text.replace(/`/g, "");   // plain text: no markup
    c.distractors = (a.distractors ?? []).map((d) => `*${d}*`).join(" ");
    c.overallFeedback = [{ from: 0, to: 100, feedback: a.explain ? html(a.explain) : "Score: @score of @total." }];
    return c;
  },
  // { task, text: "words, *marked* ones are correct" }
  MarkTheWords(a) {
    const c = template("MarkTheWords");
    c.taskDescription = p(a.task);
    c.textField = a.text.replace(/`/g, "");
    c.overallFeedback = [{ from: 0, to: 100, feedback: a.explain ? html(a.explain) : "You got @score of @total points." }];
    return c;
  },
  // { title, description, cards: [{ front, back }] }   (spaced-repetition mode)
  Dialogcards(a) {
    const c = template("Dialogcards");
    c.title = p(a.title);
    c.description = p(a.description ?? "Recall the answer before you turn the card, then mark yourself honestly.");
    c.dialogs = a.cards.map((x) => ({ text: `<p style="text-align:center">${html(x.front)}</p>`, answer: `<p style="text-align:center">${html(x.back)}</p>`, tips: {} }));
    c.mode = "repetition";
    c.behaviour = { ...c.behaviour, randomCards: true };
    return c;
  },
  // { task, keywords: [{ keyword, alternatives, missed, included }], sample, min }
  Essay(a) {
    const c = template("Essay");
    c.taskDescription = p(a.task);
    c.placeholderText = a.placeholder ?? "Write your explanation in your own words…";
    c.keywords = a.keywords.map((k) => ({ keyword: k.keyword, alternatives: k.alternatives ?? [], options: { points: k.points ?? 1, occurrences: 1, caseSensitive: false, forgiveMistakes: true, feedbackMissed: html(k.missed ?? ""), feedbackIncluded: html(k.included ?? "") } }));
    c.solution = { introduction: "<p>A model answer, for comparison after you have written your own:</p>", sample: p(a.sample) };
    c.behaviour = { ...c.behaviour, minimumLength: a.min ?? 80, maximumLength: a.max ?? 1500, percentagePassing: 50, percentageMastering: 80 };
    c.overallFeedback = [
      { from: 0, to: 49, feedback: "Some key ideas are missing: read the feedback, revisit the section, and try again." },
      { from: 50, to: 79, feedback: "Good: most key ideas are there. Compare with the model answer." },
      { from: 80, to: 100, feedback: "Strong explanation. Compare with the model answer for anything you phrased differently." },
    ];
    return c;
  },
  // { task, paragraphs: [in the correct order] }
  SortParagraphs(a) {
    const c = template("SortParagraphs");
    c.taskDescription = p(a.task);
    c.paragraphs = a.paragraphs.map((x) => p(x));
    c.overallFeedback = [{ from: 0, to: 100, feedback: a.explain ? html(a.explain) : "" }];
    return c;
  },
};

// Each activity gets only its content.json; the h5p.json (title, main library, dependencies) is shared per content
// type (writeTypeManifest), which halves the number of files the site publishes.
export function writeContent(dir, type, activity) {
  if (!builders[type]) throw new Error(`unknown H5P type ${type}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "content.json"), JSON.stringify(builders[type](activity), null, 1));
}
export function writeTypeManifest(dir, type) {
  const meta = packageJson(type);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "h5p.json"), JSON.stringify({ title: type, language: "en", mainLibrary: meta.mainLibrary, embedTypes: ["iframe"], license: "U", defaultLanguage: "en", preloadedDependencies: meta.preloadedDependencies }, null, 1));
}
