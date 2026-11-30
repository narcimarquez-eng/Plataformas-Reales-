// Música de cada mundo, compuesta al momento con WebAudio (sin archivos): acordes de fondo, bajo, batería suave y una
// melodía que se inventa con una semilla (frases A A B A que cambian cada 32 compases). Cada mundo tiene su escala,
// sus acordes, su tempo y sus instrumentos:
//   Prado: sol mayor, alegre, punteado · Otoño: re dórico, flauta tranquila · Desierto: la frigio dominante, laúd y
//   tambores · Nieve: mi lidio, campanillas lentas · Volcán: do menor, sintetizador y bajo que no para.
// Comparte el AudioContext de Sonido (se arranca con el primer toque) y tiene su propio volumen.
const TEMAS = {
  templado: { bpm: 104, raiz: 67, escala: [0, 2, 4, 5, 7, 9, 11], acordes: [0, 4, 5, 3], mel: 'punteo', densidad: 0.5,
    bombo: 'x.......x.......', platillo: '..x...x...x...x.', bajo: 'x.....x.x.......', pad: 'triangle' },
  otono: { bpm: 88, raiz: 62, escala: [0, 2, 3, 5, 7, 9, 10], acordes: [0, 3, 6, 0], mel: 'flauta', densidad: 0.38,
    bombo: 'x.......x.......', platillo: '....x.......x...', bajo: 'x.......x...x...', pad: 'triangle' },
  desierto: { bpm: 92, raiz: 57, escala: [0, 1, 4, 5, 7, 8, 10], acordes: [0, 1, 0, 6], mel: 'laud', densidad: 0.6,
    bombo: 'x..x..x...x..x..', platillo: '..x...x.x.x...x.', bajo: 'x..x..x.........', pad: 'sawtooth', tambor: true },
  nevado: { bpm: 76, raiz: 64, escala: [0, 2, 4, 6, 7, 9, 11], acordes: [0, 1, 5, 4], mel: 'campana', densidad: 0.34,
    bombo: '................', platillo: '........x.......', bajo: 'x...............', pad: 'sine' },
  volcanico: { bpm: 116, raiz: 60, escala: [0, 2, 3, 5, 7, 8, 10], acordes: [0, 5, 6, 4], mel: 'sinte', densidad: 0.55,
    bombo: 'x...x...x...x...', platillo: '..x...x...x...x.', bajo: 'x.x.x.x.x.x.x.x.', pad: 'sawtooth' }
};
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function aleatorio(semilla) { let s = semilla >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export class Musica {
  constructor(sonido) { this.s = sonido; this.volumen = 0.5; this.tema = null; this.nivelObj = 1; this.pausa = false; }
  get ctx() { return this.s.ctx; }
  _montar() {
    if (this.salida || !this.ctx) return !!this.salida;
    const c = this.ctx;
    this.salida = c.createGain(); this.salida.gain.value = 0;
    this.filtro = c.createBiquadFilter(); this.filtro.type = 'lowpass'; this.filtro.frequency.value = 18000;
    // eco suave (en corcheas con puntillo), solo para la melodía
    this.eco = c.createDelay(1); this.ecoVuelta = c.createGain(); this.ecoVuelta.gain.value = 0.28;
    this.ecoSalida = c.createGain(); this.ecoSalida.gain.value = 0.35;
    this.eco.connect(this.ecoVuelta).connect(this.eco); this.eco.connect(this.ecoSalida).connect(this.filtro);
    this.filtro.connect(this.salida).connect(c.destination);
    return true;
  }
  // Tema del bioma (con la semilla de la fase, para que la melodía cambie de una fase a otra)
  poner(bioma, semilla = 1) {
    const t = TEMAS[bioma] || TEMAS.templado;
    if (this.tema === t && this.semilla === semilla) return;
    this.tema = t; this.semilla = semilla; this.paso = 0; this.tProx = null; this.frases = null;
  }
  setVolumen(v) { this.volumen = v; this._nivel(); }
  // nivel: 1 jugando, 0.55 en los menús; en pausa, más bajo y apagado (filtro)
  nivel(v, pausa = false) { this.nivelObj = v; this.pausa = pausa; this._nivel(); }
  _nivel() {
    if (!this._montar()) return;
    const t = this.ctx.currentTime;
    this.salida.gain.setTargetAtTime(this.volumen * this.nivelObj * 0.6, t, 0.3);
    this.filtro.frequency.setTargetAtTime(this.pausa ? 650 : 18000, t, 0.25);
  }
  // Se llama en cada fotograma: programa las notas de los próximos 0,3 s
  actualizar() {
    if (!this.tema || !this.ctx || this.ctx.state !== 'running' || !this.volumen) return;
    if (!this._montar()) return;
    if (this.primera !== true) { this.primera = true; this._nivel(); }
    const ahora = this.ctx.currentTime, semi = 60 / this.tema.bpm / 4;
    if (this.tProx == null || this.tProx < ahora - 0.5) this.tProx = ahora + 0.06;
    this.eco.delayTime.value = semi * 3;
    while (this.tProx < ahora + 0.3) { this._paso(this.paso, this.tProx, semi); this.paso++; this.tProx += semi; }
  }

  // --- composición ---
  _nota(grado, octava) {   // grado de la escala (puede pasar de 7) → midi
    const e = this.tema.escala, o = Math.floor(grado / 7), g = ((grado % 7) + 7) % 7;
    return this.tema.raiz + e[g] + 12 * (o + octava);
  }
  _frase(r, acordes) {   // 2 compases de melodía: [{paso, grado, largo}]
    const T = this.tema, notas = []; let grado = acordes[0] + 2 * Math.floor(r() * 3);
    for (let p = 0; p < 32; p++) {
      const fuerte = p % 4 === 0, prob = fuerte ? T.densidad + 0.25 : p % 2 === 0 ? T.densidad * 0.7 : T.densidad * 0.25;
      if (r() > prob) continue;
      const ac = acordes[Math.floor(p / 16)];
      if (fuerte) {   // en los tiempos fuertes, una nota del acorde cercana
        const opciones = [ac, ac + 2, ac + 4, ac + 7, ac - 3].sort((a, b) => Math.abs(a - grado) - Math.abs(b - grado));
        grado = opciones[Math.floor(r() * 2)];
      } else grado += r() < 0.5 ? (r() < 0.5 ? -1 : 1) : (r() < 0.5 ? -2 : 2);
      grado = Math.max(-2, Math.min(9, grado));
      notas.push({ paso: p, grado, largo: fuerte ? 2 + Math.floor(r() * 3) : 1 + Math.floor(r() * 2) });
    }
    return notas;
  }
  _paso(n, t, semi) {
    const T = this.tema, p = n % 16, compas = Math.floor(n / 16), ac = T.acordes[compas % T.acordes.length];
    // cada 32 compases, melodías nuevas
    const bloque = Math.floor(compas / 32);
    if (!this.frases || this.frases.bloque !== bloque) {
      const r = aleatorio(this.semilla * 7919 + bloque * 104729 + 17);
      const a2 = [0, 1].map(i => T.acordes[i]), b2 = [2, 3].map(i => T.acordes[i % T.acordes.length]);
      this.frases = { bloque, A: this._frase(r, a2), B: this._frase(r, b2) };
    }
    // acordes de fondo
    if (p === 0) for (const g of [ac, ac + 2, ac + 4]) this._pad(hz(this._nota(g, -1)), t, semi * 16);
    // bajo
    if (T.bajo[p] === 'x') this._bajo(hz(this._nota(ac, -2) + (T.bajo === 'x.x.x.x.x.x.x.x.' && p % 4 === 2 ? 12 : 0)), t, semi * (T.bajo[p + 1] === '.' ? 3 : 1.6));
    // batería
    if (T.bombo[p] === 'x') T.tambor ? this._tambor(t, p % 8 === 0) : this._bombo(t);
    if (T.platillo[p] === 'x') this._platillo(t);
    // melodía: frases A A B A (8 compases); el primer compás de cada 8 se calla un poco al empezar el tema
    const seccion = Math.floor(compas / 2) % 4, frase = seccion === 2 ? this.frases.B : this.frases.A, pp = (compas % 2) * 16 + p;
    if (compas < 2) return;
    for (const nota of frase) if (nota.paso === pp) this._melodia(hz(this._nota(nota.grado, 0)), t, semi * nota.largo);
  }

  // --- instrumentos ---
  _env(g, t, a, sostiene, d, v) {
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setValueAtTime(v, t + a + sostiene); g.gain.exponentialRampToValueAtTime(0.0001, t + a + sostiene + d);
  }
  _osc(tipo, f, t, dur, destino) { const o = this.ctx.createOscillator(); o.type = tipo; o.frequency.value = f; o.connect(destino); o.start(t); o.stop(t + dur + 0.1); return o; }
  _pad(f, t, dur) {
    const c = this.ctx, g = c.createGain(), fl = c.createBiquadFilter();
    fl.type = 'lowpass'; fl.frequency.value = this.tema.pad === 'sawtooth' ? 700 : 1400;
    this._env(g, t, dur * 0.25, dur * 0.45, dur * 0.4, this.tema.pad === 'sine' ? 0.06 : 0.035);
    fl.connect(g).connect(this.filtro);
    const o1 = this._osc(this.tema.pad, f, t, dur, fl), o2 = this._osc(this.tema.pad, f, t, dur, fl);
    o1.detune.value = -7; o2.detune.value = 7;
  }
  _bajo(f, t, dur) {
    const c = this.ctx, g = c.createGain(), fl = c.createBiquadFilter();
    fl.type = 'lowpass'; fl.frequency.value = 500;
    this._env(g, t, 0.01, dur * 0.3, dur * 0.7, 0.22);
    fl.connect(g).connect(this.filtro); this._osc('triangle', f, t, dur, fl);
  }
  _melodia(f, t, dur) {
    const c = this.ctx, g = c.createGain(), tipo = this.tema.mel;
    g.connect(this.filtro); g.connect(this.eco);
    if (tipo === 'punteo') { this._env(g, t, 0.005, 0.02, dur * 0.9 + 0.15, 0.11); this._osc('triangle', f, t, dur + 0.3, g); this._osc('sine', f * 2, t, dur + 0.3, g); }
    else if (tipo === 'flauta') {
      this._env(g, t, 0.06, dur * 0.6, dur * 0.4 + 0.1, 0.1);
      const o = this._osc('sine', f, t, dur + 0.3, g), lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 5; lg.gain.value = f * 0.012; lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.4);
    } else if (tipo === 'laud') {
      const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f * 3; fl.Q.value = 1.5; fl.connect(g);
      this._env(g, t, 0.004, 0.01, dur * 0.7 + 0.1, 0.16); this._osc('sawtooth', f, t, dur + 0.2, fl);
    } else if (tipo === 'campana') {
      this._env(g, t, 0.003, 0.01, dur * 1.5 + 0.6, 0.09); this._osc('sine', f * 2, t, dur * 2 + 1, g);
      const g2 = c.createGain(); g2.connect(g); g2.gain.value = 0.35; this._osc('sine', f * 2 * 2.76, t, dur + 0.5, g2);
    } else {   // sinte
      const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(2600, t); fl.frequency.exponentialRampToValueAtTime(700, t + dur); fl.connect(g);
      this._env(g, t, 0.01, dur * 0.5, dur * 0.5 + 0.05, 0.07); this._osc('square', f, t, dur + 0.2, fl);
    }
  }
  _bombo(t) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator();
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18);
    this._env(g, t, 0.003, 0.02, 0.2, 0.28); o.connect(g).connect(this.filtro); o.start(t); o.stop(t + 0.3);
  }
  _tambor(t, grave) {
    const c = this.ctx, g = c.createGain(), o = c.createOscillator();
    o.frequency.setValueAtTime(grave ? 150 : 260, t); o.frequency.exponentialRampToValueAtTime(grave ? 80 : 180, t + 0.15);
    this._env(g, t, 0.002, 0.01, 0.16, grave ? 0.24 : 0.12); o.connect(g).connect(this.filtro); o.start(t); o.stop(t + 0.25);
  }
  _platillo(t) {
    if (!this.s.ruido) return;
    const c = this.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.s.ruido; fl.type = 'highpass'; fl.frequency.value = 7000;
    this._env(g, t, 0.002, 0.005, 0.05, 0.05); s.connect(fl).connect(g).connect(this.filtro);
    s.start(t, Math.random() * 0.5); s.stop(t + 0.1);
  }
}
