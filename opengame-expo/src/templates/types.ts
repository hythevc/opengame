export type FrameWindow = readonly [start: number, end: number];

export type RevealTemplate = {
  readonly id: string;
  readonly module: string;
  readonly title: string;
  readonly description: string;
  readonly fps: number;
  readonly durationSeconds: number;
  readonly canvas: { readonly width: number; readonly height: number };
  readonly windows: {
    readonly orbIntro: FrameWindow;
    readonly sceneFade: FrameWindow;
    readonly orbFade: FrameWindow;
    readonly cardIn: FrameWindow;
    readonly cardTitle: FrameWindow;
  };
  readonly subtitleSteps: readonly number[];
  readonly orbScale: { readonly from: number; readonly by: number };
  readonly cardRisePx: number;
  readonly copy: { readonly subtitle: readonly string[]; readonly cardTitle: string };
  // The cover frame shown as the list poster, in template frames (0 to fps * durationSeconds).
  readonly posterFrame: number;
};
