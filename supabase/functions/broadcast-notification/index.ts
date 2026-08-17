import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { writeAll } from "https://deno.land/std@0.168.0/streams/conversion.ts";
import { SmtpClient } from "https://deno.land/x/smtp/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "https://esm.sh/web-push@3.6.6";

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
const LOGO_URL = "https://jeovmbwirpuwlahakuty.supabase.co/storage/v1/object/public/christian_church_org_material/logos/icon_.png";

webpush.setVapidDetails(
  'mailto:admin@christian-church.com',
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!
);


serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const payload = await req.json();
    // --- NEW: Added target_user_ids and excluded_user_ids ---
    const { domain, sender_id, type, title_info, target_id, extra_details, target_user_ids, excluded_user_ids } = payload;
    
    console.log(`[Notification] Type: ${type}, Domain: ${domain}`);

    const supabaseClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SERVICE_ROLE_KEY')!);

    const { data: users, error: userError } = await supabaseClient
      .from('profiles')
      .select('user_id, email, push_token, full_name, role, domains') 
      .neq('user_id', sender_id);

    if (userError) return new Response(JSON.stringify({ error: "DB Error" }), { status: 500, headers: corsHeaders });
    if (!users || users.length === 0) return new Response(JSON.stringify({ message: "No recipients" }), { headers: corsHeaders });

    let allowedRoles = ["admin", "member"];
    if (type === 'chat' && extra_details) {
      try { allowedRoles = JSON.parse(extra_details); } catch (e) {}
    }

    const templates: any = {
      course: { subject: `📚 New Material`, titleEn: `New material posted:`, titleFr: `Nouveau matériel publié :`, bodyEn: title_info, bodyFr: title_info },
      exercise: { subject: `📝 New Exercise`, titleEn: `New assignment:`, titleFr: `Nouvel exercice :`, bodyEn: title_info, bodyFr: title_info },
      grade: { subject: `⭐ Grade Posted`, titleEn: `Submission graded:`, titleFr: `Soumission notée :`, bodyEn: title_info, bodyFr: title_info },
      solution: { subject: `✅ Solution Available`, titleEn: `Solution visible for:`, titleFr: `Solution visible pour :`, bodyEn: title_info, bodyFr: title_info },
      meeting: { subject: `📅 New Meeting`, titleEn: `Meeting scheduled:`, titleFr: `Réunion programmée :`, bodyEn: title_info, bodyFr: title_info },
      chat: { subject: `💬 New Message`, titleEn: `New message:`, titleFr: `Nouveau message :`, bodyEn: title_info, bodyFr: title_info },
      certificate: { subject: `🎓 Certificate Issued`, titleEn: `Your certificate is ready:`, titleFr: `Votre certificat est prêt :`, bodyEn: title_info, bodyFr: title_info}
    };

    let path = "";

    if (type === 'chat') {
      path = `screens/DynamicChat?domain=${domain}`;
    } else if (type === 'meeting') {
      path = `screens/MeetingSchedulerScreen?domain=${domain}&targetId=${target_id}`;
    } else if (type === 'certificate') {
      // NEW: Deep link specifically for certificates
      path = `screens/DynamicCourse?domain=${domain}&targetType=certificate&targetId=me`;
    } else {
      // Standard course/exercise logic
      path = `screens/DynamicCourse?domain=${domain}&targetType=${type === 'course' ? 'course' : 'exercise'}&targetId=${target_id}`;
    }
    
    const webLink = `${WEB_BASE_URL}/${path}`;
    const appLink = `${APP_SCHEME}${path}`;

    const expoPushMessages = []; // For Mobile
    const webPushTasks = [];    // For Browser
    const emailMessages = [];


    for (const user of users) {
      // --- ✨ THE FIX: Handle Private Messages (dm_) vs Normal Projects ---
      if (domain.startsWith('dm_')) {
        // If it's a private chat, only the 2 people in the domain string are allowed.
        if (!domain.includes(user.user_id)) continue; 
      } else {
        // Standard Project logic
        const userDomains = user.domains || [];
        const hasDomain = Array.isArray(userDomains) 
          ? userDomains.includes(domain) 
          : (typeof userDomains === 'string' && userDomains.includes(domain));
          
        // Block if they don't have the domain AND are not admin
        if (!hasDomain && user.role !== 'admin') continue; 
      } 

      // --- NEW: Filter by Access Control ---
      if (type === 'chat' && !allowedRoles.includes(user.role)) continue;
      if (target_user_ids && target_user_ids.length > 0 && !target_user_ids.includes(user.user_id)) continue; // Must be in target list if provided
      if (excluded_user_ids && excluded_user_ids.length > 0 && excluded_user_ids.includes(user.user_id)) continue; // Must NOT be in excluded list

      const token = user.push_token;

      if (token) {
        // --- 📱 MOBILE (EXPO) PIPELINE ---
        if (token.startsWith("ExponentPushToken")) {
          let totalUnread = 1;
          try {
            const { data: countsData, error: countsError } = await supabaseClient.rpc('get_unread_counts', { p_user_id: user.user_id });
            if (!countsError && countsData) {
              totalUnread = countsData.reduce((acc, curr) => acc + (curr.unread_count || 0), 0);
            }
          } catch (err) { console.error("Error fetching badge count:", err); }

          expoPushMessages.push({
            to: token,
            title: templates[type]?.subject || "Church Update",
            body: title_info,
            badge: totalUnread,
            sound: "default",
            channelId: "default",
            image: LOGO_URL,
            data: { url: appLink, domain, targetType: type, targetId: target_id }, 
          });
        } 
 // --- 🌐 WEB (NATIVE BROWSER) PIPELINE ---
        else if (token.startsWith("{")) {
          try {
            const subscription = JSON.parse(token);
            const webPushPromise = webpush.sendNotification(
              subscription,
              JSON.stringify({
                title: templates[type]?.subject || "Church Update",
                body: title_info,
                icon: LOGO_URL,
                data: { url: webLink, domain, targetId: target_id }, // Matches your service-worker expectations
              })
            ).catch(e => console.error(`Web Push failed for user ${user.user_id}:`, e.message));
            
            webPushTasks.push(webPushPromise);
          } catch (e) { console.error("Invalid Web Token JSON", e); }
        }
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

    // --- EXECUTION ---
    // 1. Mobile
    if (expoPushMessages.length > 0) {
      await fetch('https://exp.host/--/api/v2/push/send', { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(expoPushMessages) 
      });
    }
        // 2. Web
    if (webPushTasks.length > 0) {
      await Promise.all(webPushTasks);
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

    return new Response(JSON.stringify({ success: true, recipients: expoPushMessages.length + webPushTasks.length }), { headers: corsHeaders });
  } catch (error) {
    console.error("Global Error in Edge Function:", error.message);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: corsHeaders });
  }
});