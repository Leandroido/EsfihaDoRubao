---
name: auditar-dependencias
description: Audita e corrige automaticamente conflitos de peer dependencies e incompatibilidades de versão no package.json e package-lock.json (incluindo major versions de devDependencies), validando ao final com npm run check, testes e build.
---

# Auditoria e Correção Automática de Dependências

## Objetivo
Diagnosticar conflitos de versão, avisos de `peerDependencies` (`ERESOLVE` / `npm warn`) e incompatibilidades no projeto **Esfiha do Rubão**, **corrigindo automaticamente** o que for seguro e validando o projeto ao final.

## Quando executar
- Quando o usuário pedir para verificar, corrigir ou atualizar pacotes do `package.json`.
- Quando aparecerem erros ou warnings de `peer dependency` ao instalar dependências.
- Após importar ou gerar código que adicionou novas dependências.

## Fluxo de Execução

### 1. Diagnóstico Inicial
1. Leia o `package.json` completo e verifique a sincronia com o `package-lock.json` **apenas por comando** (`npm ls` / `npm ci --dry-run`), **nunca lendo o conteúdo do `package-lock.json`**.
2. Execute no terminal para mapear os conflitos e o estado base (baseline) antes de alterar pacotes:
   ```bash
   node -v && npm -v
   npm ls --all 2>&1 | grep -E "ELSPROBLEMS|invalid|peer dep|UNMET" || true
   npm outdated || true
   npm run lint
   ```
   *(Se `node_modules` ainda não existir, rode `npm install --dry-run` para capturar os erros de resolução antes de instalar).*

### 2. Classificação e Correção Automática
Classifique cada conflito ou incompatibilidade encontrada em dois níveis:

* **Nível A — Correção Automática (Executar sem pedir permissão):**
  - Atualizações de **patch** e **minor** (`^` ou `~`) em qualquer pacote que resolvam conflitos de `peerDependencies`.
  - Atualizações de **major version em `devDependencies`** (ex.: `vitest`, `@testing-library/*`, `eslint`, `@types/*`, plugins do Vite/TypeScript) quando necessárias para compatibilidade com a stack.
  - Remoção de pacotes duplicados ou obsoletos sem uso no código-fonte.
  - **Ação:** No ambiente Google AI Studio, use `install_applet_package` quando for instalar/atualizar pacotes; fora dele, use `npm install <pacote>@<versao-compativel>` (ou `-D` para `devDependencies`) para manter o `package-lock.json` limpo.

* **Nível B — Major Version em `dependencies` de Produção (Pausar e Confirmar):**
  - Se resolver o conflito exigir subir a **major version** de um framework ou SDK de produção (ex.: `react`, `react-dom`, `firebase`, `tailwindcss`, `qrcode.react`), **não aplique** ainda. Liste os impactos no código e peça confirmação ao usuário.

### 3. Validação Obrigatória Pós-Correção
Após aplicar as correções automáticas do Nível A:
1. Rode `npm ls --all 2>&1 | grep -E "ELSPROBLEMS|invalid|peer dep|UNMET" || true` para confirmar que a árvore ficou limpa.
2. Execute os scripts de validação disponíveis no `package.json`:
   - `npm run check` (executa `lint`, `lint:rules`, `check:secrets`, `test:run` e `build`)
3. **Rollback controlado:** Reverta o pacote alterado apenas se a atualização tiver introduzido uma **nova** quebra em tipagem, regras ou testes (não reverta em loop por falhas pré-existentes não relacionadas ao pacote), atualize o `package-lock.json` e reporte o motivo.

## Regras de Segurança
- **NUNCA** use `--force` ou `--legacy-peer-deps` para mascarar erros.
- **NUNCA** leia o conteúdo de `package-lock.json`.
- **Sempre** mantenha o `package-lock.json` sincronizado após alterações em `package.json`.

## Formato de Saída Esperado

### 1. Correções Aplicadas Automaticamente

| Pacote | De | Para | Motivo da Correção |
| :--- | :--- | :--- | :--- |
| *ex: vitest* | *2.1.8* | *3.0.5* | *Compatibilidade de peer dependency com vite@6* |

*(Caso nenhum ajuste automático tenha sido necessário, informe que a árvore já estava íntegra).*

### 2. Resultado da Validação
- **Árvore `npm ls`:** (Limpa / Restam warnings)
- **Validação (`npm run check`):** (Status de cada script executado)

### 3. Pendências de Major Version em Produção (Se houver)
- Liste apenas conflitos que exijam atualização de *major version* em `dependencies` de runtime e pergunte se o usuário autoriza aplicá-los.
