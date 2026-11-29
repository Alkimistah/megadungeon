import { islandGuardianBuffs } from "./archipelagoGuardianBuffs.js";

// O dorso de um Peixe-Recife colossal (Ameaças de Arton, p. 321) que engoliu o fragmento e adoeceu.
const DIGESTION_RULE = "Rodadas 1, 4, 7…: calmaria, nada acontece. Rodadas 2, 5, 8…: contração, quem está na faixa junto às paredes é empurrado 1,5m para o centro, sem teste e sem dano, e a faixa vira terreno difícil até a rodada seguinte. Rodadas 3, 6, 9…: suco gástrico, quem começa o turno numa poça sofre 2d6 de ácido (Reflexos CD 20 reduz à metade); os lefeu são imunes a ácido.";

export const livingExploration = {
  pilot: "living-sectors",
  combatChallenge: 8,
  guardianBuffs: islandGuardianBuffs,
  terrain: {
    name: "Ilha Viva",
    effect: "Escamas, coral, carne viva, crosta rubra, poças de maré, correnteza das guelras, paredão da barbatana e fendas na couraça. Nenhum terreno novo.",
    features: [
      {
        name: "Escamas e coral",
        effect: "Escamas e areia são o chão comum. Coral é obstáculo que dá cobertura, e o coral quebrado é terreno difícil."
      },
      {
        name: "Carne viva e crosta rubra",
        effect: "Onde a doença abriu a couraça, o chão é terreno difícil."
      },
      {
        name: "Poças e guelras",
        effect: "Poças de maré são água rasa ou funda. Nas guelras, a água corre como correnteza."
      },
      {
        name: "Barbatana dorsal",
        effect: "Paredão de 3m. Escalar exige Atletismo CD 20 (Livro Básico p. 116). Quem falha por 5 ou mais cai e sofre 2d6. Uma rampa de cracas sobe sem teste."
      },
      {
        name: "Espasmo do peixe",
        effect: "Em todo combate de setor, no início da 3ª rodada, o peixe estremece. Toda criatura no chão faz Reflexos CD 20 ou fica caída. Quem voa ou nada não é afetado. Não causa dano."
      }
    ]
  },
  sectors: [
    {
      direction: "NO", name: "Praia das Escamas",
      tasks: [
        ["Varar o bote nas escamas", "combate", "O bote encosta numa praia de escamas do tamanho de escudos, cobertas de areia. Os parasitas saem da arrebentação. Vença o encontro sem deixar um inimigo adjacente ao bote no fim de uma rodada."],
        ["Limpar a linha da maré", "combate", "Mortos inchados de vermes apodrecem na linha da maré e espalham a infestação. Gaste uma ação padrão adjacente a cada um dos dois montes e vença o encontro."],
        ["Pisar leve nas escamas", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Ache as escamas firmes com Percepção, suba a crista de escamas com Atletismo e não acorde a febre do peixe com Furtividade. Na segunda falha, o peixe estremece e o grupo volta ao bote."]
      ]
    },
    {
      direction: "N", name: "Lagoa do Respiradouro",
      tasks: [
        ["Atravessar entre os jatos", "combate", "No meio da lagoa, o respiradouro do peixe sopra um jato a cada respiração. No início de cada rodada par, quem está numa casa de jato é empurrado 3 m para fora (Fortitude CD 20 evita), sem dano. Vença o encontro e alcance o marco na margem oposta."],
        ["Desentupir o respiradouro", "combate", "Uma crosta rubra entope metade do respiradouro, e o peixe respira mal. Gaste duas ações padrão adjacente à crosta para arrancá-la e vença o encontro."],
        ["Ler a respiração", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Conte o ritmo do peixe com Percepção, preveja o próximo jato com Sobrevivência e passe entre as bocas com Acrobacia. Na segunda falha, um jato arremessa o grupo de volta à margem."]
      ]
    },
    {
      direction: "NL", name: "Aldeia do Casco",
      tasks: [
        ["Libertar os pescadores", "combate", "Os devotos do Oceano viviam aqui havia gerações, levados pelo peixe de mar em mar. Alguns ainda resistem à corrupção, trancados numa casa de concha. Gaste duas ações padrão adjacente à porta para abri-la e vença o encontro."],
        ["Derrubar o altar rubro", "combate", "No templo do Oceano, os convertidos ergueram um altar de matéria vermelha voltado para o fragmento. Gaste duas ações padrão adjacente ao altar para derrubá-lo e vença o encontro."],
        ["Lembrar a velha prece", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Reconheça a prece do Oceano com Religião, convença os últimos pescadores a rezar junto com Diplomacia e perceba quem ainda está são com Intuição. Na segunda falha, os convertidos tocam o sino e a aldeia se fecha."]
      ]
    },
    {
      direction: "O", name: "Floresta de Coral",
      tasks: [
        ["Atravessar a floresta de coral", "combate", "Coral mais alto que uma casa cresce sobre a couraça. O coral é obstáculo, e as galhadas quebradas são terreno difícil. Vença o encontro e alcance a clareira."],
        ["Arrancar o coral podre", "combate", "Uma mancha de coral morto, cheia de vermes, se espalha pela floresta. Gaste duas ações padrão adjacente à mancha para arrancá-la e vença o encontro."],
        ["Seguir as trilhas dos tatus", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Ache as trilhas da manada com Sobrevivência, acalme os tatus-montanha com Adestramento e veja a clareira entre os corais com Percepção."]
      ]
    },
    {
      direction: "L", name: "Ferida Rubra", defaultGuardianBuff: "defense",
      tasks: [
        ["Cauterizar a ferida", "combate", "Aqui a Tormenta furou a couraça. A carne viva é terreno difícil, e a crosta rubra cresce em volta. Gaste duas ações padrão adjacente à borda da ferida para cauterizá-la e vença o encontro."],
        ["Romper o casulo", "combate", "Um casulo de matéria vermelha pulsa na beira da ferida e protege o guardião. Gaste duas ações padrão adjacente ao casulo para rompê-lo e vença o encontro."],
        ["Limpar a ferida", "engenho", "Obtenha 3 sucessos antes de 2 falhas. Limpe a carne com Cura, prepare um unguento com Ofício (alquimista) e contenha a matéria vermelha com Misticismo."]
      ]
    },
    {
      direction: "SO", name: "Barbatana Dorsal", defaultGuardianBuff: "hp",
      tasks: [
        ["Escalar a barbatana", "combate", "A barbatana dorsal se ergue como um paredão de 3 m coberto de cracas. Escale com Atletismo CD 20 ou suba pela rampa de cracas do canto. Vença o encontro no alto, onde está o marco."],
        ["Cortar os vermes da barbatana", "combate", "Vermes grandes como cobras se agarram à base da barbatana e sugam a força do peixe. Gaste uma ação padrão adjacente a cada um dos dois ninhos e vença o encontro."],
        ["Atravessar a crista", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Equilibre-se no fio da barbatana com Acrobacia, puxe o grupo pelas cracas com Atletismo e preveja as rajadas com Sobrevivência."]
      ]
    },
    {
      direction: "S", name: "Grutas das Guelras", defaultGuardianBuff: "reinforced-rd",
      tasks: [
        ["Cruzar a guelra", "combate", "As guelras são grutas fundas que puxam e soltam água. A correnteza arrasta pela gruta. Vença o encontro e alcance o marco do outro lado."],
        ["Desobstruir a guelra", "combate", "Cascos e redes engolidos entopem uma guelra, e o peixe sufoca. Gaste três ações padrão adjacente ao entulho para soltá-lo e vença o encontro."],
        ["Respirar com a guelra", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Prenda o fôlego com Fortitude, nade contra a puxada com Atletismo e ache a fresta de ar com Percepção."]
      ]
    },
    {
      direction: "SL", name: "Ninho dos Parasitas", defaultGuardianBuff: "immunity-atordoado",
      tasks: [
        ["Queimar os ovos", "combate", "Cachos de ovos rubros cobrem a couraça. Gaste uma ação padrão adjacente a cada um dos dois cachos e vença o encontro."],
        ["Fechar a fenda", "combate", "Uma fenda na couraça desce até o ventre, e por ela sobem os parasitas. Vença o encontro diante da fenda para selá-la."],
        ["Atravessar o ninho", "infiltração", "Obtenha 3 sucessos antes de 2 falhas. Pise entre os ovos com Furtividade, perceba as sentinelas com Percepção e escolha o caminho de couraça firme com Sobrevivência."]
      ]
    }
  ],
  guardians: [
    {
      id: "muda-no-escuro", name: "A Muda no Escuro",
      briefing: "Algo se mexe dentro do suco. É um caranguejo-demônio do tamanho de um cavalo, com a casca ainda mole da muda, abraçado ao fragmento. Ele cresceu aqui dentro, comendo tudo o que o peixe engole. Começa submerso numa poça, onde tem Furtividade +19.",
      rule: DIGESTION_RULE,
      creatures: [{ id: "lefeu-morgadrel-jovem", quantity: 1 }]
    },
    {
      id: "aspecto-que-devora", name: "O Aspecto que Devora",
      briefing: "O fragmento pulsa, e a matéria vermelha ganha forma: um aspecto de Aharadak, o Deus da Tormenta, nasce da ferida. Dentro de uma criatura que engole, ele também engole.",
      rule: DIGESTION_RULE,
      creatures: [{ id: "aspecto-de-aharadak", quantity: 1 }]
    },
    {
      id: "cavalaria-do-ventre", name: "A Cavalaria do Ventre",
      briefing: "Um hurobakk e dois geraktril fizeram do ventre um quartel. Eles patrulham as poças em volta do fragmento como cavalaria e escolta.",
      rule: DIGESTION_RULE,
      creatures: [{ id: "lefeu-hurobakk", quantity: 1 }, { id: "geraktril", quantity: 2 }]
    }
  ]
};
