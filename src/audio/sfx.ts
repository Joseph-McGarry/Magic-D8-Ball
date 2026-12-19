import { createAudioPlayer, type AudioPlayer } from "expo-audio";

// Sounds are synthesised for this app (see scripts/make_sounds.py) so there are no licensing strings attached.
const SOURCES = {
  shake: require("../../assets/sounds/shake.wav"),
  reveal: require("../../assets/sounds/reveal.wav"),
} as const;

export type Sfx = keyof typeof SOURCES;

const VOLUME: Record<Sfx, number> = { shake: 0.55, reveal: 0.6 };
const players: Partial<Record<Sfx, AudioPlayer>> = {};

function player(name: Sfx) {
  if (!players[name]) {
    const p = createAudioPlayer(SOURCES[name]);
    p.volume = VOLUME[name];
    players[name] = p;
  }
  return players[name]!;
}

/** Plays a sound effect from the start. Never throws: sound is a nicety, not a requirement. */
export function playSfx(name: Sfx) {
  try {
    const p = player(name);
    void p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // Audio unavailable (simulator without output, web autoplay rules, etc.)
  }
}

/** Loads players ahead of the first shake so there's no delay. */
export function preloadSfx() {
  try {
    (Object.keys(SOURCES) as Sfx[]).forEach(player);
  } catch {
    // ignore
  }
}
