# Arquitetura do NEON RUSH

O jogo usa módulos JavaScript nativos. Não precisa de framework, bundler, servidor de produção ou pacotes externos. A pasta `dist` continua pronta para hospedagem estática no GitHub Pages. O Node serve somente para desenvolvimento e testes.

## Mapa do projeto

```text
dist/
  index.html                 Estrutura das telas
  style.css                  Aparência e adaptação a celular
  js/
    main.js                  Inicialização no navegador
    app.js                   Conecta todos os componentes
    core/
      config.js              Balanceamento e estados da partida
      session.js             Partida, comandos e ordem dos sistemas
      loop.js                Relógio com passos fixos de 1/60 s
      spatial-grid.js        Busca espacial para colisões
      math.js                Cálculos compartilhados
    content/
      enemies.js             Catálogo e criação de inimigos
      upgrades.js            Catálogo e seleção de melhorias
    systems/
      movement.js            Movimento do jogador e inimigos
      spawning.js            Aparição da horda
      combat.js              Mira, tiros, colisões, dano e mortes
      progression.js         Coleta de energia
    platform/
      input.js               Teclado e toque convertidos em um vetor
      audio.js               Adaptador de Web Audio
      storage.js             Adaptador de recordes no navegador
    rendering/
      canvas-renderer.js     Desenha o estado da partida
      effects.js             Partículas e tremor de câmera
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

`GameSession` e os sistemas não acessam `window`, `document`, Canvas ou armazenamento. Recebem o tempo decorrido, o vetor de movimento e o tamanho da tela. A fonte de aleatoriedade é injetada no construtor para permitir simulações reproduzíveis.

O fluxo de cada passo é: mover jogador → gerar inimigos → mover inimigos → disparar → atualizar tiros e colisões → resolver dano/mortes → coletar energia → oferecer evolução. A ordem está explícita em `session.js`.

Os sistemas emitem eventos como `shot`, `kill`, `damaged`, `energy` e `ended`. `GameApp` consome esses eventos para tocar sons, gerar partículas e salvar recordes. Desativar áudio ou mudar o visual não interfere nas regras nem nos números aleatórios usados pela horda.

Estados: `home → playing → paused/upgrade/ended`. Comandos validam o estado atual: não é possível dar dash durante uma pausa nem aplicar uma melhoria que não foi oferecida. Energia acumulada pode oferecer vários níveis, sempre exigindo uma escolha por nível.

`GameLoop` acumula tempo e avança a simulação em passos de 1/60 de segundo. Desenhar a 30, 60 ou 120 FPS mantém a mesma velocidade. Atrasos muito longos são limitados a 0,1 s por quadro; trocar de aba pausa a partida em vez de recuperar o tempo perdido.

## Como acrescentar conteúdo

**Balanceamento:** altere `core/config.js`. Duração, velocidade inicial, vida, dash e atributos da arma ficam centralizados.

**Novo inimigo com perseguição:** adicione uma definição em `content/enemies.js`, antes do inimigo normal. Defina `minElapsed`, `threshold`, `radius`, `health`, `healthInterval`, `speed`, `experience` e `visual`. `threshold` é o limite cumulativo de probabilidade, entre 0 e 1; a primeira definição elegível vence. O renderizador usa cor, preenchimento, número de lados e rotação do catálogo. Para comportamentos diferentes de perseguição, acrescente uma estratégia ao sistema de movimento e testes desse comportamento.

**Nova melhoria:** adicione um objeto em `content/upgrades.js` com `id` único, `name`, `symbol`, `desc` e `apply(player)`. Use `available(player)` se houver limite. A seleção e a tela passam a considerar esse objeto automaticamente. Nomes exibidos podem mudar sem quebrar a identificação da melhoria.

**Novo efeito:** trate o evento em `rendering/effects.js` ou `platform/audio.js`. Para um novo acontecimento de jogo, emita um evento no sistema responsável. Não coloque lógica de dano dentro do renderizador.

**Novo modo de jogo:** hoje existe apenas sobrevivência por cinco minutos. Para outro objetivo, extraia a condição de término e o balanceamento para uma definição de modo recebida por `GameSession`; mantenha os sistemas que forem comuns. Essa extensão ainda não está implementada.

## Colisões e desempenho

A grade divide a arena em células. Cada inimigo é inserido em todas as células que seu raio ocupa. Para cada tiro, consultamos só as células atravessadas pelo segmento, eliminando candidatos duplicados. Isso reduz comparações com inimigos distantes; no pior caso, muitos inimigos na mesma região ainda exigem várias comparações.

A interseção segmento/círculo considera o caminho inteiro percorrido pelo tiro e escolhe o primeiro alvo. Assim, projéteis rápidos não atravessam inimigos pequenos entre dois passos. Partículas, inimigos e cristais continuam com limites explícitos.

O limite da horda começa em 40 e cresce até 200 em 210 segundos. O intervalo entre aparições diminui de 0,85 para 0,16 segundo ao longo de 270 segundos. Uma partida maior gera mais inimigos no total, sem manter todos os inimigos já gerados em memória.

Os limites estão em `CONFIG`: 200 inimigos, 128 tiros, 700 cristais e 350 partículas. A grade reaproveita seus arrays de células, e os tiros reutilizam uma coleção de candidatos por passo. Sem tiros ativos, não reconstruímos o índice. As partículas sobreviventes são compactadas no mesmo array.

O renderizador descarta desenhos fora da área visível com margem e limita o Canvas a 1,6 milhão de pixels. Acima de 100 inimigos ativos, desliga o desfoque de brilho de inimigos, cristais e tiros; o personagem mantém o destaque. Essas decisões não eliminam inimigos, alteram colisões ou mudam a dificuldade.

## Testes e limites

`npm test` usa o executor nativo do Node. Os testes importam os módulos reais, sem modificar strings de código ou expor variáveis privadas por substituição. A suíte cobre estados, isolamento de partidas, movimento, dash, upgrades, colisões, recordes bloqueados, taxas de quadros, ciclo de vida da aplicação e respostas HTTP.

O teste de integração usa uma interface de navegador simulada e IDs do HTML real. Ele não substitui teste visual em navegador nem teste de toque em um aparelho real.

A arquitetura organiza e permite ampliar um jogo de um jogador. Não inclui multiplayer, servidor autoritativo, contas, ranking online ou persistência na nuvem. Esses recursos exigiriam componentes adicionais.
