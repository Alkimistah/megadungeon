import { DISTRICTS, FURNITURE, HOUSE_TYPES, PORTES, ROOMS, STARTS } from "./houseData.js";

const PORTE_MAP = new Map(PORTES.map((p, index) => [p.id, { ...p, index }]));
const DISTRICT_MAP = new Map(DISTRICTS.map((d) => [d.id, d]));
const TYPE_MAP = new Map(HOUSE_TYPES.map((t) => [t.id, t]));
const START_MAP = new Map(STARTS.map((s) => [s.id, s]));
const ROOM_MAP = new Map(ROOMS.map((r) => [r.id, r]));
const FURNITURE_MAP = new Map(FURNITURE.map((f) => [f.id, f]));

const MAX_NAME_LENGTH = 40;
const MAX_SECURITY = 20;
const GARG_BY_PORTE = {
  minima: 0,
  modesta: 0,
  basica: 0,
  formidavel: 1,
  grandiosa: 2,
  suprema: 3,
};

export function normalizeName(name) {
  return String(name ?? "").trim().replace(/\s+/g, " ");
}

export function nameKey(name) {
  return normalizeName(name).toLocaleLowerCase("pt-BR");
}

function formatValue(value) {
  return String(value).replace(".", ",");
}

function formatEffectText(template, value) {
  if (value == null) return template;
  return template.replace("{v}", formatValue(value));
}

function getStart(startId) {
  const start = START_MAP.get(startId);
  if (!start) throw new RangeError("Início de base desconhecido.");
  return start;
}

function getPorte(porteId) {
  const porte = PORTE_MAP.get(porteId);
  if (!porte) throw new RangeError("Porte de base desconhecido.");
  return porte;
}

function getDistrict(districtId) {
  const district = DISTRICT_MAP.get(districtId);
  if (!district) throw new RangeError("Bairro desconhecido.");
  return district;
}

function getType(typeId) {
  const type = TYPE_MAP.get(typeId);
  if (!type) throw new RangeError("Tipo de base desconhecido.");
  return type;
}

function getRoom(roomId) {
  const room = ROOM_MAP.get(roomId);
  if (!room) throw new RangeError("Cômodo desconhecido.");
  return room;
}

function getFurniture(itemId) {
  const item = FURNITURE_MAP.get(itemId);
  if (!item) throw new RangeError("Mobília desconhecida.");
  return item;
}

function getRoomInstance(house, roomInstanceId) {
  const room = house.rooms.find((r) => r.id === roomInstanceId);
  if (!room) throw new RangeError("Cômodo não encontrado na casa.");
  return room;
}

function cleanResidentList(names) {
  if (!Array.isArray(names)) throw new RangeError("A lista de moradores é inválida.");
  const seen = new Set();
  const result = [];
  for (const raw of names) {
    const clean = normalizeName(raw);
    if (!clean) continue;
    if (clean.length > MAX_NAME_LENGTH) {
      throw new RangeError("O nome do morador pode ter no máximo 40 caracteres.");
    }
    const key = nameKey(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
  }
  return result;
}

export function furnitureFitsRoom(furnDef, roomDef) {
  if (furnDef.exterior) return false;
  if (furnDef.rooms === "any") return true;
  if (furnDef.rooms === "common") {
    return roomDef.id !== "suite" && roomDef.id !== "quarto-do-capitao";
  }
  if (furnDef.rooms === "skill") {
    return roomDef.effects.some((e) => Boolean(e.skill));
  }
  if (Array.isArray(furnDef.rooms)) {
    return furnDef.rooms.includes(roomDef.id);
  }
  return false;
}

function furnitureEffectsForRoom(furnDef, roomDef, skillKey) {
  if (furnDef.choosesSkill) {
    const matching = roomDef.effects.find((e) => e.skill && e.key === skillKey);
    if (!matching) return [];
    return [{ key: matching.key, value: 1, text: matching.text }];
  }
  return furnDef.byRoom?.[roomDef.id] ?? furnDef.effects ?? [];
}

function resolveSkillChoice(furnDef, roomDef, skill) {
  if (!furnDef.choosesSkill) return null;
  const skillEffects = roomDef.effects.filter((e) => Boolean(e.skill));
  if (skill != null) {
    const match = skillEffects.find((e) => e.key === skill);
    if (!match) throw new RangeError("Perícia inválida para este cômodo.");
    return match.key;
  }
  if (skillEffects.length === 1) return skillEffects[0].key;
  throw new RangeError("Escolha qual perícia a mobília vai melhorar.");
}

export function allowedTypes(startId, district) {
  const start = getStart(startId);
  const effectiveDistrict = start.district ?? district ?? null;
  if (effectiveDistrict !== null) getDistrict(effectiveDistrict);

  return HOUSE_TYPES.filter((type) => {
    if (type.id === "movel") {
      return startId === "comum" || startId === "recebida";
    }
    if (effectiveDistrict === null) return false;
    if (type.id === "centro-de-poder") {
      return effectiveDistrict === "arcano";
    }
    return true;
  }).map((t) => t.id);
}

export function startCost(startId, typeId) {
  const start = getStart(startId);
  getType(typeId);
  if (startId === "recebida") return null;
  const discount = start.match === typeId ? 2 : 0;
  return {
    price: start.price,
    dc: start.dc - discount,
    failPrice: 1000,
  };
}

export function createHouse(
  { start, name, district = null, type, residents = [], porte, rooms = [] },
  makeId,
) {
  if (typeof makeId !== "function") throw new RangeError("Gerador de ID inválido.");
  const startDef = getStart(start);
  getType(type);

  const cleanName = normalizeName(name);
  if (!cleanName) throw new RangeError("Informe o nome da casa.");
  if (cleanName.length > MAX_NAME_LENGTH) {
    throw new RangeError("O nome da casa pode ter no máximo 40 caracteres.");
  }

  const effectiveDistrict = startDef.district ?? (type === "movel" ? null : district);
  const allowed = allowedTypes(start, effectiveDistrict);
  if (!allowed.includes(type)) {
    throw new RangeError("Tipo de base não permitido para este início ou bairro.");
  }

  const finalDistrict = type === "movel" ? null : effectiveDistrict;
  const finalPorte = start === "recebida" ? getPorte(porte).id : startDef.porte;
  const porteDef = getPorte(finalPorte);

  let initialRooms = [];
  if (start === "recebida") {
    if (!Array.isArray(rooms)) throw new RangeError("Lista de cômodos inválida.");
    if (rooms.length > porteDef.slots) {
      throw new RangeError("Quantidade de cômodos maior que as vagas do porte.");
    }
    const seen = new Set();
    initialRooms = rooms.map((roomId) => {
      const roomDef = getRoom(roomId);
      if (!roomDef.repeatable && seen.has(roomId)) {
        throw new RangeError(`O cômodo ${roomDef.name} não pode ser repetido.`);
      }
      seen.add(roomId);
      return {
        id: makeId(),
        room: roomId,
        owners: [],
        damaged: false,
        furniture: [],
      };
    });
  } else if (startDef.room) {
    initialRooms = [
      {
        id: makeId(),
        room: startDef.room,
        owners: [],
        damaged: false,
        furniture: [],
      },
    ];
  }

  return {
    id: makeId(),
    name: cleanName,
    start,
    district: finalDistrict,
    type,
    porte: finalPorte,
    residents: cleanResidentList(residents),
    rooms: initialRooms,
    stored: [],
    gargoyles: 0,
    lastUpkeep: null,
  };
}

export function freeSlots(house) {
  return getPorte(house.porte).slots - house.rooms.length;
}

export function buildCost(house) {
  return {
    price: 1000,
    dc: 20 + getPorte(house.porte).slots,
  };
}

export function roomOptions(house) {
  const hasFree = freeSlots(house) > 0;
  const builtIds = new Set(house.rooms.map((r) => r.room));
  const currentPorteIndex = getPorte(house.porte).index;
  const isCasarao = house.start === "casarao";

  const options = ROOMS.map((room) => {
    const baseReqIndex = room.minPorte ? getPorte(room.minPorte).index : 0;
    const effectiveReqIndex =
      isCasarao && baseReqIndex > 0 ? baseReqIndex - 1 : baseReqIndex;

    let reason = null;
    if (!hasFree) {
      reason = "Sem vaga livre";
    } else if (!room.repeatable && builtIds.has(room.id)) {
      reason = "Já construído";
    } else if (currentPorteIndex < effectiveReqIndex) {
      reason = `Pede porte ${PORTES[effectiveReqIndex].name}`;
    } else if (room.requires && !builtIds.has(room.requires)) {
      reason = `Pede ${getRoom(room.requires).name}`;
    }

    const available = reason === null;
    const early = available && isCasarao && currentPorteIndex < baseReqIndex;
    return { room, available, reason, early };
  });

  return options.sort((a, b) => {
    if (a.available !== b.available) return a.available ? -1 : 1;
    return a.room.name.localeCompare(b.room.name, "pt-BR");
  });
}

export function upgradeCost(house) {
  const current = getPorte(house.porte);
  const next = PORTES[current.index + 1];
  if (!next) return null;
  return {
    porte: next.id,
    price: next.cost - current.cost,
    dc: 20 + next.slots,
  };
}

export function reformCost(house) {
  const current = getPorte(house.porte);
  return {
    price: current.cost / 2,
    dc: 20 + house.rooms.length,
  };
}

export function addRoom(house, roomId, makeId) {
  if (typeof makeId !== "function") throw new RangeError("Gerador de ID inválido.");
  getRoom(roomId);
  const opt = roomOptions(house).find((o) => o.room.id === roomId);
  if (!opt.available) throw new RangeError(opt.reason);

  return {
    ...house,
    rooms: [
      ...house.rooms,
      {
        id: makeId(),
        room: roomId,
        owners: [],
        damaged: false,
        furniture: [],
      },
    ],
  };
}

export function removeRoom(house, roomInstanceId) {
  const room = getRoomInstance(house, roomInstanceId);
  const returned = room.furniture.map((f) => ({ ...f }));
  return {
    ...house,
    rooms: house.rooms.filter((r) => r.id !== roomInstanceId),
    stored: [...house.stored, ...returned],
  };
}

export function upgradeHouse(house) {
  const next = upgradeCost(house);
  if (!next) throw new RangeError("A base já está no porte máximo.");
  return {
    ...house,
    porte: next.porte,
  };
}

export function reformHouse(house, typeId, district = house.district) {
  getType(typeId);
  if (typeId === "movel") {
    if (house.district !== null) {
      throw new RangeError("Base com bairro não pode ser reformada para Móvel.");
    }
    return { ...house, type: "movel", district: null };
  }

  if (district == null) {
    throw new RangeError("Escolha um bairro para reformar a base.");
  }
  getDistrict(district);
  if (typeId === "centro-de-poder" && district !== "arcano") {
    throw new RangeError("Centro de Poder só é permitido no Distrito Arcano.");
  }

  return {
    ...house,
    type: typeId,
    district,
  };
}

export function setResidents(house, names) {
  const cleanResidents = cleanResidentList(names);
  const canonicalByKey = new Map(cleanResidents.map((n) => [nameKey(n), n]));

  return {
    ...house,
    residents: cleanResidents,
    rooms: house.rooms.map((room) => ({
      ...room,
      owners: room.owners
        .map((owner) => canonicalByKey.get(nameKey(owner)))
        .filter(Boolean),
    })),
  };
}

export function setOwners(house, roomInstanceId, names) {
  const room = getRoomInstance(house, roomInstanceId);
  const roomDef = getRoom(room.room);
  const maxOwners = roomDef.ownerSlots ?? 1;
  const residentByKey = new Map(house.residents.map((n) => [nameKey(n), n]));

  if (!Array.isArray(names)) throw new RangeError("A lista de donos é inválida.");
  const seen = new Set();
  const nextOwners = [];
  for (const raw of names) {
    const clean = normalizeName(raw);
    if (!clean) continue;
    const key = nameKey(clean);
    if (seen.has(key)) continue;
    const resident = residentByKey.get(key);
    if (!resident) {
      throw new RangeError("Só moradores da casa podem ser donos de um cômodo.");
    }
    seen.add(key);
    nextOwners.push(resident);
  }

  if (nextOwners.length > maxOwners) {
    throw new RangeError(`Este cômodo aceita no máximo ${maxOwners} dono(s).`);
  }

  if (roomDef.id === "suite") {
    const otherSuiteOwners = new Set(
      house.rooms
        .filter((r) => r.id !== roomInstanceId && r.room === "suite")
        .flatMap((r) => r.owners.map(nameKey)),
    );
    for (const owner of nextOwners) {
      if (otherSuiteOwners.has(nameKey(owner))) {
        throw new RangeError("Cada morador pode ser dono de no máximo uma Suíte por casa.");
      }
    }
  }

  return {
    ...house,
    rooms: house.rooms.map((r) =>
      r.id === roomInstanceId ? { ...r, owners: nextOwners } : r,
    ),
  };
}

export function furnitureOptions(house, roomInstanceId) {
  const room = getRoomInstance(house, roomInstanceId);
  const roomDef = getRoom(room.room);
  const maxSlots = roomDef.furnitureSlots ?? 1;
  if (room.furniture.length >= maxSlots) return [];

  const installedIds = new Set(room.furniture.map((f) => f.item));
  const skills = roomDef.effects
    .filter((e) => Boolean(e.skill))
    .map((e) => ({ key: e.key, name: e.skill }));

  return FURNITURE.filter(
    (item) => furnitureFitsRoom(item, roomDef) && !installedIds.has(item.id),
  )
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))
    .map((item) => ({
      item,
      skills: item.choosesSkill ? skills : [],
    }));
}

export function installFurniture(house, roomInstanceId, { item, skill = null }, makeId) {
  if (typeof makeId !== "function") throw new RangeError("Gerador de ID inválido.");
  const room = getRoomInstance(house, roomInstanceId);
  const roomDef = getRoom(room.room);
  const furnDef = getFurniture(item);

  if (furnDef.exterior) {
    throw new RangeError("Gárgula animada fica no exterior e não ocupa cômodo.");
  }
  const maxSlots = roomDef.furnitureSlots ?? 1;
  if (room.furniture.length >= maxSlots) {
    throw new RangeError("Este cômodo já atingiu o limite de mobílias.");
  }
  if (!furnitureFitsRoom(furnDef, roomDef)) {
    throw new RangeError("Esta mobília não serve neste cômodo.");
  }
  if (room.furniture.some((f) => f.item === item)) {
    throw new RangeError("Este cômodo já possui essa mobília.");
  }

  const finalSkill = resolveSkillChoice(furnDef, roomDef, skill);

  return {
    ...house,
    rooms: house.rooms.map((r) =>
      r.id === roomInstanceId
        ? {
            ...r,
            furniture: [...r.furniture, { id: makeId(), item, skill: finalSkill }],
          }
        : r,
    ),
  };
}

export function moveFurniture(house, itemId, targetRoomInstanceId, skill = null) {
  let foundItem = null;
  let sourceRoomId = null;

  const storedItem = house.stored.find((f) => f.id === itemId);
  if (storedItem) {
    foundItem = storedItem;
  } else {
    for (const room of house.rooms) {
      const match = room.furniture.find((f) => f.id === itemId);
      if (match) {
        foundItem = match;
        sourceRoomId = room.id;
        break;
      }
    }
  }

  if (!foundItem) throw new RangeError("Mobília não encontrada.");

  if (targetRoomInstanceId === null) {
    if (sourceRoomId === null) return house;
    return {
      ...house,
      rooms: house.rooms.map((r) =>
        r.id === sourceRoomId
          ? { ...r, furniture: r.furniture.filter((f) => f.id !== itemId) }
          : r,
      ),
      stored: [...house.stored, { ...foundItem, skill: null }],
    };
  }

  if (sourceRoomId === targetRoomInstanceId) return house;

  const targetRoom = getRoomInstance(house, targetRoomInstanceId);
  const targetRoomDef = getRoom(targetRoom.room);
  const furnDef = getFurniture(foundItem.item);

  const maxSlots = targetRoomDef.furnitureSlots ?? 1;
  if (targetRoom.furniture.length >= maxSlots) {
    throw new RangeError("O cômodo de destino já atingiu o limite de mobílias.");
  }
  if (!furnitureFitsRoom(furnDef, targetRoomDef)) {
    throw new RangeError("Esta mobília não serve no cômodo de destino.");
  }
  if (targetRoom.furniture.some((f) => f.item === foundItem.item)) {
    throw new RangeError("O cômodo de destino já possui essa mobília.");
  }

  const hasValidExistingSkill =
    foundItem.skill != null &&
    targetRoomDef.effects.some((e) => Boolean(e.skill) && e.key === foundItem.skill);
  const requestedSkill =
    skill != null ? skill : hasValidExistingSkill ? foundItem.skill : null;
  const nextSkill = resolveSkillChoice(furnDef, targetRoomDef, requestedSkill);
  const movedItem = { ...foundItem, skill: nextSkill };

  return {
    ...house,
    stored:
      sourceRoomId === null
        ? house.stored.filter((f) => f.id !== itemId)
        : house.stored,
    rooms: house.rooms.map((r) => {
      if (r.id === sourceRoomId) {
        return { ...r, furniture: r.furniture.filter((f) => f.id !== itemId) };
      }
      if (r.id === targetRoomInstanceId) {
        return { ...r, furniture: [...r.furniture, movedItem] };
      }
      return r;
    }),
  };
}

export function removeFurniture(house, itemId) {
  const inStored = house.stored.some((f) => f.id === itemId);
  const inRooms = house.rooms.some((r) => r.furniture.some((f) => f.id === itemId));
  if (!inStored && !inRooms) throw new RangeError("Mobília não encontrada.");

  return {
    ...house,
    stored: inStored ? house.stored.filter((f) => f.id !== itemId) : house.stored,
    rooms: house.rooms.map((r) => ({
      ...r,
      furniture: r.furniture.filter((f) => f.id !== itemId),
    })),
  };
}

export function maxGargoyles(house) {
  getPorte(house.porte);
  return GARG_BY_PORTE[house.porte];
}

export function setGargoyles(house, count) {
  if (!Number.isInteger(count) || count < 0 || count > maxGargoyles(house)) {
    throw new RangeError("Quantidade de gárgulas inválida para este porte.");
  }
  return {
    ...house,
    gargoyles: count,
  };
}

export function payUpkeep(house) {
  return {
    ...house,
    lastUpkeep: "paid",
  };
}

export function skipUpkeep(house, roomInstanceId) {
  const intactRooms = house.rooms.filter((r) => !r.damaged);
  if (roomInstanceId === null) {
    if (intactRooms.length > 0) {
      throw new RangeError("Escolha um cômodo inteiro para ser danificado.");
    }
    return {
      ...house,
      lastUpkeep: "unpaid",
    };
  }

  const room = getRoomInstance(house, roomInstanceId);
  if (room.damaged) {
    throw new RangeError("Este cômodo já está danificado.");
  }

  return {
    ...house,
    lastUpkeep: "unpaid",
    rooms: house.rooms.map((r) =>
      r.id === roomInstanceId ? { ...r, damaged: true } : r,
    ),
  };
}

export function repairRoom(house, roomInstanceId) {
  const room = getRoomInstance(house, roomInstanceId);
  if (!room.damaged) {
    throw new RangeError("Este cômodo não está danificado.");
  }
  return {
    ...house,
    rooms: house.rooms.map((r) =>
      r.id === roomInstanceId ? { ...r, damaged: false } : r,
    ),
  };
}

export function security(house) {
  const typeDef = getType(house.type);
  const hasIntactGuardhouse = house.rooms.some(
    (r) => r.room === "guarita" && !r.damaged,
  );

  let total = typeDef.security ?? 0;
  for (const room of house.rooms) {
    if (room.damaged) continue;
    const roomDef = getRoom(room.room);
    if (!roomDef.security) continue;
    if (roomDef.needsGuardhouse && !hasIntactGuardhouse) continue;
    total += roomDef.security;
  }

  total += (house.gargoyles ?? 0) * 2;
  return Math.min(MAX_SECURITY, total);
}

function aggregateEffects(effects) {
  const byKey = new Map();
  for (const eff of effects) {
    const existing = byKey.get(eff.key);
    if (!existing) {
      byKey.set(eff.key, {
        key: eff.key,
        text: eff.text,
        value: eff.value ?? null,
      });
    } else if (eff.value != null) {
      existing.value = (existing.value ?? 0) + eff.value;
    }
  }
  return [...byKey.values()].map((entry) => ({
    key: entry.key,
    value: entry.value,
    text: formatEffectText(entry.text, entry.value),
  }));
}

export function roomBenefits(house, roomInstanceId) {
  const room = getRoomInstance(house, roomInstanceId);
  if (room.damaged) return [];

  const roomDef = getRoom(room.room);
  const effects = [...roomDef.effects];

  for (const furnItem of room.furniture) {
    const furnDef = getFurniture(furnItem.item);
    effects.push(...furnitureEffectsForRoom(furnDef, roomDef, furnItem.skill));
  }

  return aggregateEffects(effects).map((e) => e.text);
}

export function residentBenefits(houses, name) {
  const targetKey = nameKey(name);
  if (!targetKey) return [];

  const bestByKey = new Map();

  for (const house of houses) {
    const isResident = house.residents.some((r) => nameKey(r) === targetKey);
    if (!isResident) continue;

    const houseEffects = [...(getType(house.type).effects ?? [])];
    if (house.gargoyles > 0) houseEffects.push(...getFurniture("gargula-animada").effects);
    const seenFurnEffects = new Set();

    for (const room of house.rooms) {
      if (room.damaged) continue;
      const roomDef = getRoom(room.room);
      if (roomDef.ownersOnly) {
        const isOwner = room.owners.some((o) => nameKey(o) === targetKey);
        if (!isOwner) continue;
      }

      houseEffects.push(...roomDef.effects);

      for (const furnItem of room.furniture) {
        const furnDef = getFurniture(furnItem.item);
        const furnEffects = furnitureEffectsForRoom(furnDef, roomDef, furnItem.skill);
        for (const eff of furnEffects) {
          const dedupKey = `${furnItem.item}::${eff.key}`;
          if (!furnDef.stacks && seenFurnEffects.has(dedupKey)) continue;
          seenFurnEffects.add(dedupKey);
          houseEffects.push(eff);
        }
      }
    }

    for (const agg of aggregateEffects(houseEffects)) {
      const current = bestByKey.get(agg.key);
      if (!current) {
        bestByKey.set(agg.key, { ...agg, houseId: house.id });
      } else if (agg.value != null && (current.value == null || agg.value > current.value)) {
        bestByKey.set(agg.key, { ...agg, houseId: house.id });
      }
    }
  }

  return [...bestByKey.values()].sort((a, b) => a.text.localeCompare(b.text, "pt-BR"));
}
