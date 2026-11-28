// Sonidos hechos con WebAudio, sin archivos: pasos (hierba, roca, madera), salto, aterrizaje, moneda, chapuzón,
// punto de control, caída y meta. El navegador solo deja sonar tras un toque o una tecla: se arranca con activar().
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
  clic() { if (this._ok()) this._tono('triangle', 700, 500, 0.05, 0.08); }
}
