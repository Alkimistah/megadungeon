import { islandGuardianBuffs } from "./archipelagoGuardianBuffs.js";

export const icebergExploration = {
  pilot: "iceberg-sectors",
  combatChallenge: 8,
  guardianBuffs: islandGuardianBuffs,
  terrain: {
    name: "Iceberg",
    effect: "Gelo, rio congelado, água gelada, paredão, abismo, ponte, inclinação íngreme, obstáculo e terreno difícil. Nenhum terreno novo.",
    features: [
      { name: "Placas de gelo", effect: "Gelo (Livro Básico p. 269): andar à metade do deslocamento não exige teste. Andar normalmente, correr, fazer investida ou sofrer dano exige Acrobacia (CD 15 ou igual ao dano). Na falha, a criatura cai e desliza 1d4 × 1,5m." },
      { name: "Gelo fino", effect: "Usa a regra de rio congelado: quem cai e tira 1 no d4 afunda, sofre 1d6 de frio por rodada e precisa nadar." },
      { name: "Paredão de gelo", effect: "Escalar segue o Livro Básico (p. 116). É uma ação de movimento e um teste de Atletismo CD 20 (muro com reentrâncias). Quem passa avança metade do deslocamento. Quem falha por 5 ou mais cai: o paredão tem 3m, então a queda causa 2d6. Uma rampa íngreme no canto permite subir sem teste, pelo caminho mais longo." },
      { name: "Desfiladeiro", effect: "O salto longo exige Atletismo CD 10 para 3m, com 6m de corrida; sem corrida, a CD aumenta em +10. Quem cai para numa saliência 3m abaixo, sofre 2d6 e escala de volta com CD 20. A fenda não é um abismo sem fundo: ninguém sai da masmorra por um salto errado." }
    ]
  },
  sectors: [
    {
      direction: "NO", name: "Paredão da Chegada",
      tasks: [
        ["Firmar a âncora", "combate", "O bote encosta na base do paredão de gelo. Defenda o grampo da âncora: vença o encontro sem deixar um inimigo adjacente a ele no fim de uma rodada."],
        ["Escalar o paredão", "combate", "Os inimigos esperam no alto do paredão de 3m. Escale com Atletismo CD 20 ou contorne pela rampa íngreme do canto. Vença o encontro no patamar."],
        ["Abrir a via de escalada", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Leia as rachaduras do paredão com Sobrevivência, crave os grampos com Atletismo e fixe as cordas com Ofício (marinheiro). Na segunda falha, uma placa se solta e o grupo recua ao barco."]
      ]
    },
    {
      direction: "N", name: "Grande Lago Congelado",
      tasks: [
        ["Cruzar o gelo fino", "combate", "Uma faixa de gelo fino corta o lago. Vença o encontro e alcance o marco na margem oposta."],
        ["Defender o buraco de pesca", "combate", "Um trenó de pescadores ficou preso junto a um buraco no gelo. Mantenha os inimigos longe do trenó até vencer o encontro."],
        ["Ler o gelo", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Reconheça o gelo fino pela cor com Percepção, trace a rota com Sobrevivência e puxe o trenó com Atletismo. Na segunda falha, o gelo cede e o grupo volta à margem."]
      ]
    },
    {
      direction: "NL", name: "Floresta de Gelo",
      tasks: [
        ["Romper o cerco", "combate", "Corpos presos nos troncos congelados se soltam. Abra caminho até a clareira e vença o encontro."],
        ["Libertar o explorador", "combate", "Um explorador está preso no gelo de um tronco. Gaste duas ações padrão adjacente a ele para soltá-lo e vença o encontro."],
        ["Seguir a trilha dos troncos", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Ache as marcas antigas com Percepção, leia os troncos fossilizados com Conhecimento e mantenha a direção com Sobrevivência."]
      ]
    },
    {
      direction: "O", name: "Torre de Nor",
      tasks: [
        ["Apagar a forja", "combate", "Na base da torre, a forja de gelo eterno anima novos guardiões. Gaste três ações padrão adjacente à forja para apagá-la e vença o encontro."],
        ["Cruzar o desfiladeiro", "combate", "A torre fica do outro lado de um desfiladeiro. Atravesse pela ponte de gelo estreita ou salte a fenda (Atletismo CD 10 com 6m de corrida). Vença o encontro na cabeceira da torre."],
        ["Decifrar as notas de Nor", "engenho", "Obtenha 3 sucessos antes de 2 falhas. Ordene as anotações com Investigação, reconheça a fórmula do frio com Misticismo e desmonte o molde com Ofício."]
      ]
    },
    {
      direction: "L", name: "Acampamento da Manada", defaultGuardianBuff: "defense",
      tasks: [
        ["Derrubar o totem", "combate", "O totem de chifres da Manada fortalece o guardião. Gaste duas ações padrão adjacente ao totem para derrubá-lo e vença o encontro."],
        ["Romper o círculo de tendas", "combate", "As tendas de pele formam um anel em volta da fogueira. Vença o encontro no centro do acampamento."],
        ["Atravessar o acampamento", "infiltração", "Obtenha 3 sucessos antes de 2 falhas. Fique contra o vento com Sobrevivência, passe entre as tendas com Furtividade e engane a sentinela com Enganação."]
      ]
    },
    {
      direction: "SO", name: "Altar do Tributo", defaultGuardianBuff: "hp",
      tasks: [
        ["Retirar a oferenda", "combate", "Caçadores guardam a presa que levaram ao altar, como os Escolhidos fazem para Beluhga. Vença o encontro e retire a oferenda."],
        ["Apagar os braseiros", "combate", "Dois braseiros de chama azul consagram o tributo. Gaste uma ação padrão adjacente a cada braseiro e vença o encontro."],
        ["Desfazer o tributo", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Reconheça o rito com Religião, corte o vínculo com o esquife com Misticismo e perceba o momento certo com Intuição."]
      ]
    },
    {
      direction: "S", name: "Minas de Gelo Eterno", defaultGuardianBuff: "reinforced-rd",
      tasks: [
        ["Selar o veio", "combate", "Um veio de gelo eterno reforça o guardião. Gaste duas ações padrão adjacente ao veio para selá-lo e vença o encontro."],
        ["Proteger o carrinho", "combate", "O carrinho de minério está na boca da galeria. Vença o encontro sem deixar os inimigos tomarem o carrinho."],
        ["Extrair sem rachar", "recuperação", "Obtenha 3 sucessos antes de 2 falhas. Encontre a linha de corte com Percepção, solte o bloco com Ofício (minerador) e carregue-o com Atletismo."]
      ]
    },
    {
      direction: "SL", name: "Catedral de Gelo", defaultGuardianBuff: "rd-eletricidade",
      tasks: [
        ["Silenciar os sinos", "combate", "Dois sinos de gelo ressoam pelo guardião. Gaste uma ação padrão adjacente a cada sino e vença o encontro."],
        ["Fechar a passagem", "combate", "No fundo da nave, uma porta leva a uma dimensão pequena e quente. Vença o encontro diante da soleira para fechá-la. Os diabretes podem estar entre os inimigos sorteados."],
        ["Descer pela nave", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Encontre as armadilhas com Percepção, cruze as escadas de gelo com Acrobacia e reconheça as esculturas com Religião."]
      ]
    }
  ],
  guardians: [
    {
      id: "verme-do-gelo", name: "Verme do Gelo",
      briefing: "O gelo estala sob o esquife. A larva escava em círculos e irrompe entre o grupo e o fragmento.",
      rule: "Quando o verme emerge de uma escavação, as casas que ele deixa viram gelo fino até o fim da cena.",
      creatures: [{ id: "verme-do-gelo-larva", quantity: 1 }]
    },
    {
      id: "obra-prima-de-nor", name: "Obra-Prima de Nor",
      briefing: "A maior criação do Mago Glacial guarda o esquife com a espada erguida, como na torre verdadeira, onde alguns golens despertaram consciência.",
      creatures: [{ id: "golem-de-nor-enorme", quantity: 1 }]
    },
    {
      id: "escolhidos-de-beluhga",
      briefing: "O culto caça grandes presas e as oferece à rainha. Os oito caçadores cercam o esquife com arcos e arpões enquanto o kallyanach ataca das sombras com o sopro gelado.",
      creatures: [{ id: "kallyanach-morte-glacial", quantity: 1 }, { id: "elfo-do-gelo-cacador", quantity: 8 }]
    }
  ]
};
