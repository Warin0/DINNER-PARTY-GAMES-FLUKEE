import { useState } from "react";
import type { PlayerClient } from "../../lib/client";
import type { DrawPub } from "../../lib/protocol";
import { avatarOf } from "../../lib/avatar";
import { fmtSecs, useTicker } from "../hooks";
import { HintTiles, Ring } from "../HintTiles";
import { Confetti } from "../Confetti";

/** Phones only guess: the word, the picture and the drawing pad all live on the iPad / stage screen. */
export function DrawPlayer({ client }: { client: PlayerClient }) {
  useTicker(250);
  const v = client.view;
  const g = v.state!.g as DrawPub;
  const isDrawer = g.drawerId === client.id;
  const left = g.endsAt - client.now();

  const rr = v.roundResult && v.roundResult.sid === g.sid ? v.roundResult : undefined;

  if (g.stage === "over") {
    const final = rr && rr.final ? rr : undefined;
    return (
      <div className="center-block">
        <h2>🏁 Final results</h2>
        {final ? (
          <>
            <div className="bigrank">#{final.rank}<small> of {final.players}</small></div>
            <div className="bigtotal">{final.total} <small>points</small></div>
            <div className="perround">
              {final.perRound.map((pts, i) => (
                <div key={i} className={"pr" + (pts ? "" : " zero")}><small>R{i + 1}</small><b>{pts || "–"}</b></div>
              ))}
            </div>
          </>
        ) : (
          <p>Your drawing score: <b>{v.score}</b></p>
        )}
        {g.board && (
          <ol className="podium tight phoneboard">
            {g.board.slice(0, 5).map((b, i) => (
              <li key={i}><span className="rank">{["🥇", "🥈", "🥉", "4", "5"][i]}</span><span className="grow">{b.name}</span><b>{b.total}</b></li>
            ))}
          </ol>
        )}
        <p className="muted small">Full table on the big screen!</p>
      </div>
    );
  }
  if (g.stage === "reveal") {
    return (
      <div className="center-block">
        <h2>The word was</h2>
        {g.emoji && <div className="remoji big">{g.emoji}</div>}
        <div className="reveal">{g.word}</div>
        {rr && rr.round === g.round ? (
          <>
            <div className={"gainbox" + (rr.points ? "" : " none")}>
              {rr.points ? `+${rr.points}` : "+0"}
              <small>
                {rr.drawer ? "for your drawing" : rr.ms ? `guessed in ${(rr.ms / 1000).toFixed(1)}s` : "no guess this round"}
              </small>
            </div>
            <p>Total <b>{rr.total}</b> · Rank <b>#{rr.rank}</b> of {rr.players}</p>
          </>
        ) : (
          <p className="muted">{g.solvedCount} player{g.solvedCount === 1 ? "" : "s"} guessed it</p>
        )}
        <p className="muted small">{g.round < g.rounds ? `Round ${g.round + 1} of ${g.rounds} coming up…` : "Final results next…"}</p>
      </div>
    );
  }
  if (g.stage === "call" || g.stage === "prep") return <Waiting g={g} client={client} isDrawer={isDrawer} />;
  return isDrawer ? <OnStage g={g} /> : <Guess client={client} g={g} left={left} />;
}

/** call + prep: the picked player walks to the pad; everyone else waits */
function Waiting({ g, client, isDrawer }: { g: DrawPub; client: PlayerClient; isDrawer: boolean }) {
  const now = client.now();
  const callLeft = (g.callEndsAt ?? 0) - now;
  const prepLeft = (g.prepEndsAt ?? 0) - now;
  if (isDrawer) {
    return (
      <div className="center-block waitprep">
        <Confetti count={30} />
        <span className="pill">Round {g.round}/{g.rounds}</span>
        <div className="bounce bigavatar">🏃</div>
        {g.stage === "call" ? (
          <>
            <h2>It’s you! 🎉</h2>
            <p className="stage-sub">Walk to the <b>drawing panel</b> and tap <b>READY</b></p>
            <Ring left={callLeft} total={Math.max(1, g.callMs)} small />
          </>
        ) : (
          <>
            <h2>Get comfy at the iPad ✏️</h2>
            <p className="stage-sub">Drawing starts in <b>{fmtSecs(prepLeft)}s</b></p>
          </>
        )}
        <p className="muted small">The word is only on the iPad — your phone never sees it.</p>
      </div>
    );
  }
  return (
    <div className="center-block waitprep">
      <span className="pill">Round {g.round}/{g.rounds}</span>
      <div className="avatar big">{avatarOf(g.drawerId)}</div>
      <h2>{g.drawerName} {g.stage === "call" ? "was picked!" : "is getting ready…"}</h2>
      <p className="muted">{g.stage === "call" ? "Walking to the drawing panel 🚶" : `Drawing starts in ${fmtSecs(prepLeft)}s`}</p>
      <p className="muted small">👀 Watch the big screen — get your guessing fingers ready!</p>
    </div>
  );
}

/** the drawer's phone while they draw: nothing to do here */
function OnStage({ g }: { g: DrawPub }) {
  return (
    <div className="center-block waitprep">
      <span className="pill">Round {g.round}/{g.rounds}</span>
      <div className="bounce bigavatar">✏️</div>
      <h2>You’re drawing on stage!</h2>
      <p className="muted">Use the iPad. Don’t say or write the word!</p>
      <p className="muted small">{g.solvedCount}/{g.guessers} guessed so far</p>
    </div>
  );
}

function Guess({ client, g, left }: { client: PlayerClient; g: DrawPub; left: number }) {
  const [text, setText] = useState("");
  const [lastSent, setLastSent] = useState(0);
  const v = client.view;
  const solved = !!v.lastGuessPoints && v.lastGuessPoints.at >= g.startedAt - v.offset - 1500;
  const [cooldown, setCooldown] = useState(false);

  const send = () => {
    const t = text.trim();
    if (!t || cooldown) return;
    client.guess(t);
    setLastSent(Date.now());
    setText("");
    setCooldown(true);
    setTimeout(() => setCooldown(false), 1200); // keeps total traffic low with 80 guessers
  };

  const total = Math.max(1, g.endsAt - g.startedAt);
  const maxNow = Math.round(100 + 400 * Math.max(0, Math.min(1, left / total)));

  return (
    <div className="guess">
      <div className="guesstop">
        <Ring left={left} total={total} />
        <div>
          <div className="muted small">Round {g.round}/{g.rounds}</div>
          <div><b>{g.drawerName}</b> is drawing</div>
          <div className="muted small">👀 Watch the big screen</div>
        </div>
      </div>
      <HintTiles hint={g.hint} className="t-phone" />
      <p className="muted small">⚡ Guess fast — worth up to <b>{maxNow}</b> points right now</p>
      {solved ? (
        <div className="solved">✅ Correct! +{v.lastGuessPoints!.points}<br /><small>Wait for the others…</small></div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); send(); }} className="stack">
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your guess…" autoComplete="off" autoCorrect="off" autoCapitalize="none" />
          <button className="btn big" disabled={!text.trim() || cooldown} type="submit">{cooldown ? "…" : "Guess!"}</button>
          {lastSent > 0 && <small className="muted">Keep guessing — wrong answers are free.</small>}
        </form>
      )}
    </div>
  );
}
