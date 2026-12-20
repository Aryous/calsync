// One continuous scroll, from the floating mark to the hub of the sync route.
(() => {
  const $ = selector => document.querySelector(selector);
  const art = $('.art');
  const canvas = $('#waves');
  const ink = canvas.getContext('2d');
  const sculpture = $('.sculpture');
  const dial = $('.scale');
  const float = $('.float');
  const sky = $('.sky');
  const bead = $('.bead');
  const scene = $('.demo-scene');
  const demoTitle = $('.demo-heading');
  const controls = $('.demo-control');
  const route = $('.route');
  const source = $('.source');
  const target = $('.target');
  const bridge = $('.bridge');
  const copy = $('.hero-copy');
  const edge = $('.hero-edge');
  const setup = $('.macro');
  const preview = $('.screen');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(pointer: fine)');
  const clamp = n => Math.min(1,Math.max(0,n));
  const step = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
  let x = 0, y = 0, px = 0, py = 0;
  let width, height, frame, center, travel, scale, gap, lift, setupTop, setupHeight, shotTop;
  let gradient, last = -100, raf, dirty = true, progress = 0;

  // Each filament runs from the hub to an edge. Keep the light pulses on a filament.
  function wave(time) {
    const half = width * .5;
    const size = Math.min(height * .267, width * .205);
    ink.clearRect(0, 0, width, height);
    ink.lineCap = 'round';
    const strands = width < 680 ? 26 : 48;
    for (const side of [-1, 1]) {
      for (let line = 0; line <= strands; line++) {
        const v = line / strands;
        const phase = v * 2.85 + time * .27 + side;
        const a = .18 * Math.sin(phase);
        const b = .16 * Math.cos(phase + v);
        const pulse = line === 2 || line === strands / 2 || line === strands - 5;
        const point = u => {
          const bend = Math.sin(u * Math.PI * 1.66 - .31 + .9 * v + a);
          const offset = .86 * Math.sin(3.85 * u + 4.6 * v + b)
            + .42 * Math.sin(5.4 * u - 1.5 * v + side + a);
          return height * .5 + size * (
            side * (.55 * bend + .63 * offset) * (.14 + u) + .15 * (v-.5)
            + y * u * .24 + .13 * Math.sin(time * .38 + 6 * u + v + side));
        };
        ink.beginPath();
        for (let j = 0; j <= 80; j++) {
          const u = j / 80;
          ink.lineTo(half + side * (half + 1) * u, point(u));
        }
        ink.strokeStyle = gradient;
        ink.lineWidth = pulse ? 1.1 : .84;
        ink.globalAlpha = pulse ? .62 : .11 + .18 * (.5 + .5 * Math.sin(8 * v + side));
        ink.stroke();
        if (pulse) {
          const elapsed = (time * (.046 + v * .029) + v * .82 + (side > 0 ? .22 : .33)) % 1;
          const u = side > 0 ? elapsed : 1-elapsed;
          const cx = half + side * (half + 1) * u, cy = point(u);
          const radius = Math.min(4.5, width * .006) * (.7 + v * .45);
          ink.globalAlpha = step((u - .2) * 5) * step((1-u) * 10);
          ink.fillStyle = '#fff';
          ink.shadowBlur = 9;
          ink.shadowColor = side > 0 ? '#3756ff' : '#00b5ff';
          ink.beginPath();
          ink.arc(cx,cy,radius,0,2*Math.PI);
          ink.fill();
          ink.shadowBlur = 0;
          ink.stroke();
        }
      }
    }
    ink.globalAlpha = 1;
  }

  function resize() {
    document.body.classList.toggle('motion', !reduced.matches);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ink.setTransform(dpr,0,0,dpr,0,0);
    gradient = ink.createLinearGradient(0,0,width,0);
    ['#048cff','#27bfec','#4274ff','#487fff','#7570ff','#5043fc'].forEach((c,i) => gradient.addColorStop(i/5,c));
    frame = art.clientHeight;
    center = sculpture.offsetTop;
    travel = route.offsetTop - center;
    gap = bridge.clientWidth;
    scale = Math.min(.59, gap * .68 / sculpture.clientWidth);
    lift = Math.max((1 - scale) * sculpture.clientWidth * .53, width * .1);
    setupTop = $('#setup').getBoundingClientRect().top + scrollY;
    setupHeight = $('#setup').offsetHeight;
    shotTop = $('.preview').getBoundingClientRect().top + scrollY;
    wave(0);
    last = -100;
    onScroll();
  }

  function layout() {
    if (reduced.matches) {
      for (const element of [sculpture, dial, float, bead, canvas, copy, edge, scene, demoTitle, controls, route, source, target, bridge, sky, setup, preview]) {
        element.removeAttribute('style');
      }
      return;
    }
    const raw = Math.max(0,scrollY/frame);
    progress = step(raw / .83);
    const p = progress;
    // Keep all connections beneath the opaque emblem. Only the surrounding field fades.
    sculpture.style.transform = 'translate(-50%,-50%) translateY(' + (travel*p) + 'px) scale(' + (1+(scale-1)*p) + ') rotate(' + (-10*p) + 'deg)';
    dial.style.transform = 'rotate(' + (p*110) + 'deg)';
    dial.style.opacity = 1 - p*.6;
    canvas.style.opacity = 1 - step(raw/.67);
    canvas.style.translate = '0 ' + 12*p + '%';
    sky.style.opacity = 1 - step(raw/.66);
    const intro = step(raw/.27);
    copy.style.opacity = 1 - intro;
    copy.style.translate = '0 ' + (Math.min(raw,.27)*frame + 25*intro) + 'px';
    edge.style.opacity = 1 - step(raw/.12);
    copy.style.visibility = intro === 1 ? 'hidden' : 'visible';
    edge.style.visibility = raw > .12 ? 'hidden' : 'visible';

    // Offset normal document flow only during the hand-off. The section itself
    // stays in the document at its real position so hash links work both ways.
    const open = step((raw-.25)/.58);
    scene.style.translate = '0 ' + Math.min(0,scrollY-frame) + 'px';
    scene.style.visibility = raw <= .25 ? 'hidden' : 'visible';
    route.style.translate = '0 ' + ((p-1)*travel) + 'px';
    const spread = (1-open)*lift;
    source.style.translate = -spread + 'px';
    target.style.translate = spread + 'px';
    bridge.style.scale = (gap + spread*2) / gap + ' 1';
    bridge.style.opacity = step((raw-.6)/.22);
    source.style.opacity = target.style.opacity = open;
    const reveal = step((raw-.6)/.33);
    demoTitle.style.opacity = controls.style.opacity = reveal;
    controls.style.visibility = reveal === 0 ? 'hidden' : 'visible';
    demoTitle.style.translate = '0 ' + (reveal-1)*28 + 'px';
    controls.style.translate = '0 ' + (1-reveal)*28 + 'px';
    const turn = 1 - step((scrollY+innerHeight-shotTop) / (innerHeight*.7));
    preview.style.transform = 'rotateX(' + turn*10 + 'deg) translateY(' + turn*24 + 'px)';
    const shift = clamp((scrollY+innerHeight-setupTop)/(innerHeight+setupHeight)) - .5;
    setup.style.translate = '0 ' + shift*22 + '%';
    setup.style.rotate = (width < 681 ? 18 : -12) + 29*shift + 'deg';
  }

  function draw(now) {
    raf = 0;
    if (dirty) { layout(); dirty = false; }
    if (reduced.matches || document.hidden || scrollY > frame * 1.99) return;
    x += (px-x)*.075;
    y += (py-y)*.075;
    const tilt = (1-progress) * (fine.matches ? 1 : 0);
    float.style.transform = 'perspective(950px) rotateY(' + x*12*tilt + 'deg) rotateX(' + -y*10*tilt + 'deg)';
    bead.style.transform = 'translate(' + (tilt*15*x) + '%, ' + (tilt*20*y) + '%)';
    if (scrollY < frame*.67) {
      if (now-last >= 1000/30) { wave(now*.001); last = now; }
      raf = requestAnimationFrame(draw);
    }
  }
  function onScroll() {
    dirty = true;
    if (!raf) raf = requestAnimationFrame(draw);
  }
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    px = e.clientX / width * 2 - 1;
    py = e.clientY / frame * 2 - 1;
  }, {passive:true});
  document.documentElement.onpointerleave = () => { px = 0; py = 0; };
  window.addEventListener('scroll', onScroll, {passive:true});
  window.addEventListener('resize', resize);
  window.addEventListener('pageshow', resize);
  document.addEventListener('visibilitychange', onScroll);
  reduced.addEventListener('change', resize);
  resize();
  document.fonts.ready.then(resize);
})();
