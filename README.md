# NEON RUSH

Arena de sobrevivência em HTML, CSS e JavaScript, sem dependências de execução. Abra `dist/index.html` ou sirva a pasta `dist` com um servidor estático.

Sobreviva por três minutos. WASD/setas ou controle por toque movem o personagem. Espaço ou o botão de arrancada dão um impulso com breve invulnerabilidade. Os disparos são automáticos. Colete os cristais para escolher melhorias. P/Esc ou o botão de pausa pausam a partida. Trocar de aba também pausa.

O recorde é local ao navegador, sem ranking online. O jogo não faz chamadas de IA: a IA ajudou a criar o projeto. Não há bibliotecas externas de jogo; as fontes do Google são opcionais, com alternativas locais.

Arquivos: `index.html` organiza as telas; `style.css` define o visual e adapta o layout; `game.js` contém controles, regras e desenho no Canvas.

## GitHub Pages

O workflow `.github/workflows/pages.yml` verifica as regras e publica somente `dist/` quando a branch `main` recebe atualizações. No repositório, configure **Settings → Pages → Source → GitHub Actions**. A URL publicada aparece na execução do workflow e em Settings → Pages.

A pasta `.openai/` pertence à tentativa de hospedagem Sites e é ignorada pelo Git. Ela não é necessária para GitHub Pages.
