import { channels, type DrawMsg, type FeedMsg, type PadIn, type PadSecret, type PubState } from "./protocol";
import { StrokeStore } from "./strokes";
import type { Transport } from "./transport";

/** the drawing pad (iPad): reads public state + its private secret, sends ready / strokes */
export class PadClient {
  state: PubState | null = null;
  secret: PadSecret | null = null;
  offset = 0;
  listeners = new Set<() => void>();
  private unsubs: (() => void)[] = [];
  private hb?: ReturnType<typeof setInterval>;
  private sid = 0;

  constructor(public tr: Transport, public room: string) {
    this.unsubs.push(
      tr.subscribe(channels.state(room), (s) => {
        if (!s || s.t !== "state") return;
        this.offset = s.now - Date.now();
        this.state = s;
        this.emit();
      }),
      tr.subscribe(channels.pad(room), (m) => {
        if (!m || m.t !== "pad") return;
        this.secret = m;
        this.emit();
      })
    );
    this.hello();
    this.hb = setInterval(() => this.hello(), 4000);
    if (typeof window !== "undefined") {
      window.addEventListener("pagehide", this.bye);
      document.addEventListener("visibilitychange", this.wake);
    }
  }

  now() {
    return Date.now() + this.offset;
  }
  private emit() {
    this.listeners.forEach((l) => l());
  }
  private hello() {
    this.tr.publish(channels.padin(this.room), { t: "padHello" } satisfies PadIn);
  }
  private bye = () => this.tr.publish(channels.padin(this.room), { t: "padBye" } satisfies PadIn);
  private wake = () => {
    if (document.visibilityState === "visible") this.hello();
  };
  go(rk: string) {
    this.tr.publish(channels.padin(this.room), { t: "padGo", rk } satisfies PadIn);
  }
  ready(rk: string) {
    this.tr.publish(channels.padin(this.room), { t: "padReady", rk } satisfies PadIn);
  }
  reroll(rk: string) {
    this.tr.publish(channels.padin(this.room), { t: "padReroll", rk } satisfies PadIn);
  }
  private draw(m: DrawMsg) {
    this.tr.publish(channels.draw(this.room), m);
  }
  stroke(rk: string, c: string, w: number, pts: [number, number][], sid: number) {
    this.draw({ t: "stroke", rk, sid, c, w, pts });
  }
  clear(rk: string) {
    this.draw({ t: "clear", rk });
  }
  undo(rk: string) {
    this.draw({ t: "undo", rk });
  }
  newStrokeId() {
    return ++this.sid + Math.floor(Math.random() * 1e6) * 1000;
  }
  close() {
    if (typeof window !== "undefined") {
      window.removeEventListener("pagehide", this.bye);
      document.removeEventListener("visibilitychange", this.wake);
    }
    clearInterval(this.hb);
    this.unsubs.forEach((u) => u());
  }
}

/** the big screen: read-only, shows public state and the live drawing */
export class StageClient {
  state: PubState | null = null;
  offset = 0;
  store = new StrokeStore();
  /** fast-lane guesses; overrides the (slower) copy inside the state while it is for the same round */
  live: FeedMsg | null = null;
  listeners = new Set<() => void>();
  private unsubs: (() => void)[] = [];

  constructor(public tr: Transport, public room: string) {
    this.unsubs.push(
      tr.subscribe(channels.state(room), (s) => {
        if (!s || s.t !== "state") return;
        this.offset = s.now - Date.now();
        this.state = s;
        this.listeners.forEach((l) => l());
      }),
      tr.subscribe(channels.draw(room), (m) => this.store.apply(m)),
      tr.subscribe(channels.feed(room), (m) => {
        if (!m || m.t !== "feed") return;
        this.live = m;
        this.listeners.forEach((l) => l());
      })
    );
  }
  now() {
    return Date.now() + this.offset;
  }
  close() {
    this.unsubs.forEach((u) => u());
  }
}
