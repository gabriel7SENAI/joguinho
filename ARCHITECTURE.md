# Arquitetura do NEON RUSH

O jogo usa módulos JavaScript nativos. Não precisa de framework, bundler, servidor de produção ou pacotes externos. A pasta `dist` continua pronta para hospedagem estática no GitHub Pages. O Node serve somente para desenvolvimento e testes.

## Mapa do projeto

```text
dist/
  index.html                 Estrutura das telas
  style.css                  Aparência, transições e adaptação a celular
  js/
    main.js                  Inicialização no navegador
    app.js                   Conecta todos os componentes
    core/
      config.js              Balanceamento e estados da partida
      session.js             Partida, comandos e ordem dos sistemas
      mission.js             Condições de vitória
      loop.js                Relógio com passos fixos de 1/60 s
      spatial-grid.js        Busca espacial para colisões
      math.js                Cálculos compartilhados
    content/
      enemies.js             Catálogo e criação de inimigos
      upgrades.js            Catálogo e seleção de melhorias
      weapons.js             Armas iniciais e atributos dos níveis
    systems/
      movement.js            Movimento do jogador e inimigos
      spawning.js            Aparição da horda
      combat.js              Mira, tiros, colisões, dano e mortes
      powers.js              Supernova, plasma e fila de explosões
      weapons.js             Armas automáticas, minas, lança e corrente
      hazards.js             Marcações de área e pressão contra imobilidade
      player-damage.js       Dano ao jogador, escudo e invulnerabilidade
      progression.js         Coleta de energia
    platform/
      input.js               Teclado e toque convertidos em um vetor
      audio.js               Adaptador de Web Audio
      storage.js             Adaptador de recordes no navegador
    rendering/
      canvas-renderer.js     Desenha o estado da partida
      effects.js             Partículas, ondas, ecos e efeitos temporários de armas
      motion.js              Easing e pulsos compartilhados pela apresentação
      sprite-atlas.js        Imagens de formas e brilhos calculadas uma vez
      quality.js             Qualidade gráfica adaptada à cadência de quadros
      weapon-renderer.js     Armas equipadas, escudo e efeitos de combate
      hazard-renderer.js     Avisos de perigo e indicadores de elites
    ui/
      game-view.js           Telas, HUD e escolhas
      format.js              Formatação de tempo e pontos
scripts/
  serve.mjs                  Servidor local restrito a dist/
  check.mjs                  Verifica imports e arquivos públicos
tests/                       Testes das regras, integração e servidor
```

## Como as peças conversam

```mermaid
flowchart LR
  Input[Teclado / toque] --> App[GameApp]
  Loop[GameLoop] --> App
  App --> Session[GameSession]
  Session --> Systems[Sistemas de jogo]
  Systems --> World[Estado da partida]
  Catalog[Catálogos] --> Systems
  Session --> Events[Eventos da partida]
  Events --> App
  App --> View[Telas e HUD]
  App --> Audio[Áudio]
  App --> Storage[Recorde local]
  World --> Renderer[CanvasRenderer]
  App --> Effects[Efeitos visuais]
  Effects --> Renderer
```

`GameSession` e os sistemas não acessam `window`, `document`, Canvas ou armazenamento. Recebem o tempo decorrido, o vetor de movimento e o tamanho da tela. A fonte de aleatoriedade é injetada no construtor para permitir simulações reproduzíveis; por padrão, simulação, efeitos e tremor usam fluxos independentes criados por `createRandom`.

O fluxo de cada passo é: mover jogador → gerar inimigos → mover inimigos → disparar → atualizar armas automáticas → atualizar poderes → atualizar tiros e colisões → resolver dano/mortes → atualizar perigos → verificar derrota → coletar energia → verificar objetivos no fim do tempo ou oferecer evolução. A ordem está explícita em `session.js`.

`core/mission.js` exige o tempo completo, 250 eliminações e quatro elites derrotados. O contador `eliteKills` é atualizado na mesma resolução de mortes que `kills`. No fim do tempo, metas incompletas produzem derrota com motivo `objectives`, exibida como missão incompleta. Completar metas antes do relógio terminar não encerra a partida. Dano fatal no último passo é resolvido antes de declarar vitória.

Os sistemas emitem eventos como `shot`, `kill`, `damaged`, `energy` e `ended`. `GameApp` consome esses eventos para tocar sons, gerar partículas e salvar recordes. Desativar áudio ou mudar o visual não interfere nas regras nem nos números aleatórios usados pela horda.

Estados: `home → playing → paused/upgrade/ended`. Comandos validam o estado atual: não é possível dar dash durante uma pausa nem aplicar uma melhoria que não foi oferecida. Energia acumulada pode oferecer vários níveis, sempre exigindo uma escolha por nível.

`GameLoop` acumula tempo e avança a simulação em passos de 1/60 de segundo. Desenhar a 30, 60 ou 120 FPS mantém a mesma velocidade. Atrasos muito longos são limitados a 0,1 s por quadro; trocar de aba pausa a partida em vez de recuperar o tempo perdido.

O loop fornece ao renderizador a fração de tempo entre passos. As posições anteriores e atuais de jogador, câmera, inimigos, tiros e cristais são interpoladas apenas no desenho, evitando saltos em monitores com cadência diferente de 60 Hz. Colisões e regras continuam usando as posições atuais da simulação.

A apresentação usa o tempo decorrido da partida para pulsos, entradas, rastros e avisos; por isso a decoração congela em pausa, evolução e resultado. `motion.js` concentra apenas easing e pulsos. Jogador e inimigos recebem deformações de movimento, impacto e entrada; armas e perigos têm animações próprias. Ecos de morte e imagens da arrancada são limitados a 24 e 10 objetos, com redução adicional por qualidade. `prefers-reduced-motion` remove tremor, imagens residuais e rotação decorativa, preservando feedback essencial e informação de perigo. A interface usa transições CSS e pulsos Web Animations sem participar da simulação.

## Como acrescentar conteúdo

**Balanceamento:** altere `core/config.js`. Duração, velocidade inicial, vida, dash e atributos da arma ficam centralizados.

**Novo inimigo com perseguição:** adicione uma definição em `content/enemies.js`, antes do inimigo normal. Defina `minElapsed`, `threshold`, `radius`, `health`, `healthInterval`, `speed`, `experience` e `visual`. `threshold` é o limite cumulativo de probabilidade, entre 0 e 1; a primeira definição elegível vence. O renderizador usa cor, preenchimento, número de lados e rotação do catálogo. Para comportamentos diferentes de perseguição, acrescente uma estratégia ao sistema de movimento e testes desse comportamento.

**Nova melhoria:** adicione um objeto em `content/upgrades.js` com `id` único, `name`, `symbol`, `desc` e `apply(player)`. Use `available(player)` se houver limite. A seleção e a tela passam a considerar esse objeto automaticamente. Nomes exibidos podem mudar sem quebrar a identificação da melhoria. Reparo de emergência usa esse limite para permitir no máximo três escolhas por partida.

Os poderes especiais usam `kind: 'power'`, `stat`, `maxRank` e `describe(player)` para mostrar o próximo nível. A seleção garante ao menos um poder disponível entre as três cartas, sem repetir opções. A mecânica de um novo poder deve ser implementada em um sistema e coberta por testes; adicionar apenas o texto ao catálogo não cria um comportamento de combate.

`content/weapons.js` define as sete armas iniciais e funções de atributos. `GameSession.start(weaponId)` valida o identificador e equipa apenas a arma escolhida no nível 1. A tela inicial passa essa opção à aplicação, e reiniciar mantém a mesma escolha. Armas adicionais são cartas de `kind: 'weapon'`; melhorias de suporte usam `kind: 'passive'`, pré-requisitos e o mesmo limite de três níveis. Todas as armas podem coexistir.

As espadas começam em duas posições opostas e evoluem até três objetos persistentes. Guardam posições do centro, da base e da ponta no passo anterior e no atual. A colisão verifica todo o comprimento da espada e as bordas percorridas entre passos, depois de um filtro de distância. Cada inimigo tem um intervalo mínimo entre cortes; o acerto aplica empurrão e no máximo quatro eventos de impacto por passo. Rastros e impactos usam o orçamento comum de 16 efeitos de arma.

O chicote consulta um cone à frente, orientado para o alvo próximo; Tesla consulta um círculo e aplica empurrão. Essas armas não criam projéteis e emitem apenas um evento visual por ataque ou passo com acerto. Alcance e Overdrive alteram atributos compartilhados; congelamento mantém o atributo de velocidade base e aplica um fator temporário. Vampirismo é resolvido com as mortes; o escudo é consumido nas colisões e recarregado pelo relógio da partida. Nenhum desses relógios avança durante pausa ou escolha de melhoria.

Chicote e Tesla mantêm o relógio em zero quando estão prontos sem alvos. O intervalo de recarga só é iniciado ao executar um ataque com alvo válido. A seleção do alvo do chicote considera o raio do inimigo, como a sua verificação de acerto.

Minas são plantadas na posição anterior do jogador somente quando há deslocamento real. Ficam 0,65 segundo armando e depois explodem por proximidade, causando dano em todos os inimigos dentro da área; o estado limita a coleção a seis minas. A lança acumula carga normalizada enquanto houver um alvo no alcance e, ao completar, usa interseção segmento/círculo para perfurar vários inimigos sem criar projéteis. A corrente escolhe o alvo mais próximo, salta para inimigos ainda não atingidos e reduz o dano a cada salto, com no máximo quatro alvos. Essas armas emitem eventos de apresentação, mas o desenho não participa das regras.

`spawnBullet` é a fábrica comum do tiro primário e da Supernova, com o mesmo orçamento global de 128 tiros. A perfuração guarda até três referências a inimigos já atravessados, evitando dano repetido dentro do mesmo alvo, e processa no máximo quatro contatos por passo. O plasma identifica cada arrancada por um contador e só atinge cada inimigo uma vez por arrancada.

Mortes com Reação em cadeia alimentam uma fila de até 200 explosões. `powers.js` processa no máximo oito por passo; novas mortes entram na resolução seguinte, sem recursão. A apresentação limita os anéis a 32 e usa o mesmo orçamento de partículas e áudio do restante do jogo. A qualidade gráfica nunca desliga o dano dos poderes.

**Novo efeito:** trate o evento em `rendering/effects.js` ou `platform/audio.js`. Para um novo acontecimento de jogo, emita um evento no sistema responsável. Não coloque lógica de dano dentro do renderizador.

**Novo modo de jogo:** hoje existe uma missão de cinco minutos com metas de eliminações e elites, verificadas em `core/mission.js`. Para vários modos selecionáveis, receba uma definição de regras e balanceamento em `GameSession`, mantendo os sistemas comuns. Essa extensão ainda não está implementada.

`hazards.js` mantém até 12 áreas estáticas com idade, aviso, dano e detonação única. Um aviso novo inicia em idade zero, tem um segundo completo e continua existindo após a morte de quem o lançou. A simulação não avança essas áreas em pausa ou evolução. `player-damage.js` compartilha invulnerabilidade e escudo entre contato e área, evitando dano duplicado por zonas simultâneas.

Elites perseguem até 300 unidades, recuam abaixo de 210 e se deslocam lateralmente entre essas distâncias. Lançam marcações até 650 unidades, com intervalo de 4,2 segundos. A pressão da arena começa em 20 segundos: uma janela de 2,5 segundos sem acumular 140 unidades de deslocamento e 0,65 segundo de movimento ativo habilita marcações a cada 2,5 segundos, com três pontos de dano. Dash não conta como movimento ativo, e microMovimento de ida e volta não sustenta a janela. Movimentar-se de verdade reinicia a contagem, mas não cancela uma área já avisada. Isso impede usar espadas, dash ou pequenas oscilações como proteção permanente contra todos os ataques. Os testes cobrem builds paradas e partidas naturais completas sem movimento, com microMovimento e somente dash.

## Colisões e desempenho

A grade divide a arena em células. Cada inimigo é inserido em todas as células que seu raio ocupa. Para cada tiro, consultamos só as células atravessadas pelo segmento, eliminando candidatos duplicados. Isso reduz comparações com inimigos distantes; no pior caso, muitos inimigos na mesma região ainda exigem várias comparações.

A interseção segmento/círculo considera o caminho inteiro percorrido pelo tiro e escolhe o primeiro alvo. Assim, projéteis rápidos não atravessam inimigos pequenos entre dois passos. Partículas, inimigos e cristais continuam com limites explícitos.

Cristais recém-gerados recebem `pickupDelay` de 0,3 segundo, definido em `CONFIG.energy.dropDelay`. Durante esse intervalo não são atraídos nem coletados. Depois seguem a regra normal de magnetismo. O desenho combina halo em cache com um corpo vetorial de raio 6 (comum) ou 9 (valioso), contorno claro e centro branco, acima dos inimigos e abaixo do jogador. A redução de qualidade afeta o halo, sem suprimir o corpo do cristal.

O limite da horda começa em 40 e cresce até 200 em 210 segundos. O intervalo entre aparições diminui de 0,85 para 0,16 segundo ao longo de 270 segundos. O raio de spawn depende da viewport, mas tem teto de 620 unidades para não dar tempo extra apenas pela tela maior. Uma partida maior gera mais inimigos no total, sem manter todos os inimigos já gerados em memória.

`CONFIG.difficulty` configura elites e invasões. A partir de 45 segundos, um tanque elite pode ocupar uma vaga normal na próxima geração: tem 3× a vida do tanque da mesma etapa, raio 25% maior, velocidade 12% maior, recompensa 4× maior e dois pontos de dano por contato. O dano de contato comum e elite aumenta em faixas de dois minutos. Há no máximo três elites vivos e ao menos 45 segundos entre suas aparições. O halo existente é dimensionado, sem criar novas variantes em cache. Um contorno dourado e uma barra mostram sua condição.

A partir de 60 segundos, os primeiros 12 segundos de cada minuto multiplicam o intervalo de geração por 0,72. São invasões com avisos de início, mantendo o limite de inimigos. Elites e invasões emitem eventos para a apresentação; a geração não acessa DOM ou áudio.

Os limites estão em `CONFIG`: 200 inimigos, 128 tiros, 700 cristais, até 180 partículas, 32 ondas, 24 ecos de morte e 10 imagens da arrancada. As minas têm limite próprio de seis objetos, e chicote, lança e corrente compartilham o orçamento de 16 efeitos de arma. A grade reaproveita seus arrays de células, e os tiros reutilizam uma coleção de candidatos por passo. Sem tiros ativos, não reconstruímos o índice. As partículas sobreviventes são compactadas no mesmo array.

O renderizador descarta desenhos fora da área visível com margem e limita o Canvas a 1 milhão de pixels e DPR de 1,25. As 18 variantes de halos e cristais são preparadas em pequenos Canvas antes da partida. O Canvas principal copia esses halos sem recalcular desfoque por objeto e desenha os corpos, contornos e núcleos dos atores como vetores. O núcleo do personagem gira no sentido oposto ao corpo. Tiros e marcas da grade são desenhados em lotes. O teste com navegador simulado valida o uso do cache, mas não mede seu custo real na GPU.

`RenderQuality` observa intervalos de quadros durante a partida. Depois de ao menos 1,5 segundo e 30 amostras com média acima de 24 ms, reduz um nível. Os níveis solicitam escalas de resolução de 1, 0,8 e 0,65 e limites de partículas de 180, 108 e 54. A resolução resultante nunca desce abaixo de DPR 1, exceto se o teto de pixels já obrigar isso em uma tela muito grande. A recuperação exige pelo menos 10 segundos de janelas estáveis com média abaixo de 18 ms. Pausas não entram nessa medição. Acima de 100 inimigos ou nos níveis reduzidos, os cristais usam imagens sem brilho; personagem e inimigos mantêm seus halos pré-calculados, contornos e núcleos. Nenhuma dessas decisões elimina inimigos, altera colisões ou muda a dificuldade.

A interface só reescreve os valores que mudaram. HUD, cartas, resultados, corações, XP, recarga da arrancada e avisos têm entradas ou pulsos; `body[data-phase]` e `data-visible` expõem os estados ao CSS. O áudio limita vozes simultâneas a oito e agrupa coletas ocorridas em intervalos curtos, desconectando os nós ao terminar. A vinheta sobreposta fica oculta durante a partida, e as janelas não usam filtro de desfoque sobre o cenário.

## Testes e limites

`npm test` usa o executor nativo do Node. Os testes importam os módulos reais, sem modificar strings de código ou expor variáveis privadas por substituição. A suíte cobre estados, isolamento de partidas, movimento, dash, upgrades, colisões, recordes bloqueados, taxas de quadros, ciclo de vida da aplicação e respostas HTTP. Também simula partidas naturais completas com todas as armas: estratégias paradas, microMovimento e somente dash precisam perder, enquanto um jogador-robô que se move, desvia e coleta energia precisa conseguir vencer.

O teste de integração usa uma interface de navegador simulada e IDs do HTML real. Ele não substitui teste visual em navegador nem teste de toque em um aparelho real.

A arquitetura organiza e permite ampliar um jogo de um jogador. Não inclui multiplayer, servidor autoritativo, contas, ranking online ou persistência na nuvem. Esses recursos exigiriam componentes adicionais.
