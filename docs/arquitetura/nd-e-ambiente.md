# Nível de Desafio, ambiente e criação de ameaças

[Índice da arquitetura](../../ARCHITECTURE.md)

## Nível de Desafio (`challenge.js`)

Calcula o ND de cada nó combinando três componentes:

```
ND total = ND base do encontro + modificador de clima + modificador de terreno
```

- **ND base**: definido por faixa de andar e tipo de sala no perfil (ex: andares 11-12, sala normal → ND 1).
- **Clima e terreno**: adicionam ND conforme tabelas de peso no perfil. Múltiplas características se somam.
- Resultado clampado entre 0.25 e 8 (configurável por perfil).

## Criação e Modificação de Ameaças (`threatCreationRules.js`)

Modela as regras do PDF de criação e modificação de ameaças como dados e helpers puros. O módulo contém:
- Papéis mecânicos (`solo`, `minion`/`lacaio`, `special`/`especial`) com metadados de ícone, descrição e uso em encontro.
- Patamares de ND e recomendação de quantidade de habilidades por patamar.
- Parâmetros de combate por papel e ND: ataque, dano médio, Defesa, resistências forte/média/fraca, PV e CD de habilidade.
- Helpers para inferir o papel de uma ficha, ler a CD por ND e planejar a mudança de ND de uma criatura existente (`createModificationPlan`).

O módulo não altera o mapa nem escolhe monstros automaticamente; ele fornece a camada de regras para criação de encontros e variantes quando outro módulo precisar compor ameaças.

## Ambiente (`environment.js`)

Gera clima e terreno proceduralmente para cada nó.

**Clima** — seleciona 0-3 variações de:
- Temperatura (frio intenso, quente, abafado...)
- Precipitação (chuva leve, tempestade, neve...)
- Vento (rajadas, vendaval...)
- Névoa (névoa leve, espessa...)

Regras de incompatibilidade: vento forte cancela névoa.

**Terreno** — seleciona tipo primário (floresta, pântano, aquático, colinas, planícies) e 1-3 características únicas (ex: vegetação densa, terreno movediço, penhascos).

Pesos de seleção são definidos por `environmentRules` no perfil do andar.

---
