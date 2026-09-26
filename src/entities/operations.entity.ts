/**
 * Domaine de l'exécution des commandes confirmées. `Preparation` planifie le travail de production
 * ; `PreparationTask`, `Checklist` et `ChecklistItem` détaillent les tâches et contrôles à réaliser ;
 * `Delivery` suit la remise de la commande au destinataire. Ces entités transforment une commande
 * commerciale en travail attribué à l'équipe, contrôlé avant départ puis livré avec un état et une
 * preuve de résultat.
 */
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { TenantEntity } from "./base.entity";
import { DeliveryStatus, PreparationStatus, TaskStatus } from "./enums";
import { Order } from "./sales.entity";
import { Membership } from "./membership.entity";

/**
 * Dossier de production généré pour une commande confirmée. Il centralise l'état, les fenêtres de
 * planification, les dates de démarrage et de validation, ainsi qu'un éventuel motif de blocage.
 * Il est unique par commande et regroupe tâches et checklist. Le passage à `READY` signifie que la
 * préparation a été contrôlée ; le service doit refuser cette transition si une tâche ou un point
 * obligatoire reste bloqué ou incomplet.
 */
@Entity("preparations")
@Index("uq_preparations_order", ["tenantId", "orderId"], {
  unique: true,
})
export class Preparation extends TenantEntity {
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

  @Column({
    type: "enum",
    enum: PreparationStatus,
    enumName: "preparation_status",
    default: PreparationStatus.PENDING,
  })
  status!: PreparationStatus;

  @Column({ name: "planned_start_at", type: "timestamptz", nullable: true })
  plannedStartAt!: Date | null;

  @Column({ name: "planned_end_at", type: "timestamptz", nullable: true })
  plannedEndAt!: Date | null;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt!: Date | null;

  @Column({ name: "ready_at", type: "timestamptz", nullable: true })
  readyAt!: Date | null;

  @Column({ name: "blocked_reason", type: "text", nullable: true })
  blockedReason!: string | null;
}

/**
 * Unité de travail concrète d'un plan de production : préparer un plat, conditionner du matériel
 * ou réaliser une autre étape nécessaire à la prestation. La ligne rattache la tâche à la
 * préparation et à la commande, précise un membre responsable, les horaires, les instructions et
 * l'état. Un blocage doit inclure son motif et rester visible au responsable ; les créneaux servent
 * aussi à repérer les conflits de planning.
 */
@Entity("preparation_tasks")
@Index("ix_preparation_tasks_schedule", ["tenantId", "status", "scheduledAt"])
@Index("ix_preparation_tasks_assignee", ["tenantId", "assigneeUserId", "scheduledAt"])
export class PreparationTask extends TenantEntity {
  @Column({ name: "preparation_id", type: "uuid" })
  preparationId!: string;

  @ManyToOne(() => Preparation, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "preparation_id", referencedColumnName: "id" },
  ])
  preparation!: Preparation;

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

  @Column({ name: "assignee_user_id", type: "uuid", nullable: true })
  assigneeUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "assignee_user_id", referencedColumnName: "userId" },
  ])
  assignee!: Membership | null;

  @Column({ type: "varchar", length: 180 })
  title!: string;

  @Column({ type: "text", nullable: true })
  instructions!: string | null;

  @Column({ type: "enum", enum: TaskStatus, enumName: "task_status", default: TaskStatus.TODO })
  status!: TaskStatus;

  @Column({ name: "scheduled_at", type: "timestamptz", nullable: true })
  scheduledAt!: Date | null;

  @Column({ name: "due_at", type: "timestamptz", nullable: true })
  dueAt!: Date | null;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt!: Date | null;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @Column({ name: "blocked_reason", type: "text", nullable: true })
  blockedReason!: string | null;
}

/**
 * Ensemble nommé de vérifications appliquées à une préparation avant son passage à l'état prêt.
 * Il appartient à un plan de production et garde qui a validé la checklist ainsi que la date de
 * validation. Les vérifications individuelles sont stockées dans `ChecklistItem` afin de garder
 * leur ordre et leur preuve de réalisation.
 */
@Entity("checklists")
@Index("uq_checklists_preparation", ["tenantId", "preparationId"], {
  unique: true,
})
export class Checklist extends TenantEntity {
  @Column({ name: "preparation_id", type: "uuid" })
  preparationId!: string;

  @ManyToOne(() => Preparation, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "preparation_id", referencedColumnName: "id" },
  ])
  preparation!: Preparation;

  @Column({ type: "varchar", length: 160 })
  name!: string;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @Column({ name: "completed_by_user_id", type: "uuid", nullable: true })
  completedByUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "completed_by_user_id", referencedColumnName: "userId" },
  ])
  completedBy!: Membership | null;
}

/**
 * Vérification précise de la checklist, par exemple contrôler les quantités ou charger le matériel.
 * Le drapeau `isRequired` différencie les prérequis de simples rappels ; l'état, l'acteur, l'heure et
 * une note forment la preuve de contrôle. La logique métier doit empêcher la préparation de devenir
 * prête tant qu'un élément obligatoire n'est pas validé.
 */
@Entity("checklist_items")
@Index("ix_checklist_items_checklist", ["tenantId", "checklistId", "sortOrder"])
export class ChecklistItem extends TenantEntity {
  @Column({ name: "checklist_id", type: "uuid" })
  checklistId!: string;

  @ManyToOne(() => Checklist, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "checklist_id", referencedColumnName: "id" },
  ])
  checklist!: Checklist;

  @Column({ type: "varchar", length: 180 })
  label!: string;

  @Column({ name: "is_required", type: "boolean", default: true })
  isRequired!: boolean;

  @Column({ name: "is_completed", type: "boolean", default: false })
  isCompleted!: boolean;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @Column({ name: "completed_by_user_id", type: "uuid", nullable: true })
  completedByUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "completed_by_user_id", referencedColumnName: "userId" },
  ])
  completedBy!: Membership | null;

  @Column({ name: "sort_order", type: "integer", default: 0 })
  sortOrder!: number;

  @Column({ type: "text", nullable: true })
  note!: string | null;
}

/**
 * Mission de livraison exécutée par l'équipe du traiteur pour une commande. Elle conserve le
 * livreur membre du tenant, l'adresse, le créneau, les étapes de course et la confirmation du
 * destinataire ; un motif est requis si la remise échoue. Le suivi client et le partage des
 * coordonnées du système GPS (« Global Positioning System », ou système de positionnement global)
 * sont deux autorisations distinctes. Le partage de
 * position doit être activé avec l'accord du client, expirer à la fin de la course et ne rendre
 * publiques que des informations limitées.
 */
@Entity("deliveries")
@Index("uq_deliveries_order", ["tenantId", "orderId"], {
  unique: true,
})
@Index("ix_deliveries_schedule", ["tenantId", "status", "scheduledAt"])
export class Delivery extends TenantEntity {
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

  @Column({ name: "driver_user_id", type: "uuid", nullable: true })
  driverUserId!: string | null;

  @ManyToOne(() => Membership, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "driver_user_id", referencedColumnName: "userId" },
  ])
  driver!: Membership | null;

  @Column({
    type: "enum",
    enum: DeliveryStatus,
    enumName: "delivery_status",
    default: DeliveryStatus.PLANNED,
  })
  status!: DeliveryStatus;

  @Column({ name: "delivery_address", type: "text" })
  deliveryAddress!: string;

  @Column({ name: "scheduled_at", type: "timestamptz", nullable: true })
  scheduledAt!: Date | null;

  @Column({ name: "departed_at", type: "timestamptz", nullable: true })
  departedAt!: Date | null;

  @Column({ name: "delivered_at", type: "timestamptz", nullable: true })
  deliveredAt!: Date | null;

  @Column({ name: "received_by", type: "varchar", length: 180, nullable: true })
  receivedBy!: string | null;

  @Column({ name: "proof_reference", type: "text", nullable: true })
  proofReference!: string | null;

  @Column({ name: "customer_tracking_enabled", type: "boolean", default: false })
  customerTrackingEnabled!: boolean;

  @Column({ name: "location_sharing_enabled", type: "boolean", default: false })
  locationSharingEnabled!: boolean;

  @Column({ name: "location_sharing_expires_at", type: "timestamptz", nullable: true })
  locationSharingExpiresAt!: Date | null;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason!: string | null;
}
