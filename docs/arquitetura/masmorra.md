# Masmorra (andares 1–10)

[Índice da arquitetura](../../ARCHITECTURE.md)

## Exploração estendida (`extendedExplorationState.js`, `extendedExplorationRenderer.js`)

Controla o fluxo dos andares 1 a 10. Em vez de exibir um grafo pré-gerado, cada andar funciona como um teste estendido: o grupo escolhe ações de perícia, o mestre informa o resultado, sucessos aproximam a saída e falhas geram consequências pela tabela d100.

**Estado principal:**

```javascript
{
  floor,
  successes,
  failures,
  usedApproachIds,
  log,
  currentScene,
  finalEncounter,
  pendingEffects,
  status
}
```

**Características do fluxo:**
- Ações são independentes no formato `Perícia: Ação`; depois de usadas no andar, ficam bloqueadas até mudança/reset do andar.
- A CD vem da regra do andar, com modificadores de ação e efeitos pendentes.
- Falhas geram eventos d100: encontro, obstáculo, tesouro, anomalia, presságio ou vantagem.
- Presságios, vantagens, eventos e anomalias podem alterar sucessos/falhas, criar modificadores de próximo teste ou alterar posicionamento na próxima cena.
- Cenas relevantes podem abrir modal com ficha de encontro, mapa tático, legenda e ações de resolução.
- Ao completar sucessos dos andares 1 a 9, o app sorteia encontro final do tier. O andar 10 usa a sala fixa da Aranha Matriarca.
- Após resolver a Matriarca, a etapa 1-10 entra em estado `completed`.
