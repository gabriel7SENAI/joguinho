# NEON RUSH

Arena de sobrevivência para celular e PC, feita com JavaScript modular, HTML, CSS e Canvas. Para vencer, sobreviva cinco minutos, elimine pelo menos **250 inimigos** e derrote **quatro elites**. Os objetivos aparecem antes de começar e no HUD; somente fugir até o relógio acabar termina como missão incompleta.

Escolha uma das sete armas antes de entrar na arena:

- **Disparador:** mira e tiros automáticos no inimigo mais próximo.
- **Lâminas orbitais:** começa com duas espadas longas opostas. Toda a lâmina corta, causa dano e empurra; evolui até três espadas maiores e mais rápidas.
- **Chicote de plasma:** golpes em arco atingem grupos à frente.
- **Pulso Tesla:** ondas elétricas acertam e empurram inimigos ao redor.
- **Minas de neon:** planta minas no rastro; elas armam e explodem por proximidade, atingindo grupos. Há no máximo seis minas ativas.
- **Lança de ruptura:** carrega sobre um alvo e dispara uma linha de energia que perfura todos os inimigos na trajetória.
- **Corrente de raios:** salta entre inimigos próximos com dano decrescente, atingindo até quatro alvos por descarga.

As seis alternativas começam **sem disparador**. Durante a partida, as cartas permitem adicionar armas ao arsenal e evoluir cada uma até o nível 3. Uma partida pode combinar as sete.

Chicote e Tesla só gastam a recarga quando há alvo ao alcance. Se a área estiver vazia, ficam prontos para atacar assim que um inimigo entrar. A lança também só carrega quando encontra um alvo; minas só são plantadas enquanto o jogador realmente se move.

Há ainda cinco melhorias com três níveis cada: **Alcance colossal**, **Overdrive**, **Bobina criogênica**, **Vampirismo** e **Escudo regenerativo**. As três primeiras melhoram as armas de contato e o Pulso Tesla; vampirismo cura por eliminações, e o escudo bloqueia um golpe antes de recarregar. Melhorias exclusivas do disparador só aparecem quando ele está equipado. **Reparo de emergência** pode ser escolhido no máximo três vezes por partida.

Além das melhorias básicas, existem quatro poderes com três níveis cada:

- **Agulhas de neon:** tiros atravessam inimigos e podem atingir outros atrás deles.
- **Supernova:** rajadas automáticas em 360°, que também recebem perfuração.
- **Reação em cadeia:** inimigos eliminados explodem e podem detonar outros.
- **Rastro de plasma:** a arrancada causa dano e recarrega mais rápido.

Enquanto houver algum poder especial disponível, pelo menos uma das três cartas de evolução oferece um deles. Os poderes equipados aparecem no HUD, e as cartas mostram o próximo nível e seu efeito.

Quem começa com o disparador também recebe uma arma alternativa entre as opções de evolução enquanto ainda não tiver uma.

Cristais de energia aparecem após eliminar inimigos. Ficam no chão por pelo menos 0,3 segundo antes de o ímã agir, têm contorno claro e continuam visíveis na qualidade gráfica baixa. Cristais maiores valem mais experiência.

## Dificuldade

Elites começam a chegar após 45 segundos, com intervalo mínimo de 45 segundos e no máximo três vivos. São maiores, têm contorno dourado e barra de vida, deixam mais experiência e mantêm distância para lançar ataques de área. Setas douradas indicam os que estiverem fora da tela. Precisam de uma vaga no limite normal da horda para aparecer.

**Saia dos círculos vermelhos:** a marcação fica fixa e avisa por um segundo antes de causar dano. Ela não desaparece se o elite morrer depois de lançar o ataque. Escudo e invulnerabilidade da arrancada funcionam; espadas não bloqueiam ataques no chão.

Depois dos primeiros 20 segundos, uma janela de 2,5 segundos sem deslocamento suficiente passa a atrair ataques da arena. Eles causam três pontos de dano e repetem enquanto o jogador ficar quase parado. MicroMovimento de ida e volta e dash periódico não cancelam essa pressão; é preciso manter reposicionamento real. Ainda é necessário derrotar os elites e cumprir a meta de eliminações.

A partir de um minuto, os primeiros 12 segundos de cada minuto são uma **invasão**, com aparições mais frequentes e aviso na tela. O teto de 300 inimigos permanece. As espadas mantêm a área de corte completa, mas têm intervalo maior entre acertos e menor empurrão, especialmente contra elites. O dano de contato comum aumenta a cada dois minutos, e a distância de spawn tem teto para que telas maiores não deem tempo extra.

A horda começa com 60 e cresce gradualmente até 300 inimigos simultâneos. Tiros, cristais, partículas e a resolução do Canvas têm limites; objetos fora da tela continuam na simulação, mas não são desenhados. Halos e cristais usam imagens em cache; o personagem e os inimigos mantêm corpos e contornos vetoriais. O movimento é interpolado entre os passos da simulação, e a qualidade gráfica reduz resolução e partículas quando a taxa de quadros fica baixa por um período contínuo, preservando a nitidez mínima e o brilho dos atores. O texto da interface mantém sua resolução normal.

As animações Ultra Arcade incluem impacto, entrada, morte, arrancada, projéteis, cristais, armas, perigos, HUD e menus. A decoração do mundo congela durante pausa e escolhas. Quem ativa movimento reduzido no sistema continua recebendo feedback de combate e avisos, sem tremor, imagens residuais ou rotação decorativa.

## Jogar e desenvolver

Use Node.js 24 ou superior. Não é necessário instalar dependências.

```powershell
cd C:\Users\476849624\Documents\codex\neon-rush
npm.cmd start
```

Abra **http://localhost:5173**. No Windows, `JOGAR.bat` inicia o servidor e abre o navegador. Mantenha o terminal aberto durante a partida e use Ctrl+C para encerrar.

Os módulos precisam ser servidos por HTTP: abrir `dist/index.html` diretamente como arquivo não carrega esta versão. Isso não afeta o GitHub Pages, que já serve por HTTPS.

Para encerrar uma tentativa, abra a pausa pelo botão **Ⅱ** (ou P/Esc no PC) e escolha **Sair da partida**. A opção também aparece durante a escolha de melhorias. Você volta à tela inicial com a arma selecionada e o recorde preservados; o progresso da tentativa é descartado.

**PC:** WASD ou setas para mover; espaço para arrancada; P/Esc para pausar. **Celular:** controle virtual e botão de arrancada. Os ataques são automáticos. Trocar de aba pausa a partida. O recorde fica salvo no navegador do aparelho.

## Estrutura e evolução

Leia [ARCHITECTURE.md](ARCHITECTURE.md) para entender o fluxo e acrescentar conteúdo. Comece pelos catálogos de [inimigos](dist/js/content/enemies.js) e [melhorias](dist/js/content/upgrades.js). Os valores gerais ficam em [config.js](dist/js/core/config.js).

O núcleo não depende das telas, áudio ou armazenamento. O loop usa passos fixos, e as colisões consultam uma grade espacial. A interface e os efeitos consomem o estado e os eventos da partida.

## Verificar

```powershell
npm.cmd run check
npm.cmd test
```

Para simular cinco minutos e medir o custo de CPU das regras, execute `node scripts/benchmark.mjs`. Use `node scripts/benchmark.mjs --stress` para carga artificial com 300 inimigos, 700 cristais e efeitos no limite. Essas medições não representam FPS nem desempenho gráfico no celular.

Acrescente `--powers` para simular com os quatro poderes no nível máximo. Explosões são limitadas a oito detonações por passo e 32 anéis visuais, compartilhando os limites existentes de tiros e partículas.

Use `--starter=orbit`, `--starter=whip`, `--starter=tesla`, `--starter=mine`, `--starter=spear` ou `--starter=chain` para testar outra arma inicial. `--arsenal` equipa as sete armas, poderes e passivas no nível máximo; pode combinar com `--stress` para testar o limite de carga. Há no máximo três lâminas persistentes, seis minas ativas, 16 efeitos de arma compartilhados entre chicote, lança e corrente, 24 ecos de morte e 10 imagens residuais da arrancada.

O benchmark verifica duração e limites de carga, não exige vitória: a carga artificial pode terminar como missão incompleta. O resultado informa `won`, o motivo e quantos elites foram derrotados. O máximo de marcações de perigo simultâneas é 12.

`node check-game.cjs` continua disponível para compatibilidade com o workflow anterior. A suíte inclui testes de regras, integração com navegador simulado e servidor HTTP local. Testes em navegador real e em celular ainda são necessários para conferir aparência e sensação dos controles.

## Publicar no GitHub Pages

No repositório, selecione **Settings → Pages → Source → GitHub Actions**. O workflow `.github/workflows/pages.yml` verifica o projeto e publica somente `dist/` quando a branch `main` recebe atualizações. A URL aparece na execução do workflow e em Settings → Pages.

Não precisa de instalação, build, API ou servidor Node na hospedagem. Envie a pasta `dist/` completa, incluindo `js/`.

A pasta `.openai/` pertence à tentativa anterior de hospedagem Sites e é ignorada pelo Git. Não é necessária para GitHub Pages.

O jogo não faz chamadas de IA, não tem multiplayer nem ranking online. As fontes do Google são opcionais, com alternativas locais.
