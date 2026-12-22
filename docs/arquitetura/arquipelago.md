# Arquipélago (andares 21–30)

[Índice da arquitetura](../../ARCHITECTURE.md)

## Módulos

Os 22 temas de ilha e a Ilha dos Dinossauros cobrem o fluxo do desembarque ao fragmento. Cada tema com setores próprios tem um arquivo `src/archipelago<Tema>.js` com setores, terreno e guardiões, e as plantas por combate ficam em `src/archipelago<Tema>Layouts.js` quando a ilha está no formato novo. `archipelagoPilot.js` monta as cenas e os guardiões, `archipelagoCreatureRules.js` define os grupos disponíveis por ilha e `archipelagoTacticalMap.js` fornece o terreno e os marcos de cada setor e Centro. `archipelagoGuardianPenalties.js` define as vantagens de setor e as restrições por ficha do guardião. `archipelagoState.js` registra os resultados, a reabertura, as rerrolagens e o confronto do Centro. `archipelagoRenderer.js` apresenta as zonas e as fichas em modais de tela inteira. As regras de cada ilha estão nos [requisitos 21–30](../../REQUISITOS_ANDARES_21_A_30.md#temas-das-ilhas). A ligação com a tela e o salvamento fica em `src/modes/archipelagoMode.js` e `src/modes/archipelagoScreen.js`.

A faixa está completa desde 29/11/2026: as três fileiras de ilhas, a Ilha dos Dinossauros com o Rei Tirano e a revisão dos guardiões exclusivos (`scripts/guardioesExclusivos.test.mjs`). O próximo passo é a validação da campanha em mesa.

As missões por ilha ficam em `src/missions/`. `archipelagoMissionThemes.js` tem o pacote de cada tema ativo: listas de alvos, uma missão em destaque e os marcadores do mapa. `archipelagoMissionEncounter.js` monta o encontro da caçada, com o alvo marcado e os acompanhantes do elenco da ilha, ou da origem do alvo quando ele está fora do lugar. `missionDestinationLabel.js` mostra "Ilha N" quando Caminhos desconhecidos está ativo. O mapa tático usa `getIslandThemeTerrain` de `archipelagoPilot.js`, e o rodapé da ficha em `archipelagoRenderer.js` mostra o acesso à missão. A CD da missão vem de `getAbilityDcForChallenge` em `threatCreationRules.js`, que lê a CD de efeito da tabela de solos para o ND do encontro mais 1. Missões por ilha: `docs/superpowers/specs/2026-11-23-missoes-por-ilha-design.md`

`archipelagoClimate.js` sorteia o clima de cada ilha no dia, com a lista de cada tema em `src/floorProfiles/archipelago21to30Climates.js`. Um clima tem nome e narração do tema e usa uma regra do livro (`rule`), então a cinza do vulcão vale como neve. `archipelagoState.js` guarda o dia, os nomes sorteados e as ilhas cujo clima o grupo já conhece, e troca tudo no descanso. O clima só é mostrado: `withMapClimate` o acrescenta ao mapa pronto, para não mudar o elenco nem as peças de uma seed.

Uma ilha com `defeated`, que só `loseGuardian` marca, encerra a expedição inteira (`partyDead` no retrato do estado). `archipelagoRenderer.js` então mostra só o botão de encerrar.

O descanso após uma exploração pode abrir uma emboscada no convés. `archipelagoBoatAmbush.js` define a chance, o ND por faixa, as composições e o mapa da liburna; os valores da regra estão nos [requisitos 21–30](../../REQUISITOS_ANDARES_21_A_30.md) (seção "Emboscada no barco"). `archipelagoState.js` salva o número da noite e o combate em andamento e só libera o próximo dia quando o mestre conclui a emboscada. O mapa tático coloca os atacantes aquáticos na água e os outros no convés.

O botão de descanso usa `public/assets/icons/archipelago-boat.svg`. Na pirâmide, `index.html` define o filtro que transforma o brilho das artes com preenchimento em transparência. `src/styles.css` aplica o filtro aos temas que precisam dele e ao ícone de ilha desconhecida. O estado de conclusão usa a mesma cor verde para todos os temas.
