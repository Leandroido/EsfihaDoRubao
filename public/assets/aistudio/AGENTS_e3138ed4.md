# AGENTS.md — Guia Oficial de Engenharia e Operação

Este documento consolida as diretrizes oficiais de arquitetura, qualidade de código, tipagem, testes, documentação e segurança do projeto **EsfihaDoRubão** (React + TypeScript + Vite + Firebase). Ele serve como referência única tanto para o **Google AI Studio** quanto para agentes locais (**Google Antigravity**).

---

## 1. Stack e Restrições de Ambiente

- **Stack principal:** React 19, TypeScript (`strict`), Vite, Tailwind CSS (`@import "tailwindcss";` em `src/index.css`) e Firebase (Auth + Firestore).
- **Porta e iFrame:** O servidor de desenvolvimento roda na porta `3000` (`npm run dev`). Evitar `window.alert`, `window.confirm` nativo e `window.open` em fluxos críticos (preferir modais e componentes próprios da UI).
- **Estilização e Impressão (`@media print`):**
  - Usar exclusivamente classes utilitárias do **Tailwind CSS** para a interface.
  - Exceção controlada apenas em `src/index.css` para regras `@media print` destinadas à impressão térmica/cupom (58mm/80mm) via `window.print()`, ocultando navegação/botões e exibindo apenas a comanda formatada para PC e Celular.
  - Não criar arquivos CSS separados por componente nem utilizar estilos inline desnecessários.
- **Variáveis de ambiente e segredos:**
  - Variáveis expostas ao cliente Vite devem usar o prefixo `VITE_`.
  - Documentar nomes de variáveis em `.env.example` sem valores secretos reais.
  - Nunca hardcodar chaves privadas ou tokens no código-fonte.
  - Validar ausência de vazamentos com `npm run check:secrets`.
- **Proibição de Hardcoding:** É estritamente proibido deixar e-mails, UIDs, chaves, URLs de ambiente ou configurações de negócio hardcoded no código-fonte ou nas regras de segurança. Todo dado dinâmico ou de permissão deve residir no Firestore ou em variáveis `VITE_*`.

---

## 2. Arquitetura e Separação de Responsabilidades (SRP)

Manter arquivos curtos, previsíveis e fáceis de entender em segundos por uma única pessoa:

- `src/components/`: Apenas interface visual (UI), modais, formulários de pedido/catálogo, layout de comanda (`ReceiptPrintView`) e eventos simples, sem chamadas diretas ao banco ou APIs externas.
- `src/pages/`: Composição das telas principais (Novo Pedido, Fila/Histórico de Pedidos, Catálogo de Produtos/Taxas) conectadas aos hooks de negócio.
- `src/hooks/`: Lógica de estado, efeitos colaterais, filtros de pedidos, montagem do carrinho, persistência temporária em segundo plano e regras de tela extraídas dos componentes.
- `src/context/`: Provedores globais de contexto React (ex.: autenticação em `AuthContext.tsx`).
- `src/services/`: Comunicação externa isolada da UI (Firebase Auth/Firestore para pedidos, catálogo de esfihas/bebidas e taxas de entrega).
- `src/types/`: Interfaces, contratos e tipos TypeScript centralizados (`Order`, `OrderItem`, `Product`, `DeliveryZone`, `PaymentMethod`).
- `src/utils/`: Funções puras de domínio (cálculos financeiros em centavos, soma de subtotais + taxa de entrega, cálculo de troco, formatação de comanda/endereço e validações).
- `src/test/` e `tests/`: Configuração global de testes (`src/test/setup.ts`) e suítes organizadas por domínio (`tests/utils`, `tests/ui`, `tests/security`), além de testes co-localizados (`*.test.ts` / `*.test.tsx`).

---

## 3. Clean Code Pragmático, Limites de Tamanho e Anti-Overengineering

- **Limites Estritos de Tamanho por Camada (SRP):**
  - Componentes e Páginas (`src/components/`, `src/pages/`): **máximo de 150 linhas**.
  - Hooks (`src/hooks/`): **máximo de 120 linhas**.
  - Services e Utils (`src/services/`, `src/utils/`): **máximo de 100 linhas** por arquivo.
- **Fatiamento Obrigatório:** Nunca criar arquivos monolíticos nem misturar JSX, estado e chamadas externas. Ao atingir os limites acima, extrair imediatamente tipos (`src/types/`), chamadas externas (`src/services/`), regras de estado (`src/hooks/`), cálculos puros (`src/utils/`) ou subcomponentes (`src/components/`).
- **Nomes Autoexplicativos:** Usar nomes claros e consistentes que revelem a intenção sem exigir leitura da implementação. Evitar abreviações obscuras.
- **Fluxo Linear (Early Return):** Validar erros, permissões e estados vazios no início das funções para evitar blocos `if/else` aninhados.
- **Anti-Overengineering:**
  - Não criar abstrações genéricas, fábricas ou camadas para cenários hipotéticos (como integrações externas não solicitadas).
  - Preferir soluções simples em TypeScript puro e recursos nativos do React/Browser (`window.print()`) antes de adicionar novas dependências.
  - Só instalar pacotes npm quando estritamente necessário, mantendo compatibilidade de peer dependencies.
- **Preservação de Comportamento:** Refatorações devem manter 100% das funcionalidades existentes intactas e sem regressões.
- **UI Limpa e Responsiva (Mobile-First):** A interface deve operar com fluidez tanto em desktop (caixa) quanto em dispositivos móveis (celular do atendente), sem logs técnicos ou indicadores de debug na tela.

---

## 4. Tipagem TypeScript Estrita

- **Proibido `any`:** Nunca utilizar `any`. Definir `interface` ou `type` explícitos para props, estados complexos e payloads do Firestore (ou `unknown` com narrowing seguro).
- **Organização:** Manter todos os `import` no topo do arquivo e usar apenas estruturas/enums padrão do TypeScript ou literal unions tipadas (ex.: `type PaymentMethod = 'pix' | 'dinheiro' | 'cartao_credito' | 'cartao_debito'`).
- **Padrões de Domínio (EsfihaDoRubão):**
  - Valores monetários (preço unitário, subtotal, taxa de entrega, total e troco) são sempre manipulados como inteiros em centavos (`*Cents`) para evitar imprecisões de ponto flutuante.
  - Snapshots de pedido: Ao registrar um pedido, gravar o nome e o `unitPriceCents` do produto no momento da venda dentro do item do pedido para evitar que alterações futuras no catálogo alterem pedidos antigos.
  - Datas de operação seguem o padrão ISO `YYYY-MM-DD` (com timestamps precisos para ordenação da fila do dia).
- **Verificação:** Todo código deve passar sem erros em `npm run lint` (`tsc --noEmit`).

---

## 5. Padrão de Testes Automatizados (Vitest + React Testing Library)

- **Ferramentas exclusivas:** **Vitest**, **React Testing Library** (`@testing-library/react`, incluindo `renderHook` para hooks) e **user-event** (`@testing-library/user-event`).
- **Cobertura Obrigatória na Extração:** Para cada novo arquivo criado ou extraído em `src/utils/`, `src/services/` ou `src/hooks/`, criar imediatamente um arquivo de teste correspondente (`NomeDoArquivo.test.ts` ou `.test.tsx`).
- **Localização:** Manter arquivos de teste próximos ao código testado (`NomeDoArquivo.test.ts` ou `.test.tsx` em `src/`) ou nas pastas equivalentes em `tests/` (ambos cobertos por `vite.config.ts`).
- **Prioridade de Cobertura:**
  1. Funções puras (`src/utils/` — cálculos de pedido, troco, subtotais e validações).
  2. Regras de negócio e estado (`src/hooks/` e `src/services/`).
  3. Fluxos principais da UI (lançamento de pedido, cadastro de produto, seleção de pagamento/entrega e disparo de impressão).
- **Mocks:** Sempre mockar chamadas externas (Firebase Auth/Firestore e `window.print`) com `vi.mock` ou `vi.fn()`.
- **Foco em comportamento:** Não testar detalhes internos de implementação, estado privado ou classes/estilos CSS.
- **Isolamento:** Garantir limpeza de DOM e storages (`sessionStorage`/`localStorage`) entre testes (via `src/test/setup.ts`).
- **Metas Pragmáticas de Cobertura (`npm run test:coverage`):**
  - `src/utils/`: mínimo de **90%** de linhas/branches.
  - `src/hooks/` e `src/services/`: mínimo de **75%** de linhas/branches.
  - `src/components/` e `src/pages/`: mínimo de **60%** em componentes com lógica/formulários.
  - Para auditar e preencher lacunas de cobertura de forma iterativa e controlada, utilizar a skill `.agents/skills/cobrir-testes/SKILL.md`.

---

## 6. Documentação (JSDoc e README.md)

### Regras de JSDoc
- Documentar com **JSDoc em português**, de forma concisa e objetiva:
  - Componentes principais, páginas e modais (`src/components/`, `src/pages/`).
  - Custom hooks (`src/hooks/`).
  - Serviços e funções de integração (`src/services/`).
  - Funções puras e validadores de domínio (`src/utils/`).
  - Contratos e tipos centrais que exijam contexto de regra de negócio (`src/types/`).
- Descrever **o quê** e **por quê** (intenção, regras como snapshot de preço, cálculo de troco ou layout de impressão térmica), evitando comentários óbvios linha a linha.

### Regras do `README.md`
- Manter o `README.md` na raiz sempre sincronizado sempre que houver mudança estrutural, novos scripts, variáveis de ambiente ou regras de negócio relevantes, preservando as seções:
  1. **Visão Geral**
  2. **Como Rodar e Testar** (comandos e variáveis `.env` esperadas sem segredos)
  3. **Arquitetura e Pastas**
  4. **Fluxo Principal de Dados** (Catálogo -> Lançamento de Pedido -> Firestore -> Impressão)
  5. **Pontos de Atenção** (regras críticas de domínio, impressão térmica e segurança)

### Regras do `MAPA_TECNICO.md` e `MANUAL_USUARIO.md`
- Sempre que uma nova funcionalidade, tela ou alteração de fluxo de dados for concluída:
  - Atualizar `MAPA_TECNICO.md` vinculando a funcionalidade aos arquivos correspondentes (`Página -> Hook -> Service -> Util -> Coleção`).
  - Atualizar `MANUAL_USUARIO.md` em linguagem simples caso o fluxo de uso na interface tenha mudado (incluindo dicas de configuração de margem/papel na impressão pelo PC e Celular).
- Em tarefas de investigação ou manutenção, consultar primeiro o `MAPA_TECNICO.md` para localizar os arquivos-alvo sem varrer o repositório inteiro.

---

## 7. Segurança, Firebase e Persistência

- **Banco e Regras:** Respeitar rigorosamente o schema em `firebase-blueprint.json` e as validações de `firestore.rules` (autenticação obrigatória, `email_verified == true` ou autorização explícita da loja, validação de tipos e whitelist de campos com `hasOnly`).
- **Validação Defensiva:** Validar entradas no cliente e nas regras de segurança (ex.: impedir pedidos sem itens, quantidades `<= 0` ou valores negativos); nunca enfraquecer regras de acesso para contornar erros.
- **Proibição de Hardcoding em Regras e Código:** É estritamente proibido deixar e-mails, UIDs, chaves, URLs de ambiente ou configurações de negócio hardcoded no código-fonte ou nas regras de segurança. Todo dado dinâmico ou de permissão deve residir no Firestore ou em variáveis `VITE_*`.
