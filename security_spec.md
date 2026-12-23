# Security Specification — Esfiha do Rubão

## 1. Data Invariants
1. O acesso ao banco exige conta **Google** verificada (`email_verified == true` e `sign_in_provider == 'google.com'`) ativa exclusivamente em `invitedUsers/{email}` (sem e-mails hardcoded; o proprietário principal configurado em `VITE_DEFAULT_ADMIN_EMAIL` é registrado atomicamente no banco com trava `settings/primaryOwner` e `isPrimaryOwner == true`, protegido contra remoção/rebaixamento, e administradores não podem excluir/desativar a si mesmos).
2. As 10 coleções do esquema (`invitedUsers`, `ingredients`, `measurementUnits`, `unitConversions`, `purchaseNotes`, `ingredientPriceHistory`, `products`, `deliveryZones`, `settings`, `orders`) validam todos os campos com whitelist estrita (`keys().hasOnly` e `affectedKeys().hasOnly`).
3. Valores monetários (`priceCents`, `costCents`, `feeCents`, `subtotalCents`, `deliveryFeeCents`, `discountCents`, `totalCents`, `changeForCents`, `changeDueCents`) são inteiros em centavos (`priceCents > 0`; `unitPriceCents >= 0` para permitir brindes e descontos).
4. Todo pedido exige `fulfillmentType` explícito (`'delivery'` ou `'retirada'`), `1 <= items.size() <= 40` e `totalCents == subtotalCents + deliveryFeeCents - discountCents` (ou `subtotalCents + deliveryFeeCents` quando sem desconto).
5. `createdAt` e `updatedAt` exigem `request.time` do servidor; `ownerId`, `orderNumber`, `operationDate` e `createdAt` são imutáveis em `update`.
6. Pedidos `em_preparo` permitem edição segura de itens/cliente/endereço/pagamento ou transição de status; estados terminais (`concluido`, `cancelado`) bloqueiam qualquer atualização posterior; exclusões em coleções operacionais são restritas a `isAdmin()` (e `settings` nunca pode ser excluída).
7. Todas as listagens operacionais utilizam filtros/limites explícitos (`operationDate` em `orders`, `ingredientId` em `ingredientPriceHistory`, e limites em catálogos).

## 2. Dirty Dozen Payloads (todos devem retornar PERMISSION_DENIED)
1. **Identity Spoofing (Create)**: criar documento com `ownerId` diferente de `request.auth.uid`.
2. **Unverified / Non-Google Write**: gravar com `email_verified: false` ou provedor diferente de `google.com`.
3. **Uninvited Account**: acessar qualquer coleção com usuário Google sem convite ativo em `invitedUsers`.
4. **Shadow Field Injection**: criar ou atualizar documento com campo extra não listado em `hasOnly`.
5. **Negative / Zero Product Price**: criar produto com `priceCents <= 0`.
6. **Negative Delivery Fee or Discount**: criar `deliveryZone` com `feeCents < 0` ou pedido com `discountCents < 0` ou maior que o total bruto.
7. **Empty Order Items**: criar pedido com `items: []`.
8. **Bad Total Math**: criar pedido com `totalCents != subtotalCents + deliveryFeeCents - discountCents`.
9. **Client Timestamp Spoof**: criar pedido com `createdAt` manual diferente de `request.time`.
10. **ID Poisoning**: criar documento com ID contendo espaços/caracteres inválidos ou `> 128` caracteres.
11. **Terminal State Overwrite**: atualizar pedido já marcado como `concluido` ou `cancelado`.
12. **Privilege Escalation**: usuário `atendente` tentar editar `invitedUsers`, `settings/store` ou excluir pedidos/cadastros.
