import type { TtsProvider } from "../providers/voice/tts.js";
import type { SttProvider } from "../providers/voice/stt.js";
import type { ConversationOrchestrator } from "./ConversationOrchestrator.js";

export class VoiceSimulationService {
  constructor(
    private readonly sttProvider: SttProvider,
    private readonly ttsProvider: TtsProvider,
    private readonly orchestrator: ConversationOrchestrator,
  ) {}

  async simulateTurn(params: { contactId: string; transcript: string; audioCodec: string }) {
    const sttResult = await this.sttProvider.transcribe({
      transcript: params.transcript,
      audioCodec: params.audioCodec,
    });

    const turn = await this.orchestrator.processInboundTurn({
      channel: "voice_mock",
      contactId: params.contactId,
      message: sttResult.text,
    });

    const ttsResult = await this.ttsProvider.synthesize(turn.replyText);

    return {
      channel: "voice_mock",
      conversationId: turn.conversationId,
      lead: turn.lead,
      stt: sttResult,
      agent: {
        replyText: turn.replyText,
        decision: turn.decision,
      },
      tts: ttsResult,
    };
  }
}
