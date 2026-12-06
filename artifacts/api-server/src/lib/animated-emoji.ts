/** Noto Animated Emoji (Google), used under CC BY 4.0. These are not Telegram assets. */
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

const byCode = new Map(ANIMATED_EMOJIS.map((item) => [item.code, item]));

export function notoAnimatedUrl(code: string): string {
  return `https://fonts.gstatic.com/s/e/notoemoji/latest/${code}/512.webp`;
}

export function animatedEmojiFromContent(content: string): AnimatedEmoji | null {
  const match = /^noto:([0-9a-f]+)$/i.exec(content.trim());
  if (!match) return null;
  return byCode.get(match[1].toLowerCase()) ?? null;
}

export function helloEmojis(): AnimatedEmoji[] {
  return ANIMATED_EMOJIS.filter((item) => item.hello);
}

/** Regular members may send the hello set. Every other animated emoji requires premium. */
export function animatedSendAllowed(content: string, premium: boolean): "allow" | "deny" | "ignore" {
  const emoji = animatedEmojiFromContent(content);
  if (!emoji) return "ignore";
  if (emoji.hello || premium) return "allow";
  return "deny";
}
