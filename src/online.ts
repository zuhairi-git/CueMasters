import { t } from './i18n';
import { art } from './icons';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { fetchOnlineProgress, getPlayerSecret, onlineMedalName, onlineMedals } from './circuit';
import { inviteUrl, isNative, isNativeMobile, onlineUrl } from './platform';
import { keepTrying, onlineProblem } from './online-service';
import { avatarMarkup, playerAvatar } from './player-avatars';
import { avatarId, members, parseAvatar, skinTones, unworn } from './avatar-art';

export type CircuitResult = { winner: number; firstWin: boolean };
/** A place on the ranked ladder (server/league.mjs). */
export type Rank = { rank: number; rating: number; tier: string };
/** How a ranked match moved the player: rating change, new tier and the coins it paid. */
export type Ranking = { rating: number; change: number; tier: string; prize: number };
/**
 * Sent with a pairing when the opponent is one of the server's house players. This device is the
 * host, so it plays their shots: at this computer level, with their personality's power, aim and tempo.
 */
export type Autopilot = { difficulty: string; style: string; power: number; aim: number; tempo: number };
type LadderEntry = Rank & { name: string; avatar?: string; wins: number; losses: number; coins: number; medals: number };

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const readRank = (value: any): Rank | undefined =>
  value && finite(value.rank) && finite(value.rating) && typeof value.tier === 'string' ? { rank: value.rank, rating: value.rating, tier: value.tier } : undefined;
const readAutopilot = (value: any): Autopilot | undefined =>
  value && ['Beginner', 'Easy', 'Medium', 'Hard', 'Expert'].includes(value.difficulty) && typeof value.style === 'string'
    && finite(value.power) && finite(value.aim) && finite(value.tempo)
    ? { difficulty: value.difficulty, style: value.style, power: Math.min(1.3, Math.max(0.7, value.power)), aim: Math.min(2, Math.max(0.5, value.aim)), tempo: Math.min(4, Math.max(0.3, value.tempo)) }
    : undefined;
const readAvatar = (value: unknown) => typeof value === 'string' && parseAvatar(value) ? value : undefined;

/** What the status line in the online dialog is saying: something to know, something under way, or something wrong. */
type StatusTone = 'info' | 'busy' | 'error';
/** The server closes a connection with this when the same player connected again elsewhere (server/online.mjs). */
const replacedCode = 4001;

export class OnlineGame {
  seat: number | undefined;
  playerId = '';
  peerId = '';
  peerName = 'Player';
  /** The opponent's own portrait, when they shared one. */
  peerAvatar?: string;
  rank?: Rank;
  peerRank?: Rank;
  autopilot?: Autopilot;
  name = 'Player';
  connected = false;
  active = false;
  onPaired: (resume?: unknown, city?: string, game?: string) => void = () => {};
  /** The game this player wants online: their city queue's and their invite's. */
  currentGame: () => string = () => 'pool';
  onCircuitResult: (result?: CircuitResult, ranking?: Ranking) => void = () => {};
  onCircuitSaveError = () => {};
  onProfile = () => {};
  onTimeout: (turn: number) => void = () => {};
  private clockRemaining = 30000;
  private clockReceivedAt = 0;
  private clockRunning = false;
  onState: (state: unknown) => void = () => {};
  onInput: (input: unknown) => void = () => {};
  onEnded: (winner?: number) => void = () => {};
  onDeparture = () => {};
  departureDeadline?: number;
  private acknowledgeLeave?: () => void;
  private socket?: WebSocket;
  private connection?: Promise<void>;
  /** Stops an attempt to connect that the player no longer wants. */
  private connecting?: AbortController;
  private reconnectUntil = 0;
  private reconnectTimer = 0;
  private dialog = document.querySelector<HTMLDialogElement>('#online')!;
  private message = document.querySelector<HTMLElement>('#onlineStatus')!;
  private statusBox = document.querySelector<HTMLElement>('#onlineStatusBox')!;
  private retryButton = document.querySelector<HTMLButtonElement>('#retryOnline')!;
  private opponentId = document.querySelector<HTMLInputElement>('#opponentId')!;
  private qr = document.querySelector<HTMLCanvasElement>('#inviteQr')!;
  private link = document.querySelector<HTMLAnchorElement>('#inviteLink')!;
  private stream?: MediaStream;
  private scanFrame = 0;
  private scanGeneration = 0;
  private nativeScanning = false;
  private secret = getPlayerSecret();
  private city?: string;
  private cityName = '';
  private search = document.querySelector<HTMLElement>('#matchSearch');
  private searchTimer = 0;
  private findButton = document.querySelector<HTMLButtonElement>('#findCityMatch')!;
  private medalRequest?: AbortController;

  constructor(private profileOnly = false) {
    try { this.name = localStorage.getItem('billiard-player-name') || 'Player'; this.playerId = localStorage.getItem('billiard-player-id') || ''; } catch {}
    const nameInput = document.querySelector<HTMLInputElement>('#profileName')!;
    nameInput.value = this.name;
    document.querySelector<HTMLElement>('#playerId')!.textContent = this.playerId || t('Generating ID…');
    void this.initPlayerId();
    nameInput.onchange = () => {
      this.name = nameInput.value.trim().slice(0, 24) || 'Player';
      nameInput.value = this.name;
      try { localStorage.setItem('billiard-player-name', this.name); } catch {}
      this.send({ type: 'profile', name: this.name, avatar: unworn(playerAvatar(0)) });
      this.onProfile();
    };
    document.querySelector<HTMLButtonElement>('#scanInvite')!.onclick = () => { void this.startScanner(); };
    document.querySelector<HTMLButtonElement>('#stopScan')!.onclick = () => this.stopScanner();
    document.querySelector<HTMLInputElement>('#scanPhoto')!.onchange = async event => {
      const input = event.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      try {
        const bitmap = await createImageBitmap(file);
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        const data = context.getImageData(0, 0, canvas.width, canvas.height);
        const result = jsQR(data.data, data.width, data.height);
        if (result) this.scanned(result.data);
        else this.say(t('No readable QR code found. Try a clearer photo.'));
      } catch { this.say(t('Unable to read that photo.')); }
      input.value = '';
    };
    this.dialog.addEventListener('close', () => {
      this.stopScanner();
      this.medalRequest?.abort();
    });
    window.addEventListener('pagehide', () => this.stopScanner());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !this.nativeScanning) this.stopScanner();
    });
    if (isNative && !profileOnly) {
      document.addEventListener('visibilitychange', () => this.reconnectOnResume());
      window.addEventListener('online', () => this.reconnectOnResume());
    }
    document.querySelector<HTMLButtonElement>('#openOnline')!.onclick = () => this.open();
    document.querySelector<HTMLButtonElement>('#cancelSearch')?.addEventListener('click', () => {
      this.stopSearch();
      this.findButton.disabled = false;
      this.send({ type: 'leave' });
      this.say(t('Search stopped.'));
    });
    this.retryButton.onclick = () => {
      if (this.city) void this.findMatch();
      else void this.connect().catch(() => {});
    };
    document.querySelector<HTMLButtonElement>('#hostOnline')!.onclick = () => { void this.host(); };
    document.querySelector<HTMLButtonElement>('#joinOnline')!.onclick = () => { void this.join(); };
    document.querySelector<HTMLButtonElement>('#copyInvite')!.onclick = async () => {
      try { await navigator.clipboard.writeText(this.link.href); this.say(t('Invite copied.')); }
      catch { this.say(t('Select the invite link to copy or share it.')); }
    };
    const id = new URL(location.href).searchParams.get('join');
    if (!profileOnly && id && /^[A-Fa-f0-9]{12}$/.test(id)) {
      this.opponentId.value = id.toUpperCase();
      this.open();
    }
    if (isNative && !profileOnly) window.addEventListener('cue-native-invite', event => {
      event.preventDefault();
      if (this.active || this.departureDeadline !== undefined) return;
      this.opponentId.value = (event as CustomEvent<string>).detail;
      this.open();
    });
  }

  private reconnectOnResume() {
    window.clearTimeout(this.reconnectTimer);
    if (document.hidden || Date.now() >= this.reconnectUntil) return;
    // A match is waiting on the server: keep knocking for as long as it is kept there.
    void this.connect().catch(() => { this.reconnectTimer = window.setTimeout(() => this.reconnectOnResume(), 5000); });
  }

  /** The status line at the top of the dialog. Every step of getting online is reported here; an error offers another try. */
  private say(message: string, tone: StatusTone = 'info') {
    this.message.textContent = message;
    this.statusBox.dataset.tone = tone;
    this.statusBox.hidden = !message;
    // With the server answering, only a search for an opponent has anything to try again.
    this.retryButton.hidden = tone !== 'error' || this.active || this.connected && !this.city;
  }

  open() {
    if (!this.dialog.open) this.dialog.showModal();
    void this.refreshMedals();
    if (this.profileOnly) return;
    void this.drawInvite();
    void this.connect().catch(() => {});
  }

  /** Tell the opponent and the ladder about a new portrait. */
  shareAvatar() {
    this.send({ type: 'profile', name: this.name, avatar: unworn(playerAvatar(0)) });
  }

  async refreshMedals() {
    if (!this.dialog.open) return;
    void this.refreshLadder(this.medalRequest?.signal);
    this.medalRequest?.abort();
    const pending = this.medalRequest = new AbortController();
    const section = document.querySelector<HTMLElement>('#onlineMedalSection')!;
    try {
      const progress = await fetchOnlineProgress(this.secret, pending.signal);
      if (pending.signal.aborted) return;
      const medals = onlineMedals(progress);
      const list = document.querySelector<HTMLUListElement>('#onlineMedals')!;
      list.replaceChildren(...medals.map(city => {
        const medal = document.createElement('li');
        const icon = document.createElement('span');
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = art('medal', '0 0 48 64');
        medal.append(icon, onlineMedalName(city));
        return medal;
      }));
      section.hidden = medals.length === 0;
    } catch {
      if (!pending.signal.aborted) section.hidden = true;
    }
  }

  /** The ranked ladder: the top players (people and house players alike) and where this player stands. */
  private async refreshLadder(signal?: AbortSignal) {
    const section = document.querySelector<HTMLElement>('#onlineLadderSection');
    if (!section) return;
    try {
      const response = await fetch(onlineUrl('/leaderboard'), { method: 'POST', headers: { 'X-Player-Secret': this.secret }, signal });
      if (!response.ok) throw new Error('Ladder unavailable');
      const data = await response.json() as { total: number; players: LadderEntry[]; me?: LadderEntry };
      if (signal?.aborted || !Array.isArray(data.players)) return;
      const row = (entry: LadderEntry) => {
        const item = document.createElement('li');
        const place = document.createElement('span');
        place.className = 'ladder-place';
        place.textContent = '#' + entry.rank;
        const face = document.createElement('span');
        face.className = 'ladder-avatar';
        face.innerHTML = avatarMarkup(readAvatar(entry.avatar) ?? 'member-1', 'face');
        const who = document.createElement('span');
        who.className = 'ladder-name';
        who.textContent = String(entry.name).slice(0, 24);
        const detail = document.createElement('span');
        detail.className = 'ladder-detail';
        detail.textContent = t('{tier} · {rating}', { tier: t(entry.tier), rating: entry.rating }) + ' · '
          + t('{wins}W {losses}L', { wins: entry.wins, losses: entry.losses }) + ' · ' + t('{coins} coins', { coins: entry.coins });
        item.append(place, face, who, detail);
        return item;
      };
      document.querySelector<HTMLOListElement>('#onlineLadder')!.replaceChildren(...data.players.slice(0, 10).map(row));
      const me = data.me;
      const mine = document.querySelector<HTMLElement>('#onlineLadderMe')!;
      mine.textContent = me && (me.wins || me.losses)
        ? t('Your rank: #{rank} of {total} · {tier} · {rating}', { rank: me.rank, total: data.total, tier: t(me.tier), rating: me.rating })
        : t('Win a city match online to join the ladder of {total} players.', { total: data.total });
      section.hidden = false;
    } catch {
      if (!signal?.aborted) section.hidden = true;
    }
  }

  /**
   * The matchmaking radar: the player's portrait in the middle, a sweep going round, and faces from the
   * club blinking up on the rings while the server looks for someone to play.
   */
  private startSearch() {
    const search = this.search;
    if (!search) return;
    window.clearInterval(this.searchTimer);
    const started = performance.now();
    const faces = [...search.querySelectorAll<HTMLElement>('.search-face')];
    search.querySelector<HTMLElement>('.search-me')!.innerHTML = avatarMarkup(playerAvatar(0));
    const detail = search.querySelector<HTMLElement>('#matchSearchDetail')!;
    // The same few come round again: on the first round some may still be silhouettes (src/people).
    const first = Math.floor(Math.random() * members.length);
    const club = Array.from({ length: 6 }, (_, i) => avatarId((first + i * 7) % members.length, Math.floor(Math.random() * skinTones.length)));
    let tick = 0;
    const update = () => {
      const seconds = Math.floor((performance.now() - started) / 1000);
      const clock = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      detail.textContent = (this.cityName ? t(this.cityName) + ' · ' : '') + t('Searching {time}', { time: clock });
      // Every other second a different face lights up on the radar, and someone else in it.
      if (tick++ % 2 === 0) {
        const face = faces[(tick >> 1) % faces.length];
        face.innerHTML = avatarMarkup(club[(tick >> 1) % club.length], 'face');
        face.classList.remove('is-blip');
        void face.offsetWidth;
        face.classList.add('is-blip');
      }
    };
    update();
    this.searchTimer = window.setInterval(update, 500);
    search.hidden = false;
    this.findButton.hidden = true;
  }

  private stopSearch() {
    window.clearInterval(this.searchTimer);
    if (!this.search || this.search.hidden) return;
    this.search.hidden = true;
    this.search.querySelectorAll<HTMLElement>('.search-face').forEach(face => { face.replaceChildren(); face.classList.remove('is-blip'); });
    this.findButton.hidden = !this.city;
  }

  setCircuit(city?: { id: string; name: string }) {
    this.city = city?.id;
    this.cityName = city?.name ?? '';
    document.querySelector<HTMLElement>('#casualInviteControls')!.hidden = Boolean(city) || this.profileOnly;
    document.querySelector<HTMLElement>('#onlineTitle')!.textContent = city ? t(city.name) + ' · ' + t('Online tournament') : t('Your player profile');
    this.findButton.hidden = !city;
    this.findButton.onclick = () => { void this.findMatch(); };
  }

  async findMatch() {
    this.findButton.disabled = true;
    try {
      await this.connect();
      if (!this.active && this.city) {
        this.say(t('Looking for an opponent'), 'busy');
        this.send({ type: 'city-queue', city: this.city, game: this.currentGame() });
      }
    } catch {
      this.findButton.disabled = false;
    }
  }

  async initPlayerId() {
    if (this.playerId && /^[A-F0-9]{12}$/.test(this.playerId)) {
      document.querySelector<HTMLElement>('#playerId')!.textContent = this.playerId;
      void this.drawInvite();
      return;
    }
    const secret = this.secret;
    try {
      const data = new TextEncoder().encode(secret);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const id = hashArray.slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
      this.playerId = id;
      try { localStorage.setItem('billiard-player-id', id); } catch {}
      document.querySelector<HTMLElement>('#playerId')!.textContent = id;
      void this.drawInvite();
    } catch {
      this.playerId = secret.slice(0, 12).toUpperCase();
      document.querySelector<HTMLElement>('#playerId')!.textContent = this.playerId;
      void this.drawInvite();
    }
  }

  private connect(): Promise<void> {
    if (this.connected) return Promise.resolve();
    if (this.connection) return this.connection;
    const connecting = this.connecting = new AbortController();
    this.say(t('Connecting…'), 'busy');
    const connection = this.connection = keepTrying(signal => this.openSocket(signal), {
      signal: connecting.signal,
      onSlow: () => this.say(t('Waking up the game server. This can take up to a minute.'), 'busy'),
    }).catch(error => {
      if (this.connection === connection) this.connection = undefined;
      if (!connecting.signal.aborted) {
        console.warn('CueMasters could not reach the game server.', error);
        this.say(onlineProblem(error), 'error');
      }
      throw error;
    });
    return connection;
  }

  /** One attempt: resolves once the server has registered this player, rejects if it closes or `signal` fires first. */
  private openSocket(signal: AbortSignal) {
    const url = onlineUrl('/play');
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = this.socket = new WebSocket(url);
    return new Promise<void>((resolve, reject) => {
      const secret = this.secret;
      let registered = false;
      // What the server said was wrong stays on screen when it closes the connection right after.
      let refusal = '';
      // Rejects at once: a socket that never opened can take its time to report that it closed.
      const give = () => { socket.close(); reject(new Error('Online connection timed out')); };
      signal.addEventListener('abort', give, { once: true });
      socket.onopen = () => this.send({ type: 'register', secret, name: this.name, avatar: unworn(playerAvatar(0)) });
      socket.onmessage = event => {
        let data;
        try { data = JSON.parse(event.data); } catch { return; }
        if (data.type !== 'error') refusal = '';
        if (data.type === 'registered') {
          signal.removeEventListener('abort', give);
          registered = true;
          this.connected = true;
          this.playerId = data.playerId;
          try { localStorage.setItem('billiard-player-id', this.playerId); } catch {}
          document.querySelector<HTMLElement>('#playerId')!.textContent = this.playerId;
          this.say(this.city ? t('Ready to find an opponent.') : t('Create an invite, or enter the other player’s ID.'));
          resolve();
          void this.drawInvite();
        } else if (data.type === 'waiting') {
          this.say(t('Waiting for your opponent to join…'), 'busy');
        } else if (data.type === 'city-waiting') {
          this.say(t('Waiting for another player to join this city…'), 'busy');
          this.startSearch();
        } else if (data.type === 'paired') {
          this.stopSearch();
          this.reconnectUntil = 0;
          this.departureDeadline = undefined;
          if (!data.resume) { this.clockRemaining = 30000; this.clockRunning = false; }
          this.active = true;
          this.seat = data.seat;
          this.peerId = data.peerId;
          this.peerName = data.peerName || 'Player';
          this.peerAvatar = readAvatar(data.peerAvatar);
          this.rank = readRank(data.rank);
          this.peerRank = readRank(data.peerRank);
          this.autopilot = data.seat === 0 ? readAutopilot(data.autopilot) : undefined;
          this.say(t('Connected to player {id}', { id: this.peerId }));
          this.findButton.disabled = true;
          if (this.dialog.open) this.dialog.close();
          this.onPaired(data.resume ? data.state : undefined, data.city, data.game);
          if (data.result) this.onCircuitResult(data.result);
        } else if (data.type === 'circuit-result') {
          const ranking = data.ranking;
          this.onCircuitResult(data.result, ranking && finite(ranking.rating) && finite(ranking.change) && finite(ranking.prize) && typeof ranking.tier === 'string' ? ranking : undefined);
        } else if (data.type === 'circuit-save-error') {
          this.onCircuitSaveError();
        } else if (data.type === 'state') this.onState(data.state);
        else if (data.type === 'clock') {
          if (typeof data.remaining === 'number' && Number.isFinite(data.remaining)) {
            this.clockRemaining = Math.max(0, Math.min(30000, data.remaining));
            this.clockReceivedAt = performance.now();
            this.clockRunning = data.running === true;
          }
        } else if (data.type === 'timeout') this.onTimeout(data.turn);
        else if (data.type === 'input') this.onInput(data.input);
        else if (data.type === 'profile') { this.peerName = data.name; this.peerAvatar = readAvatar(data.avatar); this.onProfile(); }
        else if (data.type === 'departure') {
          this.active = false;
          this.seat = data.seat;
          this.peerName = data.peerName || 'Player';
          this.departureDeadline = performance.now() + data.remaining;
          this.say(t('Opponent left. Waiting for their timer to expire…'));
          if (this.dialog.open) this.dialog.close();
          this.onDeparture();
        } else if (data.type === 'ended') {
          this.active = false;
          this.departureDeadline = undefined;
          if (data.winner === 0 || data.winner === 1) {
            this.seat = data.winner;
            this.peerName = data.peerName || 'Player';
          }
          this.say(t(data.message));
          if (data.result) this.onCircuitResult(data.result);
          this.onEnded(data.winner);
        } else if (data.type === 'left') {
          this.acknowledgeLeave?.();
        } else if (data.type === 'error') {
          refusal = t(data.message);
          this.stopSearch();
          this.findButton.disabled = this.active;
          this.say(refusal, 'error');
        }
      };
      socket.onclose = event => {
        signal.removeEventListener('abort', give);
        reject(new Error('Online connection closed'));
        // An attempt that never got through is reported by connect(), once it has stopped trying.
        if (!registered || this.socket !== socket) return;
        this.stopSearch();
        this.connected = false;
        this.connection = undefined;
        const wasActive = this.active;
        this.active = false;
        this.findButton.disabled = false;
        this.say(refusal || t('The connection was lost. Try again to reconnect.'), 'error');
        if (wasActive) {
          this.onEnded();
          if (isNative && event.code !== replacedCode) {
            this.reconnectUntil = Date.now() + 10 * 60 * 1000;
            this.reconnectTimer = window.setTimeout(() => this.reconnectOnResume(), 1000);
          }
        }
      };
    });
  }

  private async host() {
    try {
      await this.connect();
      if (this.active) { this.say(t('Leave the current online game before creating another invite.')); return; }
      this.send({ type: 'host', game: this.currentGame() });
      await this.drawInvite();
    } catch {
      await this.drawInvite();
    }
  }

  private async drawInvite() {
    try {
      if (!this.playerId) return;
      const url = inviteUrl();
      url.searchParams.set('join', this.playerId);
      this.link.href = url.href;
      this.link.textContent = url.href;
      await QRCode.toCanvas(this.qr, url.href, {
        width: 200,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#0a1728',
          light: '#ffffff',
        },
      });
      document.querySelector<HTMLElement>('#invite')!.hidden = false;
      const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
      document.querySelector<HTMLElement>('#inviteNote')!.textContent = loopback
        ? t('For another device, open this game using your computer’s network address first, then create the invite again.')
        : t('Your opponent can scan this barcode / QR code with their phone camera, or open the invite link.');
    } catch {
      // Why the server cannot be reached matters more than the code that cannot be drawn without it.
      if (this.statusBox.dataset.tone !== 'error') this.say(t('Unable to generate the barcode / QR code.'));
    }
  }

  private scanned(text: string) {
    let id = text.trim();
    if (!/^[A-Fa-f0-9]{12}$/.test(id)) {
      try {
        const url = new URL(text);
        if (url.origin !== inviteUrl().origin) { this.say(t('This invite uses another game server. Open its invite link first.')); return; }
        id = url.searchParams.get('join') ?? '';
      } catch { id = ''; }
    }
    if (!/^[A-Fa-f0-9]{12}$/.test(id)) { this.say(t('That QR code is not a player invite.')); return; }
    this.stopScanner();
    this.opponentId.value = id.toUpperCase();
    void this.join();
  }

  private async startScanner() {
    if (isNativeMobile()) {
      await this.startNativeScanner();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      this.say(t('Camera scanning needs HTTPS or localhost. Use a QR photo or enter the player ID.'));
      return;
    }
    this.stopScanner();
    const generation = this.scanGeneration;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 720 } }, audio: false });
      if (!this.dialog.open || generation !== this.scanGeneration) { stream.getTracks().forEach(track => track.stop()); return; }
      this.stream = stream;
      const video = document.querySelector<HTMLVideoElement>('#scanVideo')!;
      video.srcObject = stream;
      document.querySelector<HTMLElement>('#scanner')!.hidden = false;
      await video.play();
      this.say(t('Point the camera at the other player’s QR code.'));
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d', { willReadFrequently: true })!;
      let lastScan = 0;
      const scan = (now: number) => {
        if (!this.stream) return;
        if (video.readyState >= 2 && now - lastScan > 150) {
          lastScan = now;
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          context.drawImage(video, 0, 0);
          const data = context.getImageData(0, 0, canvas.width, canvas.height);
          const result = jsQR(data.data, data.width, data.height);
          if (result) { this.scanned(result.data); if (!this.stream) return; }
        }
        this.scanFrame = requestAnimationFrame(scan);
      };
      this.scanFrame = requestAnimationFrame(scan);
    } catch { this.stopScanner(); this.say(t('Camera unavailable or permission denied. Use a QR photo or enter the player ID.')); }
  }

  private async startNativeScanner() {
    if (this.nativeScanning) return;
    this.nativeScanning = true;
    const generation = this.scanGeneration;
    try {
      const { Format, requestPermissions, scan } = await import('@tauri-apps/plugin-barcode-scanner');
      if (await requestPermissions() !== 'granted') throw new Error('Camera permission denied');
      if (!this.dialog.open || generation !== this.scanGeneration) return;
      const result = await scan({ formats: [Format.QRCode] });
      if (this.dialog.open && generation === this.scanGeneration) this.scanned(result.content);
    } catch {
      if (this.dialog.open && generation === this.scanGeneration) {
        this.say(t('Camera unavailable or permission denied. Use a QR photo or enter the player ID.'));
      }
    } finally {
      this.nativeScanning = false;
    }
  }

  private stopScanner() {
    this.scanGeneration++;
    cancelAnimationFrame(this.scanFrame);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = undefined;
    document.querySelector<HTMLVideoElement>('#scanVideo')!.srcObject = null;
    document.querySelector<HTMLElement>('#scanner')!.hidden = true;
  }

  private async join() {
    const id = this.opponentId.value.trim().toUpperCase();
    if (!/^[A-F0-9]{12}$/.test(id)) { this.say(t('Enter a 12-character player ID.')); return; }
    try {
      await this.connect();
      if (this.active) { this.say(t('Leave your current game before joining another.')); return; }
      this.say(t('Joining player {id}…', { id }), 'busy');
      this.send({ type: 'join', playerId: id });
    } catch { /* Connection status is shown in the dialog. */ }
  }

  async leave(reconnect: boolean) {
    this.reconnectUntil = 0;
    window.clearTimeout(this.reconnectTimer);
    if (!this.connected && !reconnect) {
      // Nothing on the server to leave: stop trying and go, instead of holding the player until it answers.
      this.connecting?.abort();
      this.connection = undefined;
    }
    if (this.connected || reconnect) {
      let limit = 0;
      const tooLong = new Promise<never>((_, reject) => { limit = window.setTimeout(() => reject(new Error('Could not reach the game server')), 12000); });
      try { await Promise.race([this.connect(), tooLong]); }
      finally { window.clearTimeout(limit); }
      const socket = this.socket;
      if (socket?.readyState !== WebSocket.OPEN) throw new Error('Could not reach the game server');
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          this.acknowledgeLeave = undefined;
          reject(new Error('The game server did not acknowledge leaving'));
        }, 5000);
        this.acknowledgeLeave = () => {
          clearTimeout(timeout);
          this.acknowledgeLeave = undefined;
          resolve();
        };
        socket.send(JSON.stringify({ type: 'leave' }));
      });
    }
    this.active = false;
    this.seat = undefined;
    this.autopilot = undefined;
    this.departureDeadline = undefined;
    this.say(t('Left the online game.'));
  }

  remainingMs() {
    return Math.max(0, this.clockRemaining - (this.clockRunning && this.active ? performance.now() - this.clockReceivedAt : 0));
  }

  send(data: unknown) {
    if (this.socket?.readyState === WebSocket.OPEN && this.socket.bufferedAmount < 64000) this.socket.send(JSON.stringify(data));
  }
}
