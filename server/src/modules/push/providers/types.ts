export type PushMessage = {
  title: string
  body: string
  data?: Record<string, string>
}

export type PushResult = {
  sent: number
  failed: number
  invalidTokens: string[]
}

export interface PushSender {
  readonly name: string
  send(tokens: string[], message: PushMessage): Promise<PushResult>
}
