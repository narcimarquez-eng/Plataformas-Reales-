// Controles: teclado, mando y pantalla táctil, unidos en una sola entrada.
//   mover: { x: derecha, y: adelante } (−1…1, relativo a la cámara)
//   salto: botón pulsado; saltoPulsado: se acaba de pulsar (se consume con leer())
//   agachar: botón de agacharse pulsado (salto largo corriendo, voltereta quieto, deslizarse, soltarse de un borde)
//   camara: { x, y } giro de cámara acumulado (radianes) desde la última lectura
//   pausa: se acaba de pedir pausa
export class Controles {
  constructor(lienzo, ui) {
    this.lienzo = lienzo; this.ui = ui || {};
    this.teclas = new Set();
    this.toque = { mover: null, camara: null, salto: false };
    this.estado = { x: 0, y: 0 };
    this.camara = { x: 0, y: 0 };
    this._saltoAntes = false; this._pulsado = false; this._pausa = false;
    this.ultimoDispositivo = esTactil() ? 'tactil' : 'teclado';
    this._teclado(); this._raton(); this._tactil();
    this.sensibilidad = 1;
  }

  _teclado() {
    const JUEGO = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyQ', 'KeyE', 'KeyK', 'KeyJ', 'KeyC', 'ControlLeft'];
    addEventListener('keydown', e => {
      if (e.repeat) { if (JUEGO.includes(e.code)) e.preventDefault(); return; }
      if (e.code === 'Escape' || e.code === 'KeyP') this._pausa = true;
      if ((e.code === 'Space' || e.code === 'KeyK' || e.code === 'KeyJ') && !this.teclas.has(e.code)) this._pulsado = true;
      this.teclas.add(e.code); this.ultimoDispositivo = 'teclado';
      if (JUEGO.includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.teclas.delete(e.code));
    addEventListener('blur', () => this.teclas.clear());
  }

  // Arrastrar con el ratón (botón izquierdo o derecho) gira la cámara
  _raton() {
    let arrastre = null;
    this.lienzo.addEventListener('contextmenu', e => e.preventDefault());
    this.lienzo.addEventListener('mousedown', e => { arrastre = { x: e.clientX, y: e.clientY }; this.ultimoDispositivo = 'teclado'; });
    addEventListener('mouseup', () => { arrastre = null; });
    addEventListener('mousemove', e => {
      if (!arrastre) return;
      this.camara.x -= (e.clientX - arrastre.x) * 0.006 * this.sensibilidad;
      this.camara.y += (e.clientY - arrastre.y) * 0.004 * this.sensibilidad;
      arrastre = { x: e.clientX, y: e.clientY };
    });
  }

  // Táctil: joystick donde se apoye el dedo en la mitad izquierda, botón de salto, y arrastrar en la derecha gira la cámara
  _tactil() {
    const { joystick, palanca, botonSalto, botonAgachar } = this.ui;
    const R = 60;
    const opts = { passive: false };
    this.lienzo.addEventListener('touchstart', e => {
      e.preventDefault(); this.ultimoDispositivo = 'tactil';
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && !this.toque.mover) {
          this.toque.mover = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, y: 0 };
          if (joystick) { joystick.hidden = false; joystick.style.left = t.clientX + 'px'; joystick.style.top = t.clientY + 'px'; palanca.style.transform = ''; }
        } else if (!this.toque.camara) this.toque.camara = { id: t.identifier, x: t.clientX, y: t.clientY };
      }
    }, opts);
    this.lienzo.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        const m = this.toque.mover, c = this.toque.camara;
        if (m && t.identifier === m.id) {
          let dx = t.clientX - m.x0, dy = t.clientY - m.y0;
          const l = Math.hypot(dx, dy);
          // si el dedo se va lejos, el joystick le sigue (no hay que volver al centro para cambiar de sentido)
          if (l > R * 1.4) { m.x0 += dx * (1 - R * 1.4 / l); m.y0 += dy * (1 - R * 1.4 / l); dx = t.clientX - m.x0; dy = t.clientY - m.y0; if (joystick) { joystick.style.left = m.x0 + 'px'; joystick.style.top = m.y0 + 'px'; } }
          const k = Math.min(1, Math.hypot(dx, dy) / R) / (Math.hypot(dx, dy) || 1);
          m.x = dx * k; m.y = -dy * k;
          if (palanca) palanca.style.transform = `translate(${m.x * R}px, ${-m.y * R}px)`;
        } else if (c && t.identifier === c.id) {
          this.camara.x -= (t.clientX - c.x) * 0.008 * this.sensibilidad;
          this.camara.y += (t.clientY - c.y) * 0.005 * this.sensibilidad;
          c.x = t.clientX; c.y = t.clientY;
        }
      }
    }, opts);
    const fin = e => {
      for (const t of e.changedTouches) {
        if (this.toque.mover && t.identifier === this.toque.mover.id) { this.toque.mover = null; if (joystick) joystick.hidden = true; }
        if (this.toque.camara && t.identifier === this.toque.camara.id) this.toque.camara = null;
      }
    };
    this.lienzo.addEventListener('touchend', fin); this.lienzo.addEventListener('touchcancel', fin);
    if (botonAgachar) {
      botonAgachar.addEventListener('touchstart', e => { e.preventDefault(); this.toque.agachar = true; botonAgachar.classList.add('pulsado'); this.ultimoDispositivo = 'tactil'; }, opts);
      const suelta = e => { e.preventDefault(); this.toque.agachar = false; botonAgachar.classList.remove('pulsado'); };
      botonAgachar.addEventListener('touchend', suelta, opts); botonAgachar.addEventListener('touchcancel', suelta, opts);
      botonAgachar.addEventListener('mousedown', e => { e.stopPropagation(); this.toque.agachar = true; });
      addEventListener('mouseup', () => { this.toque.agachar = false; });
    }
    if (botonSalto) {
      botonSalto.addEventListener('touchstart', e => { e.preventDefault(); if (!this.toque.salto) this._pulsado = true; this.toque.salto = true; botonSalto.classList.add('pulsado'); this.ultimoDispositivo = 'tactil'; }, opts);
      const suelta = e => { e.preventDefault(); this.toque.salto = false; botonSalto.classList.remove('pulsado'); };
      botonSalto.addEventListener('touchend', suelta, opts); botonSalto.addEventListener('touchcancel', suelta, opts);
      // con ratón (pruebas en escritorio)
      botonSalto.addEventListener('mousedown', e => { e.stopPropagation(); this._pulsado = true; this.toque.salto = true; });
      addEventListener('mouseup', () => { this.toque.salto = false; });
    }
  }

  // Mando (Gamepad API): stick izquierdo mueve, derecho gira la cámara, A/Y saltan, B/X/gatillo agachan, Start pausa
  _mando(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const zona = v => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82;
      const mx = zona(p.axes[0] || 0), my = -zona(p.axes[1] || 0);
      const cx = zona(p.axes[2] || 0), cy = zona(p.axes[3] || 0);
      const boton = i => !!(p.buttons[i] && p.buttons[i].pressed);
      const salto = boton(0) || boton(3), agachar = boton(1) || boton(2) || boton(6) || boton(7);
      if (mx || my || cx || cy || salto || agachar) this.ultimoDispositivo = 'mando';
      if (boton(9) && !this._startAntes) this._pausa = true;
      this._startAntes = boton(9);
      return { x: mx, y: my, cx: -cx * 2.6 * dt, cy: cy * 1.6 * dt, salto, agachar };
    }
    return null;
  }

  // Lectura de un fotograma
  leer(dt) {
    const T = this.teclas;
    let x = (T.has('KeyD') || T.has('ArrowRight') ? 1 : 0) - (T.has('KeyA') || T.has('ArrowLeft') ? 1 : 0);
    let y = (T.has('KeyW') || T.has('ArrowUp') ? 1 : 0) - (T.has('KeyS') || T.has('ArrowDown') ? 1 : 0);
    if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
    let agachar = T.has('ShiftLeft') || T.has('ShiftRight') || T.has('KeyC') || T.has('ControlLeft') || !!this.toque.agachar;
    let salto = T.has('Space') || T.has('KeyK') || T.has('KeyJ') || this.toque.salto;
    if (T.has('KeyQ')) this.camara.x += 2.2 * dt;
    if (T.has('KeyE')) this.camara.x -= 2.2 * dt;
    if (this.toque.mover) { x = this.toque.mover.x; y = this.toque.mover.y; }
    const pad = this._mando(dt);
    if (pad) {
      if (pad.x || pad.y) { x = pad.x; y = pad.y; }
      this.camara.x += pad.cx; this.camara.y += pad.cy;
      if (pad.salto && !this._padSaltoAntes) this._pulsado = true;
      this._padSaltoAntes = pad.salto;
      salto = salto || pad.salto; agachar = agachar || pad.agachar;
    }
    const r = { mover: { x, y }, salto, agachar, saltoPulsado: this._pulsado, camara: { x: this.camara.x, y: this.camara.y }, pausa: this._pausa, usaCamara: !!(this.camara.x || this.camara.y) };
    this._pulsado = false; this._pausa = false; this.camara.x = 0; this.camara.y = 0;
    return r;
  }
  soltarTodo() { this.teclas.clear(); this.toque.mover = null; this.toque.camara = null; this.toque.salto = false; this.toque.agachar = false; if (this.ui.joystick) this.ui.joystick.hidden = true; }
}

export function esTactil() { return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches; }
