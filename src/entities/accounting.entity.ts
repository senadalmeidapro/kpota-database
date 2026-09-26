/**
 * Domaine des échanges entre Kpota et les logiciels de comptabilité externes. Il regroupe la
 * configuration de connexion d'un traiteur (`AccountingConnector`), les exports comptables
 * demandés (`AccountingExport`) et les lignes détaillées de chaque export
 * (`AccountingExportLine`). Ces entités tracent la préparation et l'état des échanges ; elles ne
 * constituent pas une comptabilité générale tenue dans Kpota.
 */
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { TenantEntity } from "./base.entity";
import { AccountingExportStatus } from "./enums";
import { Membership } from "./membership.entity";

/**
 * Connexion d'un tenant à un outil comptable pris en charge. Elle décrit l'adaptateur, son état,
 * les identifiants du compte externe et les paramètres de correspondance ; `secretReference` doit
 * pointer vers un gestionnaire de secrets et ne doit pas contenir directement de clé ou mot de
 * passe. Les dates de connexion et de synchronisation permettent de suivre l'intégration sans
 * transformer Kpota en logiciel de comptabilité générale.
 */
@Entity("accounting_connectors")
@Index("uq_accounting_connector_provider", ["tenantId", "provider"], { unique: true })
export class AccountingConnector extends TenantEntity {
  @Column({ type: "varchar", length: 80 })
  provider!: string;

  @Column({ type: "varchar", length: 180 })
  displayName!: string;

  @Column({ type: "varchar", length: 24, default: "DISCONNECTED" })
  status!: string;

  @Column({ name: "external_account_reference", type: "varchar", length: 180, nullable: true })
  externalAccountReference!: string | null;

  @Column({ name: "secret_reference", type: "varchar", length: 255, nullable: true })
  secretReference!: string | null;

  @Column({ name: "configuration", type: "jsonb", default: () => "'{}'::jsonb" })
  configuration!: Record<string, unknown>;

  @Column({ name: "connected_at", type: "timestamptz", nullable: true })
  connectedAt!: Date | null;

  @Column({ name: "last_sync_at", type: "timestamptz", nullable: true })
  lastSyncAt!: Date | null;
}

/**
 * Demande et résultat d'un export comptable borné par tenant et période. Cette entité suit le
 * format, le connecteur facultatif, le statut du traitement, le fichier sécurisé et le nombre de
 * lignes produites ; elle permet de reprendre ou d'expliquer un export en échec. Les exports
 * répétés doivent rester traçables et ne doivent inclure que les écritures autorisées du tenant.
 */
@Entity("accounting_exports")
@Index("ix_accounting_exports_period", ["tenantId", "periodStart", "periodEnd"])
export class AccountingExport extends TenantEntity {
  @Column({ name: "connector_id", type: "uuid", nullable: true })
  connectorId!: string | null;

  @ManyToOne(() => AccountingConnector, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "connector_id", referencedColumnName: "id" },
  ])
  connector!: AccountingConnector | null;

  @Column({ type: "varchar", length: 24, default: "CSV" })
  format!: string;

  @Column({ name: "period_start", type: "date" })
  periodStart!: string;

  @Column({ name: "period_end", type: "date" })
  periodEnd!: string;

  @Column({
    type: "enum",
    enum: AccountingExportStatus,
    enumName: "accounting_export_status",
    default: AccountingExportStatus.QUEUED,
  })
  status!: AccountingExportStatus;

  @Column({ name: "file_reference", type: "text", nullable: true })
  fileReference!: string | null;

  @Column({ name: "record_count", type: "integer", default: 0 })
  recordCount!: number;

  @Column({ name: "requested_by_user_id", type: "uuid", nullable: true })
  requestedByUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "requested_by_user_id", referencedColumnName: "userId" },
  ])
  requestedBy!: Membership | null;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt!: Date | null;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @Column({ name: "error_message", type: "text", nullable: true })
  errorMessage!: string | null;
}

/**
 * Ligne normalisée qui constitue le contenu comptable d'un export. Elle conserve le numéro d'ordre,
 * la source métier, le compte externe éventuel, la date, la devise, le débit/crédit en unité
 * monétaire mineure et le libellé exporté. La référence source est polymorphe, car elle peut viser
 * différents types d'écriture ; le service d'export doit donc vérifier que chaque source appartient
 * bien au tenant avant de produire ou de télécharger le fichier.
 */
@Entity("accounting_export_lines")
@Index("ix_accounting_export_lines_export", ["tenantId", "accountingExportId", "lineNumber"])
export class AccountingExportLine extends TenantEntity {
  @Column({ name: "accounting_export_id", type: "uuid" })
  accountingExportId!: string;

  @ManyToOne(() => AccountingExport, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "accounting_export_id", referencedColumnName: "id" },
  ])
  accountingExport!: AccountingExport;

  @Column({ name: "line_number", type: "integer" })
  lineNumber!: number;

  @Column({ name: "source_type", type: "varchar", length: 40 })
  sourceType!: string;

  @Column({ name: "source_id", type: "uuid" })
  sourceId!: string;

  @Column({ name: "account_code", type: "varchar", length: 80, nullable: true })
  accountCode!: string | null;

  @Column({ name: "occurred_at", type: "timestamptz" })
  occurredAt!: Date;

  @Column({ name: "currency", type: "char", length: 3 })
  currency!: string;

  @Column({ name: "debit_minor", type: "bigint", default: "0" })
  debitMinor!: string;

  @Column({ name: "credit_minor", type: "bigint", default: "0" })
  creditMinor!: string;

  @Column({ name: "description", type: "varchar", length: 255 })
  description!: string;

  @Column({ name: "external_reference", type: "varchar", length: 180, nullable: true })
  externalReference!: string | null;
}
