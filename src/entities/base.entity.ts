/**
 * Classes de base définissant les règles communes d'appartenance et de conservation des données.
 * `TenantEntity` rattache chaque ligne métier à l'espace d'un traiteur et protège les relations
 * contre les références vers un autre espace. `AppendOnlyTenantEntity` fournit le même rattachement
 * pour les historiques financiers, mouvements et journaux qui doivent rester inchangés après leur
 * création. Le fichier réexporte aussi `BaseEntity`, défini dans `base-record.entity.ts`.
 */
import {
  Index,
  Column,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  CreateDateColumn,
} from "typeorm";
import { BaseEntity } from "./base-record.entity";
import { Tenant } from "./identity.entity";

export { BaseEntity } from "./base-record.entity";

/**
 * Classe mère des données métier appartenant à une entreprise Kpota ; le terme technique « tenant »
 * désigne ici l'espace privé d'un traiteur dans la plateforme.
 * Chaque ligne porte un `tenant_id` non nul et une clé étrangère vers `Tenant`. L'index unique
 * `(tenant_id, id)` permet aux autres entités de créer des clés étrangères composites : PostgreSQL
 * peut ainsi refuser une relation vers un client, une commande ou un stock d'un autre tenant.
 * Les services doivent toujours renseigner le tenant depuis la membership authentifiée.
 */
@Index(["tenantId", "id"], { unique: true })
export abstract class TenantEntity extends BaseEntity {
  @Index()
  @Column({ name: "tenant_id", type: "uuid" })
  tenantId!: string;

  @ManyToOne(() => Tenant, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "tenant_id", referencedColumnName: "id" })
  tenant!: Tenant;
}

/**
 * Base des écritures historiques pour lesquelles une modification destructive ferait perdre la
 * trace d'une opération. Elle conserve l'identifiant UUID (« identifiant universel unique »), le
 * tenant et l'instant de création, sans compteur de version ni `updated_at`. Ces écritures ne sont
 * pas modifiées ni supprimées après leur création ; une correction de paiement ou de stock ajoute
 * une écriture compensatoire plutôt que de réécrire l'historique.
 */
@Index(["tenantId", "id"], { unique: true })
export abstract class AppendOnlyTenantEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Index()
  @Column({ name: "tenant_id", type: "uuid" })
  tenantId!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Tenant, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "tenant_id", referencedColumnName: "id" })
  tenant!: Tenant;
}

export const moneyColumn = (name = "amount_minor") => Column({ name, type: "bigint" });

export const quantityColumn = (name: string, precision = 14, scale = 3) =>
  Column({ name, type: "numeric", precision, scale });
