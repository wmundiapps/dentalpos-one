// Erro de servidor com um botão "ir resolver" (item 8 do playbook de reaproveitar, wmundiapps/ifaco).
// `action` diz para a tela para onde mandar a pessoa e o texto do botão; quem não usa `action`
// continua funcionando igual (campo opcional).
export interface HttpErrorAction {
  to: string
  label: string
}

export class HttpError extends Error {
  status: number
  action?: HttpErrorAction
  constructor(status: number, message: string, action?: HttpErrorAction) {
    super(message)
    this.status = status
    this.action = action
  }
  toJSON() {
    return { error: this.message, ...(this.action ? { action: this.action } : {}) }
  }
}
