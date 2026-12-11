import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { reportColumns, csvCell, reportCsv } from '../../api/_lib/report.js';

const domain = config.accounts.allowedDomains[0];

describe('report CSV', () => {
  it('has the columns of the Plan 4 spec, maximums from the config', () => {
    expect(reportColumns(config)).toEqual([
      'name',
      'email',
      'team',
      'hidden',
      'runs',
      'finished runs',
      'complete runs',
      'flagged runs',
      'best score',
      'videos watched (max 5)',
      'eggs found (max 2)',
      'rings passed (max 30)',
      'chain rings',
      'quiz right answers (max 40)',
      'time played (minutes)',
    ]);
  });

  it('quotes cells that need it and doubles their quotes', () => {
    expect(csvCell('Ana Silva')).toBe('Ana Silva');
    expect(csvCell('Silva, Ana')).toBe('"Silva, Ana"');
    expect(csvCell('Ana "the diver"')).toBe('"Ana ""the diver"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell(null)).toBe('');
    expect(csvCell(0)).toBe('0');
    expect(csvCell(-25)).toBe('-25');
  });

  it('keeps a name that looks like a formula as text', () => {
    expect(csvCell('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(csvCell('+1 diver')).toBe("'+1 diver");
    expect(csvCell('@here')).toBe("'@here");
    expect(csvCell('-Ana')).toBe("'-Ana");
  });

  it('writes a byte order mark, a header and one CRLF line per player', () => {
    const csv = reportCsv(
      [
        { name: 'José Núñez', email: `jose.nunez@${domain}`, team: 'Los Gauchos (DM Argentina)', hidden: false, runs: 3, finishedRuns: 2, completeRuns: 1, flaggedRuns: 1, bestScore: 6450, videosWatched: 5, eggsFound: 2, ringsPassed: 18, chainRings: 11, quizCorrect: 7, minutesPlayed: 12.345 },
        { name: 'Bo', email: `bo@${domain}`, team: null, hidden: true, runs: 1, finishedRuns: 0, completeRuns: 0, flaggedRuns: 0, bestScore: null, videosWatched: 2, eggsFound: 0, ringsPassed: 0, chainRings: 0, quizCorrect: 0, minutesPlayed: 0.5 },
      ],
      config,
    );
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'name,email,team,hidden,runs,finished runs,complete runs,flagged runs,best score,videos watched (max 5),eggs found (max 2),rings passed (max 30),chain rings,quiz right answers (max 40),time played (minutes)',
      `José Núñez,jose.nunez@${domain},Los Gauchos (DM Argentina),no,3,2,1,1,6450,5,2,18,11,7,12.3`,
      `Bo,bo@${domain},,yes,1,0,0,0,,2,0,0,0,0,0.5`,
      '',
    ]);
  });
});
