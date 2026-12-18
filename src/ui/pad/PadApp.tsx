import { useEffect, useRef, useState } from "react";
import { PadClient } from "../../lib/pad";
import { UnauthorizedError, createTransport } from "../../lib/transport";
import { avatarOf } from "../../lib/avatar";
import type { DrawPub } from "../../lib/protocol";
import { fmtSecs, useSubscribe, useTicker } from "../hooks";
import { Ring } from "../HintTiles";
import { RoomGate } from "../stage/StageApp";
import { CANVAS_H, CANVAS_SCALE, CANVAS_W, paintStroke, prepCanvas, type Stroke } from "../../lib/strokes";

const PALETTE = ["#111111", "#e74c3c", "#ff9f43", "#f1c40f", "#2ecc71", "#3498db", "#8e44ad", "#8d5524", "#ffffff"];

/** the drawing pad (iPad on the stage): its own login, receives the secret word + picture, sends strokes */
export function PadApp() {
  const params = new URLSearchParams(location.search);
  const [room, setRoom] = useState((params.get("room") || sessionStorage.getItem("opl-pad-room") || "").toUpperCase());
  const [client, setClient] = useState<PadClient | null>(null);
  const [needLogin, setNeedLogin] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState("");
  const starting = useRef(false);

  const start = async (password?: string) => {
    if (starting.current || !room) return;
    starting.current = true;
    setBusy(true);
    try {
      const tr = await createTransport({ role: "pad", room, password });
      if (password) sessionStorage.setItem("opl-pad-pw", password);
      sessionStorage.setItem("opl-pad-room", room);
      setClient(new PadClient(tr, room));
      setNeedLogin(false);
    } catch (e) {
      if (e instanceof UnauthorizedError) {
        sessionStorage.removeItem("opl-pad-pw");
        setWrong(!!password);
        setNeedLogin(true);
      }
    } finally {
      starting.current = false;
      setBusy(false);
    }
  };

  useEffect(() => {
    if (room) void start(sessionStorage.getItem("opl-pad-pw") || undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room]);

  if (!room) return <RoomGate title="Drawing pad" icon="🖊️" onRoom={setRoom} />;
  if (client) return <Pad client={client} />;
  if (needLogin) {
    return (
      <div className="page center">
        <div className="hero"><div className="herologo">🖊️</div><h1>Drawing pad login</h1><p className="muted">Room {room}</p></div>
        <form className="card stack" onSubmit={(e) => { e.preventDefault(); void start(pw); }}>
          <label className="muted">Drawing pad password</label>
          <input className="input" type="password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
          {wrong && <div className="warn" style={{ borderRadius: 10 }}>Wrong password</div>}
          <button className="btn big" disabled={!pw || busy} type="submit">{busy ? "Checking…" : "Connect this iPad"}</button>
        </form>
      </div>
    );
  }
  return <div className="page center"><h1>Connecting…</h1></div>;
}

function Pad({ client }: { client: PadClient }) {
  useSubscribe(client.listeners);
  useTicker(250);
  const s = client.state;
  const g = s && s.phase === "game" && s.game === "draw" ? (s.g as DrawPub) : null;
  const sec = client.secret && g && client.secret.rk === g.rk ? client.secret : null;

  const shell = (children: React.ReactNode) => (
    <div className="padapp">
      <div className="padstatus">
        <span className="pill">🖊️ Room {client.room}</span>
        <span className={"pill status" + (/^connected/i.test(client.tr.statusText ?? "connected") ? " good" : " bad")}><i /> {client.tr.statusText ?? client.tr.mode}</span>
      </div>
      {children}
    </div>
  );

  if (!s) {
    return shell(<div className="padhero"><div className="herologo">🖊️</div><h1>Connecting…</h1><p className="muted">Waiting for the host screen in room {client.room}</p></div>);
  }
  if (!g) {
    return shell(
      <div className="padhero">
        <div className="herologo">🎨</div>
        <h1>Drawing pad is ready</h1>
        <p className="muted">Waiting for the host to start a game. Keep this screen open!</p>
      </div>
    );
  }
  const now = client.now();

  if (g.stage === "over") {
    return shell(<div className="padhero"><div className="herologo">🏁</div><h1>That’s a wrap!</h1><p className="muted">Thanks for drawing. Waiting for the next game…</p></div>);
  }
  if (g.stage === "reveal") {
    return shell(
      <div className="padhero">
        <div className="bounce bigavatar">{g.emoji ?? "🎉"}</div>
        <h1>The word was <span className="hl">{g.word}</span></h1>
        <p className="stage-sub">{g.solvedCount} player{g.solvedCount === 1 ? "" : "s"} guessed it · {g.drawerName} earned +{g.recap?.drawerPoints ?? 0}</p>
        <p className="muted">Next drawer is being picked…</p>
      </div>
    );
  }
  if (g.stage === "call") return shell(<CallView client={client} g={g} now={now} />);
  if (g.stage === "prep") return shell(<PrepView client={client} g={g} sec={sec} now={now} />);
  return shell(<DrawView client={client} g={g} sec={sec} now={now} />);
}

function CallView({ client, g, now }: { client: PadClient; g: DrawPub; now: number }) {
  const [pressed, setPressed] = useState("");
  const left = (g.callEndsAt ?? 0) - now;
  const done = pressed === g.rk;
  return (
    <div className="padhero">
      <div className="bounce bigavatar">{avatarOf(g.drawerId)}</div>
      <h1>Round {g.round}: <span className="hl">{g.drawerName}</span>, it’s you! 🎉</h1>
      <p className="stage-sub">Step up to the panel, then tap the button.</p>
      <button
        className="btn big go padgo"
        disabled={done}
        onClick={() => { setPressed(g.rk); client.ready(g.rk); }}
      >
        {done ? "Get ready…" : "✋ I’m here — I’m ready!"}
      </button>
      <div className="row"><Ring left={left} total={Math.max(1, g.callMs)} small /><span className="muted">If nobody shows up, someone else is picked.</span></div>
      <p className="muted small">🙈 The word appears only after you tap ready — and only on this screen.</p>
    </div>
  );
}

function WordCard({ sec, hide }: { sec: { word?: string; emoji?: string; img?: string }; hide?: boolean }) {
  return (
    <div className="padcard">
      <div className="picframe big">
        {sec.img ? <img src={sec.img} alt="" /> : <span className="emoji">{sec.emoji ?? "❔"}</span>}
      </div>
      <div className="secretlabel">Your secret word</div>
      <div className={"secretword" + (hide ? " hidden" : "")}>{hide ? "• • • • •" : sec.word}</div>
    </div>
  );
}

function PrepView({ client, g, sec, now }: { client: PadClient; g: DrawPub; sec: { word?: string; emoji?: string; img?: string; rerolls: number } | null; now: number }) {
  const left = (g.prepEndsAt ?? 0) - now;
  return (
    <div className="padprep">
      <div className="padprep-left">
        {sec?.word ? <WordCard sec={sec} /> : <div className="padcard"><p className="muted">Getting your word…</p></div>}
      </div>
      <div className="padprep-right">
        <div className="stage-sub">Study it! Drawing starts in</div>
        <div className="countbig">{fmtSecs(left)}</div>
        <div className="bar prepbar"><i style={{ width: `${Math.max(0, Math.min(100, (left / Math.max(1, g.prepMs)) * 100))}%` }} /></div>
        <button className="btn big go" onClick={() => client.go(g.rk)}>✅ I’m ready to draw — start now!</button>
        <p className="muted">Or wait for the timer. The picture stays visible while you draw. 🎨</p>
        {(sec?.rerolls ?? 0) > 0 && <button className="btn ghost" onClick={() => client.reroll(g.rk)}>🎲 Give me a different word</button>}
        <p className="muted small">Tip: tilt the iPad slightly away from the audience.</p>
      </div>
    </div>
  );
}

function DrawView({ client, g, sec, now }: { client: PadClient; g: DrawPub; sec: { word?: string; emoji?: string; img?: string; rerolls: number } | null; now: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const strokes = useRef<Stroke[]>([]);
  const cur = useRef<{ s: Stroke; sid: number; sent: number; pid: number } | null>(null);
  const [color, setColor] = useState(PALETTE[0]);
  const [size, setSize] = useState(5);
  const [hide, setHide] = useState(false);
  // palm rejection: once an Apple Pencil touches the screen, fingers are ignored (can be switched back on)
  const [fingers, setFingers] = useState(true);
  const fingersRef = useRef(true);
  fingersRef.current = fingers;
  const colorRef = useRef(color); colorRef.current = color;
  const sizeRef = useRef(size); sizeRef.current = size;
  const rkRef = useRef(g.rk); rkRef.current = g.rk;
  const left = g.endsAt - now;

  const redraw = () => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (const s of strokes.current) paintStroke(ctx, s);
  };
  useEffect(() => {
    const c = ref.current!;
    ctxRef.current = prepCanvas(c);
    redraw();
    // stop iPadOS from scrolling / zooming / selecting while drawing with a pencil or finger
    const stop = (e: Event) => e.preventDefault();
    c.addEventListener("touchstart", stop, { passive: false });
    c.addEventListener("touchmove", stop, { passive: false });
    c.addEventListener("gesturestart", stop as EventListener);
    return () => {
      c.removeEventListener("touchstart", stop);
      c.removeEventListener("touchmove", stop);
      c.removeEventListener("gesturestart", stop as EventListener);
    };
  }, []);
  useEffect(() => { strokes.current = []; cur.current = null; redraw(); }, [g.rk]);

  const flush = (final = false) => {
    const c = cur.current;
    if (c && c.s.pts.length > c.sent) {
      const from = Math.max(0, c.sent - 1);
      client.stroke(rkRef.current, c.s.c, c.s.w, c.s.pts.slice(from).map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000] as [number, number]), c.sid);
      c.sent = c.s.pts.length;
    }
    if (final) cur.current = null;
  };
  useEffect(() => {
    const t = setInterval(() => flush(), 80);
    return () => clearInterval(t);
  }, [client]);

  const toPt = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  const allowed = (e: React.PointerEvent) => {
    if (e.pointerType === "pen") {
      if (fingersRef.current && e.type === "pointerdown") setFingers(false);
      return true;
    }
    if (e.pointerType === "touch") return fingersRef.current;
    return e.buttons !== 0 || e.type === "pointerdown";
  };
  const down = (e: React.PointerEvent) => {
    if (cur.current || !allowed(e)) return;
    e.preventDefault();
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
    const s: Stroke = { sid: 0, c: colorRef.current, w: sizeRef.current, pts: [toPt(e)] };
    strokes.current.push(s);
    cur.current = { s, sid: client.newStrokeId(), sent: 0, pid: e.pointerId };
    paintStroke(ctxRef.current!, s);
  };
  const move = (e: React.PointerEvent) => {
    const c = cur.current;
    if (!c || c.pid !== e.pointerId) return;
    e.preventDefault();
    // use every sample the pencil produced between frames, not just the last one
    const native = e.nativeEvent as PointerEvent;
    const evs = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
    const list = evs.length ? evs : [native];
    const before = c.s.pts.length;
    for (const ev of list) c.s.pts.push(toPt(ev));
    paintStroke(ctxRef.current!, c.s, before);
  };
  const up = (e: React.PointerEvent) => {
    const c = cur.current;
    if (!c || c.pid !== e.pointerId) return;
    flush(true);
  };

  return (
    <div className="padmain2">
      <div className="padcanvaswrap">
        <canvas
          ref={ref}
          width={CANVAS_W * CANVAS_SCALE}
          height={CANVAS_H * CANVAS_SCALE}
          className="padcanvas2"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>
      <div className="padpanel">
        <div className="padpanel-top">
          <Ring left={left} total={Math.max(1, g.endsAt - g.startedAt)} />
          <div className="grow">
            <div className="muted small">Round {g.round}/{g.rounds}</div>
            <div><b>{g.solvedCount}</b>/{g.guessers} guessed</div>
          </div>
        </div>
        {sec?.word ? <WordCard sec={sec} hide={hide} /> : <div className="padcard"><p className="muted">…</p></div>}
        <div className="row tools">
          <button className="btn small" onClick={() => setHide((h) => !h)}>{hide ? "👁 Show word" : "🙈 Hide word"}</button>
          {(sec?.rerolls ?? 0) > 0 && g.solvedCount === 0 && <button className="btn small" onClick={() => client.reroll(g.rk)}>🎲 New word</button>}
        </div>
        <div className="palette">
          {PALETTE.map((c) => <button key={c} className={"sw" + (c === color ? " sel" : "")} style={{ background: c }} onClick={() => setColor(c)} aria-label={c} />)}
        </div>
        <div className="row tools">
          {[3, 6, 12].map((n) => <button key={n} className={"btn small" + (n === size ? " on" : "")} onClick={() => setSize(n)}>{n === 3 ? "•" : n === 6 ? "●" : "⬤"}</button>)}
          <button className="btn small" onClick={() => { strokes.current.pop(); redraw(); client.undo(g.rk); }}>↩ Undo</button>
          <button className="btn small" onClick={() => { strokes.current = []; redraw(); client.clear(g.rk); }}>🗑</button>
        </div>
        <button className={"btn small" + (fingers ? " on" : "")} onClick={() => setFingers((f) => !f)} title="When off, only the Apple Pencil draws (palm rejection)">
          {fingers ? "👆 Fingers draw: on" : "✏️ Pencil only (palm safe)"}
        </button>
        <p className="muted small">Don’t write the word! Everyone sees your drawing on the big screen.</p>
      </div>
    </div>
  );
}
