import "server-only";

import { createGithubTransport } from "@/lib/github";
import { loadGraveyard } from "@/lib/graveyard-loader";
import { buildGraveyardPayload, mapLoadError } from "@/lib/graveyard-payload";
import {
  createBucketLimiter,
  GRAVEYARD_ROUTE_BUCKET,
  requestIp,
  type BucketLimiter,
} from "@/lib/ratelimit";
import { createUpstashRedis, createUpstashStore } from "@/lib/ratelimit-store";

const LIMIT = 60;
const WINDOW_MS = 3_600_000;

function json(
  status: number,
  body: unknown,
  extra?: Record<string, string>,
): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", ...extra },
  });
}

// One limiter per server instance so the in-memory fallback keeps its counts.
let limiterPromise: Promise<BucketLimiter> | null = null;
function getLimiter(): Promise<BucketLimiter> {
  limiterPromise ??= createUpstashRedis().then((redis) =>
    createBucketLimiter(redis ? createUpstashStore(redis) : null, Date.now, {
      bucket: GRAVEYARD_ROUTE_BUCKET,
      limit: LIMIT,
      windowMs: WINDOW_MS,
    }),
  );
  return limiterPromise;
}

export async function GET(
  request: Request,
  ctx: { params: Promise<{ owner: string }> },
): Promise<Response> {
  try {
    const { owner } = await ctx.params;

    const verdict = await (await getLimiter()).consume(requestIp(request));
    if (!verdict.ok) {
      return json(
        429,
        { error: "rate-limited" },
        { "Retry-After": String(Math.max(1, Math.ceil(verdict.retryAfter))) },
      );
    }

    const result = await loadGraveyard(owner, {
      transport: createGithubTransport(),
      cache: await createUpstashRedis(),
    });

    if (result.ok) {
      return json(
        200,
        buildGraveyardPayload(owner, result.value, new Date().toISOString()),
      );
    }

    const mapped = mapLoadError(result.error, Date.now());
    return json(
      mapped.status,
      mapped.body,
      mapped.retryAfter === undefined
        ? undefined
        : { "Retry-After": String(mapped.retryAfter) },
    );
  } catch {
    console.error("[graveyard] request failed");
    return json(502, { error: "server-error" });
  }
}
