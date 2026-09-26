/**
 * Domaine des offres d'abonnement, de l'abonnement des entreprises et des sessions de connexion.
 * `SubscriptionPlan` décrit les formules disponibles ; `TenantSubscription` conserve la formule,
 * la période et l'état d'abonnement d'un traiteur ; `UserSession` suit les sessions de compte et
 * leurs jetons de renouvellement. Ces entités couvrent la configuration d'accès au logiciel et ne
 * remplacent pas les paiements liés aux commandes, qui sont décrits dans `payments.entity.ts`.
 */
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { BaseEntity, TenantEntity } from "./base.entity";
import { PlatformUser } from "./identity.entity";

/**
 * Offre commerciale du logiciel Kpota accessible en ligne par abonnement, réutilisable par
 * plusieurs entreprises. Elle décrit son code stable,
 * son nom, ses tarifs en unité monétaire mineure et les limites fonctionnelles encodées dans
 * `limits` (par exemple le nombre de membres ou de commandes). Les secrets ou données propres à
 * une entreprise ne doivent jamais être enregistrés dans cette table globale.
 */
@Entity("subscription_plans")
@Index("uq_subscription_plans_code", ["code"], {
  unique: true,
})
export class SubscriptionPlan extends BaseEntity {
  @Column({ type: "varchar", length: 40 })
  code!: string;

  @Column({ type: "varchar", length: 120 })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ name: "monthly_price_minor", type: "bigint", default: "0" })
  monthlyPriceMinor!: string;

  @Column({ name: "annual_price_minor", type: "bigint", default: "0" })
  annualPriceMinor!: string;

  @Column({ type: "char", length: 3, default: "XOF" })
  currency!: string;

  @Column({ type: "jsonb", default: () => "'{}'::jsonb" })
  limits!: Record<string, unknown>;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean;
}

/**
 * Souscription d'un tenant à un plan et suivi de ses périodes de service. Les bornes de période,
 * l'intervalle, l'état et les références de facturation externe permettent de calculer les droits
 * applicables sans mélanger l'abonnement avec les paiements opérationnels des commandes.
 * L'historique des souscriptions doit être conservé lors d'un changement ou d'une résiliation.
 */
@Entity("tenant_subscriptions")
@Index("ix_tenant_subscriptions_tenant_status", ["tenantId", "status"])
export class TenantSubscription extends TenantEntity {
  @Column({ name: "plan_id", type: "uuid" })
  planId!: string;

  @ManyToOne(() => SubscriptionPlan, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "plan_id", referencedColumnName: "id" })
  plan!: SubscriptionPlan;

  @Column({ type: "varchar", length: 20, default: "MONTHLY" })
  interval!: string;

  @Column({ type: "varchar", length: 24, default: "TRIALING" })
  status!: string;

  @Column({ name: "started_at", type: "timestamptz" })
  startedAt!: Date;

  @Column({ name: "current_period_start", type: "timestamptz" })
  currentPeriodStart!: Date;

  @Column({ name: "current_period_end", type: "timestamptz" })
  currentPeriodEnd!: Date;

  @Column({ name: "cancel_at_period_end", type: "boolean", default: false })
  cancelAtPeriodEnd!: boolean;

  @Column({ name: "cancelled_at", type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ name: "external_customer_reference", type: "varchar", length: 180, nullable: true })
  externalCustomerReference!: string | null;
}

/**
 * Session de connexion d'un utilisateur, notamment pour renouveler et révoquer les jetons de
 * renouvellement (souvent appelés « refresh tokens »). La base contient uniquement leur empreinte,
 * une échéance et des métadonnées utiles à la sécurité ; le jeton clair n'est remis qu'au client au
 * moment de l'authentification. Une session révoquée ou expirée ne doit plus permettre d'émettre de
 * nouveaux jetons d'accès aux routes protégées.
 */
@Entity("user_sessions")
@Index("uq_user_sessions_refresh_hash", ["refreshTokenHash"], {
  unique: true,
})
@Index("ix_user_sessions_user_expiry", ["userId", "expiresAt"])
export class UserSession extends BaseEntity {
  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @ManyToOne(() => PlatformUser, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "user_id", referencedColumnName: "id" })
  user!: PlatformUser;

  @Column({ name: "refresh_token_hash", type: "char", length: 64 })
  refreshTokenHash!: string;

  @Column({ name: "rotated_from_session_id", type: "uuid", nullable: true })
  rotatedFromSessionId!: string | null;

  @ManyToOne(() => UserSession, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "rotated_from_session_id", referencedColumnName: "id" })
  rotatedFrom!: UserSession | null;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null;

  @Column({ name: "ip_address", type: "inet", nullable: true })
  ipAddress!: string | null;

  @Column({ name: "user_agent", type: "text", nullable: true })
  userAgent!: string | null;

  @Column({ name: "last_used_at", type: "timestamptz", nullable: true })
  lastUsedAt!: Date | null;
}
