export type SpeechRate = 0.6 | 0.7 | 0.85 | 1.0;

/**
 * Speaks Mandarin Chinese text via Web Speech API (speechSynthesis) at configurable speed.
 * Always cancels pending utterances, creates a fresh SpeechSynthesisUtterance,
 * selects a zh-CN voice, and applies utter.rate explicitly right before speak().
 */
export function speakChinese(
  text: string,
  rate: SpeechRate = 0.85,
  onEnd?: () => void,
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  const clean = text.replace(/……/g, '，').trim();
  if (!clean) return false;

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const utter = new SpeechSynthesisUtterance(clean);
    const voices = synth.getVoices();
    const zhVoice =
      voices.find(
        (v) =>
          v.lang.toLowerCase() === 'zh-cn' &&
          /google|microsoft|tingting|xiaoxiao|natural/i.test(v.name),
      ) ||
      voices.find((v) => v.lang.toLowerCase() === 'zh-cn') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('zh'));

    if (zhVoice) {
      utter.voice = zhVoice;
    }

    // Assign lang and rate AFTER voice so browser engines never reset rate to 1.0
    utter.lang = 'zh-CN';
    utter.rate = Math.min(2.0, Math.max(0.5, Number(rate)));
    utter.pitch = 1.0;

    if (onEnd) {
      utter.onend = onEnd;
      utter.onerror = onEnd;
    }

    synth.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export interface RecognitionHandle {
  stop: () => void;
}

export function startChineseRecognition(callbacks: {
  onInterim?: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (messageVI: string) => void;
  onEnd?: () => void;
}): RecognitionHandle | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      'Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói (SpeechRecognition). Hãy dùng Chrome hoặc Edge mới nhất.',
    );
    return null;
  }

  try {
    const rec = new Ctor();
    rec.lang = 'zh-CN';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    let finalTranscript = '';

    rec.onresult = (event) => {
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalTranscript += transcript;
        } else {
          interim += transcript;
        }
      }
      if (interim && callbacks.onInterim) {
        callbacks.onInterim(finalTranscript + interim);
      }
      if (finalTranscript) {
        callbacks.onFinal(finalTranscript.trim());
      }
    };

    rec.onerror = (event) => {
      const map: Record<string, string> = {
        'not-allowed': 'Chưa cấp quyền micro. Vui lòng cho phép trình duyệt truy cập micro.',
        'no-speech': 'Không nghe thấy giọng nói. Hãy thử đọc lại rõ hơn gần micro.',
        network: 'Lỗi mạng khi nhận diện giọng nói.',
        'audio-capture': 'Không tìm thấy thiết bị micro khả dụng.',
        aborted: 'Đã dừng ghi âm.',
      };
      callbacks.onError(map[event.error] ?? `Lỗi nhận diện giọng nói: ${event.error}`);
    };

    rec.onend = () => {
      callbacks.onEnd?.();
    };

    rec.start();
    return {
      stop: () => {
        try {
          rec.stop();
        } catch {
          // ignore
        }
      },
    };
  } catch (err) {
    callbacks.onError(
      `Không thể khởi động micro: ${err instanceof Error ? err.message : 'Lỗi không xác định'}`,
    );
    return null;
  }
}
