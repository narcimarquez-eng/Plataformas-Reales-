// Sonidos hechos con WebAudio, sin archivos: pasos (hierba, roca, madera), salto, aterrizaje, moneda, chapuzón,
// punto de control, caída, meta, rebote, pared, agarre, brazada, deslizar, planeo, tirolina, voltereta,
// potenciador y gema. El navegador solo deja sonar tras un toque o una tecla: se arranca con activar().
export class Sonido {
  constructor() { this.ctx = null; this.volumen = 0.6; this.mudo = false; }
  activar() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.salida = this.ctx.createGain(); this.salida.gain.value = this.volumen; this.salida.connect(this.ctx.destination);
      // ruido blanco reutilizable
      const n = this.ctx.sampleRate, b = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      this.ruido = b;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  setMudo(v) { this.mudo = v; if (this.salida) this.salida.gain.value = v ? 0 : this.volumen; }
  _ok() { return this.ctx && !this.mudo && this.ctx.state === 'running'; }
  _env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  _tono(tipo, f0, f1, dur, vol, t0 = 0) {
    const c = this.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    this._env(g, t, 0.005, dur, vol); o.connect(g).connect(this.salida); o.start(t); o.stop(t + dur + 0.05);
  }
  _ruido(filtro, f, q, dur, vol, t0 = 0, f1) {
    const c = this.ctx, t = c.currentTime + t0, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.ruido; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    fl.type = filtro; fl.frequency.setValueAtTime(f, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur); fl.Q.value = q;
    this._env(g, t, 0.004, dur, vol); s.connect(fl).connect(g).connect(this.salida);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  // suelo: 'hierba' | 'roca' | 'madera' | 'agua'
  paso(suelo) {
    if (!this._ok()) return;
    if (suelo === 'madera') { this._tono('triangle', 180 + Math.random() * 40, 90, 0.07, 0.25); this._ruido('bandpass', 900, 2, 0.05, 0.15); }
    else if (suelo === 'roca') this._ruido('bandpass', 2200 + Math.random() * 600, 1.5, 0.05, 0.22);
    else this._ruido('lowpass', 1100 + Math.random() * 400, 0.7, 0.09, 0.3);
  }
  salto() { if (this._ok()) { this._tono('square', 260, 520, 0.14, 0.08); this._ruido('highpass', 3000, 0.5, 0.06, 0.06); } }
  aterriza(fuerte) { if (this._ok()) this._ruido('lowpass', fuerte ? 500 : 800, 0.8, fuerte ? 0.18 : 0.1, fuerte ? 0.5 : 0.3); }
  moneda() { if (this._ok()) { this._tono('square', 988, 0, 0.07, 0.09); this._tono('square', 1319, 0, 0.22, 0.09, 0.07); } }
  agua() { if (this._ok()) { this._ruido('lowpass', 2500, 0.6, 0.6, 0.6, 0, 300); this._tono('sine', 400, 120, 0.3, 0.2); } }
  caida() { if (this._ok()) this._tono('sawtooth', 600, 90, 0.6, 0.08); }
  control() { if (this._ok()) [523, 659, 784].forEach((f, i) => this._tono('triangle', f, 0, 0.18, 0.15, i * 0.08)); }
  meta() { if (this._ok()) [523, 659, 784, 1047, 784, 1047].forEach((f, i) => this._tono('square', f, 0, 0.2, 0.08, i * 0.11)); }
  rebote() { if (this._ok()) { this._tono('sine', 180, 620, 0.28, 0.25); this._tono('triangle', 90, 300, 0.2, 0.15); } }
  pared() { if (this._ok()) { this._ruido('lowpass', 700, 1, 0.08, 0.35); this._tono('triangle', 140, 90, 0.08, 0.15); } }
  agarre() { if (this._ok()) this._ruido('bandpass', 1500, 2, 0.06, 0.25); }
  chapuzon() { if (this._ok()) { this._ruido('lowpass', 1800, 0.6, 0.45, 0.45, 0, 250); this._tono('sine', 300, 110, 0.25, 0.12); } }
  brazada() { if (this._ok()) this._ruido('bandpass', 900 + Math.random() * 300, 1.2, 0.18, 0.18); }
  desliza() { if (this._ok()) this._ruido('bandpass', 2400, 0.8, 0.5, 0.18, 0, 900); }
  planeo() { if (this._ok()) this._ruido('bandpass', 600, 0.6, 0.6, 0.15, 0, 1600); }
  tirolina() { if (this._ok()) { this._ruido('bandpass', 3200, 6, 1.2, 0.12, 0, 4200); this._tono('sawtooth', 220, 330, 1.2, 0.03); } }
  voltereta() { if (this._ok()) { this._tono('square', 300, 700, 0.18, 0.07); this._ruido('highpass', 2500, 0.5, 0.25, 0.08, 0, 6000); } }
  potenciador() { if (this._ok()) [440, 554, 659, 880, 1109].forEach((f, i) => this._tono('triangle', f, 0, 0.16, 0.12, i * 0.06)); }
  gema() { if (this._ok()) [1319, 1568, 1976, 2637].forEach((f, i) => this._tono('sine', f, 0, 0.35, 0.12, i * 0.09)); }
  // peligros: pisar un bicho (rebote y «chof»), golpe de un peligro y pinchazo o quemadura
  pisoton() { if (this._ok()) { this._ruido('lowpass', 900, 1, 0.12, 0.4); this._tono('square', 220, 660, 0.16, 0.08, 0.03); this._tono('triangle', 880, 0, 0.1, 0.07, 0.16); } }
  golpe() { if (this._ok()) { this._ruido('lowpass', 400, 1, 0.22, 0.6); this._tono('sawtooth', 160, 70, 0.25, 0.1); } }
  quema() { if (this._ok()) { this._ruido('highpass', 1800, 0.7, 0.5, 0.3, 0, 600); this._tono('square', 500, 150, 0.35, 0.06); } }
  // enemigos: el aviso de cada habilidad
  enemigo(t) {
    if (!this._ok()) return;
    if (t === 'prepara') { this._ruido('bandpass', 500, 2, 0.35, 0.25); this._tono('sawtooth', 90, 70, 0.4, 0.05); }
    else if (t === 'embiste') { this._ruido('lowpass', 300, 1, 0.6, 0.35, 0, 120); this._tono('sawtooth', 70, 50, 0.5, 0.06); }
    else if (t === 'eriza') this._ruido('highpass', 3500, 0.8, 0.25, 0.2, 0, 7000);
    else if (t === 'pica') { this._ruido('highpass', 2500, 1, 0.08, 0.3); this._tono('square', 900, 300, 0.08, 0.05); }
    else if (t === 'lanza') this._ruido('bandpass', 1200, 1, 0.25, 0.18, 0, 3000);
    else if (t === 'nieve') this._ruido('lowpass', 1500, 0.7, 0.2, 0.25);
    else if (t === 'golpea') { this._ruido('lowpass', 220, 0.8, 0.7, 0.8); this._tono('sine', 60, 35, 0.6, 0.35); }
  }
  clic() { if (this._ok()) this._tono('triangle', 700, 500, 0.05, 0.08); }
}
