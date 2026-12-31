/** One of them, by chance. */
export const anyOf = <T>(some: readonly T[], random = Math.random) => some[Math.floor(random() * some.length)];
