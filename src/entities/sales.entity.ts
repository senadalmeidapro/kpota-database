/**
 * Domaine du cycle commercial et des ventes. `Quote` et `QuoteItem` modélisent les devis et leurs
 * lignes versionnées ; `Order` et `OrderItem` représentent les prestations événementielles
 * confirmées ; `PosSale` et `PosSaleItem` enregistrent les ventes immédiates à la caisse du point de
 * vente ; `CashRegisterShift` suit les périodes de tenue de caisse. Les devis et commandes servent
 * aux prestations planifiées, tandis que les ventes au comptoir suivent un parcours distinct.
 */
import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { TenantEntity } from "./base.entity";
import { OrderStatus, QuoteStatus, SaleStatus } from "./enums";
import { Event, Customer } from "./crm.entity";
import { CatalogItem, MenuItem } from "./catalog-inventory.entity";
import { Membership } from "./membership.entity";

/**
 * Proposition commerciale chiffrée pour un événement. Elle contient son numéro et sa révision,
 * son état d'envoi/acceptation, ses totaux en unités monétaires mineures et ses conditions ; ses
 * détails tarifés résident dans `QuoteItem`. Accepter un devis permet de le convertir en commande,
 * tandis qu'une modification substantielle doit créer une nouvelle révision liée par
 * `supersedesQuoteId`, sans altérer la version déjà envoyée ou acceptée.
 */
@Entity("quotes")
@Check(
  "ck_quote_amounts_nonnegative",
  "subtotal_minor >= 0 AND discount_minor >= 0 AND tax_minor >= 0 AND total_minor >= 0",
)
@Index("uq_quotes_tenant_number_revision", ["tenantId", "quoteNumber", "revision"], {
  unique: true,
})
@Index("ix_quotes_event", ["tenantId", "eventId", "createdAt"])
export class Quote extends TenantEntity {
  @Column({ name: "event_id", type: "uuid" })
  eventId!: string;

  @ManyToOne(() => Event, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "event_id", referencedColumnName: "id" },
  ])
  event!: Event;

  @Column({ name: "quote_number", type: "varchar", length: 40 })
  quoteNumber!: string;

  @Column({ type: "integer", default: 1 })
  revision!: number;

  @Column({ type: "enum", enum: QuoteStatus, enumName: "quote_status", default: QuoteStatus.DRAFT })
  status!: QuoteStatus;

  @Column({ name: "currency", type: "char", length: 3, default: "XOF" })
  currency!: string;

  @Column({ name: "subtotal_minor", type: "bigint", default: "0" })
  subtotalMinor!: string;

  @Column({ name: "discount_minor", type: "bigint", default: "0" })
  discountMinor!: string;

  @Column({ name: "tax_minor", type: "bigint", default: "0" })
  taxMinor!: string;

  @Column({ name: "total_minor", type: "bigint", default: "0" })
  totalMinor!: string;

  @Column({ name: "valid_until", type: "date", nullable: true })
  validUntil!: string | null;

  @Column({ type: "text", nullable: true })
  terms!: string | null;

  @Column({ name: "sent_at", type: "timestamptz", nullable: true })
  sentAt!: Date | null;

  @Column({ name: "accepted_at", type: "timestamptz", nullable: true })
  acceptedAt!: Date | null;

  @Column({ name: "supersedes_quote_id", type: "uuid", nullable: true })
  supersedesQuoteId!: string | null;

  @ManyToOne(() => Quote, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "supersedes_quote_id", referencedColumnName: "id" },
  ])
  supersedesQuote!: Quote | null;
}

/**
 * Article ou service proposé dans un devis. La description, l'unité, la quantité, le prix unitaire
 * et le total de ligne forment l'instantané lisible envoyé au client, même si le catalogue change
 * ensuite. `catalogItemId` est une référence facultative ; elle ne remplace pas les valeurs copiées
 * sur la ligne, qui servent au calcul du devis et à son audit.
 */
@Entity("quote_items")
@Index("ix_quote_items_quote", ["tenantId", "quoteId"])
export class QuoteItem extends TenantEntity {
  @Column({ name: "quote_id", type: "uuid" })
  quoteId!: string;

  @ManyToOne(() => Quote, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "quote_id", referencedColumnName: "id" },
  ])
  quote!: Quote;

  @Column({ name: "catalog_item_id", type: "uuid", nullable: true })
  catalogItemId!: string | null;

  @ManyToOne(() => CatalogItem, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "catalog_item_id", referencedColumnName: "id" },
  ])
  catalogItem!: CatalogItem | null;

  @Column({ type: "varchar", length: 180 })
  description!: string;

  @Column({ type: "numeric", precision: 14, scale: 3, default: 1 })
  quantity!: string;

  @Column({ name: "unit_label", type: "varchar", length: 32, default: "unité" })
  unitLabel!: string;

  @Column({ name: "unit_price_minor", type: "bigint" })
  unitPriceMinor!: string;

  @Column({ name: "line_total_minor", type: "bigint" })
  lineTotalMinor!: string;

  @Column({ name: "sort_order", type: "integer", default: 0 })
  sortOrder!: number;
}

/**
 * Engagement accepté par le traiteur et racine de l'exécution opérationnelle. Une commande peut
 * provenir d'un devis accepté ou être créée directement pour un événement ; son numéro, son statut,
 * son montant convenu et ses horodatages structurent le parcours paiement → stock → préparation →
 * livraison. La confirmation doit être transactionnelle avec la copie des lignes/recettes, la
 * réservation du stock et la création du plan de préparation. Une annulation conserve sa raison
 * et son historique et ne supprime pas les écritures déjà créées.
 */
@Entity("orders")
@Check("ck_order_total_nonnegative", "total_minor >= 0")
@Index("uq_orders_tenant_number", ["tenantId", "orderNumber"], {
  unique: true,
})
@Index("ix_orders_status_date", ["tenantId", "status", "serviceAt"])
export class Order extends TenantEntity {
  @Column({ name: "event_id", type: "uuid", nullable: true })
  eventId!: string | null;

  @ManyToOne(() => Event, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "event_id", referencedColumnName: "id" },
  ])
  event!: Event | null;

  @Column({ name: "quote_id", type: "uuid", nullable: true, unique: true })
  quoteId!: string | null;

  @ManyToOne(() => Quote, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "quote_id", referencedColumnName: "id" },
  ])
  quote!: Quote | null;

  @Column({ name: "order_number", type: "varchar", length: 40 })
  orderNumber!: string;

  @Column({
    type: "enum",
    enum: OrderStatus,
    enumName: "order_status",
    default: OrderStatus.CONFIRMED,
  })
  status!: OrderStatus;

  @Column({ name: "currency", type: "char", length: 3, default: "XOF" })
  currency!: string;

  @Column({ name: "total_minor", type: "bigint" })
  totalMinor!: string;

  @Column({ name: "service_at", type: "timestamptz", nullable: true })
  serviceAt!: Date | null;

  @Column({ name: "confirmed_at", type: "timestamptz", nullable: true })
  confirmedAt!: Date | null;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt!: Date | null;

  @Column({ name: "cancelled_at", type: "timestamptz", nullable: true })
  cancelledAt!: Date | null;

  @Column({ name: "cancellation_reason", type: "text", nullable: true })
  cancellationReason!: string | null;

  @Column({ name: "customer_note", type: "text", nullable: true })
  customerNote!: string | null;
}

/**
 * Prestation commandée avec quantité, unité, prix et total convenus. `itemSnapshot` conserve le
 * libellé vendu ; `recipeSnapshot` fige les ingrédients et quantités utilisés pour calculer les
 * besoins, afin qu'une édition ultérieure du menu ou de la recette ne réécrive pas une commande
 * confirmée. Ces lignes alimentent la production et, selon le workflow, les mouvements de stock.
 */
@Entity("order_items")
@Index("ix_order_items_order", ["tenantId", "orderId"])
export class OrderItem extends TenantEntity {
  @Column({ name: "order_id", type: "uuid" })
  orderId!: string;

  @ManyToOne(() => Order, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "order_id", referencedColumnName: "id" },
  ])
  order!: Order;

  @Column({ name: "menu_item_id", type: "uuid", nullable: true })
  menuItemId!: string | null;

  @ManyToOne(() => MenuItem, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "menu_item_id", referencedColumnName: "id" },
  ])
  menuItem!: MenuItem | null;

  @Column({ type: "varchar", length: 180 })
  description!: string;

  @Column({ type: "numeric", precision: 14, scale: 3 })
  quantity!: string;

  @Column({ name: "unit_label", type: "varchar", length: 32 })
  unitLabel!: string;

  @Column({ name: "unit_price_minor", type: "bigint" })
  unitPriceMinor!: string;

  @Column({ name: "line_total_minor", type: "bigint" })
  lineTotalMinor!: string;

  @Column({ name: "recipe_snapshot", type: "jsonb", nullable: true })
  recipeSnapshot!: Record<string, unknown> | null;

  @Column({ name: "item_snapshot", type: "jsonb", default: () => "'{}'::jsonb" })
  itemSnapshot!: Record<string, unknown>;

  @Column({ name: "sort_order", type: "integer", default: 0 })
  sortOrder!: number;
}

/**
 * Vente directe au comptoir, distincte d'une prestation événementielle mais rattachée à une
 * session de caisse. POS signifie « Point of Sale », traduit ici par « point de vente » : dans
 * Kpota, il s'agit de l'écran de caisse qui enregistre une vente immédiate, par exemple un repas
 * vendu sur place ou à emporter, sans devis ni planification d'événement. Le ticket contient
 * l'opérateur, son état de règlement, ses lignes et son total. Une clé anti-doublon permet de
 * synchroniser les ventes enregistrées hors connexion sans les créer plusieurs fois. Toute
 * annulation ou tout remboursement doit rester historisé et rapproché du stock et des paiements.
 */
@Entity("pos_sales")
@Index("uq_pos_sales_tenant_number", ["tenantId", "saleNumber"], {
  unique: true,
})
@Index("uq_pos_sales_tenant_idempotency", ["tenantId", "idempotencyKey"], {
  unique: true,
})
@Index("ix_pos_sales_shift", ["tenantId", "cashRegisterShiftId", "createdAt"])
export class PosSale extends TenantEntity {
  @Column({ name: "cash_register_shift_id", type: "uuid" })
  cashRegisterShiftId!: string;

  @ManyToOne(() => CashRegisterShift, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "cash_register_shift_id", referencedColumnName: "id" },
  ])
  cashRegisterShift!: unknown;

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

  @Column({ name: "cashier_user_id", type: "uuid" })
  cashierUserId!: string;

  @ManyToOne(() => Membership, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "cashier_user_id", referencedColumnName: "userId" },
  ])
  cashier!: Membership;

  @Column({ name: "sale_number", type: "varchar", length: 40 })
  saleNumber!: string;

  @Column({ type: "enum", enum: SaleStatus, enumName: "sale_status", default: SaleStatus.OPEN })
  status!: SaleStatus;

  @Column({ name: "currency", type: "char", length: 3, default: "XOF" })
  currency!: string;

  @Column({ name: "total_minor", type: "bigint", default: "0" })
  totalMinor!: string;

  @Column({ name: "idempotency_key", type: "varchar", length: 128 })
  idempotencyKey!: string;

  @Column({ name: "client_created_at", type: "timestamptz", nullable: true })
  clientCreatedAt!: Date | null;

  @Column({ name: "synced_at", type: "timestamptz", nullable: true })
  syncedAt!: Date | null;

  @Column({ name: "voided_at", type: "timestamptz", nullable: true })
  voidedAt!: Date | null;

  @Column({ name: "void_reason", type: "text", nullable: true })
  voidReason!: string | null;
}

/**
 * Ligne d'un ticket de caisse du point de vente. Elle copie le libellé vendu, la quantité et les
 * montants au moment de l'encaissement pour conserver le reçu historique, même après une
 * modification du prix catalogue.
 * La référence catalogue est facultative pour permettre les ventes libres autorisées par le
 * workflow, mais toute sortie de stock associée doit rester traçable dans le journal de stock.
 */
@Entity("pos_sale_items")
@Index("ix_pos_sale_items_sale", ["tenantId", "posSaleId"])
export class PosSaleItem extends TenantEntity {
  @Column({ name: "pos_sale_id", type: "uuid" })
  posSaleId!: string;

  @ManyToOne(() => PosSale, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "pos_sale_id", referencedColumnName: "id" },
  ])
  sale!: PosSale;

  @Column({ name: "catalog_item_id", type: "uuid", nullable: true })
  catalogItemId!: string | null;

  @ManyToOne(() => CatalogItem, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "catalog_item_id", referencedColumnName: "id" },
  ])
  catalogItem!: CatalogItem | null;

  @Column({ type: "varchar", length: 180 })
  description!: string;

  @Column({ type: "numeric", precision: 14, scale: 3 })
  quantity!: string;

  @Column({ name: "unit_price_minor", type: "bigint" })
  unitPriceMinor!: string;

  @Column({ name: "line_total_minor", type: "bigint" })
  lineTotalMinor!: string;
}

/**
 * Période pendant laquelle un membre est responsable d'une caisse physique. L'ouverture fixe le
 * fonds initial ; les ventes et écritures en espèces permettent ensuite de calculer le montant
 * attendu, que l'on compare au comptage réel à la clôture. L'écart et la note de clôture servent
 * au rapprochement et à l'audit. Toute vente au point de vente doit être rattachée à une session
 * de caisse ouverte et valide.
 */
@Entity("cash_register_shifts")
@Index("ix_cash_shifts_open", ["tenantId", "status", "openedAt"])
export class CashRegisterShift extends TenantEntity {
  @Column({ name: "cashier_user_id", type: "uuid" })
  cashierUserId!: string;

  @ManyToOne(() => Membership, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "cashier_user_id", referencedColumnName: "userId" },
  ])
  cashier!: Membership;

  @Column({ name: "register_name", type: "varchar", length: 80, nullable: true })
  registerName!: string | null;

  @Column({ name: "opening_float_minor", type: "bigint", default: "0" })
  openingFloatMinor!: string;

  @Column({ name: "expected_cash_minor", type: "bigint", nullable: true })
  expectedCashMinor!: string | null;

  @Column({ name: "counted_cash_minor", type: "bigint", nullable: true })
  countedCashMinor!: string | null;

  @Column({ name: "variance_minor", type: "bigint", nullable: true })
  varianceMinor!: string | null;

  @Column({ type: "varchar", length: 24, default: "OPEN" })
  status!: string;

  @Column({ name: "opened_at", type: "timestamptz" })
  openedAt!: Date;

  @Column({ name: "closed_at", type: "timestamptz", nullable: true })
  closedAt!: Date | null;

  @Column({ name: "closing_note", type: "text", nullable: true })
  closingNote!: string | null;
}
