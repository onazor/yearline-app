import type { Page } from "./Wrapped";

// makes the pictures, the video, and the GIF of the story. Everything happens on this device, and nothing is sent anywhere

export const [width, height] = [360, 640];
// a moment of one page. draw paints it, and tells how the page before it is covered
export type Draw = (ctx: CanvasRenderingContext2D, moment: Moment, scale: number) => void;
export type Moment = { page: number; time: number; length: number; isMoving: boolean };
type Work = { canvas: HTMLCanvasElement; story: Page[]; draw: Draw; onShare: (share: number) => void; signal: AbortSignal };

const song = 99;
const breathe = () => new Promise((done) => setTimeout(done));

// the video takes as long as the music, so both end together. A short story ends before the music
export function timeline(story: Page[]) {
  const seconds = story.map((p) => (p.key === "start" ? 4 : p.key === "end" ? 6 : p.seconds));
  const total = seconds.reduce((a, b) => a + b, 0);
  const lengths = seconds.map((s) => s * Math.min(1, song / total));
  return { lengths, total: Math.min(song, total) };
}

// paints the whole story, one frame after the other
async function paintAll({ canvas, story, draw, onShare, signal }: Work, rate: number, scale: number, each: (ctx: CanvasRenderingContext2D, second: number) => Promise<void> | void) {
  const { lengths, total } = timeline(story);
  [canvas.width, canvas.height] = [width * scale, height * scale];
  const ctx = canvas.getContext("2d", { willReadFrequently: scale === 1 })!;
  const frames = Math.round(total * rate);
  let [page, start] = [0, 0];
  for (let i = 0; i < frames; i++) {
    signal.throwIfAborted();
    const second = i / rate;
    while (page < story.length - 1 && second >= start + lengths[page] - 0.0001) start += lengths[page++];
    draw(ctx, { page, time: (second - start) * 1000, length: lengths[page] * 1000, isMoving: true }, scale);
    await each(ctx, second);
    // lets the browser show how far it is
    if (i % 6 === 0) { onShare(i / frames); await breathe(); }
  }
  onShare(1);
}

const pngOf = (canvas: HTMLCanvasElement) => new Promise<Blob>((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("no picture"))), "image/png"));

export async function makePictures({ canvas, draw, onShare, signal }: Work, pages: number[], name: string) {
  const scale = 3;
  [canvas.width, canvas.height] = [width * scale, height * scale];
  const files: File[] = [];
  for (const page of pages) {
    signal.throwIfAborted();
    draw(canvas.getContext("2d")!, { page, time: 6000, length: 6000, isMoving: false }, scale);
    files.push(new File([await pngOf(canvas)], pages.length === 1 ? `${name}.png` : `${name}-${String(page + 1).padStart(2, "0")}.png`, { type: "image/png" }));
    onShare(files.length / pages.length);
    await breathe();
  }
  return files;
}

// one file with all pictures, because a browser on a laptop asks again for each extra download
export async function zipOf(files: File[], name: string) {
  const { zipSync } = await import("fflate");
  const content = Object.fromEntries(await Promise.all(files.map(async (f) => [f.name, new Uint8Array(await f.arrayBuffer())] as const)));
  return new File([zipSync(content, { level: 0 }) as Uint8Array<ArrayBuffer>], `${name}.zip`, { type: "application/zip" });
}

export async function makeVideo(work: Work, name: string) {
  const { ALL_FORMATS, BufferSource, BufferTarget, CanvasSource, EncodedAudioPacketSource, EncodedPacketSink, getFirstEncodableVideoCodec, Input, Mp4OutputFormat, Output } = await import("mediabunny");
  const scale = 3;
  const bitrate = 6_000_000;
  const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], { width: width * scale, height: height * scale, bitrate });
  if (!codec) throw new Error("no video");
  const answer = await fetch("/wrapped.m4a");
  if (!answer.ok) throw new Error("no music");
  const music = (await new Input({ formats: ALL_FORMATS, source: new BufferSource(await answer.arrayBuffer()) }).getPrimaryAudioTrack())!;
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new CanvasSource(work.canvas, { codec, bitrate, keyFrameInterval: 2 });
  // the music goes in as it is, so the browser does not need to know how to make sound
  const sound = new EncodedAudioPacketSource((await music.getCodec())!);
  output.addVideoTrack(video, { frameRate: 30 });
  output.addAudioTrack(sound);
  await output.start();
  try {
    const meta = { decoderConfig: (await music.getDecoderConfig())! };
    const packets = new EncodedPacketSink(music).packets();
    const { total } = timeline(work.story);
    let packet = await packets.next();
    await paintAll(work, 30, scale, async (_, second) => {
      await video.add(second, 1 / 30);
      while (!packet.done && packet.value.timestamp <= second && packet.value.timestamp < total) { await sound.add(packet.value, meta); packet = await packets.next(); }
    });
    await output.finalize();
  } catch (problem) {
    await output.cancel();
    throw problem;
  }
  return new File([output.target.buffer!], `${name}.mp4`, { type: "video/mp4" });
}

export async function makeGif(work: Work, name: string) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const gif = GIFEncoder();
  let before: Uint32Array | null = null;
  await paintAll(work, 10, 1, (ctx) => {
    const { data } = ctx.getImageData(0, 0, width, height);
    const colors = quantize(data, 255);
    const now = new Uint32Array(data.buffer.slice(0));
    // large areas keep their exact color, or an old shade would stay visible. Looking at every 97th dot is enough to find them
    const counts = new Map<number, number>();
    for (let i = 0; i < now.length; i += 97) counts.set(now[i], (counts.get(now[i]) ?? 0) + 1);
    const areas = new Map<number, number>();
    for (const [color, count] of counts) {
      if (count < now.length / 97 / 50) continue;
      const exact = [color & 255, (color >> 8) & 255, (color >> 16) & 255];
      const far = (other: number[]) => other.reduce((sum, c, i) => sum + Math.abs(c - exact[i]), 0);
      const place = colors.reduce((best, other, i) => (far(other) < far(colors[best]) ? i : best), 0);
      colors[place] = exact;
      areas.set(color, place);
    }
    const dots = applyPalette(data, colors);
    // a dot that did not change is left out, which makes the file much smaller
    for (let i = 0; i < now.length; i++) dots[i] = before && now[i] === before[i] ? 255 : (areas.get(now[i]) ?? dots[i]);
    while (colors.length < 256) colors.push([0, 0, 0]);
    gif.writeFrame(dots, width, height, { palette: colors, delay: 100, transparent: !!before, transparentIndex: 255, dispose: 1, repeat: 0 });
    before = now;
  });
  gif.finish();
  return new File([gif.bytes() as Uint8Array<ArrayBuffer>], `${name}.gif`, { type: "image/gif" });
}
