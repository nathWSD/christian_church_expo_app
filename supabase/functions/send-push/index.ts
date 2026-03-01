import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const payload = await req.json()
    const { title, body, domain, target_roles, exclude_user_id, include_user_ids, data } = payload

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SERVICE_ROLE_KEY') ?? ''
    )

    console.log(`Processing Push. Exclude ID: ${exclude_user_id}`);

    // ----------------------------------------------------------------
    // STEP 1: Find the Sender's Token (To exclude the Device itself)
    // ----------------------------------------------------------------
    let senderTokens: string[] = [];
    if (exclude_user_id) {
        const { data: senderData } = await supabaseClient
            .from('profiles')
            .select('push_token')
            .eq('user_id', exclude_user_id);
        
        if (senderData) {
            senderTokens = senderData.map(s => s.push_token).filter(t => t);
        }
    }

    // ----------------------------------------------------------------
    // STEP 2: Fetch Target Users
    // ----------------------------------------------------------------
    let query = supabaseClient
      .from('profiles')
      .select('user_id, push_token') 
      .not('push_token', 'is', null);

    // Filter Logic
    if (include_user_ids && include_user_ids.length > 0) {
        query = query.in('user_id', include_user_ids);
    } else {
        if (domain && domain !== 'general') {
            query = query.contains('domains', [domain]);
        }
        if (target_roles && target_roles.length > 0) {
            query = query.in('role', target_roles);
        }
    }

    const { data: users, error } = await query;

    if (error) throw error;
    if (!users || users.length === 0) {
        return new Response(JSON.stringify({ message: 'No users found' }), { headers: corsHeaders });
    }

    // ----------------------------------------------------------------
    // STEP 3: Strict Javascript Filtering
    // ----------------------------------------------------------------
    // We use a Set to ensure we send only ONE notification per token
    const uniqueTokens = new Set<string>();

    users.forEach(u => {
        // 1. Exclude by User ID
        if (u.user_id === exclude_user_id) return;

        // 2. Exclude by Token (Fixes multiple accounts on same device)
        if (senderTokens.includes(u.push_token)) return;

        // 3. Add to send list
        uniqueTokens.add(u.push_token);
    });

    const finalTokens = Array.from(uniqueTokens);

    console.log(`Total DB matches: ${users.length}. Final Unique Tokens: ${finalTokens.length}`);

    if (finalTokens.length === 0) {
         return new Response(JSON.stringify({ message: 'Filtered out all recipients (Sender was likely the only one)' }), { headers: corsHeaders });
    }

    // ----------------------------------------------------------------
    // STEP 4: Send
    // ----------------------------------------------------------------
    const messages = finalTokens.map(token => ({
      to: token,
      sound: 'default',
      title: title,
      body: body,
      data: { domain: domain, ...data }, 
      channelId: 'default',
    }));

    const resp = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    return new Response(
      JSON.stringify({ success: true, count: finalTokens.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )

  } catch (error) {
    console.error("Error:", error.message);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})