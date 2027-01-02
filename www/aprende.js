/* Aprender a jogar: passo a passo, ordem das cartas, pontuação e treino.
   Tudo que é conta sai do motor, pra tabela nunca discordar do jogo. */
const Aprende = (() => {
  const $ = id => document.getElementById(id), C = Arte.de, mini = t => t.split(' ').map(x => Arte.carta(C(x))).join('');
  const ABAS = ['passos', 'ordem', 'pontos', 'treino'];
  const TODAS = Motor.baralho().sort((a, b) => Motor.forca(b) - Motor.forca(a));
  const sorteia = l => l[Math.floor(Math.random() * l.length)];

  $('passos').innerHTML = [
    ['O objetivo', 'Chegar primeiro a 15 tentos, marcados com feijão. Cada volta vale 1 tento, e os cantos aumentam isso.', ''],
    ['As três vazas', 'Cada um recebe três cartas. Cada um joga uma, e a mais forte ganha a vaza. Quem ganhar duas das três leva a volta.', '3P 7C'],
    ['Quem é mão', 'O mão joga e canta primeiro, e ganha os empates. Troca a cada volta. A marca de “mão” aparece no placar.', ''],
    ['Envido', 'Aposta em quem tem mais pontos em cartas do mesmo naipe. Só dá pra cantar antes da tua primeira carta. O outro quer, corre ou aumenta com real envido ou falta envido. No fim da mão, quem ganhou mostra só as cartas que fazem os pontos.', '7E 6E'],
    ['Flor', 'Três cartas do mesmo naipe. Vale 3 tentos na hora e anula o envido. No fim, quem ganhou mostra as três.', '7O 5O 2O'],
    ['Truco', 'Aposta na força das cartas, a qualquer momento da tua vez. A volta passa a valer 2. Depois vem retruco (3) e vale quatro (4), sempre pra quem disse o último “quero”.', '1E 1P'],
    ['Um minuto por jogada', 'O relógio corre na tua vez. Se zerar, tu corre do canto pendente ou larga a carta mais fraca. Ele para no menu e enquanto tu consulta esta área.', ''],
    ['A língua também joga', 'Teus recados mexem com o adversário, e a plaquinha no retrato mostra o humor. Provocar faz topar mais truco, elogiar pode amolecer, ofensa pesada esquenta. O jogo também mexe: quem ganha se anima, quem perde ou é pego no blefe sente.', ''],
    ['Cada um com seu gênio', `<b>Amâncio</b>: demora pra brabear e demora pra passar. Elogio faz ele correr mais. Pego no blefe, se encolhe.<br><b>Zulmira</b>: chamar de ladra é o pior. Braba, ela não grita: passa a calcular melhor.<br><b>Nico</b>: esquenta com qualquer coisa e aí não corre de quase nada, mas erra carta. Na outra mão já esqueceu.<br><b>Bento</b>: vive de aplauso. Ganhando se solta, perdendo murcha e corre.<br><b>Vó Nena</b>: palavrão tira ela do sério. Perdendo, vira bicho.<br><b>Lauro</b>: quase nada pega, só mãe e ladrão. Mas guarda tudo.`, ''],
    ['Quem adoça, descobre', 'Adversário derretido de elogio às vezes se entrega e conta que o truco dele é blefe. Quando conta, é verdade. O Nico não segura a língua; o Lauro, quase nunca solta.', ''],
    ['Duplas e trios', 'Os times sentam intercalados, e quem é do teu time tem o aro dourado. A roda anda pra direita, começando pelo mão. A maior carta da mesa leva a vaza pro time, e o maior envido entre todos leva o canto. Qualquer um do time desafiado pode responder: valeu o primeiro.', ''],
    ['Sinais', 'Em time dá pra avisar o parceiro com o botão da piscadela. Só ele vê, e só dá pra mostrar o que tu tem de verdade. O que ele te mostrar fica escrito embaixo da foto dele.', ''],
    ['Testa', 'Nos trios, a mão com todo mundo se alterna com três mãos de um contra um, cada um contra quem senta na frente. Quando um time fica a 6 tentos do fim, acaba a testa.', ''],
    ['Flor em time', 'Cada flor do time vale 3. Se os dois lados têm flor e ela é querida, o time da maior leva 3 por flor na mesa.', ''],
    ['Blefar faz parte', 'Dá pra pedir truco com três cartas ruins. Se o outro correr, tu ganha os tentos sem mostrar nada. Quem corre do envido também não vê as cartas do outro.', '4C 4O 5P']
  ].map(([t, d, c]) => `<li><h3>${t}</h3><p>${d}</p>${c ? `<span>${mini(c)}</span>` : ''}</li>`).join('');

  /* tabela de força, montada a partir do motor */
  const QUEM = { 1: ['Ás de espadas', 'A maior do jogo. Ganha de todas.'], 2: ['Ás de paus', 'Só perde pro ás de espadas.'], 3: ['7 de espadas', 'Só perde pros dois ases acima.'], 4: ['7 de ouros', 'A última das quatro especiais.'], 5: ['Todo 3', 'A melhor das comuns.'], 6: ['Todo 2', 'Perde só pro 3 e pras especiais.'], 7: ['Ás de copas e ás de ouros', 'Ases falsos: perdem pra todo 2 e todo 3.'], 8: ['Os reis', 'O 12.'], 9: ['Os cavalos', 'O 11.'], 10: ['As sotas', 'O 10.'], 11: ['7 de copas e 7 de paus', 'Setes falsos: perdem pra todo 3, todo 2, ases e figuras. Só ganham de 6, 5 e 4.'], 12: ['Todo 6', 'Bom só no envido.'], 13: ['Todo 5', 'Bom só no envido.'], 14: ['Todo 4', 'A menor. Não ganha de ninguém.'] };
  $('t-ordem').tBodies[0].innerHTML = Object.keys(QUEM).map(p => {
    const l = TODAS.filter(c => Motor.posicao(c) === +p);
    return `<tr${p === '11' ? ' class="olho"' : ''}><td>${p}ª</td><td><div class="mini">${l.map(c => Arte.carta(c)).join('')}</div></td><td><b>${QUEM[p][0]}</b>${QUEM[p][1]}</td><td>${l[0].n > 7 ? 0 : l[0].n}</td></tr>`;
  }).join('');

  /* comparador */
  const op = TODAS.map(c => `<option value="${c.n}${c.s}">${Arte.nome(c)}</option>`).join('');
  $('s1').innerHTML = $('s2').innerHTML = op; $('s1').value = '7C'; $('s2').value = '3P';
  const porque = (a, b) => { const d = Motor.posicao(a) - Motor.posicao(b); return d === 0 ? `Parda. As duas são a ${Motor.posicao(a)}ª força.` : `${Arte.nome(d < 0 ? a : b)} ganha. É a ${Math.min(Motor.posicao(a), Motor.posicao(b))}ª força, contra a ${Math.max(Motor.posicao(a), Motor.posicao(b))}ª.`; };
  function compara() {
    const a = C($('s1').value), b = C($('s2').value), d = Motor.forca(a) - Motor.forca(b);
    [[a, 'd1', d], [b, 'd2', -d]].forEach(([c, id, x]) => { $(id).className = x > 0 ? 'venceu' : x < 0 ? 'perdeu' : ''; $(id).querySelector('.foto').innerHTML = Arte.carta(c); });
    $('d-res').textContent = porque(a, b);
  }
  $('s1').addEventListener('change', compara); $('s2').addEventListener('change', compara); compara();

  /* pontuação */
  $('valores').innerHTML = [['Envido', '2', '1'], ['Real envido', '3', '1'], ['Falta envido', 'o que falta pro da frente fechar a partida', '1'], ['Envido e depois real', '3', '2'], ['Flor', '3, sem precisar de resposta', ''], ['Flor contra flor', '6', '4'], ['Contra-flor e o resto', '6 mais o que falta', '4 (6 se veio depois da contra-flor)'], ['Truco', '2', '1'], ['Retruco', '3', '2'], ['Vale quatro', '4', '3']].map(l => `<tr>${l.map((x, i) => `<td>${i ? x : `<b>${x}</b>`}</td>`).join('')}</tr>`).join('');
  const conta = m => {
    if (Motor.ehFlor(m)) return [Motor.pontosFlor(m), `Flor: 20 mais ${m.map(c => c.n > 7 ? 0 : c.n).join(' + ')}`];
    const n = Motor.pontosEnvido(m), par = [[0, 1], [0, 2], [1, 2]].find(([i, k]) => m[i].s === m[k].s), v = c => c.n > 7 ? 0 : c.n;
    return [n, par ? `Duas do mesmo naipe: 20 + ${v(m[par[0]])} + ${v(m[par[1]])}` : n ? 'Nenhum par de naipe: vale a carta branca mais alta' : 'Só figuras de naipes diferentes: zero'];
  };
  $('contas').innerHTML = ['7E 6E 3C', '12O 5O 2P', '11C 10C 4E', '7P 5C 1O', '7C 5C 2C'].map(t => { const [n, d] = conta(t.split(' ').map(C)); return `<div><span class="mini">${mini(t)}</span><span><strong>${n}</strong>${d}</span></div>`; }).join('');

  /* treino */
  let certo = 0, feitas = 0, seguidas = 0, atual;
  function pergunta() {
    $('veredito').textContent = ''; $('b-outra').style.visibility = 'hidden';
    if (feitas % 3 < 2) {
      let a, b; do { a = Math.random() < .4 ? C(sorteia(['7C', '7P', '1C', '1O'])) : sorteia(TODAS); b = sorteia(TODAS); } while (a.n === b.n && a.s === b.s);
      if (Math.random() < .5) [a, b] = [b, a];
      const d = Motor.forca(a) - Motor.forca(b); atual = { r: d > 0 ? '0' : d < 0 ? '1' : 'p', diz: porque(a, b) };
      $('pergunta').textContent = 'Qual carta ganha a vaza?';
      $('escolhas').innerHTML = `<button class="alvo" data-r="0">${Arte.carta(a)}</button><button class="alvo" data-r="1">${Arte.carta(b)}</button><button class="canto" data-r="p">Parda</button>`;
    } else {
      let m; do m = [...TODAS].sort(() => Math.random() - .5).slice(0, 3); while (Motor.ehFlor(m));
      const [n, d] = conta(m), bruto = m.reduce((t, c) => t + (c.n > 7 ? 0 : c.n), 0), l = new Set([n]);
      for (const x of [bruto, n - 20, n + 20, 20 + bruto, Math.max(...m.map(c => c.n)), n + 1, n + 3, n + 7]) if (l.size < 4 && x >= 0 && x <= 33) l.add(x);
      atual = { r: String(n), diz: `Dá ${n}. ${d}.` };
      $('pergunta').textContent = 'Quanto dá de envido?';
      $('escolhas').innerHTML = `<div class="mini" style="flex-basis:100%;justify-content:center">${m.map(c => Arte.carta(c)).join('')}</div>` + [...l].sort((a, b) => a - b).map(x => `<button class="canto" data-r="${x}">${x}</button>`).join('');
      $('escolhas').querySelectorAll('.mini img').forEach(i => { i.style.width = 'clamp(74px,22vw,110px)'; i.style.marginLeft = '6px'; });
    }
    conto();
  }
  const conto = () => { $('placar-treino').textContent = feitas ? `${certo} de ${feitas} certas${seguidas > 1 ? `, ${seguidas} seguidas` : ''}` : 'Responde tocando na carta ou no número'; };
  $('escolhas').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !atual) return;
    const ok = b.dataset.r === atual.r; feitas++; ok ? (certo++, seguidas++) : (seguidas = 0);
    $('escolhas').querySelectorAll('button').forEach(x => { x.disabled = true; if (x.dataset.r === atual.r) x.classList.add('certa'); }); if (!ok) b.classList.add('errada');
    $('veredito').textContent = `${ok ? 'Isso!' : 'Não foi dessa vez.'} ${atual.diz}`; atual = null; conto(); $('b-outra').style.visibility = '';
  });
  $('b-outra').addEventListener('click', pergunta); pergunta();

  /* abas */
  function aba(k) { for (const x of ABAS) { $('f-' + x).hidden = x !== k; $('a-' + x).setAttribute('aria-selected', x === k); $('a-' + x).tabIndex = x === k ? 0 : -1; } $('folhas').scrollTop = 0; }
  $('abas').addEventListener('click', e => { const b = e.target.closest('button'); if (b) aba(b.id.slice(2)); });
  $('abas').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const k = ABAS[(ABAS.indexOf(document.activeElement.id.slice(2)) + d + 4) % 4]; aba(k); $('a-' + k).focus(); });
  $('b-fecha').addEventListener('click', () => $('d-aprende').close());
  return { abre(k) { aba(k); $('d-aprende').showModal(); $('a-' + k).focus(); $('folhas').scrollTop = 0; } };
})();
