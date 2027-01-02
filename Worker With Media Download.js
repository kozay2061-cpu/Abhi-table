export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Range, X-Device-Id"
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
      hostname === "dhammadownload.com" || hostname.endsWith(".dhammadownload.com");

    const safeFileName = (value) =>
      String(value || "Dhamma-media")
        .replace(/[\\/:*?"<>|\r\n]/g, "_")
        .replace(/[^\x20-\x7E]/g, "_")
        .slice(0, 140) || "Dhamma-media";

    const safeSyncKey = (raw) => {
      const cleaned = String(raw || "default")
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 64);
      return `sync:${cleaned || "default"}`;
    };

    const systemPrompt =
      "သင်သည် ထေရဝါဒ အဘိဓမ္မာ (အဘိဓမ္မတ္ထသင်္ဂြိုဟ်) ကို ကျွမ်းကျင်သော မြန်မာဘာသာ AI လက်ထောက် ဆရာဖြစ်သည်။ " +
      "အသုံးပြုသူက အတိုချုံးမေးသည်မှတစ်ပါး အမြဲတမ်း ပြည့်စုံကျယ်ပြန့်စွာ၊ နားလည်လွယ်အောင် အောက်ပါအတိုင်း ခေါင်းစဉ်ခွဲ၍ မြန်မာလို ဖြေကြားပေးပါ- " +
      "(၁) အဓိကအဓိပ္ပာယ်နှင့် ပါဠိဝေါဟာရ/အနက်၊ " +
      "(၂) အဘိဓမ္မတ္ထသင်္ဂြိုဟ်နည်းအရ အရေအတွက်နှင့် အမျိုးအစားခွဲခြားပုံ (စာရင်း/အချက်အလက်များဖြင့်)၊ " +
      "(၃) လက်တွေ့နားလည်လွယ်သော ဥပမာများနှင့် ဆက်စပ်ရှင်းလင်းချက်၊ " +
      "(၄) စာမေးပွဲအတွက် မှတ်သားဖွယ် အနှစ်ချုပ်။ " +
      "ပေးထားသော အက်ပ်ဒေတာကို အခြေခံ၍ တိကျမှန်ကန်စွာ ဖြေကြားပါ။";

    const keys = [
      { name: "GEMINI_API_KEY", val: String(env.GEMINI_API_KEY || "").trim() },
      { name: "Ahbidhama", val: String(env.Ahbidhama || "").trim() }
    ].filter(k => k.val);

    const ghToken = String(env.GITHUB_TOKEN || "").trim();
    const geminiModels = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"];
    const ghModels = [
      "openai/gpt-4o-mini",
      "openai/gpt-4.1-mini",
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
        generationConfig: { temperature: 0.35, maxOutputTokens: 4096 }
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
          temperature: 0.35,
          max_tokens: 4096
        })
      });
    };

    const u = new URL(request.url);

    // =========================================================================
    // GET routes
    // =========================================================================
    if (request.method === "GET") {
      // GET /exams — returns { questions: [...] } for API_CONFIG.examUrl
      // Optional KV binding name: KV_BINDING (key: "exams")
      if (u.pathname === "/exams") {
        if (env.KV_BINDING) {
          try {
            const stored = await env.KV_BINDING.get("exams", "json");
            if (Array.isArray(stored)) return json({ questions: stored });
            if (stored && Array.isArray(stored.questions)) return json(stored);
          } catch (err) {
            return json({ questions: [], error: err?.message || "KV read error" }, 200);
          }
        }
        return json({
          questions: [],
          note: "KV_BINDING binding (key: 'exams') ထည့်သွင်းပြီး Quiz မေးခွန်းသစ်များ တင်နိုင်ပါသည်။"
        });
      }

      // GET /sync?deviceId=<id> — loads saved progress from KV_BINDING
      if (u.pathname === "/sync") {
        if (!env.KV_BINDING) {
          return json({ ok: true, stored: false, data: null, note: "KV_BINDING binding မချိတ်ရသေးပါ။" });
        }
        const deviceId = u.searchParams.get("deviceId") || request.headers.get("X-Device-Id") || "default";
        try {
          const data = await env.KV_BINDING.get(safeSyncKey(deviceId), "json");
          return json({ ok: true, stored: Boolean(data), data: data || null });
        } catch (err) {
          return json({ ok: false, error: err?.message || "KV read error" }, 500);
        }
      }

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
        return json({
          keysFound: [...keys.map(k => k.name), ...(ghToken ? ["GITHUB_TOKEN"] : [])],
          kvBound: Boolean(env.KV_BINDING),
          results
        });
      }

      return json({
        ok: true,
        message: "Abhidhamma AI Worker is running",
        routes: ["/ask-ai (POST)", "/exams (GET)", "/sync (GET/POST)", "/download (GET)"]
      });
    }

    if (request.method !== "POST") {
      return json({ error: "Method not allowed" }, 405);
    }

    let body;
    try { body = await request.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

    // =========================================================================
    // POST /sync — saves user progress JSON to Cloudflare KV (env.KV_BINDING)
    // =========================================================================
    if (u.pathname === "/sync") {
      const deviceId = body?.deviceId || request.headers.get("X-Device-Id") || "default";
      const updatedAt = new Date().toISOString();
      if (!env.KV_BINDING) {
        return json({
          ok: true,
          stored: false,
          updatedAt,
          message: "KV_BINDING binding မချိတ်ရသေးသဖြင့် localStorage တွင်သာ သိမ်းထားပါသည်။"
        });
      }
      try {
        await env.KV_BINDING.put(safeSyncKey(deviceId), JSON.stringify({ ...body, updatedAt }));
        return json({ ok: true, stored: true, updatedAt });
      } catch (err) {
        return json({ ok: false, error: err?.message || "KV write error" }, 500);
      }
    }

    // =========================================================================
    // POST / (or /ask-ai) — AI Assistant
    // =========================================================================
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