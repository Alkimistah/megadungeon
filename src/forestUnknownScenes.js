import { pick } from "./random.js";

export const FOREST_UNKNOWN_REVEALS = [
  { label: "Encontro normal", weight: 25 },
  { label: "Encontro elite", weight: 10 },
  { label: "Armadilha", weight: 10 },
  { label: "Obstáculo", weight: 5 },
  { label: "Exploração", weight: 20 },
  { label: "Descoberta", weight: 10 },
  { label: "Tesouro", weight: 6 },
  { label: "Acampamento", weight: 8 },
  { label: "Descanso falso", weight: 6 }
];

export const FOREST_UNKNOWN_REVEALS_V10 = [
  { label: "Encontro normal", weight: 25 },
  { label: "Encontro elite", weight: 10 },
  { label: "Armadilha", weight: 10 },
  { label: "Travessia", weight: 35 },
  { label: "Tesouro", weight: 6 },
  { label: "Acampamento", weight: 8 },
  { label: "Descanso falso", weight: 6 }
];

export const FOREST_CROSSING_SCENES = [
  { id: "trilha-engolida", terrains: ["Floresta"], hard: false, title: "Trilha engolida",
    description: "A trilha some sob uma camada nova de samambaias e raízes. Três aberturas na mata parecem caminhos, mas só uma segue adiante.",
    skill: "Sobrevivência", roller: "one", rollerLabel: "Um personagem (o guia)",
    failure: "O grupo dá a volta e chega ao próximo encontro pelo lado errado.", condition: "desprevenido na 1ª rodada do próximo encontro",
    criticalFailure: "O guia despenca numa ravina coberta de folhas: perde {perda}.", lossResource: "PV" },
  { id: "cortina-de-espinheiros", terrains: ["Floresta"], hard: false, title: "Cortina de espinheiros",
    description: "Uma muralha de espinheiros fecha a passagem de ponta a ponta. Os galhos são grossos e se enroscam em tudo o que passa.",
    skill: "Atletismo ou Acrobacia", roller: "each", rollerLabel: "Cada personagem",
    failure: "Cortes fundos nos braços e nas pernas.", condition: "começa o próximo encontro sangrando",
    criticalFailure: "Fica preso entre os galhos e se rasga para sair: perde {perda}.", lossResource: "PV" },
  { id: "clareira-do-polen-dourado", terrains: ["Floresta"], hard: true, title: "Clareira do pólen dourado",
    description: "Flores amarelas cobrem a clareira inteira. Cada passo levanta uma nuvem de pólen doce, e as pálpebras ficam pesadas.",
    skill: "Fortitude", roller: "each", rollerLabel: "Cada personagem",
    failure: "O grupo cochila em pé e precisa ser sacudido.", condition: "fatigado até o próximo descanso",
    criticalFailure: "Desmaia no meio das flores e acorda zonzo: perde {perda}.", lossResource: "PM" },
  { id: "lodacal-que-puxa", terrains: ["Pântano"], hard: false, title: "Lodaçal que puxa",
    description: "O chão firme acaba de repente. A lama escura chega aos joelhos e puxa as botas a cada passo.",
    skill: "Atletismo", roller: "each", rollerLabel: "Cada personagem",
    failure: "As pernas saem pesadas de lama.", condition: "lento na 1ª rodada do próximo encontro",
    criticalFailure: "Afunda até o peito e engole água podre: perde {perda}.", lossResource: "PV" },
  { id: "nuvem-de-mosquitos", terrains: ["Pântano"], hard: false, title: "Nuvem de mosquitos",
    description: "Um zumbido grave cresce até virar uma nuvem escura que cobre o caminho. Os insetos picam sem parar.",
    skill: "Fortitude", roller: "each", rollerLabel: "Cada personagem",
    failure: "As picadas incham ao redor dos olhos.", condition: "ofuscado durante o próximo encontro",
    criticalFailure: "Febre forte das picadas: perde {perda}.", lossResource: "PV" },
  { id: "charco-das-luzes", terrains: ["Pântano"], hard: true, title: "Charco das luzes",
    description: "Pequenas luzes azuladas dançam sobre a água parada. Elas parecem apontar o caminho seco, e é difícil desviar os olhos delas.",
    skill: "Vontade", roller: "each", rollerLabel: "Cada personagem",
    failure: "Quem segue as luzes anda em círculos por horas.", condition: "fatigado até o próximo descanso",
    criticalFailure: "As luzes drenam a mente de quem as segue até o fim: perde {perda}.", lossResource: "PM" },
  { id: "vau-de-pedras-lisas", terrains: ["Aquático"], hard: false, title: "Vau de pedras lisas",
    description: "O rio é raso, mas as pedras do fundo estão cobertas de limo. A correnteza empurra de lado.",
    skill: "Acrobacia", roller: "each", rollerLabel: "Cada personagem",
    failure: "Cai na água gelada e segue ensopado.", condition: "fraco durante o próximo encontro",
    criticalFailure: "A correnteza arrasta contra as pedras: perde {perda}.", lossResource: "PV" },
  { id: "balsa-de-troncos", terrains: ["Aquático"], hard: false, title: "Balsa de troncos",
    description: "A única travessia é uma balsa velha presa a uma corda esticada entre as margens. A corda range e a correnteza é forte.",
    skill: "Atletismo ou Sobrevivência", roller: "one", rollerLabel: "Um personagem (quem conduz)",
    failure: "A balsa vira perto da margem e o grupo chega desorganizado.", condition: "desprevenido na 1ª rodada do próximo encontro",
    criticalFailure: "Quem conduz é atingido por um tronco à deriva: perde {perda}.", lossResource: "PV" },
  { id: "travessia-a-nado", terrains: ["Aquático"], hard: true, title: "Travessia a nado",
    description: "Não há vau nem ponte. O rio é fundo, escuro e rápido, e a outra margem fica a uns vinte metros.",
    skill: "Atletismo (nadar contra a correnteza)", roller: "each", rollerLabel: "Cada personagem",
    failure: "Chega à outra margem sem fôlego e tremendo.", condition: "fatigado até o próximo descanso",
    criticalFailure: "Quase se afoga antes de ser puxado: perde {perda}.", lossResource: "PV" },
  { id: "encosta-de-cascalho", terrains: ["Colinas"], hard: false, title: "Encosta de cascalho",
    description: "A descida é uma rampa de pedras soltas. Qualquer passo errado leva uma avalanche de cascalho morro abaixo.",
    skill: "Acrobacia", roller: "each", rollerLabel: "Cada personagem",
    failure: "Escorrega metade da encosta e chega esfolado, com a armadura torta.", condition: "vulnerável durante o próximo encontro",
    criticalFailure: "Rola encosta abaixo: perde {perda}.", lossResource: "PV" },
  { id: "garganta-dos-ecos", terrains: ["Colinas"], hard: false, title: "Garganta dos ecos",
    description: "Uma passagem estreita entre rochas altas. Cada som volta três vezes, e há movimento mais à frente.",
    skill: "Furtividade", roller: "each", rollerLabel: "Cada personagem",
    failure: "O eco denuncia o grupo, e quem espera adiante se prepara.", condition: "−5 em Iniciativa no próximo encontro",
    criticalFailure: "Uma pedra desprendida pelo barulho atinge quem falhou: perde {perda}.", lossResource: "PV" },
  { id: "paredao-de-pedra", terrains: ["Colinas"], hard: true, title: "Paredão de pedra",
    description: "O caminho termina num paredão de uns doze metros. Há fendas e raízes para apoiar as mãos, mas a rocha esfarela.",
    skill: "Atletismo (escalar)", roller: "each", rollerLabel: "Cada personagem",
    failure: "A subida pela rota mais longa esgota o grupo.", condition: "fatigado até o próximo descanso",
    criticalFailure: "Cai de meia altura: perde {perda}.", lossResource: "PV" },
  { id: "ponte-de-cipos", hard: false, title: "Ponte de cipós",
    description: "Uma ponte de cipós trançados cruza uma fenda funda. Ela balança com o vento e algumas tábuas faltam.",
    skill: "Acrobacia ou Atletismo", roller: "each", rollerLabel: "Cada personagem",
    failure: "A vertigem não passa logo.", condition: "enjoado na 1ª rodada do próximo encontro",
    criticalFailure: "Uma tábua cede e ele fica pendurado até ser puxado: perde {perda}.", lossResource: "PV" },
  { id: "territorio-marcado", hard: false, title: "Território marcado",
    description: "Troncos arranhados, ossos roídos e um cheiro forte de animal. Algo grande marcou este trecho como seu.",
    skill: "Percepção ou Sobrevivência", roller: "one", rollerLabel: "Um personagem (quem vai à frente)",
    failure: "O grupo atravessa o território errado e segue tenso.", condition: "abalado durante o próximo encontro",
    criticalFailure: "O dono do território dá um bote e some na mata: quem foi à frente perde {perda}.", lossResource: "PV" }
];

const SCENES = {
  Obstáculo: [
    {
      kind: "obstacle", title: "Margem instável", nd: 1, skill: "Atletismo",
      terrains: ["Aquático", "Pântano"],
      description: "A beira da água cede em placas e deixa firme apenas uma faixa estreita.",
      approach: "Atravessem um de cada vez por terreno firme ou ajudem o grupo a passar.",
      success: "O grupo cruza pela margem sem se expor à água.",
      failure: "O grupo precisa lidar com a água ou lama já descrita no terreno para terminar a travessia."
    },
    {
      kind: "obstacle", title: "Passagem interrompida", nd: 1, skill: "Sobrevivência",
      description: "O caminho termina em um trecho de solo rompido, com a continuação visível do outro lado.",
      approach: "Procurem uma volta firme ou tracem uma passagem curta pelo terreno ao redor.",
      success: "O grupo encontra um traçado firme e retoma a rota.",
      failure: "O grupo segue pela volta mais longa. O mestre decide se os efeitos do terreno se aplicam."
    }
  ],
  Exploração: [
    {
      kind: "exploration", title: "Pedido na margem", nd: 0.5, skill: "Atletismo",
      terrains: ["Aquático", "Pântano"],
      description: "Dois viajantes observam um embrulho preso junto à margem. Eles pedem ajuda para recuperá-lo.",
      approach: "Perguntem o que há no embrulho, ajudem a puxá-lo de terra firme ou sigam viagem.",
      success: "Os viajantes recuperam o material e contam o que observaram nesta travessia.",
      failure: "O embrulho se perde de vista. O mestre pode encerrar a interação e seguir com a rota."
    },
    {
      kind: "exploration", title: "Marcas de passagem", nd: 0.5, skill: "Sobrevivência",
      description: "Marcas recentes cruzam a rota e desaparecem em solo mais firme.",
      approach: "Leiam as marcas a partir da trilha ou façam uma busca curta pelas imediações.",
      success: "O grupo distingue a direção aproximada e há quanto tempo houve movimento por ali.",
      failure: "As marcas ficam inconclusivas. O grupo pode prosseguir sem essa informação."
    }
  ],
  Descoberta: [
    {
      kind: "discovery", title: "Vista da encosta", nd: 0.5, skill: "Percepção",
      terrains: ["Colinas"],
      description: "Uma abertura na encosta permite observar o trecho já percorrido e a saída desta passagem.",
      approach: "Procurem uma posição firme e façam um esboço do entorno.",
      success: "O grupo identifica um ponto de referência para orientar o deslocamento nesta região.",
      failure: "A vista é parcial. O grupo mantém as referências que já possuía."
    },
    {
      kind: "discovery", title: "Referência de viagem", nd: 0.5, skill: "Percepção",
      description: "Uma marca de viajantes indica um ponto de referência reconhecível no terreno ao redor.",
      approach: "Inspecionem a marca e comparem a indicação com o terreno visível.",
      success: "O grupo consegue identificar este ponto de passagem se precisar voltar.",
      failure: "O sentido da marca não fica claro. A rota permanece disponível."
    }
  ],
  "Descanso falso": [
    {
      kind: "falseRest", title: "Abrigo no leito de cheia", nd: 1,
      terrains: ["Aquático", "Pântano"],
      description: "Uma saliência parece seca, mas galhos presos acima do chão mostram que a água alcança o abrigo.",
      approach: "Observem as marcas de cheia e identifiquem uma saída para solo firme.",
      success: "O grupo reconhece o risco e atravessa a área sem montar acampamento.",
      failure: "O grupo precisa abandonar o abrigo pela margem. Aplique apenas os efeitos de água ou lama que o terreno apresenta."
    },
    {
      kind: "falseRest", title: "Abrigo sem saída segura", nd: 1,
      description: "O recanto oferece cobertura, mas a passagem de volta se estreita sobre solo instável.",
      approach: "Confiram o solo e as saídas antes de pousar o equipamento.",
      success: "O grupo reconhece a instabilidade e sai com o equipamento.",
      failure: "O mestre descreve a retirada sob pressão e usa os efeitos do terreno já informados, se relevantes."
    }
  ]
};

export function isForestSceneReveal(label) {
  return label === "Travessia" || Object.hasOwn(SCENES, label);
}

export function chooseForestUnknownScene(label, environment, rng) {
  const scenes = SCENES[label];
  const matching = scenes.filter(scene => scene.terrains?.includes(environment.terrain.name));
  const { terrains, ...scene } = pick(rng, matching.length ? matching : scenes.filter(scene => !scene.terrains));
  return scene;
}

export function chooseForestCrossingScene(environment, rng) {
  const terrainName = environment?.terrain?.name;
  const eligible = FOREST_CROSSING_SCENES.filter(
    scene => !scene.terrains || scene.terrains.includes(terrainName)
  );
  const { terrains, ...scene } = pick(rng, eligible);
  return scene;
}

export function getForestCrossingValues(scene, floor, profile) {
  const baseDc = profile.recommendations.baseDcByFloor[floor];
  const baseNd = profile.challengeRules.floorBands.find(band => band.floors.includes(floor)).byType.normal;
  const dc = baseDc + (scene.hard ? 2 : 0);
  const nd = baseNd + (scene.hard ? 1 : 0);
  const extraMinutes = scene.hard ? 60 : 30;
  const loss = `${nd}d6 ${scene.lossResource}`;
  return { dc, nd, extraMinutes, loss };
}
