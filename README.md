# LAN Chat

A desktop chat app for a local network. One person hosts, and everyone else on the same Wi-Fi or LAN joins by typing the host's address. Built with Electron and Socket.IO.

<!-- TODO(owner): add docs/demo.gif -->

## Features

- **Host or join.** "Host Server" starts a chat server inside the app and connects you to it. Others click "Connect" with the host's address.
- **Real-time messages** broadcast to everyone in the room.
- **Join and leave notices**, with a count and a list of who is online.
- **Local history.** Messages are also saved to a JSON file on each computer (in Electron's user-data folder). "Clear Local" empties it.

## How it works

```
  Host's computer                              Another computer on the LAN
 +----------------------------------+         +----------------------------+
 | LAN Chat                         |         | LAN Chat                   |
 |                                  |         |                            |
 |  main process (Node.js)          |         |  window (renderer)         |
 |    Socket.IO server, port 3000 <-+---------+-- connects to              |
 |        ^                         |  LAN    |    http://<host-ip>:3000   |
 |        | localhost:3000          |         +----------------------------+
 |  window (renderer)               |
 |    Socket.IO client              |         ...more computers join the
 +----------------------------------+         same way
```

- `src/main/main.js` is Electron's main process. It opens the window, saves and loads messages through IPC, and starts or stops the server.
- `src/main/server.js` is the chat server: an HTTP server with Socket.IO attached. It keeps a map of connected users and broadcasts `new-message`, `user-joined` and `user-left` events to everyone.
- `src/main/preload.js` is the bridge. It exposes only five functions (`loadMessages`, `saveMessage`, `clearMessages`, `startServer`, `stopServer`) to the page.
- `src/renderer/` is the UI: plain HTML, CSS and JavaScript. `chat-client.js` wraps the Socket.IO client and `app.js` wires up the screen.

## Run it

You need [Node.js](https://nodejs.org/) and npm.

```bash
npm ci
npm start
```

Electron downloads its own binary during `npm ci`. If npm says the `electron` install script is not allowed, approve it (npm prints the command, e.g. `npm install-scripts approve electron`) and run `npm ci` again.

To chat across computers:

1. On the host, click **Host Server**. The server listens on port 3000.
2. Find the host's local IP address (for example `ipconfig` on Windows, `ip addr` on Linux).
3. On every other computer, enter `http://<host-ip>:3000` as the server address and click **Connect**.

If the host's firewall asks, allow LAN Chat on private networks.

To open DevTools, set `LANCHAT_DEBUG=1`:

```bash
LANCHAT_DEBUG=1 npm start            # macOS, Linux, Git Bash
$env:LANCHAT_DEBUG=1; npm start      # PowerShell
```

## Tests

```bash
npm test
```

This uses Node's built-in test runner. It starts the server on a free port, connects two clients and checks that messages are broadcast, that over-long messages are cut and empty ones ignored, and that connections from other websites are refused.

## Security notes

- **Context isolation.** The window runs with `contextIsolation: true` and `nodeIntegration: false`. The page has no access to Node.js or the file system. It can only call the five functions the preload script exposes.
- **Content Security Policy.** `index.html` sets a CSP that allows scripts only from the app's own files (no inline or remote scripts) and limits HTTP connections to `localhost` or port 3000.
- **Text-only rendering.** Messages and usernames are shown with `textContent`, never `innerHTML`, so a message cannot inject HTML or script.
- **Server-side checks.** The server ignores empty or non-text messages, cuts messages to 2,000 characters and usernames to 32, and refuses connections from web pages on other sites (it accepts only the app's own `file://` page and non-browser clients).

## Limits

- One shared room. No channels, private messages or accounts.
- No authentication or encryption. Anyone on the network who has the app and the address can join, and traffic is plain HTTP/WebSocket. Use it only on a network you trust.
- The host's UI always uses port 3000.
- History is per computer. A new user does not see messages sent before they joined.
- Not packaged yet. Run it from source with `npm start`.

## Stack

Electron 40, Socket.IO 4.8, plain HTML, CSS and JavaScript. Tests use `node:test`.

## Credits

- [Socket.IO](https://socket.io/) (MIT). The browser client is bundled as `src/renderer/socket.io.min.js`.
- My notes from building this are in [docs/learning-log.md](docs/learning-log.md).

## License

[MIT](LICENSE)
