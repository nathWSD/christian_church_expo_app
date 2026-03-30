import { createClient } from "npm:@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    console.log(`🌊 WEBHOOK TRIGGERED: ${body.type}`);

    if (body.type !== "call.recording_ready") {
      return new Response("Ignored", { status: 200 });
    }

    const rawCid = body.call_cid || body.cid || (body.call && body.call.cid);
    const filename = body.call_recording?.filename;

    if (!rawCid || !filename) throw new Error("Missing CID or Filename");

    const call_id = rawCid.includes(':') ? rawCid.split(':')[1] : rawCid;

    const streamFolder = rawCid.replace(':', '_');
    const r2_path = `meetings/${streamFolder}/${filename}`;

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SERVICE_ROLE_KEY")!
    );

    const { data: meeting, error: fetchError } = await supabaseAdmin
      .from("meetings")
      .select("id, domain, title, created_by")
      .eq("call_id", call_id)
      .single();

    if (fetchError || !meeting) {
      console.warn("⚠️ Meeting not found for:", call_id);
      return new Response("Meeting not found", { status: 200 });
    }

    // --- FIX: Calculate Default 3 Days Expiry ---
    const expiryDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000); // +3 Days

    await supabaseAdmin
      .from("meetings")
      .update({ 
        recording_url: r2_path,
        valid_until: expiryDate.toISOString() // <-- Set Default Expiry
      }) 
      .eq("id", meeting.id);

    console.log(`✅ ${meeting.title} updated with precise path: ${r2_path}`);

    await supabaseAdmin.functions.invoke("broadcast-notification", {
      body: {
        domain: meeting.domain,
        sender_id: meeting.created_by,
        type: "meeting", 
        title_info: `✅ Recording Ready: ${meeting.title}`,
        target_id: meeting.id,
        extra_details: `The meeting recording is now available.`
      },
    });

    return new Response(JSON.stringify({ success: true }), { status: 200 });

  } catch (error) {
    console.error("❌ Webhook Error:", error.message);
    return new Response(error.message, { status: 400 });
  }
});