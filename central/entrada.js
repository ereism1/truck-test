/* Convite antigo apontava pra raiz do site (/#sala=CODIGO). O jogo agora mora em /truco/. */
if (/^#sala=/.test(location.hash)) location.replace('truco/' + location.hash);
