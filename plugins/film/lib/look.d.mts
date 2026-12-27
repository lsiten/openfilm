import type { LaunchOptions, PageNetwork } from './host.mjs';
type Receipt = Awaited<ReturnType<ReturnType<typeof import('./evidence.mjs').evidence>['finish']>>;
export declare function look(args: string[], opts?: { count?: number; full?: boolean; json?: boolean; loudness?: number; root?: string; offline?: boolean; network?: PageNetwork; launch?: LaunchOptions }): Promise<{ ok: boolean; lines: string[]; files: string[]; receipt?: Receipt }>;
export declare function towards(mix: { lufs: number; peak: number }, target: number, heard?: { name: string; volume: number }[]): string;
export declare function watchLines(file: string, fps: number, from: number, to: number, how?: { decode?: string[]; alpha?: boolean }): Promise<string[]>;
