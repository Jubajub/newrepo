import { compare, hash } from "@node-rs/bcrypt";

const ROUNDS = 10;

/** bcrypt natif, exécuté hors du thread principal : une vague de connexions ne fige pas le temps réel. */
export const hashPassword = (password: string): Promise<string> => hash(password, { cost: ROUNDS });
export const verifyPassword = (password: string, passwordHash: string): Promise<boolean> => compare(password, passwordHash);
