"use strict";

/* ---------- Helpers & config ---------- */
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));

// Demo endpoint: it accepts the POST but stores nothing. Swap in your own to actually receive her reply.
const REPLY_ENDPOINT = "https://jsonplaceholder.typicode.com/posts";
const START_TRACK = 4; // "Who Knows" starts as background music on unlock

/* ---------- Modals ---------- */
const Modal = {
  root: $('modal-backdrop'),
  panels: { img: $('modal-image'), letter: $('modal-letter'), warn: $('modal-warning') },

  show(type) {
    for (const [key, el] of Object.entries(this.panels)) el.classList.toggle('hidden', key !== type);
    void this.root.offsetWidth; // flush styles so the scale-in animates
    this.root.classList.add('open');
  },
  close() { this.root.classList.remove('open'); },
  letter(html) { $('letter-content').innerHTML = html; this.show('letter'); }
};

/* ---------- Notification banner ---------- */
const Notice = {
  el: $('notification'),
  show() { this.el.style.top = '20px'; navigator.vibrate?.([200, 100, 200]); },
  hide() { this.el.style.top = '-100px'; }
};

/* ---------- Lockscreen ---------- */
const Lock = {
  el: $('lockscreen'),
  done: false,

  init() {
    const clock = () => {
      const now = new Date();
      $('lock-time').textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      $('lock-date').textContent = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    };
    clock();
    this.timer = setInterval(clock, 1000);

    let startY = null;
    const el = this.el;
    el.addEventListener('pointerdown', e => {
      if (this.done) return;
      startY = e.clientY;
      el.setPointerCapture(e.pointerId);
      el.classList.add('dragging');
    });
    el.addEventListener('pointermove', e => {
      if (startY === null) return;
      el.style.transform = `translateY(${-Math.max(0, startY - e.clientY)}px)`;
    });
    const end = e => {
      if (startY === null) return;
      const swipe = startY - e.clientY;
      startY = null;
      el.classList.remove('dragging');
      swipe > 50 ? this.unlock() : (el.style.transform = '');
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  },

  unlock() {
    if (this.done) return;
    this.done = true;
    clearInterval(this.timer);
    this.el.style.transform = 'translateY(-100%)';

    setTimeout(() => {
      this.el.remove();
      $('main-interface').classList.replace('hidden', 'flex');
      Music.load(START_TRACK);
      setTimeout(() => { if (!App.current) Notice.show(); }, 1500);
    }, 400);
  }
};

/* ---------- App navigation ---------- */
const App = {
  current: null,

  open(name) {
    this.set(name);
    Notice.hide();
    if (name === 'messages') Chat.start();
    if (name === 'gallery') Gallery.init();
  },
  close() { this.set(null); },

  set(name) {
    if (this.current) $(`app-${this.current}`).classList.remove('active');
    this.current = name;
    const home = $('homescreen');
    home.classList.toggle('opacity-0', !!name);
    home.classList.toggle('pointer-events-none', !!name);
    document.body.dataset.theme = name || 'default';
    if (name) $(`app-${name}`).classList.add('active');
  }
};

/* ---------- Messages ---------- */
const Chat = {
  box: $('chat-messages'),
  typing: $('typing-indicator'),
  bar: $('chat-input-bar'),
  input: $('user-input'),
  sfx: { me: $('sfx-pop'), them: $('sfx-tap') },
  started: false,

  script: [
    "Hi Bea.",
    "Ang dami kong gustong sabihin, pero dito muna ako magsisimula: oo, gusto kita. Matagal na.",
    "Sorry kung hindi ko agad inamin at itinago ko pa sa'yo. Natakot lang talaga ako na baka masira kung anong meron tayo ngayon kapag naging honest ako.",
    "Naging sobrang importante mo kasi sa'kin unexpectedly.",
    "Sadyang inipon ko lang yung lakas ng loob ko para masabi 'to sa'yo nang buo.",
    "You mean so much to me. Sorry ulit kung nabigla kita.",
    "But regardless of your answer… thank you for reading this far."
  ],
  reply: "Salamat sa pag-reply at sa pagiging honest mo. Naiintindihan ko and I respect whatever you feel or decide. Wala kang kailangan madaliin or pilitin dito. I’ll just give you space, and I’m here if ever you want to talk again.",

  async start() {
    if (this.started) return;
    this.started = true;
    this.sfx.them.volume = 0.4;

    for (const msg of this.script) {
      await this.say(msg);
      await wait(Math.max(800, msg.length * 20)); // reading time
    }
    this.bar.classList.remove('hidden');
    this.scroll();
  },

  // Show typing dots, then the message
  async say(text, typingMs = 500 + text.length * 40) {
    this.typing.classList.remove('hidden');
    this.scroll();
    await wait(typingMs);
    this.typing.classList.add('hidden');
    this.add(text, 'them');
  },

  add(text, sender) {
    const div = document.createElement('div');
    div.className = `msg ${sender}`;
    div.textContent = text;
    this.box.insertBefore(div, this.typing);

    const sfx = this.sfx[sender];
    sfx.currentTime = 0;
    sfx.play().catch(() => {});
    this.scroll();
  },

  scroll() { setTimeout(() => { this.box.scrollTop = this.box.scrollHeight; }, 50); },

  requestSend() {
    if (this.input.value.trim()) Modal.show('warn');
  },

  async confirmSend() {
    Modal.close();
    const text = this.input.value.trim();
    if (!text) return;

    this.bar.classList.add('hidden');
    this.input.value = '';
    this.add(text, 'me');

    fetch(REPLY_ENDPOINT, { method: 'POST', body: JSON.stringify({ message: text }) }).catch(() => {});
    await this.say(this.reply, 2500);
  }
};

/* ---------- Gallery ---------- */
const Gallery = {
  ready: false,
  data: [
    { src: "stuffedToy.jpg", cap: "Di pa tayo close neto eh, pero there was this one time na sumama ka samin mag-Divi..." },
    { src: "walking.jpg", cap: "Close na tayo nito. Si April lang nakakaalam ng feelings ko nun eh..." },
    { src: "saya.jpg", cap: "Naghalungkat na ko sa bahay, nanghiram pa ko sa kapitbahay, pero wala talaga akong mahanap na barong..." },
    { src: "ribbon.jpeg", cap: "Eto medyo nakakahiya 😭 nahuli ni April na tinatalian mo ng ribbon yung kamay ko..." },
    { src: "Bully.jpg", cap: "Di man halata, pero sobrang na-enjoy ko yung mga bardagulan at bickering natin sa room HAHAHA." },
    { src: "EK.jpg", cap: "Nahagip ka ng cam ko nung nag-EK tayo, pero deretso agad sa favorites HAHAHAHAHA." },
    { src: "cats.jpg", cap: "Eto yung couple cat keychains na ibibigay ko sana sayo nung muntik na ko mag-confess." },
    { src: "AIgrad.png", cap: "Eto medyo bittersweet. Nung graduation, nalungkot talaga ako pag-uwi..." }
  ],
  secret: `
    <strong>Dear Bea,</strong><br><br>
    Eight of the most memorable moments ko na kasama ka...<br><br>
    Sobrang into you ko dati to the point na kahit gabi na, di ako mapakali...<br><br>
    And sana talaga hindi nito masira friendship natin...<br><br>
    PS: Nung senior high ko pa talaga to plano gawin 😭...<br><br>
    Love, Tora
  `,

  init() {
    if (this.ready) return;
    this.ready = true;
    const grid = $('gallery-grid');

    grid.innerHTML = this.data.map((item, i) => `
      <div data-action="photo" data-i="${i}" class="relative rounded-xl overflow-hidden cursor-pointer group shadow-sm bg-orange-100 aspect-square">
        <img src="${item.src}" alt="" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
        <button data-action="letter" data-i="${i}" class="absolute bottom-2 right-2 w-8 h-8 bg-white/90 backdrop-blur rounded-full text-orange-500 shadow-md flex items-center justify-center animate-pulse hover:animate-none">✉️</button>
      </div>`).join('');

    // Missing photo -> just show the orange tile (error events don't bubble, so capture)
    grid.addEventListener('error', e => { e.target.style.visibility = 'hidden'; }, true);
  }
};

/* ---------- Music ---------- */
const Music = {
  audio: $('music-player'),
  index: 0,
  playlist: [
    { title: "Take a chance with me", artist: "NIKI", file: "bgmusic.mp3", color: "#22c55e", img: "GreenCassetteTape.png" },
    { title: "You belong with me", artist: "Taylor Swift", file: "bgmusic2.mp3", color: "#ec4899", img: "PinkCassetteTape.png" },
    { title: "Be With Me", artist: "The Ridleys", file: "bgmusic3.mp3", color: "#22c55e", img: "GreenCassetteTape.png" },
    { title: "About You", artist: "The 1975", file: "bgmusic4.mp3", color: "#eab308", img: "YellowCassetteTape.png" },
    { title: "Who Knows", artist: "Daniel Caesar", file: "bgmusic5.mp3", color: "#ef4444", img: "RedCassetteTape.png" },
    { title: "Glue song", artist: "beabadoobee", file: "bgmusic6.mp3", color: "#a855f7", img: "PurpleCassetteTape.png" }
  ],
  ICON_PLAY: '<path d="M8 5v14l11-7z"/>',
  ICON_PAUSE: '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>',

  init() {
    $('cassette-list').innerHTML = this.playlist.map((t, i) => `
      <button data-action="track" data-i="${i}" class="bg-white/5 border border-white/10 rounded-xl p-3 flex flex-col items-center justify-center text-center transition-colors active:bg-white/20">
        <img src="${t.img}" alt="tape" class="w-16 h-10 mb-2 object-contain mx-auto rounded" style="background-color:${t.color}">
        <span class="text-[10px] font-bold text-white line-clamp-1 w-full leading-tight">${t.title}</span>
        <span class="text-[9px] text-white/50">${t.artist}</span>
      </button>`).join('');

    const a = this.audio;
    a.addEventListener('timeupdate', () => this.updateProgress());
    a.addEventListener('loadedmetadata', () => this.updateProgress());
    a.addEventListener('ended', () => this.step(1));
    a.addEventListener('play', () => this.setPlaying(true));   // UI follows the real audio state,
    a.addEventListener('pause', () => this.setPlaying(false)); // so blocked autoplay shows "Paused"

    $('progress-bar').addEventListener('input', e => {
      if (isFinite(a.duration)) a.currentTime = (e.target.value / 100) * a.duration;
    });
  },

  toggleLibrary(open) {
    $('music-library').classList.toggle('translate-y-full', open === undefined ? undefined : !open);
  },

  load(i) {
    this.index = i;
    const t = this.playlist[i];
    $('track-title').textContent = t.title;
    $('track-artist').textContent = t.artist;
    $('slot-hint').classList.add('hidden');
    $('progress-bar').value = 0;
    $('time-current').textContent = $('time-duration').textContent = '0:00';

    const cassette = $('active-cassette');
    cassette.classList.remove('translate-y-full', 'opacity-0');
    cassette.style.backgroundColor = t.color;
    cassette.style.backgroundImage = `url('${t.img.replace('Tape', 'Player')}')`;

    this.toggleLibrary(false);
    this.audio.src = t.file;
    this.audio.play().catch(() => {});
  },

  toggle() {
    if (!this.audio.src) return this.toggleLibrary(true); // nothing loaded: open the tape rack
    this.audio.paused ? this.audio.play().catch(() => {}) : this.audio.pause();
  },

  step(dir) {
    if (!this.audio.src) return;
    const n = this.playlist.length;
    this.load((this.index + dir + n) % n);
  },

  setPlaying(on) {
    document.querySelector('#play-btn svg').innerHTML = on ? this.ICON_PAUSE : this.ICON_PLAY;
    $('music-status').textContent = on ? 'Playing' : 'Paused';
    document.querySelectorAll('.tape-wheel').forEach(w => w.classList.toggle('playing', on));
  },

  updateProgress() {
    const { duration, currentTime } = this.audio;
    if (!duration) return;
    $('progress-bar').value = (currentTime / duration) * 100;
    $('time-current').textContent = this.fmt(currentTime);
    $('time-duration').textContent = this.fmt(duration);
  },

  fmt(s) {
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  }
};

/* ---------- Click handling (one delegated listener) ---------- */
const actions = {
  open:         el => App.open(el.dataset.app),
  close:        () => App.close(),
  send:         () => Chat.requestSend(),
  confirm:      () => Chat.confirmSend(),
  'close-modal': () => Modal.close(),
  photo:        el => { $('modal-image').src = Gallery.data[el.dataset.i].src; Modal.show('img'); },
  letter:       el => { el.classList.remove('animate-pulse'); Modal.letter(Gallery.data[el.dataset.i].cap); },
  secret:       () => Modal.letter(Gallery.secret),
  library:      () => Music.toggleLibrary(),
  track:        el => Music.load(+el.dataset.i),
  prev:         () => Music.step(-1),
  next:         () => Music.step(1),
  play:         () => Music.toggle()
};

function sparkle(e) {
  const color = document.body.dataset.theme === 'music' ? 'white' : '#fb7185';
  for (let i = 0; i < 6; i++) {
    const p = document.createElement('div');
    const angle = Math.random() * Math.PI * 2;
    const vel = Math.random() * 60 + 20;
    p.className = 'sparkle';
    p.style.cssText = `background:${color};width:${Math.random() * 4 + 2}px;height:${Math.random() * 4 + 2}px;` +
      `left:${e.clientX}px;top:${e.clientY}px;--dx:${Math.cos(angle) * vel}px;--dy:${Math.sin(angle) * vel}px`;
    p.addEventListener('animationend', () => p.remove(), { once: true });
    document.body.appendChild(p);
  }
}

document.addEventListener('click', e => {
  sparkle(e);
  if (e.target === Modal.root) return Modal.close();
  const el = e.target.closest('[data-action]');
  if (el) actions[el.dataset.action]?.(el);
});
$('user-input').addEventListener('keydown', e => { if (e.key === 'Enter') Chat.requestSend(); });

/* ---------- Background particles (hearts, balloons, confetti) ---------- */
// Each shape is drawn once (with its soft shadow) onto a tiny offscreen canvas,
// then stamped every frame: much cheaper than redrawing shadowed paths.
function makeSprite(type, size) {
  const s = size / 50, pad = 14;
  const [l, t, r, b] = {
    heart:    [-60 * s, -20 * s, 60 * s, 85 * s],
    balloon:  [-size, -size, size, 2 * size],
    confetti: [-0.6 * size, -0.6 * size, 0.6 * size, 0.6 * size]
  }[type];

  const cv = document.createElement('canvas');
  cv.width = Math.ceil(r - l) + pad * 2;
  cv.height = Math.ceil(b - t) + pad * 2;
  const ox = pad - l, oy = pad - t;
  const c = cv.getContext('2d');
  c.translate(ox, oy);
  c.fillStyle = c.strokeStyle = '#fff';
  c.shadowColor = 'rgba(0,0,0,0.2)'; c.shadowBlur = 6; c.shadowOffsetY = 3;
  c.beginPath();

  if (type === 'heart') {
    c.moveTo(0, 0);
    c.bezierCurveTo(0, -3 * s, -5 * s, -15 * s, -25 * s, -15 * s);
    c.bezierCurveTo(-55 * s, -15 * s, -55 * s, 22.5 * s, -55 * s, 22.5 * s);
    c.bezierCurveTo(-55 * s, 40 * s, -35 * s, 62 * s, 0, 80 * s);
    c.bezierCurveTo(35 * s, 62 * s, 55 * s, 40 * s, 55 * s, 22.5 * s);
    c.bezierCurveTo(55 * s, 22.5 * s, 55 * s, -15 * s, 25 * s, -15 * s);
    c.bezierCurveTo(10 * s, -15 * s, 0, -3 * s, 0, 0);
    c.fill();
  } else if (type === 'balloon') {
    c.ellipse(0, 0, size * 0.8, size, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(0, size); c.lineTo(0, size * 2);
    c.stroke();
  } else {
    c.fillRect(-size / 2, -size / 4, size, size / 2);
  }
  return { cv, ox, oy };
}

function startParticles() {
  const cv = $('particles'), ctx = cv.getContext('2d');
  let W, H;
  const resize = () => { W = cv.width = innerWidth; H = cv.height = innerHeight; };
  resize();
  addEventListener('resize', resize);

  const types = ['heart', 'balloon', 'confetti'];
  const parts = Array.from({ length: 25 }, (_, i) => {
    const type = types[i % 3];
    return {
      type, sprite: makeSprite(type, Math.random() * 10 + 6),
      x: Math.random() * W, y: Math.random() * H,
      vx: Math.random() * 0.3 - 0.15, vy: -(Math.random() * 0.6 + 0.3),
      alpha: Math.random() * 0.4 + 0.5,
      rot: Math.random() * Math.PI * 2, vrot: Math.random() * 0.04 - 0.02,
      swing: Math.random() * Math.PI * 2, vswing: Math.random() * 0.02 + 0.01
    };
  });

  (function frame() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);

    for (const p of parts) {
      p.y += p.vy;
      p.x += p.vx + Math.sin(p.swing) * 0.3;
      p.swing += p.vswing;
      p.rot += p.vrot;

      if (p.y < -50) { p.y = H + 50; p.x = Math.random() * W; }
      if (p.x < -50) p.x = W + 50;
      else if (p.x > W + 50) p.x = -50;

      const a = p.type === 'confetti' ? p.rot : 0; // only confetti spins
      ctx.setTransform(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), p.x, p.y);
      ctx.globalAlpha = p.alpha;
      ctx.drawImage(p.sprite.cv, -p.sprite.ox, -p.sprite.oy);
    }
    requestAnimationFrame(frame);
  })();
}

/* ---------- Boot ---------- */
Lock.init();
Music.init();
startParticles();
