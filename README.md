# Origina Lead Agent

Portfolio-grade conversational AI MVP for financial lead qualification and follow-up, built for a WhatsApp-style channel with a simulated voice layer, conversation memory, internal tools, CRM mock, human handoff, backend API, and complete traceability.

## Why this project exists

This repository is intentionally small but credible. It is designed as a realistic take-home style system for a `Conversational AI Engineer` role focused on:

- Voice and chat agents
- WhatsApp conversational flows
- Memory and state management
- API/backend engineering
- CRM and internal tool integration
- Human handoff
- Applied LLM product work

The business scenario is financial lead origination and follow-up.

## MVP Narrative

`Origina Lead Agent` acts as a first-line conversational agent for inbound leads interested in financial products such as a personal loan.

It can:

- receive inbound messages through a WhatsApp-like webhook mock
- expose a lightweight browser UI for chat and voice demo
- identify whether the user needs information, a quote, or follow-up
- ask qualification questions
- capture lead data incrementally
- handle simple objections
- maintain short-term memory across turns
- call internal tools from LangChain
- sync a lead into a mock CRM
- request human handoff when needed
- expose all interactions through a clean backend API

The voice layer is intentionally simulated through STT/TTS abstractions to show how the same orchestration could extend into Voice AI without turning the MVP into infrastructure-heavy demo ware.

## Tech Stack

- Node.js 24+
- TypeScript
- Fastify
- SQLite via built-in `node:sqlite`
- Zod
- LangChain JS v1
- Ollama by default for zero-cost local inference
- Vitest

## Where LangChain is used

LangChain is not included as decoration. It is used in four concrete places:

1. Agent loop orchestration via `createAgent`
2. Internal tool definitions for lead updates, CRM sync, notes, and handoff
3. Structured output enforcement via `toolStrategy(...)`
4. Provider abstraction so the app can run with `Ollama` or `OpenAI-compatible` chat models

This keeps the design easy to explain in interviews:

- LangChain handles the model + tool loop
- the application code owns business rules, persistence, memory, APIs, and traceability

## Architecture

```text
WhatsApp Mock Webhook / Voice Mock / API
                |
                v
         Fastify Routes
                |
                v
    ConversationOrchestrator Service
                |
        +-------+--------+
        |                |
        v                v
 LangChain Agent     SQLite Repositories
  - tools            - conversations
  - structured JSON  - messages
  - provider layer   - leads
                     - crm_records
                     - handoff_requests
                     - event_logs
                |
                v
         CRM Mock / Handoff
```

## Conversation Flow

1. Inbound message hits `/webhooks/whatsapp/inbound` or `/api/messages`
2. The conversation and lead are loaded from SQLite
3. The user message is persisted
4. Recent messages + memory summary + lead snapshot are injected into the LangChain agent
5. The agent can call internal tools:
   - `update_lead_profile`
   - `sync_crm_record`
   - `request_human_handoff`
   - `append_conversation_note`
6. The agent returns a structured JSON decision
7. The app updates memory, lead status, logs, and assistant response
8. The API returns both the natural-language reply and the decision trace

## Lead States

- `new`
- `contacted`
- `qualifying`
- `qualified`
- `nurturing`
- `pending_human`
- `handed_off`
- `closed_lost`

## Supported Intents

- `information`
- `quote`
- `follow_up`
- `objection`
- `unknown`

## Handled Objections

- rate too high
- not ready yet
- comparing options
- privacy concern
- no time
- already working with a human agent

## Project Structure

```text
src/
  agent/
  config/
  db/
  domain/
  providers/
  repositories/
  routes/
  services/
  shared/
tests/
data/
```

## API Endpoints

### `GET /health`

Simple health check.

### `POST /api/messages`

Generic inbound channel for local testing.

Request:

```json
{
  "channel": "api",
  "contactId": "5215512345678",
  "message": "Hola, quiero cotizar un préstamo personal de 80 mil pesos"
}
```

Response shape:

```json
{
  "conversationId": "uuid",
  "lead": {
    "id": "uuid",
    "status": "qualifying",
    "intent": "quote"
  },
  "response": {
    "assistantMessage": "Claro. Para orientarte mejor, ¿cuánto necesitas y cuál es tu ingreso mensual aproximado?",
    "intent": "quote",
    "interestLevel": "high",
    "leadStatus": "qualifying",
    "shouldHandoff": false
  }
}
```

### `POST /webhooks/whatsapp/inbound`

Mock WhatsApp-compatible webhook.

Request:

```json
{
  "from": "5215512345678",
  "text": "Quiero seguimiento de mi solicitud"
}
```

Response:

```json
{
  "provider": "whatsapp_mock",
  "inboundAccepted": true,
  "outboundMessage": {
    "to": "5215512345678",
    "text": "Con gusto. ¿Me compartes tu nombre y el producto que estás revisando?"
  },
  "decision": {
    "intent": "follow_up"
  }
}
```

### `POST /api/voice/simulate-turn`

Voice simulation through STT/TTS abstractions.

Request:

```json
{
  "contactId": "voice-user-001",
  "transcript": "Hola, me interesa saber si puedo aplicar a un crédito",
  "audioCodec": "text/mock"
}
```

Response:

```json
{
  "channel": "voice_mock",
  "stt": {
    "text": "Hola, me interesa saber si puedo aplicar a un crédito",
    "provider": "mock-stt"
  },
  "agent": {
    "replyText": "Sí. Para orientarte rápido, ¿buscas información general o una cotización?",
    "decision": {
      "intent": "information"
    }
  },
  "tts": {
    "provider": "mock-tts",
    "audioPreview": "AUDIO_PREVIEW:Sí. Para orientarte rápido..."
  }
}
```

### `GET /api/leads`

List all leads.

### `GET /api/crm/records`

List CRM mock records.

### `GET /api/handoffs`

List open human handoff requests.

### `GET /api/conversations/:conversationId`

Returns conversation memory, messages, and event log trail.

## Memory Strategy

This project uses intentionally simple memory:

- recent message window from SQLite
- persistent `conversation.memory_json`
- structured summary updated after every turn
- known facts map
- open questions array

This is enough to demonstrate memory in product terms without pulling in a heavier graph/memory architecture that would be difficult to justify for an MVP.

## Mock Integrations

### WhatsApp

Simulated through `/webhooks/whatsapp/inbound`.

### CRM

Local SQLite table `crm_records` acts as the CRM mock. The agent syncs records through a tool call, not through direct route logic, to show agent-driven internal actions.

### Voice

The voice layer uses:

- `MockSttProvider` to turn incoming transcript payloads into text
- `MockTtsProvider` to turn the assistant response into an `audioPreview`

For the browser demo, the web UI uses:

- `SpeechRecognition` / `webkitSpeechRecognition` for microphone capture and browser-side speech-to-text
- `speechSynthesis` for speaking assistant replies

This keeps the MVP low-cost while still allowing a real mic-driven demo in supported browsers such as Chrome and Edge.

This demonstrates the interface boundaries for future real integrations with Whisper, Vosk, Piper, Coqui TTS, Twilio Voice, Deepgram, Cartesia, ElevenLabs, or a SIP layer.

## Local Run

This repo targets `Node 24+` so it can use the built-in `node:sqlite` driver and avoid native compilation issues during local setup.

1. Install dependencies

```bash
npm install
```

2. Copy env file

```bash
cp .env.example .env
```

3. Start Ollama locally and pull a model

```bash
ollama serve
ollama pull qwen2.5:7b-instruct
```

4. Run the app

```bash
npm run dev
```

5. Open the UI

```text
http://127.0.0.1:3000
```

6. Run tests

```bash
npm test
```

## Suggested Demo Script

1. Send a new inbound WhatsApp-style message requesting a quote
2. Show the lead becoming `qualifying`
3. Continue the conversation with income and amount details
4. Show a CRM mock record being created
5. Trigger a handoff case with a privacy concern or high-intent ready lead
6. Open `/api/conversations/:conversationId` and show the full trace
7. Repeat the same flow via `/api/voice/simulate-turn`

## Interview Framing

Do say:

- this is a focused MVP, not an enterprise platform
- LangChain is used for agent/tool orchestration and structured responses
- business rules and persistence stay in application code
- the voice channel is simulated by design to keep the scope portfolio-grade

Do not say:

- it is production-ready for regulated finance
- it replaces a full contact center stack
- it has advanced long-term memory or evaluation coverage

## Future Roadmap

- add a lightweight front-end inbox for agent supervisors
- add replayable conversation fixtures for evaluation
- add provider-specific streaming for real-time voice demos
- add follow-up scheduling and campaign automation
- add a real CRM adapter behind the current repository interface
