// Bases de Heróis de Arton (p. 244–251) e regras de Práxis aprovadas pelo PO em 20/12/2026.
// Efeito: key agrupa bônus iguais; value soma dentro da casa; text mostra o total em {v}; skill marca bônus de perícia.
// security soma na segurança da base; needsGuardhouse só vale com a Guarita inteira.

export const PORTES = [
  { id: "minima", name: "Mínima", cost: 1000, upkeep: 100, slots: 0 },
  { id: "modesta", name: "Modesta", cost: 3000, upkeep: 300, slots: 3 },
  { id: "basica", name: "Básica", cost: 6000, upkeep: 600, slots: 6 },
  { id: "formidavel", name: "Formidável", cost: 10000, upkeep: 1000, slots: 9 },
  { id: "grandiosa", name: "Grandiosa", cost: 15000, upkeep: 1500, slots: 12 },
  { id: "suprema", name: "Suprema", cost: 21000, upkeep: 2100, slots: 15 },
];

export const DISTRICTS = [
  { id: "guilda", name: "Distrito da Guilda" },
  { id: "comercial", name: "Distrito Comercial" },
  { id: "social", name: "Distrito Social" },
  { id: "arcano", name: "Distrito Arcano" },
  { id: "borda-viva", name: "Borda Viva" },
];

export const HOUSE_TYPES = [
  { id: "centro-de-poder", name: "Centro de Poder", effects: [{ key: "pm", value: 1, text: "+{v} PM" }] },
  { id: "empreendimento", name: "Empreendimento", effects: [{ key: "empreendimento", text: "Uma vez por intervalo entre aventuras, um morador testa Inteligência + vagas da base e ganha o resultado em tibares de ouro (o dobro se gastar a ação)" }] },
  { id: "esconderijo", name: "Esconderijo", effects: [{ key: "resistencias", value: 1, text: "+{v} em testes de resistência" }] },
  { id: "fortificacao", name: "Fortificação", security: 5, effects: [{ key: "defesa", value: 1, text: "+{v} na Defesa" }] },
  { id: "movel", name: "Móvel", effects: [{ key: "deslocamento", value: 1.5, text: "+{v} m de deslocamento" }] },
  { id: "residencia", name: "Residência", effects: [{ key: "pv", value: 3, text: "+{v} PV" }, { key: "prato-residencia", text: "Benefícios de um prato especial, uma vez por aventura" }] },
];

// Custo e CD antes do desconto de 2 na CD para o tipo que combina (match).
export const STARTS = [
  { id: "comum", name: "Casa comum", porte: "minima", price: 1000, dc: 20, pitch: "A regra do livro, em qualquer bairro. Cômodos só depois de subir para Modesta." },
  { id: "casarao", name: "Casarão abandonado", porte: "modesta", district: "borda-viva", price: 2000, dc: 18, match: "esconderijo", pitch: "Barato e vazio, mas grande: aceita cômodos um porte antes. A Suíte já cabe aqui." },
  { id: "guilda", name: "Distrito da Guilda", porte: "modesta", district: "guilda", room: "patio-de-treinamento", price: 3750, dc: 20, match: "fortificacao", pitch: "+1 no ataque com uma arma à escolha." },
  { id: "comercial", name: "Distrito Comercial", porte: "modesta", district: "comercial", room: "oficina-de-trabalho", price: 3500, dc: 20, match: "empreendimento", pitch: "+1 em um Ofício. Abre caminho para a Forjaria." },
  { id: "social", name: "Distrito Social", porte: "modesta", district: "social", room: "cozinha", price: 3250, dc: 22, match: "residencia", pitch: "Dois pratos especiais para viagem por aventura." },
  { id: "arcano", name: "Distrito Arcano", porte: "modesta", district: "arcano", room: "gabinete-mistico", price: 3500, dc: 24, match: "centro-de-poder", pitch: "+1 em Misticismo. Abre o Laboratório arcano." },
  { id: "recebida", name: "Base recebida" },
];

const skill = (key, name) => ({ key, value: 1, text: `+{v} em ${name}`, skill: name });

export const ROOMS = [
  { id: "adega", name: "Adega", page: 246, effects: [{ key: "efeito-preparados", value: 1, text: "+{v} por dado no efeito de preparados e poções ingeridos" }] },
  { id: "ala-dos-criados", name: "Ala dos criados", page: 246, minPorte: "formidavel", effects: [{ key: "pm-temporarios", text: "1d4 PM temporários por patamar no início de cada aventura" }] },
  { id: "armorial", name: "Armorial", page: 246, effects: [{ key: "proficiencia", text: "Proficiência com um item à escolha, trocável a cada aventura" }] },
  { id: "biblioteca", name: "Biblioteca", page: 246, effects: [skill("conhecimento", "Conhecimento")] },
  { id: "calabouco", name: "Calabouço", page: 246, effects: [skill("intimidacao", "Intimidação"), { key: "cd-medo", value: 1, text: "+{v} na CD de efeitos de medo" }] },
  { id: "camara-de-meditacao", name: "Câmara de meditação", page: 246, effects: [skill("vontade", "Vontade")] },
  { id: "casa-da-guarda", name: "Casa da guarda", page: 246, minPorte: "formidavel", requires: "guarita", security: 4, needsGuardhouse: true, effects: [{ key: "guardas", text: "Os guardas podem acompanhar um personagem como pelotão de infantaria veterano (parceiro capanga)" }] },
  { id: "chapelaria", name: "Chapelaria", page: 246, minPorte: "formidavel", effects: [{ key: "itens-vestidos", value: 1, text: "+{v} no limite de itens vestidos" }] },
  { id: "cozinha", name: "Cozinha", page: 246, effects: [{ key: "pratos-viagem", value: 2, text: "{v} pratos especiais para viagem por aventura" }] },
  { id: "domo-protetor", name: "Domo protetor", page: 246, requires: "gabinete-mistico", security: 2, effects: [{ key: "domo", text: "Se a base for móvel, pode entrar em ambientes inóspitos" }] },
  { id: "despensa", name: "Despensa", page: 246, effects: [{ key: "carga", value: 2, text: "+{v} espaços no limite de carga" }] },
  { id: "enfermaria", name: "Enfermaria", page: 246, effects: [skill("cura", "Cura"), { key: "estancar", value: 1, text: "+{v} em testes para estancar sangramentos e testes de morte" }] },
  { id: "estabulo", name: "Estábulo", page: 246, effects: [{ key: "parceiros-animais", text: "Cada parceiro animal ou monstro aumenta um bônus em +1 (ou a montaria ganha +3 m de deslocamento)" }] },
  { id: "estufa", name: "Estufa", page: 246, effects: [{ key: "cd-preparados", value: 1, text: "+{v} na CD de preparados e poções" }] },
  { id: "forjaria", name: "Forjaria", page: 247, requires: "oficina-de-trabalho", effects: [{ key: "dano-arma", value: 1, text: "+{v} no dano com uma arma à escolha, trocável a cada aventura" }] },
  { id: "gabinete-mistico", name: "Gabinete místico", page: 247, effects: [skill("misticismo", "Misticismo")] },
  { id: "ginasio", name: "Ginásio", page: 247, effects: [skill("atletismo", "Atletismo"), { key: "dano-desarmado", value: 1, text: "+{v} no dano desarmado e com armas naturais" }] },
  { id: "guarita", name: "Guarita", page: 247, security: 4, effects: [] },
  { id: "jardim-ornamental", name: "Jardim ornamental", page: 247, outdoor: true, effects: [skill("enganacao", "Enganação")] },
  { id: "laboratorio-arcano", name: "Laboratório arcano", page: 247, requires: "gabinete-mistico", effects: [{ key: "magia-arcana", text: "−1 PM no custo de uma magia arcana à escolha, por aventura" }] },
  { id: "lavanderia", name: "Lavanderia", page: 247, effects: [{ key: "vestuario", text: "+1 na perícia de um item de vestuário, trocável a cada aventura" }] },
  { id: "memorial", name: "Memorial", page: 247, effects: [{ key: "memorial", text: "Se um morador morrer, o próximo personagem do jogador recebe +1 em um atributo" }] },
  { id: "observatorio", name: "Observatório", page: 247, effects: [{ key: "observatorio", value: 1, text: "Treinado em Misticismo: rola dois dados em um teste de perícia, {v}× por aventura" }] },
  { id: "oficina-de-trabalho", name: "Oficina de trabalho", page: 247, effects: [{ key: "oficio", value: 1, text: "+{v} em um Ofício à escolha, trocável a cada aventura", skill: "Ofício" }] },
  { id: "oratorio", name: "Oratório", page: 248, effects: [skill("religiao", "Religião")] },
  { id: "patio-de-treinamento", name: "Pátio de treinamento", page: 248, outdoor: true, effects: [{ key: "ataque-arma", value: 1, text: "+{v} no ataque com uma arma à escolha, trocável a cada aventura" }] },
  { id: "quarto-do-capitao", name: "Quarto do capitão", page: 248, requires: "casa-da-guarda", security: 2, needsGuardhouse: true, effects: [{ key: "capitao", text: "O capitão acompanha um morador como parceiro veterano (atirador, combatente, fortão ou guardião)" }] },
  { id: "sacada", name: "Sacada", page: 248, outdoor: true, effects: [skill("diplomacia", "Diplomacia")] },
  { id: "sala-de-estar", name: "Sala de estar", page: 248, furnitureSlots: 3, note: "Aceita até três mobílias diferentes.", effects: [] },
  { id: "sala-de-guerra", name: "Sala de guerra", page: 248, effects: [skill("guerra", "Guerra"), skill("iniciativa", "Iniciativa")] },
  { id: "sala-de-jogos", name: "Sala de jogos", page: 248, effects: [skill("jogatina", "Jogatina"), { key: "pm-um-natural", text: "Recupera 1 PM ao rolar 1 natural em um teste relevante" }] },
  { id: "sala-de-mapas", name: "Sala de mapas", page: 248, effects: [{ key: "buscas", value: 2, text: "+{v} em testes de buscas" }, { key: "viagens", value: 2, text: "+{v} em perigos complexos de viagem" }] },
  { id: "sala-de-perigo", name: "Sala de perigo", page: 248, requires: "sistema-de-seguranca", effects: [{ key: "treinamento", value: 2, text: "+{v} em testes da ação treinamento" }] },
  { id: "sala-do-tesouro", name: "Sala do tesouro", page: 248, effects: [{ key: "tesouro", value: 5, text: "+{v}% nas rolagens de d% de tesouros aleatórios" }] },
  { id: "salao-de-baile", name: "Salão de baile", page: 248, effects: [skill("nobreza", "Nobreza")] },
  { id: "sauna", name: "Sauna", page: 248, minPorte: "formidavel", effects: [{ key: "sauna", text: "Rola dois dados em um teste de resistência, uma vez por aventura" }] },
  { id: "sistema-de-seguranca", name: "Sistema de segurança", page: 248, security: 4, effects: [{ key: "armadilhas", value: 2, text: "+{v} em testes de resistência contra armadilhas" }] },
  { id: "suite", name: "Suíte", page: 248, minPorte: "basica", repeatable: true, ownerSlots: 2, ownersOnly: true, effects: [{ key: "pv", value: 3, text: "+{v} PV" }, { key: "descanso", text: "Descanso confortável na base" }] },
  { id: "tabernaculo", name: "Tabernáculo", page: 248, requires: "oratorio", effects: [{ key: "magia-divina", text: "−1 PM no custo de uma magia divina à escolha, por aventura" }] },
  { id: "tablado", name: "Tablado", page: 248, effects: [skill("atuacao", "Atuação")] },
  { id: "vergel", name: "Vergel", page: 248, outdoor: true, effects: [skill("sobrevivencia", "Sobrevivência")] },
];

// rooms: "any", "common" (todos menos Suíte e Quarto do capitão), "skill" (cômodo com bônus de perícia) ou lista de ids.
// effects vale em qualquer cômodo aceito; byRoom troca o efeito conforme o cômodo.
// Cópias iguais não somam o mesmo efeito, exceto com stacks.
export const FURNITURE = [
  { id: "armadura-decorativa", name: "Armadura decorativa", page: 250, price: 2000, rooms: "any", effects: [{ key: "defesa", value: 1, text: "+{v} na Defesa" }] },
  { id: "armario-de-remedios", name: "Armário de remédios", page: 250, price: 2000, rooms: ["enfermaria", "estufa"], effects: [{ key: "pv-preparados", value: 1, text: "+{v} PV por dado em preparados e poções de cura" }] },
  { id: "banheira", name: "Banheira", page: 250, price: 300, rooms: ["suite"], effects: [{ key: "banheira", text: "Rola dois dados em um teste de Fortitude, uma vez por aventura" }] },
  { id: "bar", name: "Bar", page: 250, price: 1000, rooms: ["sala-de-estar", "salao-de-baile", "sala-de-jogos"], effects: [{ key: "pm", value: 1, text: "+{v} PM" }] },
  { id: "bau-reforcado", name: "Baú reforçado", page: 250, price: 300, rooms: ["despensa"], effects: [{ key: "carga", value: 1, text: "+{v} espaços no limite de carga" }] },
  { id: "bigorna", name: "Bigorna", page: 250, price: 500, rooms: ["oficina-de-trabalho", "forjaria"], byRoom: {
    "oficina-de-trabalho": [{ key: "oficio", value: 2, text: "+{v} em um Ofício à escolha, trocável a cada aventura" }],
    forjaria: [{ key: "dano-arma", value: 1, text: "+{v} no dano com uma arma à escolha, trocável a cada aventura" }],
  } },
  { id: "colchao-de-penas-exoticas", name: "Colchão de penas exóticas", page: 250, price: 500, rooms: ["suite"], effects: [{ key: "pv", value: 3, text: "+{v} PV" }] },
  { id: "colmeia-de-pergaminhos", name: "Colmeia de pergaminhos", page: 250, price: 2500, rooms: ["biblioteca", "gabinete-mistico"], effects: [{ key: "aprende-arcana", text: "Conjuradores arcanos aprendem uma magia de qualquer círculo que possam lançar" }] },
  { id: "criatura-empalhada", name: "Criatura empalhada", page: 250, price: 1000, priceNote: "mais a carcaça da criatura", rooms: "any", effects: [{ key: "empalhada", text: "Bônus no dano contra criaturas do mesmo tipo da empalhada, igual ao patamar dela" }] },
  { id: "engenho-automatizado", name: "Engenho automatizado", page: 250, price: 3000, rooms: ["oficina-de-trabalho"], effects: [{ key: "tempo-fabricacao", text: "Metade do tempo para fabricar na base itens não mágicos e não consumíveis" }] },
  { id: "espelho-de-corpo", name: "Espelho de corpo", page: 251, price: 2000, rooms: ["chapelaria", "suite"], byRoom: {
    chapelaria: [{ key: "itens-vestidos", value: 1, text: "+{v} no limite de itens vestidos" }],
    suite: [{ key: "carisma", value: 1, text: "+{v} em perícias baseadas em Carisma" }],
  } },
  { id: "gargula-animada", name: "Gárgula animada", page: 251, price: 10000, exterior: true, security: 2, effects: [{ key: "gargula", text: "Uma gárgula pode acompanhar o grupo como parceiro fortão e guardião veterano" }] },
  { id: "idolo-dourado", name: "Ídolo dourado", page: 251, price: 1200, rooms: "skill", choosesSkill: true, effects: [] },
  { id: "lareira", name: "Lareira", page: 251, price: 2500, rooms: ["sala-de-estar", "cozinha", "suite"], effects: [{ key: "cd-fogo", value: 1, text: "+{v} na CD de efeitos de fogo" }, { key: "reducao-fogo", value: 2, text: "Redução de fogo {v}" }] },
  { id: "lustre-de-cristal", name: "Lustre de cristal", page: 251, price: 2500, rooms: ["sala-de-estar", "salao-de-baile"], effects: [{ key: "efeito-luz", value: 1, text: "+{v} por dado em um efeito de luz, uma vez por aventura" }] },
  { id: "mapa-mundi", name: "Mapa-múndi", page: 251, price: 1500, rooms: ["sala-de-guerra", "sala-de-mapas"], byRoom: {
    "sala-de-guerra": [{ key: "guerra", value: 1, text: "+{v} em Guerra" }, { key: "iniciativa", value: 1, text: "+{v} em Iniciativa" }],
    "sala-de-mapas": [{ key: "buscas", value: 1, text: "+{v} em testes de buscas" }, { key: "viagens", value: 1, text: "+{v} em perigos complexos de viagem" }],
  } },
  { id: "mesa-de-reunioes", name: "Mesa de reuniões", page: 251, price: 2000, rooms: ["sala-de-guerra", "sala-de-estar"], effects: [{ key: "troca-iniciativa", text: "No início do combate, os moradores podem trocar entre si os valores de iniciativa" }] },
  { id: "obra-de-arte", name: "Obra de arte", page: 251, price: 2000, rooms: "any", stacks: true, effects: [{ key: "cura-pm", value: 1, text: "Recupera PM igual a {v} × patamar, uma vez por aventura" }] },
  { id: "planetario", name: "Planetário", page: 251, price: 1500, rooms: ["observatorio"], effects: [{ key: "observatorio", value: 1, text: "Treinado em Misticismo: rola dois dados em um teste de perícia, {v}× por aventura" }] },
  { id: "prataria", name: "Prataria", page: 251, price: 2000, rooms: ["cozinha"], effects: [{ key: "pratos-viagem", value: 1, text: "{v} pratos especiais para viagem por aventura" }] },
  { id: "prateleiras-reforcadas", name: "Prateleiras reforçadas", page: 251, price: 2000, rooms: ["biblioteca"], effects: [{ key: "pericia-treinada", text: "Uma perícia treinada" }] },
  { id: "quadro-de-diagramas", name: "Quadro de diagramas", page: 251, price: 3000, rooms: ["oficina-de-trabalho"], effects: [{ key: "custo-fabricacao", text: "Fabricar itens mundanos na base custa 1/4 do preço, e consertar custa 1/8" }] },
  { id: "reliquia-abencoada", name: "Relíquia abençoada", page: 251, price: 2500, rooms: ["oratorio", "sala-de-estar"], byRoom: {
    oratorio: [{ key: "aprende-divina", text: "Conjuradores divinos aprendem uma magia de qualquer círculo que possam lançar" }],
    "sala-de-estar": [{ key: "resistencias", value: 1, text: "+{v} em testes de resistência" }],
  } },
  { id: "retratos", name: "Retratos", page: 251, price: 1750, rooms: "common", effects: [{ key: "ajudar", value: 5, text: "+{v} em testes para ajudar outros moradores" }] },
  { id: "roleta-ahleniense", name: "Roleta ahleniense", page: 251, price: 2000, rooms: ["sala-de-jogos"], effects: [{ key: "roleta", text: "Rola novamente um teste de perícia, uma vez por aventura" }] },
];
