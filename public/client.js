(function() {
  const canvas = document.getElementById('screen');
  const ctx = canvas.getContext('2d');
  const playerEl = document.getElementById('player');
  const countEl = document.getElementById('count');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  const TAU = Math.PI * 2;

  const state = {
    id: null,
    ship: {
      x: canvas.width / 2,
      y: canvas.height / 2,
      angle: -Math.PI / 2,
      vx: 0,
      vy: 0,
      radius: 12,
      thrust: 0.12,
      friction: 0.99,
      rotationSpeed: 0.06,
    },
    keys: { left: false, right: false, up: false },
    others: new Map(), // id -> {x,y,angle}
    lastSentAt: 0,
  };

  function wrap(n, max) {
    if (n < 0) return n + max;
    if (n >= max) return n - max;
    return n;
  }

  // Input
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft') state.keys.left = true;
    if (e.code === 'ArrowRight') state.keys.right = true;
    if (e.code === 'ArrowUp') state.keys.up = true;
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft') state.keys.left = false;
    if (e.code === 'ArrowRight') state.keys.right = false;
    if (e.code === 'ArrowUp') state.keys.up = false;
  });

  // WS connection
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  const socket = new WebSocket(`${protocol}://${location.host}/ws`);

  socket.addEventListener('message', (event) => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.type === 'welcome') {
        state.id = msg.id;
        playerEl.textContent = `You: ${state.id.slice(0, 6)}`;
      } else if (msg.type === 'world' && Array.isArray(msg.players)) {
        const others = new Map();
        for (const p of msg.players) {
          if (!state.id || p.id === state.id) continue;
          others.set(p.id, { x: p.x, y: p.y, angle: p.angle });
        }
        state.others = others;
        countEl.textContent = `Players: ${msg.players.length}`;
      }
    } catch (_) {}
  });

  function update() {
    const s = state.ship;
    if (state.keys.left) s.angle -= s.rotationSpeed;
    if (state.keys.right) s.angle += s.rotationSpeed;
    if (state.keys.up) {
      s.vx += Math.cos(s.angle) * s.thrust;
      s.vy += Math.sin(s.angle) * s.thrust;
    }
    s.vx *= s.friction;
    s.vy *= s.friction;
    s.x = wrap(s.x + s.vx, canvas.width);
    s.y = wrap(s.y + s.vy, canvas.height);

    const now = performance.now();
    if (state.id && socket.readyState === WebSocket.OPEN && (now - state.lastSentAt > 50)) {
      socket.send(JSON.stringify({ type: 'state', id: state.id, x: s.x, y: s.y, angle: s.angle }));
      state.lastSentAt = now;
    }
  }

  function drawShip(x, y, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-8, -6);
    ctx.lineTo(-8, 6);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Simple starfield
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let i = 0; i < 80; i++) ctx.fillRect((i * 97) % canvas.width, (i * 71) % canvas.height, 1, 1);

    // others
    for (const [id, p] of state.others) {
      drawShip(p.x, p.y, p.angle, '#c3e88d');
    }

    // me
    drawShip(state.ship.x, state.ship.y, state.ship.angle, '#9cdcfe');
  }

  function loop() {
    update();
    render();
    requestAnimationFrame(loop);
  }
  loop();
})();


