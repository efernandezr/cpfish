// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { config } from '../../shared/config.js';
import {
  TITLE_COPY,
  HOW_TO_PLAY,
  missionPoints,
  endCard,
  END_CARD,
  BONUS_PAUSE_CARD,
  endStatusView,
  endTeamText,
  CANVAS_LABEL,
  CONTROLS_LINE,
  CONTROLS_KEYS,
  CONTROLS_FIGURE_LABEL,
  windowBarTag,
  PAUSE_CARD,
  confirmStopCard,
  LOW_DETAIL_TOAST,
  detailButton,
  formatScore,
  scoreLabel,
  signedPoints,
  pointsToast,
  PROJECTOR_TITLE,
  projectorPlaceholder,
  teamFullName,
  teamRankLine,
  teamBehindLine,
  noRankedTeams,
  TITLE_BOARD_COPY,
  TEAM_PAGE_COPY,
  shareDiveText,
  SHARE_COPY,
  inviteText,
  emailLocalError,
  LOADING_COPY,
  DIVE_NOTES,
  RING_TOAST,
  CHAIN_TOAST,
  DIVE_RADIO_COPY,
  radioSpeakerLine,
  SOUND_COPY,
  SEASON_COPY,
  soundButtonLabel,
  soundButtonTitle,
  EGG_TOAST,
  eggsCounter,
  eggsFoundLabel,
  QUIZ_COPY,
  QUIZ_TOAST,
  quizBalloonTitle,
  quizQuestionOf,
  quizRightLine,
  quizWrongLine,
  balloonFull,
  questionsNote,
  ACCOUNT_COPY,
  accountPasswordHint,
  accountNameHint,
  PICK_COPY,
  pickMembers,
  divingFor,
  registerNameError,
  BRIDGE,
  NET_COPY,
  END_STATUS,
  lastDiveNotice,
  LEADERBOARD_COPY,
  leaderboardYou,
  finishedOf,
  teamsFootnote,
  radioLiveLine,
  shareFallbackLine,
  confirmLabel,
} from '../../src/ui/copy.js';

describe('copy', () => {
  it('has no em dash or en dash anywhere', () => {
    expect(readFileSync('src/ui/copy.js', 'utf8')).not.toMatch(/[\u2013\u2014]/);
  });

  it('names the game Deep Harvest, and the page title matches', () => {
    expect(TITLE_COPY.name).toBe('Deep Harvest');
    expect(TITLE_COPY.tagline).toBe('Dive into the GDM year');
    expect(readFileSync('index.html', 'utf8')).toContain(`<title>${TITLE_COPY.name}</title>`);
    expect(CANVAS_LABEL.length).toBeGreaterThan(0);
  });

  it('shows the loading words from this file in the static loading screen', () => {
    const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
    expect(page.querySelector('.loading__label').textContent).toBe(LOADING_COPY.label);
    expect(page.querySelector('.loading__syngenta').getAttribute('alt')).toBe(TITLE_COPY.syngentaLogoAlt);
    expect(page.querySelector('.loading__gdm').getAttribute('alt')).toBe(TITLE_COPY.gdmLogoAlt);
    expect(readFileSync('index.html', 'utf8')).not.toMatch(/[\u2013\u2014]/);
  });

  it('has no pitch line any more and names the bar items (Plan 4i)', () => {
    expect(TITLE_COPY.pitch).toBeUndefined();
    expect(TITLE_COPY.start).toBe('START DIVE');
    expect(TITLE_COPY.startClosed).toBe('START');
    expect(TITLE_COPY.share).toBe('Share');
    expect(TITLE_COPY.shareLabel).toBe('Share the game');
    expect(windowBarTag('before', '2026-12-07T09:00:00.000Z')).toBe('OPENS 7 DEC');
    expect(windowBarTag('after', '2026-12-31T12:00:00.000Z')).toBe('CLOSED 31 DEC');
  });

  it('builds How to play as one screen whose points come from the config (revision 8a)', () => {
    expect(HOW_TO_PLAY.title).toBe('Your mission: discover our 2026');
    expect(HOW_TO_PLAY.mission.extras.map((item) => item.id)).toEqual(['rings', 'bugs', 'quiz']);
    expect(HOW_TO_PLAY.wins.map((item) => item.id)).toEqual(['videos', 'extras', 'team']);
    expect(missionPoints(config.scoring)).toBe('+1,000 each');
    expect(Object.keys(HOW_TO_PLAY.buttons)).toEqual(['back', 'dive', 'login', 'startFirstRunDive', 'toMenu']);
    // Every steer row is a CONTROLS_KEYS group with a How to play label; the hint row stays out.
    expect([...HOW_TO_PLAY.controls].sort()).toEqual(CONTROLS_KEYS.map((group) => group.id).filter((id) => id !== 'hint').sort());
    expect(CONTROLS_KEYS.every((group) => typeof group.howToLabel === 'string')).toBe(true);
    expect(CONTROLS_KEYS.find((group) => group.id === 'look').howToKeys).toEqual(['Drag']);
    // The one number the copy types by hand: the piece count (the mission text and Watch all 5 videos).
    expect(config.pieces).toHaveLength(5);
  });

  it('builds the End card: the pill, the title, the cells with their points, Keep diving first, Share staying open (Plan 4c)', () => {
    const scoring = { video: 1000, pestHit: 50, pestTouch: -25, goldenEgg: 250, ring: 25, chainRing: 50, quizCorrect: 100 };
    const card = endCard({ videos: 5, pestHits: 12, pestTouches: 3, eggs: 2, rings: 12, chainRings: 5, quizCorrect: 3 }, 6750, scoring);
    expect(card.badge).toBe('Dive complete');
    expect(card.title).toBe('All 5 pieces found!');
    expect(card.score).toBe(6750);
    expect(card.cells).toEqual([
      { id: 'videos', points: 5000, label: '5 videos watched', tone: 'videos' },
      { id: 'eggs', points: 500, label: '2 Golden Eggs', tone: 'eggs' },
      { id: 'rings', points: 425, label: '12 rings, 5 chained', tone: 'rings' },
      { id: 'quiz', points: 300, label: '3 right answers', tone: 'quiz' },
      { id: 'pestHits', points: 600, label: '12 pests hit', tone: 'pests' },
      { id: 'pestTouches', points: -75, label: '3 pest touches', tone: 'touches' },
    ]);
    expect(card.hint).toBe('Keep diving: same tank, pests still score.');
    expect(card.buttons).toEqual([
      { id: 'keep', label: 'Keep diving' },
      { id: 'again', label: 'Play again' },
      { id: 'share', label: 'Share score', stay: true },
      { id: 'leaderboard', label: 'Leaderboard' },
      { id: 'menu', label: 'Main menu' },
    ]);
    // Singulars, no rings cell without a ring, no quiz cell without a right answer (Plan 4d), one
    // ring without a chain, the bonus title.
    const one = endCard({ videos: 1, pestHits: 1, pestTouches: 1, eggs: 1, rings: 0, chainRings: 0, quizCorrect: 1 }, 1375, scoring, { bonus: true });
    expect(one.title).toBe('Bonus dive done!');
    expect(one.cells.map((cell) => cell.label)).toEqual(['1 video watched', '1 Golden Egg', '1 right answer', '1 pest hit', '1 pest touch']);
    expect(endCard({ videos: 5, pestHits: 0, pestTouches: 0, eggs: 0, rings: 0, chainRings: 0, quizCorrect: 0 }, 5000, scoring).cells.map((cell) => cell.id)).toEqual(['videos', 'eggs', 'pestHits', 'pestTouches']);
    expect(endCard({ videos: 5, pestHits: 0, pestTouches: 0, eggs: 0, rings: 1, chainRings: 0 }, 5025, scoring).cells[2]).toEqual({ id: 'rings', points: 25, label: '1 ring', tone: 'rings' });
    expect(END_CARD.bonusTag).toBe('Bonus dive');
  });

  it('offers Resume, Surface and save and Main menu on the bonus Pause card, with no Restart (Plan 4c)', () => {
    expect(BONUS_PAUSE_CARD.title).toBe(PAUSE_CARD.title);
    expect(BONUS_PAUSE_CARD.buttons.map((button) => button.id)).toEqual(['resume', 'surface', 'menu']);
    expect(BONUS_PAUSE_CARD.buttons[1].label).toBe('Surface and save');
  });

  it('offers Resume, Restart and Main menu on the Pause card', () => {
    expect(PAUSE_CARD.buttons).toEqual([
      { id: 'resume', label: 'Resume' },
      { id: 'restart', label: 'Restart' },
      { id: 'menu', label: 'Main menu' },
    ]);
  });

  it('names the low-detail toast and the Pause card toggle by the level now (Plan 4b)', () => {
    expect(LOW_DETAIL_TOAST).toBe('Low detail on for a smoother dive');
    expect(detailButton('high')).toEqual({ id: 'detail', label: 'Detail: High' });
    expect(detailButton('low')).toEqual({ id: 'detail', label: 'Detail: Low' });
  });

  it('asks to confirm before Restart or Main menu stops the dive, and says what happens to the points (partial dives)', () => {
    const saved = confirmStopCard({ score: 2350, saved: true });
    expect(saved.title).toBe('Stop this dive?');
    expect(saved.lines).toEqual(['Your 2,350 points are saved to the board.']);
    expect(saved.buttons.map((button) => button.id)).toEqual(['back', 'stop']);
    expect(confirmStopCard({ score: 2350, saved: false }).lines).toEqual(['This is a practice dive: its points are not saved.']);
    expect(confirmStopCard({ score: 0, saved: true }).lines).toEqual(['Nothing scored yet.']);
    for (const card of [saved, confirmStopCard({ score: 5, saved: false }), confirmStopCard({ score: 0, saved: false })]) {
      for (const line of [card.title, ...card.lines]) expect(line).not.toMatch(/[\u2013\u2014]/);
    }
  });

  it('names the Syngenta endorsing mark with no em or en dash', () => {
    expect(TITLE_COPY.syngentaLogoAlt).toBe('Syngenta');
    expect(TITLE_COPY.syngentaLogoAlt).not.toMatch(/[\u2013\u2014]/);
  });

  it('describes the remapped controls: arrows move and turn, W and S rise and dive, Space fires', () => {
    expect(CONTROLS_LINE).toBe('Arrows move · W/S rise and dive · Space fires · Esc pauses · H hides this');
  });

  it('lists every control key once for the keyboard picture, with a sentence for screen readers', () => {
    expect(CONTROLS_KEYS.flatMap((group) => group.keys)).toEqual(['↑', '↓', '←', '→', 'W', 'S', 'Space', 'Esc', 'H']);
    expect(CONTROLS_KEYS.filter((group) => group.mouse)).toHaveLength(1);
    for (const group of CONTROLS_KEYS) expect(group.label.length).toBeGreaterThan(0);
    expect(CONTROLS_FIGURE_LABEL).toContain('Space fire');
  });

  it('formats scores with thousands separators', () => {
    expect(formatScore(0)).toBe('0');
    expect(formatScore(5525)).toBe('5,525');
    expect(scoreLabel(1000)).toBe('Score: 1,000');
  });

  it('signs points for the toasts with a plain minus sign', () => {
    expect(signedPoints(50)).toBe('+50');
    expect(signedPoints(-25)).toBe('-25');
    expect(signedPoints(1000)).toBe('+1,000');
    expect(pointsToast(-25)).toBe('-25');
    expect(pointsToast(1000, 'Team 3')).toBe('+1,000 Team 3');
    expect(pointsToast(-75)).toBe('-75');
  });

  it('has the projector title card and its placeholder cards for zone 5 (Plan 4)', () => {
    expect(PROJECTOR_TITLE).toBe('GDM Crazy 2026');
    expect(projectorPlaceholder(3)).toBe('Highlight 3');
  });

  it('lists the nine dive notes, each with a known category, speaker and a two-line text', () => {
    expect(DIVE_NOTES.map((note) => note.id)).toEqual(['bugs', 'rings', 'videos', 'quiz', 'virestina', 'marco', 'swarm', 'eggs', 'jellyfish']);
    const speakerOf = { tip: 'skipper', fact: 'doc', alert: 'lookout' };
    for (const note of DIVE_NOTES) {
      expect(speakerOf[note.category], note.id).toBe(note.speaker);
      expect(note.text.length, note.id).toBeLessThanOrEqual(80);
      expect(note.icon.length, note.id).toBeGreaterThan(0);
    }
  });

  it('gives a trigger to the alerts only', () => {
    expect(DIVE_NOTES.filter((note) => note.trigger).map((note) => [note.id, note.trigger])).toEqual([
      ['swarm', 'swarm'],
      ['eggs', 'eggs'],
      ['jellyfish', 'jellyfish'],
    ]);
    for (const note of DIVE_NOTES) expect(Boolean(note.trigger), note.id).toBe(note.category === 'alert');
  });

  it('names the speaker and the category on the radio', () => {
    expect(radioSpeakerLine(DIVE_NOTES.find((note) => note.id === 'swarm'))).toBe('Lookout · alert');
    expect(radioSpeakerLine(DIVE_NOTES.find((note) => note.id === 'marco'))).toBe('Doc · fact');
    expect(DIVE_RADIO_COPY.close).toBe('Esc to close');
  });

  it('labels the mute button and names its key', () => {
    expect(SOUND_COPY).toEqual({ names: { song: 'Deep Harvest Song', jingle: 'Jingle Bells', water: 'Relaxing Water', off: 'No sound (Boring)' }, nudge: 'Pick the music here' });
    expect(soundButtonLabel('off')).toBe('Sound: No sound (Boring). Click for the next mode');
    expect(soundButtonTitle('water')).toBe('Next: Relaxing Water (M)');
  });

  it('names the ring and chain toasts of the main design (Plan 4b)', () => {
    expect(pointsToast(25, RING_TOAST)).toBe('+25 ring');
    expect(pointsToast(50, CHAIN_TOAST)).toBe('+50 chain');
  });

  it('names the Golden Egg toast and the HUD egg counter', () => {
    expect(pointsToast(250, EGG_TOAST)).toBe('+250 Golden Egg');
    expect(eggsCounter(0, 2)).toBe('eggs 0/2');
    expect(eggsFoundLabel(1, 2)).toBe('Golden Eggs found: 1 of 2');
  });

  it('words the quiz card, its toast and the quiz tip of the spec (Plan 4d)', () => {
    expect(pointsToast(100, QUIZ_TOAST)).toBe('+100 quiz');
    expect(quizBalloonTitle(2)).toBe('Challenge 2');
    expect(quizQuestionOf(3, 10)).toBe('Question 3 of 10');
    expect(quizRightLine(100)).toBe('+100 Right!');
    expect(quizWrongLine(2)).toBe('Not this one. The answer was 2.');
    expect(QUIZ_COPY).toEqual({
      another: 'Another question',
      back: 'Back to the dive',
      noMore: 'This challenge has no more questions for you in this dive.',
      closed: 'Quiz closed in a bonus dive: only pests score now.',
      practice: 'Practice dive: the board checks answers, so this one does not count.',
      offline: 'The board is offline: this answer does not count.',
      optionsLabel: 'Answers',
      inEnglish: '',
    });
    const tip = DIVE_NOTES.find((note) => note.id === 'quiz');
    expect(tip).toEqual({ id: 'quiz', category: 'tip', speaker: 'skipper', icon: 'balloon', text: 'Look up. The challenge balloons in the corners pay 100 points an answer.' });
    expect(tip.text).toContain(String(config.scoring.quizCorrect));
    expect(balloonFull(3, 10)).toBe('Challenge 3 has its 10 questions.');
    expect(questionsNote(10)).toBe('up to 10 a challenge · published questions reach the game');
  });

  it('words the Account card, Pick a team and the player line of the spec (Plan 4)', () => {
    expect(ACCOUNT_COPY.title).toBe('Who is diving?');
    expect(ACCOUNT_COPY.emailTaken).toBe('That email already has a player. Type its password to log in.');
    expect(ACCOUNT_COPY.forgotLink).toBe('Email the organizer');
    expect(accountPasswordHint(8, 72)).toBe('Make up a new one just for this game. 8 characters or more.');
    expect(accountNameHint(40)).toBe('This is how the scoreboard shows you.');
    expect(registerNameError(40)).toBe('Type your name, 1 to 40 characters.');
    expect(PICK_COPY.intro).toBe('Join a team from the list or create your own. You can leave your team at any time from the team page.');
    expect(PICK_COPY.empty).toBe('No teams yet. Create the first one.');
    expect(PICK_COPY.create).toBe('Create a team');
    expect(pickMembers(12, 20)).toBe('12 of 20');
    expect(divingFor('Ana Silva', 'Los Gauchos')).toBe('Diving as Ana Silva for Los Gauchos');
  });

  it('names the scoreboard state in the HUD', () => {
    expect(NET_COPY).toEqual({ practice: 'scoreboard offline · practice run', pending: 'scoreboard offline · your dive is saved' });
  });

  it('writes the Bridge console in capitals from the copy, with the team by its display name (Plan 4f)', () => {
    const gauchos = { name: 'DM Argentina', nickname: 'Los Gauchos' };
    const drupal = { name: 'Drupal', nickname: null };
    expect(BRIDGE.label).toBe('BRIDGE');
    expect(BRIDGE.status).toEqual({ online: 'ONLINE', standby: 'STANDBY', offline: 'OFFLINE', guest: 'NO CAPTAIN' });
    expect(BRIDGE.captain('Ana Silva')).toBe('CAPT. ANA SILVA');
    expect(BRIDGE.team(gauchos, 4)).toBe('LOS GAUCHOS · RANK 4');
    expect(BRIDGE.team(gauchos, null)).toBe('LOS GAUCHOS');
    expect(BRIDGE.team(drupal, 1)).toBe('DRUPAL · RANK 1');
    expect(BRIDGE.rank(4)).toBe('RANK 4');
    expect(BRIDGE.ranked(25600, 180, drupal)).toBe('TOTAL 25,600 · 180 TO DRUPAL');
    expect(BRIDGE.ranked(6020, 0, null)).toBe('TOTAL 6,020 · TOP TEAM');
    expect(BRIDGE.unranked).toBe('NO POINTS YET · DIVE TO SCORE');
    expect(BRIDGE.noTeam).toEqual(['NO TEAM YET', 'PICK A TEAM TO RANK']);
    expect(BRIDGE.opens('2026-12-07T09:00:00.000Z')).toBe('TANK OPENS 7 DECEMBER');
    expect(BRIDGE.closedAfter('2026-12-07T18:00:00.000Z')).toBe('TANK CLOSED 7 DECEMBER');
    expect(BRIDGE.offline).toBe('PRACTICE ONLY · NOT RANKED');
    expect(BRIDGE.logOut).toBe('Not you? Log out');
    expect(BRIDGE.guest).toEqual({ name: 'GUEST DIVER', text: "Log in to take command. Guest dives don't count.", logIn: 'Log in', register: 'Register' });
    expect(BRIDGE.piecesCount(2, 5)).toBe('2 / 5');
    expect(BRIDGE.sonarLabel(2, 5)).toBe('Sonar: 2 of 5 pieces found');
  });

  it('writes the comms lines with the COMMS prefix apart, so the console adds it once', () => {
    const gauchos = { name: 'DM Argentina', nickname: 'Los Gauchos' };
    expect(BRIDGE.comms.prefix).toBe('COMMS › ');
    expect(BRIDGE.comms.gap(180, { name: 'Drupal', nickname: null })).toBe('180 to pass Drupal');
    expect(BRIDGE.comms.top).toBe('Top team');
    expect(BRIDGE.comms.noPoints(gauchos)).toBe('Los Gauchos has no points yet');
    expect(BRIDGE.comms.noTeam).toBe('No team yet. Your score still counts.');
    expect(BRIDGE.comms.started('Diego Herrera')).toBe('Diego Herrera is diving too');
    expect(BRIDGE.comms.finished('Diego Herrera', 6900)).toBe('Diego Herrera finished: 6,900');
    expect(BRIDGE.comms.rankUp(gauchos, 3)).toBe('Los Gauchos moved up to rank 3');
    expect(BRIDGE.comms.practice).toBe('Practice dive. Not ranked.');
    expect(BRIDGE.comms.guest).toBe('Log in after this dive to save it');
    // The right-pointing angle quotation mark is not a dash (the dash sweep above covers the file).
    expect(BRIDGE.comms.prefix).not.toMatch(/[\u2013\u2014]/);
  });

  it('gives the End card a status view for each state of the dive (Plan 4c spec 4.2)', () => {
    const view = (dive) => endStatusView({ score: 6450, ...dive });
    expect(view({ mode: 'starting', pending: false, result: null })).toEqual({ parts: [{ type: 'text', text: END_STATUS.sending }], muted: true, team: false });
    expect(END_STATUS.sending).toBe('Saving your score...');
    expect(view({ mode: 'online', pending: true, result: null }).parts[0].text).toBe(END_STATUS.pending);
    expect(view({ mode: 'practice', pending: false, result: null })).toEqual({ parts: [{ type: 'text', text: 'Practice dive, not on the board.' }], muted: true, team: false });
    // Ranked, this finish is the best, climbed 6 places.
    expect(view({ mode: 'online', pending: false, result: { state: 'ranked', rank: 12, bestScore: 6450, previousRank: 18 } })).toEqual({
      parts: [{ type: 'pill', text: 'New best' }, { type: 'text', text: 'Rank 12' }, { type: 'climb', text: '▲ 6 places' }],
      muted: false,
      team: true,
    });
    expect(view({ mode: 'online', pending: false, result: { state: 'ranked', rank: 12, bestScore: 6450, previousRank: 13 } }).parts[2]).toEqual({ type: 'climb', text: '▲ 1 place' });
    // Ranked, not the best: no pill, the best beside the rank; no climb at 0 or below, or without a previous rank.
    expect(view({ mode: 'online', pending: false, result: { state: 'ranked', rank: 12, bestScore: 7100, previousRank: 12 } }).parts).toEqual([{ type: 'text', text: 'Rank 12 · best 7,100' }]);
    expect(view({ mode: 'online', pending: false, result: { state: 'ranked', rank: 12, bestScore: 6450, previousRank: 9 } }).parts).toHaveLength(2);
    expect(view({ mode: 'online', pending: false, result: { state: 'ranked', rank: 12, bestScore: 6450, previousRank: null } }).parts).toHaveLength(2);
    // A hidden player has no rank.
    expect(view({ mode: 'online', pending: false, result: { state: 'ranked', rank: null, bestScore: 6450, previousRank: null } })).toEqual({ parts: [{ type: 'text', text: 'Your best 6,450' }], muted: false, team: true });
    expect(view({ mode: 'online', pending: false, result: { state: 'flagged' } })).toEqual({ parts: [{ type: 'text', text: END_STATUS.unranked }], muted: true, team: false });
    expect(view({ mode: 'online', pending: false, result: { state: 'refused' } }).parts[0].text).toBe('This run could not be ranked.');
  });

  it('words the team part of the End card status line', () => {
    expect(endTeamText({ name: 'DM Argentina', nickname: 'Los Gauchos', rank: 4 })).toBe('Los Gauchos rank 4');
    expect(endTeamText({ name: 'DM Argentina', nickname: null, rank: null, behind: null })).toBe('DM Argentina has no points yet');
    expect(endTeamText({ name: 'DM Argentina', nickname: 'Los Gauchos', rank: null, behind: null })).toBe('Los Gauchos has no points yet');
  });

  it('tells the title when a dive from an earlier visit reached the board', () => {
    expect(lastDiveNotice({ rank: 3, bestScore: 6450 })).toBe('Your last dive reached the board: rank 3, best score 6,450.');
  });

  it('words the Leaderboard screen', () => {
    expect(LEADERBOARD_COPY.players).toBe('Players');
    expect(LEADERBOARD_COPY.teams).toBe('Teams');
    expect(leaderboardYou(56, 8450)).toBe('You: rank 56, best score 8,450.');
    expect(finishedOf(7, 12)).toBe('7 of 12');
    expect(LEADERBOARD_COPY.noPoints).toBe('no points yet');
    expect(LEADERBOARD_COPY.total).toBe('Total');
    expect(teamsFootnote()).toBe("Sum of each member's best score.");
  });

  it('names a team with its nickname first and the functional name in brackets (Plan 4)', () => {
    expect(teamFullName({ name: 'DM Argentina', nickname: 'Los Gauchos' })).toBe('Los Gauchos (DM Argentina)');
    expect(teamFullName({ name: 'Drupal', nickname: null })).toBe('Drupal');
  });

  it('words the team rank line for a ranked and an unranked team', () => {
    const gauchos = { name: 'DM Argentina', nickname: 'Los Gauchos', rank: 4, total: 25600, behind: { team: { name: 'Drupal', nickname: null }, points: 180 } };
    expect(teamRankLine(gauchos)).toBe('Los Gauchos, rank 4, total 25,600. 180 behind Drupal.');
    expect(teamRankLine(gauchos, { withBehind: false })).toBe('Los Gauchos, rank 4, total 25,600.');
    expect(teamRankLine({ ...gauchos, rank: 1, behind: null })).toBe('Los Gauchos, rank 1, total 25,600.');
    expect(teamRankLine({ name: 'DM Argentina', nickname: 'Los Gauchos', rank: null, total: 0, behind: null })).toBe(
      'Los Gauchos has no points yet.',
    );
    expect(teamRankLine({ name: 'Drupal', nickname: null, rank: null, behind: null })).toBe('Drupal has no points yet.');
  });

  it('words the team totals on the title board and the team page', () => {
    expect(TITLE_BOARD_COPY.teamsNote).toBe('total of best scores');
    expect(noRankedTeams).toBe('No team has points yet.');
    expect(TEAM_PAGE_COPY.total).toBe('Total');
    expect(teamBehindLine({ rank: null, behind: null })).toBe('No points yet. Dive to put the team on the board.');
  });

  it('words the Share texts with the game link', () => {
    const url = 'https://test.example';
    const gauchos = { name: 'DM Argentina', nickname: 'Los Gauchos', rank: 4 };
    expect(shareDiveText({ score: 6450, team: gauchos }, url)).toBe(`I scored 6,450 in Deep Harvest. Los Gauchos (DM Argentina) is rank 4. Come and dive: ${url}`);
    expect(shareDiveText({ score: 6450, team: { ...gauchos, rank: null, behind: null } }, url)).toBe(
      `I scored 6,450 in Deep Harvest. Come and dive: ${url}`,
    );
    expect(shareDiveText({ score: 100, team: null }, url)).toBe(`I scored 100 in Deep Harvest. Come and dive: ${url}`);
    expect(inviteText(gauchos, `${url}/?join=K7QM2P`)).toBe('Join Los Gauchos (DM Argentina) in Deep Harvest: https://test.example/?join=K7QM2P');
  });

  it('words the email field error with the domain', () => {
    expect(emailLocalError(config.accounts.allowedDomains[0])).toBe(`Type the part of your work email before @${config.accounts.allowedDomains[0]}.`);
  });

  it('names every Christmas sound mode and holds the greeting, with no dashes', () => {
    for (const mode of config.christmas.audio.modes) expect(SOUND_COPY.names[mode]).toBeTruthy();
    expect(SEASON_COPY.christmas.greeting).toBe("Season's Greetings from GDM");
    const strings = [...Object.values(SOUND_COPY.names), SEASON_COPY.christmas.greeting];
    for (const text of strings) expect(text).not.toMatch(/[\u2013\u2014]/);
  });
  it('copy.js keeps only brand and symbol literals above the admin block', () => {
    const text = readFileSync('src/ui/copy.js', 'utf8');
    const marker = '// Admin page: English only (P1)';
    expect(text).toContain(marker);
    const code = text
      .slice(0, text.indexOf(marker))
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
    const pattern = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
    const collect = (source) =>
      [...source.matchAll(pattern)].flatMap((m) => {
        if (m[3] === undefined) return [m[1] ?? m[2]];
        // A template's fixed text, then the quoted strings inside its ${...} parts.
        const inner = [...m[3].matchAll(/\$\{([^}]*)\}/g)].flatMap((part) => collect(part[1]));
        return [m[3].replace(/\$\{[^}]*\}/g, ''), ...inner];
      });
    const literals = collect(code);
    const allowed = ['Deep Harvest', 'Dive into the GDM year', 'Deep Harvest: Dive into the GDM year', 'GDM, Global Digital Marketing', 'GDM Crazy 2026'];
    // Identifiers and code inside a template are not words; quoted strings inside it are checked.
    const words = literals.filter((literal) => /[A-Za-z]/.test(literal) && /\s/.test(literal));
    expect(words.filter((literal) => !allowed.includes(literal))).toEqual([]);
  });

  it('glue lines read as before', () => {
    const swarm = DIVE_NOTES.find((note) => note.id === 'swarm');
    expect(radioLiveLine(swarm)).toBe(`Lookout \u00b7 alert: ${swarm.text}`);
    expect(shareFallbackLine('x')).toBe(`${SHARE_COPY.failed} x`);
    expect(confirmLabel('Remove')).toBe('Remove: Sure?');
  });
});
