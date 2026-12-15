// Single source for the invitation copy, so the WhatsApp message, the link-preview card and the in-app preview never drift apart.
export const INVITE = {
  lead: [
    "Your next opportunity might be closer than you think. 👀",
    "Meet Anaija — a space to discover opportunities, find your people, explore communities, share your creativity, buy and sell, and make things happen.",
    "Whether you're here to hustle, create, connect or simply explore, there's room for you.",
    "🚀 Come see what's happening!",
  ].join("\n\n"),
  headline: "Your next opportunity starts here.",
  support: "Discover. Connect. Create opportunities.",
  slogan: "Hustle. Flex. Earn.",
  fallbackTitle: "You're invited to Anaija.",
  get description() { return `${this.headline} ${this.support}`; },
};

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
export const inviteTitle = (name: string) => `${clip(name.trim(), 40)} invited you to Anaija.`;

const hash = (s: string) => {
  let x = 5381;
  for (let i = 0; i < s.length; i++) x = ((x * 33) ^ s.charCodeAt(i)) >>> 0;
  return x.toString(36);
};
/** The avatar hash is part of the URL, so a changed profile photo produces a fresh image for WhatsApp. */
export const inviteImagePath = (code: string, avatar: string | null) =>
  `/og/r/${encodeURIComponent(code)}${avatar ? `?v=${hash(avatar)}` : ""}`;

export const inviteMessage = (link: string) => `${INVITE.lead}\n\n${link}`;
export const inviteWhatsappUrl = (link: string) => `https://wa.me/?text=${encodeURIComponent(inviteMessage(link))}`;
