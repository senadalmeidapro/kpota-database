/**
 * Domaine des règlements et des échanges avec les prestataires de paiement. `PaymentEntry` conserve
 * chaque paiement, remboursement ou écriture corrective rattaché à une commande ou à une vente au
 * comptoir ; `ProviderEvent` archive les notifications reçues des prestataires et leur état de
 * traitement. Ces entités forment un historique financier traçable : le solde est calculé à partir
 * des écritures confirmées et les données sensibles de carte n'y sont pas enregistrées.
 */
import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { AppendOnlyTenantEntity } from "./base.entity";
import { PaymentEntryType, PaymentMethod, PaymentStatus, ProviderName } from "./enums";
import { Order, PosSale } from "./sales.entity";
import { Membership } from "./membership.entity";

/**
 * Écriture non modifiable du registre financier, rattachée exactement à une commande événementielle
 * ou à un ticket de vente au comptoir. Elle distingue paiement, remboursement, contestation et
 * écriture compensatoire, avec montant en unité monétaire mineure, devise, moyen, prestataire,
 * référence anti-doublon et références externes. Le solde
 * d'une vente se calcule depuis ses écritures confirmées : il ne doit jamais être stocké comme un
 * champ modifiable ni déduit d'une tentative encore en attente. Les données de carte ne sont pas
 * enregistrées dans cette entité.
 */
@Entity("payment_entries")
@Check(
  "ck_payment_entry_one_source",
  "(order_id IS NOT NULL AND pos_sale_id IS NULL) OR (order_id IS NULL AND pos_sale_id IS NOT NULL)",
)
@Check("ck_payment_entry_positive_amount", "amount_minor > 0")
@Index("uq_payment_entries_tenant_idempotency", ["tenantId", "idempotencyKey"], {
  unique: true,
})
@Index("ix_payment_entries_order", ["tenantId", "orderId", "createdAt"])
@Index("ix_payment_entries_pos_sale", ["tenantId", "posSaleId", "createdAt"])
@Index("ix_payment_entries_external_reference", ["provider", "externalReference"])
export class PaymentEntry extends AppendOnlyTenantEntity {
  @Column({ type: "enum", enum: PaymentEntryType, enumName: "payment_entry_type" })
  type!: PaymentEntryType;

  @Column({
    type: "enum",
    enum: PaymentStatus,
    enumName: "payment_status",
    default: PaymentStatus.PENDING,
  })
  status!: PaymentStatus;

  @Column({ type: "enum", enum: PaymentMethod, enumName: "payment_method" })
  method!: PaymentMethod;

  @Column({
    type: "enum",
    enum: ProviderName,
    enumName: "provider_name",
    default: ProviderName.MANUAL,
  })
  provider!: ProviderName;

  @Column({ name: "order_id", type: "uuid", nullable: true })
  orderId!: string | null;

  @ManyToOne(() => Order, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "order_id", referencedColumnName: "id" },
  ])
  order!: Order | null;

  @Column({ name: "pos_sale_id", type: "uuid", nullable: true })
  posSaleId!: string | null;

  @ManyToOne(() => PosSale, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "pos_sale_id", referencedColumnName: "id" },
  ])
  posSale!: PosSale | null;

  @Column({ name: "parent_entry_id", type: "uuid", nullable: true })
  parentEntryId!: string | null;

  @ManyToOne(() => PaymentEntry, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "parent_entry_id", referencedColumnName: "id" },
  ])
  parentEntry!: PaymentEntry | null;

  @Column({ type: "char", length: 3, default: "XOF" })
  currency!: string;

  @Column({ name: "amount_minor", type: "bigint" })
  amountMinor!: string;

  @Column({ name: "idempotency_key", type: "varchar", length: 128 })
  idempotencyKey!: string;

  @Column({ name: "external_reference", type: "varchar", length: 180, nullable: true })
  externalReference!: string | null;

  @Column({ name: "provider_payment_reference", type: "varchar", length: 180, nullable: true })
  providerPaymentReference!: string | null;

  @Column({ name: "initiated_by_user_id", type: "uuid", nullable: true })
  initiatedByUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "initiated_by_user_id", referencedColumnName: "userId" },
  ])
  initiatedBy!: Membership | null;

  @Column({ name: "confirmed_at", type: "timestamptz", nullable: true })
  confirmedAt!: Date | null;

  @Column({ name: "failure_code", type: "varchar", length: 80, nullable: true })
  failureCode!: string | null;

  @Column({ name: "failure_message", type: "text", nullable: true })
  failureMessage!: string | null;

  @Column({ name: "metadata", type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;
}

/**
 * Réception durable d'une notification automatique envoyée par un prestataire de paiement. La
 * référence externe unique empêche le double traitement ; le résultat de la vérification de
 * signature, l'empreinte du contenu, l'heure de réception, l'état de traitement et l'erreur
 * éventuelle rendent les reprises auditables. Seuls
 * des éléments normalisés et nécessaires doivent être conservés dans `payload`, jamais des secrets
 * ou des données de carte ; l'écriture financière est créée après validation de signature.
 */
@Entity("provider_events")
@Index("uq_provider_events_tenant_id", ["tenantId", "provider", "externalId"], {
  unique: true,
})
@Index("ix_provider_events_unprocessed", ["tenantId", "processedAt", "receivedAt"])
export class ProviderEvent extends AppendOnlyTenantEntity {
  @Column({ type: "enum", enum: ProviderName, enumName: "provider_name" })
  provider!: ProviderName;

  @Column({ name: "external_id", type: "varchar", length: 180 })
  externalId!: string;

  @Column({ name: "event_type", type: "varchar", length: 100 })
  eventType!: string;

  @Column({ name: "signature_valid", type: "boolean", default: false })
  signatureValid!: boolean;

  @Column({ name: "payload_hash", type: "varchar", length: 128 })
  payloadHash!: string;

  @Column({ name: "payload", type: "jsonb", nullable: true })
  payload!: Record<string, unknown> | null;

  @Column({ name: "received_at", type: "timestamptz" })
  receivedAt!: Date;

  @Column({ name: "processed_at", type: "timestamptz", nullable: true })
  processedAt!: Date | null;

  @Column({ name: "processing_error", type: "text", nullable: true })
  processingError!: string | null;
}
