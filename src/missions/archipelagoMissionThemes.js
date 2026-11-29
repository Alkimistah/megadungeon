// Conteúdo de missões por tema de ilha do arquipélago (andares 21 a 30).
// Os textos nunca citam o nome da ilha: com Caminhos desconhecidos ligado, o destino aparece como "Ilha N".
// `featured.lead` é a frase de abertura; o gerador acrescenta "na Ilha N" e a frase da recompensa.

export const ARCHIPELAGO_MISSION_THEMES = {
  tropical: {
    pools: {
      locations: ["uma calçada de pedra coberta de raízes", "os terraços de cultivo abandonados", "uma praça de pedra tomada pelo mato", "um mirante entre as copas"],
      materials: ["resina de árvore que brilha ao sol", "frutos de casca dourada", "folhas de cipó resistentes como corda", "pigmento extraído de flores raras"],
      objects: ["um disco solar de bronze", "uma estatueta de macaco entalhada", "um cantil de cerâmica selado com cera", "um cinto de ervas trançadas", "uma lança cerimonial de madeira"],
      mementos: ["um colar de sementes deixado por um explorador", "uma bandeira rasgada fincada em um tronco", "uma gaita de osso presa a uma raiz", "um retrato desbotado dentro de uma caixinha de madeira"],
      clues: ["degraus novos em uma escada antiga", "marcas de garra em um pilar caído", "fumaça de fogueira entre as copas", "símbolos solares riscados nas pedras da calçada"],
      challenges: ["abrir caminho pela mata fechada sem perder a trilha", "subir os degraus cobertos de raízes antes do anoitecer", "atravessar as ruínas sem acordar o que dorme nelas", "decifrar o mecanismo do disco solar"],
      phenomena: ["aves que silenciam todas de uma vez", "raízes que se mexem quando ninguém olha", "um rugido distante que acompanha o grupo", "luz dourada que atravessa as copas e aponta o templo"]
    },
    featured: {
      category: "recovery",
      title: "O disco solar perdido",
      targetName: "o disco solar de bronze esquecido nos terraços de cultivo",
      lead: "Recupere o disco solar de bronze que uma expedição deixou para trás nos terraços de cultivo",
      condition: "Achar o disco entre as raízes dos terraços e trazê-lo sem quebrar as bordas",
      proofType: "Entregar o disco de bronze, limpo da terra e das raízes."
    },
    map: {
      markers: ["tree", "canopy", "clearing", "slope"],
      landmark: { name: "Terraço do disco solar", effect: "Terraço de cultivo ao lado da calçada, ponto de referência da missão; os degraus cobertos de raízes são terreno difícil." }
    }
  },

  mangrove: {
    pools: {
      locations: ["um canal estreito entre as raízes", "uma ilhota de raízes firmes", "uma clareira de águas paradas", "uma passarela de troncos apodrecidos"],
      materials: ["lama escura rica em minerais", "raízes aéreas de casca grossa", "folhas de mangue cobertas de sal", "ovos de uma ave de pântano"],
      objects: ["uma canoa virada entre as raízes", "um lampião de gordura afundado na lama", "uma rede de pesca emaranhada", "uma urna de barro coberta de limo", "um remo entalhado com símbolos"],
      mementos: ["uma bota solitária presa na lama", "uma carta lacrada guardada num pote de barro", "um pente de madrepérola preso em uma raiz", "um chapéu de palha boiando num canal"],
      clues: ["pegadas largas que desaparecem na água", "raízes cortadas de forma limpa", "bolhas que sobem em fila no canal", "um rastro de escamas no lodo"],
      challenges: ["atravessar o lodaçal sem afundar", "seguir o canal certo entre dezenas iguais", "alcançar a ilhota antes que a água suba", "manter a luz acesa no escuro do mangue"],
      phenomena: ["neblina baixa que cheira a ovo podre", "coaxar que responde à voz do grupo", "raízes que se fecham atrás de quem passa", "vaga-lumes que se afastam de uma direção"]
    },
    featured: {
      category: "investigation",
      title: "O que se esconde nos canais",
      targetName: "a origem das marcas nos canais rasos",
      lead: "Descubra o que arrastou os barcos para dentro dos canais",
      condition: "Seguir o rastro pelos canais até a ilhota de raízes e identificar o que vive sob a lama",
      proofType: "Relatar a origem do rastro e entregar um desenho da ilhota."
    },
    map: {
      markers: ["swamp", "wet", "tree", "water"],
      landmark: { name: "Ilhota de raízes", effect: "Ponto de referência da missão no meio dos canais; o lodo ao redor é terreno difícil." }
    }
  },

  atoll: {
    pools: {
      locations: ["um banco de areia que surge na vazante", "a margem da lagoa central", "um canal entre dois bancos", "uma duna com palmeiras tortas"],
      materials: ["conchas de nácar raras", "areia branca com brilho perolado", "sal puro recolhido nas poças", "fibras de coqueiro secas ao sol"],
      objects: ["uma caixa de ferramentas de navegador", "um barril lacrado preso na areia", "uma âncora enterrada até a metade", "uma lanterna de maré rachada", "uma bússola que gira sem parar"],
      mementos: ["uma garrafa com um bilhete desbotado", "um par de óculos de mergulho antigos", "um colar de conchas feito à mão", "um brinquedo de madeira levado pela maré"],
      clues: ["marcas de maré em níveis impossíveis", "rastros que entram na lagoa e não saem", "uma fogueira recém-apagada na areia", "conchas dispostas em círculo"],
      challenges: ["cruzar o banco de areia antes da maré subir", "contornar a lagoa sem pisar na água funda", "marcar a rota enquanto a vazante dura", "vencer a correnteza do canal central"],
      phenomena: ["maré que sobe mais rápido do que deveria", "lagoa que muda de cor ao pôr do sol", "areia que canta com o vento", "ondas que quebram em direções opostas"]
    },
    featured: {
      category: "exploration",
      title: "A rota da vazante",
      targetName: "a rota segura pelos bancos de areia",
      lead: "Durante a vazante, mapeie a rota que se abre no anel de areia",
      condition: "Marcar os bancos transitáveis até a lagoa central antes da maré fechar o caminho",
      proofType: "Trazer a rota marcada na pulseira e descrever os canais perigosos."
    },
    map: {
      markers: ["water", "current", "wet", "clearing"],
      landmark: { name: "Duna das palmeiras tortas", effect: "Ponto de referência da missão no anel de areia; o canal ao lado tem correnteza e é terreno difícil." }
    }
  },

  "coral-coast": {
    pools: {
      locations: ["uma galeria de coral submersa", "um baixio de águas claras", "uma muralha de recife exposta na maré baixa", "um jardim de corais coloridos"],
      materials: ["amostras de coral vivo", "conchas espiraladas incomuns", "algas de brilho azulado", "pérolas ainda presas às ostras"],
      objects: ["um baú encrustado de corais", "uma lanterna submersa que ainda brilha", "um arpão preso em uma fenda", "uma vela de navio emaranhada no recife", "um sino de bronze coberto de cracas"],
      mementos: ["um anel de casamento preso em um coral", "um relicário de prata coberto de cracas", "uma flauta de concha de um pescador desaparecido", "um chapéu de capitão preso na rocha"],
      clues: ["cardumes que fogem sempre da mesma galeria", "casco quebrado de dentro para fora", "marcas de arrasto no fundo de areia", "corais recém-arrancados em linha reta"],
      challenges: ["nadar entre as cristas sem se ferir", "prender o fôlego até a próxima bolsa de ar", "contornar a muralha antes da maré subir", "sair da galeria sem perder o equipamento"],
      phenomena: ["luz do sol que forma desenhos no fundo", "cardumes que giram em volta do grupo", "um canto grave vindo do recife", "água que esquenta em manchas"]
    },
    featured: {
      category: "collection",
      title: "Amostras do recife vivo",
      targetName: "amostras do coral que cresce nas galerias",
      lead: "Colete amostras do coral raro que cresce nas galerias submersas",
      condition: "Recolher as amostras sem quebrar o recife e voltar com elas ainda vivas",
      proofType: "Entregar as amostras ainda vivas, mantidas em água do mar."
    },
    map: {
      markers: ["water", "trench", "difficult", "current"],
      landmark: { name: "Jardim das ostras", effect: "Ponto de referência da missão no baixio; as cristas ao redor são terreno difícil." }
    }
  },

  shipwrecked: {
    pools: {
      locations: ["um casco virado na linha da maré", "a paliçada do acampamento", "a trilha de bambu até a nascente", "a boca da gruta dos mapas"],
      materials: ["lona de vela ainda impermeável", "breu para calafetar", "cordame de cânhamo sem podridão", "óleo de baleia para lamparinas"],
      objects: ["um baú de cartas náuticas lacrado", "a luneta do capitão de um navio perdido", "um sino de bordo com o nome raspado", "uma caixa de instrumentos de navegação", "o diário de bordo de um náufrago"],
      mementos: ["um anel de noivado amarrado num barbante", "uma carta nunca enviada", "um boneco de pano encharcado", "uma medalha de marinheiro gravada"],
      clues: ["marcas de lenha arrastada até o rochedo", "cinzas frescas numa noite sem navio", "nomes riscados na parede da gruta", "pegadas que saem do mar e não voltam"],
      challenges: ["atravessar o recife na maré baixa", "subir o rochedo sem ser visto do farol", "achar água doce antes do anoitecer", "convencer o acampamento a falar"],
      phenomena: ["uma luz no rochedo que imita um porto", "destroços que chegam à praia toda manhã", "um sino de navio que toca sob a água", "fumaça de fogueira que não se dispersa"]
    },
    featured: {
      category: "rescue",
      title: "Os últimos do Estrela-d’Alva",
      targetName: "os sobreviventes do Estrela-d’Alva, escondidos num casco virado",
      lead: "Resgate os sobreviventes do Estrela-d’Alva, o último navio atraído pela luz falsa, que se esconderam num casco virado",
      condition: "Chegar ao casco antes do bando, tirar os sobreviventes de lá e levá-los até o barco do grupo",
      proofType: "Os sobreviventes embarcados e o nome do navio no diário de bordo."
    },
    map: {
      markers: ["water", "wet", "obstacle", "difficult"],
      landmark: { name: "Casco do Estrela-d’Alva", effect: "O casco virado dá cobertura. Os sobreviventes estão escondidos lá dentro." }
    }
  },

  "giant-kelp": {
    pools: {
      locations: ["um canal aberto entre frondes gigantes", "uma plataforma de frondes trançadas", "um banco de areia preso pelas algas", "um casco engolido pela floresta verde"],
      materials: ["seiva fresca de fronde antiga", "fibra de alga trançada", "pérolas de selako", "esporos verdes da arrebentação"],
      objects: ["uma rede de pesca de elfo-do-mar", "um arpão de osso entalhado", "uma lanterna de concha", "o leme de um barco preso nas algas", "uma caixa de mantimentos lacrada"],
      mementos: ["um colar de conchas trançado", "um pente de coral com um nome gravado", "uma carta selada num frasco", "o anzol de prata de um pescador"],
      clues: ["frondes cortadas a faca", "ovos de selako quebrados na plataforma", "redes rasgadas por dentes", "uma trilha de bolhas que some entre as algas"],
      challenges: ["atravessar a floresta sem se enroscar", "achar o canal que a maré abre", "convencer os pastores de algas a ouvir", "passar pelas frondes sem acordar o que vive nelas"],
      phenomena: ["luzes que piscam entre as frondes", "algas que se fecham depois que o barco passa", "um canto baixo vindo do fundo", "a água ficando verde e espessa ao entardecer"]
    },
    featured: {
      category: "collection",
      title: "A seiva das frondes antigas",
      targetName: "a seiva das frondes mais antigas",
      lead: "Recolha a seiva das frondes mais antigas, que só crescem perto do centro da floresta",
      condition: "Encher três frascos com seiva fresca sem cortar as frondes-mãe",
      proofType: "Os três frascos lacrados, ainda verdes."
    },
    map: {
      markers: ["water", "foliage", "concealment", "current"],
      landmark: { name: "Fronde-mãe", effect: "A fronde mais antiga, de onde se recolhe a seiva." }
    }
  },

  mist: {
    pools: {
      locations: ["um cais de tábuas que some na bruma", "a praça de uma aldeia de portas fechadas", "um charco de luzes que se movem", "um cemitério de lápides sem data"],
      materials: ["orvalho recolhido da bruma ao amanhecer", "sal do círculo dos Ouvintes", "cera das velas da vigília", "musgo pálido das lápides"],
      objects: ["a bússola de um capitão desaparecido", "um sino de mão rachado", "uma lanterna de vigia com o vidro fumê", "o diário de bordo de um barco que nunca chegou", "uma corneta de nevoeiro de latão"],
      mementos: ["uma aliança presa num barbante", "um retrato com o rosto raspado", "uma carta que termina no meio da frase", "um lenço bordado com o nome de um barco"],
      clues: ["pegadas que andam em círculo", "uma voz que repete a última frase do grupo", "lápides com o mesmo nome e datas diferentes", "marcas de corda no poste do sino"],
      challenges: ["seguir a voz certa no meio dos ecos", "manter o grupo junto na bruma", "separar a profecia da mentira", "achar o caminho de volta ao bote"],
      phenomena: ["vozes conhecidas chamando de longe", "um sino que bate sem ninguém tocar", "a bruma se abrindo só em volta de uma lanterna", "passos que acompanham o grupo e param quando ele para"]
    },
    featured: {
      category: "investigation",
      title: "A verdade sob a bruma",
      targetName: "o que aconteceu com o último barco do sineiro",
      lead: "Descubra por que o sino do campanário ainda chama barcos que não existem",
      condition: "Reunir o diário de bordo, a lápide trocada e o relato do náufrago verdadeiro, e apontar quem mentiu",
      proofType: "Relatar o que houve com o último barco e entregar a página arrancada do diário."
    },
    map: {
      markers: ["concealment", "swamp", "wet", "obstacle"],
      landmark: { name: "Pedra dos ecos", effect: "Rocha alta onde as vozes da bruma chegam mais nítidas. Ponto de referência da missão." }
    }
  },

  "ship-graveyard": {
    pools: {
      locations: ["um convés inclinado entre dois cascos", "o porão alagado de uma galé antiga", "uma ponte de pranchas sobre a água", "a cabine trancada de um almirante"],
      materials: ["madeira de lei de um casco antigo", "pregos de bronze sem ferrugem", "breu de calafeto ainda mole", "lona de vela encerada"],
      objects: ["um sextante de latão amassado", "o sino de bordo de um navio sem nome", "uma luneta com a lente rachada", "um baú de soldo com o cadeado arrombado", "a bandeira de uma frota que não existe mais"],
      mementos: ["a carta de um marinheiro para a mãe", "um anel de noivado preso num prego", "um retrato pintado numa tampa de caixa", "um apito de contramestre"],
      clues: ["marcas de garras de gnoll nas amuradas", "cordas roídas", "um rastro de lodo que sobe do porão", "nomes de navios riscados num mastro"],
      challenges: ["atravessar de um casco a outro sem cair", "achar o porão certo entre dezenas iguais", "negociar com os Desmanchadores", "sair antes que o casco afunde"],
      phenomena: ["cascos que rangem como se ainda navegassem", "um sino de bordo que toca com a maré", "luzes de lanterna em conveses vazios", "o monte inteiro inclinando quando a maré vira"]
    },
    featured: {
      category: "recovery",
      title: "A bandeira da frota perdida",
      targetName: "a bandeira da frota do almirante",
      lead: "Recupere a bandeira que a frota do almirante perdeu",
      condition: "Achar a bandeira no casco do almirante e trazê-la inteira, antes que os Desmanchadores a vendam",
      proofType: "A bandeira dobrada, com o brasão do almirante."
    },
    map: {
      markers: ["deck", "water", "obstacle", "difficult"],
      landmark: { name: "Mastro dos nomes", effect: "Mastro onde os marinheiros riscaram os nomes dos navios. Ponto de referência da missão." }
    }
  },

  "cyclopean-ruins": {
    pools: {
      locations: ["uma escadaria de degraus gigantes saindo do mar", "um jardim de estátuas cobertas de sal", "a borda de um poço redondo do tamanho de uma praça", "a sombra de um arco partido sobre a água"],
      materials: ["pó de pedra de uma estátua quebrada", "musgo de sal que cresce nos blocos", "bronze verde de uma engrenagem antiga", "lascas de basalto com runas"],
      objects: ["um cinzel de gigante do tamanho de uma lança", "uma placa de bronze com o mapa das ruínas", "um cristal de comando apagado", "o elmo de um mercenário de Aslothia", "uma chave de pedra com dentes de um palmo"],
      mementos: ["a estatueta de um explorador petrificado", "o diário de um arqueólogo com a última página em branco", "um anel preso no dedo de uma estátua", "um mapa rabiscado por um guia local"],
      clues: ["marcas de serra no pescoço das estátuas", "pegadas enormes sob a água rasa", "uma runa que brilha quando alguém pisa perto", "acampamentos abandonados com fogueiras frias"],
      challenges: ["subir degraus feitos para gigantes", "não olhar nos olhos de quem vive no jardim", "chegar ao trono antes dos mercenários", "decifrar uma escrita que ninguém usa há séculos"],
      phenomena: ["pedras que rangem como se respirassem", "o olho do poço que se abre na maré cheia", "estátuas que mudam de lugar à noite", "um eco grave que vem de baixo da água"]
    },
    featured: {
      category: "exploration",
      title: "O mapa dos construtores",
      targetName: "as inscrições dos construtores das ruínas",
      lead: "Copie as inscrições que mostram como as ruínas foram erguidas",
      condition: "Copiar as três inscrições maiores antes que os mercenários de Aslothia as quebrem",
      proofType: "As três cópias, com os símbolos completos."
    },
    map: {
      markers: ["obstacle", "water", "slope", "difficult"],
      landmark: { name: "Cabeça de pedra", effect: "A cabeça de uma estátua gigante tombada na água. Ponto de referência da missão." }
    }
  },

  sacred: {
    pools: {
      locations: ["um bosque de pilares cobertos de oferendas", "o pátio de uma muralha com estandartes puristas", "uma fonte onde as aves bebem em silêncio", "um altar com dois símbolos gravados um por cima do outro"],
      materials: ["penas brancas caídas na escadaria", "água da fonte recolhida antes do amanhecer", "sal consagrado pelos capelães", "lascas de prata das correntes puristas"],
      objects: ["um estandarte de Valkaria com as armas de Arsenal", "uma gaiola de ferro frio vazia", "um livro de preces do Templo da Pureza Divina", "uma oferenda de mel deixada no pilar", "um apito de caça de um clã purista"],
      mementos: ["o colar de um prisioneiro não humano", "uma pena de unicórnio presa num galho", "a carta de um soldado purista com dúvidas sobre a fé", "uma fita de oração amarrada num pilar"],
      clues: ["oferendas pisadas no caminho", "marcas de corrente nas árvores do bosque", "aves que voam sempre para o oeste", "estandartes rasgados por garras"],
      challenges: ["cumprir os tabus sem ofender os espíritos", "atravessar o lado purista sem ser descoberto", "escolher a quem a ilha vai pertencer", "desfazer o que os capelães consagraram"],
      phenomena: ["aves que circulam sem pousar", "um silêncio que cai quando alguém mente", "estandartes que se viram contra o vento", "pedras brancas que brilham à noite"]
    },
    featured: {
      category: "trial",
      title: "A prova das duas metades",
      targetName: "o favor dos espíritos da ilha",
      lead: "Conquiste o favor dos espíritos antigos",
      condition: "Cumprir um tabu do bosque, libertar um espírito preso pelos puristas e voltar à fonte sem derramar sangue no chão consagrado",
      proofType: "Uma pena branca entregue pela ninfa da fonte."
    },
    map: {
      markers: ["tree", "clearing", "wall", "advantage"],
      landmark: { name: "Pedras brancas", effect: "As pedras brancas que separam as duas metades da ilha. Ponto de referência da missão." }
    }
  },

  crystal: {
    pools: {
      locations: ["uma galeria sob placas translúcidas", "uma encosta de cristal polido", "uma trilha entre agulhas violetas", "uma bacia aquecida por feixes de luz"],
      materials: ["quartzo leitoso partido", "farpas de cristal violeta", "lascas que filtram a luz em azul", "fragmentos de âmbar aquecidos ao sol"],
      objects: ["uma mochila presa no fim de uma encosta", "uma corda enrolada numa coluna", "um estojo de amostras", "uma haste de cobre usada para firmar uma passagem"],
      mementos: ["uma lente rachada dentro de um estojo", "um caderno com desenhos das galerias", "um pedaço de fita refletora", "um pingente de quartzo bruto"],
      clues: ["sombras que passam sob as placas", "saliências foscas na encosta", "cacos empurrados para as bordas da trilha", "marcas escuras deixadas por um foco solar"],
      challenges: ["cruzar as placas sem cair nas farpas", "recolher uma amostra no fundo do poço", "recuperar um objeto antes que deslize para a fenda", "retirar uma pessoa presa entre focos solares"],
      phenomena: ["feixes violetas que se repetem nas colunas", "cristais que estalam quando o sol bate", "ar que ondula sobre uma faixa dourada", "placas que deixam ver movimento por baixo"]
    },
    featured: {
      category: "trial",
      title: "Abrir uma passagem à sombra",
      targetName: "a passagem à sombra sob o cristal central",
      lead: "Abra uma passagem à sombra e vença o guardião",
      condition: "Desobstruir a passagem com duas ações padrão em rodadas diferentes, junto ao marco, e vencer o combate enquanto o foco solar muda a cada rodada",
      proofType: "Mostrar a passagem desobstruída."
    },
    map: {
      markers: ["polished-crystal", "crystal-shards", "obstacle", "clearing"],
      landmark: { name: "Passagem sob o prisma", effect: "A passagem fica sob o cristal central. Desobstrua a entrada em duas rodadas diferentes." }
    }
  },

  "abandoned-ship": {
    pools: {
      locations: ["a proa sob o sino", "o corredor das redes da tripulação", "o porão com água no assoalho", "a passagem de serviço ao lado da enfermaria"],
      materials: ["terra acumulada nas frestas da cabine", "um trecho de cordame partido", "lascas do estrado do porão", "resíduos da água que cobre o manifesto"],
      objects: ["uma chave presa à rede de um marinheiro", "uma carta de navegação manchada de água", "o caderno do cirurgião", "o badalo solto do sino"],
      mementos: ["um medalhão preso ao cordame", "uma carta de despedida guardada na rede", "um anel caído no porão", "uma fita com o nome de um vigia"],
      clues: ["reflexos que retomam os postos a cada badalada", "sinais de arrasto entre o porão e a cabine", "ferimentos anotados pelo cirurgião", "uma ordem de fechar as escotilhas"],
      challenges: ["seguir a passagem indicada por um vigia no reflexo", "cruzar o cordame e firmar uma rota de retorno", "travar o badalo antes que feche a escotilha", "liberar o leme preso"],
      phenomena: ["um sino que toca sozinho", "uma ordem repetida pelo tubo de voz", "um reflexo sem dono no bronze", "uma noite que persiste qualquer que seja a hora"]
    },
    featured: {
      category: "investigation",
      title: "A Última Entrada",
      targetName: "a origem da maldição da tripulação",
      lead: "Reconstitua o que aconteceu com a tripulação",
      condition: "Cruzar o manifesto, o registro do cirurgião e a carta de navegação. Recolher o diário junto à mesa com uma ação padrão e levá-lo após a vitória",
      proofType: "Entregar o diário de bordo recolhido na cabine."
    },
    map: {
      markers: ["deck", "water", "obstacle", "door"],
      landmark: { name: "Mesa de cartas", effect: "A mesa de cartas, junto à qual o diário de bordo pode ser recolhido." }
    }
  },

  "impossible-tide": {
    pools: {
      locations: ["o cais onde a água sobe", "a escada do canal suspenso", "a gruta do refluxo", "a borda seca da comporta"],
      materials: ["sal dos bancos expostos", "lodo de uma vala de descarga", "lascas das estacas do cais", "areia presa às engrenagens"],
      objects: ["a sonda de chumbo presa à comporta", "uma boia sem a linha", "uma tábua com seis marcas", "a manivela de uma válvula"],
      mementos: ["um anel na amarra", "uma carta protegida num tubo", "uma fita de medição rasgada", "um medalhão preso à baliza"],
      clues: ["marcas d'água acima da escada", "sondas arrancadas em sentidos opostos", "duas setas na pedra do espigão", "um diagrama da comporta"],
      challenges: ["prever a próxima inversão", "atravessar o banco antes da enchente", "firmar as amarras", "destravar o volante"],
      phenomena: ["uma corrente que sobe a encosta", "duas correntes em sentidos opostos", "um banco de areia que reaparece na enchente", "uma calmaria súbita entre inversões"]
    },
    featured: {
      category: "investigation",
      title: "A Última Marca da Água",
      targetName: "a causa da inversão da maré",
      lead: "Siga as seis marcas deixadas onde a água deveria ter baixado",
      condition: "Resolver os seis setores, vencer o guardião e recolher o fragmento para encerrar a inversão",
      proofType: "Recolher o fragmento e relatar o fim da inversão."
    },
    map: {
      markers: ["water", "current", "obstacle", "slope"],
      landmark: { name: "Sonda da comporta", effect: "A sonda de chumbo está presa em terra firme junto à borda do canal." }
    }
  },

  volcanic: {
    pools: {
      locations: ["uma praia de cinzas negras", "uma encosta cortada por rios de lava", "o topo de uma encosta de cinzas", "um túnel de lava endurecida"],
      materials: ["vidro vulcânico cortante", "enxofre amarelo das fumarolas", "pedra-pomes leve e quente", "cristais formados pela lava"],
      objects: ["uma picareta derretida pela metade", "um forno de campanha abandonado", "um escudo de bronze rachado pelo calor", "uma urna de obsidiana lacrada", "uma corrente de ferro enterrada em cinzas"],
      mementos: ["um capacete de mineiro chamuscado", "uma carta meio queimada de uma expedição", "uma pulseira de ferro marcada com um nome", "uma bandeira de tecido endurecido pelas cinzas"],
      clues: ["pegadas que terminam em rocha derretida", "símbolos riscados em pedra ainda quente", "ossos limpos pelo calor", "uma trilha de cinzas varrida de propósito"],
      challenges: ["cruzar o rio de lava pelas pedras firmes", "respirar sem se sufocar nas fumarolas", "chegar ao topo antes do próximo tremor", "estabilizar a rota entre as fendas"],
      phenomena: ["tremores curtos a cada poucos minutos", "chuva de cinzas finas", "ar que treme e distorce o horizonte", "um estrondo grave vindo do fundo da montanha"]
    },
    featured: {
      category: "trial",
      title: "A prova da encosta",
      targetName: "a travessia da encosta instável",
      lead: "Para provar que a rota é segura, percorra de ponta a ponta a encosta instável",
      condition: "Atravessar a encosta e firmar três marcos de pedra antes do próximo tremor grande",
      proofType: "Mostrar os marcos firmados e relatar os trechos que cederam."
    },
    map: {
      markers: ["lava", "slope", "difficult", "obstacle"],
      landmark: { name: "Encosta dos marcos", effect: "Ponto de referência da missão na encosta; os rios de lava ao redor são intransitáveis." }
    }
  },

  "sea-caves": {
    pools: {
      locations: ["a entrada voltada para o mar", "um túnel inundado", "uma plataforma de pedra entre dois canais", "um bolsão de ar escondido"],
      materials: ["cristais de sal das paredes", "musgo luminoso das cavernas", "lascas de rocha polida pela água", "bolsas de ar presas em algas secas"],
      objects: ["um bote preso entre duas pedras", "um baú encravado no teto da caverna", "uma corda de resgate cortada", "um lampião ainda aceso no escuro", "uma bússola de latão cheia de água"],
      mementos: ["uma bota de borracha cheia de água do mar", "um diário de bordo ensopado e ilegível", "um chapéu de pescador preso em uma estalactite", "um colar de dentes de peixe-lanterna"],
      clues: ["marcas de ventosas nas paredes", "um canal com água revolvida", "uma pilha de ossos de peixe junto à entrada", "ecos que voltam trocados"],
      challenges: ["achar a passagem que some com a maré", "nadar pelo túnel inundado sem perder o fôlego", "se orientar no escuro dos túneis", "voltar à entrada antes da maré encher"],
      phenomena: ["maré que entra cantando baixo", "gotas que formam um ritmo sozinhas", "ventos frios que sopram de dentro da pedra", "luz verde pulsando no fundo d'água"]
    },
    featured: {
      category: "specialHunt",
      title: "O morador dos túneis",
      targetName: "a lula-gigante que habita as cavernas",
      lead: "Cace a lula-gigante que arrasta barcos para as cavernas",
      condition: "Atrair a criatura para a plataforma de pedra e derrotá-la antes que a maré encha o túnel",
      proofType: "Trazer um tentáculo como prova da caçada.",
      creatureId: "lula-gigante",
      landmark: { name: "Plataforma da lula", effect: "Plataforma de pedra firme no meio dos canais; é onde a lula costuma emergir." }
    },
    map: {
      markers: ["water", "current", "wet", "concealment"],
      landmark: { name: "Plataforma dos três canais", effect: "Plataforma de pedra no cruzamento dos canais, ponto de referência da missão." }
    }
  },

  "pirate-held": {
    pools: {
      locations: ["um cais de contrabandistas", "a paliçada voltada para o mar", "uma passarela entre o fortim e o cais", "uma gruta usada como paiol"],
      materials: ["barris de pólvora úmida", "rolos de lona de vela", "garrafas de rum do próprio fortim", "pregos e ferragens de navio"],
      objects: ["um cofre de capitão trancado", "um mapa de rotas roubadas", "uma bandeira negra enrolada", "um diário de contas dos piratas", "um sino de alarme do fortim"],
      mementos: ["um medalhão de uma tripulação desaparecida", "uma fita de cabelo presa a uma grade", "uma pistola antiga com iniciais gravadas", "uma caixa de música tirada de um navio mercante"],
      clues: ["uma fogueira com pouca lenha, mas ainda quente", "marcações de carga em engradados", "bandeiras trocadas durante a noite", "dois horários diferentes no quadro de turnos"],
      challenges: ["passar pelos vigias sem soar o alarme", "infiltrar-se no depósito do fortim", "convencer um pirata a trair o capitão", "escapar do fortim com o que veio buscar"],
      phenomena: ["tambores batendo ao longe em ritmo regular", "um canhão que dispara sem aviso", "gaivotas que seguem os piratas", "bandeiras que mudam de cor com o vento"]
    },
    featured: {
      category: "rescue",
      title: "A lembrança do marinheiro",
      targetName: "o medalhão de um marinheiro que não voltou, guardado pelos piratas",
      lead: "Resgate o medalhão de um marinheiro que não voltou, tomado pelos piratas e guardado no paiol",
      condition: "Chegar ao paiol da gruta, recuperar o medalhão sem acionar o alarme e sair pelo cais",
      proofType: "Entregar o medalhão à família ou ao imediato do barco."
    },
    map: {
      markers: ["deck", "obstacle", "door", "advantage"],
      landmark: { name: "Paiol da gruta", effect: "Gruta usada como depósito, ponto de referência da missão; barris e engradados dão cobertura." }
    }
  },

  iceberg: {
    pools: {
      locations: ["a margem do lago congelado", "uma passagem sob a forja de Nor", "as tendas da Manada", "a escadaria da catedral talhada no gelo"],
      materials: ["lascas de gelo eterno", "pó azul da oficina de Nor", "sal deixado pelas oferendas", "crina de cavalo glacial"],
      objects: ["o arpão dos Guardiões Glaciais", "um gancho de escalada com cabo de osso", "um molde para os golens de Nor", "uma braçadeira da Manada", "um cesto de tributo congelado"],
      mementos: ["uma conta de oração dos Escolhidos", "um sinete de aprendiz de Nor", "uma tira de couro marcada com o nome de um minotauro", "uma miniatura de Beluhga esculpida em marfim"],
      clues: ["riscos de arpão em volta de um buraco de pesca", "rastros de trolls do gelo que acabam numa fenda", "o rastro de um trenó que leva ao altar", "anotações sobre golens que começaram a falar"],
      challenges: ["cruzar o lago por onde o gelo ainda sustenta o peso", "passar pelas tendas da Manada sem alertar a vigia", "descer às minas antes que a passagem congele", "desviar os Escolhidos da trilha do tributo"],
      phenomena: ["uma sombra dracônica que muda de lado no gelo", "batidas que se repetem dentro da pedra de Nor", "um redemoinho de neve que só gira perto do altar", "rachaduras que se fecham quando alguém pronuncia o nome de Beluhga"]
    },
    featured: {
      category: "investigation",
      title: "O Sono da Dragoa-Rainha",
      targetName: "o fragmento que mantém o frio",
      lead: "Uma réplica das Uivantes atravessa o arquipélago, mais fria a cada noite. Percorra os oito setores, vença o guardião e recolha o fragmento que mantém o frio",
      condition: "Percorrer os oito setores, vencer o guardião e recolher",
      proofType: "Entregar o fragmento que mantém o frio."
    },
    categoryOffers: {
      specialHunt: {
        title: "Presa para o Tributo",
        regionalHuntOnly: true,
        briefing: "Rastreie e derrote uma ameaça regional sorteada, com a escolta compatível com o ND da missão."
      },
      recovery: {
        title: "Arpão dos Guardiões Glaciais",
        briefing: "Recupere o arpão preso no gelo fino do lago antes de voltar ao barco.",
        targetName: "o arpão dos Guardiões Glaciais"
      }
    },
    map: {
      markers: ["water", "obstacle", "pit", "difficult"],
      landmark: { name: "Esquife de gelo", effect: "Uma réplica do esquife de gelo eterno. O fragmento brilha encravado na tampa." }
    }
  },

  "salt-and-bones": {
    pools: {
      locations: ["a Praia das Carcaças", "uma salina entre as costelas", "o recife que cresce sobre uma ossada", "a margem da lagoa de salmoura"],
      materials: ["cristais de sal cinzento", "lascas de osso curtido pelo sol", "coral cortante arrancado das costelas", "gordura de carcaça endurecida"],
      objects: ["um arpão de caça aos colossos", "uma rede de pesca cheia de sal", "um gancho de carniceiro com cabo de vértebra", "um barril de salmoura lacrado", "um dente do colosso"],
      mementos: ["um colar de dentes de necrófago", "uma placa de sal com um nome riscado", "uma vértebra pintada por um pescador", "um pingente de marfim de beemote"],
      clues: ["pegadas de necrófagos que somem na crosta de sal", "ossos arrumados em círculo ao redor de uma carcaça", "um rastro de salmoura que leva à lagoa", "marcas de dentes grandes demais numa costela"],
      challenges: ["atravessar a salina sem romper a crosta branca", "passar entre as costelas sem acordar o que dorme nelas", "vadear a lagoa pelos bancos de sal", "subir a ossada antes que a maré encha a salina"],
      phenomena: ["costelas que rangem sem vento", "uma crosta de sal que racha sozinha à noite", "um fedor de carcaça que sobe quando alguém fala", "a lagoa que se agita sob um bando de gaivotas silenciosas"]
    },
    featured: {
      category: "investigation",
      title: "O Esterno do Colosso",
      targetName: "o fragmento cravado no esterno",
      lead: "Um pedaço do Cemitério dos Beemotes, feito de sal e da ossada de um colosso marinho, encalhou no arquipélago, e o fedor das carcaças chega até o barco. Percorra os oito setores, vença o guardião e recolha o fragmento cravado no esterno do colosso",
      condition: "Percorrer os oito setores, vencer o guardião e recolher o fragmento cravado no esterno",
      proofType: "Entregar o fragmento cravado no esterno."
    },
    categoryOffers: {
      specialHunt: {
        title: "Carniceiro da Praia",
        regionalHuntOnly: true,
        briefing: "Rastreie e derrote uma ameaça regional sorteada, com a escolta compatível com o ND da missão."
      },
      recovery: {
        title: "Dente do Colosso",
        briefing: "Recupere um dente do colosso caído na Praia das Carcaças antes de voltar ao barco.",
        targetName: "um dente do colosso"
      }
    },
    map: {
      markers: ["water", "obstacle", "difficult", "wall"],
      landmark: { name: "Esterno do colosso", effect: "A caixa torácica do colosso, branca de sal. O fragmento brilha cravado no esterno." }
    }
  },

  elemental: {
    pools: {
      locations: ["o Campo de Brasas", "a borda da Caldeira", "a Geleira de Pedra", "o Planalto dos Ventos", "a praia onde a neve encontra a lava"],
      materials: ["vidro vulcânico ainda morno", "gelo que não derrete ao sol", "pedra que estala como trovão ao toque", "cinza fina carregada pelo vento"],
      objects: ["uma lança de caçador ubaneri", "uma brasa que não apaga", "uma bússola que aponta para o elemento mais próximo", "um cântaro de água que nunca esquenta", "um tambor de couro de dracofera"],
      mementos: ["um colar de contas de quatro cores", "uma pena de fogo apagada", "uma pedra pintada com o símbolo de um clã", "uma flauta de osso afinada pelo vento"],
      clues: ["pegadas que congelam numa trilha e queimam na outra", "um círculo de pedras onde nenhum elemento entra", "marcas de garras derretidas no basalto", "neve caindo de lado contra o vento"],
      challenges: ["atravessar a borda entre a neve e a lava sem parar", "cruzar o planalto antes da próxima rajada", "descer a geleira sem soltar a morena", "passar pela fumaça sem perder o grupo"],
      phenomena: ["chuva que vira vapor antes de tocar o chão", "uma rajada que apaga e acende a mesma fogueira", "pedras que flutuam por um instante e caem", "gelo que cresce em volta de quem fica parado"]
    },
    featured: {
      category: "investigation",
      title: "Os Quatro Mundos",
      targetName: "o fragmento que prende os quatro mundos",
      lead: "Um pedaço da Grande Savana de Ubani, do tempo em que ninguém fazia as pazes com os elementais, encalhou no arquipélago, e fogo, gelo, pedra e vento brigam pela mesma praia. Percorra os oito setores, vença o guardião e recolha o fragmento que prende os quatro mundos",
      condition: "Percorrer os oito setores, vencer o guardião e recolher o fragmento que prende os quatro mundos",
      proofType: "Entregar o fragmento que prende os quatro mundos."
    },
    categoryOffers: {
      specialHunt: {
        title: "Fera da Savana Partida",
        regionalHuntOnly: true,
        briefing: "Rastreie e derrote uma ameaça regional sorteada, com a escolta compatível com o ND da missão."
      },
      recovery: {
        title: "Brasa que Não Apaga",
        briefing: "Recupere uma brasa que não apaga do Campo de Brasas antes de voltar ao barco.",
        targetName: "uma brasa que não apaga"
      }
    },
    map: {
      markers: ["lava", "wind", "obstacle", "difficult"],
      landmark: { name: "Pedestal dos quatro mundos", effect: "Uma praça redonda onde o vento, o gelo, a lava e a pedra se encontram. O fragmento flutua sobre o pedestal." }
    }
  },

  living: {
    pools: {
      locations: ["a Praia das Escamas", "a beira do respiradouro", "a Aldeia do Casco", "a Floresta de Coral", "a borda da Ferida Rubra"],
      materials: ["uma escama do tamanho de um escudo", "craca grossa da barbatana", "coral ainda vivo", "crosta de matéria vermelha"],
      objects: ["um anzol de osso dos devotos", "um sino de concha do templo do Oceano", "uma lanterna de pesca apagada", "um remo entalhado com ondas", "um amuleto de pérola do Oceano", "a rede sagrada dos devotos do Oceano"],
      mementos: ["uma rede pequena de criança", "um colar de dentes de peixe", "uma concha com uma prece riscada", "um diário de pesca molhado"],
      clues: ["escamas arrancadas por dentro", "um rastro de muco ácido", "vermes saindo da areia em fila", "redes rasgadas por pinças"],
      challenges: ["atravessar a praia entre dois espasmos", "passar pelo respiradouro antes do próximo jato", "cruzar a carne viva sem afundar", "descer a barbatana com o peixe em febre"],
      phenomena: ["o chão subindo e descendo com a respiração", "um jato d'água que cai como chuva salgada", "um tremor que faz o coral tilintar", "um calor de febre saindo das escamas"]
    },
    featured: {
      category: "investigation",
      title: "O Peixe que Engoliu a Tormenta",
      targetName: "o fragmento engolido pelo peixe",
      lead: "Um recife que respira atravessa o arquipélago, mais doente a cada maré. Percorra os oito setores, desça até onde o fragmento foi engolido e arranque-o antes que a Tormenta tome o resto do peixe",
      condition: "Percorrer os oito setores, vencer o guardião e arrancar o fragmento engolido pelo peixe",
      proofType: "Entregar o fragmento engolido pelo peixe."
    },
    categoryOffers: {
      specialHunt: {
        title: "Parasita Solto",
        regionalHuntOnly: true,
        briefing: "Rastreie e derrote uma ameaça regional sorteada, com a escolta compatível com o ND da missão."
      },
      recovery: {
        title: "A Rede dos Devotos",
        briefing: "Recupere a rede sagrada que os pescadores do Oceano lançavam do dorso do peixe e devolva-a aos que ainda resistem.",
        targetName: "a rede sagrada dos devotos do Oceano"
      }
    },
    map: {
      markers: ["difficult", "water", "obstacle", "current"],
      landmark: { name: "Fragmento engolido", effect: "Cravado na carne, cercado de crosta rubra. O chão estremece a cada pulso dele." }
    }
  },

  floating: {
    pools: {
      locations: ["uma ponte quebrada entre plataformas", "a borda de uma cachoeira que cai no vazio", "um mirante de ninhos", "uma ilhota de pedra girando devagar"],
      materials: ["penas de grifo", "pedras leves que flutuam", "cristal de nuvem condensada", "musgo que cresce no vazio"],
      objects: ["uma âncora de plataforma presa em raízes", "uma corda de ponte esticada", "um sino de vento de metal", "uma lanterna de sinalização antiga", "uma pá de escalada de ferro"],
      mementos: ["uma capa de viajante rasgada pelo vento", "uma luneta de latão sem lentes", "um chapéu preso em um galho no vazio", "uma pena de ave com um bilhete amarrado"],
      clues: ["penas grandes demais para qualquer ave", "pedras soltas que se alinham em um padrão", "marcas de garra na ponte", "um fio de água que sobe em vez de cair"],
      challenges: ["atravessar a ponte quebrada com o vento", "pular entre plataformas sem cair", "alcançar o mirante antes do vento mudar", "descer a cachoeira de volta ao barco"],
      phenomena: ["pedras menores girando em torno da ilha", "cachoeira que cai e some antes de chegar ao mar", "vento forte vindo de baixo", "nuvens que cobrem a plataforma por alguns instantes"]
    },
    featured: {
      category: "specialHunt",
      title: "O armento fora de lugar",
      targetName: "o armento de burafontes perdido nas plataformas",
      lead: "Cace o armento de burafontes que ninguém sabe como foi parar nas plataformas suspensas",
      condition: "Encurralar o armento na plataforma maior e derrotá-lo sem deixar que derrube a ponte",
      proofType: "Trazer uma presa como prova e explicar como eles chegaram ali.",
      creatureId: "armento-de-burafontes",
      landmark: { name: "Plataforma do armento", effect: "A maior plataforma do alto da ilha; a ponte que dá acesso a ela não suporta uma correria sem consequências." }
    },
    map: {
      markers: ["wind", "pit", "slope", "difficult"],
      landmark: { name: "Ponte dos ninhos", effect: "Ponte entre plataformas e referência da missão; áreas de vento forte ao redor." }
    }
  },

  storm: {
    pools: {
      locations: ["uma praia de destroços", "um pico rochoso castigado por raios", "uma enxurrada que corta a ilha ao meio", "um farol caído"],
      materials: ["pedras fulguradas", "água de chuva carregada de eletricidade", "pedaços de mastro queimados por raios", "sal endurecido pela tempestade"],
      objects: ["um para-raios de bronze torto", "um barril lacrado trazido pela enxurrada", "uma bandeira de sinal rasgada", "uma lanterna à prova de vento", "uma âncora arrancada de algum navio"],
      mementos: ["um diário de bordo de um capitão engolido pela tempestade", "um chapéu de oleado preso em um mastro", "um medalhão com um raio gravado", "um apito de marujo entalhado em osso"],
      clues: ["uma fileira de raios caindo no mesmo ponto", "marcas queimadas no formato de mãos", "um farol aceso em uma ilha sem faroleiro", "destroços de navios de várias épocas na praia"],
      challenges: ["chegar ao pico entre dois raios", "resistir ao vento na praia aberta", "atravessar a enxurrada com o equipamento", "manter o barco ancorado durante a tempestade"],
      phenomena: ["raios que caem sempre no mesmo ponto", "chuva que cai de lado", "trovões que formam palavras", "vento que muda de direção a cada minuto"]
    },
    featured: {
      category: "anomalous",
      title: "O raio que repete",
      targetName: "o ponto onde o mesmo raio cai sem parar",
      lead: "Investigue por que o mesmo raio cai a cada minuto sobre o mesmo ponto",
      condition: "Chegar ao ponto, observar o fenômeno por uma tempestade completa e descobrir o que o atrai",
      proofType: "Registrar o fenômeno e trazer uma lasca da pedra atingida."
    },
    map: {
      markers: ["wind", "wet", "water", "slope"],
      landmark: { name: "Pedra do raio", effect: "Pedra atingida pelo raio, ponto de referência da missão; o vento forte varre as áreas expostas ao redor." }
    }
  }
};

export function getArchipelagoMissionTheme(themeId) {
  return ARCHIPELAGO_MISSION_THEMES[themeId] || null;
}
