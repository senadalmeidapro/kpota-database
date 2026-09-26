/**
 * Domaine des identités globales de la plateforme. `PlatformUser` représente une personne qui se
 * connecte à Kpota ; `Tenant` représente l'entreprise traiteur et son espace de données. Le lien
 * entre une personne et une entreprise, ainsi que son rôle dans cette entreprise, est porté par
 * `Membership` dans un fichier séparé. Un compte utilisateur seul ne donne donc pas accès aux
 * données d'un traiteur.
 */
import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "./base-record.entity";
import { TenantStatus } from "./enums";

/**
 * Identité de connexion d'une personne sur Kpota. Un même compte peut appartenir à plusieurs
 * entreprises au moyen de `Membership` ; ce compte n'accorde donc, à lui seul, aucun accès aux
 * données métier d'un tenant. `passwordHash` ne contient que le résultat d'un hachage sécurisé,
 * et le statut ainsi que les dates de connexion servent à bloquer ou auditer l'accès.
 */
@Entity("platform_users")
@Index("uq_platform_users_email", ["email"], { unique: true })
export class PlatformUser extends BaseEntity {
  @Column({ type: "varchar", length: 254 })
  email!: string;

  @Column({ name: "password_hash", type: "varchar", length: 255 })
  passwordHash!: string;

  @Column({ name: "display_name", type: "varchar", length: 160 })
  displayName!: string;

  @Column({ name: "email_verified_at", type: "timestamptz", nullable: true })
  emailVerifiedAt!: Date | null;

  @Column({ name: "is_platform_admin", type: "boolean", default: false })
  isPlatformAdmin!: boolean;

  @Column({ type: "varchar", length: 32, default: "ACTIVE" })
  status!: string;

  @Column({ name: "last_login_at", type: "timestamptz", nullable: true })
  lastLoginAt!: Date | null;
}

/**
 * Compte d'entreprise traiteur hébergé par la plateforme. Le tenant porte les paramètres locaux
 * (devise, fuseau horaire et langue), les coordonnées de référence et son état d'activation.
 * Il constitue la frontière de propriété : clients, leads, commandes, paiements et opérations
 * appartiennent chacun à un tenant. Le slug identifie l'entreprise dans son adresse publique sur le web.
 */
@Entity("tenants")
@Index("uq_tenants_slug", ["slug"], { unique: true })
export class Tenant extends BaseEntity {
  @Column({ type: "varchar", length: 120 })
  name!: string;

  @Column({ name: "legal_name", type: "varchar", length: 180, nullable: true })
  legalName!: string | null;

  @Column({ type: "varchar", length: 80 })
  slug!: string;

  @Column({
    type: "enum",
    enum: TenantStatus,
    enumName: "tenant_status",
    default: TenantStatus.PENDING,
  })
  status!: TenantStatus;

  @Column({ name: "default_currency", type: "char", length: 3, default: "XOF" })
  defaultCurrency!: string;

  @Column({ name: "time_zone", type: "varchar", length: 64, default: "Africa/Porto-Novo" })
  timeZone!: string;

  @Column({ type: "varchar", length: 8, default: "fr" })
  locale!: string;

  @Column({ name: "contact_email", type: "varchar", length: 254, nullable: true })
  contactEmail!: string | null;

  @Column({ name: "contact_phone", type: "varchar", length: 40, nullable: true })
  contactPhone!: string | null;

  @Column({ name: "closed_at", type: "timestamptz", nullable: true })
  closedAt!: Date | null;
}
