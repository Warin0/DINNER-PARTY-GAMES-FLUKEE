import { useEffect, useState } from "react";
import type { HostEngine } from "../../engine/host";
import type { DrawGame } from "../../engine/draw";
import { avatarOf } from "../../lib/avatar";
import { fmtSecs } from "../hooks";
import { HintTiles } from "../HintTiles";
import { BASE_POINTS, SPEED_MAX } from "../../engine/draw";

/**
 * Host control panel. It deliberately never shows the secret word or the drawing:
 * the word lives only on the drawing pad, the drawing on the stage screen.
 */
export function DrawHost({ engine, game }: { engine: HostEngine; game: DrawGame }) {
  const pub = game.pub();
  const now = Date.now();
  const total = Math.max(1, pub.endsAt - pub.startedAt);
  const left = pub.endsAt - now;
  const prepLeft = (pub.prepEndsAt ?? 0) - now;
  const callLeft = (pub.callEndsAt ?? 0) - now;

  if (pub.stage === "over") return <DrawSummary engine={engine} game={game} />;

  const status =
    pub.stage === "call" ? "has been picked — walking to the drawing pad"
    : pub.stage === "prep" ? "pressed ready — getting set up"
    : pub.stage === "draw" ? "is drawing"
    : "drew this";

  return (
    <div className="drawhost">
      <div className="drawmain">
        <div className="drawtop">
          <span className="pill">Round {pub.round}/{pub.rounds}</span>
          <span className="drawer"><span className="avatar sm">{avatarOf(pub.drawerId)}</span> <b>{pub.drawerName}</b> {status}</span>
          <span className="spacer" />
          {(pub.stage === "draw" || pub.stage === "prep" || pub.stage === "call") && <SkipButton game={game} />}
          {pub.stage === "draw" && <span className={"timer" + (left <= 10000 ? " urgent" : "")}>{fmtSecs(left)}s</span>}
        </div>
        {pub.stage === "draw" && <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, (left / total) * 100))}%` }} /></div>}
        {pub.stage === "prep" && <div className="bar prepbar"><i style={{ width: `${Math.max(0, Math.min(100, (prepLeft / Math.max(1, game.prepMs)) * 100))}%` }} /></div>}
        {pub.stage === "call" && <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, (callLeft / Math.max(1, game.callMs)) * 100))}%` }} /></div>}

        {!pub.padOnline && (
          <div className="note big">⚠ The drawing pad is not connected. Open <b>/draw?room={engine.room}</b> on the iPad{pub.stage === "call" ? " — the walk-up timer is paused until it connects." : "."}</div>
        )}

        <div className="controlcard">
          {pub.stage === "call" && (
            <>
              <div className="bounce bigavatar">{avatarOf(pub.drawerId)}</div>
              <h2>{pub.drawerName} is walking to the panel</h2>
              <p className="muted">They tap <b>READY</b> on the iPad, then get {Math.round(game.prepMs / 1000)}s to settle in. If they don’t show up in {fmtSecs(callLeft)}s someone else is picked — or press <b>Skip drawer</b>.</p>
            </>
          )}
          {pub.stage === "prep" && (
            <>
              <div className="thinker bigavatar">🤔</div>
              <h2>Countdown: {fmtSecs(prepLeft)}s</h2>
              <p className="muted">Drawing starts by itself. The word is only on the iPad.</p>
            </>
          )}
          {pub.stage === "draw" && (
            <>
              <HintTiles hint={pub.hint} className="t-host" />
              <p className="muted">You can’t see the word here, on purpose — it’s only on the iPad. Watch the stage screen for the drawing.</p>
            </>
          )}
          {pub.stage === "reveal" && (
            <div className="revealbanner">
              {pub.emoji && <span className="remoji">{pub.emoji}</span>}
              <span>The word was <b>{pub.word}</b></span>
            </div>
          )}
        </div>
        <div className="muted small">🔒 Word hidden · 📺 <b>/stage?room={engine.room}</b> shows the drawing · 🖊️ <b>/draw?room={engine.room}</b> is the iPad</div>
      </div>
      <aside className="drawside">
        {pub.stage === "reveal" && <RoundRecap game={game} />}
        {pub.stage !== "reveal" && (<>
        <div className="card">
          <h3>✅ Guessed it <span className="pill">{pub.solvedCount}/{pub.guessers}</span></h3>
          <div className="chips">
            {pub.solvers.map((n, i) => <span key={i} className="chip ready">{n}</span>)}
            {pub.solvers.length === 0 && <span className="muted small">{pub.stage === "draw" ? "Nobody yet…" : "Waiting for the drawer…"}</span>}
          </div>
        </div>
        <div className="card feed">
          <h3>💬 Guesses</h3>
          {[...game.feed].reverse().slice(0, 14).map((f, i) => (
            <div key={f.at + "-" + i} className={"fitem" + (f.ok ? " ok" : "")}>
              <b>{f.name}</b> {f.ok ? "got it! 🎉" : f.text}
            </div>
          ))}
          {game.feed.length === 0 && <span className="muted small">Guesses will pop up here.</span>}
        </div>
        </>)}
      </aside>
    </div>
  );
}

const secs = (ms: number) => (ms / 1000).toFixed(1) + "s";
const MEDALS = ["🥇", "🥈", "🥉"];

/** shown beside the canvas while the word is revealed: who guessed fastest + running standings */
function RoundRecap({ game }: { game: DrawGame }) {
  const last = game.history[game.history.length - 1];
  if (!last) return null;
  const standings = game.sessionRanking().slice(0, 8);
  return (
    <>
      <div className="card recap">
        <h3>⚡ Round {last.round} results</h3>
        <div className="muted small">Faster guess = more points ({BASE_POINTS}–{BASE_POINTS + SPEED_MAX})</div>
        <ol className="podium tight">
          {last.solvers.slice(0, 8).map((s, i) => (
            <li key={s.id}>
              <span className="rank">{MEDALS[i] ?? i + 1}</span>
              <span className="grow">{s.name}</span>
              <span className="muted small">{secs(s.ms)}</span>
              <b>+{s.points}</b>
            </li>
          ))}
          {last.solvers.length === 0 && <li className="muted">Nobody guessed it 😅</li>}
        </ol>
        {last.solvers.length > 8 && <div className="muted small">+{last.solvers.length - 8} more guessed it</div>}
        <div className="muted small">🎨 {last.drawerName} earns +{last.drawerPoints} for drawing</div>
      </div>
      <div className="card recap">
        <h3>🏆 Standings</h3>
        <ol className="podium tight">
          {standings.map((r, i) => {
            const gain = game.perRoundOf(r.id)[last.round - 1] ?? 0;
            return (
              <li key={r.id}>
                <span className="rank">{i + 1}</span>
                <span className="dot" style={{ background: r.color }} />
                <span className="grow">{r.name}</span>
                {gain > 0 && <span className="gain">+{gain}</span>}
                <b>{r.total}</b>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}

/** end-of-game summary: podium, awards, full table with a column per round */
function DrawSummary({ engine, game }: { engine: HostEngine; game: DrawGame }) {
  const ranking = game.sessionRanking();
  const top3 = ranking.slice(0, 3);
  const fastest = game.history
    .flatMap((h) => h.solvers.map((s) => ({ ...s, word: h.word })))
    .sort((a, b) => a.ms - b.ms)[0];
  const bestArtist = [...game.history].sort((a, b) => b.drawerPoints - a.drawerPoints)[0];
  const showCols = game.history.length > 0 && game.history.length <= 12;
  const rows = ranking.slice(0, 15);
  const podiumOrder = [1, 0, 2]; // 2nd, 1st, 3rd

  return (
    <div className="summary">
      <h1>🏁 Final results — {game.history.length} round{game.history.length === 1 ? "" : "s"}</h1>

      <div className="podium3">
        {podiumOrder.map((idx) => {
          const r = top3[idx];
          if (!r) return <div key={idx} className="pod empty" />;
          return (
            <div key={r.id} className={`pod p${idx + 1}`}>
              <div className="medal">{MEDALS[idx]}</div>
              <div className="pname" style={{ borderColor: r.color }}>{r.name}</div>
              <div className="ppts">{r.total}</div>
              <div className="block" />
            </div>
          );
        })}
      </div>

      <div className="awards">
        {fastest && (
          <div className="card award">⚡ <b>Fastest guess</b><br />{fastest.name} · {secs(fastest.ms)}<br /><span className="muted small">“{fastest.word}”</span></div>
        )}
        {bestArtist && bestArtist.drawerPoints > 0 && (
          <div className="card award">🎨 <b>Best artist</b><br />{bestArtist.drawerName}<br /><span className="muted small">{bestArtist.solvers.length} guessed “{bestArtist.word}”</span></div>
        )}
      </div>

      <div className="card tablecard">
        <table className="scoretable">
          <thead>
            <tr>
              <th>#</th><th className="l">Player</th>
              {showCols && game.history.map((h) => <th key={h.round}>R{h.round}</th>)}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const per = game.perRoundOf(r.id);
              return (
                <tr key={r.id} className={i < 3 ? "top" : ""}>
                  <td>{MEDALS[i] ?? i + 1}</td>
                  <td className="l"><span className="dot" style={{ background: r.color }} /> {r.name}</td>
                  {showCols && game.history.map((h, k) => <td key={h.round} className={per[k] ? "" : "zero"}>{per[k] || "–"}</td>)}
                  <td><b>{r.total}</b></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {ranking.length > rows.length && <div className="muted small">+{ranking.length - rows.length} more players</div>}
      </div>

      <div className="row">
        <button className="btn big" style={{ maxWidth: 360 }} onClick={() => engine.endGame()}>Back to lobby</button>
      </div>
      <p className="muted small">Points from all games add up on the 🏆 Scores board (top bar).</p>
    </div>
  );
}

/** Host control: replace an absent/stuck drawer. Two taps so it can't be hit by accident. */
function SkipButton({ game }: { game: DrawGame }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      className={"btn small" + (armed ? " danger" : "")}
      title="Replace the current drawer. This round is voided and replayed with someone else."
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        game.skipDrawer();
      }}
    >
      {armed ? "Tap again to skip" : "⏭ Skip drawer"}
    </button>
  );
}
