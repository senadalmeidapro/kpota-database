/**
 * Domaine de la relation client, des demandes commerciales et des prestations événementielles.
 * `PublicProfile` présente un traiteur dans l'annuaire ; `Customer` conserve son répertoire privé ;
 * `Lead`, `SalesActivity`, `FollowUp` et `ContactConsent` décrivent les prospects, leur suivi et les
 * autorisations de contact ; `Event` représente une prestation à organiser. Le fichier relie ainsi
 * l'entrée d'une demande à son suivi commercial puis à l'événement, sans confondre demande publique
 * et commande confirmée.
 */
import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { TenantEntity } from "./base.entity";
import { ActivityType, EventStatus, LeadSource, LeadStage } from "./enums";
import { Membership } from "./membership.entity";

/**
 * Vitrine qu'un traiteur choisit d'exposer dans l'annuaire Kpota. Elle rassemble le contenu public,
 * la zone de service et les coordonnées destinées aux visiteurs ; elle ne contient pas les données
 * privées de l'outil de gestion de la relation client (CRM, sigle anglais de « Customer Relationship
 * Management »). `published`
 * constitue le contrôle de visibilité : seule une fiche publiée peut
 * être consultée ou servir de point d'entrée à une demande publique. Son slug est globalement
 * unique pour produire une adresse web stable et éviter toute ambiguïté entre traiteurs.
 */
@Entity("public_profiles")
@Index("uq_public_profiles_slug", ["slug"], {
  unique: true,
})
@Index("ix_public_profiles_directory", ["published", "tenantId"])
export class PublicProfile extends TenantEntity {
  @Column({ type: "varchar", length: 100 })
  slug!: string;

  @Column({ type: "varchar", length: 180 })
  title!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ name: "service_area", type: "jsonb", default: () => "'[]'::jsonb" })
  serviceArea!: string[];

  @Column({ name: "contact_phone", type: "varchar", length: 40, nullable: true })
  contactPhone!: string | null;

  @Column({ name: "contact_email", type: "varchar", length: 254, nullable: true })
  contactEmail!: string | null;

  @Column({ type: "boolean", default: false })
  published!: boolean;

  @Column({ name: "published_at", type: "timestamptz", nullable: true })
  publishedAt!: Date | null;
}

/**
 * Référentiel privé des personnes ou organisations ayant déjà échangé avec le traiteur. Une fiche
 * peut être associée à plusieurs événements et commandes de son tenant ; les coordonnées peuvent
 * manquer lorsqu'elles ne sont pas connues. Les notes restent internes et ne doivent pas être
 * exposées depuis le profil public ni le lien de suivi. La suppression est logique via `deletedAt`
 * afin de préserver les références et l'historique métier.
 */
@Entity("customers")
@Index("ix_customers_tenant_email", ["tenantId", "email"])
@Index("ix_customers_tenant_phone", ["tenantId", "phone"])
export class Customer extends TenantEntity {
  @Column({ name: "display_name", type: "varchar", length: 180 })
  displayName!: string;

  @Column({ type: "varchar", length: 254, nullable: true })
  email!: string | null;

  @Column({ type: "varchar", length: 40, nullable: true })
  phone!: string | null;

  @Column({ name: "organization_name", type: "varchar", length: 180, nullable: true })
  organizationName!: string | null;

  @Column({ type: "text", nullable: true })
  notes!: string | null;

  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt!: Date | null;
}

/**
 * Enregistrement de la permission de contacter une personne pour une finalité et un canal précis.
 * Il peut référencer un client déjà créé, un prospect ou des coordonnées fournies avec une demande
 * publique ; `evidence` conserve le contexte de collecte et `grantedAt`/`withdrawnAt` matérialisent
 * l'accord et son retrait. Les jobs de relance doivent consulter l'état courant du consentement
 * avant chaque envoi, au lieu de déduire cette permission du seul statut du prospect.
 */
@Entity("contact_consents")
@Index("ix_contact_consents_subject", ["tenantId", "customerId", "leadId"])
export class ContactConsent extends TenantEntity {
  @Column({ name: "customer_id", type: "uuid", nullable: true })
  customerId!: string | null;

  @ManyToOne(() => Customer, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "customer_id", referencedColumnName: "id" },
  ])
  customer!: Customer | null;

  @Column({ name: "lead_id", type: "uuid", nullable: true })
  leadId!: string | null;

  @ManyToOne(() => Lead, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "lead_id", referencedColumnName: "id" },
  ])
  lead!: Lead | null;

  @Column({ type: "varchar", length: 254, nullable: true })
  email!: string | null;

  @Column({ type: "varchar", length: 40, nullable: true })
  phone!: string | null;

  @Column({ name: "purpose", type: "varchar", length: 60 })
  purpose!: string;

  @Column({ name: "channel", type: "varchar", length: 30 })
  channel!: string;

  @Column({ name: "granted_at", type: "timestamptz", nullable: true })
  grantedAt!: Date | null;

  @Column({ name: "withdrawn_at", type: "timestamptz", nullable: true })
  withdrawnAt!: Date | null;

  @Column({ name: "evidence", type: "jsonb", default: () => "'{}'::jsonb" })
  evidence!: Record<string, unknown>;
}

/**
 * Prospect et besoin commercial avant la création d'une prestation confirmée. La ligne conserve
 * les coordonnées reçues, le canal d'acquisition, l'étape du pipeline, le besoin événementiel et
 * la personne chargée du suivi ; elle peut être rattachée au profil public et, après identification,
 * à un client existant. Une demande publique crée un prospect mais ne crée ni commande ni réservation
 * de stock. Sa conversion vers un client/événement doit être tracée sans recopier aveuglément les
 * données ni perdre l'origine commerciale.
 */
@Entity("leads")
@Index("ix_leads_pipeline", ["tenantId", "stage", "createdAt"])
@Index("ix_leads_due_follow_up", ["tenantId", "nextFollowUpAt"])
export class Lead extends TenantEntity {
  @Column({ name: "customer_id", type: "uuid", nullable: true })
  customerId!: string | null;

  @ManyToOne(() => Customer, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "customer_id", referencedColumnName: "id" },
  ])
  customer!: Customer | null;

  @Column({ name: "public_profile_id", type: "uuid", nullable: true })
  publicProfileId!: string | null;

  @ManyToOne(() => PublicProfile, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "public_profile_id", referencedColumnName: "id" },
  ])
  publicProfile!: PublicProfile | null;

  @Column({ name: "contact_name", type: "varchar", length: 180 })
  contactName!: string;

  @Column({ name: "contact_email", type: "varchar", length: 254, nullable: true })
  contactEmail!: string | null;

  @Column({ name: "contact_phone", type: "varchar", length: 40, nullable: true })
  contactPhone!: string | null;

  @Column({ type: "enum", enum: LeadSource, enumName: "lead_source" })
  source!: LeadSource;

  @Column({ type: "enum", enum: LeadStage, enumName: "lead_stage", default: LeadStage.NEW })
  stage!: LeadStage;

  @Column({ type: "text", nullable: true })
  request!: string | null;

  @Column({ name: "event_date", type: "date", nullable: true })
  eventDate!: string | null;

  @Column({ name: "guest_count", type: "integer", nullable: true })
  guestCount!: number | null;

  @Column({ name: "contact_consent", type: "boolean", default: false })
  contactConsent!: boolean;

  @Column({ name: "consented_at", type: "timestamptz", nullable: true })
  consentedAt!: Date | null;

  @Column({ name: "next_follow_up_at", type: "timestamptz", nullable: true })
  nextFollowUpAt!: Date | null;

  @Column({ name: "assigned_user_id", type: "uuid", nullable: true })
  assignedUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "assigned_user_id", referencedColumnName: "userId" },
  ])
  assignee!: Membership | null;

  @Column({ name: "lost_reason", type: "text", nullable: true })
  lostReason!: string | null;

  @Column({ name: "converted_at", type: "timestamptz", nullable: true })
  convertedAt!: Date | null;
}

/**
 * Entrée d'historique associée à un prospect : appel, message, rendez-vous, note ou événement système.
 * Elle explique ce qui s'est passé et peut indiquer la prochaine action, sans remplacer l'état
 * courant porté par `Lead`. Ces entrées sont datées et attribuées à un membre lorsque l'action est
 * humaine ; une activité automatisée doit rester identifiable comme telle.
 */
@Entity("sales_activities")
@Index("ix_sales_activities_lead", ["tenantId", "leadId", "createdAt"])
export class SalesActivity extends TenantEntity {
  @Column({ name: "lead_id", type: "uuid" })
  leadId!: string;

  @ManyToOne(() => Lead, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "lead_id", referencedColumnName: "id" },
  ])
  lead!: Lead;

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

  @Column({ type: "enum", enum: ActivityType, enumName: "activity_type" })
  type!: ActivityType;

  @Column({ type: "varchar", length: 180 })
  summary!: string;

  @Column({ type: "text", nullable: true })
  details!: string | null;

  @Column({ name: "next_action_at", type: "timestamptz", nullable: true })
  nextActionAt!: Date | null;

  @Column({ name: "automated", type: "boolean", default: false })
  automated!: boolean;
}

/**
 * Travail futur à effectuer pour faire avancer un prospect, par exemple rappeler ou envoyer une
 * proposition. L'échéance, l'assignation et l'état permettent de construire les vues de suivi ;
 * la complétion est horodatée et doit aussi produire une entrée dans l'historique commercial.
 * `requiresConsent` indique qu'une relance externe automatisée ne peut partir qu'après vérification
 * du consentement actif.
 */
@Entity("follow_ups")
@Index("ix_follow_ups_due", ["tenantId", "status", "scheduledAt"])
export class FollowUp extends TenantEntity {
  @Column({ name: "lead_id", type: "uuid" })
  leadId!: string;

  @ManyToOne(() => Lead, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "lead_id", referencedColumnName: "id" },
  ])
  lead!: Lead;

  @Column({ name: "assigned_user_id", type: "uuid", nullable: true })
  assignedUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "assigned_user_id", referencedColumnName: "userId" },
  ])
  assignee!: Membership | null;

  @Column({ type: "varchar", length: 180 })
  title!: string;

  @Column({ type: "text", nullable: true })
  message!: string | null;

  @Column({ name: "scheduled_at", type: "timestamptz" })
  scheduledAt!: Date;

  @Column({ type: "varchar", length: 24, default: "PENDING" })
  status!: string;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @Column({ name: "requires_consent", type: "boolean", default: true })
  requiresConsent!: boolean;
}

/**
 * Occurrence concrète que le traiteur doit servir : type d'événement, horaires, nombre de convives
 * et lieu. Elle appartient obligatoirement à un client du même espace de traiteur et peut provenir
 * d'un prospect qualifié. Les devis puis la commande s'y rattachent ; la date et l'effectif alimentent la
 * planification de production, les calculs de recettes et les besoins d'approvisionnement. Les
 * coordonnées géographiques de localisation sont facultatives mais doivent être fournies par paire et rester dans leurs
 * plages géographiques valides.
 */
@Entity("events")
@Check("ck_events_guest_count_positive", "guest_count > 0")
@Check(
  "ck_events_coordinate_pair",
  "(venue_latitude IS NULL AND venue_longitude IS NULL) OR (venue_latitude IS NOT NULL AND venue_longitude IS NOT NULL)",
)
@Check("ck_events_latitude_range", "venue_latitude IS NULL OR venue_latitude BETWEEN -90 AND 90")
@Check(
  "ck_events_longitude_range",
  "venue_longitude IS NULL OR venue_longitude BETWEEN -180 AND 180",
)
@Index("ix_events_tenant_date", ["tenantId", "startsAt"])
export class Event extends TenantEntity {
  @Column({ name: "customer_id", type: "uuid" })
  customerId!: string;

  @ManyToOne(() => Customer, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "customer_id", referencedColumnName: "id" },
  ])
  customer!: Customer;

  @Column({ name: "lead_id", type: "uuid", nullable: true })
  leadId!: string | null;

  @ManyToOne(() => Lead, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "lead_id", referencedColumnName: "id" },
  ])
  lead!: Lead | null;

  @Column({ type: "varchar", length: 160 })
  title!: string;

  @Column({ name: "event_type", type: "varchar", length: 80 })
  eventType!: string;

  @Column({
    type: "enum",
    enum: EventStatus,
    enumName: "event_status",
    default: EventStatus.PLANNED,
  })
  status!: EventStatus;

  @Column({ name: "starts_at", type: "timestamptz" })
  startsAt!: Date;

  @Column({ name: "ends_at", type: "timestamptz", nullable: true })
  endsAt!: Date | null;

  @Column({ name: "guest_count", type: "integer" })
  guestCount!: number;

  @Column({ name: "venue_name", type: "varchar", length: 180, nullable: true })
  venueName!: string | null;

  @Column({ name: "venue_address", type: "text" })
  venueAddress!: string;

  @Column({ name: "venue_latitude", type: "numeric", precision: 10, scale: 7, nullable: true })
  venueLatitude!: string | null;

  @Column({ name: "venue_longitude", type: "numeric", precision: 10, scale: 7, nullable: true })
  venueLongitude!: string | null;

  @Column({ type: "text", nullable: true })
  notes!: string | null;
}
