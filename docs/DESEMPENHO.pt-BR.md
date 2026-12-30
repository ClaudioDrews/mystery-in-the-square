# Mistério na Praça — desempenho da versão 0.1.6

## Resultados da implementação na branch

Comparação com `878d365`, em 30/12/2026, no mesmo computador. A primeira visita passou de **78,94 para 55,07 MB** com o tema completo e a mesma compressão de rede. A visita seguinte reutilizou o motor e os dois pacotes iniciais. Os arquivos de imagens mantiveram a mesma chave de cache após outra compilação com alterações de código.

| Medida | Original | Branch |
|---|---:|---:|
| Pacotes da praça para abrir o jogo | 64,96 MB | 41,09 MB |
| Pasta exportada, incluindo músicas e todas as noites | 132,01 MB | 120,14 MB |
| Desktop local, primeira visita / retorno | 2,91 / 2,70 s | 2,43 / 2,34 s |
| Celular simulado local, primeira visita / retorno | 10,05 / 9,92 s | 8,47 / 8,13 s |
| Celular simulado a 10 Mbps e 80 ms, primeira visita / retorno | 75,18 / 13,90 s | 52,28 / 9,95 s |
| Caminhada no desktop, atualizações por segundo / maior intervalo | 52,3 / 189 ms | 60,0 / 17,6 ms |
| Caminhada no celular simulado, atualizações por segundo / maior intervalo | 27,0 / 745 ms | 60,0 / 18,2 ms |

Medianas de três pares locais com o modo econômico desligado e áudio ligado. A rede limitada foi uma execução por versão. A caminhada mede os primeiros quatro segundos de chamadas da ponte no tutorial, na primeira visita local. O tempo de abertura vai até a terceira chamada. A montagem inicial ainda bloqueou a página por 1,88 s no desktop e 7,09 s no celular simulado. A GPU continuou sendo a do computador.

A parte inicial da praça inclui 40,73 MB de arte e 0,35 MB de código e dados. Cada caso que usa um dos seis pacotes extras pede entre 0,32 e 5,73 MB na primeira vez. O navegador pode reutilizar os arquivos. A instalação local contém todos. O áudio sintetiza o clima atual e os efeitos em um worker. A opção **Economizar bateria** limita o movimento a 30 atualizações/s e reduziu o canvas de 1170 × 2532 para 585 × 1266 na tela simulada de 390 × 844.

Na sequência de seis casos descrita adiante, o aumento estimado das texturas RGBA8 de nível zero entre a abertura e `jarras` caiu de 71,3 para 22,1 MB. O teste acompanha texturas, sem medir toda a memória. Os pacotes adicionais já montados permanecem disponíveis na sessão. Pré-compor a esquina e salvar 12 blocos de chão em WebP sem perdas aumentou os 7,20 MB originais para 22,21 MB. Mantivemos as imagens originais e liberamos a cópia do chão logo após o corte.

**Verificações locais.** Passaram `npm test`, as 17 verificações do navegador e `square/tools/check.sh` com 61.188 células e encerramento limpo. Houve testes de armazenamento cheio, nova tentativa de baixar a página e a arte de um caso, perda de WebGL, áudio sem worker e toque em 320 × 568. As rotas coincidiram em 4.590 comparações com cinco sementes. No Electron 45.8.2, testamos o protocolo local, o áudio e o carregamento de um caso com pacote extra em perfil isolado. Faltam medições em celulares físicos e na publicação.

## Diagnóstico original e protótipos

Análise de 30/12/2026 sobre o commit `878d365`. O texto a seguir registra o comportamento anterior às mudanças. Os números de linha referem-se a esse commit.

**Eu começaria pelo salvamento e pelas travadas de áudio.** Em seguida reduziria o download inicial e o trabalho de montagem do Godot. São problemas distintos. O cache elimina quase todo o tráfego pesado nas visitas seguintes, mas o navegador ainda monta a praça a cada abertura.

## O que o jogador espera

| Perfil | Primeira visita | Com cache | Maior bloqueio na primeira visita |
|---|---:|---:|---:|
| Desktop, servidor local | 2,91 s | 2,70 s | 2,34 s |
| Celular simulado, servidor local | 10,05 s | 9,92 s | 8,42 s |
| Celular simulado, 10 Mbps e 80 ms de latência | 75,18 s | 13,90 s | 11,25 s |

Tempo desde a navegação até a terceira chamada de `PracaHost.frame()`, quando o Godot já está rodando. A interface aparece antes. A duração da maior tarefa na thread principal foi medida com `PerformanceObserver`. As duas primeiras linhas são medianas de três pares de visitas. A última é uma simulação de rede, um par de visitas. Nela, o PCK terminou de chegar aos 63,72 s. Os 11,46 s seguintes mostram quanto trabalho ainda havia antes de jogar.

O [endereço do README](https://claudiodrews.github.io/mystery-in-the-square/) devolveu HTTP 404 nesta verificação. Os números são locais. A compressão e a disponibilidade da publicação precisam ser conferidas quando o endereço estiver acessível.

## De onde vem o peso

O [build da página](../scripts/build.js) embute os dois idiomas, a interface, as regras, os retratos, os itens, o mapa de retrospectiva e alguns sons. A música vem em arquivos separados. A [ponte](../src/godot-square.js) aguarda a música começar, ser bloqueada ou ficar pronta por até 1,5 s e abre o iframe. O [exportador](../square/tools/web.sh) gera um Godot Web sem threads, com as imagens originais dentro de um pacote único.

| Recurso | Arquivo | Corpo transferido no teste |
|---|---:|---:|
| Página principal | 3,70 MB | 1,79 MB |
| Motor WebAssembly | 39,51 MB | 10,19 MB |
| Praça e recursos, PCK | 64,96 MB | 64,96 MB |
| Tema de abertura | 1,91 MB | 1,91 MB |
| Outros arquivos iniciais | 0,31 MB | 0,09 MB |
| **Total inicial com o tema inteiro** | **110,39 MB** | **78,94 MB** |

MB decimais, sem cabeçalhos. O servidor de teste aplicou gzip a HTML, JS e WASM. Os 132,01 MB da pasta exportada incluem 23,50 MB de músicas que entram ao longo do jogo. No teste local com o tema completo, o [cache](../square/tools/cache.js) reduziu a segunda visita a **3,80 MB**. Nenhuma das seis revisitas da amostra principal pediu o PCK ou o WASM. O cache HTTP comum ficou desativado para isolar o efeito do Cache Storage.

**Entrega web.** Conferir primeiro `Content-Encoding` e o tipo `application/wasm` na publicação. Só o gzip do WASM economizou 29,33 MB no ensaio. Comprimir o PCK inteiro economizaria apenas 1,12 MB adicionais. No Linux, o [Electron](../desktop/main.js) serve os arquivos locais pelo protocolo `app:` e o [lançador](../app/mystery-in-the-square) usa Chromium local. Ambos ainda pagam pelo Godot Web, pelas texturas e pelo áudio. Os tempos da tabela são do Chromium, sem medir o início do processo Electron.

## O que mudar primeiro

### 1. Avisar sobre falhas e proteger a partida

| Falha injetada em perfil de teste | O que aconteceu | Correção recomendada |
|---|---|---|
| HTTP 404 no iframe ou em `square/index.js` | Depois de 7,5 s continuava em 0%. Sem barra de progresso, o contador de lentidão nunca avança. | Sinalizar que o carregador iniciou, observar erros e tempo sem progresso e oferecer **Tentar novamente**. Manter a opção de esperar em rede lenta. |
| HTTP 404 no PCK | Quatro tentativas e mensagem de erro. | Preservar as tentativas e oferecer a mesma recuperação no menu. |
| `QuotaExceededError` ao salvar uma partida normal | O navegador ficou sem o novo save e a interface não avisou. | Fazer `store.set` indicar sucesso. Se `saveNow` falhar, oferecer nova tentativa e avisar antes de voltar ao título. Preservar o save anterior. |
| Perda forçada de WebGL durante um caso | Após 3,5 s o contexto permanecia perdido, sem aviso. Havia um save. | Observar perda e restauração, pausar o jogo, soltar controles e permitir reconstruir a praça com o estado atual. Evitar recarregamentos em ciclo. |

Referências em [godot-square.js](../src/godot-square.js#L55) e [ui.js](../src/ui.js#L1836). Também vale proteger o segundo intervalo de 700 ms em [ui.js](../src/ui.js#L2246) com `document.hidden`. Hoje o relógio do passeio verifica a visibilidade, enquanto `game.idle()` ainda pode movimentar Lu ou cobrar sanidade se o navegador continuar executando temporizadores em segundo plano.

### 2. Tirar a síntese de áudio dos primeiros passos

[Sound.prepare](../src/sound.js#L173) espaça os cálculos em 250 ms, mas cada ambiente ainda é sintetizado de uma vez na thread da interface. [change](../src/sound.js#L198) também pode calcular o primeiro som de forma síncrona. O jogador sente essas pausas mesmo quando a GPU consegue desenhar a praça.

| Primeiros quatro segundos de caminhada no tutorial | Atualizações por segundo | Maior intervalo |
|---|---:|---:|
| Desktop, original | 52,3 | 189 ms |
| Celular simulado, original | 27,0 | 745 ms |
| Celular simulado, experiência com Web Worker | 54,3 | 289 ms |

Medianas das primeiras visitas, com três execuções originais e duas do protótipo. O teste conta chamadas do Godot à ponte, não mede diretamente os quadros apresentados pela tela. Na comparação adicional em sequência, o mesmo perfil móvel passou de 27,6 para 56,5 atualizações/s e de 730 para 203 ms no pior intervalo. **Ainda há pausas** e o ganho se refere ao início da partida, sem extrapolação para uma sessão inteira.

No protótipo, um worker executou `Sound.render` para os seis ambientes, começando pelo clima atual. Transferiu os buffers dos dois canais para a página e encerrou. A página manteve o AudioContext, a música, os pássaros e o controle de volume. Antes de integrar, testar troca rápida de clima, gesto inicial no iOS, falha do worker, retomada e a reprodução com o protocolo do Electron. Se a memória for escassa, reter apenas o ambiente atual e o seguinte. Os seis loops estéreo em Float32 somam 13,82 MB.

### 3. Reduzir o pacote e separar o que muda

**Experiência em uma exportação temporária** — o PCK caiu de **64,96 para 54,88 MB** (−15,5%). Com a mesma configuração de gzip, o total inicial caiu de 78,94 para **68,87 MB**. A 10 Mbps, essa diferença representa cerca de 8 s de transmissão ideal. O ganho de tempo de montagem variou e não ficou demonstrado.

- Em `square/bank`, 45 das 47 folhas PNG ficaram menores como WebP sem perdas. Comparei os bytes dos pixels após decodificação no Godot e mantive os dois PNG menores. Economia de 8,11 MB. Gerar os derivados no build e preservar os originais. [cat.gd](../square/cat.gd#L30) precisa localizar o JSON por nome-base, pois trocar apenas a extensão faz o gato tentar ler a própria imagem como JSON.
- Três folhas JPEG de figurinos sem uso no elenco atual somam 2,00 MB. São os IDs `1797924370302`, `1797924745936` e `1797924759982` em [cast.gd](../square/cast.gd#L12). Gerar a lista a partir dos figurinos ativos para que novas combinações continuem funcionando.
- O protótipo também pré-calculou a névoa e os pesos dos setores, e adiou a decodificação das imagens do culto e do disco até o caso correspondente. Essas imagens continuam no download.

A próxima oportunidade é separar imagens estáveis, código e conteúdo opcional. Hoje uma alteração em um script do Godot troca a chave de todo o PCK. [bank.gd](../square/bank.gd#L521) já decodifica personagens conforme aparecem, mas todos viajam no pacote. Começar pelos recursos exclusivos de campanhas e finais. Carregar antes de entrar no caso, garantir compatibilidade entre versões e manter todos os recursos disponíveis na instalação offline. Não colocar uma requisição de rede no momento em que um personagem aparece.

### 4. Reduzir a memória e o trabalho de montagem

Em duas aberturas instrumentadas sem limitação de CPU, [a montagem no Godot](../square/square.gd#L151) levou 1,65–1,68 s dentro de `_ready()`. A leitura do chão, máscaras e composição da esquina consumiu 563–585 ms. O elenco consumiu 454–483 ms. Juntos responderam por cerca de 62% dessa etapa. O restante da inicialização do motor fica fora dessa medição.

- O chão de 6400 × 3648 tem 7,06 MB em WebP e ocupa cerca de 70 MB em RGB8 decodificado. O jogo abre a imagem inteira antes de cortá-la. Experimentar gerar os blocos no build, com a esquina já composta. Decodificar primeiro os blocos ao redor do jogador. Conferir as emendas, o mapa aberto e movimentos rápidos de câmera.
- Pré-recortar as poses do elenco no build, preservando margens e pivôs. Hoje [cast.cut](../square/cast.gd#L41) abre folhas JPEG grandes e descarta boa parte dos pixels a cada visita. Medir a diferença tanto no PCK quanto no tempo de montagem.
- Na mesma aba, ao abrir `sundial`, `balao`, `sapos`, `amarelo`, `mestre` e `jarras`, as texturas 2D observadas no WebGL passaram de 217 para 228. Os novos níveis-base RGBA8 representam aproximadamente **71,3 MB**. Voltar ao título manteve as texturas. Repetir os dois primeiros casos não aumentou a contagem. Isso é compatível com cache persistente e não demonstra vazamento ilimitado. A estimativa usa dimensões e formatos das texturas, sem medir RAM total ou VRAM real.
- Liberar primeiro as texturas exclusivas de casos encerrados e limitar o cache de visitantes por tamanho. [bank.dusk](../square/bank.gd#L190) reinicia os personagens e conserva `w.tex`. Manter os recursos compartilhados e evitar decodificações durante a caminhada.

### 5. Diminuir o custo de caminhar e controlar a bateria

[route](../src/godot-square.js#L13) percorre toda a área alcançável mesmo quando o destino livre é vizinho. A [função da interface](../src/ui.js#L398) recria o conjunto de ocupação para cada consulta e [shutsTheWay](../src/game.js#L939) pode percorrer o mapa novamente.

Na semente 123, modo normal, um passo adjacente chamou `canEnter` 764 vezes e `shutsTheWay` 17 vezes. Guardar a ocupação durante a busca e parar ao retirar o destino exato da fila reduziu para três consultas e zero verificações adicionais. Em Node, a mediana de 100 buscas caiu de 2,98 ms para menos de 0,01 ms. As rotas coincidiram nos 918 destinos para aquela posição. Manter a busca completa pelo ponto mais próximo quando o destino for inacessível e atualizar a ocupação a cada nova busca. Validar mais sementes, hóspedes e obstáculos móveis.

A ponte já solicita 15 atualizações/s sob menus, 30 em repouso e 60 em movimento. No perfil móvel, o canvas de saída foi de 1170 × 2532 para uma tela lógica de 390 × 844. O Godot também ajusta a escala da cena em [link.gd](../square/link.gd#L462). Vale testar limite de densidade da saída e uma opção de 30 atualizações/s em movimento se os aparelhos reais aquecerem. Preservar legibilidade, zoom, gestos e o ritmo das animações. O [shader do piso](../square/pavement.gdshader) percorre até 40 luzes por fragmento. Medir em GPU móvel antes de simplificar a iluminação.

## Como repetir a medição principal

Godot 4.7.2, Node 26.14, Playwright 1.62.1 e Chromium 159 com WebGL 2 na GPU Intel integrada do i7-12700H. Desktop 1440 × 900. Perfil móvel 390 × 844, densidade 3, toque habilitado e desaceleração de CPU por fator 4. A caminhada usou as quatro setas por aproximadamente um segundo cada nos dois perfis. O teste específico de toque da suíte usa a interface sem Godot.

Em uma cópia limpa com os templates Web instalados e Playwright disponível para Node, executar na raiz do projeto. O build recria a página e a pasta de músicas da exportação.

```sh
npm run build:godot
export CHROMIUM=/usr/bin/chromium
RUNS=3 CPU=4 node tests/performance.js
PROFILE=mobile CPU=4 MBPS=10 RTT=80 node tests/performance.js
PROFILE=mobile CPU=4 AMBIENCE=off node tests/performance.js
```

O [teste opcional](../tests/performance.js) usa um servidor local e perfis temporários, sem depender da publicação ou dos saves pessoais. Cada linha JSON registra uma visita. Os tempos estão em ms. `resources` lista caminho, bytes codificados e instante de conclusão. `bodyBytes` soma respostas registradas até a amostragem e pode omitir áudio ainda em trânsito. `gapP95` é o percentil 95 dos intervalos entre chamadas da ponte. `AMBIENCE=off` desliga os efeitos e mantém a música para ajudar a isolar a causa das pausas. Nesse controle, o perfil móvel atingiu 59,5 atualizações/s e o maior intervalo foi de 44 ms na primeira visita. As experiências com Web Worker, exportação e instrumentação de memória foram separadas e não fazem parte do teste.

**Validação da versão original.** Passaram `npm test`, as 13 verificações de `tests/browser.test.js` e `godot --headless --path square --script check.gd` com 61.188 células. No encerramento do teste nativo, o Godot informou cinco RIDs de CanvasItem, sete objetos e um recurso ainda em uso. Investigar separadamente do crescimento das texturas na aba. O protótipo com o caminho do gato corrigido passou na mesma verificação nativa e no teste de abertura do Chromium. O teste nativo também pode sair com código zero mesmo após erro de GDScript. Conferir o log e incluir essa verificação na integração contínua.

**Limites.** A emulação conserva a GPU, o sistema e a memória do computador. Para validar a versão de lançamento, repetir em Android intermediário e iPhone com Safari, usar toque real, alternar abas, girar a tela, testar queda de rede e jogar várias noites seguidas. Comparar com o pacote Linux instalado. Registrar os piores intervalos, a evolução da memória e a recuperação da partida. Verificar ainda a sobreposição conhecida do tutorial em 320 × 568, hoje excluída de uma asserção em [browser.test.js](../tests/browser.test.js#L52).
