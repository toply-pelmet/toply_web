export type Invite = {
  name: string
  mobile: string
  locality: string
  home: string
  design: string
  finish: string
}

// Where home-consultation requests are posted as JSON. Until it is set, the form says that nothing was sent.
const ENDPOINT: string | undefined = import.meta.env.VITE_INVITE_ENDPOINT

export async function sendInvite(invite: Invite): Promise<'sent' | 'not-connected'> {
  if (!ENDPOINT) return 'not-connected'
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(invite),
  })
  if (!res.ok) throw new Error(`Invite failed with status ${res.status}`)
  return 'sent'
}
