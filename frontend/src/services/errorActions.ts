// Item 8 do playbook do ClubeFaz: aviso com botão "ir resolver".
// O servidor pode mandar `action: { to, label }` junto do erro; a tela registra pela mensagem e o ActionAlert mostra o botão.
export interface ErrorAction { to: string; label: string }

const byMessage = new Map<string, ErrorAction>();

export function rememberErrorAction(message: string, body: unknown) {
  const a = (body as { action?: { to?: unknown; label?: unknown } } | null)?.action;
  if (a && typeof a.to === "string" && typeof a.label === "string") byMessage.set(message, { to: a.to, label: a.label });
}

export function actionForMessage(message: string): ErrorAction | undefined {
  return byMessage.get(message);
}
