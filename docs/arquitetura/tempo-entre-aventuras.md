# Tempo entre aventuras

[Índice da arquitetura](../../ARCHITECTURE.md)

Ferramenta rápida da tela inicial (`#quickDowntime` / `#downtimeDialog`), carregada por import dinâmico a partir de `src/downtime/downtimeDialog.js`.

- **Módulos em `src/downtime/`:**
  - `downtimeRules.js`: regras puras de Treinamento (LB p. 277–278), Busca (CD, Tabela 6-6 e Tabela 6-7, LB p. 278–279), Trabalho/Sustento (LB p. 122), Fabricação (consumíveis, itens comuns e superiores, LB p. 122 e 167), Ruína (Tabela 3-1, LB p. 140), formatação em T$/TC e resumos.
  - `craftCatalog.js`: catálogo de itens fabricáveis derivados de `BASE_PRICES` e `weapons.json`.
  - `downtimeQuest.js`: rolagem de recompensas e castigos da busca com ganchos de NPCs e rumores de `PRAXIS_AREAS` (sem segredos) e integração com `treasureBatch`. Com objetivo (`goal`), a primeira recompensa é o que o personagem queria (LB p. 279) e as outras são sorteadas. Em `information`, ela é um rumor do assunto escolhido: pista com 2 sucessos, revelação com 3.
  - `src/praxis/praxisRumors.js`: 39 rumores de 13 NPCs e as cinco tramas que os ligam. `truth` e `note` são só do mestre: aparecem recolhidos, pedem a senha do mestre e não entram no resumo copiado.
  - `src/praxis/masterPassword.js`: confere a senha pelo resumo SHA-256. É só uma trava de tela, porque os textos estão no código do site. A senha não fica no repositório: os testes a recebem em `QA_MASTER_PASSWORD`.
  - Os boatos de `PRAXIS_AREAS` continuam valendo para a recompensa sorteada "Informação".
  - `downtimeDialog.js`: modal em etapas com faixa fixa (`.downtime-strip`), rolagem sob demanda de tesouros via `renderSummary` (`treasureDialog.js`) e cópia do resumo.
- **Sem memória:** nenhum estado do Tempo entre aventuras vai para `localStorage` ou código de sessão. O botão "Voltar ao início" mantém apenas nível, ação e opções da ação em memória, limpando 3ª perícia, sucessos, rolagens e resultado.
- **Testes e QA:** `npm run test:downtime` e `npm run qa:downtime`.

---
