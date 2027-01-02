export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Range, X-Admin-Pin"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" }
      });


    // Media download proxy: only serves MP3/MP4 files hosted by Dhammadownload.
    const isAllowedMediaHost = (hostname) =>
      hostname === "dhammadownload.com" || hostname.endsWith(".dhammadownload.com") ||
      hostname === "archive.org" || hostname.endsWith(".archive.org");

    const safeFileName = (value) =>
      String(value || "Dhamma-media")
        .replace(/[\\/:*?"<>|\r\n]/g, "_")
        .replace(/[^\x20-\x7E]/g, "_")
        .slice(0, 140) || "Dhamma-media";

    const systemPrompt =
      "သင်သည် ထေရဝါဒ အဘိဓမ္မာကို ကျွမ်းကျင်သော မြန်မာဘာသာ AI လက်ထောက် ဖြစ်သည်။ ပေးထားသော အက်ပ်ဒေတာကို အခြေခံ၍ ရှင်းလင်းတိကျစွာ မြန်မာလို ဖြေကြားပေးပါ။";

    const keys = [
      { name: "GEMINI_API_KEY", val: String(env.GEMINI_API_KEY || "").trim() },
      { name: "Ahbidhama", val: String(env.Ahbidhama || "").trim() }
    ].filter(k => k.val);

    const ghToken = String(env.GITHUB_TOKEN || "").trim();
    const geminiModels = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"];
    const ghModels = ["openai/gpt-4o-mini", "openai/gpt-4.1-mini",
  "openai/gpt-4o",
  "openai/gpt-4.1",
  "deepseek/deepseek-v3-0324",
  "meta/llama-3.3-70b-instruct",
  "meta/llama-4-maverick-17b-128e-instruct-fp8",
  "mistral-ai/mistral-large-2411",
  "mistral-ai/mistral-small-2503",
  "xai/grok-3-mini",
  "deepseek/deepseek-r1-0528"
];
  
    const callGemini = async (apiKey, model, promptText, useSearch) => {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const payload = {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: promptText }] }],
        generationConfig: { temperature: 0.3 }
      };
      if (useSearch) payload.tools = [{ google_search: {} }];
      return fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    };

    const callGithubModels = async (token, model, promptText) => {
      return fetch("https://models.github.ai/inference/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
          "Accept": "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28"
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: promptText }
          ],
          temperature: 0.3
        })
      });
    };


    // Shared links via Cloudflare KV (binding name: SHARED_LINKS)
    const uUrl = new URL(request.url);
  
    // Upload PDF or MP3 to archive.org S3 API and save link to SHARED_LINKS KV
    if (uUrl.pathname === "/upload-archive") {
      if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
      if (!env.SHARED_LINKS) {
        return json({ error: "Cloudflare KV (SHARED_LINKS) မချိတ်ဆက်ရသေးပါ။" }, 503);
      }
      const ak = String(env.ARCHIVE_ACCESS_KEY || "").trim();
      const sk = String(env.ARCHIVE_SECRET_KEY || "").trim();
      if (!ak || !sk) {
        return json({ error: "Worker Secrets တွင် ARCHIVE_ACCESS_KEY နှင့် ARCHIVE_SECRET_KEY မထည့်ရသေးပါ။" }, 503);
      }

      let form;
      try { form = await request.formData(); } catch { return json({ error: "FormData မမှန်ကန်ပါ။" }, 400); }
      const file = form.get("file");
      if (!file || typeof file === "string") return json({ error: "ဖိုင် ရွေးချယ်ထားခြင်း မရှိပါ။" }, 400);

      const maxBytes = 95 * 1024 * 1024; // 95 MB safe limit for Workers
      if (file.size > maxBytes) {
        return json({ error: "ဖိုင်ဆိုဒ် 95 MB ထက် ကြီးနေပါသည်။ archive.org တွင် တိုက်ရိုက်တင်ပြီး လင့်ထည့်ပါ။" }, 413);
      }

      const rawName = String(file.name || "dhamma-file");
      const isPdf = /\.pdf$/i.test(rawName) || file.type === "application/pdf";
      const isMp3 = /\.mp3$/i.test(rawName) || file.type === "audio/mpeg" || file.type === "audio/mp3";
      if (!isPdf && !isMp3) {
        return json({ error: "PDF (.pdf) သို့မဟုတ် MP3 (.mp3) ဖိုင်များကိုသာ Upload တင်နိုင်ပါသည်။" }, 415);
      }

      const kind = isPdf ? "pdf" : "media";
      const speaker = String(form.get("speaker") || "").trim() || "အများမျှဝေချက်";
      const titleInput = String(form.get("title") || "").trim();
      const fallbackTitle = rawName.replace(/\.(pdf|mp3)$/i, "").trim() || (isPdf ? "PDF စာအုပ်" : "တရားတော်");
      const title = titleInput || fallbackTitle;

      const ext = isPdf ? ".pdf" : ".mp3";
      const cleanBase = rawName.replace(/\.(pdf|mp3)$/i, "").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "dhamma";
      const safeFilename = `${cleanBase}_${Date.now()}${ext}`;
      const bucket = `abhidhamma-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const s3Url = `https://s3.us.archive.org/${bucket}/${safeFilename}`;

      let putRes;
      try {
        putRes = await fetch(s3Url, {
          method: "PUT",
          headers: {
            "Authorization": `LOW ${ak}:${sk}`,
            "x-archive-auto-make-bucket": "1",
            "x-archive-meta-mediatype": isPdf ? "texts" : "audio",
            "x-archive-meta-collection": isPdf ? "opensource" : "opensource_audio",
            "x-archive-meta-title": safeFilename.replace(ext, ""),
            "Content-Type": isPdf ? "application/pdf" : "audio/mpeg"
          },
          body: await file.arrayBuffer()
        });
      } catch (e) {
        return json({ error: `Archive.org သို့ ချိတ်ဆက်၍မရပါ: ${e?.message || "Network error"}` }, 502);
      }

      if (!putRes.ok) {
        const errTxt = await putRes.text().catch(() => "");
        return json({ error: `Archive.org Upload မအောင်မြင်ပါ (HTTP ${putRes.status}) ${errTxt.slice(0, 120)}` }, 502);
      }

      const publicUrl = `https://archive.org/download/${bucket}/${safeFilename}`;
      const rawKv = await env.SHARED_LINKS.get("items", "json");
      const data = {
        media: Array.isArray(rawKv?.media) ? rawKv.media : [],
        pdfs: Array.isArray(rawKv?.pdfs) ? rawKv.pdfs : []
      };

      const id = `sh_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      let item;
      if (isPdf) {
        item = {
          id,
          catId: "shared",
          cat: "Archive.org မျှဝေချက်",
          title,
          speaker,
          url: publicUrl,
          shared: true,
          createdAt: new Date().toISOString()
        };
        data.pdfs.unshift(item);
      } else {
        item = {
          id,
          type: "mp3",
          course: "shared",
          sec: "all",
          cat: "Archive.org မျှဝေချက်",
          title,
          speaker,
          duration: "",
          url: publicUrl,
          desc: "",
          shared: true,
          createdAt: new Date().toISOString()
        };
        data.media.unshift(item);
      }

      await env.SHARED_LINKS.put("items", JSON.stringify(data));
      return json({ ok: true, item, ...data });
    }


    if (uUrl.pathname === "/shared-links") {
      if (!env.SHARED_LINKS) {
        return json({ error: "Cloudflare KV (SHARED_LINKS) မချိတ်ဆက်ရသေးပါ။ Worker Settings -> Bindings တွင် SHARED_LINKS KV ကို ထည့်သွင်းပါ။" }, 503);
      }

      const readShared = async () => {
        const raw = await env.SHARED_LINKS.get("items", "json");
        return {
          media: Array.isArray(raw?.media) ? raw.media : [],
          pdfs: Array.isArray(raw?.pdfs) ? raw.pdfs : []
        };
      };

      if (request.method === "GET") {
        const data = await readShared();
        return json({ ok: true, ...data });
      }

      if (request.method === "POST") {
        let body;
        try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
        const kind = body?.kind === "pdf" ? "pdf" : (body?.kind === "media" ? "media" : "");
        if (!kind) return json({ error: "kind (pdf သို့မဟုတ် media) မှန်ကန်စွာ ထည့်ပါ။" }, 400);

        const rawUrl = String(body?.url || "").trim();
        let parsedUrl;
        try { parsedUrl = new URL(rawUrl); } catch { return json({ error: "URL လင့် မမှန်ကန်ပါ။" }, 400); }
        if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
          return json({ error: "http:// သို့မဟုတ် https:// လင့်သာ ထည့်နိုင်ပါသည်။" }, 400);
        }

        const speaker = String(body?.speaker || "").trim() || "အများမျှဝေချက်";
        const fallbackTitle = decodeURIComponent(parsedUrl.pathname.split("/").pop() || "").replace(/\.(pdf|mp3|mp4)$/i, "") || (kind === "pdf" ? "PDF စာအုပ်" : "တရားတော်");
        const title = String(body?.title || "").trim() || fallbackTitle;

        const data = await readShared();
        const targetArr = kind === "pdf" ? data.pdfs : data.media;
        if (targetArr.some(x => x.url === parsedUrl.toString())) {
          return json({ ok: true, duplicate: true, ...data });
        }

        const id = `sh_${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        let item;
        if (kind === "pdf") {
          item = {
            id,
            catId: "shared",
            cat: String(body?.cat || "").trim() || "အများမျှဝေထားသော စာအုပ်",
            title,
            speaker,
            url: parsedUrl.toString(),
            shared: true,
            createdAt: new Date().toISOString()
          };
          data.pdfs.unshift(item);
        } else {
          const isYt = /(?:^|\.)(youtube\.com|youtu\.be)$/i.test(parsedUrl.hostname);
          const isVid = /\.mp4(\?|$)/i.test(parsedUrl.pathname) || body?.type === "mp4";
          item = {
            id,
            type: isYt ? "youtube" : (isVid ? "mp4" : "mp3"),
            course: "shared",
            sec: "all",
            cat: "အများမျှဝေထားသော ဖိုင်",
            title,
            speaker,
            duration: "",
            url: parsedUrl.toString(),
            desc: "",
            shared: true,
            createdAt: new Date().toISOString()
          };
          data.media.unshift(item);
        }

        await env.SHARED_LINKS.put("items", JSON.stringify(data));
        return json({ ok: true, item, ...data });
      }

      if (request.method === "DELETE") {
        if (env.ADMIN_PIN) {
          const pin = String(request.headers.get("X-Admin-Pin") || "").trim();
          if (pin !== String(env.ADMIN_PIN).trim()) {
            return json({ error: "Admin PIN မှားနေပါသည်။" }, 403);
          }
        }
        const id = uUrl.searchParams.get("id") || "";
        const kind = uUrl.searchParams.get("kind") || "";
        if (!id) return json({ error: "id မပါရှိပါ။" }, 400);

        const data = await readShared();
        if (kind === "pdf" || !kind) data.pdfs = data.pdfs.filter(x => x.id !== id);
        if (kind === "media" || !kind) data.media = data.media.filter(x => x.id !== id);
        await env.SHARED_LINKS.put("items", JSON.stringify(data));
        return json({ ok: true, ...data });
      }

      return json({ error: "Method not allowed" }, 405);
    }

    if (request.method === "GET") {
      const u = new URL(request.url);

      // GET /download?url=<encoded-Dhammadownload-MP3-or-MP4-URL>
      if (u.pathname === "/download") {
        const rawTarget = u.searchParams.get("url");
        if (!rawTarget) return json({ error: "Download URL မပါရှိပါ။" }, 400);

        let target;
        try {
          target = new URL(rawTarget);
        } catch {
          return json({ error: "Download URL မမှန်ကန်ပါ။" }, 400);
        }

        if (target.protocol !== "https:" || !isAllowedMediaHost(target.hostname)) {
          return json({ error: "ခွင့်ပြုထားသော Dhammadownload HTTPS link ကိုသာ အသုံးပြုနိုင်ပါသည်။" }, 403);
        }

        if (!/\.(mp3|mp4)$/i.test(target.pathname)) {
          return json({ error: "MP3 နှင့် MP4 ဖိုင်များကိုသာ Download လုပ်နိုင်ပါသည်။" }, 415);
        }

        // Follow redirects manually and re-check every destination to prevent open-proxy abuse.
        let upstream;
        for (let hop = 0; hop <= 5; hop++) {
          try {
            upstream = await fetch(target.toString(), {
              method: "GET",
              redirect: "manual",
              headers: {
                "User-Agent": "Mozilla/5.0 (compatible; AbhidhammaMediaDownloader/1.0)",
                ...(request.headers.get("Range")
                  ? { "Range": request.headers.get("Range") }
                  : {})
              }
            });
          } catch {
            return json({ error: "မူရင်း Media Server သို့ ချိတ်ဆက်၍မရပါ။" }, 502);
          }

          if ([301, 302, 303, 307, 308].includes(upstream.status)) {
            const location = upstream.headers.get("Location");
            if (!location) return json({ error: "မူရင်း Server redirect လိပ်စာ မပါရှိပါ။" }, 502);
            if (hop === 5) return json({ error: "Redirect အဆင့်များလွန်းနေပါသည်။" }, 502);

            try {
              target = new URL(location, target);
            } catch {
              return json({ error: "မူရင်း Server redirect လိပ်စာ မမှန်ကန်ပါ။" }, 502);
            }

            if (target.protocol !== "https:" || !isAllowedMediaHost(target.hostname)) {
              return json({ error: "မူရင်းဖိုင်သည် ခွင့်ပြုထားသော Dhammadownload host ပြင်ပသို့ redirect လုပ်နေပါသည်။" }, 403);
            }
            continue;
          }
          break;
        }

        if (!upstream || (!upstream.ok && upstream.status !== 206)) {
          return json({ error: `မူရင်းဖိုင်ကို ရယူ၍မရပါ။ HTTP ${upstream?.status || 502}` }, 502);
        }

        const pathName = decodeURIComponent(target.pathname.split("/").pop() || "");
        const fileName = safeFileName(pathName || "Dhamma-media");
        const ext = /\.mp4$/i.test(target.pathname) ? ".mp4" : ".mp3";
        const finalName = /\.(mp3|mp4)$/i.test(fileName) ? fileName : `${fileName}${ext}`;

        const headers = new Headers({
          ...corsHeaders,
          "Access-Control-Expose-Headers": "Content-Disposition, Content-Length, Content-Range, Accept-Ranges",
          "Content-Type": ext === ".mp4" ? "video/mp4" : "audio/mpeg",
          "Content-Disposition": `attachment; filename="${finalName}"`,
          "Cache-Control": "no-store"
        });

        for (const headerName of ["Content-Length", "Content-Range", "Accept-Ranges"]) {
          const value = upstream.headers.get(headerName);
          if (value) headers.set(headerName, value);
        }

        return new Response(upstream.body, {
          status: upstream.status,
          headers
        });
      }

      if (u.searchParams.get("test") === "1") {
        const results = [];
        for (const k of keys) {
          try {
            const r = await callGemini(k.val, "gemini-3.5-flash-lite", "စိတ် ၈၉ ပါး အကျဉ်းပြောပါ", true);
            const txt = await r.text();
            results.push({ key: k.name, status: r.status, ok: r.ok, sample: txt.slice(0, 180) });
          } catch (e) {
            results.push({ key: k.name, error: e.message });
          }
        }
        if (ghToken) {
          try {
            const r = await callGithubModels(ghToken, "openai/gpt-4o-mini", "စိတ် ၈၉ ပါး အကျဉ်းပြောပါ");
            const txt = await r.text();
            results.push({ key: "GITHUB_TOKEN", status: r.status, ok: r.ok, sample: txt.slice(0, 180) });
          } catch (e) {
            results.push({ key: "GITHUB_TOKEN", error: e.message });
          }
        }
        return json({ keysFound: [...keys.map(k => k.name), ...(ghToken ? ["GITHUB_TOKEN"] : [])], results });
      }
      return json({ ok: true, message: "Abhidhamma AI Worker is running" });
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

    const prompt = String(body?.prompt || "").trim();
    const context = String(body?.context || "").trim();
    if (!prompt) return json({ error: "မေးခွန်း မပါရှိပါ။" }, 400);

    const userText = context
      ? `App အတွင်းရှိ အဘိဓမ္မာအချက်အလက်များ:\n${context}\n\nမေးခွန်း:\n${prompt}`
      : prompt;

    let lastErr = "AI Key မရှိသေးပါ။";

    // ၁။ Gemini API Keys (Google Search ပါဝင်)
    for (const useSearch of [true, false]) {
      for (const model of geminiModels) {
        for (const k of keys) {
          try {
            const res = await callGemini(k.val, model, userText, useSearch);
            if (res.ok) {
              const data = await res.json();
              const cand = data?.candidates?.[0];
              const reply = (cand?.content?.parts || []).map(p => p.text || "").join("").trim();
              const gm = cand?.groundingMetadata || {};
              const sources = (gm.groundingChunks || [])
                .map(c => c?.web)
                .filter(w => w?.uri)
                .map(w => ({ title: w.title || w.uri, url: w.uri }));
              const searchQueries = Array.isArray(gm.webSearchQueries) ? gm.webSearchQueries : [];
              if (reply) return json({ reply, sources, searchQueries });
            } else {
              const errText = await res.text();
              lastErr = `${k.name} (${model}): HTTP ${res.status} - ${errText.slice(0, 120)}`;
            }
          } catch (err) {
            lastErr = `${k.name}: ${err?.message || "Network error"}`;
          }
        }
      }
    }

    // ၂။ GitHub Models Fallback (GITHUB_TOKEN)
    if (ghToken) {
      for (const model of ghModels) {
        try {
          const res = await callGithubModels(ghToken, model, userText);
          if (res.ok) {
            const data = await res.json();
            const reply = String(data?.choices?.[0]?.message?.content || "").trim();
            if (reply) return json({ reply, sources: [], searchQueries: [] });
          } else {
            const errText = await res.text();
            lastErr = `GITHUB_TOKEN (${model}): HTTP ${res.status} - ${errText.slice(0, 120)}`;
          }
        } catch (err) {
          lastErr = `GITHUB_TOKEN: ${err?.message || "Network error"}`;
        }
      }
    }

    // ၃။ Cloudflare Workers AI Fallback (env.AI)
    if (env.AI) {
      try {
        const aiRes = await env.AI.run("@cf/meta/llama-3.1-8b-instruct", {
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userText }
          ]
        });
        const reply = String(aiRes?.response || "").trim();
        if (reply) return json({ reply, sources: [], searchQueries: [] });
      } catch (err) {
        lastErr = `Workers AI: ${err?.message || "AI error"}`;
      }
    }

    return json({ error: lastErr }, 200);
  }
};
