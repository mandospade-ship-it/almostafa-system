// Deploy with: supabase functions deploy manage-users
// Set SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY as function secrets.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const authHeader = req.headers.get('Authorization') ?? ''
    const client = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )
    const { data: { user }, error: userError } = await client.auth.getUser()
    if (userError || !user) throw new Error('Unauthorized')
    const { data: caller } = await client.from('profiles').select('role,is_active').eq('id', user.id).single()
    if (!caller?.is_active || caller.role !== 'owner') throw new Error('Owner permission required')

    const body = await req.json()
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    if (body.action === 'invite') {
      const role = ['manager','seller','viewer'].includes(body.role) ? body.role : 'viewer'
      const { data, error } = await admin.auth.admin.inviteUserByEmail(body.email, {
        data: { display_name: body.display_name }
      })
      if (error) throw error
      const invited = data.user
      if (!invited) throw new Error('Invite could not be created')
      const { error: profileError } = await admin.from('profiles').upsert({
        id: invited.id, email: body.email, display_name: body.display_name, role, is_active: true
      })
      if (profileError) throw profileError
      return Response.json({ ok: true }, { headers: { ...cors, 'Content-Type': 'application/json' } })
    }

    if (body.action === 'set-active') {
      if (body.profile_id === user.id) throw new Error('The owner account cannot disable itself')
      const { error } = await admin.from('profiles').update({ is_active: Boolean(body.is_active) }).eq('id', body.profile_id)
      if (error) throw error
      return Response.json({ ok: true }, { headers: { ...cors, 'Content-Type': 'application/json' } })
    }

    throw new Error('Unsupported action')
  } catch (error) {
    return Response.json({ error: error.message ?? 'Unexpected error' }, { status: 400, headers: { ...cors, 'Content-Type': 'application/json' } })
  }
})
