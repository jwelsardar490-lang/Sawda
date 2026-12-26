# RA WIN — Render deployment package

## Included
- `public/index.html`: overlay UI and shield/hexagon-shaped floating logo.
- `public/bot.js`: access prompt, drag behavior, six-second animation, and signal display.
- `public/ra-win-logo.jpg`: the image you supplied.
- `server.js`: Render web server, server-side access-key verification, signed HttpOnly session cookie.
- `signal-engine.js`: integration point for your genuine market-data and analysis logic.

## Deploy on Render
1. Upload this folder to a GitHub repository.
2. In Render choose **New → Web Service** and connect that repository.
3. Runtime: **Node**. Build command: `npm install`. Start command: `npm start`.
4. Add Environment Variables:
   - `ACCESS_KEY` = your chosen access key (set it privately in Render; do not put it in frontend files).
   - `SESSION_SECRET` = a long random secret string.
5. Deploy. Open the Render URL.

## Important: connect your actual signal engine
The six-second animation is implemented. The app deliberately does **not** generate random CALL/PUT signals.
Edit `signal-engine.js` and implement `generateSignal(context)` using your real, authorized market-data source and analysis rules. It must return:
`{ direction: "CALL" }` or `{ direction: "PUT" }`.
Until that is connected, the UI will not show a fake candle; the server responds that the analysis engine is not connected.

## Security notes
- Access key verification happens on the server, not in browser JavaScript.
- Set `ACCESS_KEY` and `SESSION_SECRET` in Render Environment settings.
- Session lasts 12 hours. The key is not embedded in the ZIP.
- Use HTTPS (Render provides HTTPS). Cookie is marked Secure.
- This starter is a website overlay; browser-extension packaging is a separate step.


## User-controlled Auto Trade permission
After successful access-key verification, the user sees a compact mode-choice UI:
- Manual Mode is selected by default. Signals are displayed; the user places trades.
- Auto Trade requires the user to select it and press Confirm.
- Clicking the bot again reopens the mode choice so the user can switch to Manual Mode.
- Auto Trade calls `/api/execute-trade`, which is deliberately inactive until `broker-adapter.js` is connected to an official broker API.
- A signal is never fabricated. Real signals require `signal-engine.js`.


## Bookmarklet (use RA WIN as a floating overlay on another website)
After deploying this updated package to your Render Web Service URL (for example `https://hh-kfjhg.onrender.com`):
1. Create a browser bookmark named `RA WIN`.
2. Set its URL to the one-line JavaScript in `BOOKMARKLET.txt` (some mobile browsers require editing the bookmark URL manually).
3. Open a supported website and tap the `SALA JAVA` bookmark. It loads `/stream.js`, which injects the RA WIN floating badge and UI.
4. Tap the badge, enter your access key, and choose Manual Mode.

The overlay automatically detects its Render service origin from the loaded script URL and calls that service API. The server now enables credentialed CORS for the overlay API. For browser security, cookies may still be blocked in third-party contexts depending on browser privacy settings; if so, use the hosted app directly.

## Important functional limits
- `signal-engine.js` remains an integration placeholder and returns no signal until genuine market-data analysis is connected.
- `broker-adapter.js` remains an integration placeholder. Quotex automated execution is not included.
- The six-second analysis stage now reveals a signal only if the analysis result has already arrived by the six-second deadline; a late result is discarded.
