# Party Games 🎉

Three realtime party games for a shared screen + up to ~80 phones. React + TypeScript, deploys free on Vercel.

| Game | How it plays |
| --- | --- |
| 🎨 **Draw & Guess** | A random **ready** player walks to the drawing iPad, taps ready and draws a secret word there. The drawing appears on the stage screen; everyone else types guesses on their phones. Faster guesses earn more points, hints appear as time runs out. Thai words accept the English answer too. **Scoring:** a correct guess earns 100 + up to 400 more the faster it comes in; the drawer earns 50 per guesser (max 400). Scores add up across rounds, with a recap after every round (fastest guessers + standings) and a final summary at the end (podium, fastest guess, best artist, table with a column per round; each phone sees its own rank and round-by-round points). **Host controls:** during a drawing round the host can tap **⏭ Skip drawer** (two taps, to avoid accidents). The round is voided — points already given in it are taken back and it doesn't count — and the next ready player draws. The host can paste in **their own words** (one per line, `word|alternative answer`) and choose to mix them in or use only those. |
| 🎱 **Bingo** | Every phone gets its own random 5×5 card. Numbers (1–75) are called automatically; tap to mark, press BINGO. The host verifies the claim (false claims are locked out for 8 s). First 3 winners score 300/200/100. Win by any line or full card. |
| 🏃 **Finger Race** | Alternate left/right thumbs as fast as you can. Steps are rate-limited on the host so tap-bots can't cheat. First finishers win 300/200/100. |

## How it works

Vercel only serves static files and one tiny serverless function, so realtime goes through **Ably**. Ably's Free package (500 monthly active users, 500 concurrent connections, 6M messages/month) is plenty for ~80 players. Browsers use `@ably/pubsub-device`; the token function uses `@ably/pubsub-server` (new Ably accounts on MAU pricing reject the old `ably` package).

```
phones ──publish──▶ opl:ROOM:in:0..7  ──▶ host screen (referee: runs all game logic in the browser)
phones ◀──────────── opl:ROOM:state      ◀── small public snapshot, max every 0.4–2 s
phones ◀──────────── opl:ROOM:p:<id>     ◀── private: your word / bingo card / results
```

* `src/engine/` – pure game logic (draw, bingo, race) running on the host screen.
* `src/lib/client.ts` – phone-side protocol client (also used by the load-test bots).
* `api/ably-token.ts` – Vercel function that mints short-lived Ably tokens (the API key never reaches browsers).
* The drawing goes from the iPad straight to the stage screen – phones never receive strokes, which keeps 80 players inside the free message budget.

## Deploy on Vercel (free)

1. Create a free account at <https://ably.com> → create an app → copy an API key (needs *publish* + *subscribe*).
2. Push this repo to GitHub and import it in Vercel (framework preset: **Vite**; build `npm run build`, output `dist` – auto-detected).
3. In Vercel → Project → Settings → Environment Variables add `ABLY_API_KEY` = your key **and `HOST_PASSWORD` = a password of your choice**, then redeploy.
4. Open `https://<your-app>.vercel.app/host` on the big screen/projector and log in with the host password; players scan the QR code (they need no login).

Without `ABLY_API_KEY` the app falls back to **demo mode** (BroadcastChannel – only tabs of the same browser), which is handy for trying it locally.

## Develop

```bash
npm install
npm run dev              # http://localhost:5173/host?local=1  then /stage, /draw, /play with ?room=XXXX&local=1
npm run typecheck
npm run simulate         # 80 simulated phones play all three games against the engine
npm run test:api         # checks the token function: host password + player permissions
```

## Notes & limits

* The host browser tab is the referee – keep it open (it can reload; players reconnect automatically but the running round resets).
* **Host login:** `/host` asks for `HOST_PASSWORD`, checked server-side before an Ably token with host rights is issued. Phones get minimum-rights tokens (they can only send input to the host inbox, receive public state and their own private channel), so a player cannot publish game state or pose as the host. If `HOST_PASSWORD` is not set, hosting is open — always set it in production.
* Players are identified by a random id stored on their phone; there are no player accounts.
* Game-by-game message budget (80 phones): idle lobby ≈ 80 msg/s, finger race peaks ≈ 370 msg/s in simulation, bursts above 500 msg/s are throttled by Ably, not dropped permanently.


## Screens and roles (Draw & Guess)

| Route | Device | Login | What it does |
| --- | --- | --- | --- |
| `/host` | host laptop | `HOST_PASSWORD` | Control panel: lobby, settings, start, skip drawer, scores. **Never shows the secret word or the drawing.** |
| `/stage?room=ABCD` | big screen / extended display | none (read-only) | Public view: QR code, hint tiles, timer, the live drawing, guess feed, reveal, standings, final podium. |
| `/draw?room=ABCD` | iPad on or near the stage | `DRAW_PASSWORD` (falls back to `HOST_PASSWORD`) | Drawing pad: the picked player presses **READY**, then gets the secret word + picture and the canvas. The picture stays visible while drawing. |
| `/play?room=ABCD` | players' phones | none | Join, volunteer to draw, guess. Phones never receive the word, picture or strokes. |

Round flow: **call** (a random ready player is picked, walks to the pad; if they don't press READY within the walk-up limit — default 60 s, paused while the pad is offline — the next player is called) → **READY** pressed on the pad → **get-ready countdown** (default 20 s, word + picture shown on the pad only) → **draw** (clock starts, guessers type) → **reveal** (word on stage and phones, recap, confetti).

Channels added for this: `opl:ROOM:pad` (host → pad, the only place the word travels), `opl:ROOM:padin` (pad → host: ready / re-roll / heartbeat), `opl:ROOM:draw` (pad → stage + host: strokes). Tokens: the pad may read `pad`/`state` and publish `padin`/`draw`; the stage may only read `state`/`draw`; phones can reach none of them, so nobody can fake "ready" or draw on the stage.

Set `DRAW_PASSWORD` in Vercel next to `HOST_PASSWORD` (optional). In `?local=1` demo mode all four screens must be tabs of the same browser.

**Word sets:** *Easy* (everyday things), *Complicated — DEMO* (scenes and actions with composite emoji pictures) or *Both*. The host's own words and photos are mixed in or used alone, and stay blurred in the lobby until you tap **Show words**.

**Pictures**
- Built-in words come with an emoji picture shown on the pad.
- In the host lobby, *Your words & pictures* lets you add your own words and attach a photo to any of them (photos are shrunk to ~40 KB, stored in the host browser, and sent only to the pad). Use `|` for extra accepted answers.
- The host can **Skip drawer** in any stage (walking, countdown, drawing).

**Games shown in the lobby** are controlled by `src/config.ts` (`ENABLED_GAMES`). Bingo and Finger Race are hidden for now; set a flag to `true` to bring one back.
