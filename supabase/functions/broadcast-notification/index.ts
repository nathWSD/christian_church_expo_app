import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { writeAll } from "https://deno.land/std@0.168.0/streams/conversion.ts";
import { SmtpClient } from "https://deno.land/x/smtp/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// Fix for Deno 2.0 / Supabase Update
if (typeof Deno.writeAll !== "function") {
  (Deno as any).writeAll = writeAll;
}

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const WEB_BASE_URL = "https://christian-church.netlify.app"; 
const APP_SCHEME = "christianchurch://"; 
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const LOGO_URL = "https://jeovmbwirpuwlahakuty.supabase.co/storage/v1/object/public/christian_church_org_material/logos/icon.png";

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const payload = await req.json();
    const { domain, sender_id, type, title_info, target_id, extra_details } = payload;
    
    console.log(`[Notification] Type: ${type}, Domain: ${domain}, Targets: ${extra_details}`);

    const supabaseClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SERVICE_ROLE_KEY')!);

    // Fetch users - Added 'role' to selection for filtering
    const { data: users, error: userError } = await supabaseClient
      .from('profiles')
      .select('email, push_token, full_name, role')
      .contains('domains', [domain])
      .neq('user_id', sender_id);

    if (userError) {
      console.error("Database error fetching users:", userError);
      return new Response(JSON.stringify({ error: "DB Error" }), { status: 500, headers: corsHeaders });
    }

    if (!users || users.length === 0) {
      console.log("No recipients found in this domain (excluding sender).");
      return new Response(JSON.stringify({ message: "No recipients" }), { headers: corsHeaders });
    }

    // Determine target roles (for Chat Audience logic)
    let allowedRoles = ["admin", "member"];
    if (type === 'chat' && extra_details) {
      try {
        allowedRoles = JSON.parse(extra_details);
      } catch (e) {
        console.log("Could not parse extra_details for roles, defaulting to all.");
      }
    }

    const templates: any = {
      course: { subject: `📚 New Material`, titleEn: `New material posted:`, titleFr: `Nouveau matériel publié :`, bodyEn: title_info, bodyFr: title_info },
      exercise: { subject: `📝 New Exercise`, titleEn: `New assignment:`, titleFr: `Nouvel exercice :`, bodyEn: title_info, bodyFr: title_info },
      grade: { subject: `⭐ Grade Posted`, titleEn: `Submission graded:`, titleFr: `Soumission notée :`, bodyEn: title_info, bodyFr: title_info },
      solution: { subject: `✅ Solution Available`, titleEn: `Solution visible for:`, titleFr: `Solution visible pour :`, bodyEn: title_info, bodyFr: title_info },
      meeting: { subject: `📅 New Meeting`, titleEn: `Meeting scheduled:`, titleFr: `Réunion programmée :`, bodyEn: title_info, bodyFr: title_info },
      chat: { subject: `💬 New Message`, titleEn: `New message:`, titleFr: `Nouveau message :`, bodyEn: title_info, bodyFr: title_info }
    };

    let path = (type === 'chat') 
      ? `screens/DynamicChat?domain=${domain}` 
      : (type === 'meeting' 
          ? `screens/MeetingSchedulerScreen?domain=${domain}&targetId=${target_id}` // <--- ADDED &targetId HERE
          : `screens/DynamicCourse?domain=${domain}&targetType=${type === 'course' ? 'course' : 'exercise'}&targetId=${target_id}`);

    const webLink = `${WEB_BASE_URL}/${path}`;
    const appLink = `${APP_SCHEME}${path}`;

    const pushMessages = [];
    const emailMessages = [];

    for (const user of users) {
      if (type === 'chat' && !allowedRoles.includes(user.role)) {
        console.log(`Skipping notification for ${user.full_name} (Role: ${user.role} not in audience)`);
        continue;
      }

      if (user.push_token) {
        pushMessages.push({
          to: user.push_token,
          title: templates[type]?.subject || "Church Update",
          body: title_info,
          image: LOGO_URL,
          // ADDED `url: appLink` so Expo Router knows exactly which screen to open on click
          data: { url: appLink, domain, targetType: type, targetId: target_id }, 
        });
      }

      if (user.email && type !== 'chat') {
        const tpl = templates[type];
        const htmlBody = `
          <div style="font-family: sans-serif; max-width: 600px; border: 1px solid #eee; border-radius: 12px; overflow: hidden;">
            <div style="background-color: #f8f9fa; padding: 20px; text-align: center; border-bottom: 1px solid #eee;">
               <img src="${LOGO_URL}" alt="Logo" style="width: 80px; height: 80px; border-radius: 40px;" />
               <h2 style="color: #2196F3; margin-top: 10px;">Christian Church</h2>
            </div>
            <div style="padding: 20px;">
              <p>Hello / Bonjour <strong>${user.full_name}</strong>,</p>
              <p style="background: #e3f2fd; padding: 15px; border-radius: 8px; border-left: 4px solid #2196F3;">
                🇬🇧 <b>EN:</b> ${tpl.titleEn} ${tpl.bodyEn}<br/>
                🇫🇷 <b>FR:</b> ${tpl.titleFr} ${tpl.bodyFr}
              </p>
              <div style="margin-top: 25px; text-align: center;">
                <a href="${webLink}" style="display: inline-block; padding: 12px 25px; background: #2196F3; color: #fff; text-decoration: none; border-radius: 5px; font-weight: bold;">Web View</a>
                <a href="${appLink}" style="display: inline-block; padding: 12px 25px; background: #4CAF50; color: #fff; text-decoration: none; border-radius: 5px; font-weight: bold; margin-left: 10px;">Open App</a>
              </div>
            </div>
          </div>
        `;
        emailMessages.push({ to: user.email, subject: tpl.subject, html: htmlBody });
      }
    }

    // 1. Send Push
    if (pushMessages.length > 0) {
      console.log(`Attempting to send push to ${pushMessages.length} recipients...`);
      const expoRes = await fetch('https://exp.host/--/api/v2/push/send', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(pushMessages) 
      });
      const expoData = await expoRes.json();
      console.log("Expo API Response:", JSON.stringify(expoData));
    } else {
      console.log("No valid push tokens found for selected audience.");
    }

    // 2. Send Emails (Existing logic, untouched)
    if (emailMessages.length > 0) {
      try {
        const client = new SmtpClient();
        await client.connectTLS({
          hostname: "smtp.gmail.com", port: 465,
          username: Deno.env.get("GMAIL_EMAIL")!,
          password: Deno.env.get("GMAIL_PASSWORD")!,
        });

        for (const msg of emailMessages) {
          await client.send({
            from: `Christian Church <${Deno.env.get("GMAIL_EMAIL")}>`,
            to: msg.to, subject: msg.subject, content: msg.html, html: msg.html,
          });
        }
        await client.close();
      } 
      catch (err) {
        console.error("Gmail Failed, trying Resend Fallback...", err.message);
        if (RESEND_API_KEY) {
          const resendBatch = emailMessages.map(m => ({
            from: "Church Updates <onboarding@resend.dev>",
            to: [m.to], subject: m.subject, html: m.html
          }));
          await fetch('https://api.resend.com/emails/batch', {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
            body: JSON.stringify(resendBatch),
          });
        }
      }
    }

    return new Response(JSON.stringify({ success: true, recipients: pushMessages.length }), { headers: corsHeaders });
  } catch (error) {
    console.error("Global Error in Edge Function:", error.message);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }
});