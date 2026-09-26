/**
 * Domaine de traçabilité et de notifications. `AuditLog` conserve les actions importantes et leur
 * contexte, `Notification` représente les messages destinés aux utilisateurs, et
 * `SupportAccessGrant` encadre un accès temporaire de l'équipe de support aux données d'un
 * traiteur. Ensemble, ces entités permettent de suivre les opérations sensibles, d'informer les
 * membres et de limiter dans le temps les accès de support.
 */
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { AppendOnlyTenantEntity, TenantEntity } from "./base.entity";
import { Membership } from "./membership.entity";
import { PlatformUser } from "./identity.entity";

/**
 * Journal technique et métier des actions importantes réalisées dans un tenant. Une entrée
 * enregistre l'acteur, le type d'action, la cible polymorphe, l'identifiant de requête et des
 * instantanés avant/après expurgés des secrets ; elle permet d'expliquer une transition de commande,
 * un accès support ou une correction financière. Les entrées sont conservées sans modification ni
 * suppression par les utilisateurs ordinaires ; toute correction doit ajouter une nouvelle trace.
 */
@Entity("audit_logs")
@Index("ix_audit_logs_entity", ["tenantId", "entityType", "entityId", "createdAt"])
@Index("ix_audit_logs_actor", ["tenantId", "actorUserId", "createdAt"])
export class AuditLog extends AppendOnlyTenantEntity {
  @Column({ name: "actor_user_id", type: "uuid", nullable: true })
  actorUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "actor_user_id", referencedColumnName: "userId" },
  ])
  actor!: Membership | null;

  @Column({ type: "varchar", length: 80 })
  action!: string;

  @Column({ name: "entity_type", type: "varchar", length: 100 })
  entityType!: string;

  @Column({ name: "entity_id", type: "uuid" })
  entityId!: string;

  @Column({ name: "request_id", type: "varchar", length: 100, nullable: true })
  requestId!: string | null;

  @Column({ name: "before_state", type: "jsonb", nullable: true })
  beforeState!: Record<string, unknown> | null;

  @Column({ name: "after_state", type: "jsonb", nullable: true })
  afterState!: Record<string, unknown> | null;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  metadata!: Record<string, unknown>;
}

/**
 * Message interne adressé à un membre du tenant pour attirer son attention sur une action
 * opérationnelle : tâche bloquée, manque de stock ou livraison imminente, par exemple. Le type, le
 * titre, le contenu et la référence de ressource guident l'interface ; les dates de livraison et de
 * lecture alimentent la boîte de réception. `deduplicationKey` empêche qu'un même événement métier
 * crée plusieurs alertes identiques pour la même personne.
 */
@Entity("notifications")
@Index("ix_notifications_inbox", ["tenantId", "recipientUserId", "readAt", "createdAt"])
@Index("uq_notifications_dedup", ["tenantId", "recipientUserId", "deduplicationKey"], {
  unique: true,
  where: '"deduplication_key" IS NOT NULL',
})
export class Notification extends TenantEntity {
  @Column({ name: "recipient_user_id", type: "uuid" })
  recipientUserId!: string;

  @ManyToOne(() => Membership, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "recipient_user_id", referencedColumnName: "userId" },
  ])
  recipient!: Membership;

  @Column({ type: "varchar", length: 80 })
  type!: string;

  @Column({ type: "varchar", length: 180 })
  title!: string;

  @Column({ type: "text" })
  body!: string;

  @Column({ name: "resource_type", type: "varchar", length: 80, nullable: true })
  resourceType!: string | null;

  @Column({ name: "resource_id", type: "uuid", nullable: true })
  resourceId!: string | null;

  @Column({ name: "read_at", type: "timestamptz", nullable: true })
  readAt!: Date | null;

  @Column({ name: "delivered_at", type: "timestamptz", nullable: true })
  deliveredAt!: Date | null;

  @Column({ name: "deduplication_key", type: "varchar", length: 160, nullable: true })
  deduplicationKey!: string | null;
}

/**
 * Délégation temporaire permettant à un opérateur plateforme d'intervenir sur un tenant pour une
 * raison documentée. Elle enregistre l'opérateur, l'approbateur éventuel, la fenêtre d'accès,
 * l'utilisation et la révocation afin que l'accès support ne donne jamais un droit métier global
 * implicite. Les lectures ou changements effectués pendant cette fenêtre doivent aussi créer des
 * entrées `AuditLog`.
 */
@Entity("support_access_grants")
@Index("ix_support_grants_tenant_expiry", ["tenantId", "expiresAt", "revokedAt"])
export class SupportAccessGrant extends TenantEntity {
  @Column({ name: "platform_user_id", type: "uuid" })
  platformUserId!: string;

  @ManyToOne(() => PlatformUser, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "platform_user_id", referencedColumnName: "id" })
  platformUser!: PlatformUser;

  @Column({ type: "text" })
  reason!: string;

  @Column({ name: "approved_by_user_id", type: "uuid", nullable: true })
  approvedByUserId!: string | null;

  @ManyToOne(() => PlatformUser, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "approved_by_user_id", referencedColumnName: "id" })
  approvedBy!: PlatformUser | null;

  @Column({ name: "starts_at", type: "timestamptz" })
  startsAt!: Date;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null;

  @Column({ name: "used_at", type: "timestamptz", nullable: true })
  usedAt!: Date | null;
}
