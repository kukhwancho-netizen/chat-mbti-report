/**
 * 멘탈제갈량 상세 리포트 결제 승인 서버 (Cloudflare Workers)
 *
 * 배포 절차:
 *   1. Cloudflare 계정 가입(형님) → wrangler 로그인
 *   2. 토스페이먼츠 가입 → 시크릿 키 발급
 *   3. wrangler secret put TOSS_SECRET_KEY  (시크릿 키 붙여넣기)
 *   4. wrangler deploy
 *   5. index.html의 WORKERS_URL에 배포 URL 주입
 *
 * 엔드포인트:
 *   POST /payments/confirm  { paymentKey, orderId, amount }
 *     - 토스페이먼츠 /v1/payments/confirm 호출(Basic Auth)
 *     - amount === 500 검증(위변조 방지)
 *     - 승인 성공 시 결제 영수증(paidAt, orderId, amount) 반환
 *
 * 원칙: 대화 텍스트·출생 정보를 이 서버에서 저장·요청하지 않는다(결제 검증만).
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // 허용 목록(ALLOWED_ORIGIN, 쉼표 구분)에 없는 브라우저 출처는 막는다. 목록이 비어 있으면 모든 브라우저 출처를 막는다(fail-closed).
    if (request.method === "OPTIONS") {
      return new Response(null, { status: originAllowed(request, env) ? 204 : 403, headers: cors(request, env) });
    }
    if (request.headers.get("Origin") && !originAllowed(request, env)) {
      return json(request, env, { ok: false, error: "origin not allowed" }, 403);
    }
    if (url.pathname === "/payments/portone/unlock" && request.method === "POST") {
      try {
        if (!env?.UNLOCK_TOKEN_SECRET || env.PORTONE_MODE === "sandbox") return json(request, env, { ok: false }, 503);
        const { token, orderId } = await request.json();
        if (typeof token !== "string" || !/^[A-Za-z0-9_-]{16,1536}\.[A-Za-z0-9_-]{16,128}$/.test(token) || typeof orderId !== "string") throw new Error();
        const [payload, signature] = token.split(".");
        const decode = value => atob(value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4));
        const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.UNLOCK_TOKEN_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
        const bytes = Uint8Array.from(decode(signature), c => c.charCodeAt(0));
        if (!await crypto.subtle.verify("HMAC", key, bytes, new TextEncoder().encode(payload))) throw new Error();
        const claims = JSON.parse(decode(payload));
        const safe = v => typeof v === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(v);
        const now = Date.now();
        if (!claims || claims.mode !== "live" || claims.scope !== "report:read" || claims.intent !== "paid-report" ||
            !safe(claims.orderId) || !safe(claims.paymentId) || claims.orderId !== orderId ||
            !["tosspay", "kakaopay"].includes(claims.provider) || claims.amount !== 500 ||
            !Number.isSafeInteger(claims.issuedAt) || !Number.isSafeInteger(claims.expiresAt) ||
            claims.expiresAt - claims.issuedAt !== 86400000 || claims.issuedAt > now + 300000 || now >= claims.expiresAt) throw new Error();
        return json(request, env, { ok: true, claims }, 200);
      } catch { return json(request, env, { ok: false }, 400); }
    }
    if (url.pathname === "/payments/portone/verify" && request.method === "POST") {
      try {
        const { paymentId, orderId, provider, amount } = await request.json();
        const safeId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
        if (!safeId(paymentId) || !safeId(orderId) || !["tosspay", "kakaopay"].includes(provider) || amount !== 500) {
          return json(request, env, { ok: false, error: "invalid payment details" }, 400);
        }
        const sandbox = env && env.PORTONE_MODE === "sandbox";
        let approvedAt = new Date().toISOString();
        if (!sandbox) {
          if (!env?.PORTONE_API_SECRET || !env?.UNLOCK_TOKEN_SECRET || !env?.PORTONE_STORE_ID || !env?.PORTONE_TOSSPAY_CHANNEL_KEY || !env?.PORTONE_KAKAOPAY_CHANNEL_KEY) return json(request, env, { ok: false, error: "payment verification secrets not configured" }, 503);
          const response = await fetch("https://api.portone.io/payments/" + encodeURIComponent(paymentId), {
            headers: { Authorization: "PortOne " + env.PORTONE_API_SECRET }
          });
          if (!response.ok) return json(request, env, { ok: false, error: "payment verification failed" }, 400);
          const payment = await response.json();
          let customData = payment.customData;
          if (typeof customData === "string") {
            try { customData = JSON.parse(customData); } catch { customData = null; }
          }
          const expectedProvider = provider === "tosspay" ? "TOSSPAY" : "KAKAOPAY";
          const expectedChannel = provider === "tosspay" ? env.PORTONE_TOSSPAY_CHANNEL_KEY : env.PORTONE_KAKAOPAY_CHANNEL_KEY;
          if (payment.currency !== "KRW" || payment.method?.type !== "PaymentMethodEasyPay" || payment.method?.provider !== expectedProvider || payment.channel?.key !== expectedChannel || payment.status !== "PAID" || payment.id !== paymentId || payment.amount?.total !== 500 ||
              (env.PORTONE_STORE_ID && payment.storeId !== env.PORTONE_STORE_ID) ||
              customData?.orderId !== orderId) {
            return json(request, env, { ok: false, error: "payment verification failed" }, 400);
          }
          const paidAt = Date.parse(payment.paidAt);
          if (!Number.isSafeInteger(paidAt) || paidAt > Date.now() + 300000 || Date.now() >= paidAt + 86400000) return json(request, env, { ok: false, error: "invalid or expired payment time" }, 400);
          approvedAt = payment.paidAt;
        }
        const issuedAt = sandbox ? Date.now() : Date.parse(approvedAt);
        const claims = { orderId, paymentId, provider, amount: 500, issuedAt, expiresAt: issuedAt + 86400000, mode: sandbox ? "sandbox" : "live", scope: "report:read", intent: "paid-report" };
        const payload = btoa(JSON.stringify(claims)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.UNLOCK_TOKEN_SECRET || "sandbox-demo-only"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
        const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
        const unlockToken = payload + "." + btoa(String.fromCharCode(...signature)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        return json(request, env, { ok: true, mode: claims.mode, orderId, paymentId, provider, amount: 500, approvedAt, unlockToken }, 200);
      } catch {
        return json(request, env, { ok: false, error: "invalid request" }, 400);
      }
    }
    if (url.pathname === "/payments/confirm" && request.method === "POST") {
      try {
        const body = await request.json();
        const { paymentKey, orderId, amount } = body;
        if (!paymentKey || !orderId) return json(request, env, { ok: false, error: "missing fields" }, 400);
        if (amount !== 500) return json(request, env, { ok: false, error: "amount mismatch" }, 400);

        const res = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
          method: "POST",
          headers: {
            Authorization: "Basic " + btoa(env.TOSS_SECRET_KEY + ":"),
            "Content-Type": "application/json",
            "Idempotency-Key": orderId
          },
          body: JSON.stringify({ paymentKey, orderId, amount })
        });
        const result = await res.json();
        if (!res.ok) return json(request, env, { ok: false, error: result.message || "confirm failed", code: result.code }, 400);
        if (result.totalAmount !== 500) return json(request, env, { ok: false, error: "amount mismatch after confirm" }, 400);

        return json(request, env, {
          ok: true,
          orderId: result.orderId,
          approvedAt: result.approvedAt,
          receiptUrl: result.receipt ? result.receipt.url : null
        }, 200);
      } catch (e) {
        return json(request, env, { ok: false, error: e.message }, 500);
      }
    }
    return json(request, env, { ok: false, error: "not found" }, 404);
  }
};

function allowedOrigins(env) {
  return String((env && env.ALLOWED_ORIGIN) || "").split(",").map(v => v.trim()).filter(Boolean);
}

function originAllowed(request, env) {
  const origin = request ? request.headers.get("Origin") : null;
  return !!origin && allowedOrigins(env).includes(origin);
}

function cors(request, env) {
  // 정확히 일치하는 허용 출처에만 그 출처를 돌려준다. "*"나 요청 출처 그대로 돌려주기는 하지 않는다.
  const headers = {
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
  if (originAllowed(request, env)) headers["Access-Control-Allow-Origin"] = request.headers.get("Origin");
  return headers;
}

function json(request, env, obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(request, env) }
  });
}
