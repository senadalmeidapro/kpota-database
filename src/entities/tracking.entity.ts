/**
 * Domaine du suivi de livraison communiqué au client. `PublicTrackingToken` contrôle l'accès limité
 * à la page publique de suivi d'une commande ; `DeliveryLocationUpdate` conserve les positions
 * transmises pendant une course. La page publique doit présenter uniquement les informations
 * autorisées et la collecte de position doit respecter son consentement et sa durée de conservation.
 */
import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { AppendOnlyTenantEntity, TenantEntity } from "./base.entity";
import { Order } from "./sales.entity";
import { Delivery } from "./operations.entity";

/**
 * Autorisation temporaire d'accéder à la vue publique d'une commande précise. Kpota ne conserve que
 * le hash du jeton aléatoire remis au client ; sa portée, son expiration, sa révocation et le
 * dernier accès contrôlent sa durée de vie. La route publique doit répondre avec une projection
 * filtrée de la commande et ne jamais exposer les coordonnées privées, les montants ou les notes
 * internes par simple possession de ce jeton.
 */
@Entity("tracking_tokens")
@Index("uq_tracking_tokens_hash", ["tokenHash"], {
  unique: true,
})
@Index("ix_tracking_tokens_order", ["tenantId", "orderId"])
export class PublicTrackingToken extends TenantEntity {
  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @ManyToOne(() => Order, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "order_id", referencedColumnName: "id" },
  ])
  order!: Order;

  @Column({ name: "token_hash", type: "char", length: 64 })
  tokenHash!: string;

  @Column({ name: "scope", type: "varchar", length: 32, default: "ORDER_STATUS" })
  scope!: string;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null;

  @Column({ name: "last_accessed_at", type: "timestamptz", nullable: true })
  lastAccessedAt!: Date | null;
}

/**
 * Coordonnée de localisation transmise pendant une livraison autorisée. Chaque ligne est rattachée
 * à une mission et horodatée ; `expiresAt` sert à masquer puis purger rapidement cette donnée
 * sensible. Le service public de Kpota n'enregistre et ne diffuse des positions que pendant la course, après activation par le livreur
 * et consentement client, et la page publique ne doit jamais permettre de reconstituer un historique
 * de déplacement au-delà de la période opérationnelle nécessaire.
 */
@Entity("delivery_location_updates")
@Check("ck_delivery_location_latitude", "latitude BETWEEN -90 AND 90")
@Check("ck_delivery_location_longitude", "longitude BETWEEN -180 AND 180")
@Check("ck_delivery_location_expiry", "expires_at > recorded_at")
@Index("ix_delivery_locations_expiry", ["tenantId", "deliveryId", "expiresAt"])
export class DeliveryLocationUpdate extends AppendOnlyTenantEntity {
  @Column({ name: "delivery_id", type: "uuid" })
  deliveryId!: string;

  @ManyToOne(() => Delivery, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "delivery_id", referencedColumnName: "id" },
  ])
  delivery!: Delivery;

  @Column({ type: "numeric", precision: 10, scale: 7 })
  latitude!: string;

  @Column({ type: "numeric", precision: 10, scale: 7 })
  longitude!: string;

  @Column({ name: "recorded_at", type: "timestamptz" })
  recordedAt!: Date;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;
}
