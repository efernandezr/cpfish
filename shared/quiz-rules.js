// The shape of a quiz question (Plan 4d spec 7 and 8), shared by the admin resource
// (api/admin/[resource].js), the seed script (scripts/db-seed-quiz.js) and the answer event
// (api/runs/[runId]/events.js). Pure: no pg, no DOM.

// Every question has exactly this many options; the card's keys 1 to 4 and the migration's checks
// (correct and choice between 0 and 3) assume it.
export const OPTION_COUNT = 4;

const clean = (value) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
const length = (text) => [...text].length;

// A question as the admin or the seed file gives it, cleaned (trimmed, inner spaces collapsed):
// { balloon, body, options, correct, published }, or null when a field is wrong: a balloon that is
// not in config.quiz.balloons, an empty body or one over quiz.maxQuestionChars, not exactly
// OPTION_COUNT options or one empty or over quiz.maxOptionChars, a correct index outside the
// options, or a published flag that is not a boolean (missing counts as true).
export function validQuestion(input, config) {
  if (!input || typeof input !== 'object') return null;
  const { quiz } = config;
  if (!quiz.balloons.some((balloon) => balloon.id === input.balloon)) return null;
  const body = clean(input.body);
  if (length(body) === 0 || length(body) > quiz.maxQuestionChars) return null;
  if (!Array.isArray(input.options) || input.options.length !== OPTION_COUNT) return null;
  const options = input.options.map(clean);
  if (options.some((option) => length(option) === 0 || length(option) > quiz.maxOptionChars)) return null;
  if (!Number.isInteger(input.correct) || input.correct < 0 || input.correct >= OPTION_COUNT) return null;
  const published = input.published ?? true;
  if (typeof published !== 'boolean') return null;
  return { balloon: input.balloon, body, options, correct: input.correct, published };
}

// A choice sent with an answer event: a whole number naming one of the options.
export function validChoice(choice) {
  return Number.isInteger(choice) && choice >= 0 && choice < OPTION_COUNT;
}
