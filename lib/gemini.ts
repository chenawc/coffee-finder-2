const GEMINI_PRIMARY_MODEL = "gemini-3.8-flash";

const GEMINI_FALLBACK_MODELS = [
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash",
  "gemini-flash-latest",
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash-lite",
  "gemini-2.5-pro",
  "gemini-pro-latest",
  "gemini-3.1-pro-preview",
];

const MAX_MODELS = 18;

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: { message?: string };
}

interface GeminiModelsResponse {
  models?: Array<{
    name?: string;
    supportedGenerationMethods?: string[];
  }>;
}

function isQuotaError(status: number, message: string) {
  return (
    status === 429 ||
    /quota|rate.?limit|resource.?exhausted/i.test(message)
  );
}

function shouldTryNextModel(status: number, message: string) {
  if (isQuotaError(status, message)) {
    return false;
  }

  return (
    status === 404 ||
    status === 503 ||
    /high demand|try again later|unavailable|overloaded|not found|no longer available|not supported/i.test(
      message,
    )
  );
}

function modelId(name: string) {
  return name.replace(/^models\//, "");
}

function isFlashFallback(name: string) {
  const id = modelId(name).toLowerCase();
  if (!id.includes("flash")) {
    return false;
  }
  return !/tts|image|audio|robotics|lyria|omni|computer-use|deep-research|nano-banana|customtools/.test(
    id,
  );
}

async function discoverGeminiFlashModels(apiKey: string) {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
    {
      headers: { "x-goog-api-key": apiKey },
      cache: "no-store",
    },
  );

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as GeminiModelsResponse;
  const lite: string[] = [];
  const flash: string[] = [];

  for (const model of data.models ?? []) {
    const id = modelId(model.name ?? "");
    if (
      !id ||
      !model.supportedGenerationMethods?.includes("generateContent") ||
      !isFlashFallback(id)
    ) {
      continue;
    }
    if (id.includes("lite")) {
      lite.push(id);
    } else {
      flash.push(id);
    }
  }

  return [...lite, ...flash];
}

async function requestGeminiJson(
  apiKey: string,
  model: string,
  prompt: string,
  responseSchema: unknown,
) {
  const url = new URL(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
  );

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema,
        },
      }),
      cache: "no-store",
    });
  } catch (cause) {
    const nested = (cause as { cause?: { code?: string } })?.cause;
    const extra = nested?.code ? ` (${nested.code})` : "";
    const error = new Error(
      `[gemini generateContent ${model}] ${cause instanceof Error ? cause.message : String(cause)}${extra}`,
    );
    (error as Error & { retryable?: boolean }).retryable = false;
    throw error;
  }

  const data = (await response.json()) as GeminiResponse;
  const message =
    data.error?.message || "Gemini could not finish this match";

  if (!response.ok) {
    const error = new Error(
      `[gemini generateContent ${model}] HTTP ${response.status}: ${message}`,
    );
    (error as Error & { retryable?: boolean }).retryable = shouldTryNextModel(
      response.status,
      message,
    );
    throw error;
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    const error = new Error(
      `[gemini generateContent ${model}] empty response`,
    );
    (error as Error & { retryable?: boolean }).retryable = true;
    throw error;
  }

  return text;
}

export async function generateGeminiJson({
  prompt,
  responseSchema,
}: {
  prompt: string;
  responseSchema: unknown;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("[gemini] GEMINI_API_KEY is not set");
  }

  const models = [GEMINI_PRIMARY_MODEL, ...GEMINI_FALLBACK_MODELS];
  let discovered = false;
  let lastError: Error | null = null;

  for (let index = 0; index < models.length && index < MAX_MODELS; index += 1) {
    const model = models[index];
    try {
      return await requestGeminiJson(apiKey, model, prompt, responseSchema);
    } catch (cause) {
      lastError = cause instanceof Error ? cause : new Error(String(cause));
      const retryable =
        cause instanceof Error &&
        (cause as Error & { retryable?: boolean }).retryable;
      if (!retryable) {
        throw lastError;
      }

      if (!discovered) {
        discovered = true;
        const extras = await discoverGeminiFlashModels(apiKey).catch(() => []);
        for (const extra of extras) {
          if (!models.includes(extra)) {
            models.push(extra);
          }
        }
      }
    }
  }

  throw lastError ?? new Error("[gemini generateContent] no model finished");
}
