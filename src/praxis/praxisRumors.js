// Rumores dos NPCs de Práxis, aprovados pelo PO em 23/12/2026. Só a busca do Tempo entre aventuras os usa.
// `text` é lido na mesa. `truth` e `note` são só do mestre e não entram no resumo copiado.
import { PRAXIS_AREAS } from "./praxisCity.js";

const VERDADE = "Verdade";
const MEIA = "Meia-verdade";
const rumor = (teller, text, truth, note) => ({ teller, text, truth, note });

/** Duas pistas e uma revelação por NPC. `placeId` aponta para um local de `PRAXIS_AREAS`. */
export const NPC_RUMORS = [
  {
    id: "ignatius", name: "Ignatius Pyra", placeId: "salao-de-registro",
    clues: [
      rumor("Um Vigia novato", "Chamei o próximo da fila e ele já estava no livro. Nome, companhia, tudo. A tinta ainda brilhava, e o senhor Ignatius estava com as duas mãos na xícara.", VERDADE,
        "Os nomes surgem sozinhos. Leva ao Templo dos Registros, que também tem nomes de quem não chegou."),
      rumor("Uma faxineira do Salão", "Ele tem chá, mas não tem cama. Tem casaco, mas não tem casa. São trinta livros naquela estante, e só um ele tranca.", VERDADE,
        "O livro trancado tem o nome dele. Leva ao livro mais antigo do Salão.")
    ],
    revelation: rumor("Uma escriba de Tanna-Toh", "Copiei a primeira página do primeiro livro. Pyra, Ignatius. Entrada registrada. Saída em branco. Perguntei se era engano, e ele disse que nunca comete enganos.", VERDADE,
      "Leva a uma pergunta para Ignatius: de que lado do arco ele trabalha?")
  },
  {
    id: "heitor", name: "Heitor Granbel", placeId: "pavilhao-das-companhias",
    clues: [
      rumor("Uma recruta do Pavilhão", "Ele me perguntou se eu largaria uma amiga lá embaixo para voltar com vida. Eu disse que não. Foi aí que anotou meu nome.", VERDADE,
        "Ele procura quem não abandone ninguém. Leva ao caderninho."),
      rumor("O zelador do Pavilhão", "Sala nove. Quem paga o aluguel é ele mesmo. Lá dentro só tem um casaco de mulher e uma flor seca.", VERDADE,
        "O casaco é da irmã. Leva ao Rubro Andar, onde há a mesma flor.")
    ],
    revelation: rumor("Uma veterana aposentada", "Lívia Granbel. A melhor batedora que esta cidade já viu. O irmão diz aos novatos que quer vê-los ricos. Ele quer é vê-los no nonagésimo quinto.", VERDADE,
      "Leva a Benamar.")
  },
  {
    id: "ramira", name: "Ramira", placeId: "arena-de-simulacao",
    clues: [
      rumor("Um aventureiro enfaixado", "Errei o golpe, e a ilusão gritou um nome. Não era o meu. Quem inventa uma ilusão que chama por outra pessoa?", VERDADE,
        "O nome está no Arquivo das Expedições Perdidas."),
      rumor("Um funcionário da Arena", "Toda noite, com tudo apagado, ela assiste à mesma luta. O velho da armadura amassada perde sempre. Ela fica até o fim.", VERDADE,
        "Ele foi parceiro dela. Leva à Arena depois de fechada.")
    ],
    revelation: rumor("A própria Ramira", "Eu não invento nada. Eu guardo. Cada luta daqui aconteceu, e alguém perdeu para que vocês pudessem treinar.", VERDADE,
      "Ela não diz de onde tira as lutas: de cristais. Leva a Kurobe.")
  },
  {
    id: "zegion", name: "Zegion", placeId: "quartel-dos-vigias",
    clues: [
      rumor("Um Vigia de folga", "O comandante nunca atrasa um relatório. O daquela noite no Bairro das Escamas levou três dias. E só dizia 'ordem cumprida'.", MEIA,
        "O relatório existe, mas é a única mentira que ele já escreveu. Leva ao Bairro das Escamas."),
      rumor("Uma vendedora de sopa do bairro", "Mandaram fechar o beco com pedra, e já. Tinha uma menina presa lá dentro. O grandão de casca preta segurou a parede nas costas até ela sair.", VERDADE,
        "A ordem era fechar o beco na hora, e ele escolheu salvar a menina. Leva a ela e à família.")
    ],
    revelation: rumor("Soles, em voz baixa", "A ordem dizia para fechar e não esperar ninguém. Zegion leu, dobrou o papel e esperou. Desde então, ele abre cada carta como quem espera a cobrança.", VERDADE,
      "Ninguém cobrou até hoje, e isso o preocupa mais. Leva a Gabirão, que sabe de tudo e guarda segredo por gratidão.")
  },
  {
    id: "soles", name: "Soles", placeId: "quartel-dos-vigias",
    clues: [
      rumor("Um copista bêbado nas Múltiplas Trishas", "Eu conheço letra. A da missão no quadro e a da multa que os Vigias me deram são da mesma mão. E olha que uma estava seca, e a outra ainda molhada.", VERDADE,
        "Soles aparece naquela noite para perguntar quem mais ouviu."),
      rumor("Uma mensageira", "Já vi Soles segurar uma carta lacrada contra a vela. Leu, fechou os olhos e entregou como se nada fosse.", VERDADE,
        "Leva a uma conversa com ele, se o grupo tiver algo para trocar.")
    ],
    revelation: rumor("O próprio Soles, saindo da sombra", "Segui as cartas até a origem. Todas começam numa mesa vazia, com a cadeira ainda quente. Se descobrirem quem senta ali, me contem primeiro.", VERDADE,
      "A trama para aqui de propósito. Leva ao Salão de Registro.")
  },
  {
    id: "xiona", name: "Xiona", placeId: "salao-da-ascensao",
    clues: [
      rumor("Um acólito de Valkaria", "As marcas dela acenderam no meio da oração. Ninguém tinha provocado. Pouco depois, um grupo voltou pelo arco aos gritos.", VERDADE,
        "As marcas reagem à masmorra."),
      rumor("Um pedreiro", "Ela me pediu para medir o espaço vazio da entrada. Depois ficou de pé na frente dele. Cabia certinho.", VERDADE,
        "Ela quer ser a primeira a alcançar o fundo. Leva a um juramento no salão.")
    ],
    revelation: rumor("Xiona, depois de um duelo", "Não é raiva. Quando algo se vira lá embaixo, minha pele sabe antes de mim. Se um dia eu desembainhar a espada aqui dentro, corram.", VERDADE,
      "Leva a Gabirão, que conhece outros que sentem o mesmo.")
  },
  {
    id: "kurobe", name: "Kurobe", placeId: "forja-de-magisteel",
    clues: [
      rumor("Uma aprendiz da Forja", "Ofereceram um cristal vermelho ao mestre. Ele encostou no ouvido, ficou branco e chamou a pedra pelo nome.", VERDADE,
        "Leva ao quartel, para onde vão os cristais vermelhos apreendidos."),
      rumor("Um carvoeiro", "É a mesma espada há anos. Ele chega no último golpe, para, escuta e joga tudo de volta no fogo.", VERDADE,
        "Ele espera ouvir uma voz no metal. Leva à bancada que ele mantém coberta.")
    ],
    revelation: rumor("O próprio Kurobe, sem parar de martelar", "O nome dele era Téo. Desceu para me trazer um cristal melhor. Trouxeram o cristal.", VERDADE,
      "Ele aceitaria quase tudo em troca daquela pedra.")
  },
  {
    id: "geraldo", name: "Geraldo Myorumairu", placeId: "casa-de-leiloes",
    clues: [
      rumor("Um carregador da Casa de Leilões", "Carreguei o mesmo espelho três vezes este ano. Na última, não foi para a casa do comprador. Foi para o Salão, de madrugada.", VERDADE,
        "O lote voltou para a masmorra."),
      rumor("Um comerciante falido", "Ofereci um mapa dos andares fundos a outro comprador. No dia seguinte, ninguém me vendia nem pão.", VERDADE,
        "Geraldo quer todos esses mapas. Leva a uma proposta dele.")
    ],
    revelation: rumor("Geraldo, sem sorrir", "Um cliente paga o dobro para eu devolver certas peças lá para baixo. Nunca vi o rosto dele. E olhem que eu vejo o rosto de todo mundo.", MEIA,
      "Ele tentou descobrir quem é e desistiu por medo. Leva ao próximo lote.")
  },
  {
    id: "trisha", name: "Trisha", placeId: "multiplas-trishas",
    clues: [
      rumor("Um freguês antigo", "Eu contava onze. Hoje conto doze, e todas juram que sempre foram doze.", VERDADE,
        "Uma irmã entrou na masmorra e duas voltaram."),
      rumor("Uma florista", "Elas compram onze flores por dia. A décima segunda usa sempre a mesma, e a flor nunca murcha.", VERDADE,
        "Leva aos druidas do Santuário, que podem reconhecer a flor.")
    ],
    revelation: rumor("Uma das Trishas, depois de fechar", "Quando a gente chegou aqui, eram menos canecas na prateleira. Eu contei. Só não me peçam para dizer qual de nós chegou depois.", MEIA,
      "Ela sabe qual voltou primeiro, mas não se isso faz dela a verdadeira. Leva a Gabirão.")
  },
  {
    id: "goburin", name: "Goburin", placeId: "veu-da-nevoa",
    clues: [
      rumor("Um carregador na fila do Mercado", "Dormi três noites no Véu da Névoa e sonhei com uma porta redonda. Na quarta, o goblin me ofereceu desconto se eu contasse o sonho devagar, para ele anotar.", VERDADE,
        "É a porta redonda dos mapas interrompidos do Arquivo."),
      rumor("Um cobrador", "O goblin atrasa tudo o que deve ao Myorumairu. Menos quando a casa enche de hóspede novo. Aí ele paga adiantado.", VERDADE,
        "Cada sonho novo rende dinheiro. Leva a quem compra as anotações.")
    ],
    revelation: rumor("Goburin, falando depressa", "Vendo sonho, sim, e daí? O chifrudo do instituto paga por página. Só parei de dormir aqui quando comecei a sonhar também.", VERDADE,
      "Leva a Vel Drako.")
  },
  {
    id: "benamar", name: "Benamar Rubrion", placeId: "rubro-andar",
    clues: [
      rumor("Uma camareira do Rubro Andar", "Tem um quarto que eu arrumo toda semana e ninguém usa. São cinco camas. O patrão só me pediu uma coisa: nunca trocar a flor da terceira.", VERDADE,
        "É o quarto da companhia dele. Leva a Heitor, que guarda a mesma flor."),
      rumor("Um garçom", "Perguntaram a ele do nonagésimo quinto, e a taça quebrou na mão. Ele continuou servindo com a outra.", VERDADE,
        "Leva às companhias antigas nos brasões da parede.")
    ],
    revelation: rumor("Um arquivista, sem levantar os olhos", "Essa companhia desceu com seis. O registro de volta tem uma assinatura só. Veja: Rubrion.", VERDADE,
      "Benamar nunca contou isso a Heitor. O grupo decide se conta.")
  },
  {
    id: "vel-drako", name: "Vel Drako", placeId: "instituto-arcano",
    clues: [
      rumor("Uma aluna do instituto", "Ele nos acompanha até a porta toda noite. Até a porta. Nunca vi um pé dele na calçada.", VERDADE,
        "Ele não pode sair."),
      rumor("Um entregador", "Cada um conta de um jeito. Que é castigo, que é aposta, que ele mesmo traçou o círculo. Perguntei qual era a certa, e ele aplaudiu.", "Sem resposta de propósito",
        "Nenhuma versão é confirmada.")
    ],
    revelation: rumor("O próprio Vel Drako, encantado", "Ontem fiz uma pergunta à masmorra. Hoje um grupo voltou com a resposta arranhada num escudo. Eu não posso ir até lá. Vocês podem levar a segunda.", VERDADE,
      "A masmorra responde. Leva a um pedido dele para a próxima descida.")
  },
  {
    id: "gabirao", name: "Gabirão", placeId: "bairro-das-escamas",
    clues: [
      rumor("Uma criança do Bairro das Escamas", "Minha mãe diz que nasceu num corredor. Não perto de um corredor. Num corredor.", VERDADE,
        "Parte dos vizinhos nasceu na masmorra."),
      rumor("Um barbeiro trog", "Gabirão conta três histórias de onde nasceu, e em nenhuma tem mãe.", VERDADE,
        "Leva a ele, longe da plateia.")
    ],
    revelation: rumor("Gabirão, baixinho pela primeira vez", "Atravessei o arco uma vez, de pulseira e tudo. Ela não acendeu. Acho que não acende para quem está voltando para casa.", MEIA,
      "É o medo dele, sem prova. Leva a Trisha e a Xiona.")
  }
];

/** Tramas que cruzam os segredos. Cada NPC está em uma só. */
export const RUMOR_THREADS = [
  { id: "companhia", name: "A companhia que não voltou", npcs: ["heitor", "benamar"] },
  { id: "letra", name: "A letra sem dono", npcs: ["soles", "zegion", "ignatius"] },
  { id: "vozes", name: "As vozes nos cristais", npcs: ["kurobe", "ramira", "geraldo"] },
  { id: "nascidos", name: "Os que nasceram lá dentro", npcs: ["gabirao", "trisha", "xiona"] },
  { id: "sonho", name: "O mesmo sonho", npcs: ["goburin", "vel-drako"] }
];

const PLACES = new Map(PRAXIS_AREAS.flatMap(area => area.places).map(place => [place.id, place.name]));
const byId = id => NPC_RUMORS.find(npc => npc.id === id);

/** Assuntos da busca, na ordem da lista: primeiro as tramas, depois os NPCs. */
export const RUMOR_SUBJECTS = [
  ...RUMOR_THREADS.map(({ id, name }) => ({ id: `trama:${id}`, name, kind: "trama" })),
  ...NPC_RUMORS.map(({ id, name }) => ({ id: `npc:${id}`, name, kind: "npc" }))
];

export function subjectName(subjectId) {
  const subject = RUMOR_SUBJECTS.find(({ id }) => id === subjectId);
  if (!subject) throw new RangeError(`Assunto de rumor desconhecido: ${subjectId}`);
  return subject.name;
}

/** NPCs de quem se sorteia o rumor: o próprio NPC, ou todos os da trama. */
function subjectNpcs(subjectId) {
  subjectName(subjectId);
  const [kind, id] = subjectId.split(":");
  return kind === "npc" ? [byId(id)] : RUMOR_THREADS.find(thread => thread.id === id).npcs.map(byId);
}

/** NPCs que podem ficar de olho em quem pergunta: todos os da trama do assunto. */
export function subjectWatchers(subjectId) {
  const ids = subjectNpcs(subjectId).map(npc => npc.id);
  return RUMOR_THREADS.find(thread => thread.npcs.includes(ids[0])).npcs.map(byId)
    .map(npc => ({ name: npc.name, place: PLACES.get(npc.placeId) }));
}

/** Todos os rumores do assunto na profundidade pedida: "clue" (pista) ou "revelation" (revelação). */
export function subjectRumors(subjectId, depth) {
  return subjectNpcs(subjectId).flatMap(npc =>
    (depth === "revelation" ? [npc.revelation] : npc.clues).map(entry => ({ ...entry, npc: npc.name })));
}
