// Target for exercises: it has edge cases and (at least) one bug. Find it with tests.
export function slugify(text) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/, "");
}

export function truncate(text, max) {
  if (text.length <= max) return text;
  return text.slice(0, max) + "…";
}
