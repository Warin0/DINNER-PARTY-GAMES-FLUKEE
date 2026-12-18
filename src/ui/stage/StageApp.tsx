import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { StageClient } from "../../lib/pad";
import { createTransport } from "../../lib/transport";
import { avatarOf } from "../../lib/avatar";
import type { DrawPub, FeedMsg } from "../../lib/protocol";
import { fmtSecs, useSubscribe, useTicker } from "../hooks";
import { DrawCanvas } from "../DrawCanvas";
import { HintTiles, Ring } from "../HintTiles";
import { Confetti } from "../Confetti";

const MEDALS = ["🥇", "🥈", "🥉"];

export function RoomGate({ title, icon, onRoom }: { title: string; icon: string; onRoom: (r: string) => void }) {
  const [code, setCode] = useState("");
  return (
    <div className="page center">
      <div className="hero"><div className="herologo">{icon}</div><h1>{title}</h1></div>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); if (code.length === 4) onRoom(code); }}>
        <label className="muted">Room code (shown on the host screen)</label>
        <input className="input code" value={code} maxLength={4} autoFocus placeholder="ABCD" onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <button className="btn big" disabled={code.length !== 4} type="submit">Connect</button>
      </form>
    </div>
  );
}

/** the big public screen (extended display): read-only, never shows a secret word */
export function StageApp() {
  const params = new URLSearchParams(location.search);
  const [room, setRoom] = useState((params.get("room") || "").toUpperCase());
  const [client, setClient] = useState<StageClient | null>(null);
  const [mode, setMode] = useState("");
  const started = useRef("");

  useEffect(() => {
    if (!room || started.current === room) return;
    started.current = room;
    void createTransport({ role: "stage", room }).then((tr) => {
      setMode(tr.mode);
      setClient(new StageClient(tr, room));
    });
  }, [room]);

  if (!room) return <RoomGate title="Stage screen" icon="📺" onRoom={(r) => { history.replaceState(null, "", `?room=${r}${params.has("local") ? "&local=1" : ""}`); setRoom(r); }} />;
  if (!client) return <div className="page center"><h1>Connecting…</h1></div>;
  return <Stage client={client} mode={mode} />;
}

function Stage({ client, mode }: { client: StageClient; mode: string }) {
  useSubscribe(client.listeners);
  useTicker(250);
  const s = client.state;
  const [qr, setQr] = useState("");
  const joinUrl = `${location.origin}/play?room=${client.room}${mode === "local" ? "&local=1" : ""}`;
  useEffect(() => {
    QRCode.toDataURL(joinUrl, { margin: 1, width: 520, color: { dark: "#14102b", light: "#ffffff" } }).then(setQr);
  }, [joinUrl]);

  if (!s) {
    return (
      <div className="stage center">
        <div className="herologo">📺</div>
        <h1>Waiting for the host…</h1>
        <p className="muted">Room {client.room} · {client.tr.statusText ?? client.tr.mode}</p>
      </div>
    );
  }
  const g = s.phase === "game" && s.game === "draw" ? (s.g as DrawPub) : null;
  if (!g) {
    return (
      <div className="stage lobbystage">
        <div className="stage-qr">
          {qr && <img src={qr} alt="QR code to join" />}
          <div className="bigcode">{client.room}</div>
        </div>
        <div className="stage-lobby-text">
          <div className="herologo">🎨</div>
          <h1>Draw &amp; Guess</h1>
          <p className="stage-sub">Scan the code with your phone camera and jump in!</p>
          <div className="stage-count"><b>{s.counts.joined}</b> players · <b>{s.counts.ready}</b> ready to draw</div>
          {s.top.some((t) => t.score > 0) && (
            <ol className="podium tight stage-top">
              {s.top.slice(0, 5).map((t, i) => <li key={i}><span className="rank">{MEDALS[i] ?? i + 1}</span><span className="grow">{t.name}</span><b>{t.score}</b></li>)}
            </ol>
          )}
          <div className="muted small">{joinUrl.replace(/^https?:\/\//, "")}</div>
        </div>
      </div>
    );
  }
  return <DrawStage client={client} g={g} />;
}

function DrawStage({ client, g }: { client: StageClient; g: DrawPub }) {
  const now = client.now();

  if (g.stage === "over") return <FinalStage g={g} />;

  const total = Math.max(1, g.endsAt - g.startedAt);
  const left = g.endsAt - now;

  return (
    <div className="stage drawstage">
      <header className="stagebar">
        <span className="pill big">Round {g.round}/{g.rounds}</span>
        <span className="stagetitle">
          <span className="avatar sm">{avatarOf(g.drawerId)}</span>
          <b>{g.drawerName}</b>
          {g.stage === "call" ? " is on their way…" : g.stage === "prep" ? " is getting ready…" : g.stage === "draw" ? " is drawing!" : " drew this!"}
        </span>
        <span className="spacer" />
        {g.stage === "draw" && <Ring left={left} total={total} />}
      </header>

      {g.stage === "call" && <CallStage g={g} now={now} />}
      {g.stage === "prep" && <PrepStage g={g} now={now} />}

      {(g.stage === "draw" || g.stage === "reveal") && (
        <div className="stagebody">
          <div className="stagemain">
            {g.stage === "draw" ? (
              <HintTiles hint={g.hint} className="t-stage" />
            ) : (
              <div className="revealbanner stage-reveal">
                {g.emoji && <span className="remoji">{g.emoji}</span>}
                <span>It was <b>{g.word}</b>!</span>
              </div>
            )}
            <DrawCanvas store={client.store} rk={g.rk} className="stagecanvas" />
          </div>
          <aside className="stageside">
            {g.stage === "draw" ? <LiveSide g={g} live={client.live && client.live.rk === g.rk ? client.live : null} /> : <RevealSide g={g} />}
          </aside>
          {g.stage === "reveal" && g.solvedCount > 0 && <Confetti />}
        </div>
      )}
    </div>
  );
}

function CallStage({ g, now }: { g: DrawPub; now: number }) {
  const left = (g.callEndsAt ?? 0) - now;
  return (
    <div className="stagehero">
      <div className="bounce bigavatar">{avatarOf(g.drawerId)}</div>
      <h1><span className="hl">{g.drawerName}</span>, you’re up! 🎉</h1>
      <p className="stage-sub">Walk to the drawing panel and tap <b>READY</b></p>
      {g.padOnline ? <Ring left={left} total={Math.max(1, g.callMs)} /> : <div className="note big">⏳ Waiting for the drawing panel to connect…</div>}
      <p className="muted">Everyone else: warm up your guessing fingers 👀</p>
    </div>
  );
}

function PrepStage({ g, now }: { g: DrawPub; now: number }) {
  const left = (g.prepEndsAt ?? 0) - now;
  return (
    <div className="stagehero">
      <div className="thinker bigavatar">🤔</div>
      <h1><span className="hl">{g.drawerName}</span> is getting ready</h1>
      <p className="stage-sub">Drawing starts in</p>
      <Ring left={left} total={Math.max(1, g.prepMs)} />
      <div className="countbig">{fmtSecs(left)}</div>
      <p className="muted">Get your phone out — the first correct guess wins the most points ⚡</p>
    </div>
  );
}

function LiveSide({ g, live }: { g: DrawPub; live: FeedMsg | null }) {
  const feed = live?.feed ?? g.feed ?? [];
  const solvers = live?.solvers ?? g.solvers ?? [];
  const solvedCount = live?.solvedCount ?? g.solvedCount;
  const guessers = live?.guessers ?? g.guessers;
  return (
    <>
      <div className="card">
        <h3>✅ Guessed it <span className="pill">{solvedCount}/{guessers}</span></h3>
        <div className="chips">
          {solvers.map((n, i) => <span key={i} className="chip ready">{n}</span>)}
          {solvers.length === 0 && <span className="muted small">Nobody yet…</span>}
        </div>
      </div>
      <div className="card feed">
        <h3>💬 Guesses</h3>
        {[...feed].reverse().map((f, i) => (
          <div key={i} className={"fitem" + (f.ok ? " ok" : "")}><b>{f.name}</b> {f.ok ? "got it! 🎉" : f.text}</div>
        ))}
        {feed.length === 0 && <span className="muted small">Guesses will pop up here.</span>}
      </div>
    </>
  );
}

const secs = (ms: number) => (ms / 1000).toFixed(1) + "s";

function RevealSide({ g }: { g: DrawPub }) {
  return (
    <>
      <div className="card recap">
        <h3>⚡ Fastest guessers</h3>
        <ol className="podium tight">
          {(g.recap?.solvers ?? []).map((x, i) => (
            <li key={i}><span className="rank">{MEDALS[i] ?? i + 1}</span><span className="grow">{x.name}</span><span className="muted small">{secs(x.ms)}</span><b>+{x.points}</b></li>
          ))}
          {!g.recap?.solvers.length && <li className="muted">Nobody guessed it 😅</li>}
        </ol>
        <div className="muted small">🎨 {g.drawerName} earns +{g.recap?.drawerPoints ?? 0} for drawing</div>
      </div>
      <div className="card recap">
        <h3>🏆 Standings</h3>
        <ol className="podium tight">
          {(g.board ?? []).map((b, i) => (
            <li key={i}><span className="rank">{i + 1}</span><span className="grow">{b.name}</span>{b.gain > 0 && <span className="gain">+{b.gain}</span>}<b>{b.total}</b></li>
          ))}
        </ol>
      </div>
    </>
  );
}

function FinalStage({ g }: { g: DrawPub }) {
  const top = (g.board ?? []).slice(0, 3);
  const rest = (g.board ?? []).slice(3, 10);
  const order = [1, 0, 2];
  return (
    <div className="stage finalstage">
      <Confetti count={90} />
      <h1 className="stagebig">🏁 Final results</h1>
      <div className="podium3 stagepodium">
        {order.map((idx) => {
          const r = top[idx];
          if (!r) return <div key={idx} className="pod empty" />;
          return (
            <div key={idx} className={`pod p${idx + 1}`}>
              <div className="medal">{MEDALS[idx]}</div>
              <div className="pname">{r.name}</div>
              <div className="ppts">{r.total}</div>
              <div className="block" />
            </div>
          );
        })}
      </div>
      <div className="awards">
        {g.awards?.fastest && <div className="card award">⚡ <b>Fastest guess</b><br />{g.awards.fastest.name} · {secs(g.awards.fastest.ms)}<br /><span className="muted small">“{g.awards.fastest.word}”</span></div>}
        {g.awards?.artist && <div className="card award">🎨 <b>Best artist</b><br />{g.awards.artist.name}<br /><span className="muted small">“{g.awards.artist.word}”</span></div>}
      </div>
      {rest.length > 0 && (
        <ol className="podium tight stage-top">
          {rest.map((b, i) => <li key={i}><span className="rank">{i + 4}</span><span className="grow">{b.name}</span><b>{b.total}</b></li>)}
        </ol>
      )}
    </div>
  );
}
