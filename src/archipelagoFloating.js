import { islandGuardianBuffs } from "./archipelagoGuardianBuffs.js";

export const floatingExploration = {
  pilot: "floating-sectors",
  combatChallenge: 8,
  guardianBuffs: islandGuardianBuffs,
  terrain: {
    name: "Plataformas suspensas",
    effect: "O vazio separa as plataformas. As pontes e passarelas marcadas no mapa ligam as ilhotas.",
    features: [
      { name: "Vento de altitude", effect: "As áreas de vento forte estão indicadas no mapa." },
      { name: "Vazio", effect: "O vazio separa as plataformas e é abismo no mapa. Quem cai no vazio é apanhado pelas correntes de ar que sustentam a ilha: volta à borda mais próxima, caído, e sofre 2d6 de dano de impacto. Criaturas que voam não caem." },
      { name: "Pedra molhada", effect: "Atrás da cascata, a pedra molhada é terreno difícil." },
      { name: "Raízes", effect: "As raízes expostas são terreno difícil, e as raízes grossas são obstáculo." }
    ]
  },
  sectors: [
    {
      direction: "NO", name: "Ilhota de chegada",
      tasks: [
        ["Recuperar a âncora", "combate", "A âncora da expedição anterior ficou presa entre as raízes, na borda da ilhota. Gaste duas ações padrão adjacente a ela para soltá-la e vença o encontro."],
        ["Preparar o desembarque", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Preveja a aproximação da ilhota com Sobrevivência, lance a linha de desembarque com Atletismo e ache o ponto de amarra com Percepção. Na segunda falha, a ilhota se afasta e o grupo volta ao barco."],
        ["Defender a chegada", "combate", "Criaturas circulam a primeira ilhota. Defenda a amarra do bote: vença o encontro sem deixar um inimigo adjacente à amarra no fim de uma rodada."]
      ]
    },
    {
      direction: "N", name: "Ponte quebrada",
      tasks: [
        ["Restaurar a passagem", "combate", "Um trecho da ponte caiu. Gaste uma ação padrão adjacente a cada uma das duas vigas para prender o cabo de travessia e vença o encontro."],
        ["Mapear as pedras soltas", "investigação", "Obtenha 3 sucessos antes de 2 falhas. Identifique os apoios que se movem com Percepção, trace a sequência de travessia com Sobrevivência e salte de pedra em pedra com Acrobacia."],
        ["Tomar a cabeceira", "combate", "Os inimigos defendem a extremidade da ponte. Atravesse o trecho estreito e vença o encontro na pedra maior, onde está o marco."]
      ]
    },
    {
      direction: "NL", name: "Mirante dos ninhos",
      tasks: [
        ["Cruzar pela saliência", "combate", "Uma saliência estreita contorna o mirante sobre o vazio, no vento forte. Vença o encontro e alcance o marco do outro lado da saliência."],
        ["Ler as rotas de voo", "investigação", "Obtenha 3 sucessos antes de 2 falhas. Siga as sombras com Percepção, conte as voltas dos voadores com Sobrevivência e passe entre os ninhos com Furtividade."],
        ["Liberar o mirante", "combate", "Criaturas saem dos ninhos quando o grupo alcança o mirante. Suba pela encosta e vença o encontro no alto da rocha, onde está o marco."]
      ]
    },
    {
      direction: "O", name: "Queda-d’água",
      tasks: [
        ["Recolher o marco", "combate", "O marco de rota caiu numa plataforma a jusante, junto à beira da cascata. Gaste duas ações padrão adjacente a ele para içá-lo e vença o encontro."],
        ["Cruzar atrás da cascata", "travessia", "Obtenha 3 sucessos antes de 2 falhas. Ache a trilha atrás da água com Percepção, atravesse a pedra molhada com Acrobacia e resista ao peso da água com Atletismo."],
        ["Tomar a plataforma molhada", "combate", "Uma patrulha guarda a passagem por trás da queda-d’água. A pedra molhada é terreno difícil. Vença o encontro e firme a rota no marco."]
      ]
    },
    {
      direction: "L", name: "Moinho dos ventos",
      defaultGuardianBuff: "defense",
      tasks: [
        ["Travar as pás", "combate", "As pás do moinho alimentam a proteção do guardião. Gaste duas ações padrão adjacente ao freio do rotor para travá-las e vença o encontro."],
        ["Apagar a runa de impulso", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Ache a runa sob o eixo com Misticismo, corte o vínculo com o Centro com Religião e mantenha o eixo parado com Atletismo."],
        ["Conquistar o moinho", "combate", "Os protetores do moinho ocupam a plataforma do rotor, no vento forte. Vença o encontro no alto da plataforma para desligar a proteção."]
      ]
    },
    {
      direction: "SO", name: "Pedras em órbita",
      defaultGuardianBuff: "hp",
      tasks: [
        ["Soltar o contrapeso", "combate", "Uma trava prende o contrapeso à pedra maior e sustenta o guardião. Gaste duas ações padrão adjacente à trava para soltá-la e vença o encontro."],
        ["Sincronizar a travessia", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Preveja o alinhamento das pedras com Sobrevivência, salte para a maior com Acrobacia e marque o ritmo da órbita com Misticismo."],
        ["Tomar a pedra maior", "combate", "Criaturas defendem o contrapeso na pedra maior. Salte entre as pedras e vença o encontro sobre a maior delas, onde está o marco."]
      ]
    },
    {
      direction: "S", name: "Jardim das raízes",
      defaultGuardianBuff: "reinforced-rd",
      tasks: [
        ["Separar a raiz encantada", "combate", "Uma raiz brilhante liga o pedestal ao Centro. Gaste duas ações padrão adjacente a ela para cortá-la e vença o encontro."],
        ["Abrir a trilha suspensa", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Escolha as raízes firmes com Sobrevivência, cruze-as com Atletismo e ache o caminho até o pedestal com Percepção."],
        ["Disputar o pedestal", "combate", "As criaturas se protegem entre as raízes expostas, que são terreno difícil. Vença o encontro e libere o pedestal."]
      ]
    },
    {
      direction: "SL", name: "Farol suspenso",
      defaultGuardianBuff: "rd-eletricidade",
      tasks: [
        ["Desviar o feixe", "combate", "O feixe do farol aponta para o Centro. Gaste duas ações padrão adjacente à base do farol para girá-la e vença o encontro."],
        ["Recolher a lente", "recuperação", "Obtenha 3 sucessos antes de 2 falhas. Ache a lente de foco com Percepção, desmonte a moldura com Ofício e desça com ela pela escada com Acrobacia."],
        ["Tomar o farol", "combate", "Os guardas ocupam as escadas do farol. Suba pela inclinação e vença o encontro na plataforma da lente, onde está o marco."]
      ]
    }
  ],
  guardians: [
    {
      id: "custodio-do-ceu", name: "Custódio do Céu",
      briefing: "O dragão celestial atravessa as nuvens e pousa entre o fragmento e a rampa do cume.",
      creatures: [{ id: "dragao-celestial-jovem", quantity: 1 }]
    },
    {
      id: "predador-do-vazio", name: "Predador do Vazio",
      briefing: "O dragão feral sobe pela encosta suspensa e agarra a borda do cume com as garras.",
      creatures: [{ id: "dragao-feral", quantity: 1 }]
    },
    {
      id: "vigia-dos-arcos", name: "Vigia dos Arcos",
      briefing: "Uma serpe se enrola num arco de pedra no cume enquanto um grifo celestial patrulha acima das nuvens.",
      creatures: [{ id: "serpe-ancia", quantity: 1 }, { id: "grifo-celestial", quantity: 1 }]
    }
  ]
};
