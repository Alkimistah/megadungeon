import { islandGuardianBuffs } from "./archipelagoGuardianBuffs.js";

// Releitura do Cemitério dos Beemotes (Atlas de Arton, p. 263), com salinas no lugar do pântano.
export const saltAndBonesExploration = {
  pilot: "salt-and-bones-sectors",
  combatChallenge: 8,
  guardianBuffs: islandGuardianBuffs,
  terrain: {
    name: "Ilha de Sal e Ossos",
    effect: "Recife, crosta de sal, ossos grandes, ponte de vértebras, elevação, inclinação, água rasa, água funda e correnteza. Nenhum terreno novo.",
    features: [
      { name: "Recife de coral", effect: "Cresce entre as costelas que saem do mar. Na grade, é obstáculo: bloqueia passagem e dá cobertura. Nenhum livro tem regra de dano por atravessar coral ou pedra afiada, então o recife fica sem dano." },
      { name: "Crosta de sal e ossada miúda", effect: "Terreno difícil (Livro Básico): custa o dobro do deslocamento. É a crosta rompida da salina e os campos de ossos pequenos em volta das carcaças." },
      { name: "Costelas, vértebras e crânio", effect: "Ossos grandes são obstáculos que dão cobertura. A espinha vira ponte sobre água funda, e o alto do crânio e das costelas é posição elevada. Os dentes da mandíbula formam uma inclinação." },
      { name: "Salmoura e lagoa", effect: "Água rasa nos poços e nas margens, água funda e correnteza na lagoa e nos canais do recife, com as regras de água que o app já usa. A correnteza segue o Livro Básico (p. 269): arrasta 1d6 × 3m por rodada, e nadar contra ela exige Atletismo CD 15." }
    ]
  },
  sectors: [
    {
      direction: "NO", name: "Recife das Costelas",
      tasks: [
        ["Varar o bote no recife", "combate", "Costelas gigantes saem do mar e o coral cresceu entre elas. Encoste o bote no único canal livre e vença o encontro sem deixar um inimigo adjacente ao bote no fim de uma rodada.", "animal"],
        ["Cortar entre as costelas", "combate", "Os inimigos se escondem atrás das costelas que formam um corredor até a praia. Vença o encontro e alcance o marco no fim do corredor.", "undead"],
        ["Ler o recife", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Ache o canal com Percepção, guie o bote com Pilotagem e afaste o casco do coral com Atletismo. Na segunda falha, o coral rasga o casco e o grupo volta remando."]
      ]
    },
    {
      direction: "N", name: "Salina Branca",
      tasks: [
        ["Atravessar a salina", "combate", "Um mar raso evaporou e deixou uma crosta branca que ofusca. A crosta rompida é terreno difícil. Vença o encontro e alcance o marco do outro lado.", "undead"],
        ["Soltar o salineiro", "combate", "Um salineiro afundou até a cintura na crosta rompida. Gaste duas ações padrão adjacente a ele para soltá-lo e vença o encontro."],
        ["Seguir as pegadas no sal", "exploração", "Obtenha 3 sucessos antes de 2 falhas. O sal conserva pegadas por anos. Separe as novas das velhas com Investigação, siga a trilha com Sobrevivência e aguente o brilho da salina com Fortitude."]
      ]
    },
    {
      direction: "NL", name: "Praia das Carcaças",
      tasks: [
        ["Espantar os carniceiros", "combate", "Uma carcaça do tamanho de um navio apodrece na areia, e os necrófagos disputam a carne. Os inimigos começam sobre a carcaça. Vença o encontro.", "undead"],
        ["Abrir caminho pelo ventre", "combate", "O caminho mais curto passa por dentro da carcaça. Vença o encontro entre as costelas abertas e saia pelo outro lado, onde está o marco."],
        ["Identificar a carcaça", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Meça a ossada com Conhecimento, reconheça a criatura com Sobrevivência e encontre a ferida que a matou com Medicina. A mordida é de algo que vive no mar (veja o guardião do Centro)."]
      ]
    },
    {
      direction: "O", name: "Crânio do Colosso",
      tasks: [
        ["Subir pela mandíbula", "combate", "Os dentes formam uma escadaria até a órbita. Suba pela inclinação e vença o encontro no alto do crânio.", "undead"],
        ["Derrubar o farol de ossos", "combate", "Os necrófagos acendem uma chama na órbita do crânio para atrair barcos ao recife. Gaste duas ações padrão adjacente ao farol para derrubá-lo e vença o encontro."],
        ["Abrir a mandíbula", "engenho", "Obtenha 3 sucessos antes de 2 falhas. Encontre a articulação com Investigação, solte a trava de coral com Ladinagem e empurre o maxilar com Atletismo."]
      ]
    },
    {
      direction: "L", name: "Ossuário dos Necrófagos", defaultGuardianBuff: "defense",
      tasks: [
        ["Derrubar o totem de crânios", "combate", "Os carniçais empilham crânios num totem que fortalece o guardião. Gaste duas ações padrão adjacente ao totem para derrubá-lo e vença o encontro.", "undead"],
        ["Romper o banquete", "combate", "Vença o encontro no meio do ossuário, entre pilhas de ossos roídos.", "undead"],
        ["Atravessar o ossuário", "infiltração", "Obtenha 3 sucessos antes de 2 falhas. Cubra o cheiro com Sobrevivência, pise sem quebrar ossos com Furtividade e perceba quando os carniçais acordam com Percepção."]
      ]
    },
    {
      direction: "SO", name: "Poços de Salmoura", defaultGuardianBuff: "hp",
      tasks: [
        ["Selar o poço de conserva", "combate", "Corpos descem ao poço de salmoura e voltam conservados no sal. Gaste duas ações padrão adjacente ao poço para tampá-lo e vença o encontro.", "undead"],
        ["Romper o dique de sal", "combate", "O dique segura a salmoura que alimenta o guardião. Gaste uma ação padrão adjacente a cada um dos dois pontos de ruptura e vença o encontro."],
        ["Desfazer a conserva", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Reconheça o rito de embalsamamento com Religião, quebre o vínculo com o fragmento com Misticismo e retire o sal dos corpos com Medicina."]
      ]
    },
    {
      direction: "S", name: "Lagoa Vermelha", defaultGuardianBuff: "reinforced-rd",
      tasks: [
        ["Cruzar a lagoa", "combate", "Sangue e salmoura tingem a lagoa, e predadores rondam a água funda. Atravesse pelos bancos de ossos e vença o encontro na margem oposta, onde está o marco.", "animal"],
        ["Resgatar o náufrago", "combate", "Um náufrago se agarra ao mastro de um barco afundado no meio da lagoa. Alcance o mastro e vença o encontro.", "animal"],
        ["Recolher os dentes", "recuperação", "Obtenha 3 sucessos antes de 2 falhas. Leia o movimento da água com Sobrevivência, puxe a rede com Atletismo e solte os dentes do predador da carcaça com Ofício (artesão)."]
      ]
    },
    {
      direction: "SL", name: "Espinha do Colosso", defaultGuardianBuff: "rd-ácido",
      tasks: [
        ["Atravessar a espinha", "combate", "As vértebras formam uma ponte de 3m de largura sobre água funda. Vença o encontro na ponte e alcance o marco na ponta da cauda.", "undead"],
        ["Calar a trompa de osso", "combate", "Os necrófagos sopram uma trompa feita do chifre do colosso. Enquanto ela soa, eles continuam voltando. Gaste duas ações padrão adjacente à trompa para quebrá-la e vença o encontro."],
        ["Descer pela espinha", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Equilibre-se nas vértebras com Acrobacia, salte os vãos com Atletismo e ache as vértebras podres com Percepção."]
      ]
    }
  ],
  guardians: [
    {
      id: "devorador-da-carcaca", name: "O Devorador da Carcaça",
      briefing: "O fedor chega antes dele. O morgue’raz se arrasta para fora do coração do colosso, onde come há anos. A falange de ossos roídos que ele deixou para trás se ergue entre o grupo e o esterno.",
      creatures: [{ id: "morgue-raz", quantity: 1 }, { id: "falange", quantity: 1 }]
    },
    {
      id: "colosso-de-salmoura", name: "Colosso de Salmoura",
      briefing: "A salmoura do esterno se levanta numa forma pesada de lama salgada. Cada golpe deixa uma crosta de sal que prende os movimentos.",
      creatures: [{ id: "golem-de-barro", quantity: 1 }]
    },
    {
      id: "o-que-matou-o-colosso", name: "O que Matou o Colosso",
      briefing: "A lagoa sob as costelas se liga ao mar por baixo. A coisa que encalhou o colosso ainda volta para comer o que sobra dele, e hoje encontra o grupo no caminho.",
      creatures: [{ id: "pliorex-abissal", quantity: 1 }]
    }
  ]
};
