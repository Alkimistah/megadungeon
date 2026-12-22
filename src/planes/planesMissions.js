import { CATEGORY_REWARD_BONUS, calculateMissionReward } from "../missions/missionRewards.js";
import { MISSION_CATEGORIES } from "../missions/missionTables.js";
import { createRng, pick, shuffle } from "../random.js";
import { getPlanesTier, LAST_PLANES_FLOOR, PLANE_DOORS, PLANES_TIERS } from "./planesContent.js";

/** Andares do plano (1 a 5) com missão. O 2º e o 4º têm o tesouro guardado, e o 5º é o do chefe. */
export const MISSION_STEPS = [1, 3];

/** Quantas missões o grupo aceita na expedição, como nas outras faixas. */
export const MAX_MISSIONS = 3;

const RISKY_REWARD_MULTIPLIER = 1.5;

// Pedidos do Salão de Registro, por plano. Cada um é resolvido por um personagem, com um teste de uma das duas
// perícias. Falhar num arriscado (`risky`) sobe a pressão do plano.
const PLANE_MISSIONS = {
  fogo: [
    {
      id: "obsidiana", title: "Vidro que ainda pinga", category: "collection", risky: false,
      text: "Um vidreiro de Práxis quer obsidiana mole, tirada da margem da lava antes de endurecer.",
      skills: ["Ofício", "Sobrevivência"],
      proof: "Entregar o bloco de obsidiana inteiro."
    },
    {
      id: "marcos", title: "Marcos sob a cinza", category: "exploration", risky: false,
      text: "Uma expedição antiga marcou um caminho seguro com estacas de ferro. A cinza cobriu todas.",
      skills: ["Percepção", "Conhecimento"],
      proof: "Trazer o mapa com os marcos encontrados."
    },
    {
      id: "martelo", title: "O martelo emprestado", category: "recovery", risky: false,
      text: "Um ferreiro emprestou seu melhor martelo a um explorador. A ferramenta ficou numa bancada das salamandras, à vista de todas.",
      skills: ["Diplomacia", "Ladinagem"],
      proof: "Devolver o martelo ao ferreiro."
    },
    {
      id: "ovos", title: "Contar os ovos", category: "investigation", risky: true,
      text: "Os Vigias querem saber quantos ovos há num ninho aberto na rocha quente. A mãe dorme em cima deles.",
      skills: ["Furtividade", "Adestramento"],
      proof: "Informar o número de ovos e o tamanho da mãe."
    },
    {
      id: "brasa", title: "A brasa que não apaga", category: "anomalous", risky: true,
      text: "Uma brasa flutua acima do chão e cresce quando alguém fala. Um pesquisador da guilda a quer presa num frasco.",
      skills: ["Misticismo", "Vontade"],
      proof: "Entregar o frasco fechado, com a brasa acesa."
    },
    {
      id: "alianca", title: "A aliança na fornalha", category: "rescue", risky: true,
      text: "Uma viúva pede a aliança do marido. Ela brilha no fundo de uma fornalha que ainda respira.",
      skills: ["Reflexos", "Atletismo"],
      proof: "Entregar a aliança à viúva."
    }
  ],
  agua: [
    {
      id: "gelo-azul", title: "Gelo de mil anos", category: "collection", risky: false,
      text: "Um curandeiro precisa de gelo azul, tirado do meio do bloco. O de fora não serve.",
      skills: ["Ofício", "Cura"],
      proof: "Entregar o gelo ainda azul."
    },
    {
      id: "carta-nautica", title: "A carta que muda", category: "exploration", risky: false,
      text: "O Salão de Registro tem uma carta náutica deste andar, e os canais dela não batem. Falta alguém corrigir os traços.",
      skills: ["Pilotagem", "Conhecimento"],
      proof: "Devolver a carta corrigida."
    },
    {
      id: "diario-de-bordo", title: "O último registro", category: "recovery", risky: false,
      text: "O diário de um navio naufragado está numa cabine alagada, trancado na gaveta do capitão.",
      skills: ["Ladinagem", "Investigação"],
      proof: "Entregar o diário, mesmo molhado."
    },
    {
      id: "voz-do-poco", title: "A voz do poço", category: "investigation", risky: true,
      text: "Alguém responde do fundo de um poço, sempre com a verdade. O pedido é descobrir quem é, sem prometer nada a ela.",
      skills: ["Intuição", "Enganação"],
      proof: "Relatar o nome dado pela voz."
    },
    {
      id: "sino", title: "Calar o sino", category: "anomalous", risky: true,
      text: "Um sino submerso toca sozinho, e a água sobe um palmo a cada batida. Alguém precisa mergulhar e prender o badalo.",
      skills: ["Atletismo", "Fortitude"],
      proof: "Trazer o badalo do sino."
    },
    {
      id: "oferenda", title: "Oferenda das marés", category: "escort", risky: true,
      text: "Uma família de pescadores manda um colar para a corte das marés. Ele deve ser entregue com as palavras certas.",
      skills: ["Religião", "Nobreza"],
      proof: "Trazer a concha que a corte dá em troca."
    }
  ],
  terra: [
    {
      id: "cristais", title: "Cristal sem trinca", category: "collection", risky: false,
      text: "Um lapidador paga bem por um cristal inteiro. Quase todos racham na hora de sair da parede.",
      skills: ["Ofício", "Luta"],
      proof: "Entregar o cristal sem nenhuma trinca."
    },
    {
      id: "galeria", title: "A galeria que falta", category: "exploration", risky: false,
      text: "No mapa da mina há uma galeria riscada à mão. O Salão de Registro quer saber se ela existe.",
      skills: ["Investigação", "Sobrevivência"],
      proof: "Descrever a galeria e o que a fechou."
    },
    {
      id: "carrinho", title: "O carrinho número sete", category: "recovery", risky: false,
      text: "Mineradores largaram um carrinho com as ferramentas da família inteira. As rodas afundaram na lama.",
      skills: ["Atletismo", "Pilotagem"],
      proof: "Devolver as ferramentas aos mineradores."
    },
    {
      id: "rosto", title: "Um rosto conhecido", category: "investigation", risky: true,
      text: "Uma das estátuas do andar é igual a um explorador desaparecido. A irmã dele quer saber se é ele.",
      skills: ["Cura", "Intuição"],
      proof: "Contar à irmã a verdade sobre a estátua."
    },
    {
      id: "filhote", title: "O filhote do túnel", category: "trial", risky: true,
      text: "Um filhote de terrier se perdeu do rebanho e chora perto demais das paredes frágeis. Leve-o de volta sem assustá-lo.",
      skills: ["Adestramento", "Furtividade"],
      proof: "Trazer um tufo do pelo do filhote."
    },
    {
      id: "coracao", title: "A pedra que bate", category: "anomalous", risky: true,
      text: "Há uma pedra que pulsa como um coração, e o teto se mexe junto. Alguém precisa acalmar o ritmo.",
      skills: ["Misticismo", "Atuação"],
      proof: "Registrar o ritmo antes e depois."
    }
  ],
  ar: [
    {
      id: "penas", title: "Penas da borda", category: "collection", risky: false,
      text: "Um fabricante de flechas quer penas de grifo caídas sozinhas. Elas param nas beiradas das ilhas.",
      skills: ["Acrobacia", "Percepção"],
      proof: "Entregar um maço de penas inteiras."
    },
    {
      id: "correntes", title: "O mapa dos ventos", category: "exploration", risky: false,
      text: "Uma navegadora quer saber para onde sopra cada corrente entre as ilhas, e a que hora ela muda.",
      skills: ["Conhecimento", "Sobrevivência"],
      proof: "Entregar o desenho das correntes."
    },
    {
      id: "carta-presa", title: "Correio atrasado", category: "escort", risky: false,
      text: "Uma carta precisa chegar a um cavaleiro que vive na ilha vizinha. Ele só recebe quem chega montado ou acerta o alvo dele com a carta na flecha.",
      skills: ["Cavalgar", "Pontaria"],
      proof: "Trazer o recibo assinado pelo cavaleiro."
    },
    {
      id: "pipa", title: "A pipa do menino", category: "rescue", risky: true,
      text: "Um menino perdeu o irmão nesta masmorra e quer a pipa dele. Ela está presa numa pedra que gira sobre o vazio.",
      skills: ["Reflexos", "Atletismo"],
      proof: "Entregar a pipa ao menino."
    },
    {
      id: "conversa", title: "O que o vento repete", category: "investigation", risky: true,
      text: "O vento repete uma conversa antiga sobre a masmorra. Para ouvir o fim dela, é preciso responder como se fosse um dos dois.",
      skills: ["Atuação", "Enganação"],
      proof: "Escrever a conversa inteira."
    },
    {
      id: "raio", title: "Um raio na garrafa", category: "anomalous", risky: true,
      text: "Um pesquisador da guilda quer um raio vivo. A garrafa ele fornece, a coragem não.",
      skills: ["Misticismo", "Iniciativa"],
      proof: "Entregar a garrafa brilhando."
    }
  ],
  trevas: [
    {
      id: "seda", title: "Seda da noite", category: "collection", risky: false,
      text: "Uma costureira quer fios de teia escura, que só aparecem para quem procura com a ponta dos dedos.",
      skills: ["Ofício", "Sobrevivência"],
      proof: "Entregar um novelo sem nós."
    },
    {
      id: "passos", title: "Quantos passos até a porta", category: "exploration", risky: false,
      text: "Ninguém desenha mapas aqui, porque ninguém enxerga. O Salão de Registro aceita um caminho contado em passos.",
      skills: ["Percepção", "Investigação"],
      proof: "Entregar a contagem dos passos e das curvas."
    },
    {
      id: "divida", title: "A lembrança apostada", category: "recovery", risky: false,
      text: "Um velho perdeu no jogo a lembrança do rosto da esposa. Os jogadores sem rosto aceitam uma revanche.",
      skills: ["Jogatina", "Enganação"],
      proof: "Trazer a ficha de osso com a lembrança."
    },
    {
      id: "nome", title: "O nome na parede", category: "rescue", risky: true,
      text: "Uma exploradora riscou uma despedida na pedra antes de sumir. A mãe quer as palavras exatas, e algo ali não gosta de luz.",
      skills: ["Furtividade", "Religião"],
      proof: "Entregar a despedida copiada."
    },
    {
      id: "cofre", title: "O cofre que sussurra", category: "trial", risky: true,
      text: "O cofre conta um segredo de quem tenta abri-lo, em voz alta. O pedido é pegar o que está dentro e não perder a calma.",
      skills: ["Ladinagem", "Vontade"],
      proof: "Entregar o envelope lacrado do cofre."
    },
    {
      id: "vela", title: "A vela emprestada", category: "anomalous", risky: true,
      text: "Uma vela queima sem gastar e atrai tudo o que está no escuro. Um templo a quer apagada, com o pavio inteiro.",
      skills: ["Misticismo", "Reflexos"],
      proof: "Entregar a vela apagada."
    }
  ],
  luz: [
    {
      id: "orvalho", title: "Orvalho de cristal", category: "collection", risky: false,
      text: "Uma boticária precisa do orvalho que se forma nos cristais. Uma mão quente estraga tudo.",
      skills: ["Cura", "Ofício"],
      proof: "Entregar o frasco com o orvalho claro."
    },
    {
      id: "vitral", title: "A história do vitral", category: "exploration", risky: false,
      text: "Um vitral conta quem construiu este lugar. O Salão de Registro quer a história completa, com os brasões.",
      skills: ["Nobreza", "Conhecimento"],
      proof: "Entregar o desenho do vitral e o relato."
    },
    {
      id: "livro", title: "O livro da criança", category: "escort", risky: false,
      text: "Uma criança lê em voz alta e pede sempre o próximo volume. Um bibliotecário de Práxis finalmente o encontrou.",
      skills: ["Diplomacia", "Atuação"],
      proof: "Trazer o primeiro volume de volta."
    },
    {
      id: "reflexo", title: "O reflexo atrasado", category: "investigation", risky: true,
      text: "Num dos espelhos, o reflexo chega um instante depois. Os Vigias querem saber o que ele faz nesse instante.",
      skills: ["Percepção", "Intuição"],
      proof: "Relatar o que o reflexo fez."
    },
    {
      id: "juramento", title: "O juramento sem fim", category: "trial", risky: true,
      text: "Um cavaleiro de luz repete o mesmo juramento há séculos. Ele só descansa se alguém o repetir inteiro, sem desviar os olhos.",
      skills: ["Religião", "Vontade"],
      proof: "Trazer a insígnia que ele entrega."
    },
    {
      id: "sombra", title: "A última sombra", category: "anomalous", risky: true,
      text: "Uma sombra sem dono corre pelo andar, fugindo da claridade. Um pesquisador da guilda a quer dentro de uma caixa.",
      skills: ["Acrobacia", "Misticismo"],
      proof: "Entregar a caixa fechada, mais fria que o ar."
    }
  ]
};

export function getPlaneMissions(planeId) {
  return Object.hasOwn(PLANE_MISSIONS, planeId) ? PLANE_MISSIONS[planeId] : [];
}

/** Valor em T$: a conta das outras faixas, pelo ND do andar. */
function getMissionPayout(challenge, risky) {
  return calculateMissionReward({
    challenge,
    multiplier: CATEGORY_REWARD_BONUS * (risky ? RISKY_REWARD_MULTIPLIER : 1),
    turnInValue: 0
  }).totalPayout;
}

/**
 * Junta o texto do pedido à CD e ao prêmio. Com `floor`, os valores são os do andar; sem ele (a porta ainda não foi
 * atravessada), `dc` e `payout` são o menor e o maior valor possíveis a partir de `fromFloor`.
 * Devolve null se o plano, o andar ou o pedido não existir.
 */
export function describePlaneMission({ planeId, missionId, step, floor = null, fromFloor }) {
  const mission = getPlaneMissions(planeId).find(({ id }) => id === missionId);
  if (!mission) return null;
  const tier = getPlanesTier(floor);
  if (floor !== null && !tier) return null;
  const tiers = tier ? [tier] : PLANES_TIERS.filter(({ floors }) => floors[1] >= fromFloor);
  const range = (values) => [...new Set([Math.min(...values), Math.max(...values)])];
  return {
    ...mission,
    skills: [...mission.skills],
    planeId,
    step,
    floor,
    categoryLabel: MISSION_CATEGORIES[mission.category].label,
    dc: range(tiers.map(({ dc }) => dc)),
    payout: range(tiers.map(({ challenge }) => getMissionPayout(challenge, mission.risky)))
  };
}

/** Quantos pedidos cabem numa expedição que começa em `floor`: cada um é de um plano, e cada plano ocupa cinco andares. */
export function getMissionLimit(floor) {
  return Math.min(MAX_MISSIONS, Math.ceil((LAST_PLANES_FLOOR - floor + 1) / 5));
}

/** Quadro do começo da expedição: um pedido por plano, metade comum e metade arriscada, no 1º ou no 3º andar. */
export function getMissionOffers({ seed, floor }) {
  const rng = createRng(`${seed}:missoes`);
  const half = PLANE_DOORS.length / 2;
  const kinds = shuffle(rng, PLANE_DOORS.map((_, index) => index < half));
  const steps = shuffle(rng, PLANE_DOORS.map((_, index) => MISSION_STEPS[index % MISSION_STEPS.length]));
  return PLANE_DOORS.map(({ id: planeId }, index) => {
    const mission = pick(rng, getPlaneMissions(planeId).filter(({ risky }) => risky === kinds[index]));
    return describePlaneMission({ planeId, missionId: mission.id, step: steps[index], fromFloor: floor });
  });
}
