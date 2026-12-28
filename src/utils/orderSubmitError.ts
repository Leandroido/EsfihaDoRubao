/** Extrai a mensagem interna de erro mesmo quando serializada em JSON por handleFirestoreError. */
export function extractOrderErrorDetails(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  try {
    const parsed = JSON.parse(raw) as { error?: unknown };
    if (typeof parsed?.error === 'string' && parsed.error.trim()) {
      return `${parsed.error} ${raw}`;
    }
  } catch {
    // Segue com a mensagem bruta quando não for JSON.
  }
  return raw;
}

/** Traduz falhas reais ao criar ou atualizar pedido sem mascarar permissões/dados como falta de conexão. */
export function formatOrderSaveError(error: unknown, isEditing: boolean): string {
  const details = extractOrderErrorDetails(error).toLowerCase();
  if (details.includes('permission-denied') || details.includes('permission_denied') || details.includes('insufficient permissions')) {
    return isEditing
      ? 'Não foi possível atualizar o pedido porque ele não está mais "Em preparo" na fila ou os dados/permissão foram recusados. Atualize a página e tente novamente.'
      : 'Sem permissão para registrar o pedido. Atualize a página e revise os dados ou confirme seu acesso com o administrador.';
  }
  if (details.includes('not-found') || details.includes('not_found') || details.includes('no document to update')) {
    return 'Pedido não encontrado no banco. Ele pode ter sido excluído.';
  }
  if (
    details.includes('invalid-argument') ||
    details.includes('typeerror') ||
    details.includes('cannot read properties') ||
    details.includes('invalid data')
  ) {
    return 'Dados inválidos no formulário do pedido. Revise itens, endereço e valores e tente novamente.';
  }
  if (
    details.includes('offline') ||
    details.includes('unavailable') ||
    details.includes('network') ||
    details.includes('deadline-exceeded') ||
    details.includes('failed to fetch')
  ) {
    return 'Não foi possível salvar o pedido. Verifique sua conexão.';
  }
  return isEditing
    ? 'Não foi possível atualizar o pedido agora. Tente novamente.'
    : 'Não foi possível registrar o pedido agora. Tente novamente.';
}

/** Traduz falhas ao consultar o cliente cadastrado para vendas a prazo. */
export function formatCreditLookupError(error: unknown): string {
  const details = extractOrderErrorDetails(error).toLowerCase();
  if (details.includes('permission-denied') || details.includes('permission_denied') || details.includes('insufficient permissions')) {
    return 'Sem permissão para consultar o cadastro de clientes. Verifique seu acesso com o administrador.';
  }
  return 'Não foi possível verificar o cadastro do cliente para venda a prazo. Verifique sua conexão.';
}
