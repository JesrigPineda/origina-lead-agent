export interface SttInput {
  transcript: string;
  audioCodec: string;
}

export interface SttResult {
  text: string;
  confidence: number;
  provider: string;
}

export interface SttProvider {
  transcribe(input: SttInput): Promise<SttResult>;
}

export class MockSttProvider implements SttProvider {
  async transcribe(input: SttInput): Promise<SttResult> {
    return {
      text: input.transcript.trim(),
      confidence: 0.99,
      provider: "mock-stt",
    };
  }
}
