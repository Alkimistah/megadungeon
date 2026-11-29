import { islandGuardianBuffs } from "./archipelagoGuardianBuffs.js";

// Releitura de Ubani, a Grande Savana (Atlas de Arton, p. 363), antes do acordo entre os ubaneri e os elementais.
export const elementalExploration = {
  pilot: "elemental-sectors",
  combatChallenge: 8,
  guardianBuffs: islandGuardianBuffs,
  terrain: {
    name: "Ilha Elemental",
    effect: "Gelo, neve, vento forte, lava, fumaça, rocha, paredão, elevação, inclinação, ponte de basalto, água rasa e água funda. Nenhum terreno novo.",
    features: [
      {
        name: "Gelo e neve",
        effect: "Gelo (Livro Básico p. 269): andar à metade do deslocamento não exige teste. Andar normalmente, correr, fazer investida ou sofrer dano exige Acrobacia (CD 15 ou igual ao dano). Na falha, a criatura cai e desliza 1d4 × 1,5m. A neve acumulada é terreno difícil (Livro Básico p. 267)."
      },
      {
        name: "Vento forte",
        effect: "No planalto e na nevasca (Livro Básico p. 267): –2 em ataques à distância e 50% de chance por rodada de apagar chamas ou dissipar névoa e fumaça. Os trechos de vento ficam marcados no mapa."
      },
      {
        name: "Lava",
        effect: "Na grade, a lava é intransitável. Pelo Livro Básico (p. 319), exposição direta causa 2d6 de fogo por rodada. Pontes e ilhas de basalto cruzam os rios de lava. Se uma habilidade empurrar uma personagem para a lava, ela para na borda e sofre os 2d6 de exposição direta. A imersão total (20d6) não acontece na ilha, para respeitar a regra de 0 PV."
      },
      {
        name: "Fumaça e vapor",
        effect: "Onde o fogo encontra o vento ou a água: camuflagem leve para quem está dentro (fumaça, Livro Básico p. 319). Fica marcada no mapa como visibilidade reduzida."
      },
      {
        name: "Pedra",
        effect: "Rochas e dólmens são obstáculos que dão cobertura. Pedra solta e cinza grossa são terreno difícil. Os paredões do desfiladeiro são paredes. A onda congelada e a morena da geleira são inclinação, com posição elevada no alto."
      }
    ]
  },
  sectors: [
    {
      direction: "NO", name: "Nevasca Perpétua",
      tasks: [
        ["Achar o abrigo de gelo", "combate", "Neve e vento não param nunca. A neve acumulada é terreno difícil, e o vento forte atrapalha os ataques à distância. Vença o encontro e alcance o abrigo de gelo, onde está o marco."],
        ["Quebrar o pilar de geada", "combate", "Um pilar de gelo azul alimenta a nevasca. Gaste duas ações padrão adjacente ao pilar para quebrá-lo e vença o encontro."],
        ["Cruzar a nevasca", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Ache o caminho com Sobrevivência, aguente o frio com Fortitude e mantenha o grupo junto com Percepção. Na segunda falha, o grupo anda em círculos e volta ao ponto de partida."]
      ]
    },
    {
      direction: "N", name: "Planalto dos Ventos",
      tasks: [
        ["Firmar as estacas", "combate", "O vento forte varre o planalto. Gaste uma ação padrão adjacente a cada uma das duas estacas para firmar a corda de travessia e vença o encontro."],
        ["Calar a harpa de vento", "combate", "Pedras furadas cantam com o vento e chamam o que vive no ar. Gaste duas ações padrão adjacente à harpa para entupir os furos e vença o encontro."],
        ["Ler os ventos", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Preveja as rajadas com Sobrevivência, ache as pedras-guia com Percepção e atravesse a crista com Acrobacia."]
      ]
    },
    {
      direction: "NL", name: "Campo de Brasas",
      tasks: [
        ["Atravessar a chuva de brasas", "combate", "O vento arrasta as brasas de um incêndio que nunca apaga. A fumaça dá camuflagem leve. Vença o encontro e alcance o marco do outro lado."],
        ["Abrir o aceiro", "combate", "O fogo avança com o vento na direção do caminho. Gaste duas ações padrão adjacente ao marco para abrir o aceiro e vença o encontro."],
        ["Fazer a brasa rir", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Na Savana, conta-se que uma salamandra de fogo riu até apagar a própria chama. Lembre a história com Conhecimento, conte a piada com Atuação e acalme as brasas com Misticismo."]
      ]
    },
    {
      direction: "O", name: "Onda Congelada",
      tasks: [
        ["Subir a onda congelada", "combate", "Uma onda gigante congelou no meio da queda. Suba pela inclinação de gelo e vença o encontro no alto, onde está o marco."],
        ["Libertar o barco preso", "combate", "Um barco de pesca ficou preso no gelo com a tripulação dentro. Gaste duas ações padrão adjacente ao casco para soltá-lo e vença o encontro."],
        ["Medir o gelo", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Teste a espessura com Sobrevivência, ache as fendas com Percepção e passe pelas placas finas com Acrobacia."]
      ]
    },
    {
      direction: "L", name: "Caldeira", defaultGuardianBuff: "rd-fogo",
      tasks: [
        ["Atravessar a ponte de basalto", "combate", "Um rio de lava corta a caldeira. Vença o encontro sobre a ponte de basalto e alcance o marco do outro lado.", "spirit"],
        ["Abafar o braseiro", "combate", "Um braseiro aceso com o calor do fragmento fortalece o guardião. Gaste duas ações padrão adjacente ao braseiro para abafá-lo e vença o encontro.", "spirit"],
        ["Respirar na caldeira", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Aguente o calor com Fortitude, ache as pedras frias com Percepção e salte as fendas de lava com Atletismo."]
      ]
    },
    {
      direction: "SO", name: "Geleira de Pedra", defaultGuardianBuff: "rd-frio",
      tasks: [
        ["Escalar a morena", "combate", "A geleira empurra rochas soltas e forma uma encosta. Suba pela inclinação e vença o encontro no alto, onde está o marco."],
        ["Derrubar o dólmen gelado", "combate", "Um dólmen coberto de geada leva o frio até o guardião. Gaste duas ações padrão adjacente ao dólmen para derrubá-lo e vença o encontro."],
        ["Soltar a lança presa", "recuperação", "Obtenha 3 sucessos antes de 2 falhas. Uma lança de caçador ubaneri ficou presa no gelo. Ache-a com Percepção, quebre o gelo com Atletismo e solte a lança sem parti-la com Ofício (artesão)."]
      ]
    },
    {
      direction: "S", name: "Desfiladeiro de Basalto", defaultGuardianBuff: "rd-ácido",
      tasks: [
        ["Atravessar o desfiladeiro", "combate", "Paredões de basalto formam um corredor estreito, e a pedra solta é terreno difícil. Vença o encontro e alcance o marco na saída."],
        ["Escorar a passagem", "combate", "Um desabamento ameaça fechar a passagem. Gaste uma ação padrão adjacente a cada um dos dois esteios para escorá-los e vença o encontro."],
        ["Passar pelo ninho do bulette", "infiltração", "Obtenha 3 sucessos antes de 2 falhas. Perceba o chão vibrando com Percepção, pise leve com Furtividade e escolha o caminho de rocha firme com Sobrevivência."]
      ]
    },
    {
      direction: "SL", name: "Campo de Magma", defaultGuardianBuff: "hp",
      tasks: [
        ["Saltar as ilhas de pedra", "combate", "Ilhas de pedra boiam num lago de magma. Vença o encontro sobre as ilhas e alcance o marco.", "spirit"],
        ["Tampar a fumarola", "combate", "Uma fumarola solta fumaça quente que dá camuflagem leve. Gaste duas ações padrão adjacente à fumarola para tampá-la e vença o encontro."],
        ["Desviar o magma", "engenho", "Obtenha 3 sucessos antes de 2 falhas. Ache o canal antigo com Investigação, mova as pedras com Atletismo e feche a comporta de basalto com Ofício (artesão)."]
      ]
    }
  ],
  guardians: [
    {
      id: "fogo-contra-mare", name: "Fogo contra Maré",
      briefing: "No meio da rosa, um ber-baram e um corgann brigam há séculos, e o vapor da briga cobre a praça. Quando o grupo pisa na arena, os dois param de lutar entre si pela primeira vez.",
      rule: "No início de cada rodada, se o ber-baram e o corgann estiverem a até 3m um do outro, as casas entre eles ficam com camuflagem leve (fumaça, Livro Básico p. 319) até o início da rodada seguinte.",
      creatures: [{ id: "ber-baram", quantity: 1 }, { id: "corgann", quantity: 1 }]
    },
    {
      id: "brasa-que-renasce", name: "A Brasa que Renasce",
      briefing: "Uma ave de fogo pousa sobre o fragmento e abre as asas. O calor faz o gelo do oeste chorar e a pedra do sul estalar.",
      creatures: [{ id: "fenix", quantity: 1 }]
    },
    {
      id: "pedra-contra-vento", name: "Pedra contra Vento",
      briefing: "A pedra do sul se levanta como um velho de rocha. Do norte, um daitengu desce com o vento e pousa diante dele. Os dois disputam a praça há tanto tempo quanto o fogo e a maré, e só param para enfrentar o grupo.",
      creatures: [{ id: "anciao-das-rochas", quantity: 1 }, { id: "daitengu", quantity: 1 }]
    }
  ]
};
