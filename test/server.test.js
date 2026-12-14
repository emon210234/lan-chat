const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { io } = require('socket.io-client');
const ChatServer = require('../src/main/server');

let server;
let url;
const clients = [];

// Connect a client and join with a username; resolves once the server has announced it
function join(username, options = {}) {
  const socket = io(url, { forceNew: true, ...options });
  clients.push(socket);
  return new Promise((resolve, reject) => {
    socket.on('connect', () => socket.emit('user-join', username));
    socket.on('user-joined', (data) => {
      if (data.userId === socket.id) resolve(socket);
    });
    socket.on('connect_error', reject);
  });
}

function nextMessage(socket) {
  return new Promise((resolve) => socket.once('new-message', resolve));
}

before(async () => {
  server = new ChatServer(0); // 0 = any free port
  const port = await server.start();
  url = `http://localhost:${port}`;
});

after(() => {
  clients.forEach((socket) => socket.disconnect());
  server.stop();
});

test('a message reaches every connected user', async () => {
  const alice = await join('Alice');
  const bob = await join('Bob');

  const received = Promise.all([nextMessage(alice), nextMessage(bob)]);
  alice.emit('send-message', { text: 'hello bob' });

  for (const message of await received) {
    assert.strictEqual(message.username, 'Alice');
    assert.strictEqual(message.text, 'hello bob');
  }
});

test('long messages are cut, empty ones ignored, long names shortened', async () => {
  const sender = await join('x'.repeat(100));
  const received = nextMessage(sender);

  sender.emit('send-message', { text: '   ' });   // ignored
  sender.emit('send-message', { text: 42 });      // ignored
  sender.emit('send-message', { text: 'y'.repeat(5000) });

  const message = await received;
  assert.strictEqual(message.text.length, 2000);
  assert.strictEqual(message.username.length, 32);
});

test('connections from other websites are refused', async () => {
  await assert.rejects(join('Mallory', {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Origin: 'http://evil.example' }
  }));
});
