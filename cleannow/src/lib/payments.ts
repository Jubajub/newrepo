import "server-only";
import { randomUUID } from "node:crypto";

/**
 * Prestataire de paiement simulé : génère un identifiant d'intention
 * comparable à un PaymentIntent Stripe, sans aucun appel externe.
 */
export function createMockPaymentIntentId(): string {
  return `pi_mock_${randomUUID().replace(/-/g, "").slice(0, 24)}`;
}
