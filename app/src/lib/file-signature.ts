export type VideoContainer = "mp4" | "webm";

export function detectVideoContainer(b: Uint8Array): VideoContainer | null {
  if (
    b.length >= 8 &&
    b[4] === 0x66 &&
    b[5] === 0x74 &&
    b[6] === 0x79 &&
    b[7] === 0x70
  ) {
    return "mp4"; // "ftyp" box: MP4 and MOV
  }
  if (
    b.length >= 4 &&
    b[0] === 0x1a &&
    b[1] === 0x45 &&
    b[2] === 0xdf &&
    b[3] === 0xa3
  ) {
    return "webm"; // EBML header: WebM and MKV
  }
  return null;
}
