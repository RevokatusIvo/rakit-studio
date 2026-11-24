# Model adapters

Model identifiers and account access change over time. Rakit does not hardcode a
premium-model entitlement or proxy somebody else's subscription. Add a provider
configuration for any model implementing one of the supported protocols.

## Request/response contracts

- Anthropic: POST `{base}/messages`, system string, user/assistant text/image
  blocks, x-api-key, configurable anthropic-version and workspace header. Extract
  text blocks and reported input/output tokens. Detect max_tokens termination.
- Gemini: POST `{base}/models/{model}:generateContent`, systemInstruction,
  contents with user/model roles, text/inlineData parts, x-goog-api-key. Ignore
  thought parts and detect MAX_TOKENS. Endpoint model names are URI-encoded.
- OpenAI Responses: POST `{base}/responses`, instructions plus input items,
  store=false and max_output_tokens. Extract output_text blocks and reject
  incomplete/failed responses.
- Chat Completions: POST `{base}/chat/completions`, system plus conversation,
  custom model ID, image_url where applicable, and configurable max_tokens or
  max_completion_tokens. Detect length termination.
- Ollama: POST `{base}/api/chat`, stream=false, system/conversation, optional
  base64 images and options.num_predict. Read message.content and eval counts.

Temperature is not forced onto APIs/models that may reject it. For those providers,
set it explicitly in advanced JSON if supported. Ollama exposes it directly.
Advanced parameters cannot replace model, messages, instructions, tools or storage
behavior; supported provider-specific reasoning/generation parameters can be added.
The adapter is intentionally text/artifact focused, without tool execution.

## Verification boundary

Tests assert all native request shapes, image mappings, response extraction,
truncation and errors. API integration tests perform actual HTTP requests to a
local fake provider. They do not use real provider keys. No live Claude/OpenAI/
Gemini/Ollama inference was performed during repository construction; configure
your own accessible model and run the explicit connection test. This distinguishes
protocol support from claiming every commercial model was tested.

## Official references checked during implementation

- [Anthropic Messages](https://platform.claude.com/docs/en/api/messages/create)
- [Anthropic authentication](https://platform.claude.com/docs/en/manage-claude/authentication)
- [Anthropic API versioning](https://platform.claude.com/docs/en/api/versioning)
- [OpenAI Responses](https://developers.openai.com/api/reference/resources/responses/methods/create)
- [OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)
- [Gemini generateContent](https://ai.google.dev/api/generate-content)
- [Ollama chat](https://docs.ollama.com/api/chat)
- [Node SQLite](https://nodejs.org/api/sqlite.html)
- [Vinext](https://github.com/cloudflare/vinext)

## Research provenance

The workflow was informed by public product descriptions at
[NgodingPakeAI](https://www.ngodingpakeai.com/) and its
[pricing page](https://www.ngodingpakeai.com/pricing), plus the creator's
[public agent integration documentation](https://github.com/RafiulM/raf-store/blob/main/AGENTS.md).
The reconstruction uses original prompts, code and brand. No paid account,
private endpoint, proprietary source, model key, coaching material or private
prompt was accessed. Billing/community services belong to their respective
products and are not represented as features of this independent open-source app.
