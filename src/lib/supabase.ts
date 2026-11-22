import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://fhaudosioofozmdmcmqm.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_TDyTWs5gCEBbjENCmG1S-A_cqhLLSr8'

export const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
