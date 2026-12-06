import { auth } from '@/lib/auth'
import { toNextJsHandler } from 'better-auth/next-js'

// SMTP to Singapore can outlive the default function limit. The signup response waits for the mail.
export const maxDuration = 60

export const { GET, POST } = toNextJsHandler(auth)
