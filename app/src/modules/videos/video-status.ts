export const VIDEO_STATUSES = [
  "uploading",
  "uploaded",
  "processing",
  "ready",
  "failed",
] as const;

export type VideoStatus = (typeof VIDEO_STATUSES)[number];

const allowedNext: Record<VideoStatus, readonly VideoStatus[]> = {
  uploading: ["uploaded", "failed"],
  uploaded: ["processing", "failed"],
  processing: ["ready", "failed"],
  ready: [],
  failed: ["processing"],
};

export function canTransition(from: VideoStatus, to: VideoStatus): boolean {
  return allowedNext[from].includes(to);
}
