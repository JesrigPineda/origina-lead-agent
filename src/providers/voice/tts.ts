export interface TtsResult {
  text: string;
  provider: string;
  audioPreview: string;
}

export interface TtsProvider {
  synthesize(text: string): Promise<TtsResult>;
}

export class MockTtsProvider implements TtsProvider {
  async synthesize(text: string): Promise<TtsResult> {
    return {
      text,
      provider: "mock-tts",
      audioPreview: `AUDIO_PREVIEW:${text}`,
    };
  }
}
