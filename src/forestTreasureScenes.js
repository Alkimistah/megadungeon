// Dados das cenas de tesouro da floresta (aprovados pelo PO).
export const scenes = [
  {
    "id": "floresta-raizes-do-carvalho",
    "terrain": "Floresta",
    "features": [],
    "format": "test",
    "description": "Um baú pequeno, de ferro enferrujado, está meio engolido pelas raízes de um carvalho antigo, que cresceram por cima da tampa.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo",
          "Ofício (carpinteiro)"
        ],
        "text": "Afaste as raízes sem rachar o baú."
      },
      {
        "skills": [
          "Ladinagem"
        ],
        "text": "Solte a fechadura emperrada pela ferrugem."
      }
    ],
    "failure": "A tampa racha sob as raízes e parte do conteúdo escorre para dentro da terra, fora de alcance."
  },
  {
    "id": "floresta-rastro-do-explorador",
    "terrain": "Floresta",
    "features": [],
    "format": "test",
    "description": "A mochila de um explorador foi arrastada e rasgada por algum bicho; o que ela levava ficou espalhado num rastro entre as folhas.",
    "successes": 3,
    "steps": [
      {
        "skills": [
          "Sobrevivência"
        ],
        "text": "Siga o rastro que o bicho deixou ao arrastar a mochila."
      },
      {
        "skills": [
          "Percepção"
        ],
        "text": "Ache o que caiu sob as folhas."
      },
      {
        "skills": [
          "Investigação"
        ],
        "text": "Descubra, pelo diário molhado do explorador, onde ele guardou o resto."
      }
    ],
    "failure": "O rastro se perde no mato e parte do que estava espalhado fica para trás."
  },
  {
    "id": "floresta-tronco-marcado",
    "terrain": "Floresta",
    "features": [],
    "format": "trap",
    "description": "Um tronco caído, oco de ponta a ponta, guarda um embrulho de couro encerado; marcas de faca na casca mostram que alguém o escondeu ali de propósito.",
    "trapPlacement": "A armadilha está na boca do tronco, entre vocês e o embrulho.",
    "excludedTrapTags": []
  },
  {
    "id": "floresta-acampamento-abandonado",
    "terrain": "Floresta",
    "features": [],
    "format": "free",
    "description": "Os restos de um acampamento antigo, com cinzas frias e uma lona podre, escondem sob uma pedra chata uma caixa de madeira com o tesouro."
  },
  {
    "id": "floresta-galho-alto",
    "terrain": "Floresta",
    "features": [
      "Árvores"
    ],
    "format": "test",
    "description": "Uma bolsa de couro pende de um galho alto de uma árvore larga, presa pela alça; algum bicho a levou até lá.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Suba até o galho sem escorregar na casca."
      },
      {
        "skills": [
          "Acrobacia",
          "Ladinagem"
        ],
        "text": "Equilibre-se no galho e solte a alça sem deixar a bolsa cair."
      }
    ],
    "failure": "A alça arrebenta e parte do tesouro se perde no mato lá embaixo."
  },
  {
    "id": "floresta-arvore-oca",
    "terrain": "Floresta",
    "features": [
      "Árvores"
    ],
    "format": "free",
    "description": "Uma árvore larga tem o tronco oco na altura do peito; lá dentro, sobre um leito de folhas secas, alguém guardou um cofre de madeira."
  },
  {
    "id": "floresta-ninho-na-forquilha",
    "terrain": "Floresta",
    "features": [
      "Árvores"
    ],
    "format": "trap",
    "description": "Um ninho enorme e abandonado, na forquilha de uma árvore, guarda os objetos brilhantes que alguma ave juntou durante anos.",
    "trapPlacement": "Um caçador achou o ninho antes de vocês e deixou a armadilha ao pé da árvore, no único ponto de onde dá para começar a subida.",
    "excludedTrapTags": []
  },
  {
    "id": "floresta-sob-as-vinhas",
    "terrain": "Floresta",
    "features": [
      "Vegetação rasteira"
    ],
    "format": "test",
    "description": "Um baú está preso sob uma trama de vinhas e raízes tão fechada que só a tampa aparece.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Sobrevivência"
        ],
        "text": "Ache por onde a trama se solta sem esmagar o baú."
      },
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Arranque o baú das raízes."
      }
    ],
    "failure": "As vinhas apertam, a madeira cede e parte do conteúdo afunda na terra entre as raízes."
  },
  {
    "id": "floresta-trilha-de-raizes",
    "terrain": "Floresta",
    "features": [
      "Vegetação rasteira"
    ],
    "format": "trap",
    "description": "Uma trilha estreita entre raízes e galhos caídos leva a uma bolsa de couro esquecida ao pé de um tronco.",
    "trapPlacement": "A armadilha está na própria trilha, a poucos passos da bolsa, escondida entre as raízes e as folhas secas.",
    "excludedTrapTags": []
  },
  {
    "id": "floresta-moita-de-espinhos",
    "terrain": "Floresta",
    "features": [
      "Folhagens"
    ],
    "format": "test",
    "description": "No meio de uma moita fechada de espinheiros jaz o esqueleto de um aventureiro antigo, ainda com a bolsa presa ao cinto.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Sobrevivência"
        ],
        "text": "Abra caminho pelo lado mais ralo da moita."
      },
      {
        "skills": [
          "Ladinagem",
          "Acrobacia"
        ],
        "text": "Solte a bolsa do cinto sem enroscá-la nos espinhos."
      }
    ],
    "failure": "A bolsa podre rasga nos espinhos e parte do conteúdo cai fundo na moita, fora de alcance."
  },
  {
    "id": "floresta-cortina-de-arbustos",
    "terrain": "Floresta",
    "features": [
      "Folhagens"
    ],
    "format": "trap",
    "description": "Atrás de uma cortina de arbustos floridos, um recanto escondido guarda uma arca de viagem com o fecho intacto.",
    "trapPlacement": "A armadilha está na cortina de arbustos, no único caminho até a arca.",
    "excludedTrapTags": []
  },
  {
    "id": "floresta-encosta-de-musgo",
    "terrain": "Floresta",
    "features": [
      "Inclinação suave"
    ],
    "format": "test",
    "description": "Na encosta coberta de musgo, uma pedra chata foi rolada para tapar um buraco; por baixo, há um pote de barro lacrado.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Investigação"
        ],
        "text": "Perceba qual pedra foi mexida e para que lado ela vai rolar."
      },
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Erga a pedra sem que ela role por cima do pote."
      }
    ],
    "failure": "A pedra escapa, desce a encosta e trinca o pote; parte do conteúdo se espalha morro abaixo e some no mato."
  },
  {
    "id": "floresta-marco-na-subida",
    "terrain": "Floresta",
    "features": [
      "Inclinação suave"
    ],
    "format": "free",
    "description": "No alto de uma subida suave, um marco de pedra antigo tem uma cavidade na base; lá dentro, embrulhado em pano, está o tesouro."
  },
  {
    "id": "floresta-carroca-na-ribanceira",
    "terrain": "Floresta",
    "features": [
      "Inclinação íngreme"
    ],
    "format": "test",
    "description": "Uma carroça de mercador tombou ribanceira abaixo há muito tempo; um baú ficou preso a meia encosta, entre o barro e as raízes.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Desça a ribanceira sem perder o apoio nas raízes."
      },
      {
        "skills": [
          "Sobrevivência",
          "Ofício (carpinteiro)"
        ],
        "text": "Escore o baú para que ele não deslize enquanto vocês o abrem."
      }
    ],
    "failure": "O barro cede, o baú desliza até o fundo e se abre; parte do conteúdo se perde na lama e nas folhas."
  },
  {
    "id": "floresta-degraus-de-raiz",
    "terrain": "Floresta",
    "features": [
      "Inclinação íngreme"
    ],
    "format": "trap",
    "description": "Raízes expostas formam uma escada natural na encosta íngreme; no topo, um alforje foi deixado preso numa pedra.",
    "trapPlacement": "A armadilha está nos últimos degraus de raiz, logo abaixo do alforje, no único caminho até ele.",
    "excludedTrapTags": []
  },
  {
    "id": "floresta-circulo-de-pedras",
    "terrain": "Floresta",
    "features": [
      "Clareira"
    ],
    "format": "test",
    "description": "Na clareira, um círculo de pedras baixas cerca uma urna de bronze enterrada até a metade; os símbolos gravados nas pedras ainda brilham de leve.",
    "successes": 3,
    "steps": [
      {
        "skills": [
          "Misticismo"
        ],
        "text": "Leia os símbolos e descubra a ordem certa de tocar as pedras."
      },
      {
        "skills": [
          "Religião",
          "Conhecimento"
        ],
        "text": "Reconheça a quem a oferenda foi feita e o que ela pede em troca."
      },
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Desenterre a urna sem desfazer o círculo."
      }
    ],
    "failure": "O brilho se apaga e parte da oferenda vira pó dentro da urna."
  },
  {
    "id": "floresta-caixa-a-vista",
    "terrain": "Floresta",
    "features": [
      "Clareira"
    ],
    "format": "trap",
    "description": "No centro da clareira, um toco cortado serve de mesa para uma caixa de ferro deixada à vista, sem nada que a esconda.",
    "trapPlacement": "A caixa à vista é a isca: a armadilha está ao redor do toco, no espaço aberto entre vocês e a caixa.",
    "excludedTrapTags": []
  },
  {
    "id": "floresta-plataforma-de-cacador",
    "terrain": "Floresta",
    "features": [
      "Árvores"
    ],
    "format": "test",
    "description": "Um caixote foi içado até a plataforma de um caçador, presa ao tronco de uma árvore larga; a escada de cordas já apodreceu.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo",
          "Ofício (carpinteiro)"
        ],
        "text": "Suba pelo tronco ou improvise um apoio até a plataforma."
      },
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Desça o caixote pela corda velha sem deixá-lo cair."
      }
    ],
    "failure": "A corda arrebenta no meio da descida, o caixote se abre no chão e parte do conteúdo se perde no mato."
  },
  {
    "id": "floresta-urna-furada",
    "terrain": "Floresta",
    "features": [
      "Vegetação rasteira"
    ],
    "format": "test",
    "description": "Algum bicho fuçou a terra e deixou à mostra uma urna de barro, meio presa entre raízes e vinhas, com a tampa trincada.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Percepção",
          "Investigação"
        ],
        "text": "Ache, entre as raízes, os cacos e o que já caiu da urna."
      },
      {
        "skills": [
          "Ofício (artesão)",
          "Sobrevivência"
        ],
        "text": "Solte a urna das raízes sem quebrar o barro."
      }
    ],
    "failure": "O barro trinca de vez e parte do conteúdo se espalha entre as raízes."
  },
  {
    "id": "floresta-estojo-do-mensageiro",
    "terrain": "Floresta",
    "features": [
      "Folhagens"
    ],
    "format": "test",
    "description": "Um mensageiro escondeu um estojo de couro no meio de um arbusto denso e marcou o lugar com fitas coloridas, hoje desbotadas.",
    "successes": 3,
    "steps": [
      {
        "skills": [
          "Percepção"
        ],
        "text": "Ache as fitas desbotadas entre as folhas."
      },
      {
        "skills": [
          "Investigação"
        ],
        "text": "Entenda a ordem das marcas e qual arbusto elas apontam."
      },
      {
        "skills": [
          "Ladinagem"
        ],
        "text": "Abra o fecho do estojo sem rasgar o couro gasto."
      }
    ],
    "failure": "O couro gasto se rasga e parte do conteúdo some entre as folhas."
  },
  {
    "id": "floresta-gruta-no-barranco",
    "terrain": "Floresta",
    "features": [
      "Inclinação suave"
    ],
    "format": "trap",
    "description": "Ao pé de uma subida suave, uma gruta rasa escavada no barranco guarda uma arca coberta por uma lona.",
    "trapPlacement": "A armadilha está na entrada da gruta, entre vocês e a arca.",
    "excludedTrapTags": []
  },
  {
    "id": "floresta-altar-esquecido",
    "terrain": "Floresta",
    "features": [],
    "format": "trap",
    "description": "Um altar de pedra coberto de musgo, esquecido no meio da mata, ainda guarda um cofre de oferendas aos pés de uma estátua quebrada.",
    "trapPlacement": "A armadilha está no degrau do altar, junto ao cofre.",
    "excludedTrapTags": []
  },
  {
    "id": "floresta-alforje-nas-samambaias",
    "terrain": "Floresta",
    "features": [
      "Folhagens"
    ],
    "format": "free",
    "description": "Debaixo de uma moita de samambaias, um alforje de couro encerado foi deixado com cuidado, como se o dono pretendesse voltar logo."
  },
  {
    "id": "penhasco-fenda",
    "terrain": null,
    "features": [
      "Penhasco"
    ],
    "format": "test",
    "description": "Numa fenda do penhasco, a meia altura, aparece a alça de um baú pequeno, encaixado ali por alguém que escalou antes de vocês.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Escale até a fenda sem soltar o apoio."
      },
      {
        "skills": [
          "Acrobacia",
          "Atletismo"
        ],
        "text": "Solte o baú da fenda e desça com ele preso ao corpo."
      }
    ],
    "failure": "O baú escapa da fenda, bate na pedra e se abre na queda; parte do conteúdo se espalha pelo pé do penhasco e some."
  },
  {
    "id": "penhasco-escalador",
    "terrain": null,
    "features": [
      "Penhasco"
    ],
    "format": "trap",
    "description": "No pé do penhasco, entre pedras caídas, está o corpo de um escalador antigo, ainda com a mochila presa nas costas.",
    "trapPlacement": "A armadilha está entre as pedras soltas em volta do corpo, ao lado da mochila.",
    "excludedTrapTags": []
  },
  {
    "id": "encharcado-saco-na-lama",
    "terrain": null,
    "features": [
      "Solo encharcado"
    ],
    "format": "test",
    "description": "Num trecho baixo e encharcado, a lama cobriu um saco de lona amarrado; só a ponta da corda aparece.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Percepção",
          "Investigação"
        ],
        "text": "Siga a corda e descubra onde o saco afundou."
      },
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Puxe o saco da lama antes que ele afunde mais."
      }
    ],
    "failure": "A lona rasga no puxão e parte do conteúdo fica para trás, engolida pela lama."
  },
  {
    "id": "encharcado-pegadas",
    "terrain": null,
    "features": [
      "Solo encharcado"
    ],
    "format": "trap",
    "description": "Pegadas antigas na lama mole levam até um alforje amarrado num toco seco.",
    "trapPlacement": "A armadilha está no último trecho de lama antes do toco, a poucos passos do alforje.",
    "excludedTrapTags": [
      "fosso"
    ]
  },
  {
    "id": "corrente-bau-no-tronco",
    "terrain": null,
    "features": [
      "Água corrente"
    ],
    "format": "test",
    "description": "Um tronco caído atravessa o rio; preso aos galhos dele, contra a correnteza, balança um baú de viagem amarrado com cordas.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Avance pelo tronco ou pela água até o baú sem ser arrastado."
      },
      {
        "skills": [
          "Ladinagem",
          "Sobrevivência"
        ],
        "text": "Solte as cordas sem deixar a correnteza levar o baú."
      }
    ],
    "failure": "As cordas cedem antes da hora e a correnteza leva parte do tesouro rio abaixo."
  },
  {
    "id": "corrente-pedras-da-travessia",
    "terrain": null,
    "features": [
      "Água corrente"
    ],
    "format": "trap",
    "description": "Uma bolsa impermeável está presa a uma pedra no meio do rio, ao fim de uma fileira de pedras que cruza a água.",
    "trapPlacement": "A armadilha está numa das pedras da travessia, a duas pedras da bolsa.",
    "excludedTrapTags": [
      "fosso",
      "em chamas"
    ]
  },
  {
    "id": "parada-cofre-afundado",
    "terrain": null,
    "features": [
      "Água parada"
    ],
    "format": "test",
    "description": "No fundo da água parada, a poucos metros da borda, brilha a fivela de um cofre afundado entre as plantas.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Mergulhe até o cofre e prenda uma corda nele."
      },
      {
        "skills": [
          "Sobrevivência",
          "Atletismo"
        ],
        "text": "Puxe o cofre até a borda sem que ele se enrosque nas plantas."
      }
    ],
    "failure": "O cofre se abre no puxão e parte do conteúdo afunda no lodo do fundo."
  },
  {
    "id": "parada-barco-encalhado",
    "terrain": null,
    "features": [
      "Água parada"
    ],
    "format": "trap",
    "description": "Um barquinho meio afundado está encalhado na água parada; sob o banco, há um baú pequeno ainda seco.",
    "trapPlacement": "A armadilha está no próprio barco, junto ao banco onde fica o baú.",
    "excludedTrapTags": [
      "fosso",
      "em chamas"
    ]
  },
  {
    "id": "submerso-canoa-afundada",
    "terrain": null,
    "features": [
      "Personagens submersos"
    ],
    "format": "test",
    "description": "No fundo, entre pedras e algas, estão os restos de uma canoa afundada; o baú dela ainda está preso ao casco.",
    "successes": 3,
    "steps": [
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Desça até a canoa sem perder o fôlego."
      },
      {
        "skills": [
          "Percepção",
          "Investigação"
        ],
        "text": "Ache o baú entre as algas e o casco quebrado."
      },
      {
        "skills": [
          "Ladinagem",
          "Atletismo"
        ],
        "text": "Solte o baú do casco."
      }
    ],
    "failure": "O baú se solta torto e se abre; parte do conteúdo some na água turva."
  },
  {
    "id": "submerso-bau-na-areia",
    "terrain": null,
    "features": [
      "Personagens submersos"
    ],
    "format": "free",
    "description": "Na água clara, um baú pequeno descansa sobre a areia do fundo, a poucos metros da superfície, sem nada que o prenda."
  },
  {
    "id": "pantano-palafita",
    "terrain": "Pântano",
    "features": [],
    "format": "test",
    "description": "Uma cabana de palafita abandonada se inclina sobre o brejo; lá dentro, sob o assoalho podre, há um baú.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Acrobacia",
          "Atletismo"
        ],
        "text": "Entre na cabana sem afundar o assoalho."
      },
      {
        "skills": [
          "Ofício (carpinteiro)"
        ],
        "text": "Solte as tábuas que prendem o baú."
      }
    ],
    "failure": "O assoalho cede e parte do conteúdo do baú cai no brejo lá embaixo."
  },
  {
    "id": "pantano-totem-de-oferendas",
    "terrain": "Pântano",
    "features": [],
    "format": "test",
    "description": "Num montículo seco no meio do brejo, um totem de ossos e penas guarda uma cesta de oferendas deixada por algum povo do pântano.",
    "successes": 3,
    "steps": [
      {
        "skills": [
          "Sobrevivência"
        ],
        "text": "Ache o caminho firme até o montículo."
      },
      {
        "skills": [
          "Religião",
          "Conhecimento"
        ],
        "text": "Entenda o totem e o que ele espera de quem toca a cesta."
      },
      {
        "skills": [
          "Ladinagem"
        ],
        "text": "Tire a cesta sem derrubar o totem."
      }
    ],
    "failure": "O totem tomba sobre a cesta, que afunda pela metade; parte das oferendas se perde no brejo."
  },
  {
    "id": "pantano-trilha-de-tabuas",
    "terrain": "Pântano",
    "features": [],
    "format": "trap",
    "description": "Uma trilha de tábuas meio afundadas leva a um poste onde está pendurado um saco de couro.",
    "trapPlacement": "A armadilha está numa das tábuas da trilha, a poucos passos do poste.",
    "excludedTrapTags": [
      "fosso"
    ]
  },
  {
    "id": "pantano-cacador-perdido",
    "terrain": "Pântano",
    "features": [],
    "format": "free",
    "description": "Junto a um tronco podre jaz o corpo de um caçador que se perdeu no brejo há muito tempo; a bolsa dele ainda está cheia."
  },
  {
    "id": "lodacal-arca-atolada",
    "terrain": "Pântano",
    "features": [
      "Lodaçal"
    ],
    "format": "test",
    "description": "Uma arca de carvalho está afundada até a metade num lodaçal, com uma corda velha ainda presa à alça.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Sobrevivência",
          "Ofício (carpinteiro)"
        ],
        "text": "Monte uma esteira de galhos até a beira do lodaçal."
      },
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Puxe a arca pela corda sem que ela afunde de vez."
      }
    ],
    "failure": "A arca tomba no puxão, a tampa se abre e o lodo engole parte do que estava dentro."
  },
  {
    "id": "lodacal-lanca-fincada",
    "terrain": "Pântano",
    "features": [
      "Lodaçal"
    ],
    "format": "trap",
    "description": "Na borda firme de um lodaçal, uma lança fincada marca o lugar onde alguém enterrou um pote lacrado.",
    "trapPlacement": "A armadilha está ao redor da lança, no único chão firme da borda; o lodaçal impede de chegar por outro lado.",
    "excludedTrapTags": []
  },
  {
    "id": "alagada-canoa-nos-juncos",
    "terrain": "Pântano",
    "features": [
      "Vegetação alagada"
    ],
    "format": "test",
    "description": "Uma canoa virou entre os juncos; o baú dela ficou preso nas raízes, com a tampa acima da água.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Sobrevivência"
        ],
        "text": "Abra caminho pelos juncos até a canoa sem se perder."
      },
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Solte o baú das raízes e traga-o para o seco."
      }
    ],
    "failure": "O baú escorrega das raízes e parte do conteúdo afunda entre os juncos."
  },
  {
    "id": "alagada-passagem-a-facao",
    "terrain": "Pântano",
    "features": [
      "Vegetação alagada"
    ],
    "format": "trap",
    "description": "Uma passagem aberta a facão entre os juncos leva a uma caixa de ferro apoiada num tronco.",
    "trapPlacement": "A armadilha está na passagem, escondida pela água rasa e pelos juncos, a poucos passos da caixa.",
    "excludedTrapTags": [
      "fosso"
    ]
  },
  {
    "id": "retorcidas-cofre-acorrentado",
    "terrain": "Pântano",
    "features": [
      "Árvores retorcidas"
    ],
    "format": "test",
    "description": "Entre as raízes de uma árvore retorcida, acima da lama, um cofre foi amarrado com correntes já tomadas pela ferrugem.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Acrobacia",
          "Atletismo"
        ],
        "text": "Equilibre-se nas raízes até o cofre."
      },
      {
        "skills": [
          "Ladinagem"
        ],
        "text": "Abra o cadeado das correntes."
      }
    ],
    "failure": "A corrente arrebenta, o cofre bate nas raízes e parte do conteúdo cai na lama."
  },
  {
    "id": "retorcidas-tronco-oco",
    "terrain": "Pântano",
    "features": [
      "Árvores retorcidas"
    ],
    "format": "free",
    "description": "Uma árvore retorcida, oca e meio morta, guarda no vão do tronco um embrulho de pano encerado, seco apesar da umidade."
  },
  {
    "id": "aquatico-ilhota",
    "terrain": "Aquático",
    "features": [],
    "format": "test",
    "description": "Numa ilhota de pedra no meio da água, um baú foi deixado sob uma lona amarrada.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Nade até a ilhota."
      },
      {
        "skills": [
          "Ofício (carpinteiro)",
          "Sobrevivência"
        ],
        "text": "Monte uma boia de galhos para trazer o baú sem afundá-lo."
      }
    ],
    "failure": "A boia vira no meio do caminho e parte do conteúdo afunda."
  },
  {
    "id": "aquatico-rede-de-pesca",
    "terrain": "Aquático",
    "features": [],
    "format": "trap",
    "description": "Uma rede de pesca abandonada, presa em estacas, segurou uma bolsa de couro que boia junto à margem.",
    "trapPlacement": "A armadilha está nas estacas da rede, junto à bolsa.",
    "excludedTrapTags": [
      "fosso",
      "em chamas"
    ]
  },
  {
    "id": "aquatico-caixa-encalhada",
    "terrain": "Aquático",
    "features": [],
    "format": "free",
    "description": "Na margem, à sombra de uma árvore, está uma caixa de madeira que a água trouxe e deixou encalhada."
  },
  {
    "id": "colinas-toca-abandonada",
    "terrain": "Colinas",
    "features": [],
    "format": "test",
    "description": "Uma toca antiga na encosta da colina, abandonada por algum bicho grande, guarda entre ossos e palha uma bolsa de couro cheia.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Sobrevivência"
        ],
        "text": "Confira se a toca está mesmo vazia e por onde dá para entrar."
      },
      {
        "skills": [
          "Acrobacia"
        ],
        "text": "Rasteje pelo túnel estreito e traga a bolsa."
      }
    ],
    "failure": "A terra solta do túnel desaba sobre a palha e parte do tesouro fica soterrada lá dentro."
  },
  {
    "id": "colinas-marco-de-pedras",
    "terrain": "Colinas",
    "features": [],
    "format": "trap",
    "description": "No topo da colina, um monte de pedras empilhadas, um marco de viajante, esconde no meio uma caixa de metal.",
    "trapPlacement": "A armadilha está no próprio marco de pedras, junto à caixa.",
    "excludedTrapTags": []
  },
  {
    "id": "colinas-muro-de-pedra",
    "terrain": "Colinas",
    "features": [],
    "format": "free",
    "description": "Os restos de um muro de pedra seca acompanham a colina; numa brecha do muro, alguém guardou um alforje de couro."
  },
  {
    "id": "colinas-bau-rolado",
    "terrain": "Colinas",
    "features": [
      "Inclinação suave"
    ],
    "format": "test",
    "description": "Numa encosta suave, o baú de um viajante rolou até parar contra um tronco, com a tampa aberta e o conteúdo espalhado pela grama.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Percepção"
        ],
        "text": "Ache o que se espalhou na grama alta."
      },
      {
        "skills": [
          "Investigação",
          "Sobrevivência"
        ],
        "text": "Siga a grama amassada até onde o resto foi parar."
      }
    ],
    "failure": "Parte do que se espalhou fica perdida na grama da encosta."
  },
  {
    "id": "colinas-pedra-do-sol",
    "terrain": "Colinas",
    "features": [
      "Inclinação suave"
    ],
    "format": "free",
    "description": "Numa encosta suave, uma pedra grande com um sol gravado tem uma cavidade na face voltada para o leste; lá dentro está o tesouro."
  },
  {
    "id": "colinas-deslizamento",
    "terrain": "Colinas",
    "features": [
      "Inclinação íngreme"
    ],
    "format": "test",
    "description": "Um deslizamento de terra recente expôs, a meia encosta, a ponta de um baú antigo enterrado.",
    "successes": 3,
    "steps": [
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Suba a encosta de terra solta até o baú."
      },
      {
        "skills": [
          "Sobrevivência",
          "Ofício (pedreiro)"
        ],
        "text": "Cave ao redor do baú sem provocar outro deslizamento."
      },
      {
        "skills": [
          "Acrobacia",
          "Atletismo"
        ],
        "text": "Desça com o baú sem perder o equilíbrio."
      }
    ],
    "failure": "A terra corre de novo, leva o baú encosta abaixo e parte do conteúdo fica enterrada no caminho."
  },
  {
    "id": "colinas-trilha-estreita",
    "terrain": "Colinas",
    "features": [
      "Inclinação íngreme"
    ],
    "format": "trap",
    "description": "Uma trilha estreita sobe a encosta íngreme até uma saliência onde um alforje foi preso numa estaca.",
    "trapPlacement": "A armadilha está no último trecho da trilha, antes da saliência; não há outro caminho até o alforje.",
    "excludedTrapTags": []
  },
  {
    "id": "planicie-carroca-quebrada",
    "terrain": "Planície aberta",
    "features": [],
    "format": "test",
    "description": "No campo aberto, uma carroça quebrada e sem cavalos ainda leva na boleia um cofre de ferro trancado.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Atletismo",
          "Ofício (ferreiro)"
        ],
        "text": "Solte o cofre preso à boleia."
      },
      {
        "skills": [
          "Ladinagem"
        ],
        "text": "Abra a fechadura do cofre."
      }
    ],
    "failure": "O cofre cai da boleia e se abre de lado; parte do conteúdo some no capim alto."
  },
  {
    "id": "planicie-poste-do-cruzamento",
    "terrain": "Planície aberta",
    "features": [],
    "format": "trap",
    "description": "Um poste de pedra solitário marca um cruzamento de trilhas no campo; ao pé dele, meio enterrado, está um baú de madeira.",
    "trapPlacement": "A armadilha está ao redor do poste, escondida no capim; não há abrigo nem outro caminho até o baú.",
    "excludedTrapTags": []
  },
  {
    "id": "planicie-sela-abandonada",
    "terrain": "Planície aberta",
    "features": [],
    "format": "free",
    "description": "No capim, a sela de uma montaria que fugiu ficou para trás, com os alforjes ainda fechados."
  },
  {
    "id": "trincheira-soldado",
    "terrain": "Planície aberta",
    "features": [
      "Trincheira"
    ],
    "format": "test",
    "description": "No fundo de uma vala antiga, coberta de capim, estão os restos de um soldado com a bolsa de pagamento ainda presa ao cinto.",
    "successes": 2,
    "steps": [
      {
        "skills": [
          "Percepção"
        ],
        "text": "Ache, no capim do fundo da vala, onde está o corpo."
      },
      {
        "skills": [
          "Atletismo"
        ],
        "text": "Suba a parede de terra da vala com a bolsa."
      }
    ],
    "failure": "A terra da borda desaba e cobre parte do tesouro no fundo da vala."
  },
  {
    "id": "trincheira-caixote",
    "terrain": "Planície aberta",
    "features": [
      "Trincheira"
    ],
    "format": "trap",
    "description": "Uma vala estreita corta o campo; no meio dela, um caixote foi deixado sob uma lona.",
    "trapPlacement": "A armadilha está dentro da vala, a poucos passos do caixote; a vala é o único caminho até ele.",
    "excludedTrapTags": []
  }
];

export const climateNotes = [
  {
    "id": "chuva-escorregadia",
    "family": "chuva",
    "text": "A chuva deixa todo apoio escorregadio; as etapas de Acrobacia têm CD +2.",
    "dcAdjustment": 2,
    "affectsSkills": [
      "Acrobacia"
    ]
  },
  {
    "id": "chuva-metal-molhado",
    "family": "chuva",
    "text": "A chuva encharca tudo ao redor e apaga as pegadas de quem passou antes."
  },
  {
    "id": "chuva-filetes",
    "family": "chuva",
    "text": "A chuva não dá trégua; é melhor não demorar."
  },
  {
    "id": "vento-galhos",
    "family": "vento",
    "text": "Rajadas de vento vêm e vão, e é preciso falar alto para se entender."
  },
  {
    "id": "vento-folhas",
    "family": "vento",
    "text": "O vento assobia, sacode tudo em volta e abafa qualquer outro som."
  },
  {
    "id": "frio-dedos",
    "family": "frio",
    "text": "O frio entorpece os dedos; as etapas de Ladinagem têm CD +2.",
    "dcAdjustment": 2,
    "affectsSkills": [
      "Ladinagem"
    ]
  },
  {
    "id": "frio-geada",
    "family": "frio",
    "text": "Uma geada fina cobre tudo, e cada respiração vira fumaça."
  },
  {
    "id": "calor-insetos",
    "family": "calor",
    "text": "O calor abafado enche o ar de insetos zumbindo."
  },
  {
    "id": "calor-ar-parado",
    "family": "calor",
    "text": "O ar parado pesa, e o suor escorre antes mesmo de começar o trabalho."
  },
  {
    "id": "neblina-brilho",
    "family": "neblina",
    "text": "A neblina só deixa ver o tesouro quando vocês já estão a poucos passos."
  },
  {
    "id": "neblina-rumo",
    "family": "neblina",
    "text": "Na neblina, os sons parecem vir de todos os lados."
  },
  {
    "id": "granizo-barulho",
    "family": "granizo",
    "text": "As pedras de granizo tamborilam em tudo, e o barulho cobre qualquer outro som."
  },
  {
    "id": "granizo-acumulado",
    "family": "granizo",
    "text": "O granizo se acumula em volta e gela tudo o que toca."
  }
];
