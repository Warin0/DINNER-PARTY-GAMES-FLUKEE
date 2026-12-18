// Shared message contracts and channel naming.
// Channels:
//   opl:<room>:state       host -> everyone      (low-rate public snapshot)
//   opl:<room>:in:<0..7>   players -> host       (sharded so no channel exceeds ~50 msg/s)
//   opl:<room>:p:<id>      host -> one player    (private: bingo card, results)
//   opl:<room>:pad         host -> drawing pad   (private: the secret word + picture, only the pad can read it)
//   opl:<room>:padin       pad -> host           (ready / re-roll / heartbeat)
//   opl:<room>:draw        pad -> stage + host   (live strokes)

export type GameId = "draw" | "bingo" | "race";
export const SHARDS = 8;

export function shard(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % SHARDS;
}

export const channels = {
  state: (room: string) => `opl:${room}:state`,
  inboxFor: (room: string, id: string) => `opl:${room}:in:${shard(id)}`,
  inbox: (room: string, n: number) => `opl:${room}:in:${n}`,
  priv: (room: string, id: string) => `opl:${room}:p:${id}`,
  pad: (room: string) => `opl:${room}:pad`,
  padin: (room: string) => `opl:${room}:padin`,
  draw: (room: string) => `opl:${room}:draw`,
  feed: (room: string) => `opl:${room}:feed`
};

/** live guess feed + who has solved it, for the stage only (fast lane: sent within ~0.2 s of a guess) */
export interface FeedMsg {
  t: "feed";
  rk: string;
  feed: { name: string; text: string; ok: boolean }[];
  solvers: string[];
  solvedCount: number;
  guessers: number;
}

// ---------- drawing pad (iPad) <-> host ----------
/** what only the drawing pad may know about the current round */
export interface PadSecret {
  t: "pad";
  /** round key; changes on every attempt (also after a skipped drawer) */
  rk: string;
  word?: string;
  emoji?: string;
  img?: string;
  rerolls: number;
}
export type PadIn =
  | { t: "padHello" }
  | { t: "padReady"; rk: string }
  | { t: "padReroll"; rk: string }
  /** the drawer is done studying: skip the rest of the countdown */
  | { t: "padGo"; rk: string }
  | { t: "padBye" };
/** live drawing, pad -> stage */
export type DrawMsg =
  | { t: "stroke"; rk: string; sid: number; c: string; w: number; pts: [number, number][] }
  | { t: "clear"; rk: string }
  | { t: "undo"; rk: string };

// ---------- public state (host -> all phones) ----------
export interface DrawPub {
  /** call = the picked player walks to the drawing pad and presses "ready"; prep = the countdown before the clock starts */
  stage: "call" | "prep" | "draw" | "reveal" | "over";
  /** round key (see PadSecret.rk) */
  rk: string;
  /** when the walk-to-the-pad window runs out and somebody else is picked (stage "call") */
  callEndsAt?: number;
  /** length of the walk-to-the-pad window (ms) */
  callMs: number;
  /** is the drawing pad connected */
  padOnline: boolean;
  /** latest guesses for the big screen */
  feed: { name: string; text: string; ok: boolean }[];
  /** the round's result, during the reveal */
  recap?: { solvers: { name: string; ms: number; points: number }[]; drawerPoints: number; solvedCount: number };
  awards?: { fastest?: { name: string; ms: number; word: string }; artist?: { name: string; points: number; word: string } };
  round: number;
  rounds: number;
  drawerId: string;
  drawerName: string;
  hint: string;
  /** seconds a round lasts once drawing starts */
  seconds: number;
  /** when prep auto-starts the drawing (stage "prep") */
  prepEndsAt?: number;
  /** length of the prep window (ms) */
  prepMs: number;
  /** emoji picture of the word (shown at the reveal) */
  emoji?: string;
  startedAt: number;
  endsAt: number;
  solvedCount: number;
  guessers: number;
  solvers: string[];
  word?: string;
  /** id of this drawing session (so phones never show a previous session's results) */
  sid: string;
  /** session standings: top 5 after a round, top 10 at the end */
  board?: { name: string; total: number; gain: number }[];
}
export interface BingoPub {
  stage: "running" | "over";
  pattern: "line" | "full";
  called: number[];
  intervalMs: number;
  nextAt: number;
  winners: { name: string; place: number }[];
}
export interface RacePub {
  stage: "countdown" | "run" | "over";
  startAt: number;
  endsAt: number;
  target: number;
  finishers: string[];
}
export interface PubState {
  t: "state";
  now: number;
  rev: number;
  room: string;
  phase: "lobby" | "game";
  game?: GameId;
  counts: { joined: number; ready: number; online: number };
  top: { name: string; score: number }[];
  g?: DrawPub | BingoPub | RacePub;
}

// ---------- private host -> player ----------
export type PrivMsg =
  | { t: "welcome"; id: string; name: string; color: string; score: number; ready: boolean }
  | { t: "me"; score: number; ready: boolean; rank: number }
  | { t: "card"; card: number[][] }
  | { t: "guessOk"; points: number }
  | {
      t: "roundResult";
      sid: string;
      round: number;
      rounds: number;
      /** points you earned this round (guess speed bonus, or drawer bonus) */
      points: number;
      /** guess time in ms if you guessed it, else 0 */
      ms: number;
      drawer: boolean;
      total: number;
      rank: number;
      players: number;
      perRound: number[];
      final: boolean;
    }
  | { t: "claimResult"; ok: boolean; place?: number; msg: string; lockMs?: number }
  | { t: "unknown" };

// ---------- player -> host ----------
export type InMsg =
  | { t: "join"; id: string; name: string }
  | { t: "hello"; id: string }
  | { t: "ready"; id: string; ready: boolean }
  | { t: "guess"; id: string; text: string }
  | { t: "bye"; id: string }
  | { t: "claim"; id: string }
  | { t: "steps"; id: string; n: number };

export const COLORS = [
  "#ff5d73", "#ff9f43", "#feca57", "#1dd1a1", "#48dbfb", "#54a0ff",
  "#5f27cd", "#c56cf0", "#ff6bd6", "#00d2d3", "#ee5a24", "#9ade4b"
];
