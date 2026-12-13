import OpenAI from 'openai';

// Nebius Token Factory (OpenAI-compatible). Key comes from backend/.env locally, Lambda env in AWS.
// The client is built lazily so the env file is loaded before it reads the key.
let client: OpenAI | undefined;
function getClient(): OpenAI {
  client ??= new OpenAI({
    apiKey: process.env.NEBIUS_API_KEY,
    baseURL: process.env.NEBIUS_BASE_URL ?? 'https://api.tokenfactory.nebius.com/v1',
    timeout: 60_000,
    maxRetries: 1,
  });
  return client;
}

export function modelId(): string {
  return process.env.NEBIUS_MODEL ?? 'deepseek-ai/DeepSeek-V4.1-Flash-1017-fast';
}

/** Streams the model's text for one request; yields text chunks as they arrive. */
export async function* streamText(system: string, userJson: string, maxTokens = 1500): AsyncGenerator<string> {
  const stream = await getClient().chat.completions.create({
    model: modelId(),
    stream: true,
    max_tokens: maxTokens,
    temperature: 0.7,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: userJson },
    ],
    // Nebius-specific: thinking models answer empty or take 10-50 s otherwise (found in openui-connector).
    // @ts-expect-error passed through to the server
    chat_template_kwargs: { thinking: false },
  });
  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content;
    if (text) yield text;
  }
}
