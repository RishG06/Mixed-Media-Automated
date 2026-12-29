export type Kind = 'video' | 'audio';
export const FPS = 30;
export const MIN = 0.1;
export const uid = () => Math.random().toString(36).slice(2, 9);
export interface Media { id: string; name: string; kind: Kind; url: string; duration: number; thumbs: string[]; audio?: AudioBuffer; peaks: number[] }
export interface Track { id: string; kind: Kind; name: string; hidden?: boolean; muted?: boolean; locked?: boolean }
export type Prop = 'x' | 'y' | 'sx' | 'sy' | 'volume';
export interface Key { t: number; v: number } // t is source time, so trims and splits keep keyframes in place
// start: place on the timeline. offset: where the clip begins inside its source file.
// pair: shared by a video clip and its original audio. linked: edit them together.
export interface Clip {
  id: string; track: string; media: string; start: number; offset: number; dur: number;
  pair?: string; linked?: boolean; volume: number; muted?: boolean;
  x: number; y: number; sx: number; sy: number; rotation: number; uniform: boolean;
  keys: Partial<Record<Prop, Key[]>>;
}
export interface Project { tracks: Track[]; clips: Clip[] }

export const transform = () => ({ x: 0, y: 0, sx: 100, sy: 100, rotation: 0, uniform: true, keys: {} });
export const newClip = (media: Media, track: string, start: number): Clip =>
  ({ id: uid(), track, media: media.id, start, offset: 0, dur: media.duration, volume: 1, ...transform() });

export const newProject = (): Project => ({
  tracks: [
    { id: 'v2', kind: 'video', name: 'V2' }, { id: 'v1', kind: 'video', name: 'V1' },
    { id: 'a1', kind: 'audio', name: 'A1' }, { id: 'a2', kind: 'audio', name: 'A2' },
  ],
  clips: [],
});

export const newTrack = (p: Project, kind: Kind): Project => {
  const n = p.tracks.filter((t) => t.kind === kind).length + 1;
  const track = { id: uid(), kind, name: `${kind === 'video' ? 'V' : 'A'}${n}` };
  return { ...p, tracks: kind === 'video' ? [track, ...p.tracks] : [...p.tracks, track] };
};

export const length = (p: Project) => Math.max(0, ...p.clips.map((c) => c.start + c.dur));
export const endOfTrack = (p: Project, track: string) => Math.max(0, ...p.clips.filter((c) => c.track === track).map((c) => c.start + c.dur));
export const fits = (p: Project, c: Clip) =>
  c.start >= 0 && p.clips.every((o) => o.id === c.id || o.track !== c.track || c.start >= o.start + o.dur - 1e-6 || o.start >= c.start + c.dur - 1e-6);

export const group = (p: Project, c: Clip) => (c.linked ? p.clips.filter((o) => o.linked && o.pair === c.pair) : [c]);
export const isLocked = (p: Project, clips: Clip[]) => clips.some((c) => p.tracks.find((t) => t.id === c.track)?.locked);

// Adds media at a time. A video with sound also gets its own audio clip.
export function place(p: Project, m: Media, trackId: string | undefined, at?: number): { project: Project; id: string } {
  const free = (kind: Kind) => {
    const list = p.tracks.filter((t) => t.kind === kind && !t.locked);
    return kind === 'video' ? list[list.length - 1] : list[0];
  };
  const need = (kind: Kind) => { if (!free(kind)) p = newTrack(p, kind); return free(kind)!.id; };
  const track = trackId ?? need(m.kind);
  const sound = m.kind === 'video' && m.audio ? need('audio') : undefined;
  const clips = [newClip(m, track, at ?? 0)];
  if (sound) {
    const pair = uid();
    clips[0] = { ...clips[0], pair, linked: true };
    clips.push({ ...newClip(m, sound, at ?? 0), pair, linked: true });
  }
  if (at === undefined || !clips.every((c) => fits(p, c))) {
    const end = Math.max(...clips.map((c) => endOfTrack(p, c.track)));
    clips.forEach((c) => (c.start = end));
  }
  return { project: { ...p, clips: [...p.clips, ...clips] }, id: clips[0].id };
}

export function split(p: Project, ids: string[], t: number): Project {
  const pairs = new Map<string, string>();
  return {
    ...p,
    clips: p.clips.flatMap((c) => {
      if (!ids.includes(c.id) || t < c.start + MIN || t > c.start + c.dur - MIN) return [c];
      const cut = t - c.start;
      if (c.pair && !pairs.has(c.pair)) pairs.set(c.pair, uid());
      return [{ ...c, dur: cut }, { ...c, id: uid(), pair: c.pair && pairs.get(c.pair), start: t, offset: c.offset + cut, dur: c.dur - cut }];
    }),
  };
}

// Value of a property at a source time, interpolating linearly between keyframes
export function valueAt(c: Clip, prop: Prop, s: number) {
  const k = c.keys[prop];
  if (!k?.length) return c[prop];
  const i = k.findIndex((key) => key.t >= s);
  if (i === 0) return k[0].v;
  if (i < 0) return k[k.length - 1].v;
  const a = k[i - 1], b = k[i];
  return a.v + ((b.v - a.v) * (s - a.t)) / (b.t - a.t);
}
export const near = (a: number, b: number) => Math.abs(a - b) < 0.5 / FPS;
export const putKey = (keys: Key[], t: number, v: number) => [...keys.filter((k) => !near(k.t, t)), { t, v }].sort((a, b) => a.t - b.t);

export const timecode = (t: number) => {
  const f = Math.round(t * FPS);
  return [Math.floor(f / 1800), Math.floor(f / FPS) % 60, f % FPS].map((n) => String(n).padStart(2, '0')).join(':');
};
