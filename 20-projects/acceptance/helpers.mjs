// Shared helpers for the expert-track acceptance tests.
// Each test file imports your project from 20-projects/<slug>/index.mjs and skips cleanly until that file exists.
// (PROJECTS_ROOT can point elsewhere; the course author used it to check these tests against reference solutions
// kept outside the repository, so no answer keys ship with the course.)
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectsRoot = process.env.PROJECTS_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), "..");

export async function loadProject(slug) {
  const file = join(projectsRoot, slug, "index.mjs");
  if (!existsSync(file)) return { skip: `not started: create 20-projects/${slug}/index.mjs (node 20-projects/exercises.js ${slug})`, mod: {} };
  return { skip: false, mod: await import(pathToFileURL(file).href) };
}
