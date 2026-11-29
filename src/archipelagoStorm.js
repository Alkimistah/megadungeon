import { islandGuardianBuffs } from "./archipelagoGuardianBuffs.js";

export const stormExploration = {
  pilot: "storm-sectors",
  combatChallenge: 8,
  guardianBuffs: islandGuardianBuffs,
  terrain: {
    name: "Costa sob tempestade",
    effect: "A chuva cobre a ilha, o vento varre as áreas expostas e a enxurrada corre pelas partes baixas.",
    features: [
      { name: "Pedra encharcada", effect: "Os trechos escorregadios e de vento forte estão indicados no mapa." },
      { name: "Enxurrada", effect: "A correnteza corre pelas partes baixas e arrasta quem entra nela. A água rasa é terreno difícil." },
      { name: "Chuva grossa", effect: "Nos trechos marcados no mapa, a chuva dá camuflagem leve a quem está dentro." },
      { name: "O raio que repete", effect: "Em todo combate de setor, no início da 3ª rodada, um raio cai no ponto mais alto do mapa (o marco ou a casa de elevação mais alta, à escolha do mestre). Quem está a até 3m dele sofre 4d6 de dano de eletricidade (Reflexos CD 20 reduz à metade)." }
    ]
  },
  sectors: [
    {
      direction: "NO", name: "Praia dos destroços",
      tasks: [
        ["Recuperar a boia de sinal", "combate", "A boia de sinal da expedição ficou presa entre os mastros quebrados. Gaste duas ações padrão adjacente a ela para soltá-la e vença o encontro."],
        ["Marcar o trecho seco", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Reconheça o alcance das ondas com Sobrevivência, firme um cabo nos destroços com Atletismo e ache o caminho entre os mastros com Percepção. Na segunda falha, a ressaca derruba o cabo e o grupo volta ao barco."],
        ["Garantir o desembarque", "combate", "Criaturas saem dos destroços trazidos pela ressaca. Defenda o cabo que liga o barco à praia: vença o encontro sem deixar um inimigo adjacente ao cabo no fim de uma rodada."]
      ]
    },
    {
      direction: "N", name: "Garganta das rajadas",
      tasks: [
        ["Cruzar pela parede", "combate", "Os apoios na parede são o único caminho fora do vento. Vença o encontro e alcance o marco do outro lado da garganta."],
        ["Medir o intervalo do vento", "investigação", "Obtenha 3 sucessos antes de 2 falhas. Note a pausa entre as rajadas com Percepção, escolha o abrigo seguinte com Sobrevivência e corra entre eles com Atletismo."],
        ["Abrir a garganta", "combate", "A patrulha guarda o trecho que afunila o vento. O vento forte varre o corredor entre as paredes. Vença o encontro e tome a passagem, onde está o marco."]
      ]
    },
    {
      direction: "NL", name: "Várzea da enxurrada",
      tasks: [
        ["Localizar os marcos submersos", "combate", "Dois marcos de pedra apontam a rota pela várzea, meio cobertos pela água. Gaste uma ação padrão adjacente a cada um para limpá-los e vença o encontro."],
        ["Encontrar o leito firme", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Leia a direção da enxurrada com Sobrevivência, leve a corda ao outro lado com Atletismo e sinta o fundo firme com Percepção."],
        ["Segurar a passagem rasa", "combate", "A enxurrada cerca os bancos de terra, e a correnteza arrasta quem entra nela. Vença o encontro e alcance a saída da várzea."]
      ]
    },
    {
      direction: "O", name: "Mirante da chuva",
      tasks: [
        ["Recuperar o sinalizador", "combate", "O sinalizador ficou preso numa cornija batida pelo vento. Gaste duas ações padrão adjacente a ele para içá-lo e vença o encontro."],
        ["Traçar uma rota por abrigo", "investigação", "Obtenha 3 sucessos antes de 2 falhas. Veja as silhuetas dos abrigos com Percepção, ligue as posições numa rota com Sobrevivência e mantenha o grupo junto na chuva com Atletismo."],
        ["Tomar o mirante", "combate", "A chuva grossa esconde criaturas entre as pedras e dá camuflagem leve. Suba a encosta e vença o encontro na plataforma de observação."]
      ]
    },
    {
      direction: "L", name: "Agulhas de cobre",
      defaultGuardianBuff: "defense",
      tasks: [
        ["Abrir a caixa de ligação", "combate", "A caixa de ligação leva a carga das agulhas até o guardião. Gaste duas ações padrão adjacente a ela para remover o conector e vença o encontro."],
        ["Desligar a agulha", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Siga a carga até a agulha principal com Misticismo, separe o encaixe do círculo com Ofício e resista ao choque com Fortitude."],
        ["Tomar a plataforma de cobre", "combate", "As criaturas defendem a base das agulhas, no vento forte. Vença o encontro sobre a plataforma para cortar uma proteção do guardião."]
      ]
    },
    {
      direction: "SO", name: "Comporta do dilúvio",
      defaultGuardianBuff: "hp",
      tasks: [
        ["Aliviar a pressão na comporta", "combate", "A comporta está a ponto de estourar. Gaste duas ações padrão adjacente à alavanca de desvio para abri-la e vença o encontro."],
        ["Romper o selo de pressão", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Siga as inscrições entre os canais com Misticismo, desfaça a ligação com o Centro com Religião e segure a corrente com Atletismo."],
        ["Conquistar a comporta", "combate", "A guarda mantém a alavanca fora de alcance, na plataforma entre dois canais. Vença o encontro na plataforma para soltar a proteção que ela alimenta."]
      ]
    },
    {
      direction: "S", name: "Santuário do trovão",
      defaultGuardianBuff: "reinforced-rd",
      tasks: [
        ["Retirar o badalo", "combate", "O badalo do sino maior ressoa a cada rajada e sustenta o guardião. Gaste duas ações padrão adjacente ao sino para soltar o badalo e vença o encontro."],
        ["Calar o altar sonoro", "ritual", "Obtenha 3 sucessos antes de 2 falhas. Reconheça a ordem dos sinos com Religião, encerre a ressonância com Misticismo e abafe o último sino com Atletismo."],
        ["Tomar o altar do trovão", "combate", "Criaturas se abrigam entre os sinos. Suba ao altar e vença o encontro para interromper a ressonância ligada ao Centro."]
      ]
    },
    {
      direction: "SL", name: "Farol da tormenta",
      defaultGuardianBuff: "rd-eletricidade",
      tasks: [
        ["Reorientar a lente", "combate", "A lente do farol aponta o feixe para o Centro. Gaste duas ações padrão adjacente a ela para travá-la fora do alinhamento e vença o encontro."],
        ["Subir pela escada interna", "exploração", "Obtenha 3 sucessos antes de 2 falhas. Ache os degraus soltos com Percepção, suba com Atletismo e alcance a caixa do mecanismo com Acrobacia."],
        ["Conquistar o farol da tormenta", "combate", "A guarda resiste na plataforma do farol, exposta ao vento. Suba pela escada e vença o encontro na plataforma, onde está a lente."]
      ]
    }
  ],
  guardians: [
    {
      id: "capitao-da-ressaca", name: "Capitão da Ressaca",
      briefing: "O capitão afogado sobe ao círculo com a água escorrendo do casaco e ocupa a passagem até o fragmento.",
      creatures: [{ id: "capitao-afogado", quantity: 1 }]
    },
    {
      id: "vigia-da-escarpa", name: "Vigia da Escarpa",
      briefing: "A coruja druida aguarda no marco de pedra e abre as asas quando o grupo entra no olho da tormenta.",
      creatures: [{ id: "coruja-druida", quantity: 1 }]
    },
    {
      id: "sentinela-dos-para-raios", name: "Sentinela dos Para-Raios",
      briefing: "O golem de ferro se solta do pedestal quando o grupo cruza a linha dos condutores.",
      creatures: [{ id: "golem-de-ferro", quantity: 1 }]
    }
  ]
};
