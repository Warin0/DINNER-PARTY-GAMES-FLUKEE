const ANIMALS = ["🐱", "🐶", "🦊", "🐼", "🐨", "🦁", "🐯", "🐸", "🐵", "🐰", "🐻", "🦄", "🐙", "🦉", "🐧", "🐢", "🦋", "🐳", "🦖", "🐝"];

/** a stable emoji avatar for a player id or name */
export function avatarOf(key: string): string {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return ANIMALS[h % ANIMALS.length];
}
