// The organizers' CSV (Plan 3 note, section 4; email added in Plan 4, spec 4.6). Pure: rows in, text out.

export function reportColumns(config) {
  return [
    'name',
    'email',
    'team',
    'hidden',
    'runs',
    'finished runs',
    // Partial dives (2026-12-11): finished with every video; finished runs also count dives left early.
    'complete runs',
    'flagged runs',
    'best score',
    `videos watched (max ${config.pieces.length})`,
    `eggs found (max ${config.eggs.length})`,
    `rings passed (max ${config.rings.trails * config.rings.perTrail})`,
    'chain rings',
    `quiz right answers (max ${config.quiz.maxPerBalloon * config.quiz.balloons.length})`,
    'time played (minutes)',
  ];
}

// One cell. Empty for null. Quoted when it holds a comma, a quote, a line break or a space at
// either end, with its quotes doubled. Text that starts with = + - @, a tab or a carriage return
// gets a leading apostrophe, so a spreadsheet shows a name like "=SUM(A1)" as text, never runs it.
export function csvCell(value) {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// rows: one per player (api/_lib/boards.js, reportRows): { name, email, team (null without one), hidden, runs,
// finishedRuns, completeRuns, flaggedRuns, bestScore (null without a finished run), videosWatched, eggsFound,
// ringsPassed, chainRings, quizCorrect (Plans 4b and 4d: the most of each in one finished run),
// minutesPlayed }. A byte order mark first, so Excel reads accented names as UTF-8; lines end in
// CRLF; minutes with one decimal.
export function reportCsv(rows, config) {
  const lines = [reportColumns(config).map(csvCell).join(',')];
  for (const row of rows) {
    const cells = [
      row.name,
      row.email,
      row.team,
      row.hidden ? 'yes' : 'no',
      row.runs,
      row.finishedRuns,
      row.completeRuns,
      row.flaggedRuns,
      row.bestScore,
      row.videosWatched,
      row.eggsFound,
      row.ringsPassed,
      row.chainRings,
      row.quizCorrect,
      row.minutesPlayed.toFixed(1),
    ];
    lines.push(cells.map(csvCell).join(','));
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}
