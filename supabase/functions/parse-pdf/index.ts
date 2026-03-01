import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// 1. CRITICAL POLYFILLS
// We trick PDF.js into thinking it's running in a specific environment to prevent it from crashing.
// @ts-ignore
if (!globalThis.window) { globalThis.window = globalThis; }
// @ts-ignore
if (!globalThis.navigator) { globalThis.navigator = { userAgent: "Node" }; }

// 2. Import PDF.js
// We use version 3.4 which is known to be more stable with Deno imports than 3.11
import * as pdfjsLib from "https://esm.sh/pdfjs-dist@3.4.120";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { file_url } = await req.json();
    console.log("Processing:", file_url);

    // 3. Download
    const resp = await fetch(file_url);
    if (!resp.ok) throw new Error(`Download failed: ${resp.status}`);
    const arrayBuffer = await resp.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);

    // 4. Configure Worker (Safe Access)
    // We try to find the object whether it's on default or top level
    // @ts-ignore
    const pdfLib = pdfjsLib.default || pdfjsLib;
    
    // Disable worker loading (Force main thread)
    if (pdfLib.GlobalWorkerOptions) {
        pdfLib.GlobalWorkerOptions.workerSrc = "ignore"; 
    }

    // 5. Load Document
    const loadingTask = pdfLib.getDocument({
      data: uint8Array,
      useSystemFonts: true,
      disableFontFace: true, // Prevents font loading crashes
    });

    const doc = await loadingTask.promise;
    
    // 6. Extract
    const output = { page_count: doc.numPages, pages: [] };

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const textContent = await page.getTextContent();
      
      const items = textContent.items
        .map((item: any) => item.str)
        .filter((str: string) => str.trim().length > 0);

      const fullText = items.join(' ');
      
      output.pages.push({
        page: i,
        items: [{ type: 'text', value: fullText }]
      });
    }

    return new Response(
      JSON.stringify(output),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Parse Error:", error);
    return new Response(
      JSON.stringify({ error: `Server Error: ${error.message}` }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});