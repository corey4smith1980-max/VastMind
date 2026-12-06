export const ANIMATED_EMOJI_ATTRIBUTION = "Animated emoji from Noto Emoji, © Google, licensed under CC BY 4.0.";

export type AnimatedEmojiCategory = "smileys" | "hearts" | "gestures" | "animals" | "celebrations";

export type AnimatedEmoji = {
  code: string;
  label: string;
  category: AnimatedEmojiCategory;
  hello?: boolean;
};

export const ANIMATED_EMOJIS: AnimatedEmoji[] = [
  { code: "1f600", label: "Grin", category: "smileys" },
  { code: "1f602", label: "Joy", category: "smileys" },
  { code: "1f60d", label: "Heart eyes", category: "smileys" },
  { code: "1f97a", label: "Pleading", category: "smileys" },
  { code: "2764", label: "Heart", category: "hearts" },
  { code: "1f49c", label: "Purple heart", category: "hearts" },
  { code: "1f495", label: "Two hearts", category: "hearts" },
  { code: "1f496", label: "Sparkling heart", category: "hearts" },
  { code: "1f44b", label: "Wave", category: "gestures", hello: true },
  { code: "1f44d", label: "Thumbs up", category: "gestures" },
  { code: "1f64f", label: "Thanks", category: "gestures", hello: true },
  { code: "1f91d", label: "Handshake", category: "gestures" },
  { code: "1f981", label: "Lion", category: "animals" },
  { code: "1f431", label: "Cat", category: "animals" },
  { code: "1f98a", label: "Fox", category: "animals" },
  { code: "1f984", label: "Unicorn", category: "animals" },
  { code: "1f389", label: "Party", category: "celebrations", hello: true },
  { code: "1f38a", label: "Confetti", category: "celebrations" },
  { code: "1f973", label: "Party face", category: "celebrations", hello: true },
  { code: "1f381", label: "Gift", category: "celebrations" },
];

export const ANIMATED_EMOJI_CATEGORIES: { id: AnimatedEmojiCategory; label: string }[] = [
  { id: "smileys", label: "Smileys" },
  { id: "hearts", label: "Hearts" },
  { id: "gestures", label: "Gestures" },
  { id: "animals", label: "Animals" },
  { id: "celebrations", label: "Celebrations" },
];

export function notoAnimatedUrl(code: string): string {
  return `https://fonts.gstatic.com/s/e/notoemoji/latest/${code}/512.webp`;
}

export function animatedToken(code: string): string {
  return `noto:${code}`;
}

export function findAnimatedEmoji(content: string): AnimatedEmoji | undefined {
  const match = /^noto:([0-9a-f]+)$/i.exec(content);
  if (!match) return undefined;
  return ANIMATED_EMOJIS.find((item) => item.code === match[1].toLowerCase());
}

export function helloChoices(): AnimatedEmoji[] {
  return ANIMATED_EMOJIS.filter((item) => item.hello);
}
