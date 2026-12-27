/* Prosa da mesa: provocações dos adversários, recados do jogador e respostas.
   Frase com * na frente tem palavrão e só entra se "Palavrões na mesa" estiver ligado.
   Em [a|b], a é pro masculino e b pro feminino. */
const Prosa = (() => {
  const FALAS = {
    amancio: {
      inicio: ['Buenas. Te senta, que a surra é de graça.', 'Trouxe feijão? Vai faltar pra ti.', 'Joguei com teu avô. Ele também perdia.', 'Já vou avisando: tô velho, não tô mole.'],
      envido: ['Tenho uns pontinhos.', 'Bem devagarinho.', 'Te envido um abraço e a conta.', 'Tô a ponto de cantar. Cantei.'],
      real: ['Real, que dólar tá caro.', 'E não é de brincadeira.', 'Esse envido tem sangue azul.'],
      falta: ['Falta envido e falta juízo em ti.', 'Tudo, que a noite é curta.', 'Não falta nada. Só falta envido.'],
      flor: ['Floresceu, tchê.', 'Flor do campo. Pode cheirar.', 'Nem é setembro e já deu flor.'],
      truco: ['Com todo o respeito.', 'Vim de longe pra isso.', 'Truco, com T de tunda.', 'O joelho avisou: vem chuva e vem truco.'],
      retruco: ['Respondão eu sou desde piá.', 'Tu gritou. Eu falo baixo e cobro mais.'],
      vale4: ['Chama teu pai pra assinar.', 'Quatro, igual pata de cavalo na testa.'],
      quero: ['Pode vir.', 'Tô sentado, não tô morto.', 'Na minha idade não se nega nada.', '*Quero, porra. Achou que eu ia dormir?'],
      correu_truco: ['Não é medo, é o ciático.', 'Vou recuar pra pegar embalo.', 'Cavalo velho não pula cerca à toa.', '*Vai à merda com esse truco. É teu.', '*Com essa mão de bosta, nem benzendo.'],
      correu_envido: ['Tô sem ponto. Nem de ônibus.', 'Esse envido errou de endereço.', 'Guarda teu ponto, que eu guardo o meu.', '*Não tenho nem a porra de um par.'],
      ganhou_envido: ['Ponto final, guri.', 'Somei de cabeça. Escola antiga.', 'Vai anotando, que eu já perdi a conta.', '*Vinte e tantos motivos pra tu calar a boca, porra.'],
      perdeu_envido: ['Perdi o ponto e o ônibus.', 'Boa. Até relógio parado acerta.', 'Minha conta tava certa. As cartas é que não.', '*Puta merda, me faltou um naipe.'],
      tu_correu_truco: ['Correu bonito. Já pensou em maratona?', 'Deixa a porteira aberta, que tu volta.', 'Será que eu tinha? Vai dormir com essa.', '*Se cagou todo, o vivente.'],
      tu_correu_envido: ['Nem me deixou contar até vinte.', 'De feijão em feijão eu faço a feijoada.', 'Fugiu da conta? A professora chora.', '*Arregou por um pontinho de merda.'],
      tu_baralho: ['Foi ao baralho? Manda lembrança.', 'Largou as cartas. Tavam quentes?'],
      ganhou_vaza: ['Uma no laço.', 'Essa já tá no curral.', 'Devagar se vai ao truco.', 'Carta velha é que faz sopa boa.'],
      perdeu_vaza: ['Te emprestei essa.', 'Leva. O bom fica pro fim.', 'Vazou essa vaza.', '*Ô bosta de carta.'],
      parda: ['Parda, que nem minha égua.', 'Empatou. Ninguém se ofende.'],
      ganhou_volta: ['Volta e meia eu ganho. Mais volta que meia.', 'Cabelo branco não é enfeite.', 'Mais um feijão na minha panela.', '*Toma, guri. Com casca e tudo, caralho.'],
      perdeu_volta: ['Volta tua. A outra eu busco a cavalo.', 'Me distraí cevando o mate.', '*Puta que pariu, essa tava na mão.', 'Aproveita, que geada também acaba.'],
      ganhou_flor: ['Flor de estufa perde pra flor do campo.', 'A minha tem raiz.'],
      perdeu_flor: ['Me podaram.', 'Tua flor tem cheiro de sorte.', '*Enfia essa flor num vaso, porra.'],
      demora: ['Quer que eu traga um travesseiro?', 'Já vi poste pensar mais ligeiro.', 'Joga, guri. Eu não tenho tanto tempo assim.', '*Anda, porra, que o mate esfriou.'],
      estourou: ['Um minuto, guri. Eu já cevei dois mates.', 'O relógio jogou melhor que tu.', '*Dormiu na mesa, porra?'],
      h_raiva: ['Agora tu me acordou, guri.', 'Chega. Vou jogar que nem em 74.', '*Agora fodeu. Tu cutucou o velho errado.'],
      h_mimo: ['Assim tu me amolece, guri.', 'Vou até pegar leve. Não conta pra ninguém.'],
      r_desculpa: ['Tá perdoado. O tento eu não devolvo.', 'Passou, passou. Dá carta.'],
      ganhou: ['Cabelo branco não é enfeite. Boa noite.', 'Leva um mate pro caminho, que é longo.', '*Perdeu pra um velho, caralho. Conta isso em casa.'],
      perdeu: ['Bem jogado, guri. Dói, mas é verdade.', '*Puta que pariu. Me passa a bengala.', 'Hoje foi teu dia. O meu foi em 1974.'],
      r_palavrao: ['Tua boca é suja, mas tuas cartas são piores.', 'Isso é jeito de falar com quem tá te ganhando?', '*Vai tu, que eu já fui e não gostei.', '*Xinga mais alto, porra, que esse ouvido não presta.', '*Vai te foder, guri. Com todo o respeito.'],
      r_provoca: ['Cusco que late não segura carta.', 'Fala menos e joga mais.', 'Já ouvi pior de gente melhor.'],
      r_ladrao: ['Roubar de ti? Tu nem tem o que levar.', 'As cartas são limpas. Já tu, não sei.', '*Ladrão é o cacete. Isso é experiência.'],
      r_medo: ['Medo eu tenho de escada.', 'Enfrentei minuano de camiseta. Tu é brisa.', '*Medo, eu? Vai cagar, guri.'],
      r_mae: ['Mãe não se bota no jogo. Bota tento.', 'A minha jogava melhor que nós dois.'],
      r_sorte: ['Sorte é o nome que tu dá pros meus 50 anos de mesa.', 'Quanto mais eu jogo, mais sorte me dá.'],
      r_oi: ['Buenas, vivente.', 'Buenas. Mate?'],
      r_elogio: ['Obrigado. Não vou aliviar por isso.', 'Ficou [educado|educada] agora que tá perdendo?', 'Gentileza não vale tento.'],
      r_riso: ['Ri, que o choro vem depois.', 'Rindo de nervoso, guri?'],
      r_pergunta: ['Paga pra ver.', 'A resposta tá nas cartas. Nas minhas.', 'Pergunta pro baralho.'],
      r_geral: ['Hã? Fala no ouvido bom.', 'Anotei na areia. Já ventou.', 'Muita prosa e pouco tento.', 'Meu cavalo conversa melhor.']
    },
    zulmira: {
      inicio: ['Entra, vivente. Fiado, só amanhã.', 'Senta. O couvert artístico é a tua derrota.', 'Consumação mínima: 15 tentos.', 'Limpei a mesa. Agora vou limpar tu.'],
      envido: ['Vamos ver o que tu tem aí.', 'Abre o jogo, vivente.', 'Envido, com nota fiscal.', 'Ponto aqui é que nem salame: eu fatio.'],
      real: ['Faço questão.', 'Real, que aqui não aceito cheque.', 'Pago em real e à vista.'],
      falta: ['Põe na conta. Tudo.', 'Falta envido. Troco também falta.', 'Fecha a conta, que eu tô generosa.'],
      flor: ['Colhida agorinha.', 'Flor. O vaso tu traz.', 'Essa eu mesma reguei.'],
      truco: ['Paga pra ver?', 'E sem fiado.', 'Truco. O troco vem em tapa.', 'Subiu o preço, meu bem.'],
      retruco: ['Retruco, com dez por cento.', 'Reajuste de última hora.'],
      vale4: ['Vale quatro. Aceito Pix.', 'Quatro! Passa o cartão ou lava a louça.'],
      quero: ['Anota aí.', 'Quero, e com juro.', 'Quero. Embrulha pra viagem.', '*Quero, caralho. Serve logo.'],
      correu_truco: ['Hoje não, obrigada.', 'Tá caro. Vou pesquisar em outro bolicho.', 'Fechado pra balanço.', '*Nem fodendo que eu pago isso.', '*Leva essa merda, tá no brinde.'],
      correu_envido: ['Esse ponto tá em falta no estoque.', 'Não quero nem de amostra.', 'Meus pontos venceram ontem.', '*Com esses pontos de bosta? Passo.'],
      ganhou_envido: ['Ponto pra mim. Ponto comercial.', 'Conferi duas vezes. Perdeu nas duas.', 'Assina aqui o recibo.', '*Conta de somar, porra. É de graça.'],
      perdeu_envido: ['Deu diferença no caixa.', 'Vou descontar no teu salame.', 'Tá, essa o contador explica.', '*Merda, errei na tabuada.'],
      tu_correu_truco: ['Saiu sem pagar? Anotei teu nome.', 'Achou caro, freguês?', 'A porta é ali, já que tu sabe correr.', '*Cag[ão|ona] desse jeito, só vendo fralda.'],
      tu_correu_envido: ['Nem perguntou o preço.', 'Um tentinho de gorjeta. Agradeço.', 'Fugiu do caixa, é?', '*Arregou bonito, puta merda.'],
      tu_baralho: ['Devolução só com a etiqueta.', 'Largou no balcão? Agora é meu.'],
      ganhou_vaza: ['Vaza, vivente. Literalmente.', 'Uma no caderno.', 'Essa tava em promoção.', 'Próximo da fila!'],
      perdeu_vaza: ['Amostra grátis. Aproveita.', 'Tá, essa eu deixo no fiado.', 'Produto com defeito, essa carta.', '*Carta vagabunda do caralho.'],
      parda: ['Empatou. Racha a conta.', 'Parda. Ninguém paga, ninguém leva.'],
      ganhou_volta: ['Fechou a conta. Volte sempre.', 'Lucro líquido e certo.', 'Teu feijão tá engordando minha panela.', '*Paga e não chora, porra.'],
      perdeu_volta: ['Prejuízo pequeno. Cubro no salame.', 'Guarda o troco.', 'Vou chamar isso de investimento.', '*Que bosta. Vou fechar mais cedo.'],
      ganhou_flor: ['Minha flor tem procedência.', 'A tua era de plástico, vivente.'],
      perdeu_flor: ['Murchou a minha.', 'Flor importada não vale.', '*Flor do caralho, essa tua.'],
      demora: ['Tá cobrando por hora?', 'Vou passar um pano enquanto tu pensa.', 'Mesa parada paga aluguel.', '*Joga logo, porra, que eu fecho às dez.'],
      estourou: ['Expediente encerrado, vivente.', 'Passou do prazo de validade.', '*Tempo é dinheiro, caralho. Perdeu os dois.'],
      h_raiva: ['Muito bem. Acabou a simpatia.', 'Sabe o que eu faço com freguês assim? Conto carta.', '*Tá bom, porra. Agora é pessoal, e eu sou boa em conta.'],
      h_mimo: ['Ai, que amor. Hoje até faço fiado.', 'Falando assim, eu abro mão do lucro.'],
      r_desculpa: ['Desculpa aceita. Em até três vezes.', 'Tá, mas a taxa de grosseria fica.'],
      ganhou: ['Passa no balcão e acerta.', 'Deu tanto. Crédito ou lágrima?', '*Perdeu, caralho. A louça é tua.'],
      perdeu: ['Tá, essa foi por conta da casa.', 'Vou descontar no próximo café.', '*Puta merda. Hoje não abro mais.'],
      r_palavrao: ['Palavrão aqui custa um tento.', 'Com essa boca tu come o meu pastel?', '*Já fui xingada por gente mais criativa, porra.', '*Vai tomar no cu tu, e leva a comanda junto.', '*Caralho, que vocabulário. E as cartas, nada?'],
      r_provoca: ['Cliente bravo eu atendo todo dia.', 'Fala isso olhando pro placar.', 'Reclamação, só por escrito.'],
      r_ladrao: ['Aqui o único roubo é o preço do salame.', 'Tem câmera, vivente. Pode conferir.', '*Ladra é o cacete. Confere a nota.'],
      r_medo: ['Medo? Eu fecho o caixa sozinha à meia-noite.', 'Medo eu tenho é de fiado.', '*Medo do quê, porra? De ti?'],
      r_mae: ['A mãe tá devendo dois cafés aqui.', 'Deixa a mãe quieta, que ela paga em dia.'],
      r_sorte: ['Sorte não tem em prateleira. Competência tem.', 'Sorte vendi toda ontem.'],
      r_oi: ['Oi, vivente. Vai querer o quê?', 'Buenas. Mesa pra um derrotado?'],
      r_elogio: ['Elogio não abate da conta.', 'Obrigada. Dez por cento de desconto na surra.', 'Que querid[o|a]. Desconfiei.'],
      r_riso: ['Ri, que o riso é cortesia.', 'Quem ri por último fecha o caixa.'],
      r_pergunta: ['Informação é cobrada à parte.', 'Tá no cardápio. Página do truco.', 'Paga e descobre.'],
      r_geral: ['Anotei. No caderno que eu não leio.', 'Aham. E vai jogar quando?', 'Isso é pedido ou desabafo?', 'Próximo!']
    },
    nico: {
      inicio: ['Cheguei! Pode começar a chorar!', 'Nunca perdi! Só hoje cedo. E ontem.', 'Senta aí que eu tô impossível!', 'Avisa em casa que tu vai demorar pra se recuperar!'],
      envido: ['Tô carregado!', 'Nem olhei as cartas!', 'Envido, enviado e entregue!', 'Tenho tanto ponto que virei crochê!'],
      real: ['Agora ficou bom!', 'Real! Tão real que parece mentira!', 'Caiu na real? Então cai!'],
      falta: ['Vai ou racha!', 'Falta envido! Vergonha também falta!', 'Tudo ou nada! Eu tenho nada! Ou tudo!'],
      flor: ['Olha o jardim!', 'Flor! E sem um espinho!', 'Virei floricultura, tchê!'],
      truco: ['Cai fora enquanto dá!', 'Que o mate tá esfriando!', 'E nem tremi!', 'TRUCO! Acordei o vizinho!', '*Truco, porra! Vem se for louco!'],
      retruco: ['Retruco! Eu truco até o eco!', 'Aumenta que é bom!', '*Retruco, caralho! Tá suando?'],
      vale4: ['VALE QUATRO! Segura o chapéu!', '*Quatro, porra! Liga pra tua família!'],
      quero: ['Mas é claro!', 'Quero até sem carta!', 'Quero dois! Tem pra viagem?', '*Quero, caralho! Tá achando o quê?'],
      correu_truco: ['Tava só te testando.', 'Vai, leva a esmola.', 'Não corri! Fui buscar gelo!', '*Puta que pariu, justo agora que eu blefei.', '*Tá bom, porra, tá bom. Leva.'],
      correu_envido: ['Meus pontos caíram na lavagem!', 'Deixei os pontos no outro casaco.', 'Não corri, dei ré!', '*Tenho ponto pra caralho. Só não aqui.'],
      ganhou_envido: ['Eu disse! Pela primeira vez era verdade!', 'Ponto, vírgula e exclamação!', 'Aprendeu a contar agora?', '*Chupa essa conta, caralho!'],
      perdeu_envido: ['Contei os pontos do outro lado!', 'Tava roubando pra mim e deu errado!', 'Minha calculadora é a lenha!', '*Porra, matemática nunca foi meu forte.'],
      tu_correu_truco: ['CORREU! E eu tinha um quatro! Ou não!', 'Olha a poeira que tu levantou!', 'Blefe? Que blefe? Que isso?', '*Cag[ão|ona]! Eu não tinha porra nenhuma! Será?'],
      tu_correu_envido: ['Obrigado pela preferência!', 'Eu tinha sete pontos! Ou trinta e três!', 'Medo de conta, é?', '*Arregou, caralho! Aqui é gritaria!'],
      tu_baralho: ['Fugiu pelo mato!', 'Volta aqui! Eu nem gritei ainda!'],
      ganhou_vaza: ['PÁ! Ouviu o estouro?', 'Vaza! É ordem!', 'Essa foi de olho fechado!', '*Toma, porra!'],
      perdeu_vaza: ['Foi de propósito! Estratégia!', 'Escorregou da mão!', 'Tá, mas a próxima é trovoada!', '*Ah, vai se catar, carta de merda!'],
      parda: ['Parda! Que nem a mentira que eu contei!', 'Empate é vitória de quem grita mais!'],
      ganhou_volta: ['Eu sou uma máquina! De mentir, mas máquina!', 'Trovoada chegou, molhou todo mundo!', 'Mais um feijão! Hoje tem carreteiro!', '*Aqui é o Nico, caralho!'],
      perdeu_volta: ['O sol bateu no meu olho! De noite!', 'Cadê o VAR dessa mesa?', 'Foi aquecimento! Agora vale!', '*Mas que caralho de azar!'],
      ganhou_flor: ['A tua flor levou uma geada!', 'Meu canteiro é maior!'],
      perdeu_flor: ['Pisaram na minha horta!', '*Porra, e eu tinha até adubado!'],
      demora: ['Dormiu? Morreu? Respira!', 'Eu já menti três vezes e tu não jogou!', 'Quer que eu jogue por ti? Eu jogo!', '*Joga, porra, tô criando raiz!'],
      estourou: ['PÉÉÉ! Tempo! Eu sou o cronômetro!', 'Ganhei do relógio e de ti!', '*Um minuto, porra! Dava pra casar e separar!'],
      h_raiva: ['AH É? Agora eu quero TUDO!', '*AGORA EU NÃO CORRO MAIS DE PORRA NENHUMA!', 'Trovoada armou! Sai de baixo!'],
      h_mimo: ['Eu sou bom mesmo! Olha esse perfil!', 'Continua! Fala do meu bigode!'],
      r_desculpa: ['Desculpo! Já nem lembro do quê!', 'Tá! Abraço! Truco! Brincadeira! Ou não!'],
      ganhou: ['Eu avisei, eu gritei, tu ficou!', 'Conta pra todo mundo! Se não contar, eu conto!', '*CAMPEÃO, PORRA! Cadê minha estátua?'],
      perdeu: ['Me distraí com um mosquito.', 'Perdi, mas perdi gritando!', '*Puta que pariu! Melhor de três!'],
      r_palavrao: ['Opa! Agora a conversa ficou boa!', 'Mais alto! O fundo do bolicho não ouviu!', '*Vai tu, porra! E leva teu baralho junto!', '*Me xingou bonito, caralho! Emoldura!', '*Vai se foder tu, em dobro! Vale quatro!'],
      r_provoca: ['Olha só! Acordou!', 'Grita direito, que isso foi um miado!', 'Eu provoco melhor até dormindo!'],
      r_ladrao: ['Ladrão não! Mentiroso! Respeita a categoria!', 'Se eu roubasse, eu ganhava mais!', '*Roubo o cacete! É talento!'],
      r_medo: ['Medo? Eu durmo de luz apagada! Quase sempre!', 'Trovoada não tem medo de chuvisco!', '*Medo é o caralho! Vem!'],
      r_mae: ['Minha mãe tá te ouvindo, hein!', 'Mãe não! Mãe é flor, vale três!'],
      r_sorte: ['Sorte não! Gritaria com método!', 'É sorte sim, e tá sobrando!'],
      r_oi: ['BUENAS! Tá surdo ou tá com medo?', 'Oi! Já tô ganhando? Ainda não? Já já!'],
      r_elogio: ['Fala de novo, que eu quero gravar!', 'Eu sei! Obrigado! Eu sei!', 'Ih, tá me amaciando!'],
      r_riso: ['HAHAHA! Do que a gente tá rindo?', 'Ri mais alto que eu, quero ver!'],
      r_pergunta: ['Tenho tudo! Ou nada! Próxima pergunta!', 'Só respondo na presença do meu mate!', 'Sim! Não! Talvez! Truco!'],
      r_geral: ['Não entendi nada e concordo!', 'Fala, fala, que eu tô inventando uma resposta!', 'Isso é código? Tá sinalizando pra quem?', 'Bah, profundo. Joga!']
    },
    bento: {
      inicio: ['Cheguei cantando e vou sair contando tento.', 'Rimo, bailo e jogo. Escolhe onde quer perder.', 'Puxa o banco, que a payada é longa.'],
      envido: ['Meu ponto vem no compasso.', 'Canto baixo, que é romântico.', 'Um versinho de envido pra ti.'],
      real: ['Agora com refrão!', 'Subi meio tom.', 'Esse é de encher salão.'],
      falta: ['Falta o último verso, e é teu.', 'Tudo ou nada, que a gaita não espera.'],
      flor: ['Três do mesmo naipe, trio afinado.', 'Trouxe flor. Onde tá a moça?'],
      truco: ['Truco no dois por quatro!', 'Rimou com muito, rimou com tunda.', 'Quero ver tu dançar essa.'],
      retruco: ['Bis! Bis!', 'Contracanto, tchê.'],
      vale4: ['Final apoteótico!', 'Quatro, que nem as patas do baile.'],
      quero: ['Aceito o convite pra dança.', 'Bora, que eu sei a letra.', '*Quero, caralho, e quero bis!'],
      correu_truco: ['Perdi o compasso.', 'Vou tomar um ar lá fora.', '*Que merda de carta desafinada.'],
      correu_envido: ['Fiquei sem rima.', 'Hoje só vim de acompanhamento.', '*Nem uma porra de um parzinho.'],
      ganhou_envido: ['Aplausos, por favor.', 'Contado e cantado.', '*Chupa essa, que é de mel, porra!'],
      perdeu_envido: ['Desafinei na conta.', 'Bonito, esse teu. Quem compôs?', '*Puta que pariu, por um ponto!'],
      tu_correu_truco: ['Saiu do baile antes da valsa!', 'Correu sem pagar a copa!', '*Cagou no salão e saiu de fininho.'],
      tu_correu_envido: ['Nem ouviu a segunda estrofe!', 'Tímido na conta, é?'],
      tu_baralho: ['Fim de show pra ti.', 'Apagou a luz do salão?'],
      ganhou_vaza: ['Essa foi no contrapé.', 'Primeira fila, por gentileza.', 'Olha o floreio!'],
      perdeu_vaza: ['Deixei tu solar um pouco.', 'Tropecei na espora.', '*Ô carta de bosta.'],
      parda: ['Dueto!', 'Empatou que nem par de botas.'],
      ganhou_volta: ['E o povo pede mais!', 'Rima rica, tento no bolso.', '*É disso que o povo gosta, porra!'],
      perdeu_volta: ['Verso manco. Acontece.', 'O gaiteiro me distraiu.', '*Caralho, que nota errada!'],
      ganhou_flor: ['Meu buquê é maior.'], perdeu_flor: ['Murchou a minha.', '*Leva a flor e a porra do vaso.'],
      demora: ['Dá tempo de eu compor um disco?', 'A gaita já cansou de esperar.', '*Joga, caralho, que o baile acaba!'],
      estourou: ['Acabou a música!', 'Perdeu a entrada!'],
      h_raiva: ['Agora a payada é séria.', '*Tu mexeu com o cantor errado, porra.'], h_mimo: ['Assim eu gravo um disco pra ti.', 'Continua, que eu faço a segunda voz.'],
      r_desculpa: ['Desculpado. Mas vira verso.', 'Passou. Que nem moda ruim.'],
      ganhou: ['Autógrafo só depois do carreteiro!', 'Essa vai virar milonga.'], perdeu: ['Perdi, mas com métrica.', '*Puta merda, me venceram no meu baile.'],
      r_palavrao: ['Isso não rima com nada!', 'Boca suja e mão vazia.', '*Vai tomar no cu em dó maior!', '*Palavrão com melodia, caralho! Assim ó!'],
      r_provoca: ['Bonito o verso. Copiou de quem?', 'Provocação boa tem rima.'], r_ladrao: ['Ladrão de corações, só.', '*Ladrão é o cacete, isso é ensaio!'],
      r_medo: ['Medo eu tenho é de microfonia.', 'Correr? De bota nova? Nunca.'], r_mae: ['Mãe é verso sagrado.'], r_sorte: ['Sorte é ensaio que ninguém viu.'],
      r_oi: ['Buenas e me espalho!', 'Oi! Já pediu a música?'], r_elogio: ['Assim eu coro. E eu corando ninguém vê.', 'Bondade tua. Continua.'],
      r_riso: ['Ri no tempo certo, pelo menos.', 'Hahaha! Essa vai pro repertório.'], r_pergunta: ['Respondo cantando, e tu não vai gostar.', 'Pergunta pro gaiteiro.'],
      r_geral: ['Isso dá uma milonga.', 'Fala mais, tô anotando a letra.', 'Bah. Profundo que nem poço.']
    },
    nena: {
      inicio: ['Senta, meu filho. Já comeu? Já vai apanhar.', 'Trouxe bolinho. E um facão pra cortar.', 'Joga direitinho, que a vó tá de olho.'],
      envido: ['Um pontinho de tricô.', 'A vó tem uns docinhos aqui.', 'Envido, meu anjo.'],
      real: ['Agora com cobertura.', 'Real, que nem a coroa que me deve respeito.'],
      falta: ['A vó vai limpar o prato.', 'Tudo, que eu durmo cedo.'],
      flor: ['Do meu jardim, meu bem.', 'Colhi hoje cedinho.'],
      truco: ['Olha o chinelo!', 'A vó tá pedindo com carinho. Por enquanto.', 'Truco, meu amor.'],
      retruco: ['Não responde pra mais velha.', 'Agora de cinta.'],
      vale4: ['Reza, meu filho.', 'Quatro netos, quatro tentos.'],
      quero: ['Claro que a vó quer.', 'Vem cá, me dá esse truco.', '*Quero, seu merdinha. Com todo o amor.'],
      correu_truco: ['Deixei a panela no fogo.', 'A vó tá sem os óculos.', '*Ai, que carta de merda, Deus me perdoe.'],
      correu_envido: ['Hoje a vó só tem farelo.', 'Fica pra ti, tu tá magrinho.'],
      ganhou_envido: ['Come tudinho.', 'A vó conta desde antes de ter número.', '*Toma, seu bostinha. Deus te abençoe.'],
      perdeu_envido: ['Que bonitinho, sabe somar.', 'Vou contar pra tua mãe.', '*Puta que pariu. Desculpa, Nossa Senhora.'],
      tu_correu_truco: ['Isso, foge que tá esfriando. Pega um casaco.', 'Medroso, mas educado.', '*Cagou nas fraldas, foi?'],
      tu_correu_envido: ['Nem quis ver o que a vó fez?', 'Come antes de correr!'],
      tu_baralho: ['Já vai? Leva um bolinho.', 'Cansou, meu anjo?'],
      ganhou_vaza: ['Essa a vó guarda no avental.', 'Mais um pontinho no crochê.'],
      perdeu_vaza: ['Pega, tu tá em fase de crescimento.', 'A vó deixou.', '*Merda. Digo, mel.'],
      parda: ['Dividam direitinho.', 'Empate. Que coisa fofa.'],
      ganhou_volta: ['Lavou, passou, ganhou.', 'Vai chorar? Tem lenço na gaveta.', '*A velha aqui é foda, meu filho.'],
      perdeu_volta: ['Tá de castigo.', 'Vou lembrar disso no Natal.', '*Filho duma égua de carta!'],
      ganhou_flor: ['A minha é regada todo dia.'], perdeu_flor: ['Pisou no meu canteiro.'],
      demora: ['Meu filho, a vó tem oitenta e seis.', 'Já fiz meia manga de blusão.', '*Joga, cacete, que a novela começou!'],
      estourou: ['Dormiu? Deixa que a vó cobre.', 'Tempo! Que nem bolo queimado.'],
      h_raiva: ['Cadê meu chinelo?', '*Agora tu vai ver a velha puta da cara.'], h_mimo: ['Ai, que amor. Quer mais um bolinho?', 'Tu é o meu preferido. Não conta pros outros.'],
      r_desculpa: ['A vó perdoa. O chinelo, não sei.', 'Dá um beijo aqui e joga.'],
      ganhou: ['Quem lava a louça é quem perde!', 'A vó avisou. Agora come.'], perdeu: ['Tá fora do testamento.', '*Que merda! E eu ainda fiz bolinho.'],
      r_palavrao: ['Vou lavar essa boca com sabão!', 'Olha a boca, que a vó ainda alcança a orelha.', '*Vai tomar no cu tu, meu anjo. E põe um casaco.', '*Aprendi essa em 1957, caralho. Inventa outra.'],
      r_provoca: ['Que abusado! Puxou o avô.', 'Fala isso perto do chinelo.'], r_ladrao: ['Ladrona? A vó? Só de coração.', '*Eu roubo é tua orelha, seu bosta.'],
      r_medo: ['Eu criei sete. Medo de quê?', 'Medo eu tenho é de corrente de ar.'], r_mae: ['Tua mãe merece ligação. Já ligou hoje?'], r_sorte: ['Sorte não, novena.'],
      r_oi: ['Oi, meu amor! Tá magrinho!', 'Buenas! Limpou os pés?'], r_elogio: ['Ai, para. Fala mais.', 'Que guri bem criado!'],
      r_riso: ['Ri, ri, que faz bem pra digestão.'], r_pergunta: ['Pergunta depois de comer.', 'A vó não ouviu. A vó nunca ouve essas.'],
      r_geral: ['Que bom, meu anjo. Joga.', 'Fala mais alto, tô sem o aparelho.', 'Aham. E a namorada?']
    },
    lauro: {
      inicio: ['Senta.', 'Atravessei a fronteira pra isso. Capricha.', 'Falo pouco. Ganho bastante.'],
      envido: ['Declaro uns pontos.', 'Sem nota.', 'Passa ou não passa?'],
      real: ['Mercadoria boa.', 'O preço subiu.'], falta: ['A carga inteira.', 'Tudo. Sem troco.'],
      flor: ['Importada.', 'Essa veio de Rivera.'],
      truco: ['Truco. Sem recibo.', 'Paga ou some.', 'Truco. Pensa bem.'],
      retruco: ['Mais caro agora.', 'Tu que pediu.'], vale4: ['Última oferta.', 'Quatro. Tranca a porteira.'],
      quero: ['Fechado.', 'Quero.', '*Quero, porra. Anda.'],
      correu_truco: ['Hoje não compensa.', 'Mudou o turno da guarda.', '*Mercadoria de merda. Passo.'], correu_envido: ['Carga vazia.', 'Fica com o troco.'],
      ganhou_envido: ['Conferido.', 'Entregue. Assina aqui.', '*Paga, caralho.'], perdeu_envido: ['Me passaram a perna.', '*Merda de balança viciada.'],
      tu_correu_truco: ['Bom negócio pra mim.', 'Correu na alfândega.', '*Se borrou na barreira.'], tu_correu_envido: ['Nem abriu a caixa.', 'Assustou com o preço?'],
      tu_baralho: ['Abandono de carga.', 'Boa viagem.'],
      ganhou_vaza: ['Passou.', 'Uma do lado de cá.'], perdeu_vaza: ['Perda calculada.', '*Bosta.'], parda: ['Fronteira seca.', 'Metade pra cada lado.'],
      ganhou_volta: ['Lucro.', 'Prazer em negociar.', '*É assim que se faz, porra.'], perdeu_volta: ['Anotado. Eu cobro depois.', '*Puta merda. Apreenderam tudo.'],
      ganhou_flor: ['A tua não passa na inspeção.'], perdeu_flor: ['Falsificaram a minha.'],
      demora: ['O caminhão tá ligado.', 'Tempo é mercadoria.', '*Anda logo, caralho.'], estourou: ['Prazo vencido.', 'Fechou a fronteira.'],
      h_raiva: ['Tu não devia ter dito isso.', '*Agora a conta vem em dobro, porra.'], h_mimo: ['Te faço um desconto.', 'Gostei de ti. Problema teu.'],
      r_desculpa: ['Aceito. Com juros.', 'Tá. Uma vez.'],
      ganhou: ['Negócio encerrado.', 'Se perguntarem, tu nunca me viu.'], perdeu: ['Isso não aconteceu.', '*Puta que pariu. Fui assaltado.'],
      r_palavrao: ['Guarda essa pra guarda.', 'Já ouvi pior em dois idiomas.', '*Vai à merda. Carajo.', '*Vai se foder. Sem nota fiscal.'],
      r_provoca: ['Hm.', 'Late, late.'], r_ladrao: ['Comerciante.', '*Ladrão é o imposto, porra.'],
      r_medo: ['Cruzei rio de noite. Joga.', 'Não trabalho com isso.'], r_mae: ['Não mete família no negócio.'], r_sorte: ['Logística.'],
      r_oi: ['Buenas.', 'Ninguém te seguiu, né?'], r_elogio: ['Obrigado. Não espalha.', 'Hm. Bom.'],
      r_riso: ['Não vi graça. Mas anotei.'], r_pergunta: ['Quem quer saber?', 'Sem comentários.'], r_geral: ['Hm.', 'Entendi. Não vi nada.', 'Fala menos. Joga mais.']
    }
  };

  /* o que o parceiro solta, qualquer um deles */
  const PARCERIA = {
    p_boa: ['Isso, parceir[o|a]!', 'Bah, que mão!', 'Assim eu até descanso.', 'Tu e eu contra o mundo!', '*Boa, caralho!', '*Que jogada do cacete!'],
    p_ruim: ['Deixa comigo a próxima.', 'Calma, que eu tenho plano.', 'Tu viu o meu sinal?', 'A gente busca.', '*Puta merda, parceir[o|a]!'],
    p_volta: ['Dá cá um abraço!', 'Feijão nosso!', 'Essa dupla vai longe.', '*Chupa, que é nossa, porra!'],
    p_xinga: ['Tô do teu lado, criatura!', 'Xinga pra lá, não pra cá!', '*Mira nos outros, porra!'],
    p_elogio: ['Fala isso pros de lá ouvirem.', 'Só jogo bem contigo.'],
    p_geral: ['Fala baixo, que eles escutam.', 'Disfarça e joga.', 'Entendi. Acho.']
  };

  const RECADOS = [
    ['Palavrão', 1, ['Puta que pariu!', 'Vai tomar no cu!', 'Joga logo, caralho!', 'Filh[o|a] da puta!', 'Vai se foder!', 'Que carta de merda!', 'Tu é cag[ão|ona], porra!', 'Baralho do caralho!', 'Engole essa, arrombad[o|a]!', 'Larg[o|a] pra caralho!', 'Guampud[o|a]!', 'Vai à merda!']],
    ['Provocar', 0, ['Isso aí é blefe!', 'Corre, que é teu esporte!', 'Tá com medo, tchê?', 'Paga pra ver!', 'Meu cusco joga melhor.', 'Tô com as duas mais altas.', 'Pede água!', 'Vai chorar no mate?']],
    ['Reclamar', 0, ['Que sorte é essa?', 'Só vem carta podre!', 'Essas cartas tão marcadas!', 'Ladr[ão|a]!', 'Embaralha direito isso!']],
    ['Na boa', 0, ['Buenas!', 'Bem jogado!', 'Tu joga muito!', 'Bah, essa doeu.', 'Te respeito, tchê.', 'Desculpa, foi mal.', 'kkkkkk']]
  ];

  const genero = (t, fem) => t.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, m, f) => (fem ? f : m));
  /* saco de frases: só repete depois de usar todas */
  const sacos = {}, ultima = {};
  function pega(rival, k, boca) {
    const todas = (PARCERIA[k] || FALAS[rival][k] || []).filter(t => boca || t[0] !== '*'); if (!todas.length) return '';
    const id = rival + k + boca; let l = sacos[id];
    if (!l?.length) {
      l = sacos[id] = todas.slice(); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
      if (l.length > 1 && l.at(-1) === ultima[id]) l.unshift(l.pop());
    }
    return genero(ultima[id] = l.pop(), false).replace(/^\*/, '');
  }

  /* entende por alto o que o jogador escreveu */
  const TIPOS = [
    ['r_ladrao', /ladr|roub|trapac|marcad|embaralh/], ['r_mae', /\bmae\b/],
    ['r_palavrao', /puta|\bput[ao]s?\b|caralh|porra|merda|\bcus?\b|\bcuz|fod[ae]|\bfude|foder|fdp|\bvsf\b|\bvtnc\b|\bpqp\b|bosta|arrombad|cacete|desgrac|cuza|corn[oa]|guampud|cagao|cagona|otari|babaca|idiota|imbecil|burr[oa]/],
    ['r_medo', /medo|corre|froux|arreg|cagao|cagona|pede agua|chorar/], ['r_sorte', /sorte|\blarg[oa]\b|carta podre|podre/],
    ['r_riso', /k{3,}|(ha){2,}|(he){2,}|(rs){2,}/], ['r_elogio', /bem jogad|boa jogad|parabens|joga muito|mandou bem|obrigad|valeu|essa doeu|gostei/],
    ['r_oi', /^(oi|ola|opa|buenas|bom dia|boa tarde|boa noite|e ai|fala)\b/], ['r_provoca', /blefe|blefa|mentir|paga|cusco|ganhar|perde|surra|duas mais altas|truco/], ['r_pergunta', /\?/]
  ];
  const limpo = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  /* xingar a jogada pode; atacar o que a pessoa é, ou mandar se matar, não entra na mesa */
  const BARRADO = /macac[oa]|criou?l[oa]|viad|veado|\bbich(a|ona)\b|baitol|sapatao|travec|retardad|mongol(oid|\b)|(se|te) mat[ae]\b/;
  const SERIO = /me matar|suicid|(quero|queria|vou) morrer|tirar a minha vida|acabar com a minha vida/;
  /* mede o recado: bom ou ruim, leve ou pesado, e se mexe com o brio */
  const PESADO = /filh[oa] da puta|\bfdp\b|toma\w* (no|na|nesse)( teu| seu| meio do)? ?cu|\bvtnc\b|\bvsf\b|(vai|va|pode) (se|te) fod|\b(se|te) fode|te foder|que te pariu|arrombad|desgrac|\btua mae\b|\bsua mae\b|lixo|verme/;
  const MEDIO = /ladr|trapac|roub|corn[oa]|guampud|cagao|cagona|otari|babaca|imbecil|idiota|burr[oa]|merda (pra|para) (ti|tu|voce)|vai a merda|a merda|vai cagar|nao (joga|sabe|presta|vale)|joga (mal|nada)|ruim|velh[oa] (chat|gaga|burr)/;
  const LEVE = /puta|caralh|porra|merda|bosta|cacete|\bcu\b|fod|sorte|podre|marcad|blefe|blefa|mentir|surra|cusco|chor/;
  const BRIO = /medo|corre|froux|arreg|pede agua|duvido|paga pra ver|cagao|cagona|cusco|chorar|tem coragem/;
  const OTIMO = /craque|\bfera\b|genio|mestre|admir|respeito|ador|\bamo\b|querid|lind[oa]|maravilh|\b(o|a) melhor\b|joga muito|gente boa|gente fina/, BOM = /bem jogad|boa jogad|\bboa\b|parabens|mandou bem|obrigad|valeu|essa doeu|gostei|abraco|\bmate\b.*\?|^(oi|ola|opa|buenas|bom dia|boa tarde|boa noite)\b/, PERDAO = /desculp|perdao|foi mal|me perdoa/;
  function tom(texto) {
    const t = limpo(texto), brio = BRIO.test(t);
    if (PESADO.test(t)) return { v: -1, peso: 3, brio };
    if (MEDIO.test(t)) return { v: -1, peso: 2, brio };
    if (PERDAO.test(t)) return { v: 1, peso: 2, brio: false, perdao: true };
    if (OTIMO.test(t)) return { v: 1, peso: 2, brio: false };
    if (BOM.test(t) && !brio) return { v: 1, peso: 1, brio: false };
    if (LEVE.test(t) || brio) return { v: -1, peso: 1, brio };
    return { v: 0, peso: 0, brio: false };
  }
  function responde(rival, texto, boca) {
    const t = limpo(texto);
    if (SERIO.test(t)) return { serio: 'Pausa no jogo. Se isso é sério, não fica só com isso: liga 188 (CVV), de graça, a qualquer hora, ou chama alguém de confiança agora.' };
    if (BARRADO.test(t)) return { barrado: 'Xingar a jogada pode. Esse tipo de coisa, na minha mesa, não.' };
    const m = tom(texto), tipo = m.perdao ? 'r_desculpa' : m.v > 0 && !/^(oi|ola|opa|buenas|bom dia|boa (tarde|noite))\b/.test(t) ? 'r_elogio' : (TIPOS.find(([, r]) => r.test(t)) || [m.v < 0 ? 'r_provoca' : 'r_geral'])[0];
    return { tom: m, fala: () => pega(rival, tipo, boca) };
  }
    /* no online: o que não entra na mesa, e a versão com asterisco pra quem não quer ver palavrão */
  const barra = texto => (SERIO.test(limpo(texto)) ? 'serio' : BARRADO.test(limpo(texto)) ? 'barrado' : '');
  const SUJO = /\bput[ao]s?\b|caralh|porra|merda|bosta|cacete|\bcu\b|\bcuz|fod[aei]|\bfude|\bfdp\b|\bvsf\b|\bvtnc\b|\bpqp\b|arrombad|cag(ao|ou|ona)|desgrac/;
  const limpa = texto => texto.split(/(\s+)/).map(p => (SUJO.test(limpo(p)) ? p[0] + '*'.repeat(Math.max(2, p.length - 1)) : p)).join('');
  return { pega, responde, tom, barra, limpa, RECADOS, genero, FALAS };
})();
if (typeof module !== 'undefined') module.exports = Prosa;
