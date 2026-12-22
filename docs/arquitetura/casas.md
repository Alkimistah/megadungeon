# Casas em Práxis

[Índice da arquitetura](../../ARCHITECTURE.md)

Ferramenta rápida da tela inicial (`#quickHouses` / `#housesDialog`), carregada sob demanda por import dinâmico a partir de `src/houses/housesDialog.js`.

- **Módulos em `src/houses/`:**
  - `houseData.js`: catálogo de portes, bairros, tipos de base, inícios, 41 cômodos e 25 mobílias (*Heróis de Arton* p. 244–251).
  - `houseRules.js`: funções puras de criação, custos, pré-requisitos (`roomOptions`, `furnitureOptions`), ações (`addRoom`, `removeRoom`, `upgradeHouse`, `reformHouse`, `installFurniture`, `moveFurniture`, `removeFurniture`, `setGargoyles`, `payUpkeep`, `skipUpkeep`, `repairRoom`, `setResidents`, `setOwners`) e cálculos (`security`, `roomBenefits`, `residentBenefits`).
  - `houseStorage.js`: validação (`parseCollection`), importação/exportação JSON (`serializeHouses`, `parseHousesFile`) e persistência em fila no IndexedDB.
  - `houseArt.js` e `houseView.js`: desenho SVG da casa em corte (`houseLayout`, `renderHouse`, `roomMarkup`), com vagas, placas, selos de mobília e faixa de dano.
  - `newHouseScreen.js`: criação de casa do zero, por bairro ou base recebida.
  - `houseActions.js`: painéis de ação (construir, subir de porte, reformar, mobília, gárgulas, manutenção, reparo, moradores, donos, benefícios por morador, remover cômodo e excluir casa).
  - `housesDialog.js` e `houses.css`: modal, abas por casa, histórico de desfazer em memória (até 20 passos), importação/exportação e recuperação de dado salvo inválido.
- **Formato salvo:** `{ format: "mega-dungeon-casas", version: 1, houses: [...] }`, onde cada casa guarda `id`, `name`, `start`, `district`, `type`, `porte`, `residents`, `rooms` (`{ id, room, owners, damaged, furniture }`), `stored`, `gargoyles` e `lastUpkeep`. Mobílias (`Item`) usam `{ id, item, skill }`.
- **Banco próprio:** usa o banco IndexedDB `mega-dungeon-houses` (store `collections`, chave `current`), isolado do banco da expedição (`sessionAutosave.js`). Encerrar, importar ou apagar uma expedição não altera as casas.
- **Regras de Práxis:** além das regras do livro, inclui os quatro inícios de bairro (Modesta com um cômodo pronto), o Casarão abandonado (que reduz em um nível o porte exigido pelos cômodos, marcado como "Regra de Práxis") e o desconto de −2 na CD quando o tipo escolhido combina com o início.
- **Testes e QA:** `npm run test:houses` (`scripts/houseRules.test.mjs`, `scripts/houseStorage.test.mjs`, `scripts/houseView.test.mjs`) e `npm run qa:houses` (`scripts/qaHouses.mjs`).
