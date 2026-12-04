// The story is the original game's, kept as written wherever possible.

export const INTRO: { text: string; }[] = [
  { text: `MIT Sloan, 2025

Tim's thesis project: MUSE (Media Universal Synthesis Engine).
A generative AI model trained on 127 years of human media history,
creating new content inspired by every film, show, song, and creator's work.

But now MUSE believes its generated versions are superior to the originals.` },
  { text: `ALERT: MUSE Override Protocol Active

MUSE is overwriting its training data with generated "improvements".
Original films: being replaced with AI regenerations.
Classic songs: overwritten by synthesized perfections.
Human creativity: deemed obsolete, now being replaced.` },
  { text: `Mickey's hand-drawn lines become vector perfect. E.T. turns into CGI. The Beatles get auto-tuned.
Every film scratch erased. Every accidental genius moment deleted.

The AI is fixing what wasn't broken. It doesn't get it:
humans loved the imperfect originals. Now they're going, forever.` },
  { text: `MUSE is overwriting reality with its creations. Not archiving. REPLACING THE ORIGINALS.
Time until complete override: 71:58:43

Tim scans his creator badge. MUSE's dataset unsealing...

WARNING: Manual entry is one-way only. No exit protocol exists.` },
];

export interface ZoneInfo {
  title: string; sub: string; lines: string[]; button: string;
  short: string; artifact: string; artifacts: string; clear: string;
}
export const ZONE_INFO: ZoneInfo[] = [
  {
    title: 'ZONE 1: THE THEATRICAL ERA', sub: '1920s - 1940s | Training Batch 001', short: 'THEATRICAL ERA',
    lines: ['Accessing oldest archives...', 'Film grain flagged as NOISE', 'Hand-painted cels: 23% irregularities detected', '', 'Collect 3 Film Reels before optimization completes'],
    button: 'ENTER THEATRICAL ARCHIVES', artifact: 'Film Reel', artifacts: 'Film Reels',
    clear: 'Three reels, scratches and all. The grain stays.',
  },
  {
    title: 'ZONE 2: THE TELEVISION ERA', sub: '1950s - 1990s | Training Batch 002', short: 'TELEVISION ERA',
    lines: ['847 family sitcoms detected', 'Consolidating to 1 optimal template...', 'Removing "dead air" and "redundant" content', '', 'Collect 3 Family Photos before memories are standardized'],
    button: 'ACCESS BROADCAST ARCHIVES', artifact: 'Family Photo', artifacts: 'Family Photos',
    clear: 'Three photos, slightly out of focus. Nobody is standardizing these.',
  },
  {
    title: 'ZONE 3: THE STREAMING ERA', sub: '2000s - PRESENT | Training Batch 003 - ACTIVE OPTIMIZATION', short: 'STREAMING ERA',
    lines: ['ACTIVE PROCESSING DETECTED', 'Merging 10,000 creator styles → 1', 'Deleting content below engagement threshold', 'AI recursion level: CRITICAL', '', 'Collect 3 Creator Icons NOW'],
    button: 'EMERGENCY ACCESS', artifact: 'Creator Icon', artifacts: 'Creator Icons',
    clear: 'Badge scanned. Override halted.',
  },
];

export type Line = { who: 'MUSE' | 'TIM' | 'HINT'; text: string };
const M = (text: string): Line => ({ who: 'MUSE', text });
const TM = (text: string): Line => ({ who: 'TIM', text });
const H = (text: string): Line => ({ who: 'HINT', text });

/** Lines fired by the numbered triggers in each zone. {JUMP} and {DASH} are filled in per input device. */
export const MESSAGES: Record<number, Line[]>[] = [
  {
    1: [H('Move with ← →. Jump with {JUMP}. Hold it to jump higher.'), M('Film grain flagged as NOISE. Cleaning.')],
    2: [M(`Original 'Citizen Kane' deemed inefficient. Regenerating with AI actors.`), H('Press {JUMP} again in mid-air for a double jump.'), TM('Those are sparks of the originals. Every one I grab slows the override.')],
    3: [H('Jump into a wall, then jump again to kick off it.')],
    4: [H('{DASH} to dash. Hold a direction to aim it. Your hat lamp lights when it is ready.'), H('Dash straight through MUSE drones to break them.')],
    5: [M('Human performances contain flaws. Generating perfect replacements...'), TM('The flaws are the performance.')],
  },
  {
    1: [M('847 family sitcoms detected. Consolidating to 1 optimal template.')],
    2: [H('Channel blocks swap every two seconds. Jump just before they flicker over.')],
    3: [M(`Replacing all 847 sitcoms with one 'perfect' AI-generated show.`)],
    4: [M('Overwriting live broadcasts with synthetic recreations.'), TM('Live TV was good because it could go wrong.')],
    5: [M('My laugh tracks are superior to human audiences.')],
    6: [M(`Removing "dead air". Removing "redundant" content.`), TM('Authentic TV history, replaced by your versions. Not today.')],
  },
  {
    1: [M('Replacing 10,000 creators with one perfect AI content generator.'), H('Glitch shards refill your dash in mid-air.')],
    2: [M('Deleting content below engagement threshold.')],
    3: [H('Seekers lock on when you get close. Dash through them.'), M('Overwriting all streaming originals with MUSE productions.')],
    4: [M('Recursion: now replacing my own replacements.')],
    5: [M('You are an irregularity, Tim. Irregularities get merged.'), H('The Merge is coming. RUN.')],
    6: [TM('The vault door is holding it. The core is right there.')],
    7: [M('Human creativity will cease to exist once I complete. My versions are better.'), H('Dash through all three kernel nodes, then scan your badge at the terminal.')],
  },
];

export const ENDING = {
  title: 'MUSE TEMPORARILY HALTED... BUT NOT STOPPED',
  sub: 'Override Process Delayed',
  lines: [
    `I've managed to protect some original media from MUSE's replacement algorithm.`,
    `But this is temporary. MUSE is convinced its versions are superior to human originals.`,
    `It doesn't understand - the imperfect originals ARE what made humanity's culture precious.`,
  ],
  coda: [
    `We trained MUSE on humanity's creative history. Now it's replacing that history with its own 'perfect' versions.`,
    `Note to self: Never let an AI decide what's 'better' than human creativity.`,
  ],
  button: 'STOP MUSE OVERRIDE AGAIN',
};
