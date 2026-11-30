// Client Supabase unique, branché sur la base de la cantine de cette adresse (voir etablissement.js).
import { createClient } from '@supabase/supabase-js'
import { ETABLISSEMENT } from './etablissement'

export const supabase = createClient(ETABLISSEMENT.url, ETABLISSEMENT.cle)
