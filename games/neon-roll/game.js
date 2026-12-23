/* Neon Roll • Gagu Games
 * Units are metres and seconds. Course coordinates are progress s and lateral offset x.
 * A banked local frame maps the racers, rails, checkpoints and camera into world space. */
'use strict';
(() => {
  const T = THREE,
    $ = (id) => document.getElementById(id),
    V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const PI = Math.PI,
    TAU = 2 * PI,
    { sin, cos, abs, max, min, exp, sqrt } = Math;
  const clamp = (n, l = 0, h = 1) => max(l, min(n, h)),
    mix = (a, b, q) => a + (b - a) * q;
  const ease = (a, b, t) => mix(a, b, 1 - exp(-t)),
    smooth = (t) => t * t * (3 - 2 * t);
  let seed = 38224;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const tracks = [
    {
      name: 'Sunset Strip',
      length: 1440,
      curve: 1,
      grade: 1,
      fog: 0x8b458f,
      sky: ['#100d51', '#4a238a', '#e63f98', '#ff9664'],
      sun: ['#fffed4', '#ffeb75', '#ff5a59', '#ff52b8'],
      left: '#07eaff',
      right: '#ff20b4',
      windows: ['#836dff', '#28e7ff', '#f336d2', '#ffa596'],
    },
    {
      name: 'Polar Circuit',
      length: 1740,
      curve: 1.17,
      grade: 1.27,
      fog: 0x477bbd,
      sky: ['#05082e', '#292692', '#117ffc', '#17ded3'],
      sun: ['#ecffff', '#9afffb', '#51abff', '#997dff'],
      left: '#36ffaa',
      right: '#56a1ff',
      windows: ['#9d86ff', '#39ffff', '#16ffcd', '#46acff'],
    },
    {
      name: 'Solar Divide',
      length: 1960,
      curve: 1.34,
      grade: 1.44,
      fog: 0xbb5055,
      sky: ['#200d46', '#7f2985', '#ff5524', '#ffbd3d'],
      sun: ['#ffffef', '#fffe8f', '#ff9707', '#fc527b'],
      left: '#ff385d',
      right: '#ffae05',
      windows: ['#fe539e', '#ffe739', '#ff521f', '#4eeaff'],
    },
  ];
  let mode = 'menu',
    trackIndex = 0,
    course = tracks[0],
    world,
    assets = [],
    portrait = false,
    W = 1,
    H = 1;
  // Software WebGL drivers have a high multisampling cost. Probe a temporary
  // context so normal hardware can keep antialiasing on the luminous rails.
  function usesSoftwareGL() {
    try {
      const test = document.createElement('canvas');
      test.width = test.height = 2;
      const gl = test.getContext('webgl2') || test.getContext('webgl');
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const software =
        info && /SwiftShader|llvmpipe|software rasterizer/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return !!software;
    } catch {
      return false;
    }
  }
  const software = usesSoftwareGL();
  let gfx;
  try {
    gfx = new T.WebGLRenderer({
      canvas: $('world'),
      antialias: !software,
      powerPreference: 'high-performance',
      alpha: false,
    });
  } catch (e) {
    $('load').textContent = 'This race needs WebGL. Turn on hardware acceleration or try another browser.';
    return;
  }
  // The city textures and the unlit materials are authored in the same display
  // colours. Avoid decoding and re-encoding every texture sample.
  T.ColorManagement.enabled = false;
  gfx.outputColorSpace = T.LinearSRGBColorSpace;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(64, 1, 0.09, 520);
  const up = V(0, 1, 0),
    axis = V(1, 0, 0),
    forward = V(0, 0, -1);
  const quad = new T.PlaneGeometry(1, 1),
    cube = new T.BoxGeometry(1, 1, 1);
  const ballShape = new T.SphereGeometry(0.88, 44, 30),
    rivalShape = new T.SphereGeometry(0.88, 24, 18);
  const N = 8,
    edge = 6.75,
    runout = 250;
  let pixelBudget = 1520000;
  function mesh(geometry, material, parent = world) {
    const m = new T.Mesh(geometry, material);
    parent.add(m);
    return m;
  }
  function keep(a) {
    assets.push(a);
    return a;
  }
  function plain(color, more = {}) {
    return keep(new T.MeshBasicMaterial({ color, ...more }));
  }
  function canvasTexture(width, height, draw, repeat = false) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const map = new T.CanvasTexture(canvas);
    if (repeat) {
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.anisotropy = software ? 1 : Math.min(4, gfx.capabilities.getMaxAnisotropy());
    }
    return map;
  }
  function gradient(ctx, x, y, X, Y, colors) {
    const g = ctx.createLinearGradient(x, y, X, Y);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function halo(ctx, x, y, r, c, a = 1) {
    ctx.save();
    ctx.globalAlpha *= a;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(0.24, c + '85');
    g.addColorStop(0.6, c + '27');
    g.addColorStop(1, c + '00');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.restore();
  }
  const glowMap = canvasTexture(100, 100, (c) => halo(c, 50, 50, 50, '#ffffff'));
  const shadowMap = canvasTexture(100, 100, (c) => {
    const fill = c.createRadialGradient(50, 50, 0, 50, 50, 50);
    fill.addColorStop(0, '#030319');
    fill.addColorStop(0.4, '#030319cc');
    fill.addColorStop(1, '#03031900');
    c.fillStyle = fill;
    c.fillRect(0, 0, 100, 100);
  });
  const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };
  function billboard(parent, color, x, y, z, a, b, opacity) {
    const sprite = new T.Sprite(keep(new T.SpriteMaterial({ map: glowMap, color, opacity, ...additive })));
    sprite.position.set(x, y, z);
    sprite.scale.set(a, b, 1);
    parent.add(sprite);
    return sprite;
  }
  function changeMode(value) {
    mode = value;
    document.body.dataset.mode = value;
    $('hud').hidden = !['go', 'count', 'pause'].includes(value);
    $('overlay').hidden = !['help', 'pause', 'finish'].includes(value);
    for (const element of [$('hud'), $('menu'), document.querySelector('nav')])
      element.inert = !$('overlay').hidden;
    if (value !== 'go' && value !== 'count') $('call').textContent = '';
    if (value === 'menu' || value === 'finish') {
      $('flash').style.opacity = $('impact').style.opacity = 0;
    }
  }

  // A painted panorama with a true world-space horizon. Only the distant sky is flat.
  function makeSky() {
    const sky = keep(
      canvasTexture(3072, 1408, (c, w, h) => {
        const x = 1536,
          y = 876,
          R = 154;
        const wash = c.createLinearGradient(0, 300, 0, 1040);
        [0, 0.37, 0.78, 1].forEach((p, i) => wash.addColorStop(p, course.sky[i]));
        c.fillStyle = wash;
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 2300; i++) {
          const X = rnd() * w,
            Y = rnd() * 844;
          c.globalAlpha = (1 - Y / 1100) * rnd();
          c.fillStyle = '#e1ecff';
          const a = 0.6 + rnd() * 2;
          c.fillRect(X, Y, a, a);
          if (i % 39 === 0) {
            c.fillRect(X - 4, Y, 10, 1);
            c.fillRect(X, Y - 4, 1, 10);
          }
        }
        c.globalAlpha = 1;
        for (let i = 0; i < 90; i++) {
          c.fillStyle = i % 2 ? '#ffd1ab1e' : '#7e259f22';
          const X = rnd() * w,
            Y = 650 + rnd() * 310;
          c.beginPath();
          c.moveTo(X, Y);
          c.lineTo(X + 100 + rnd() * 440, Y - rnd() * 16);
          c.lineTo(X + 100, Y + rnd() * 8);
          c.fill();
        }
        c.globalCompositeOperation = 'lighter';
        halo(c, x, y, R * 3.1, course.sun[2], 0.79);
        halo(c, x, y, R * 1.4, course.sun[1], 0.52);
        c.globalCompositeOperation = 'source-over';
        c.save();
        c.beginPath();
        c.arc(x, y, R, 0, TAU);
        c.clip();
        c.fillStyle = gradient(c, 0, y - R, 0, y + R, course.sun);
        c.fillRect(x - R, y - R, 2 * R, R * 0.83);
        let next = y - R * 0.17;
        for (let i = 0; i < 11; i++) {
          next += 2 + i * 1.25;
          c.fillRect(x - R, next, 2 * R, 17 - i * 0.82);
          next += 17 - i * 0.82;
        }
        c.restore();
        for (let i = 0; i < 3; i++) {
          const alpha = [0.2, 0.38, 0.6][i];
          c.fillStyle = 'rgba(47,23,102,' + alpha + ')';
          c.beginPath();
          c.moveTo(0, h);
          for (let j = 0; j < 130; j++) {
            const xp = j * 25;
            c.lineTo(
              xp,
              947 + 23 * i - abs(sin(xp * 0.011 + i)) * 74 * (1 - exp(-abs(xp - x) / 160)) - rnd() * 30,
            );
          }
          c.lineTo(w, h);
          c.fill();
        }
      }),
    );
    const mat = keep(
      new T.ShaderMaterial({
        uniforms: { sky: { value: sky } },
        depthTest: false,
        depthWrite: false,
        vertexShader: `varying vec3 ray;void main(){
      vec2 xy=position.xy*2.;
      ray=(vec4((xy+vec2(projectionMatrix[2].x,projectionMatrix[2].y))/vec2(projectionMatrix[0].x,projectionMatrix[1].y),-1.,0.)*viewMatrix).xyz;
      gl_Position=vec4(xy,1.,1.);
    }`,
        fragmentShader: `uniform sampler2D sky;varying vec3 ray;
    void main(){
      vec3 n=normalize(ray);
      vec2 uv=vec2(.50+atan(n.x,-n.z)*.34,1.-(1018.-asin(n.y)*1044.)/1408.);
      gl_FragColor=texture2D(sky,uv);
      #include <colorspace_fragment>
    }`,
      }),
    );
    const m = mesh(quad, mat);
    m.frustumCulled = false;
    m.renderOrder = -100;
  }

  // Local frame along a downhill, banked spline. A flat lead-in keeps the grid aligned.
  function center(s) {
    const v = max(0, s - 18),
      k = course.curve,
      blend = smooth(clamp(v / 58));
    const a = v * k;
    const x = (24 * sin(a * 0.019) + 12 * sin(a * 0.031 - 2.1) + 21 * sin(a * 0.009 + 1)) * blend;
    const y =
      (7 * cos(v * 0.025 + 1.2) + 3.7 * sin(v * 0.049) + 10 * sin(v * 0.012) - v * 0.017) *
      course.grade *
      blend;
    if (trackIndex === 1) return V(-x + 8 * blend * sin(v * 0.032), y + 5 * blend * sin(v * 0.027), -s);
    if (trackIndex === 2) return V(x + 14 * blend * sin(v * 0.014), y + 7 * blend * (cos(v * 0.018) - 1), -s);
    return V(x, y, -s);
  }
  function frame(s) {
    let p = center(s),
      a = center(s - 0.5),
      b = center(s + 0.5);
    // Average curvature over a longer arc than the tangent to soften bank changes.
    const bend = clamp((center(s + 9).x + center(s - 9).x - 2 * p.x) / 81, -0.034, 0.034);
    const f = b.sub(a).normalize(),
      r = V()
        .crossVectors(f, up)
        .normalize()
        .applyAxisAngle(f, bend * 12);
    const u = V().crossVectors(r, f).normalize();
    const rot = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(r, u, f.clone().negate()));
    return { p, r, u, f, rot, bend };
  }
  function at(b, x = 0, y = 0, d = 0) {
    return b.p.clone().addScaledVector(b.r, x).addScaledVector(b.u, y).addScaledVector(b.f, d);
  }
  function place(m, b, x = 0, y = 0, d = 0) {
    m.position.copy(at(b, x, y, d));
    m.quaternion.copy(b.rot);
    return m;
  }
  function roadTexture() {
    return keep(
      canvasTexture(
        1024,
        1024,
        (c, w, h) => {
          c.fillStyle = gradient(c, 0, 0, w, 0, [
            '#173079',
            '#202459',
            '#28295a',
            '#353562',
            '#252356',
            '#1e1e4e',
            '#32194c',
          ]);
          c.fillRect(0, 0, w, h);
          c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 2; i++) {
            const rgb = i ? course.right : course.left,
              x = i ? 1024 : 0;
            const ramp = c.createLinearGradient(x, 0, 512, 0);
            for (const [at, a] of [
              [0, 'a0'],
              [0.08, '65'],
              [0.27, '20'],
              [1, '00'],
            ])
              ramp.addColorStop(at, rgb + a);
            c.fillStyle = ramp;
            c.fillRect(0, 0, w, h);
          }
          c.globalCompositeOperation = 'source-over';
          for (let i = 0; i < 12000; i++) {
            const x = rnd() * 1024,
              y = rnd() * 1024;
            c.fillStyle = i % 2 ? '#ebdfff0a' : '#090c2726';
            c.fillRect(x, y, rnd() * 32 + 2, rnd() * 2 + 0.3);
          }
          for (let i = 0; i < 4; i++) {
            c.fillStyle = '#080e2db0';
            c.fillRect(0, i * 256, w, 2);
            c.fillStyle = '#909ad04a';
            c.fillRect(0, i * 256 + 3, w, 1);
          }
          for (const x of [51, 188, 375, 649, 836, 973]) {
            c.fillStyle = '#0e1232aa';
            c.fillRect(x, 0, 2, h);
            c.fillStyle = '#929bd245';
            c.fillRect(x + 2, 0, 2, h);
          }
          for (let i = 0; i < 2; i++) {
            const x = i ? 985 : 28,
              color = i ? course.right : course.left;
            c.fillStyle = color;
            c.shadowColor = color;
            c.shadowBlur = 18;
            c.fillRect(x, 0, 10, h);
            c.shadowBlur = 0;
            c.fillStyle = 'white';
            c.fillRect(x + 3, 0, 4, h);
            for (let j = 0; j < 20; j++) {
              c.save();
              c.translate(i ? 1013 : 8, j * 51.2);
              c.transform(1, 0, i ? -0.55 : 0.55, 1, 0, 0);
              c.fillStyle = j % 2 ? '#151535' : '#eae5ff';
              c.fillRect(-2, 0, 11, 48);
              c.restore();
            }
            c.fillStyle = '#d9e7ff8a';
            c.fillRect(i ? 681 : 339, 0, 4, 105);
            c.fillStyle = color;
            c.fillRect(i ? 953 : 64, 0, 4, 78);
          }
        },
        true,
      ),
    );
  }
  const chunks = [];
  function buildTrack() {
    const ground = plain('white', { map: roadTexture(), side: T.DoubleSide });
    const dark = plain('#181938', { side: T.DoubleSide });
    const sides = [course.left, course.right].map((col) => {
      const material = plain(col, { side: T.DoubleSide });
      const light = plain('#f4ffff', { side: T.DoubleSide });
      const shine = plain('white', {
        map: keep(
          canvasTexture(32, 64, (c, w, h) => {
            c.fillStyle = gradient(c, 0, 0, 0, h, [col + '00', col + 'ee', col + '00']);
            c.fillRect(0, 0, w, h);
          }),
        ),
        side: T.DoubleSide,
        ...additive,
      });
      return { material, light, shine };
    });
    // Build continuous strips with no per-frame vertex allocation.
    for (let s = -48; s < course.length + runout; s += 96) {
      const sections = Array.from({ length: 65 }, (_, i) => frame(s + i * 1.5));
      const group = new T.Group();
      world.add(group);
      chunks.push({ s, group });
      function strip(x, y, X, Y, mat) {
        const p = [],
          uv = [],
          idx = [];
        sections.forEach((b, i) => {
          p.push(...at(b, x, y).toArray(), ...at(b, X, Y).toArray());
          if (mat.transparent) uv.push(0, 0, 1, 1);
          else uv.push(0, (i * 1.5) / 18 + ((s / 18) % 1), 1, (i * 1.5) / 18 + ((s / 18) % 1));
          const j = i * 2;
          if (i) idx.push(j - 2, j - 1, j, j, j - 1, j + 1);
        });
        const geo = keep(new T.BufferGeometry());
        geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
        geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        mesh(geo, mat, group);
      }
      strip(-7.65, 0, 7.65, 0, ground);
      for (let i = 0; i < 2; i++) {
        const sign = i ? 1 : -1,
          x = 7.65 * sign,
          mat = sides[i];
        strip(x, -0.1, x, 0.72, dark);
        strip(x, 0.72, x + sign * 0.36, 0.69, mat.material);
        strip(x * 0.998, 0.32, x * 0.998, 0.58, mat.material);
        strip(x * 0.996, 0.39, x * 0.996, 0.5, mat.light);
        strip(x * 0.992, -0.28, x * 0.992, 1.28, mat.shine);
      }
    }
  }
  // Layered towers use a baked facade atlas and distance fog. Each district is one draw.
  function skyline() {
    const atlas = keep(
      canvasTexture(1024, 1024, (c, w, h) => {
        for (let i = 0; i < 8; i++) {
          const x = i * 128,
            edge = course.windows[i % 4];
          c.fillStyle = gradient(c, x, 0, x + 128, 0, ['#111133', '#181346', '#100b2c']);
          c.fillRect(x, 0, 128, h);
          for (let y = 15; y < h; y += 14) {
            const lit = rnd();
            for (let k = 7; k < 122; k += 10) {
              c.globalAlpha = lit > 0.33 && rnd() > 0.62 ? 0.44 + rnd() * 0.55 : 0.11;
              c.fillStyle = rnd() < 0.8 ? edge : '#fff0d8';
              c.fillRect(x + k, y, 6, i % 2 ? 4 : 7);
            }
          }
          c.globalAlpha = 1;
          c.shadowColor = edge;
          c.shadowBlur = 10;
          c.fillStyle = edge;
          if (i % 2 === 0) c.fillRect(x + 6, 2, 2, 520 + rnd() * 370);
          if (i % 3) c.fillRect(x + 3, 5, 122, 3);
          if (i === 2 || i === 5) {
            for (let j = 0; j < 6; j++) c.fillRect(x, 44 + 14 * j, 126, 4);
          }
          if (i === 3 || i === 7) {
            c.fillStyle = '#0b0b30';
            c.fillRect(x + 65, 12, 48, 257);
            c.fillStyle = edge;
            c.font = 'bold 42px sans-serif';
            c.textAlign = 'center';
            [...'GAGU'].forEach((v, j) => c.fillText(v, x + 89, 62 + 49 * j));
          }
          c.shadowBlur = 0;
        }
      }),
    );
    const facade = plain('white', { map: atlas, vertexColors: true, side: T.BackSide });
    for (let s = -50; s < course.length + 350; s += 120) {
      const positions = [],
        uv = [],
        color = [];
      function tower(x, y, z, width, height, depth) {
        const v = 1 - min(1, height / (width * 6)),
          a = Math.floor(rnd() * 8) / 8 + 0.002,
          b = a + 0.121;
        const corners = [
          [x - width / 2, z + depth / 2],
          [x + width / 2, z + depth / 2],
          [x + width / 2, z - depth / 2],
          [x - width / 2, z - depth / 2],
        ];
        for (let i = 0; i < 4; i++) {
          const [X, Z] = corners[i],
            [U, B] = corners[(i + 1) % 4],
            dark = i % 2 ? 0.38 : 1;
          positions.push(X, y, Z, U, y, B, U, y - height, B, X, y, Z, U, y - height, B, X, y - height, Z);
          uv.push(a, 1, b, 1, b, v, a, 1, b, v, a, v);
          for (let j = 0; j < 6; j++) color.push(dark, dark, dark);
        }
      }
      for (let j = 0; j < (software ? 3 : 5); j++)
        for (let k = 0; k < 10; k++)
          for (const sign of [-1, 1]) {
            const step = s + (k + rnd()) * 12,
              base = center(step);
            const x = sign * (max(49, abs(base.x) + 32) + j * 22 + 18 * rnd());
            const top = base.y + rnd() ** 1.6 * max(34, 27 + j * 10) - 8;
            const width = 8 + rnd() * 10;
            tower(x, top, -step, width, 125, width * 0.84);
            if (rnd() > 0.5) tower(x, top + 4, -step, width * 0.63, 5, width * 0.53);
            if (rnd() > 0.65) tower(x, top + 9, -step, 1, 12, 1);
          }
      const geometry = keep(new T.BufferGeometry());
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
      const group = mesh(geometry, facade);
      chunks.push({ s, group, city: true });
    }
  }
  // Accumulate static illuminated roadside geometry in batches.
  function structures() {
    const batches = new Map();
    function batch(col, matrix) {
      const s = 120 * Math.floor(-matrix.elements[14] / 120),
        key = s + col;
      if (!batches.has(key)) batches.set(key, { s, col, transforms: [] });
      batches.get(key).transforms.push(matrix);
    }
    function box(b, x, y, d, w, h, len, col, roll = 0) {
      const m = new T.Object3D();
      place(m, b, x, y, d);
      m.rotateZ(roll);
      m.scale.set(w, h, len);
      m.updateMatrix();
      batch(col, m.matrix);
    }
    const wall = '#131333',
      white = '#e5fcff';
    for (let s = -16; s < course.length + 150; s += 8) {
      const b = frame(s);
      for (const sign of [-1, 1]) {
        const col = sign === 1 ? course.right : course.left;
        box(b, sign * 7.91, 0.44, 0, 0.55, 1, 0.42, wall);
        box(b, sign * 7.91, 0.97, 0, 0.46, 0.13, 0.4, col);
        if (s % 32 === 0) {
          box(b, sign * 8.24, 2.45, 0, 0.27, 5.8, 0.42, wall, sign * 0.15);
          box(b, sign * 8.28, 3.15, -0.23, 0.16, 4, 0.08, col, sign * 0.15);
          box(b, sign * 7.41, 5.19, 0, 1.16, 0.25, 0.52, white, sign * 0.09);
        }
        const curve = frame(s + 16).bend;
        if (abs(curve) > 0.009 && Math.sign(curve) !== sign) {
          box(b, sign * 8.18, 1.71, 0, 0.18, 1.55, 4.6, wall);
          for (let n = -1; n <= 1; n++) {
            for (let v of [-1, 1]) {
              const m = new T.Object3D();
              place(m, b, sign * 8, 1.68 + v * 0.26, n * 1.35);
              m.rotateX(v * 0.71);
              m.scale.set(0.12, 0.8, 0.21);
              m.updateMatrix();

              batch(col, m.matrix);
            }
          }
        }
      }
    }
    function arch(s, finish = false) {
      const b = frame(s);
      const col = finish ? '#d9ff24' : course.left;
      for (const side of [-1, 1]) {
        const color = finish ? col : side < 0 ? col : course.right;
        for (const layer of [0, 1]) {
          const w = layer ? 0.16 : 0.62,
            paint = layer ? color : wall,
            D = layer ? -0.68 : 0;
          box(b, side * 8, 2.28, D, w, 5, layer ? 0.12 : 1.35, paint);
          box(b, side * 6.56, 5.91, D, w, 4.37, layer ? 0.12 : 1.35, paint, side * 0.785);
          box(b, side * 2.58, 7.4, D, 5.28, w, layer ? 0.12 : 1.35, paint);
        }
        box(b, side * 7.93, 4.2, -0.79, 0.3, 1.3, 0.1, white);
      }
      if (finish) {
        const mat = plain('#ffffff', {
          map: keep(
            canvasTexture(512, 96, (c, w, h) => {
              c.fillStyle = '#090a2d';
              c.fillRect(0, 0, w, h);
              c.font = 'italic 900 72px sans-serif';
              c.fillStyle = '#d9ff45';
              c.textAlign = 'center';
              c.fillText('FINISH', w / 2, 74);
              for (let i = 0; i < 4; i++)
                for (let j = 0; j < 4; j++)
                  if ((i + j) % 2 === 0) {
                    c.fillStyle = 'white';
                    c.fillRect(i * 24, j * 24, 24, 24);
                    c.fillRect(w - 96 + i * 24, j * 24, 24, 24);
                  }
            }),
          ),
        });
        const banner = mesh(quad, mat);
        place(banner, b, 0, 7.1, -0.8);
        banner.scale.set(10, 1.82, 1);
      }
    }
    for (let s = 44; s < course.length - 74; s += 136) {
      arch(s);
      if (s > 80) {
        arch(s + 7);
        arch(s + 14);
      }
    }
    arch(course.length, true);
    const materials = new Map();
    for (const { s, col, transforms } of batches.values()) {
      if (!materials.has(col)) materials.set(col, plain(col));
      const object = keep(new T.InstancedMesh(cube, materials.get(col), transforms.length));
      chunks.push({ s, group: object });
      transforms.forEach((matrix, i) => object.setMatrixAt(i, matrix));
      world.add(object);
    }
    const checker = plain('#ffffff', {
      map: keep(
        canvasTexture(1024, 96, (c, w, h) => {
          c.fillStyle = '#111027';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#f5fbff';
          for (let row = 0; row < 3; row++)
            for (let i = 0; i < 32; i++) if ((row + i) % 2 === 0) c.fillRect(i * 32, row * 32, 32, 32);
        }),
      ),
    });
    for (let s of [16, course.length]) {
      const flag = place(mesh(quad, checker), frame(s), 0, 0.056);
      flag.rotateX(-PI / 2);
      flag.scale.set(15, 1.55, 1);
    }
  }

  // Metallic shell shader. The reflection bands use the view-space reflected ray,
  // while the illuminated race stripes and seams rotate in object space.
  const paints = ['#00f6ff', '#ff2478', '#ffad18', '#964aff', '#20ffa4', '#ff4727', '#ffe640', '#ed68ff'];
  function spherePaint(tint, index) {
    return keep(
      new T.ShaderMaterial({
        uniforms: { tint: { value: new T.Color(tint) }, number: { value: index } },
        vertexShader: `varying vec3 n,local,eye;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      eye=-v.xyz;n=normalMatrix*normal;local=normal;
      gl_Position=projectionMatrix*v;
    }`,
        fragmentShader: `varying vec3 n,local,eye;
    uniform vec3 tint;uniform float number;
    float band(float p,float width,float feather){return 1.-smoothstep(width,width+feather,abs(p));}
    void main(){
      vec3 N=normalize(n),V=normalize(eye),P=normalize(local);
      vec3 R=reflect(-V,N);
      float f=clamp(1.-dot(V,N),0.,1.);
      float a=atan(P.z,P.y);
      float x=abs(P.x+.038*sin(a*3.));
      float angle=atan(R.x,R.z);
      vec3 violet=vec3(.185,.11,.39);
      vec3 col=mix(vec3(.032,.025,.105),tint*.31,smoothstep(-.25,.9,R.y));
      col+=violet*band(R.y-.25,.08,.34);
      col+=vec3(.93,.18,.44)*band(R.y-.09,.014,.19)*(.65-.28*sin(angle*8.));
      float towers=step(.06,R.y)*step(R.y,.17+.15*sin(floor(angle*12.)*26.));
      col*=1.-towers*.68;
      col+=vec3(1.,.52,.17)*towers*.53*step(.56,sin(87.*angle))*step(.56,sin(100.*R.y));
      col+=tint*band(R.y+.46,.018,.17)*.54;
      col+=vec3(.69,.35,.98)*band(R.y+.82,.018,.06);
      col+=tint*.23*max(0.,-R.y);
      float gap=band(x-.335,.125,.012);
      col*=1.-gap*.67;
      float stripe=band(x-.33,.072,.009)+band(x-.48,.011,.006);
      float pulse=.6+.4*step(.0,sin(14.*a));
      col+=tint*band(x-.33,.198,.15)*.29;
      col+=tint*stripe*1.04;
      col+=tint*band(x-.33,.034,.039)*.75;
      col+=vec3(.84,1.,1.)*band(x-.328,.024,.019)*.84;
      col+=tint*band(x-.18,.014,.008)*pulse;
      col+=tint*band(x-.815,.022,.014)*1.3;
      col+=tint*band(x-.904,.014,.01);
      float hub=length(vec2(P.y,P.z));
      col+=tint*(band(hub-.24,.019,.008)+band(hub,.088,.02));
      float seam=abs(fract(a*1.90986)-.5);
      col*=1.-.55*band(seam,.01,.01)*(1.-stripe);
      col+=tint*.52*band(seam-.026,.004,.008)*step(.54,x);
      float highlight=max(dot(R,normalize(vec3(-.64,.72,.32))),0.);
      col+=vec3(1.,.96,1.)*(pow(highlight,13.)*.43+pow(highlight,150.)*1.56);
      col+=vec3(.92,.87,1.)*band(R.y-.73,.02,.045)*smoothstep(-.45,.85,R.x);
      col+=vec3(1.,.08,.53)*pow(max(0.,N.x),5.)*1.6;
      col+=vec3(.05,.85,1.)*pow(max(0.,-N.x),5.);
      col+=tint*pow(f,2.)*1.55+vec3(1.)*pow(f,6.);
      if(number>.1)col+=tint*(.15+.35*max(0.,N.z));
      gl_FragColor=vec4(col,1.);
    }`,
      }),
    );
  }
  function racer(i) {
    const color = paints[i],
      meshBall = mesh(i ? rivalShape : ballShape, spherePaint(color, i));
    const shadow = mesh(quad, plain('#ffffff', { transparent: true, map: shadowMap, depthWrite: false }));
    const light = mesh(quad, plain(color, { map: glowMap, ...additive }));
    const glow = billboard(world, color, 0, 0, 0, 3.1, 3.1, 0.33);
    const trail = mesh(
      quad,
      plain('white', {
        map: keep(
          canvasTexture(128, 128, (c, w, h) => {
            const grad = c.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, color);
            grad.addColorStop(1, color + '00');
            c.fillStyle = grad;
            c.fillRect(0, 0, w, h);
            c.globalCompositeOperation = 'destination-in';
            c.fillStyle = gradient(c, 0, 0, w, 0, [
              '#ffffff00',
              '#ffffff55',
              '#ffffffaa',
              '#ffffff55',
              '#ffffff00',
            ]);
            c.fillRect(0, 0, w, h);
          }),
        ),
        ...additive,
      }),
    );
    return { i, meshBall, shadow, light, glow, trail };
  }
  let racers = [],
    player;
  function displayRacer(a, menu) {
    const behind = player.s - a.s;
    const shown = menu || (behind > -145 && behind < 3.8);
    const { shadow, light, glow, meshBall, trail } = a;
    shadow.visible = light.visible = meshBall.visible = glow.visible = trail.visible = shown;
    if (!shown) return;
    const b = frame(a.s);
    const co = at(b, a.x, 0.89 + a.h);
    meshBall.position.copy(co);
    meshBall.quaternion.copy(b.rot).multiply(a.spin);
    const size = menu ? 1 : 1 - smooth(clamp((behind - 1.2) / 2.6));
    meshBall.scale.setScalar(size);
    glow.material.opacity = 0.33 * size;
    glow.position.copy(co).addScaledVector(b.f, 0.18);
    place(shadow, b, a.x, 0.035);
    shadow.rotateX(-PI / 2);
    shadow.scale.set(3, 3.9, 1);
    shadow.material.opacity = size / (1 + a.h);
    place(light, b, a.x, 0.053);
    light.rotateX(-PI / 2);
    light.scale.set(3.7, 4.3, 1);
    light.material.opacity = (size * (a.boost ? 0.95 : 0.55)) / (1 + a.h);
    const L = menu ? 6 : a.boost ? 8 : clamp(a.v / 8, 1, 4);
    place(trail, b, a.x, 0.09 + a.h, -L / 2);
    trail.rotateX(-PI / 2);
    trail.scale.set(2, L, 1);
    trail.material.opacity = size * (a.boost ? 0.85 : 0.38);
  }
  const objects = [];
  const ringShape = new T.TorusGeometry(0.82, 0.109, 8, 30),
    coreShape = new T.TorusGeometry(0.82, 0.052, 8, 30);
  function items() {
    const orange = plain('#ff9b10'),
      gold = plain('#fffdb3');
    const pad = plain('white', {
      map: keep(
        canvasTexture(256, 384, (c, w, h) => {
          c.fillStyle = '#0160a4';
          c.fillRect(0, 0, w, h);
          c.fillStyle = '#0ff';
          c.fillRect(0, 0, 7, h);
          c.fillRect(w - 7, 0, 7, h);
          c.shadowColor = '#00edff';
          c.shadowBlur = 26;
          for (let i = 0; i < 3; i++) {
            const y = i * 116 + 21;
            c.fillStyle = 'white';
            c.beginPath();
            c.moveTo(19, y + 65);
            c.lineTo(128, y);
            c.lineTo(237, y + 65);
            c.lineTo(237, y + 103);
            c.lineTo(128, y + 39);
            c.lineTo(19, y + 103);
            c.fill();
          }
        }),
      ),
    });
    const warning = plain('white', {
      map: keep(
        canvasTexture(512, 128, (c, w, h) => {
          c.fillStyle = '#441334';
          c.fillRect(0, 0, w, h);
          c.shadowColor = '#ff1400';
          c.shadowBlur = 15;
          for (let i = -1; i <= 9; i++) {
            c.fillStyle = '#ff4416';
            c.beginPath();
            c.moveTo(i * 64, h);
            c.lineTo(i * 64 + 60, 0);
            c.lineTo(i * 64 + 93, 0);
            c.lineTo(i * 64 + 33, h);
            c.fill();
          }
          c.fillStyle = '#fff496';
          c.fillRect(0, 0, w, 10);
          c.fillRect(0, h - 10, w, 10);
        }),
      ),
    });
    function add(type, s, x) {
      const b = frame(s),
        group = new T.Group();
      world.add(group);
      place(group, b, x, 0);
      const item = { type, s, x, group, touched: 0 };
      objects.push(item);
      if (type === 'ring') {
        mesh(ringShape, orange, group).position.y = 1.27;
        mesh(coreShape, gold, group).position.set(0, 1.27, 0.08);
        billboard(group, '#ffae11', 0, 1.27, 0, 3.85, 3.85, 0.68);
      } else if (type === 'pad') {
        // Lay the pad over the bank, including at crests.
        const shape = keep(new T.PlaneGeometry(3.9, 6.8, 1, 6));
        const vertex = shape.attributes.position;
        const inv = b.rot.clone().invert();
        for (let i = 0; i < vertex.count; i++) {
          const local = at(frame(s + vertex.getY(i)), x + vertex.getX(i), 0.067)
            .sub(group.position)
            .applyQuaternion(inv);
          vertex.setXYZ(i, local.x, local.y, local.z);
        }
        mesh(shape, pad, group);
        billboard(group, '#00faff', 0, 0.2, 0, 6, 1.9, 0.85);
      } else {
        const m = mesh(cube, warning, group);
        m.scale.set(4.45, 1.16, 1.1);
        m.position.y = 0.58;
        billboard(group, '#ff2211', 0, 0.85, 0.6, 7, 3, 0.94);
      }
    }
    const lanes = [-4.7, 0, 4.7];
    let last = 1;
    for (let s = 60; s < course.length - 35; s += 62 - trackIndex * 5) {
      let lane = (last + 1 + Math.floor(rnd() * 2)) % 3;
      if (s === 60) lane = 1;
      last = lane;
      const block = (lane + 1 + Math.floor(rnd() * 2)) % 3;
      if (s > 65) {
        add('wall', s + 6, lanes[block]);
        if (rnd() < 0.33 + trackIndex * 0.14) add('wall', s + 6, lanes[3 - lane - block]);
      }
      if (rnd() < 0.53 || s === 60) add('pad', s + 6, lanes[lane]);
      else for (let n = 0; n < 3; n++) add('ring', s + n * 7, lanes[lane]);
      if (s + 33 < course.length - 12) add('ring', s + 32, lanes[(lane + 1) % 3]);
    }
  }
  function clearWorld() {
    if (world) scene.remove(world);
    for (const a of assets) a.dispose();
    assets = [];
    objects.length = chunks.length = 0;
  }
  function createCourse(idx) {
    clearWorld();
    trackIndex = (idx + tracks.length) % tracks.length;
    course = tracks[trackIndex];
    seed = 243131 + trackIndex * 3266;
    world = new T.Group();
    scene.add(world);
    scene.fog = new T.FogExp2(course.fog, 0.0085);
    makeSky();
    skyline();
    buildTrack();
    structures();
    // Keep obstacles and starting AI identical at every graphics quality.
    seed = 78901 + trackIndex * 293;
    items();
    objects.sort((a, b) => a.s - b.s);
    racers = Array.from({ length: N }, (_, i) => racer(i));
    player = racers[0];
    $('number').textContent = 'Circuit 0' + (trackIndex + 1) + ' / 03';
    $('courseName').textContent = course.name;
    grid();
  }
  const menuPositions = [
    [0, 0],
    [5.6, 3.16],
    [6, -2.1],
    [1.6, 8.3],
    [-4.8, 14],
    [3, 20],
    [-1.8, 22],
    [0.3, 31],
  ];
  function grid() {
    for (const a of racers) {
      const i = a.i;
      Object.assign(a, {
        s: i === 0 ? 0 : 3 * Math.ceil(i / 2),
        x: i === 0 ? 0 : i === 7 ? 0 : (i % 2 ? 1 : -1) * 3.7,
        h: 0,
        vy: 0,
        v: 0,
        vx: 0,
        boost: 0,
        cool: 0,
        stun: 0,
        spin: new T.Quaternion(),
        finished: 0,
        lane: 0,
        think: 0,
        goal: 0,
        cruise: 29.3 + i * 0.51 + trackIndex * 0.39,
      });
      if (mode === 'menu' || mode === 'help') {
        [a.x, a.s] = menuPositions[i];
        a.spin.setFromAxisAngle(forward, 0.43);
      }
    }
    for (const item of objects) item.touched = 0;
  }
  let camBank = 0,
    fov = 62,
    shake = 0,
    viewTime = 0;
  function resize() {
    W = innerWidth;
    H = innerHeight;
    portrait = H >= W;
    const budget = mode === 'menu' || mode === 'help' ? 1520000 : pixelBudget;
    gfx.setPixelRatio(min(1.8, devicePixelRatio, 1512 / max(W, H), sqrt(budget / (W * H))));
    gfx.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  function showWorld(dt) {
    const menu = mode === 'menu' || mode === 'help';
    const speed = player.v;
    const b = frame(player.s);
    camera.clearViewOffset();
    if (menu) {
      const far = portrait ? 6.45 : 4.32;
      camera.position.set(0, portrait ? 2.08 : 2.4, far);
      camera.rotation.set(-0.108, 0, portrait ? 0 : -0.045, 'YXZ');
      camera.fov = portrait ? 63 : 56;
      camera.setViewOffset(W, H, portrait ? 0 : -W * 0.183, portrait ? 0 : -H * 0.018, W, H);
      player.spin.setFromEuler(new T.Euler(viewTime * 0.14, 0, -0.52));
    } else {
      const aimFov = portrait ? 79 : 64;
      camera.up.copy(up);
      fov = ease(fov, aimFov + clamp(speed / 36) * 5 + (player.boost > 0 ? 8 : 0), dt * 4);
      camera.fov = fov;
      const far = portrait ? 9.7 : 8.65;
      const lift = portrait ? 5.12 : 4.25;
      const pos = at(b, player.x * (portrait ? 0.88 : 0.68), lift + player.h * 0.54, -far);
      const ahead = frame(player.s + 12);
      const look = at(b, player.x * 0.68, 0.86 + player.h * 0.24, 12).lerp(
        at(ahead, player.x * 0.68, 0.86 + player.h * 0.24),
        0.45,
      );
      camera.position.copy(pos);
      camera.position.y += shake * 0.12 * sin(viewTime * 93);
      camera.up.copy(up).lerp(b.u, 0.46).normalize();
      camera.lookAt(look);
      camBank = ease(camBank, -player.vx * 0.004, dt * 4);
      camera.rotateZ(camBank + shake * sin(viewTime * 67) * 0.013);
    }
    camera.updateProjectionMatrix();
    for (const chunk of chunks)
      chunk.group.visible = chunk.s > player.s - 156 && chunk.s < player.s + (chunk.city ? 310 : 230);
    for (const obj of objects) {
      const ahead = obj.s - player.s;
      obj.group.visible = ahead > -12 && ahead < 180 && !(obj.type === 'ring' && obj.touched & 1);
    }
    for (const racer of racers) displayRacer(racer, menu);
    speedLines.visible = !menu && speed > 37.8;
    if (speedLines.visible) {
      speedLines.position.copy(camera.position);
      speedLines.quaternion.copy(camera.quaternion);
      const points = speedLines.geometry.attributes.position;
      for (let i = 0; i < points.count; i += 2) {
        const z = -15 + ((i * 1.431 + viewTime * 22) % 13.5);
        const angle = i * 1.945,
          x = cos(angle) * 7,
          y = sin(angle) * 4;
        points.setXYZ(i, x, y, z);
        points.setXYZ(i + 1, x, y, z + 2.5);
      }
      points.needsUpdate = true;
      speedLines.material.opacity = 0.39 * clamp((speed - 37.8) / 12);
    }
    gfx.render(scene, camera);
  }

  // During a boost, brief streaks pass either side of the chase camera.
  const streakShape = new T.BufferGeometry();
  streakShape.setAttribute(
    'position',
    new T.BufferAttribute(new Float32Array(3 * 2 * 54), 3).setUsage(T.DynamicDrawUsage),
  );
  const streakColors = [];
  for (let i = 0; i < 54; i++) streakColors.push(0.02, 0.03, 0.08, 0.55, 0.9, 1);
  streakShape.setAttribute('color', new T.Float32BufferAttribute(streakColors, 3));
  const speedLines = new T.LineSegments(
    streakShape,
    new T.LineBasicMaterial({ vertexColors: true, ...additive }),
  );
  speedLines.frustumCulled = false;
  scene.add(speedLines);

  // Sound is generated locally. The wind and low rolling tone follow the ball's velocity.
  function readValue(key, fallback = 0) {
    try {
      return Number(localStorage.getItem('gagu.roll.' + key)) || fallback;
    } catch {
      return fallback;
    }
  }
  function saveValue(key, value) {
    try {
      localStorage.setItem('gagu.roll.' + key, value);
    } catch {}
  }
  let ctx,
    master,
    hum,
    rumble,
    wind,
    windFilter,
    muted = !!readValue('mute');
  function audio() {
    if (muted) return;
    if (!ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      ctx = new Audio();
      master = ctx.createGain();
      master.gain.value = 0.46;
      master.connect(ctx.destination);
      hum = ctx.createOscillator();
      rumble = ctx.createGain();
      rumble.gain.value = 0;
      hum.type = 'triangle';
      hum.connect(rumble).connect(master);
      hum.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate),
        samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      wind = ctx.createGain();
      wind.gain.value = 0;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      noise.connect(windFilter).connect(wind).connect(master);
      noise.start();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  function tone(f, to, seconds, volume = 0.17, type = 'sine', delay = 0) {
    if (muted || !ctx) return;
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }
  function motionSound() {
    if (!ctx) return;
    const v = mode === 'go' ? player.v / 50 : 0,
      t = ctx.currentTime;
    hum.frequency.setTargetAtTime(42 + v * 81, t, 0.08);
    rumble.gain.setTargetAtTime(v * 0.092, t, 0.075);
    windFilter.frequency.setTargetAtTime(380 + v * v * 1460, t, 0.08);
    wind.gain.setTargetAtTime(v * v * 0.35, t, 0.09);
  }
  function soundButton() {
    $('mute')
      .querySelector('use')
      .setAttribute('href', muted ? '#i-muted' : '#i-sound');
    $('mute').setAttribute('aria-label', ($('mute').title = muted ? 'Enable sound' : 'Mute sound'));
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.46, ctx.currentTime, 0.012);
  }

  // A reusable cloud of sparks. They fall in world coordinates after leaving the ball.
  const sparks = new T.InstancedMesh(cube, new T.MeshBasicMaterial(), 88),
    bits = [];
  const dummy = new T.Object3D();
  sparks.frustumCulled = false;
  sparks.count = 0;
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(sparks);
  function burst(color, n, power = 1) {
    const b = frame(player.s),
      from = at(b, player.x, player.h + 0.62);
    for (let i = 0; i < n; i++) {
      const v = V((Math.random() - 0.5) * 15, Math.random() * 9 - 2, Math.random() * 8 - 2).multiplyScalar(
        power,
      );
      v.addScaledVector(b.f, player.v * (0.5 + Math.random() * 0.38));
      bits.push({
        p: from.clone(),
        v,
        c: new T.Color(i % 4 ? color : '#ffffff'),
        life: 0.22 + Math.random() * 0.42,
        angle: Math.random() * TAU,
      });
    }
    if (bits.length > 88) bits.splice(0, bits.length - 88);
  }
  function advanceSparks(dt) {
    let visible = 0;
    for (let i = bits.length - 1; i >= 0; i--) {
      const p = bits[i];
      p.life -= dt;
      if (p.life <= 0) {
        bits.splice(i, 1);
        continue;
      }
      p.v.y -= 19 * dt;
      p.p.addScaledVector(p.v, dt);
      dummy.position.copy(p.p);
      dummy.rotation.set(p.angle, p.life * 8, 2 * p.angle);
      dummy.scale.set(0.07, 0.09, 0.26).multiplyScalar(min(1, p.life * 6));
      dummy.updateMatrix();
      sparks.setMatrixAt(visible, dummy.matrix);
      sparks.setColorAt(visible++, p.c);
    }
    sparks.count = bits.length;

    if (bits.length) {
      sparks.instanceMatrix.needsUpdate = true;
      sparks.instanceColor.needsUpdate = true;
    }
  }

  // Race simulation. Steering acts on velocity so a quick tap and a long bend feel different.
  const keys = new Set(),
    buttons = new Map(),
    roll = new T.Quaternion(),
    rollSide = V(0, 0, 1);
  const held = (cmd) => keys.has(cmd) || (buttons.size !== 0 && [...buttons.values()].includes(cmd));
  let elapsed = 0,
    count = 0,
    charge = 0,
    rings = 0,
    combo = 0,
    comboLife = 0,
    boosting = false;
  let caption = 0,
    hit = 0,
    jumpRequest = 0,
    manualCooldown = 0;
  function announce(text, life = 0.69, big = false) {
    $('call').textContent = text;
    $('call').classList.toggle('big', big);
    caption = life;
  }
  function clearInput() {
    keys.clear();
    buttons.clear();
    jumpRequest = 0;
    document.querySelectorAll('.held').forEach((b) => b.classList.remove('held'));
  }
  function rank() {
    return (
      1 +
      racers.filter(
        (a) => a !== player && (a.finished ? !player.finished || a.finished < player.finished : a.s > player.s),
      ).length
    );
  }
  function clock(t) {
    const ms = Math.floor(t * 100 + 0.0001);
    return (
      Math.floor(ms / 6000) +
      ':' +
      String(Math.floor(ms / 100) % 60).padStart(2, '0') +
      '.' +
      String(ms % 100).padStart(2, '0')
    );
  }
  function hud() {
    $('pos').textContent = rank();
    $('kmh').textContent = Math.round(player.v * 3.6);
    $('time').textContent = clock(elapsed);
    $('dist').style.transform = 'scaleX(' + clamp(player.s / course.length) + ')';
    $('charge').style.clipPath = 'inset(0 ' + (1 - charge) * 100 + '% 0 0)';
    $('rings').textContent = rings;
    $('impact').style.opacity = hit;
    $('flash').style.opacity = player.boost ? 1 : 0;
  }
  function jump(a) {
    if (a.h > 0 || a.vy > 0 || a.stun > 0.14) return;
    a.vy = 11.6;
    if (!a.i) {
      jumpRequest = 0;
      tone(230, 760, 0.28, 0.16, 'triangle');
      burst('#65fbff', 7, 0.6);
    }
  }
  function turbo(a, seconds) {
    if (a === player && a.boost <= 0) {
      tone(86, 570, 0.58, 0.23, 'triangle');
      tone(140, 1080, 0.46, 0.1, 'sine');
      burst('#3bfcff', 15, 1.3);
      shake = 0.36;
    }
    a.boost = max(a.boost, seconds);
  }
  function drivePlayer(dt) {
    jumpRequest = max(0, jumpRequest - dt);
    if (jumpRequest > 0) jump(player);
    manualCooldown = max(0, manualCooldown - dt);
    if (
      held('boost') &&
      (boosting || charge >= 0.08) &&
      charge > 0.001 &&
      manualCooldown <= 0 &&
      !player.stun
    ) {
      boosting = true;
      turbo(player, 0.09);
      charge = max(0, charge - 0.28 * dt);
      if (!charge) {
        boosting = false;
        manualCooldown = 0.8;
      }
    } else {
      boosting = false;
      charge = min(1, charge + 0.011 * dt);
    }
  }
  function pilot(a, dt) {
    a.think -= dt;
    if (a.think <= 0) {
      a.think = 0.15 + rnd() * 0.13;
      const range = 27 + a.i * 1.3;
      const next = objects.find((o) => o.s > a.s + 3 && o.s < a.s + range && o.type !== 'wall');
      if (next && a.goal !== next.s) {
        a.goal = next.s;
        const target = next.type === 'pad' || objects.some((o) => o.type === 'wall' && abs(o.s - next.s) < 8);
        if (rnd() < (target ? 0.54 + a.i * 0.046 : 0.25)) a.lane = next.x + (rnd() - 0.5) * 1.5;
      } else if (!next && rnd() < 0.045) a.lane = (rnd() - 0.5) * 10;
      if (
        a.h === 0 &&
        objects.some(
          (o) => o.type === 'wall' && abs(o.x - a.x) < 2.85 && o.s - a.s > a.v * 0.23 && o.s - a.s < a.v * 0.44,
        ) &&
        rnd() < 0.18 + a.i * 0.046
      )
        jump(a);
      if (a.cool <= 0 && a.s > 32) {
        turbo(a, 0.78 + rnd() * 0.52);
        a.cool = 6 + rnd() * 6;
      }
    }
    return clamp((a.lane - a.x - a.vx * 0.086) * 0.36, -1, 1);
  }
  function collect(a) {
    for (const obj of objects) {
      const ahead = obj.s - a.s,
        mask = 1 << a.i;
      if (ahead > 4) break;
      if (ahead < -4 || obj.touched & mask) continue;
      const dx = abs(a.x - obj.x),
        d = abs(ahead);
      if (obj.type === 'pad') {
        if (dx > 2.08 || d > 3.4 || a.h > 0.28) continue;
        turbo(a, 1.28);
        if (!a.i) announce('BOOST', 0.5);
      } else if (obj.type === 'ring') {
        if (dx > 1.44 || d > 1.06 || a.h > 1.96) continue;
        if (!a.i) {
          rings++;
          charge = min(1, charge + 0.2);
          combo = comboLife > 0 ? min(5, combo + 1) : 1;
          comboLife = 1.12;
          const freq = 680 * 2 ** (combo / 6);
          tone(freq, freq * 1.08, 0.18, 0.19);
          tone(freq * 1.5, freq * 1.5, 0.19, 0.132, 'sine', 0.065);
          burst('#ffc42a', 11);
        } else a.cool -= 0.55;
      } else {
        if (dx > 2.83 || d > 1.26) continue;
        if (a.h < 1.13 && !a.stun) {
          a.v *= 0.49;
          a.vx *= 0.44;
          a.boost = 0;
          a.stun = 0.32;
          if (!a.i) {
            hit = 1;
            shake = 1;
            burst('#ff591d', 26, 1.45);
            tone(152, 34, 0.43, 0.42, 'sawtooth');
            announce('BARRIER', 0.52);
          }
        }
      }
      obj.touched |= mask;
    }
  }
  function simulateBall(a, dt) {
    a.boost = max(0, a.boost - dt);
    a.stun = max(0, a.stun - dt);
    a.cool -= dt;
    const input = a.i ? pilot(a, dt) : Number(held('right')) - Number(held('left'));
    // Approximate arc length so a tight bend doesn't accelerate the race.
    const slope = center(a.s + 0.5).sub(center(a.s - 0.5)),
      scale = slope.length();
    const top = (a.i ? a.cruise : 34.8) + (a.boost ? 15.8 : 0) - (slope.y / scale) * 7;
    const accel = a.boost ? 3.6 : a.v < 21 ? 1.26 : 1.42;
    a.v = ease(a.v, a.stun ? a.v : top, dt * accel);
    a.vx = ease(a.vx, input * (a.i ? 11.3 : 14.4), dt * (a.h ? 6.6 : 10));
    const dx = a.vx * dt,
      ds = (a.v * dt) / scale;
    a.x += dx;
    a.s += ds;
    a.spin.premultiply(roll.setFromAxisAngle(axis, (-a.v * dt) / 0.88));
    if (abs(dx) > 0.0001) a.spin.premultiply(roll.setFromAxisAngle(rollSide, -dx / 0.88));
    if (abs(a.x) > edge) {
      a.x = clamp(a.x, -edge, edge);
      if (abs(a.vx) > 5) {
        a.v *= 0.94;
        if (!a.i) {
          shake = 0.46;
          tone(113, 50, 0.15, 0.23, 'triangle');
          burst('#fb84ff', 9);
        }
      }
      a.vx *= -0.32;
    }
    if (a.h > 0 || a.vy > 0) {
      a.vy -= 27.5 * dt;
      a.h += a.vy * dt;
      if (a.h <= 0) {
        a.h = a.vy = 0;
        if (!a.i) {
          shake = max(shake, 0.31);
          tone(90, 44, 0.18, 0.27, 'triangle');
          burst('#a3eaff', 6, 0.6);
        }
      }
    }
    if (a.finished) return;
    collect(a);
    if (a.s >= course.length) a.finished = elapsed - (dt * (a.s - course.length)) / max(0.00001, ds);
  }
  // Contact forces separate the racers, with a sideways nudge to allow overtaking.
  function contact() {
    for (let i = 0; i < N - 1; i++)
      for (let j = i + 1; j < N; j++) {
        const a = racers[i],
          b = racers[j];
        const ds = b.s - a.s,
          dx = b.x - a.x,
          dh = b.h - a.h;
        if (abs(ds) > 1.76 || a.finished || b.finished) continue;
        const d = sqrt(ds * ds + dx * dx + dh * dh);
        if (d >= 1.76) continue;
        const dir = dx < 0 ? -1 : 1;
        const push = min(0.26, (1.76 - d) * 0.56);
        a.x = clamp(a.x - dir * push, -edge, edge);
        b.x = clamp(b.x + dir * push, -edge, edge);
        if (a.i) a.lane = clamp(a.lane - dir * push * 1.5, -6, 6);
        b.lane = clamp(b.lane + dir * push * 1.5, -6, 6);
        if ((a.vx - b.vx) * dir > 0) {
          const impulse = (a.vx - b.vx) * 0.46;
          a.vx -= impulse;
          b.vx += impulse;
        }
      }
  }

  let previous = 'go',
    lastTime = 0,
    remainder = 0,
    dirty = true;
  function dialog(kicker, title, content, primary, secondary = '') {
    $('eyebrow').textContent = kicker;
    $('headline').textContent = title;
    $('details').innerHTML = content;
    $('action').textContent = primary;
    $('secondary').hidden = !secondary;
    $('secondary').textContent = secondary;
    $('action').focus({ preventScroll: true });
  }
  function rules() {
    changeMode('help');
    const touch = getComputedStyle($('touch')).display !== 'none';
    dialog(
      'Neon Roll',
      'How to race',
      '<p>Your cyan ball accelerates on its own. Beat seven rivals to the finish.</p>' +
        (touch
          ? '<p>Hold <b>‹</b> or <b>›</b> to steer. Tap <b>↑</b> to jump over orange barriers. Hold <b>⚡</b> for a boost.</p>'
          : '<p>Steer with <b>A / D</b> or <b>← / →</b>. Press <b>Space</b> to jump over orange barriers. Hold <b>Shift</b> to boost.</p>') +
        '<p>Grab <b>gold rings</b> for energy and ride the blue arrows for a free boost.</p>',
      'Got it',
    );
  }
  function menu() {
    clearInput();
    changeMode('menu');
    resize();
    grid();
    motionSound();
    bits.length = 0;
    sparks.count = 0;
    shake = 0;
    dirty = true;
    viewTime = 0;
    document.activeElement?.blur();
  }
  function selectCourse(dir) {
    if (mode !== 'menu') return;
    audio();
    tone(426, 680, 0.14, 0.145, 'triangle');
    createCourse(trackIndex + dir);
    dirty = true;
  }
  function start() {
    audio();
    clearInput();
    changeMode('count');
    resize();
    grid();
    document.activeElement?.blur();
    bits.length = 0;
    sparks.count = 0;
    elapsed = 0;
    count = 3;
    charge = 0.6;
    rings = combo = comboLife = 0;
    boosting = false;
    shake = hit = camBank = manualCooldown = 0;
    fov = portrait ? 79 : 64;
    announce('3', 1, true);
    tone(494, 494, 0.25, 0.21);
    hud();
    lastTime = performance.now();
    remainder = 0;
    dirty = true;
  }
  function pause() {
    if (mode !== 'count' && mode !== 'go') return;
    previous = mode;
    clearInput();
    changeMode('pause');
    motionSound();
    dialog(
      course.name,
      'Paused',
      '<p>' + clock(elapsed) + ' &nbsp; · &nbsp; Position ' + rank() + ' / 8</p>',
      'Resume',
      'Exit to menu',
    );
  }
  function resume() {
    changeMode(previous);
    audio();
    document.activeElement.blur();
    if (mode === 'count') announce(Math.ceil(count), 1, true);
    lastTime = performance.now();
    remainder = 0;
    dirty = true;
  }
  function finish() {
    clearInput();
    hud();
    const place = rank(),
      time = player.finished;
    const recordKey = 'time.' + trackIndex,
      old = readValue(recordKey),
      best = old ? min(old, time) : time;
    const points = Math.round(1250 * (N + 1 - place) + rings * 125 + max(0, (course.length / 26 - time) * 220));
    saveValue(recordKey, best);
    if (parent !== window && location.origin !== 'null') {
      parent.postMessage({ type: 'gagu:score', score: points }, location.origin);
    }
    changeMode('finish');
    motionSound();
    $('impact').style.opacity = $('flash').style.opacity = 0;
    [523, 659, 784, 1046].forEach((freq, i) => tone(freq, freq, 0.56, 0.24, 'triangle', i * 0.105));
    const row = (k, v) => '<div class="row">' + k + '<span>' + v + '</span></div>';
    const suffix = ['', 'st', 'nd', 'rd'][place] || 'th';
    dialog(
      course.name,
      place + suffix + ' place',
      row('Race time', clock(time)) +
        row(time < old || !old ? 'New best time' : 'Best time', clock(best)) +
        row('Rings collected', rings) +
        row('Score', '<b>' + points.toLocaleString() + '</b>'),
      'Race again',
      'Change circuit',
    );
    dirty = true;
  }
  function tick(dt) {
    if (mode === 'count') {
      const n = Math.ceil(count);
      count -= dt;
      if (count <= 0) {
        changeMode('go');
        if (software) {
          pixelBudget = 143000;
          resize();
        }
        announce('GO!', 0.58, true);
        tone(988, 988, 0.48, 0.24);
      } else if (Math.ceil(count) !== n) {
        announce(Math.ceil(count), 1, true);
        tone(494, 494, 0.25, 0.21);
      }
      return;
    }
    elapsed += dt;
    caption -= dt;
    comboLife -= dt;
    if (caption <= 0 && $('call').textContent) $('call').textContent = '';
    shake = max(0, shake - 2.4 * dt);
    hit = max(0, hit - dt * 2.7);
    drivePlayer(dt);
    for (const a of racers) simulateBall(a, dt);
    contact();
    if (player.finished) finish();
  }

  // Input is shared between physical keys and independent touch pointers.
  const bindings = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    Space: 'jump',
    KeyW: 'jump',
    ArrowUp: 'jump',
    ShiftLeft: 'boost',
    ShiftRight: 'boost',
    KeyE: 'boost',
  };
  for (const button of document.querySelectorAll('[data-btn]')) {
    const cmd = button.dataset.btn;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      buttons.set(event.pointerId, cmd);
      button.classList.add('held');
      if (cmd === 'jump') jumpRequest = 0.15;
    });
    function release(event) {
      buttons.delete(event.pointerId);
      if (!held(cmd)) button.classList.remove('held');
    }
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
      button.addEventListener(name, release);
  }
  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.code,
      cmd = bindings[key];
    if (key === 'Escape' || key === 'KeyP') {
      if (event.repeat) return;
      if (mode === 'pause') resume();
      else if (mode === 'count' || mode === 'go') pause();
      else if (mode === 'help' || mode === 'finish') menu();
      else if (key === 'Escape' && parent !== window && location.origin !== 'null')
        parent.postMessage({ type: 'gagu:exit' }, location.origin);
      return;
    }
    if (key === 'KeyM' && !event.repeat) {
      $('mute').click();
      return;
    }
    if (mode === 'menu') {
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        event.preventDefault();
        if (!event.repeat) selectCourse(key === 'ArrowLeft' ? -1 : 1);
      } else if (key === 'Enter' && event.target.tagName !== 'BUTTON' && !event.repeat) start();
      return;
    }
    if (!cmd || !['go', 'count'].includes(mode)) return;
    event.preventDefault();
    keys.add(cmd);
    if (cmd === 'jump' && !event.repeat) jumpRequest = 0.16;
  });
  window.addEventListener('keyup', (event) => keys.delete(bindings[event.code]));
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
  });
  $('leftCourse').onclick = () => selectCourse(-1);
  $('rightCourse').onclick = () => selectCourse(1);
  $('help').onclick = rules;
  $('race').onclick = start;
  $('pause').onclick = pause;
  $('action').onclick = () => (mode === 'help' ? menu() : mode === 'pause' ? resume() : start());
  $('secondary').onclick = menu;
  $('mute').onclick = () => {
    muted = !muted;
    saveValue('mute', muted ? 1 : 0);
    audio();
    soundButton();
    tone(570, 850, 0.13);
    $('mute').blur();
  };
  window.addEventListener('resize', () => {
    resize();
    dirty = true;
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // Run physics at 100 Hz independently of the display. Lower render resolution on
  // slow GPUs, keeping HTML text, buttons and the HUD at native screen resolution.
  let slow = 0,
    quick = 0;
  function tune(dt) {
    if (dt > 0.032) {
      slow++;
      quick = 0;
    } else if (dt < 0.02) {
      slow = 0;
      quick++;
    } else {
      slow = quick = 0;
    }
    const floor = software ? 102400 : 218000;
    if (slow > 11 && pixelBudget > floor) {
      pixelBudget = max(floor, min(W * H * devicePixelRatio ** 2, pixelBudget) * 0.65);
      resize();
      slow = 0;
    }
    if (quick > 145 && pixelBudget < 1520000) {
      pixelBudget = min(1520000, pixelBudget * 1.14);
      resize();
      quick = 0;
    }
  }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = clamp((now - lastTime) / 1000, 0, 0.22);
    lastTime = now;
    if (mode === 'go' || mode === 'count') {
      if (mode === 'go') tune(dt);
      remainder += dt;
      viewTime += dt;
      while (remainder >= 0.01 && (mode === 'go' || mode === 'count')) {
        tick(0.01);
        remainder -= 0.01;
      }
      if (mode !== 'count') {
        advanceSparks(dt);
        if (mode === 'go') {
          hud();
          motionSound();
        }
        dirty = true;
      }
    }
    if (dirty) {
      showWorld(dt);
      dirty = false;
    }
  }
  resize();
  createCourse(0);
  soundButton();
  showWorld(0);
  dirty = false;
  $('load').hidden = true;
  requestAnimationFrame(loop);
})();
