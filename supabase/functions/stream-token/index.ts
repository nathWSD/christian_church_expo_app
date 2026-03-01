import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { create, getNumericDate } from "https://deno.land/x/djwt@v2.8/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { user_id } = await req.json()
    
    // 1. Get Secrets
    const apiKey = Deno.env.get('STREAM_API_KEY')
    const apiSecret = Deno.env.get('STREAM_SECRET')
    
    if (!apiKey || !apiSecret) {
      throw new Error("Missing STREAM_API_KEY or STREAM_SECRET in Supabase Secrets")
    }

    // 2. Prepare JWT Payload
    // Stream expects 'user_id' and 'exp' (expiration)
    const payload = {
      user_id: user_id,
      exp: getNumericDate(60 * 60), // Expires in 1 hour
      iss: 'supabase-function',
      sub: 'stream-video-login'
    };

    // 3. Import the Secret Key for Signing (HS256)
    const key = await crypto.subtle.importKey(
      "raw", 
      new TextEncoder().encode(apiSecret), 
      { name: "HMAC", hash: "SHA-256" },
      false, 
      ["sign"]
    );

    // 4. Sign the Token
    const token = await create({ alg: "HS256", typ: "JWT" }, payload, key);

    // 5. Return Token + API Key
    return new Response(
      JSON.stringify({ token, apiKey }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )

  } catch (error) {
    console.error("Token Generation Error:", error.message);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    )
  }
})