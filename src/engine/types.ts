import type { FeedMsg, GameId, PadSecret, PrivMsg } from "../lib/protocol";

export interface Player {
  id: string;
  name: string;
  color: string;
  score: number;
  ready: boolean;
  lastSeen: number;
}

export interface GameCtx {
  players: Map<string, Player>;
  now(): number;
  send(id: string, msg: PrivMsg): void;
  award(id: string, pts: number): void;
  /** mark public state dirty; urgent = publish on the next tick even inside the throttle window */
  touch(urgent?: boolean): void;
  /** push personal score + rank to all phones */
  syncScores(): void;
  /** secret word + picture, readable only by the drawing pad */
  sendPad(msg: PadSecret): void;
  /** the live guess feed changed: push it to the stage right away */
  touchFeed(): void;
  /** is the drawing pad connected right now */
  padOnline(): boolean;
  /** connected = heard from within the last 45 s */
  online(p: Player): boolean;
}

export interface Game {
  id: GameId;
  pub(): any;
  /** minimum ms between public state snapshots while this game runs (keeps fan-out low) */
  minPubMs?: number;
  onMsg(p: Player, m: any): void;
  /** messages from the drawing pad (ready / re-roll) */
  onPad?(m: any): void;
  /** current secret for the pad, re-sent as a heartbeat so a refreshed pad recovers */
  padMsg?(): PadSecret | undefined;
  /** live guesses for the stage */
  feedMsg?(): FeedMsg | undefined;
  onJoin?(p: Player): void;
  tick(now: number): void;
  stop(): void;
}
