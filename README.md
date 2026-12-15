# TextBee SMS Messenger

A starter full-stack SMS web app:
- React + Vite frontend
- Express backend
- SQLite local message cache
- TextBee REST API for sending and receiving SMS

## Requirements
- Node.js 18+
- TextBee account, connected Android phone with active SIM
- TextBee API key (create a NEW key; do not reuse a key pasted into chat)
- Incoming SMS forwarding enabled in the TextBee Android app

## 1. Configure the backend

Open `server/.env.example`, copy it to `server/.env`, then fill in:

- `TEXTBEE_API_KEY`: your newly generated API key
- `TEXTBEE_DEVICE_ID`: optional. Leave blank to use your default TextBee device.
- `PORT`: 5000

Never put the TextBee API key in the React app or commit `server/.env` to Git.

## 2. Install and run

Open two terminals.

Terminal 1:
```bash
cd server
npm install
npm run dev
```

Terminal 2:
```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in the second terminal (normally http://localhost:5173).

## 3. Enable incoming SMS

On the Android phone:
1. Open TextBee.
2. Go to Settings.
3. Enable **Receive SMS** / **Forward incoming SMS to backend**.
4. Grant SMS permission.
5. Keep the phone powered on and connected to the internet.

The app polls TextBee message history when you click Refresh and every 20 seconds while the page is open. It stores synced messages in SQLite.

## 4. Test safely

1. Confirm the device is online in TextBee.
2. Send a test SMS to your own phone number from the app.
3. Send a reply to the SIM number from a different phone.
4. Click Refresh in the app to sync the reply.

Phone numbers should use international format, e.g. `+639XXXXXXXXX`.

## Important
- TextBee accepting a send request does not prove the carrier delivered it. Check status in the app/TextBee dashboard.
- SMS charges, promos, and limits depend on your SIM/carrier and TextBee plan. This is not unlimited free SMS.
- This starter has no user login. Do not expose it publicly until you add authentication, authorization, HTTPS, rate limits, and abuse protection.
- Incoming messages are retrieved from TextBee by polling; this starter does not configure a public webhook.
