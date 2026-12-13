// The team list's pages (Task 11c). Pure: pageOf(rows, page, size) cuts one page out of the
// rows and clamps the page into 1..pages, so a page past the end (a search that narrowed the
// list, a reload that dropped a team) lands on the last one. An empty list is one empty page.
export function pageOf(rows, page, size) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const at = Math.min(Math.max(1, Math.floor(Number(page)) || 1), pages);
  return { rows: rows.slice((at - 1) * size, at * size), page: at, pages };
}
