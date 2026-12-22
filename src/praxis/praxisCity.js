// Dados da cidade de Práxis, transcritos do conteúdo aprovado.
// x, y e r dos hotspots são porcentagens da largura da imagem do mapa.
import { FLOOR_PROFILES } from "../floorProfiles/index.js";
import { formatTs } from "../format.js";

/** Um serviço por entrada com custo no perfil. Uma faixa oculta não está em FLOOR_PROFILES e não aparece aqui. */
export function describeReturnCosts(profiles) {
  return profiles.flatMap(({ entries = [] }) => entries).map(({ floor, cost }) =>
    `Retorno ao andar ${floor}: ${formatTs(cost.group)} mais ${formatTs(cost.extra)} por extra.`);
}

export const PRAXIS_OVERVIEW = {
  "description": [
    "Práxis é uma cidade anômala em Arton. Foi erguida de repente e cresce sem parar. Não há registros confiáveis da fundação. Os elfos de Wynlla dizem que ali havia só um vale enevoado e instável, e os viajantes mais antigos contam que já existia uma estrutura subterrânea antes das primeiras construções. Hoje a cidade cresce de forma ordenada, quase artificial, como se obedecesse a uma lógica invisível.",
    "\"Isso não deveria existir — mas funciona melhor que todas as outras cidades de mesmo tamanho.\"",
    "Não há rei visível nem conselho tradicional. Há decretos, leis e uma organização impecável, sem que ninguém consiga apontar quem os criou. A cidade funciona, e isso basta para a maioria. Todos os caminhos levam à masmorra."
  ],
  "size": "Cerca de 3,2 km de diâmetro (uns 8 km²), com avenidas largas, distritos bem definidos, praças, canais e áreas verdes.",
  "population": "São 50 mil moradores. A cidade costuma ter de 60 a 65 mil pessoas presentes, e perto de 80 mil em grandes expedições e leilões.",
  "travel": [
    {
      "route": "Mesmo distrito",
      "onFoot": "5–10 min",
      "mounted": "até 5 min"
    },
    {
      "route": "Distrito vizinho",
      "onFoot": "10–20 min",
      "mounted": "5–15 min"
    },
    {
      "route": "Praça do Núcleo até um distrito principal",
      "onFoot": "10–15 min",
      "mounted": "5–10 min"
    },
    {
      "route": "Praça do Núcleo até a Borda Viva",
      "onFoot": "15–25 min",
      "mounted": "10–15 min"
    },
    {
      "route": "Distrito da Guilda até o Comercial",
      "onFoot": "20–30 min",
      "mounted": "15–20 min"
    },
    {
      "route": "Distrito Social até o Arcano",
      "onFoot": "20–30 min",
      "mounted": "15–25 min"
    },
    {
      "route": "Atravessar de norte a sul",
      "onFoot": "40–50 min",
      "mounted": "25–35 min"
    },
    {
      "route": "Atravessar em horário de grande movimento",
      "onFoot": "até 1h05",
      "mounted": "até 40 min"
    }
  ],
  "travelNote": "Em jogo, ir a um local do mesmo distrito não gasta tempo relevante. Mudar de distrito toma parte de uma cena. Cruzar a cidade em dia de feira, ranking ou leilão pode tomar a cena inteira."
};

export const PRAXIS_AREAS = [
  {
    "id": "coracao",
    "name": "Coração de Práxis",
    "hotspots": [
      {
        "x": 50,
        "y": 25,
        "r": 8
      },
      {
        "x": 50,
        "y": 46,
        "r": 14
      }
    ],
    "places": [
      {
        "id": "entrada-da-masmorra",
        "name": "Entrada da Masmorra",
        "description": "Uma masmorra colossal cuja entrada fica no centro da cidade, cercada por todos os lados pelo Salão de Registro dos Exploradores. Do lado de fora, ela não é visível de forma óbvia: a entrada fica num jardim interno, marcada por um arco de pedra negra que nunca se deteriora. Não se sabe se a cidade cresceu ao redor da masmorra ou se a masmorra surgiu depois, mas a economia, a política e a identidade de Práxis giram em torno dela.",
        "services": [
          "Entrada: T$ 100 por grupo de até 4, mais T$ 25 por membro extra.",
          "Retorno ao andar 11: T$ 200 mais T$ 50 por extra. Retorno ao andar 21: T$ 400 mais T$ 100 por extra.",
          ...describeReturnCosts(FLOOR_PROFILES),
          "Só se entra pelo Salão de Registro, com fiscalização dos Vigias."
        ],
        "rumors": [
          "Quem conquistar a masmorra vai receber uma recompensa enorme.",
          "A masmorra muda de layout conforme aventureiros e grupos diferentes entram nela.",
          "Há pessoas que entram e nunca mais voltam.",
          "Grupos diferentes que entram ao mesmo tempo nunca se encontram na exploração, só nos andares seguros.",
          "A única entrada conhecida é pelo Salão de Registro. Dizem que o salão é o primeiro nível da masmorra, o andar zero.",
          "Quem volta de um andar seguro diz que a escada por onde desceu já não estava lá.",
          "Alguns grupos juram ter ouvido, nos andares mais fundos, algo respirando atrás das paredes.",
          "A masmorra nunca repete um corredor, mas o cheiro de pedra molhada é sempre o mesmo.",
          "Um veterano contou os degraus da entrada na ida e na volta. O número não bateu.",
          "Os monstros só aparecem depois que o primeiro aventureiro do dia passa pelo arco."
        ]
      },
      {
        "id": "praca-do-nucleo",
        "name": "Praça do Núcleo",
        "description": "Uma praça larga de pedra clara no centro de Práxis, sempre cheia de aventureiros, mercadores, curiosos e funcionários do Salão de Registro. As ruas dela levam aos principais distritos. No centro há um monólito de cristal levemente pulsante, que parece reagir à masmorra e às pessoas que passam.",
        "rumors": [
          "O monólito registra quem entra e sai da masmorra, mesmo sem ninguém tocá-lo.",
          "Às vezes, pessoas ouvem vozes vindas do cristal, como ecos de aventureiros que estão na masmorra naquele momento.",
          "Dizem que o monólito pertence a Tanna-Toh e foi colocado ali pelo próprio avatar da deusa.",
          "Alguns acreditam que o monólito não observa só a masmorra, mas a cidade inteira.",
          "Em noites sem lua, o monólito pulsa num ritmo lento e constante, como um coração.",
          "As crianças apostam quem consegue encostar no cristal. Ninguém se lembra de ter conseguido.",
          "Os pombos da praça nunca pousam no monólito.",
          "Quando um grupo é derrotado lá embaixo, o brilho do cristal escurece por um instante.",
          "Pregadores itinerantes são retirados da praça pelos Vigias antes de terminar o primeiro sermão.",
          "Há quem diga que o monólito é mais fundo do que alto."
        ]
      },
      {
        "id": "salao-de-registro",
        "name": "Salão de Registro dos Exploradores",
        "description": "Um prédio administrativo construído ao redor da entrada da masmorra, passagem obrigatória para quem quer explorá-la. De fora, parece uma fortaleza de pedra polida, sem janelas no primeiro andar. Por dentro, é amplo, iluminado e organizado com precisão incomum. No centro fica o jardim interno com o arco de pedra negra. Só há duas formas de entrar ou sair do salão: pela rua ou pela masmorra.",
        "npc": {
          "name": "Ignatius Pyra",
          "text": "Um qareen refinado, educado e inquietantemente prestativo, que conduz o registro dos aventureiros. Veste-se de forma impecável, sorri com frequência e trata até ameaças como parte de uma conversa cordial. Nunca perde um documento, nunca esquece um nome e nunca é surpreendido por uma irregularidade."
        },
        "services": [
          "Pulseiras de exploração. Todo aventureiro registrado recebe uma pulseira cristalina ligada à masmorra.",
          "Se o portador é derrotado lá dentro, o corpo se desfaz e ele volta ao Salão. Perde os itens obtidos na masmorra e fica com o equipamento que levou de fora.",
          "A pulseira pode ser ativada de propósito, fora de combate, e o aventureiro volta sem penalidade. Isso só vale depois de avançar pelo menos um andar além do ponto de entrada.",
          "A pulseira não funciona fora da masmorra. Some quando o portador sai de Práxis e reaparece quando ele volta.",
          "\"A masmorra absorve a experiência de quem já cresceu demais numa só descida: ninguém sobe mais de um nível por exploração, e cada região da masmorra só ensina até certo ponto.\"",
          "Custos de entrada: veja a Entrada da Masmorra. O primeiro acesso depois do treinamento é gratuito."
        ],
        "rumors": [
          "Ignatius Pyra sabe o nome de alguns aventureiros antes mesmo de eles se apresentarem.",
          "Nenhum documento registrado no salão parece se perder ou ser destruído.",
          "Os únicos outros funcionários são Vigias, que conferem registros e pulseiras antes da entrada.",
          "Alguns dizem que o salão reorganiza os corredores para atrasar quem tenta entrar sem autorização.",
          "Ignatius nunca come na frente de ninguém, mas sempre tem chá quente na mesa.",
          "O jardim interno floresce fora de estação sempre que um grupo volta com todos os membros.",
          "Ninguém sabe onde Ignatius mora. Ele está no balcão antes de os portões abrirem e depois de fecharem.",
          "As pulseiras esquentam um instante antes de algo perigoso acontecer lá embaixo.",
          "Os registros de quem desistiu da masmorra ficam numa gaveta que nunca é aberta na frente de visitantes.",
          "Quem tenta subornar Ignatius recebe um recibo."
        ]
      }
    ]
  },
  {
    "id": "guilda",
    "name": "Distrito da Guilda",
    "hotspots": [
      {
        "x": 30,
        "y": 27,
        "r": 14
      }
    ],
    "places": [
      {
        "id": "guilda-dos-exploradores",
        "name": "Guilda dos Exploradores",
        "description": "Um salão amplo de vários andares, onde aventureiros consultam missões, registram grupos e acompanham a posição nos rankings públicos. O interior fica movimentado quase o dia inteiro, com murais enormes, balcões de pedra polida, mapas parciais da masmorra e placas com os nomes das companhias mais bem-sucedidas. Apesar da organização, é difícil apontar quem de fato administra o lugar.",
        "services": [
          "As missões são escolhidas antes de cada descida. No app, elas abrem a partir da faixa de andares."
        ],
        "rumors": [
          "Os rankings mudam sozinhos, sem atualização oficial visível.",
          "Alguns grupos de alto nível simplesmente somem da lista.",
          "As missões surgem todo dia nos quadros, sem que ninguém seja visto colocando-as ali.",
          "Missões completadas não são entregues na guilda, mas no Mercado dos Cristais, a qualquer mercador autorizado.",
          "Alguns aventureiros afirmam que certas missões parecem ter sido escritas especificamente para eles.",
          "Missões arrancadas do quadro reaparecem no dia seguinte, com uma recompensa maior.",
          "O mapa parcial pintado na parede ganha um corredor novo a cada mês.",
          "Grupos que recusam a mesma missão três vezes deixam de vê-la.",
          "Há um quadro nos fundos só com missões para andares que ninguém alcançou.",
          "O lacre de cera dos contratos não tem o brasão de nenhum reino conhecido."
        ]
      },
      {
        "id": "pavilhao-das-companhias",
        "name": "Pavilhão das Companhias",
        "description": "Um grande edifício circular ligado à Guilda, onde grupos registrados alugam salas, guardam estandartes, negociam formação de equipes e anunciam vagas para expedições. Funciona como alojamento parcial, escritório de recrutamento e pequeno salão de troféus, e é muito movimentado por iniciantes em busca de uma companhia estável.",
        "npc": {
          "name": "Heitor Granbel",
          "text": "Humano jovem, carismático e acessível. Está sempre pronto para ajudar novatos a encontrar grupo, missão ou patrocínio. Fala de forma amigável, entende muito de estratégia e parece genuinamente interessado no sucesso dos aventureiros."
        },
        "rumors": [
          "Algumas salas continuam reservadas para grupos que sumiram há meses.",
          "Certas portas só aparecem para aventureiros sem grupo.",
          "Equipes montadas no Pavilhão costumam sobreviver mais tempo na masmorra.",
          "Heitor Granbel parece saber quais novatos têm potencial antes de vê-los lutar.",
          "Alguns grupos ajudados por Heitor sobem rápido nos rankings, mas também chamam mais atenção da cidade.",
          "Os estandartes de companhias extintas ficam num salão que só abre no aniversário de cada uma.",
          "Heitor anota o nome de cada novato num caderninho e nunca risca ninguém.",
          "Companhias rivais dividem a mesma sala sem saber, em horários que nunca se cruzam.",
          "Quem entra sozinho no Pavilhão quase sempre sai com um grupo antes do pôr do sol.",
          "Algumas vagas do mural pedem habilidades que nenhum candidato admite ter."
        ]
      },
      {
        "id": "arena-de-simulacao",
        "name": "Arena de Simulação",
        "description": "Uma arena fechada usada para treinar aventureiros antes da primeira descida. Criaturas ilusórias simulam combates, emboscadas e situações comuns de exploração. Os serviços são gratuitos e servem tanto para a masmorra quanto para combates lá fora. Todo aventureiro precisa completar o treinamento antes de entrar na masmorra, e muitos grupos se formam nesses testes.",
        "npc": {
          "name": "Ramira",
          "text": "Uma sílfide de olhos dourados e cabelos loiros presos em duas tranças, responsável pelo treinamento. Pequena o bastante para caber numa flor, parece inofensiva, mas o tamanho não indica o seu verdadeiro poder."
        },
        "services": [
          "Treinamento gratuito e obrigatório.",
          "Quem conclui a avaliação pela primeira vez recebe um acesso gratuito à masmorra, que precisa ser usado antes de deixar Práxis."
        ],
        "rumors": [
          "As criaturas ilusórias às vezes agem de forma mais inteligente do que deveriam.",
          "Alguns aventureiros juram ter visto na simulação monstros que encontraram dias depois na masmorra.",
          "Ramira sabe exatamente até onde pode pressionar cada grupo sem matá-lo.",
          "Quem completa o treinamento pela primeira vez recebe um acesso gratuito à masmorra.",
          "Quem se recusa a usar esse acesso não pode deixar Práxis.",
          "As ilusões sangram, mas o sangue some antes de tocar o chão.",
          "Ramira dorme dentro de uma flor no camarote mais alto.",
          "Grupos que se saem bem demais são chamados para uma segunda rodada, sem plateia.",
          "De tempos em tempos, a arena repete uma luta antiga que ninguém lembra de ter visto.",
          "Uma das ilusões, um velho guerreiro de armadura amassada, parece reconhecer quem volta."
        ]
      },
      {
        "id": "quartel-dos-vigias",
        "name": "Quartel dos Vigias",
        "description": "Uma pequena fortaleza de pedra polida, com uma área de exercícios na frente. É a base dos Vigias, exploradores veteranos que mantêm a ordem, fiscalizam a entrada da masmorra e impedem fraudes com registros, pulseiras ou cristais ilegais. Eles fazem valer as leis de Práxis e seguem decretos cuja origem poucos conhecem.",
        "npc": {
          "name": "Zegion e Soles",
          "text": "Zegion, o comandante, é um escarubiano de poucas palavras e presença intimidadora: um guerreiro envolto num exoesqueleto negro, com articulações douradas e um chifre em forma de espada, de ponta vermelha, na testa. Soles é o agente mais eficiente: um elfo silencioso e elegante, investigador e mensageiro, quase impossível de perceber quando não quer ser visto."
        },
        "rumors": [
          "Os Vigias já executaram aventureiros que tentaram sair da cidade sem autorização depois do treinamento.",
          "Alguns Vigias nunca saem do turno, mas continuam trabalhando normalmente.",
          "Muitos exploram a masmorra no começo e no fim dos turnos. Alguns dizem que até dormem lá dentro.",
          "Zegion nunca levanta a voz, porque nunca precisou.",
          "Soles já entregou mensagens em salas trancadas por dentro, sem que ninguém o visse entrar.",
          "Alguns acreditam que os Vigias recebem ordens diretamente da masmorra.",
          "Ninguém nunca viu a troca do turno da noite.",
          "Vigias aposentados não deixam a cidade. Abrem pequenas lojas perto do Salão de Registro.",
          "Zegion guarda os chifres quebrados de cada adversário que o desafiou.",
          "Cristais vermelhos apreendidos são levados ao quartel e nunca mais vistos.",
          "Soles tem um irmão gêmeo, ou é o que dizem os que o viram em dois lugares ao mesmo tempo."
        ]
      },
      {
        "id": "salao-da-ascensao",
        "name": "Salão da Ascensão",
        "description": "Uma enorme estrutura onde aventureiros celebram conquistas, firmam juramentos de superação e homenageiam companheiros que foram mais longe. Também é um templo de Valkaria, com serviços conduzidos por clérigos itinerantes da deusa. O interior tem troféus, armas quebradas, estandartes antigos e nomes gravados nas paredes. Cada marca é de alguém que superou um limite na masmorra.",
        "npc": {
          "name": "Xiona",
          "text": "Uma lefou guerreira, alta, intensa e intimidadora, guardiã cerimonial do salão. As marcas aberrantes brilham quando ela se irrita. Leva testes, duelos e juramentos com seriedade quase exagerada, e aventureiros arrogantes recebem dela \"correções educativas\" com a bainha da espada."
        },
        "rumors": [
          "Quem desafia os próprios limites aqui tem mais sucesso na masmorra.",
          "Alguns nomes gravados nas paredes somem sem explicação.",
          "Há um espaço vazio na entrada reservado para \"o primeiro a alcançar o fundo\".",
          "Xiona nunca desembainha a espada dentro do salão, mas ninguém sabe se é respeito ou contenção.",
          "Os nomes gravados mais perto do teto são de grupos que passaram do 50º andar.",
          "Um juramento feito aqui e quebrado deixa uma marca escura na parede, no lugar do nome.",
          "Xiona aceita duelos de qualquer um, mas só com a bainha.",
          "Uma vez por ano, o salão acende sozinho uma vela para cada aventureiro desaparecido.",
          "As clérigas de Valkaria dizem que o salão foi a primeira construção a \"aparecer\" em Práxis.",
          "Quem toca o espaço vazio da entrada sente frio nas mãos pelo resto do dia."
        ]
      }
    ]
  },
  {
    "id": "comercial",
    "name": "Distrito Comercial",
    "hotspots": [
      {
        "x": 70,
        "y": 27,
        "r": 14
      }
    ],
    "places": [
      {
        "id": "mercado-dos-cristais",
        "name": "Mercado dos Cristais",
        "description": "Um mercado movimentado onde os cristais mágicos da masmorra são comprados, vendidos e refinados. Reúne lojas especializadas, tendas provisórias, avaliadores, atravessadores e muambeiros. No centro há um grande cristal natural, menor e mais irregular que o monólito da Praça do Núcleo, usado como símbolo do comércio local.",
        "crystalTable": true,
        "services": [
          "Cores: o azul é comum (×1). O verde vem de criaturas especiais e vale 2× ou 5×. O irregular é estimado em cerca de 10×, conforme a negociação. O laranja e o vermelho são ilegais.",
          "Missões completadas são entregues aqui, a qualquer mercador autorizado."
        ],
        "rumors": [
          "Alguns cristais \"pulsam\" de acordo com sons, como se tivessem consciência.",
          "Há compradores que pagam preços absurdos por cristais específicos, sem explicar por quê.",
          "Cristais azuis vêm de criaturas comuns da masmorra.",
          "Cristais verdes vêm de criaturas especiais e costumam valer mais.",
          "Cristais alaranjados ou avermelhados são proibidos, e quem os tem pode ser preso ou executado.",
          "Alguns mercadores dizem conseguir ouvir memórias presas em certos cristais.",
          "Os avaliadores encostam o cristal no ouvido antes de dizer o preço.",
          "Um cristal verde vendido no mesmo dia em que foi tirado vale menos. Os experientes esperam.",
          "Um comprador anônimo paga o dobro por cristais tirados de andares terminados em 7.",
          "O cristal bruto do centro do mercado cresce um dedo por ano.",
          "Muambeiros vendem \"cristais pintados\" a turistas desatentos."
        ]
      },
      {
        "id": "forja-de-magisteel",
        "name": "Forja de Magisteel",
        "description": "Uma forja especializada em transformar materiais da masmorra em armas, armaduras e equipamentos excepcionais. O calor dos fornos tem um brilho levemente azulado, e muitas peças incorporam fragmentos de cristais refinados. Poucos artesãos em Práxis conhecem o processo completo, o que faz da forja um dos estabelecimentos mais importantes da cidade.",
        "npc": {
          "name": "Kurobe",
          "text": "Um lefou de meia-idade, pele acinzentada, chifres curtos e marcas diagonais logo abaixo dos olhos. Reservado e direto, é ele quem inicia a forja de todos os itens especiais, mesmo quando outros ferreiros terminam o trabalho."
        },
        "rumors": [
          "Certas peças parecem se adaptar ao usuário com o tempo.",
          "Um ferreiro afirma que já ouviu \"vozes\" vindas das armas.",
          "Poucas pessoas sabem transformar cristais da masmorra em armas, e Kurobe é uma delas.",
          "Algumas armas forjadas ali parecem reagir quando se aproximam da masmorra.",
          "Kurobe se recusa a trabalhar com cristais alaranjados ou avermelhados.",
          "Kurobe nunca forja duas armas iguais, nem quando o cliente insiste.",
          "O fogo azul da forja nunca foi apagado desde a abertura.",
          "Os aprendizes juram que o martelo de Kurobe fica mais pesado nas mãos dos outros.",
          "Armas forjadas com cristais verdes \"escolhem\" quem pode empunhá-las.",
          "A fila de encomendas tem meses de espera, a menos que o cliente traga o próprio cristal."
        ]
      },
      {
        "id": "casa-de-leiloes",
        "name": "Casa de Leilões de Práxis",
        "description": "Uma casa de leilões luxuosa, especializada em itens raros, relíquias estranhas e materiais excepcionais da masmorra. Os eventos são privados, frequentados por aventureiros veteranos, mercadores ricos, colecionadores, nobres curiosos e compradores que preferem não revelar o nome.",
        "npc": {
          "name": "Geraldo Myorumairu",
          "text": "Um humano de estatura modesta, físico robusto e presença afável, sempre de terno de três peças impecável. O sorriso ganancioso quase permanente combina com a fama de negociador implacável. Também funciona como uma espécie de ministro das finanças de Práxis: todo comerciante que quer abrir negócio precisa negociar com ele quotas, valores e taxas."
        },
        "rumors": [
          "Alguns itens vendidos voltam à masmorra dias depois.",
          "Um mesmo item já foi leiloado mais de cinco vezes, sempre reaparecendo para um novo comprador.",
          "Geraldo sabe quanto um comerciante pode pagar antes da primeira proposta.",
          "Certos compradores entram mascarados e saem sem ser vistos.",
          "Alguns leilões não aparecem nos registros oficiais da cidade.",
          "Os martelos dos leilões são de madeira petrificada da masmorra.",
          "Geraldo nunca dá um lance, mas sempre lucra.",
          "Há um lote que abre todo leilão e nunca é vendido: uma caixa trancada, sem descrição.",
          "Comerciantes que tentaram abrir negócio sem falar com Geraldo descobriram que ninguém lhes vendia nada.",
          "Mapas parciais de andares profundos valem mais que muitas armas mágicas."
        ]
      }
    ]
  },
  {
    "id": "social",
    "name": "Distrito Social",
    "hotspots": [
      {
        "x": 22,
        "y": 51,
        "r": 12
      }
    ],
    "places": [
      {
        "id": "multiplas-trishas",
        "name": "Taverna das Múltiplas Trishas",
        "description": "Um dos pontos mais movimentados da cidade, frequentado por aventureiros sobreviventes, mercadores barulhentos e grupos recém-formados. O ambiente é caloroso, caótico e cheio de histórias exageradas sobre mortes, retornos impossíveis e andares que talvez nem existam.",
        "npc": {
          "name": "Trisha (e as irmãs)",
          "text": "Uma dahllan alegre e enérgica, que administra a taverna com mais de dez irmãs gêmeas. Para visitantes desatentos, é quase impossível saber qual Trisha está servindo, cobrando, limpando ou ouvindo rumores."
        },
        "services": [
          "Hospedagem: T$ 5 por noite, descanso confortável."
        ],
        "rumors": [
          "Muitos conhecem alguém que morreu na masmorra… e voltou diferente.",
          "Há um cliente fixo que descreve andares que ninguém nunca viu.",
          "As irmãs Trisha sempre sabem quando um grupo voltou com menos membros.",
          "Algumas histórias contadas na taverna aparecem depois como missões na Guilda.",
          "Nenhuma Trisha jamais esquece um rosto, mesmo quando finge esquecer uma dívida.",
          "Cada Trisha usa uma flor diferente no cabelo, mas elas trocam de flor quando querem.",
          "O ensopado do dia leva \"um ingrediente da masmorra\", e ninguém tem coragem de perguntar qual.",
          "Há uma mesa de canto reservada para o grupo que voltou com mais histórias na semana.",
          "Bardos tocam de graça só pela chance de ouvir uma boa história.",
          "As Trishas não cobram a conta de quem volta da masmorra com um membro a menos."
        ]
      },
      {
        "id": "veu-da-nevoa",
        "name": "Estalagem Véu da Névoa",
        "description": "Uma hospedagem barata, muito procurada por novatos, viajantes sem recursos e grupos que acabaram de chegar. O prédio é simples, estreito e sempre envolto num leve cheiro de madeira úmida, comida barata e incenso de procedência duvidosa.",
        "npc": {
          "name": "Goburin",
          "text": "Um goblin de comportamento suspeito, fala rápida e sorriso de canto quase permanente. Promete os menores preços de Práxis, mas os contratos têm letras pequenas, taxas estranhas e ofertas \"imperdíveis\" que mudam de valor quando ninguém está olhando."
        },
        "services": [
          "Hospedagem: T$ 1 por noite, descanso comum."
        ],
        "rumors": [
          "Hóspedes relatam sonhos idênticos depois de dormir ali.",
          "Algumas pessoas acordam com objetos que não tinham antes, ou sem objetos que tinham.",
          "Goburin sempre sabe quando alguém está sem dinheiro, antes mesmo de perguntar.",
          "Alguns quartos parecem menores por dentro do que deveriam.",
          "Dizem que a névoa ao redor da estalagem não vem da rua, mas de dentro dela.",
          "Goburin tem um cofre debaixo do balcão que range quando alguém mente.",
          "O café da manhã é grátis, mas a colher custa um tibar.",
          "Os quartos do terceiro andar não existem durante o dia.",
          "Quem paga adiantado acorda mais descansado, e ninguém sabe por quê.",
          "Goburin já hospedou um aventureiro famoso e mostra como relíquia o lençol que ele usou."
        ]
      },
      {
        "id": "rubro-andar",
        "name": "O Rubro Andar",
        "description": "Uma estalagem luxuosa, frequentada por aventureiros veteranos, nobres curiosos, mercadores ricos e exploradores que já sobreviveram aos níveis mais perigosos da masmorra. Os salões têm madeira escura, brasões de companhias antigas, armas ornamentais e tapeçarias em vermelho profundo.",
        "npc": {
          "name": "Benamar Rubrion",
          "text": "Um súlfure de cabelos vermelhos e olhos cor de rubi, de postura imponente e disciplina marcial absoluta. Em Práxis, o nome dele está ligado à defesa da cidade e à organização das forças locais em tempos de crise."
        },
        "services": [
          "Hospedagem: T$ 25 por noite, descanso luxuoso. Quem não passou do 50º andar paga mais de dez vezes esse valor para ser aceito."
        ],
        "rumors": [
          "O Rubro Andar só aceita hóspedes que já passaram do 50º andar, ou gente rica o bastante para compensar a falta de prestígio.",
          "Dizem que Benamar alcançou o 95º andar, embora ele nunca confirme.",
          "Quando perguntam sobre o 100º andar, Benamar só responde que \"a cidade ainda não está pronta para o centésimo\".",
          "Durante ameaças à cidade, a estalagem fecha as portas e vira um quartel de guerra.",
          "Alguns quartos continuam reservados para companhias veteranas que ainda não voltaram.",
          "Os brasões das paredes são de companhias que se hospedaram ali e nunca voltaram para buscá-los.",
          "A adega guarda vinhos trazidos de andares onde ainda existe sol.",
          "Benamar treina os funcionários como soldados, e até o garçom mais novo sabe formar uma linha de escudos.",
          "Hóspedes que passaram do 50º andar recebem uma chave vermelha que abre portas que os outros não veem.",
          "Em tempos de crise, as mesas do salão viram mapas de guerra em menos de uma hora."
        ]
      }
    ]
  },
  {
    "id": "arcano",
    "name": "Distrito Arcano",
    "hotspots": [
      {
        "x": 78,
        "y": 53,
        "r": 12
      }
    ],
    "places": [
      {
        "id": "instituto-arcano",
        "name": "Instituto Arcano de Práxis",
        "description": "Um centro de pesquisa dedicado ao estudo da masmorra, dos cristais, dos padrões mágicos e das mudanças estruturais. Os salões misturam laboratórios, salas de observação, mapas incompletos, instrumentos arcanos e áreas isoladas por círculos de contenção. Pesquisadores de várias partes de Arton tentam entender se a masmorra é uma construção, um organismo, uma prisão ou algo ainda pior.",
        "npc": {
          "name": "Vel Drako",
          "text": "Um súlfure extravagante, orgulhoso e dramaticamente confiante, de olhos brilhantes e chifres evidentes. Trata assuntos perigosíssimos como entretenimento acadêmico. Está quase sempre no instituto, muitas vezes entediado, falando alto e oferecendo explicações que poucos têm coragem de testar."
        },
        "rumors": [
          "Pesquisadores já tentaram replicar a masmorra em pequena escala, e falharam.",
          "Um pesquisador afirma que a masmorra está \"aprendendo\".",
          "Vel Drako diz que não está preso no instituto, só \"convenientemente disponível\".",
          "Alguns círculos de contenção parecem ter sido desenhados para manter algo dentro, não fora.",
          "Experimentos interrompidos às vezes continuam sozinhos durante a noite.",
          "O instituto paga bem por qualquer coisa trazida dos andares mais fundos, até pedras comuns.",
          "Vel Drako aposta com os alunos qual grupo vai voltar primeiro, e nunca perde.",
          "Numa sala do subsolo, os mapas da masmorra são feitos de areia e mudam sozinhos.",
          "Quem estuda a masmorra por anos começa a sonhar com corredores.",
          "O instituto mantém uma lista de perguntas que ninguém pode fazer em voz alta lá dentro."
        ]
      },
      {
        "id": "arquivo-das-expedicoes",
        "name": "Arquivo das Expedições Perdidas",
        "description": "Um edifício silencioso dedicado aos registros de grupos que sumiram na masmorra. As salas guardam relatórios incompletos, mapas interrompidos, nomes de aventureiros, datas de entrada, últimos andares alcançados e objetos recuperados de expedições que nunca voltaram. É usado por pesquisadores, Vigias e familiares em busca de respostas.",
        "npc": {
          "name": "Os arquivistas",
          "text": "Funcionários silenciosos, de luvas brancas, que nunca dizem o próprio nome."
        },
        "rumors": [
          "Alguns nomes reaparecem nos registros com anotações novas.",
          "Há relatos que contradizem completamente outros registros.",
          "Os arquivos de um grupo mudam de lugar sozinhos quando os membros são encontrados.",
          "Algumas expedições aparecem como \"perdidas\" antes mesmo de entrar na masmorra.",
          "Certas páginas só podem ser lidas por quem conheceu alguém desaparecido.",
          "Familiares deixam cartas no balcão para os desaparecidos, e algumas são respondidas.",
          "Objetos recuperados ficam guardados com etiquetas de andares que ninguém alcançou.",
          "Vários mapas interrompidos terminam no mesmo desenho: uma porta redonda.",
          "Quem procura o próprio nome no arquivo às vezes encontra uma ficha em branco com a data de hoje.",
          "O arquivo nunca fecha, mas ninguém lembra de ter visto as lamparinas sendo acesas."
        ]
      },
      {
        "id": "templo-dos-registros",
        "name": "Templo dos Registros Infinitos",
        "description": "Um edifício silencioso dedicado a Tanna-Toh, mantido por escribas que documentam absolutamente tudo sobre Práxis e a masmorra: expedições, rotas, mortes, retornos, mapas, descobertas e contradições. O interior tem prateleiras intermináveis, pergaminhos organizados com precisão obsessiva e mesas onde escribas escrevem mesmo quando não há tinta visível. Também é um centro de troca de conhecimento, onde mapas são atualizados e relatos são comparados.",
        "npc": {
          "name": "Os escribas",
          "text": "Devotos de Tanna-Toh que escrevem sem parar."
        },
        "rumors": [
          "Nenhuma informação registrada ali jamais foi perdida.",
          "Existem registros, sem data, que descrevem eventos que ainda não aconteceram.",
          "Há nomes de pessoas que ainda não chegaram à cidade e são consideradas importantes para o futuro da masmorra.",
          "Alguns mapas mudam discretamente quando ninguém está olhando.",
          "Certos escribas continuam escrevendo mesmo enquanto dormem.",
          "Os escribas aceitam histórias como pagamento por cópias de mapas, desde que sejam verdadeiras.",
          "Há um livro em branco no altar que ninguém consegue tirar do lugar.",
          "Clérigos de Tanna-Toh de outras cidades vêm a Práxis só para ver as prateleiras que não terminam.",
          "Algumas páginas estão em idiomas que só aparecem quando alguém do povo certo olha.",
          "O templo é o único prédio de Práxis que nunca precisou de reforma."
        ]
      }
    ]
  },
  {
    "id": "borda-viva",
    "name": "Borda Viva",
    "hotspots": [
      {
        "x": 50,
        "y": 77,
        "r": 16
      }
    ],
    "places": [
      {
        "id": "bairro-das-escamas",
        "name": "Bairro das Escamas",
        "description": "Uma região habitada principalmente por raças monstruosas, povos marginalizados e criaturas que encontram em Práxis uma chance rara de convivência estável. As construções são mais irregulares, misturando pedra, madeira, couro, ossos ornamentais e adaptações para corpos pouco comuns. Apesar da aparência caótica, o bairro tem regras próprias e um forte senso de território.",
        "npc": {
          "name": "Gabirão",
          "text": "Um trog vaidoso, teatral e barulhento, líder informal da região. Fala sempre como se estivesse diante de uma multidão, usa adornos coloridos, carrega uma lança chamativa e se apresenta como grande representante dos povos monstruosos. Parece ridículo, mas é corajoso quando a situação exige."
        },
        "rumors": [
          "Algumas criaturas parecem evoluir rápido depois de viver ali.",
          "Há disputas silenciosas por território dentro do bairro.",
          "Dizem que cultistas de Aharadak tentam dominar a região.",
          "Gabirão afirma falar por toda a Borda Viva, embora nem todos concordem.",
          "Alguns moradores dizem que a masmorra reconhece os habitantes do bairro de um jeito diferente.",
          "Gabirão faz um discurso por dia na pracinha do bairro, mesmo quando ninguém está ouvindo.",
          "Os melhores guias para os primeiros andares moram no bairro e cobram em comida.",
          "Há um mercado noturno onde se vende o que o Mercado dos Cristais não aceita.",
          "Criaturas nascidas no bairro dizem lembrar de uma vida anterior dentro da masmorra.",
          "Os Vigias patrulham o bairro sempre em dupla, nunca sozinhos."
        ]
      },
      {
        "id": "santuario-natural",
        "name": "Santuário Natural",
        "description": "Uma área protegida de jardins densos, árvores antigas, pequenos cursos d'água e círculos rituais mantidos por druidas e devotos de Allihanna. O santuário existe para equilibrar a influência da masmorra sobre Práxis, preservando um lugar onde a natureza ainda respira no meio do crescimento constante da cidade. Apesar da tranquilidade, o lugar transmite uma sensação de alerta.",
        "rumors": [
          "Os animais evitam certas direções… sempre apontando para a masmorra.",
          "Os espíritos naturais estão inquietos.",
          "Rituais constantes promovem harmonia entre a natureza e o crescimento de Práxis.",
          "Algumas árvores crescem rápido demais, como se tentassem fugir de algo subterrâneo.",
          "Os druidas dizem que a cidade não está destruindo a natureza, mas convencendo-a a obedecer.",
          "Os druidas plantam uma árvore para cada aventureiro que morre na masmorra.",
          "Animais feridos atravessam a cidade inteira para morrer no santuário.",
          "Os riachos do santuário correm, em silêncio, sempre na direção da masmorra.",
          "Uma dríade antiga aparece para quem se perde no santuário e o leva de volta à rua.",
          "Os rituais de harmonia ficam mais longos a cada ano."
        ]
      }
    ]
  },
  {
    "id": "arredores",
    "name": "Arredores",
    "hotspots": [],
    "places": [
      {
        "id": "regiao-ao-redor",
        "name": "A região ao redor",
        "description": "Práxis fica no sul de Wynlla, ao norte das ruínas de Tyrondir, numa região pouco explorada e conhecida pelas neblinas constantes, perto da escola dos anões. Antes da cidade, os viajantes evitavam a área por causa de zonas de magia instável, caminhos pouco confiáveis e relatos contraditórios sobre estruturas antigas sob o vale. As estradas que levam a Práxis parecem ter surgido de um dia para o outro: são bem assentadas, protegidas e evitadas por monstros.",
        "rumors": [
          "A névoa ao redor às vezes revela caminhos que não existiam no dia anterior.",
          "Monstros evitam atravessar as estradas que levam a Práxis.",
          "Algumas áreas de magia instável parecem se afastar lentamente da cidade.",
          "As ruínas de Tyrondir não são visíveis de Práxis, mas certos viajantes juram vê-las em sonhos.",
          "Alguns estudiosos de Wynlla dizem que Práxis não foi construída: foi \"desenterrada pelo destino\".",
          "Caravanas que seguem a estrada principal chegam sempre um dia antes do previsto.",
          "A escola dos anões manda alunos à cidade para estudar os paralelepípedos das ruas: nenhum deles tem marca de cinzel.",
          "Na neblina há um marco de pedra com o nome de Práxis gravado antes de a cidade existir.",
          "Viajantes que tentam cortar caminho pela mata acabam de volta ao mesmo trecho da estrada.",
          "Bandidos que atacaram a estrada foram encontrados amarrados na porta do Quartel dos Vigias."
        ]
      }
    ]
  }
];

export function drawRumor(place, lastRumor, rng = Math.random) {
  const options = place.rumors.filter(rumor => rumor !== lastRumor);
  if (!options.length) return place.rumors[0];
  return options[Math.floor(rng() * options.length)];
}
