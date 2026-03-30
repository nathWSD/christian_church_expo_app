// supabase/functions/cleanup-expired-meetings/index.ts
import { DeleteObjectCommand, S3Client } from "npm:@aws-sdk/client-s3";
import { createClient } from "npm:@supabase/supabase-js@2.39.0";

Deno.serve(async () => {
  try {
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SERVICE_ROLE_KEY")!
    );

    // 1. Find all expired meetings that still have a recording URL
    const { data: expiredMeetings, error } = await supabaseAdmin
      .from("meetings")
      .select("id, recording_url, title")
      .eq("status", "ended")
      .not("recording_url", "is", null)
      .not("valid_until", "is", null)
      .lt("valid_until", new Date().toISOString());

    // 2. Debug & Env Check
    const R2_ACCOUNT_ID = Deno.env.get("R2_ACCOUNT_ID");
    const R2_ACCESS_KEY_ID = Deno.env.get("R2_ACCESS_KEY_ID");
    const R2_SECRET_ACCESS_KEY = Deno.env.get("R2_SECRET_ACCESS_KEY");
    const R2_BUCKET_NAME = Deno.env.get("R2_BUCKET_NAME");

    if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_NAME) {
      throw new Error("Server Misconfiguration: Missing R2 Secrets");
    }

    // 3. Initialize S3 (Cloudflare R2)
    const s3Client = new S3Client({
      region: "auto",
      endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: R2_ACCESS_KEY_ID,
        secretAccessKey: R2_SECRET_ACCESS_KEY,
      },
    });

    if (error) throw error;
    if (!expiredMeetings || expiredMeetings.length === 0) {
      return new Response("No expired meetings found.", { status: 200 });
    }


    const bucketName = Deno.env.get("STORAGE_BUCKET_MEETINGS") || "meetings";

    // 3. Loop through and delete
    for (const meeting of expiredMeetings) {
      console.log(`🗑️ Deleting expired video for: ${meeting.title}`);
      
      // Delete physical file from R2
      await s3Client.send(
        new DeleteObjectCommand({
          Bucket: bucketName,
          Key: meeting.recording_url, // Path: meetings/default_call_xxx/rec_xxx.mp4
        })
      );

      // Nullify database URL
      await supabaseAdmin
        .from("meetings")
        .update({ 
          recording_url: null,
          description: meeting.description ? meeting.description + "\n\n[Video Expired and Deleted]" : "[Video Expired and Deleted]"
        })
        .eq("id", meeting.id);
    }

    return new Response(`Successfully cleaned up ${expiredMeetings.length} videos.`, { status: 200 });
  } catch (err) {
    console.error("❌ Cleanup error:", err);
    return new Response(err.message, { status: 500 });
  }
});