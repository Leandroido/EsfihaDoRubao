# AGENTS.md — Guia Oficial de Engenharia e Operação

Este documento consolida as diretrizes oficiais de arquitetura, qualidade de código, tipagem, testes, documentação e segurança do projeto **Esfiha do Rubão** (React + TypeScript + Vite + Firebase). Ele serve como referência única tanto para o **Google AI Studio** quanto para agentes locais (**Google Antigravity**).

---

## 1. Stack e Restrições de Ambiente

- **Stack principal:** React 19, TypeScript (`strict`), Vite, Tailwind CSS (`@import "tailwindcss";` em `src/index.css`) e Firebase (Auth + Firestore).
- **Porta e iFrame:** O servidor de desenvolvimento roda na porta `3000` (`npm run dev`). Evitar `window.alert`, `window.confirm` nativo e `window.open` em fluxos críticos (preferir modais e componentes próprios da UI).
- **Estilização:** Usar exclusivamente classes utilitárias do **Tailwind CSS**. Não criar arquivos CSS separados por componente nem utilizar estilos inline desnecessários. Paleta oficial da marca: vermelho tijolo `#B73116`, dourado `#FFDE00`, off-white `#FAF9F6`.
- **Variáveis de ambiente e segredos:**
  - Variáveis expostas ao cliente Vite devem usar o prefixo `VITE_` (ex.: `VITE_DEFAULT_ADMIN_EMAIL` e as variáveis `VITE_FIREBASE_*` para uso local fora do AI Studio).
  - No Google AI Studio, o Firebase é carregado de `firebase-applet-config.json`.
  - Documentar nomes de variáveis em `.env.example` sem valores secretos reais.
  - Nunca hardcodar chaves privadas, e-mails de administrador ou tokens no código-fonte.
  - Validar ausência de vazamentos com `npm run check:secrets`.
- **Full-Stack (quando aplicável):** Caso rotas de backend (`/api/*`) sejam necessárias, usar `server.ts` com Express e `vite.middlewares` em desenvolvimento (`"dev": "tsx server.ts"`), nunca montando Express dentro de `vite.config.ts`.

---

## 2. Arquitetura e Separação de Responsabilidades (SRP)

Manter arquivos curtos, previsíveis e fáceis de entender em segundos por uma única pessoa:

- `src/components/`: Apenas interface visual (UI), modais, comanda térmica (`ReceiptPrintView`) e eventos simples, sem chamadas diretas ao banco ou APIs externas.
- `src/pages/`: Composição das telas principais conectadas aos hooks de negócio e controle de fluxo de seção (`NewOrderPage`, `OrdersQueuePage`, `CatalogPage`, `ReportsPage`, `SettingsPage`, `LoginPage`, `UnauthorizedPage`).
- `src/hooks/`: Lógica de estado, efeitos colaterais, filtros, múltiplas abas em `localStorage` (`useOrderTabs`), impressão (`usePrintOrder`) e regras de tela extraídas dos componentes.
- `src/context/`: Provedores globais de contexto React (`AuthContext.tsx`).
- `src/services/`: Comunicação externa isolada da UI (Firebase Auth/Firestore, busca de endereço, backup `.json`, logs de erro e storage).
- `src/types/`: Interfaces, contratos e tipos TypeScript centralizados (`auth.ts`, `backup.ts`, `catalog.ts`, `customer.ts`, `order.ts`, `report.ts`, `settings.ts`).
- `src/utils/`: Funções puras de domínio (cálculos em centavos, conversões de unidades, custos de receitas/combos, lookup de clientes/bairros, resumo WhatsApp, mappers, backup e validações).
- `src/test/` e `tests/`: Configuração global de testes (`src/test/setup.ts`) e suítes organizadas por domínio (`tests/ui`, `tests/security`), além de testes co-localizados (`*.test.ts`).

---

## 3. Clean Code Pragmático, Limites de Tamanho e Anti-Overengineering

- **Limites Estritos de Tamanho por Camada (SRP) (`wc -l` incluindo JSDoc):**
  - Componentes e Páginas (`src/components/`, `src/pages/`): **máximo de 150 linhas**.
  - Hooks (`src/hooks/`): **máximo de 120 linhas**.
  - Services e Utils (`src/services/`, `src/utils/`): **máximo de 100 linhas** por arquivo.
  - **Isentos de teto:** `src/types/`, `src/test/` e arquivos de teste (`*.test.ts`, `*.test.tsx`).
- **Refatoração em Lotes:** Quando houver necessidade de refatorar arquivos existentes acima do limite, utilizar a skill `.agents/skills/refatorar-clean-code/SKILL.md`, executando **1 lote de até 10 arquivos por turno/resposta** (agrupados por módulo/camada coesa e escrevendo **1 arquivo por vez**, priorizando os arquivos mais recentes ou mais extensos) e sempre **parando ao concluir o lote** com um resumo e o prompt do próximo lote (sem acionar `cobrir-testes` no mesmo lote).
- **Fatiamento Obrigatório:** Nunca criar arquivos monolíticos nem misturar JSX, estado e chamadas externas. Ao atingir os limites acima, extrair imediatamente tipos (`src/types/`), chamadas externas (`src/services/`), regras de estado (`src/hooks/`), cálculos/mappers puros (`src/utils/`) ou subcomponentes (`src/components/`).
- **Nomes Autoexplicativos:** Usar nomes claros e consistentes que revelem a intenção sem exigir leitura da implementação. Evitar abreviações obscuras.
- **Fluxo Linear (Early Return):** Validar erros, permissões e estados vazios no início das funções para evitar blocos `if/else` aninhados.
- **Anti-Overengineering:**
  - Não criar abstrações genéricas, fábricas ou camadas para cenários hipotéticos.
  - Preferir soluções simples em TypeScript puro e recursos nativos do React antes de adicionar novas dependências.
  - Só instalar pacotes npm quando estritamente necessário, mantendo compatibilidade de peer dependencies.
- **Preservação de Comportamento:** Refatorações devem manter 100% das funcionalidades existentes intactas e sem regressões.
- **UI Limpa:** Não inserir logs técnicos, telemetria ou indicadores de debug na interface do usuário final (exceto telas administrativas explicitamente previstas no projeto).

---

## 4. Tipagem TypeScript Estrita

- **Proibido `any`:** Nunca utilizar `any`. Definir `interface` ou `type` explícitos para props, estados complexos, payloads e respostas de API (ou `unknown` com narrowing seguro).
- **Organização:** Manter todos os `import` no topo do arquivo e usar apenas estruturas/enums padrão do TypeScript ou literal unions tipadas.
- **Padrões de Domínio:**
  - Valores monetários são sempre manipulados como inteiros em centavos (`*Cents`) para evitar imprecisões de ponto flutuante.
  - Datas de negócio seguem o padrão ISO `YYYY-MM-DD`.
  - Clientes são indexados pelos dígitos do telefone (`phoneKey`, 8–15 dígitos). Em vendas **a prazo**, o nome já cadastrado é preservado e só pode ser editado em **Cadastros > Clientes**.
- **Verificação:** Todo código deve passar sem erros em `npm run lint` (`tsc --noEmit`).

---

## 5. Padrão de Testes Automatizados (Vitest + React Testing Library)

- **Ferramentas exclusivas:** **Vitest**, **React Testing Library** (`@testing-library/react`) e **user-event** (`@testing-library/user-event`).
- **Pirâmide Enxuta (Evitar Pulverização):**
  1. **Testes Unitários Puros (`src/utils/*.test.ts` e `src/services/*.test.ts`):** Testam regras de negócio, cálculos em centavos, mappers e chamadas mockadas do Firebase sem DOM (`jsdom`). Sempre criar testes aqui quando extrair lógica pura ou serviços.
  2. **Testes de Fluxo de Tela (`tests/ui/*.test.tsx`):** Testam a **página inteira** (`NewOrderPage`, `OrdersQueuePage`, `CatalogPage`, `ReportsPage`, `SettingsPage`) simulando o comportamento real do usuário (carregamento, digitação, atalhos de teclado, cliques, modais e envio). **Não criar** novos arquivos de teste isolados para subcomponentes visuais ou hooks de tela quando o fluxo já puder ser validado na página.
- **Fronteira Estrita de Mock:**
  - Em testes de UI (`*.test.tsx`), mockar **somente** `src/services/*` e APIs do navegador (`window.print`).
  - É **proibido** mockar `src/hooks/*`, `src/utils/*` ou subcomponentes de `src/components/*` dentro de testes de página — deixe os hooks e componentes reais rodarem juntos.
- **Foco em Comportamento:**
  - Buscar elementos como o usuário vê (`getByRole`, `getByLabelText`, `getByText`).
  - Não testar detalhes internos de implementação, estado privado, classes CSS ou textos puramente estáticos.
  - Nunca alterar código de produção (`src/`) apenas para fazer um teste passar.
- **Isolamento:** Garantir limpeza de DOM e storages (`sessionStorage`/`localStorage`) entre testes (via `src/test/setup.ts`).
- **Metas Pragmáticas de Cobertura (`npm run test:coverage`):**
  - `src/utils/`: mínimo de **90%** de linhas/branches.
  - `src/hooks/` e `src/services/`: mínimo de **75%** de linhas/branches (cobertos indiretamente pelos testes de página ou diretamente quando houver lógica complexa).
  - `src/components/` e `src/pages/`: mínimo de **60%** nos fluxos principais com formulários e regras condicionais.
  - Para auditar e preencher lacunas de cobertura de forma iterativa em tarefas dedicadas a testes, utilizar a skill `.agents/skills/cobrir-testes/SKILL.md` (atuando apenas em arquivos `*.test.*`, sem refatorar código de produção durante os ciclos).

---

## 6. Documentação (JSDoc e README.md)

### Regras de JSDoc
- Documentar com **JSDoc em português**, de forma concisa e objetiva:
  - Componentes principais, páginas e modais (`src/components/`, `src/pages/`).
  - Custom hooks (`src/hooks/`).
  - Serviços e funções de integração (`src/services/`).
  - Funções puras e validadores de domínio (`src/utils/`).
  - Contratos e tipos centrais que exijam contexto de regra de negócio (`src/types/`).
- Descrever **o quê** e **por quê** (intenção, regras como snapshot de preços, congelamento de nome em vendas a prazo, conversão de unidades ou persistência de rascunhos em `localStorage`), evitando comentários óbvios linha a linha.

### Regras do `README.md`
- Manter o `README.md` na raiz sincronizado sempre que houver mudança estrutural, novos scripts, variáveis de ambiente ou regras de negócio relevantes, preservando as seções:
  1. **Visão Geral**
  2. **Como Rodar e Testar**
  3. **Arquitetura e Pastas**
  4. **Fluxo Principal de Dados**
  5. **Pontos de Atenção**

### Regras do `MAPA_TECNICO.md` e `MANUAL_USUARIO.md`
- Sempre que uma nova funcionalidade, tela, integração ou alteração de fluxo de dados for concluída:
  - Atualizar `MAPA_TECNICO.md` vinculando a funcionalidade aos arquivos correspondentes (`Página -> Hook -> Service -> Util -> Coleção`).
  - Atualizar `MANUAL_USUARIO.md` em linguagem simples caso o fluxo de uso na interface tenha mudado.
- Em lotes de refatoração limitados a 10 arquivos, caso os documentos (`README.md`, `MAPA_TECNICO.md`, `MANUAL_USUARIO.md`) não caibam no lote, atualizá-los em um lote próprio de documentação ao final.
- Em tarefas de investigação ou manutenção, consultar primeiro o `MAPA_TECNICO.md` para localizar os arquivos-alvo sem varrer o repositório inteiro.

---

## 7. Segurança, Firebase e Persistência

- **Banco e Regras:** Respeitar rigorosamente o schema em `firebase-blueprint.json` e as validações de `firestore.rules` (login Google com `email_verified == true`, presença ativa em `/invitedUsers`, RBAC com `isAdmin()`/`isAuthorized()` e whitelist de campos com `hasOnly`).
- **Validação Defensiva:** Validar entradas no cliente (`src/utils/validation.ts`) e nas regras de segurança; nunca enfraquecer regras de acesso para contornar erros.
- **Erros Firestore:** Utilizar `handleFirestoreError` (`src/services/firestoreError.ts`) com `OperationType` em operações e listeners.
- **Persistência local:** Rascunhos de abas de pedidos usam `localStorage` (`useOrderTabs.ts`) para não perder lançamentos em andamento.

---

## 8. Fluxo de Trabalho e Verificação para Agentes

Antes de finalizar qualquer tarefa de código:

1. **Auditoria de Tamanho:** Verificar se algum arquivo criado ou alterado ultrapassou os limites de linhas da Seção 3:
   `find src -type f \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" | xargs wc -l | sort -nr`
2. **Ler antes de editar:** Inspecionar na íntegra os arquivos-alvo, tipos usados (`src/types/`) e testes relacionados antes de escrever código para preservar contratos, estilo e regras existentes.
3. **Alterações cirúrgicas:** Modificar apenas o necessário (respeitando o limite de até **10 arquivos por lote** em refatorações, escrevendo **1 arquivo por vez**) sem refatorar código saudável não relacionado à demanda.
4. **Nunca travar com dev server:** Agentes de terminal não devem iniciar processos contínuos (`npm run dev`, `npx vite` ou watchers).
5. **Validação obrigatória (em sequência):** Nunca disparar `build`, `lint` e `vitest` em paralelo (evita erro 429). Usar o atalho sequencial `npm run check` (`lint`, `lint:rules`, `check:secrets`, `test:run` e `build`) ou executar um comando após o outro:
     - `npm run lint` (`tsc --noEmit` em modo `strict`)
     - `npm run lint:rules` (`eslint firestore.rules`)
     - `npm run check:secrets` (auditoria de segredos em `src/` e `tests/`)
     - `npm run test:run` (execução única da suíte Vitest)
     - `npm run build` (bundle de produção)
6. **Comunicação de código:** Quando exibir trechos de código na resposta, indicar o caminho completo do arquivo antes do bloco (ex.: `// src/services/customerService.ts`).

---

## 9. Gestão de Dependências e Pacotes

- **Gatilho obrigatório:** Sempre que adicionar, remover ou alterar versões no `package.json`, ou ao encontrar erros/warnings de `peerDependencies`, acione a skill `.agents/skills/auditar-dependencias/SKILL.md`.
- Sempre que adicionar, remover ou alterar versões no `package.json`, verificar compatibilidade de `peerDependencies` e nunca usar `--force` ou `--legacy-peer-deps` para ignorar conflitos. No Google AI Studio, preferir a ferramenta `install_applet_package` quando aplicável.
- Manter o lockfile do projeto (`package-lock.json`) sincronizado após mudanças em `package.json` (conferindo via `npm ls`, sem abrir o arquivo).
- Validar com `npm run check` após qualquer ajuste de pacotes.

---

## 10. Eficiência e Economia de Contexto

- Leia apenas os arquivos diretamente relacionados à tarefa; não varra o projeto inteiro sem necessidade.
- **Leitura Sequencial (Anti-Erro):** Nunca dispare leituras de vários arquivos em paralelo; leia **1 arquivo por vez** em sequência. Se uma tarefa exigir inspecionar mais de **8 arquivos**, leia e processe os primeiros 8, entregue o progresso parcial e peça confirmação para continuar no próximo turno.
- Nunca leia `package-lock.json`, `node_modules/` ou arquivos gerados em `dist/`.
- Ao alterar um arquivo existente, edite apenas o trecho necessário em vez de reescrever arquivos longos sem mudança.
- **Teto de 1000 Expressões por Chamada:** Minimize e otimize sempre as expressões, respostas, comandos, diffs e buscas utilizadas por chamada para atender estritamente ao limite de **1.000 expressões**. Caso não seja possível concluir dentro desse limite, interrompa antes de estourar, explique o que já foi feito e pergunte ao usuário sugerindo como fatiar o que fazer a seguir.
