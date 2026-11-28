// Trolls variantes (Livro Básico p. 309) e dragões do gelo (adaptação das fichas das p. 310 e 311).
// Não usam regionalVariantOf: entram no sorteio automático geral, conforme a ecologia de cada ficha.

const trollVariants = {
  ghillanin: {
    name: "Ghillanin",
    description: "Estes trolls subterrâneos têm a pele cinzenta, com textura de rocha. São muito usados pelos finntroll; vastas hordas deles atacaram o reino anão de Doherimm durante o Chamado às Armas.",
    stats: { defense: 25 },
    abilities: [{ name: "Sensibilidade a Luz", timing: null, text: "Quando exposto à luz do sol ou similar, o ghillanin fica ofuscado e sua cura acelerada não funciona." }]
  },
  glacioll: {
    name: "Glacioll",
    description: "Estes trolls do gelo são habitantes das Uivantes e outros lugares frios. De cor azulada, não apenas são imunes a frio, como também absorvem sua energia, ficando maiores! Um glacioll atingido por um ataque ou magia de frio se fortalece, em vez de sofrer dano.",
    defensesText: base => `imunidade a frio, vulnerabilidade a fogo, ${base}`,
    abilities: [
      { name: "Absorver Frio", timing: null, text: "Quando sofre dano de frio, o glacioll em vez disso recebe uma quantidade de PV temporários igual ao dano que sofreria. Para cada 10 PV temporários recebidos desta forma, o troll glacioll recebe +1 em testes de ataque e rolagens de dano até o fim da cena." },
      { name: "Vulnerabilidade a Fogo", timing: null, text: "O glacioll sofre +50% de dano de fogo." }
    ]
  },
  vrakoll: {
    name: "Vrakoll",
    description: "Estes trolls aquáticos são encontrados em água doce ou salgada. Podem respirar e se mover livremente debaixo d'água, mas têm dificuldade para lutar em terra firme.",
    speedText: base => `${base}, natação 9m`,
    abilities: [{ name: "Aquático", timing: null, text: "O vrakoll possui deslocamento de natação 9m e pode respirar debaixo d'água. Entretanto, sofre −2 em testes de ataque em terra firme." }]
  }
};

const dragonVariants = {
  "dragao-filhote": { id: "dragao-filhote-do-gelo", page: "310", name: "Dragão Filhote do Gelo", description: "Um filhote de escamas azul-claras, com o hálito branco de geada. O sopro congela o ar e trava os músculos de quem o respira." },
  "dragao-jovem": { id: "dragao-jovem-do-gelo", page: "311", name: "Dragão Jovem do Gelo", description: "Um jovem dragão de escamas azul-claras e crina de cristais de gelo. Seu sopro cobre o chão de geada e deixa os adversários lentos." }
};

function withVariant(base, id, name, description, adaptation, patch) {
  return { ...base, id, name, description: [description, adaptation], ...patch };
}

function getTrollVariant(base) {
  if (base.id !== "troll") return [];
  return Object.entries(trollVariants).map(([id, v]) => withVariant(
    base, id, v.name, v.description, "Variante do Troll, do Livro Básico (p. 309).",
    {
      stats: {
        ...base.stats,
        ...v.stats,
        ...(v.defensesText ? { defensesText: v.defensesText(base.stats.defensesText) } : {}),
        ...(v.speedText ? { speedText: v.speedText(base.stats.speedText) } : {})
      },
      abilities: [...base.abilities, ...v.abilities]
    }
  ));
}

function getDragonVariant(base) {
  const v = dragonVariants[base.id];
  if (!v) return [];
  const swapDefenses = text => text
    .replace("imunidade a fogo", "imunidade a frio")
    .replace("vulnerabilidade a frio", "vulnerabilidade a fogo");
  const swapBreath = text => text
    .replace("dano de fogo e ficam em chamas (Ref CD", "dano de frio (Ref CD")
    .replace("reduz o dano à metade e evita a condição). Recarga", "reduz o dano à metade e evita a lentidão). Quem falha no teste fica lento por 1d4 rodadas. Recarga");
  return [withVariant(base, v.id, v.name, v.description, `Adaptação do ${base.name}, do Livro Básico (p. ${v.page}). O livro não traz esta ficha; o sopro de frio e a lentidão seguem o Kallyanach Morte Glacial, de Ameaças de Arton.`, {
    stats: { ...base.stats, defensesText: swapDefenses(base.stats.defensesText) },
    abilities: base.abilities.map(a => a.name === "Sopro" ? { ...a, text: swapBreath(a.text) } : a)
  })];
}

export function getIceVariants(base) {
  return [...getTrollVariant(base), ...getDragonVariant(base)];
}
