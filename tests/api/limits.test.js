import { describe, it, expect } from 'vitest';
import { config } from '../../shared/config.js';
import { minRunSeconds, runCaps } from '../../api/_lib/limits.js';

describe('run caps', () => {
  it('sets the duration floor at the team videos laid end to end', () => {
    expect(minRunSeconds(config)).toBe(config.pieces.reduce((sum, piece) => sum + piece.durationSec, 0));
    expect(minRunSeconds(config)).toBe(40);
    expect(minRunSeconds({ pieces: [{ durationSec: 60 }, { durationSec: 45.5 }] })).toBe(105.5);
  });

  it('counts only the pieces a partial dive watched, each once', () => {
    const pieces = { pieces: [{ id: 1, durationSec: 188 }, { id: 2, durationSec: 60 }, { id: 3, durationSec: 130 }] };
    expect(minRunSeconds(pieces, [1, 3])).toBe(318);
    expect(minRunSeconds(pieces, [3, 3])).toBe(130);
    expect(minRunSeconds(pieces, [])).toBe(0);
    expect(minRunSeconds(pieces)).toBe(378);
  });

  it('derives every cap from the config and the run length', () => {
    // 5 swarms of 5 pests; each swarm regrows one pest every 20 s; one touch a second at most.
    // Plan 4b: the 30 rings of the trails, 29 of them chain rings at most. Plan 4d: 4 balloons of 10 questions.
    const rings = { rings: 30, chainRings: 29, quizCorrect: 40 };
    expect(runCaps(config, 0)).toEqual({ videos: 5, eggs: 2, pestHits: 25, pestTouches: 0, ...rings });
    expect(runCaps(config, 59.9)).toEqual({ videos: 5, eggs: 2, pestHits: 25 + 5 * 2, pestTouches: 59, ...rings });
    expect(runCaps(config, 300)).toEqual({ videos: 5, eggs: 2, pestHits: 25 + 5 * 15, pestTouches: 300, ...rings });
  });

  it('follows the config when it changes', () => {
    const changed = {
      ...config,
      eggs: [...config.eggs, { id: 3 }],
      pests: { ...config.pests, perSwarm: 8, regrowSec: 10, touchCooldown: 2 },
      server: { ...config.server, maxRunSec: 50 },
      rings: { ...config.rings, trails: 4, perTrail: 5 },
      quiz: { ...config.quiz, maxPerBalloon: 6, balloons: config.quiz.balloons.slice(0, 2) },
    };
    // 100 s clamps to the changed maxRunSec of 50 before the counts are derived.
    expect(runCaps(changed, 100)).toEqual({ videos: 5, eggs: 3, pestHits: 5 * (8 + 5), pestTouches: 25, rings: 20, chainRings: 19, quizCorrect: 12 });
  });

  it('treats a negative length as zero', () => {
    expect(runCaps(config, -5)).toEqual(runCaps(config, 0));
  });

  it('stops growing the caps after server.maxRunSec', () => {
    expect(runCaps(config, 3600)).toEqual(runCaps(config, 1800));
    expect(runCaps(config, 1800).pestHits).toBe(5 * (config.pests.perSwarm + Math.floor(1800 / config.pests.regrowSec)));
  });
});
