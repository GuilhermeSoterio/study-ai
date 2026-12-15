import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error('Missing Supabase env vars. Copy .env.example to .env and fill in your credentials.')
}

// Link de "esqueci minha senha": o Supabase volta com #access_token=…&type=recovery.
// Lido aqui, antes do cliente e do roteador (hash) mexerem na URL; fica em
// sessionStorage até a nova senha ser salva (sobrevive a um recarregar).
export const RECOVERY_KEY = 'akat:pw-recovery'
const startHash = typeof window !== 'undefined' ? window.location.hash : ''
if (/type=recovery/.test(startHash)) sessionStorage.setItem(RECOVERY_KEY, '1')
/** Link de recuperação expirado ou já usado (o Supabase volta com error_code). */
export const RECOVERY_LINK_ERROR = /error_code=otp_expired|error=access_denied/.test(startHash)

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
