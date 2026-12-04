# SAWYER AI — browser screen companion

## Files
- `index.html`, `style.css`, `script.js`: browser interface, preview, screenshot upload, sampled-frame requests, voice feedback.
- `server.js`: Express backend; keeps `OPENAI_API_KEY` on the server and sends frames to a vision model.
- `package.json`: Node dependencies.

## Run locally
1. Install Node.js 20 or newer on a computer/server.
2. In this folder run `npm install`.
3. Set the environment variable `OPENAI_API_KEY` on the server (never in browser code).
4. Run `npm start`.
5. Open `http://localhost:3000` on the same network/device for testing. For deployment, use HTTPS.

## iPhone reality check
The page calls `getDisplayMedia()` only after the user taps Start. It cannot force iOS to expose the screen or capture a different app. If Safari does not offer a usable screen source, this browser app cannot make it happen. A real iOS cross-app broadcast requires a native ReplayKit Broadcast Upload Extension and an iOS app to receive/process the broadcast. The page also cannot float above Clash Royale or tap it.

## AI requirements and costs
The backend requires a valid OpenAI API key and model access; vision requests are not guaranteed to be free. Do not expose the key in `script.js`, HTML, or a public repository. This sample analyzes one sampled frame about every 4.5 seconds, not every frame. Vision output can be wrong; verify recommendations manually.

## Deploy
Deploy the Node app to a host that supports persistent Node processes and set `OPENAI_API_KEY` in that host's secret/environment settings. GitHub Pages alone cannot run `server.js`.
