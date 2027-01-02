export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const json = (data, status = 200) => new Response(JSON.stringify(data), {
      status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" }
    });

    // ---- Shared notes (ကျောင်းသားမှတ်စု) ----
    const nu = new URL(request.url);
    if (nu.pathname === "/notes" || nu.pathname === "/notes/admin") {
      const kv = env.SHARED_LINKS;
      if (!kv) return json({ error: "SHARED_LINKS missing" }, 500);
      const approved = (await kv.get("notes:approved", "json")) || {};
      if (request.method === "GET") return json({ approved });
      const b = await request.json().catch(() => ({}));

      if (nu.pathname === "/notes") {
        const id = String(b.id || "").replace(/[^a-z0-9]/gi, "").slice(0, 20);
        const term = String(b.term || "").slice(0, 100);
        const text = String(b.text || "").trim().slice(0, 1000);
        if (!id || !term) return json({ error: "bad request" }, 400);
        const k = `np:${id}:${term}`;
        if (!text) { await kv.delete(k); return json({ ok: true }); }
        const isNew = !(await kv.get(k));
        await kv.put(k, JSON.stringify({ id, term, text, t: Date.now() }));
        if (isNew && env.TG_TOKEN && env.TG_CHAT) {
          await fetch(`https://api.telegram.org/bot${env.TG_TOKEN}/sendMessage`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: env.TG_CHAT, text: `မှတ်စုအသစ် - ${term}\n${text}` })
          }).catch(() => {});
        }
        return json({ ok: true });
      }

      if (!env.ADMIN_PIN || b.key !== env.ADMIN_PIN) return json({ error: "wrong key" }, 401);
      if (b.action === "ok" || b.action === "no") {
        const k = String(b.k || "");
        const p = k.startsWith("np:") && (await kv.get(k, "json"));
        if (!p || p.t !== b.t) return json({ error: "မှတ်စု ပြောင်းသွားပါပြီ၊ ပြန်ကြည့်ပါ" }, 409);
        if (b.action === "ok") {
          (approved[p.term] ||= {})[p.id] = p.text;
          await kv.put("notes:approved", JSON.stringify(approved));
        }
        await kv.delete(k);
      }
      if (b.action === "remove" && approved[b.term]) {
        delete approved[b.term][b.author];
        await kv.put("notes:approved", JSON.stringify(approved));
      }
      const { keys } = await kv.list({ prefix: "np:", limit: 100 });
      const pending = (await Promise.all(keys.map(async ({ name }) => {
        const p = await kv.get(name, "json");
        return p && name !== b.k ? { ...p, k: name } : null;
      }))).filter(Boolean);
      return json({ pending, approved });
    }

    return json({ error: "not found" }, 404);
  }
};
