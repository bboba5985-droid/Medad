// Progressive streaming PCM player for Gemini 3.8 Flash Lite TTS (24kHz, mono, 16-bit LE)

export type StudioVoice = 'Zephyr' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir';

export const VOICE_OPTIONS: Array<{ id: StudioVoice; label: string; desc: string }> = [
  { id: 'Charon', label: 'شارون (Charon) · صوت رجل', desc: 'صوت رجالي عميق وطبيعي وهادئ (الافتراضي)' },
  { id: 'Fenrir', label: 'فنرير (Fenrir) · صوت رجل حازم', desc: 'صوت رجالي قوي وواضح' },
  { id: 'Puck', label: 'باك (Puck) · صوت شاب', desc: 'صوت شاب حيوي وسريع' },
  { id: 'Zephyr', label: 'زفير (Zephyr)', desc: 'هادئ وواضح' },
  { id: 'Kore', label: 'كوري (Kore) · صوت أنثوي', desc: 'دافئ ومعبر' },
];

class StreamingVoicePlayer {
  private ctx: AudioContext | null = null;
  private abortController: AbortController | null = null;
  private nextStartTime = 0;
  private activeSources: AudioBufferSourceNode[] = [];

  private ensureContext(sampleRate: number): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate });
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public stop(): void {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources = [];
    this.nextStartTime = 0;
  }

  public async playStream(params: {
    text: string;
    voice: StudioVoice;
    language: string;
    crunchMode: boolean;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: (msg: string) => void;
  }): Promise<void> {
    this.stop();

    const controller = new AbortController();
    this.abortController = controller;

    try {
      const res = await fetch('/api/ai/tts-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: params.text,
          voice: params.voice,
          language: params.language,
          crunchMode: params.crunchMode,
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        let errText = 'تعذّر توليد الصوت الطبيعي حالياً.';
        try {
          const data = await res.json();
          if (data?.error) errText = data.error;
        } catch {
          // keep default message
        }
        params.onError?.(errText);
        params.onEnd?.();
        return;
      }

      const sampleRate = Number(res.headers.get('X-Audio-Sample-Rate')) || 24000;
      const ctx = this.ensureContext(sampleRate);
      this.nextStartTime = ctx.currentTime + 0.04;

      const reader = res.body.getReader();
      let leftover: Uint8Array = new Uint8Array(0);
      let started = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done || controller.signal.aborted) break;
        if (!value || value.byteLength === 0) continue;

        // Combine any trailing odd byte from previous chunk so Int16 alignment never breaks
        const combined = new Uint8Array(leftover.byteLength + value.byteLength);
        combined.set(leftover, 0);
        combined.set(value, leftover.byteLength);

        const usableLength = combined.byteLength - (combined.byteLength % 2);
        leftover = combined.slice(usableLength);

        if (usableLength === 0) continue;

        const view = new DataView(combined.buffer, combined.byteOffset, usableLength);
        const sampleCount = usableLength / 2;
        const audioBuffer = ctx.createBuffer(1, sampleCount, sampleRate);
        const channel = audioBuffer.getChannelData(0);

        for (let i = 0; i < sampleCount; i++) {
          channel[i] = view.getInt16(i * 2, true) / 32768;
        }

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);

        const startAt = Math.max(ctx.currentTime + 0.01, this.nextStartTime);
        source.start(startAt);
        this.nextStartTime = startAt + audioBuffer.duration;
        this.activeSources.push(source);

        if (!started) {
          started = true;
          params.onStart?.();
        }

        source.onended = () => {
          this.activeSources = this.activeSources.filter((s) => s !== source);
        };
      }

      // Wait until the last scheduled audio buffer finishes playing
      const remainingMs = Math.max(0, (this.nextStartTime - ctx.currentTime) * 1000);
      window.setTimeout(() => {
        if (this.abortController === controller) {
          this.abortController = null;
          params.onEnd?.();
        }
      }, remainingMs + 50);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        params.onError?.('حدث خطأ أثناء تشغيل الصوت.');
        params.onEnd?.();
      }
    }
  }
}

export const voicePlayer = new StreamingVoicePlayer();
