/* Pinta os retratos (600x600) em SVG com desfoque e fios; o retratos.py fotografa em JPG. */
const semente = n => () => ((n = (n * 16807) % 2147483647) / 2147483647);
function pinta(q) {
  const r = semente(q.semente), R = (a, b) => a + (b - a) * r(), um = l => l[Math.floor(r() * l.length)];
  const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`, L = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${x}/>`;
  const B = (n, s, o = 1) => `<g filter="url(#b${n})" opacity="${o}">${s}</g>`;
  const E = (x, y, a, b, f, g = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" transform="rotate(${g} ${x} ${y})"/>`;
  const fio = (x, y, an, len, cur, c, w, o = .9) => { const a = an * Math.PI / 180, x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len, mx = (x + x2) / 2 - Math.sin(a) * cur, my = (y + y2) / 2 + Math.cos(a) * cur; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${c}" stroke-width="${w.toFixed(1)}" opacity="${o}" fill="none" stroke-linecap="round"/>`; };
  const s = q.pele, rosto = q.rosto;
  let o = '';
  /* fundo de galpão com lampião */
  o += `<rect width="600" height="600" fill="url(#fundo)"/>` + B(3, [60, 170, 420, 520].map(x => `<rect x="${x}" width="10" height="600" fill="#0d0603" opacity=".55"/>`).join('') + E(88, 120, 46, 60, '#ffb84d') + E(88, 120, 18, 30, '#fff1c4')) + B(4, E(88, 120, 150, 150, '#ff9a2e'), .35);
  o += q.atras ? q.atras({ P, L, B, E, fio, R, um }) : '';
  /* corpo e pescoço */
  o += P('M40 600C52 500 130 468 226 446L374 446C470 468 548 500 560 600z', 'url(#roupa)') + B(3, P('M400 452C480 470 548 505 560 600L430 600C440 540 430 490 400 452z', '#000'), .5) + (q.roupaX ? q.roupaX({ P, L, B, E }) : '');
  o += P('M238 390L362 390C360 440 368 462 392 474C350 520 250 520 208 474C232 462 240 440 238 390z', s.m) + B(3, P('M236 395C270 450 340 446 366 392L372 440C340 480 262 480 230 440z', s.e), .95);
  /* orelhas e cabeça */
  o += E(199, 298, 19, 36, s.m, -6) + E(401, 298, 19, 36, s.s, 6) + B(1, L('M194 278C188 296 192 312 202 322M406 278C412 296 408 312 398 322', s.e, 5), .8);
  o += `<clipPath id="cr"><path d="${rosto}"/></clipPath>` + P(rosto, 'url(#pele)') + `<g clip-path="url(#cr)">`;
  o += B(4, P('M352 140C400 200 410 330 372 420C350 460 320 470 300 470L420 480L430 140z', s.e), .75) + B(4, E(214, 370, 26, 62, s.s, 12) + E(386, 372, 30, 62, s.e, -12), .75);
  o += B(3, E(257, 282, 34, 20, s.e) + E(343, 282, 34, 20, s.e), .75) + B(3, P('M190 150H410V228C360 206 240 206 190 228z', s.e), q.sombraChapeu) + B(3, P('M314 262C318 300 330 330 334 348C324 362 310 362 304 360C312 330 306 290 308 262z', s.e), .75);
  o += B(3, E(240, 338, 24, 17, q.rubor) + E(358, 342, 22, 16, q.rubor), .5) + B(3, E(300, 412, 34, 8, s.e), .7) + B(2, L('M264 352C252 366 246 380 246 392M338 352C350 366 354 380 354 392', s.e, 6), q.idade);
  o += B(3, E(296, 230, 44, 18, s.l) + E(236, 322, 22, 10, s.l, -20) + E(296, 434, 22, 11, s.l), .7) + B(2, L('M297 270C295 300 294 322 296 338', s.l, 9), .9);
  /* nariz */
  o += B(1, P('M270 350C268 338 278 334 284 340C290 330 306 328 312 338C320 334 332 338 330 350C324 360 312 356 302 362C290 358 278 360 270 350z', s.m), .8) + B(1, E(297, 338, 13, 10, s.l), .75) + B(1, E(284, 354, 7, 4, '#2a0e06', -12) + E(317, 354, 7, 4, '#2a0e06', 12), .9) + B(1, L('M268 352C264 342 268 334 275 333M333 352C338 342 333 334 326 333', s.e, 4), .9);
  /* rugas */
  if (q.idade > .6) o += B(1, L('M214 246C250 236 340 236 386 247M224 230C260 222 336 222 376 231M218 300C210 304 206 310 202 312M220 294C212 295 206 297 200 298M382 300C390 304 394 310 398 312M380 294C388 295 394 297 400 298M238 304C248 312 264 312 274 306M326 306C336 312 352 312 362 304M292 262L290 244M308 262L311 244', s.e, 3.2), .75);
  /* boca */
  o += q.boca({ P, L, B, E });
  o += '</g>';
  /* olhos */
  for (const [x, k] of [[257, 1], [343, -1]]) {
    const ab = k === 1 ? q.olho[0] : q.olho[1], y = 283, a = 24;
    const alm = `M${x - a} ${y + 2}C${x - 12} ${y - 13 * ab} ${x + 12} ${y - 13 * ab} ${x + a} ${y + 2}C${x + 12} ${y + 11 * ab} ${x - 12} ${y + 11 * ab} ${x - a} ${y + 2}z`, id = 'o' + x;
    o += `<clipPath id="${id}"><path d="${alm}"/></clipPath><g clip-path="url(#${id})">${P(alm, '#e9ded0')}${B(1, E(x, y - 9, 26, 7, '#5b3a2a'), .7)}<circle cx="${x + q.olhar}" cy="${y}" r="10.500" fill="${q.iris[0]}"/><circle cx="${x + q.olhar}" cy="${y + 1}" r="7.500" fill="${q.iris[1]}"/><circle cx="${x + q.olhar}" cy="${y}" r="4.600" fill="#0a0504"/><circle cx="${x + q.olhar - 3.500}" cy="${y - 4}" r="2.600" fill="#fff"/></g>`;
    o += L(`M${x - a - 1} ${y + 2}C${x - 12} ${y - 14 * ab} ${x + 12} ${y - 14 * ab} ${x + a + 1} ${y + 2}`, '#1c0c07', q.cilio) + B(1, L(`M${x - a} ${y + 3}C${x - 12} ${y + 12 * ab} ${x + 12} ${y + 12 * ab} ${x + a} ${y + 3}`, s.e, 3) + L(`M${x - a - 2} ${y - 7}C${x - 12} ${y - 14 * ab - 9} ${x + 12} ${y - 14 * ab - 9} ${x + a + 2} ${y - 6}`, s.e, 4), .9);
    /* sobrancelha */
    const cy = y - 27 - (k === 1 ? q.arco[0] : q.arco[1]), n = q.sob.n;
    let t = ''; for (let i = 0; i < n; i++) { const u = R(0, 1), xx = x - k * 22 + k * 52 * u - k * 4, yy = cy - Math.sin(u * 2.6) * q.sob.c + R(-1, 1) * q.sob.e * (1 - u * .6); t += fio(xx, yy, k === 1 ? 180 + 25 - 40 * u + R(-14, 14) : -25 + 40 * u + R(-14, 14), R(9, 17), R(-2, 2), um(q.sob.cor), R(1, 2.200)); }
    o += t;
  }
  o += q.frente({ P, L, B, E, fio, R, um, s });
  const [f1, f2] = q.fundo;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><defs>${[1, 2, 3, 4].map(i => `<filter id="b${i}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${[0, 1.4, 4, 11, 26][i]}"/></filter>`).join('')}
  <radialGradient id="pele" cx=".36" cy=".38" r=".78"><stop offset="0" stop-color="${s.l}"/><stop offset=".42" stop-color="${s.m}"/><stop offset="1" stop-color="${s.s}"/></radialGradient><linearGradient id="fundo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${f1}"/><stop offset="1" stop-color="${f2}"/></linearGradient>
  <linearGradient id="roupa" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="${q.roupa[0]}"/><stop offset="1" stop-color="${q.roupa[1]}"/></linearGradient>${q.defs || ''}
  <filter id="grao" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  .9 .9 0 0 -.62"/></filter>
  <filter id="feltro" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".09 .22" numOctaves="4" seed="9" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.3 .6 0 0 -.72" result="m"/><feComposite in="m" in2="SourceGraphic" operator="in" result="k"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="k"/></feMerge></filter><radialGradient id="vin" cx=".45" cy=".42" r=".72"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient></defs>${o}<rect width="600" height="600" filter="url(#grao)" opacity=".10" style="mix-blend-mode:overlay"/><rect width="600" height="600" fill="url(#vin)"/></svg>`;
}
/* lenço de pescoço com dobras */
const lenco = (c, l, e) => ({ P, L, B }) => P('M196 452C240 500 360 500 404 452L424 486C380 540 330 548 300 548C270 548 220 540 176 486z', c) + P('M276 520C250 560 236 590 226 620L300 600L374 620C364 590 350 560 324 520z', c) + B(1, L('M206 474C250 514 350 514 394 474M196 486C246 530 354 530 404 486M290 545C276 566 262 590 256 612M312 545C324 566 336 590 342 612', e, 5) + L('M212 466C256 504 344 504 388 466M282 548C268 568 252 590 246 606', l, 3.500), .8) + P('M268 512C284 502 316 502 332 512C338 530 330 548 318 552L282 552C270 548 262 530 268 512z', c) + B(1, L('M274 518C286 528 290 540 288 550M326 518C316 528 312 540 312 550', e, 4) + L('M280 512C292 508 306 508 318 512', l, 4), .9) + B(3, P('M196 448C240 490 360 490 404 448L404 470C360 506 240 506 196 470z', '#000'), .45);
const QUEM = {
  amancio: {
    semente: 11, fundo: ['#5a3013', '#140905'], roupa: ['#31506b', '#12222f'], pele: { l: '#e9b184', m: '#c47f52', s: '#93532f', e: '#4f2411' }, rubor: '#b1442c', idade: .85, sombraChapeu: .95, iris: ['#3d4f52', '#7b9a98'], olhar: -1, olho: [.78, .78], cilio: 3, arco: [0, 0],
    rosto: 'M202 270C200 190 230 150 300 150C370 150 400 190 398 270C398 350 380 440 300 456C220 440 202 350 202 270z',
    sob: { n: 120, c: 5, e: 7, cor: ['#fff', '#e4dccf', '#b7aa99', '#d9cfbf'] },
    boca: ({ P, B }) => B(1, P('M268 392C290 386 312 386 334 392C318 404 284 404 268 392z', '#8b4436')),
    frente: a => {
      const { P, L, B, E, fio, R, um } = a, cor = ['#fbf6ec', '#e6ddce', '#c9bdaa', '#a5978a', '#f4ede0', '#857769'];
      let t = B(2, P('M204 318C212 356 226 372 250 376L352 376C376 372 390 356 397 318C406 400 380 498 300 514C220 498 196 400 204 318z', '#8d7f70'), .8);
      for (let i = 0; i < 1500; i++) { const u = R(-1, 1), v = Math.sqrt(R(0, 1)); const x = 300 + u * (98 - 42 * v ** 2), y0 = 336 + (1 - Math.abs(u)) * 46, y = y0 + v * (150 - 52 * u * u) * .85; if (Math.abs(u) < .27 && y < 401 && y > 384) continue; t += fio(x, y, 90 - u * 26 + R(-14, 14), R(18, 42), R(-7, 7), u > .35 && r2(a) < .6 ? um(['#8f8272', '#a5978a', '#6f6256']) : um(cor), R(.8, 2), .8); }
      for (let i = 0; i < 520; i++) { const k = i % 2 ? 1 : -1, u = R(0, 1); t += fio(300 + k * (4 + u * 46), 366 + u * u * 16 + R(-6, 8), k === 1 ? 24 + u * 38 + R(-9, 9) : 156 - u * 38 + R(-9, 9), R(22, 44), k * R(-9, -2), um(cor), R(1, 2.300), .9); }
      t += B(1, L('M282 400C294 404 308 404 320 400', '#6d2f26', 5), .9);
      for (let i = 0; i < 150; i++) { const k = i % 2 ? 1 : -1; t += fio(300 + k * R(88, 100), R(236, 300), 90 - k * 6 + R(-10, 10), R(18, 34), R(-4, 4), um(cor), R(1, 2), .85); }
      t += lenco('#e9e0d0', '#fffaf0', '#8f8371')(a).replace('<path', '<path');
      /* a barba cai por cima do lenço */
      for (let i = 0; i < 260; i++) { const u = R(-1, 1); t += fio(300 + u * 50, 446 + (1 - Math.abs(u)) * 26 + R(-14, 16), 90 - u * 28 + R(-12, 12), R(20, 40), R(-8, 8), um(cor), R(.9, 2), .85); }
      t += B(3, P('M150 214C240 246 360 246 450 214L440 240C360 262 240 262 160 240z', '#1a0a04'), .8);
      t += `<g filter="url(#feltro)">` + P('M30 196C110 164 180 188 300 190C420 188 490 164 570 196C540 232 420 246 300 246C180 246 60 232 30 196z', 'url(#aba)') + P('M178 194C170 110 188 58 238 46C264 40 280 62 300 62C320 62 336 40 362 46C412 58 430 110 422 194C360 212 240 212 178 194z', 'url(#copa)') + `</g>` + P('M176 172C240 192 360 192 424 172L423 198C360 216 240 216 177 198z', '#1d0f08') + B(1, L('M180 178C240 197 360 197 420 178', '#6d482f', 3) + L('M40 198C120 224 200 236 300 237C400 236 480 224 560 198', '#c18a58', 3), .7) + B(3, P('M252 50C270 90 330 90 348 50C336 60 320 66 300 64C280 66 264 60 252 50z', '#000') + P('M370 60C420 90 424 150 420 196L360 204C384 160 386 100 370 60z', '#000'), .6);
      return t;
    },
    defs: `<linearGradient id="aba" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a35"/><stop offset=".4" stop-color="#6b4226"/><stop offset="1" stop-color="#2c180c"/></linearGradient><linearGradient id="copa" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="#9a6840"/><stop offset=".5" stop-color="#6e4427"/><stop offset="1" stop-color="#2f1a0d"/></linearGradient>`
  },
  zulmira: {
    semente: 23, fundo: ['#4d2a14', '#150a06'], roupa: ['#2c6b4a', '#0d2a1c'], pele: { l: '#cf9068', m: '#a3633f', s: '#74402a', e: '#3a1a0f' }, rubor: '#a3382a', idade: .3, sombraChapeu: .25, iris: ['#2a160c', '#5b3319'], olhar: 3, olho: [1, .94], cilio: 5, arco: [2, 6],
    rosto: 'M206 268C204 190 236 156 300 156C364 156 396 190 394 268C394 340 378 410 342 436C320 450 280 450 258 436C222 410 206 340 206 268z',
    sob: { n: 90, c: 9, e: 3, cor: ['#170b07', '#2a1610', '#3b2118'] },
    atras: ({ P, fio, R, um, E, B }) => { let t = E(300, 92, 66, 58, '#150b08') + P('M176 300C160 180 210 112 300 112C390 112 440 180 424 300C422 326 410 344 392 350L208 350C190 344 178 326 176 300z', '#150b08'); for (let i = 0; i < 260; i++) { const a = R(0, 360); t += fio(300 + Math.cos(a / 57.3) * R(12, 58), 92 + Math.sin(a / 57.3) * R(10, 50), a + 90, R(20, 46), -9, um(['#2c1a14', '#46291d', '#0d0605', '#6b4430']), R(1, 2.200), .7); } return t; },
    boca: ({ P, L, B, E }) => B(1, P('M256 386C274 382 290 380 300 385C310 380 326 380 346 383C336 402 318 408 302 408C284 408 268 402 256 386z', '#9c2f2b') + P('M262 390C282 399 322 398 341 387C334 414 318 421 302 421C286 421 270 412 262 390z', '#c24a42')) + B(1, L('M253 384C274 399 328 398 350 381', '#3b0d0a', 3.500) + L('M284 411C294 414 308 414 318 410', '#f0a08d', 4), .85) + B(2, L('M350 381C356 377 358 372 358 367M253 384C248 381 246 377 246 373', '#3a1a0f', 4), .7),
    roupaX: ({ P, L, B }) => P('M150 474C190 560 410 560 450 474L478 488C450 610 150 610 122 488z', '#f1e6d2') + B(1, L(Array.from({ length: 17 }, (_, i) => { const u = i / 16 * 2 - 1; return `M${300 + u * 152} ${488 + (1 - u * u) * 62}L${300 + u * 172} ${500 + (1 - u * u) * 84}`; }).join(''), '#a8977b', 4), .8) + B(3, P('M360 540C420 520 450 500 460 480L480 490C460 560 420 590 360 600z', '#000'), .45),
    frente: a => {
      const { P, L, B, E, fio, R, um } = a; let t = '';
      t += P('M198 292C190 196 226 134 300 134C374 134 410 196 402 292C396 240 372 204 306 186C240 198 208 240 198 292z', '#160c09');
      const cor = ['#2c1a14', '#43281c', '#0e0705', '#5d3a29', '#8a5f45'];
      for (let i = 0; i < 700; i++) { const k = i % 2 ? 1 : -1, u = R(0, 1), v = R(0, 1); const x0 = 304 + k * u * 90, y0 = 138 + u * u * 74 + v * 44 * (1 - u * .4); t += fio(x0, y0, k === 1 ? 18 + u * 66 + R(-5, 5) : 162 - u * 66 + R(-5, 5), R(26, 56), k * -7, k === -1 && v < .5 && u < .7 ? um(['#7a5139', '#5d3a29', '#43281c']) : um(cor.slice(0, 4)), R(.8, 2), .75); }
      for (let i = 0; i < 26; i++) { const k = i % 2 ? 1 : -1; t += fio(300 + k * R(92, 98), R(252, 290), 90 - k * 8, R(26, 50), k * R(4, 12), um(cor), R(.8, 1.500), .8); }
      /* flor de corticeira e brincos */
      t += B(2, E(398, 186, 48, 42, '#000'), .5); for (let i = 0; i < 11; i++) { const g = i * 33; t += `<g transform="translate(396 178) rotate(${g}) scale(${i % 2 ? .8 : 1.05})">${P('M0 2C-20 -10 -22 -36 -4 -50C2 -44 8 -46 12 -40C22 -24 14 -6 0 2z', i % 2 ? '#e0352a' : '#b81a1a')}${B(1, L('M0 -4C-4 -18 -2 -32 2 -42', '#ff8a70', 3), .7)}${B(1, L('M8 -8C14 -20 14 -30 10 -38', '#5e0808', 4), .7)}</g>`; }
      t += B(1, E(396, 178, 9, 9, '#7a0f10')); for (let i = 0; i < 16; i++) t += fio(396, 178, R(0, 360), R(10, 18), 2, '#ffd76a', 1.800);
      for (const [x, y] of [[196, 340], [405, 340]]) t += E(x, y, 9, 12, '#8a5a12') + E(x - 1, y - 1, 7, 10, '#e2a93a') + B(1, E(x - 3, y - 5, 2.600, 3.600, '#fff6d8'));
      return t;
    }
  },
  nico: {
    semente: 37, fundo: ['#5c3416', '#170b06'], roupa: ['#e6dcc6', '#8a7c64'], pele: { l: '#f6cba4', m: '#dd9f73', s: '#a96a43', e: '#5e2c16' }, rubor: '#c8553c', idade: .4, sombraChapeu: .5, iris: ['#2f4a2c', '#7a9a55'], olhar: 4, olho: [.82, 1.05], cilio: 3.200, arco: [-3, 10],
    rosto: 'M204 268C202 190 232 152 300 152C368 152 398 190 396 268C396 342 384 400 352 436C332 456 268 456 248 436C216 400 204 342 204 268z',
    sob: { n: 120, c: 7, e: 5, cor: ['#5a2a10', '#7d3f19', '#3e1b09', '#9a5524'] },
    boca: ({ P, L, B }) => B(1, P('M256 390C280 398 326 398 356 376C350 404 330 420 304 420C282 420 266 408 256 390z', '#3c0f0b')) + P('M266 395C288 402 324 400 348 385C340 398 324 407 304 407C288 407 276 403 266 395z', '#f3e9da') + B(1, L('M284 401V406M296 403V408M309 402V407M322 399V405M334 393V399', '#a9937c', 1.600), .6) + B(1, L('M264 402C280 424 330 424 352 392', '#b9604c', 7) + L('M354 378C362 372 366 366 366 358', '#5e2c16', 5), .85),
    roupaX: ({ P, L, B }) => P('M40 600C50 510 116 474 190 456L232 600z', '#3b2416') + P('M560 600C550 510 484 474 410 456L368 600z', '#22130b') + B(1, L('M190 458L230 600M410 458L370 600', '#8a5f3c', 4), .7),
    frente: a => {
      const { P, L, B, E, fio, R, um } = a, cor = ['#6b3212', '#8d4a1d', '#40190a', '#b06a30', '#59290f']; let t = '';
      t += B(2, E(300, 420, 74, 26, '#7a4a30'), .35); for (let i = 0; i < 900; i++) { const u = R(-1, 1), y = 350 + (1 - u * u) * 88 * R(.5, 1.050); if (y < 415 && Math.abs(u) < .55) continue; t += fio(300 + u * 92, y, 90 - u * 20 + R(-25, 25), R(2, 6), 0, um(['#6b3a20', '#4a2210', '#8d5a34']), R(.6, 1.200), .55); }
      for (let i = 0; i < 560; i++) { const k = i % 2 ? 1 : -1, v = R(0, 1); t += fio(300 + k * (99 - v * 7) + R(-9, 5) * k, 214 + v * 120, 90 + k * 3 + R(-14, 14), R(14, 30), R(-5, 5), um(cor), R(1, 2.200), .85); }
      for (let i = 0; i < 620; i++) { const k = i % 2 ? 1 : -1, u = R(0, 1), y = 370 + u * u * (k === 1 ? 2 : 12) + R(-7, 8) * (1 - u * .6); t += fio(300 + k * (3 + u * 52), y, k === 1 ? 14 - u * 46 + R(-8, 8) : 166 + u * 24 + R(-8, 8), R(18, 36), k * R(2, 9), um(cor), R(1, 2.200), .9); }
      /* palito no canto da boca */
      t += L('M330 398L404 424', '#8a5f2a', 5.500) + L('M331 397L403 422', '#e6c27a', 3);
      t += lenco('#b5201d', '#ef6a55', '#4d0707')(a);
      t += B(3, P('M184 196C240 228 360 228 416 196L412 226C360 246 240 246 188 226z', '#1a0a04'), .75);
      t += `<g filter="url(#feltro)">` + P('M176 204C128 150 150 74 262 56C372 38 486 78 484 142C482 178 450 194 424 204C360 180 240 180 176 204z', 'url(#boina)') + `</g>` + B(3, P('M440 90C490 120 490 170 430 200C390 188 360 182 330 182C390 170 440 140 440 90z', '#000') + P('M180 190C240 166 360 166 424 196L424 206C360 184 240 184 176 206z', '#000'), .55) + B(3, E(244, 100, 60, 20, '#8fb6d8', -16), .45) + P('M176 200C240 176 360 176 424 200L422 214C360 192 240 192 179 214z', '#101c28') + L('M300 54C302 44 306 38 312 34', '#1a2c3e', 8);
      return t;
    },
    defs: `<linearGradient id="boina" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#4d7596"/><stop offset=".5" stop-color="#2b4a66"/><stop offset="1" stop-color="#101f2e"/></linearGradient>`
  }
};
const r2 = a => a.R(0, 1);
/* os três que completam a mesa de duplas e trios: mesma pintura, outra gente */
const chapeu = (sombra, fita, brilho) => ({ P, L, B }) => B(3, P('M150 214C240 246 360 246 450 214L440 240C360 262 240 262 160 240z', '#1a0a04'), .8)
  + `<g filter="url(#feltro)">` + P('M30 196C110 164 180 188 300 190C420 188 490 164 570 196C540 232 420 246 300 246C180 246 60 232 30 196z', 'url(#aba)') + P('M178 194C170 110 188 58 238 46C264 40 280 62 300 62C320 62 336 40 362 46C412 58 430 110 422 194C360 212 240 212 178 194z', 'url(#copa)') + `</g>`
  + P('M176 172C240 192 360 192 424 172L423 198C360 216 240 216 177 198z', fita) + B(1, L('M40 198C120 224 200 236 300 237C400 236 480 224 560 198', brilho, 3), .7) + B(3, P('M252 50C270 90 330 90 348 50C336 60 320 66 300 64C280 66 264 60 252 50z', '#000') + P('M370 60C420 90 424 150 420 196L360 204C384 160 386 100 370 60z', '#000'), sombra);
const feltro = (a, b, c) => `<linearGradient id="aba" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${a}"/><stop offset=".4" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><linearGradient id="copa" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
QUEM.bento = {
  semente: 51, fundo: ['#4b3316', '#120a05'], roupa: ['#c9b48a', '#6b5836'], pele: { l: '#a86d49', m: '#7c4a2e', s: '#54301d', e: '#26120a' }, rubor: '#7a2f20', idade: .08, sombraChapeu: .3, iris: ['#1c0f08', '#4a2a17'], olhar: -3, olho: [1.05, 1.05], cilio: 4, arco: [6, 4],
  rosto: QUEM.nico.rosto, sob: { n: 110, c: 6, e: 4, cor: ['#120906', '#23130c', '#1a0d08'] }, boca: QUEM.nico.boca,
  roupaX: ({ L, B, P }) => B(1, L('M232 470L270 560L300 600M368 470L330 560L300 600', '#5a4726', 5), .8) + P('M292 560h16v40h-16z', '#8a744b'),
  frente: a => {
    const { P, L, B, fio, R, um } = a; let t = '';
    for (let i = 0; i < 900; i++) { const k = i % 2 ? 1 : -1, v = R(0, 1); t += fio(300 + k * (98 - v * 5) + R(-10, 5) * k, 186 + v * 82, R(0, 360), R(5, 11), R(3, 6), um(['#0d0705', '#1f120c', '#34211a', '#0a0503']), R(1, 2), .9); }
    t += lenco('#e9e3d6', '#ffffff', '#857c6c')(a);
    t += B(3, P('M184 196C240 222 360 222 416 196L412 220C360 238 240 238 188 220z', '#120604'), .6);
    t += `<g filter="url(#feltro)">` + P('M424 204C472 150 450 74 338 56C228 38 114 78 116 142C118 178 150 194 176 204C240 180 360 180 424 204z', 'url(#boina)') + `</g>` + B(3, P('M176 196C240 176 360 176 424 190L424 206C360 184 240 184 176 206z', '#000') + P('M400 80C470 110 460 170 424 200C410 160 420 120 400 80z', '#000'), .5) + B(3, `<ellipse cx="220" cy="98" rx="62" ry="18" fill="#ff9d8a" transform="rotate(-12 220 98)"/>`, .35) + P('M176 200C240 176 360 176 424 200L422 214C360 192 240 192 179 214z', '#2c0a08') + L('M300 54C302 44 306 38 312 34', '#5c1512', 8);
    return t;
  },
  defs: `<linearGradient id="boina" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#c0392f"/><stop offset=".5" stop-color="#8c1f1a"/><stop offset="1" stop-color="#3d0b09"/></linearGradient>`
};
QUEM.nena = {
  semente: 67, fundo: ['#53351d', '#170c07'], roupa: ['#6a4a78', '#2a1a33'], pele: { l: '#f3cdb0', m: '#dba585', s: '#a87455', e: '#5b3220' }, rubor: '#cf6a5a', idade: .9, sombraChapeu: .15, iris: ['#33465a', '#7fa0b8'], olhar: 2, olho: [.86, .86], cilio: 3, arco: [4, 4],
  rosto: QUEM.zulmira.rosto, sob: { n: 70, c: 8, e: 3, cor: ['#cfc6bb', '#a79c90', '#e9e2d8'] },
  atras: ({ fio, R, um, E }) => { let t = E(300, 100, 58, 50, '#a79c90') + E(300, 250, 122, 128, '#8e8377'); for (let i = 0; i < 340; i++) { const g = R(0, 360); t += fio(300 + Math.cos(g / 57.3) * R(8, 52), 100 + Math.sin(g / 57.3) * R(8, 44), g + 90, R(20, 44), -9, um(['#f4efe7', '#d9d0c4', '#8e8377', '#bdb2a5']), R(1, 2.200), .8); } return t; },
  boca: QUEM.zulmira.boca, roupaX: QUEM.zulmira.roupaX,
  frente: a => {
    const { P, L, B, E, fio, R, um } = a, cor = ['#fffaf2', '#e3dbd0', '#c4b9ac', '#9c9184', '#f1ebe2']; let t = P('M198 292C190 196 226 134 300 134C374 134 410 196 402 292C396 240 372 204 306 186C240 198 208 240 198 292z', '#a39789');
    for (let i = 0; i < 800; i++) { const k = i % 2 ? 1 : -1, u = R(0, 1), v = R(0, 1); t += fio(300 + k * u * 92, 138 + u * u * 74 + v * 44 * (1 - u * .4), k === 1 ? 18 + u * 66 + R(-5, 5) : 162 - u * 66 + R(-5, 5), R(24, 52), k * -7, um(cor), R(.8, 2), .8); }
    for (const x of [257, 343]) t += E(x, 288, 35, 30, '#dff0ff" fill-opacity=".10') + `<ellipse cx="${x}" cy="288" rx="35" ry="30" fill="none" stroke="#5a3a1c" stroke-width="5"/>` + B(1, L(`M${x - 24} 274C${x - 16} 266 ${x - 6} 263 ${x + 2} 263`, '#fff', 3), .7);
    t += L('M291 284C296 278 304 278 309 284M222 284L200 278M378 284L400 278', '#5a3a1c', 5);
    for (const [x, y] of [[196, 340], [405, 340]]) t += E(x, y, 8, 8, '#f8f4ea') + B(1, E(x - 2, y - 2, 3, 3, '#fff'));
    return t;
  }
};
QUEM.lauro = {
  semente: 83, fundo: ['#4a2d18', '#0f0704'], roupa: ['#3a3a40', '#141418'], pele: { l: '#d99e73', m: '#b1744b', s: '#7c492c', e: '#3d1c0e' }, rubor: '#9c3f2a', idade: .6, sombraChapeu: .9, iris: ['#24150c', '#5a3a1f'], olhar: 0, olho: [.72, .72], cilio: 4, arco: [-5, -5],
  rosto: 'M202 268C200 190 230 152 300 152C370 152 400 190 398 268C400 346 390 408 356 440C334 458 266 458 244 440C210 408 200 346 202 268z',
  sob: { n: 170, c: 3, e: 9, cor: ['#120906', '#241510', '#0b0504', '#3a251b'] },
  boca: ({ P, L, B }) => B(1, P('M262 402C284 396 316 396 338 402C320 414 280 414 262 402z', '#7a3a2c') + L('M258 401C284 406 316 406 342 401', '#2c0f09', 4)),
  frente: a => {
    const { P, B, E, fio, R, um } = a, cor = ['#1b0f0a', '#2f1d15', '#0c0604', '#4a3226']; let t = B(2, E(300, 420, 84, 30, '#2f1a12'), .5);
    for (let i = 0; i < 1100; i++) { const u = R(-1, 1), y = 346 + (1 - u * u) * 92 * R(.5, 1.050); if (y < 416 && Math.abs(u) < .5) continue; t += fio(300 + u * 94, y, 90 - u * 20 + R(-25, 25), R(2, 6), 0, um(cor), R(.7, 1.300), .6); }
    for (let i = 0; i < 300; i++) { const k = i % 2 ? 1 : -1, v = R(0, 1); t += fio(300 + k * (98 - v * 5), 220 + v * 90, 90 + k * 3 + R(-10, 10), R(12, 24), R(-3, 3), um(cor), R(1, 2), .85); }
    for (let i = 0; i < 900; i++) { const k = i % 2 ? 1 : -1, u = R(0, 1), y = 368 + u * u * 34 + R(-9, 10) * (1 - u * .4); t += fio(300 + k * (3 + u * 56), y, k === 1 ? 26 + u * 34 + R(-8, 8) : 154 - u * 34 + R(-8, 8), R(20, 42), k * R(-8, -1), um(cor), R(1.200, 2.600), .92); }
    t += lenco('#1c1c22', '#5d5d6a', '#000')(a);
    return t + chapeu(.6, '#5a1512', '#6a6a72')(a);
  },
  defs: feltro('#45454c', '#26262b', '#0a0a0c')
};
