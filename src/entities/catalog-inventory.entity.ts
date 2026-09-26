/**
 * Domaine du catalogue, des menus, des recettes et des approvisionnements. `CatalogItem`, `Menu` et
 * `MenuItem` décrivent les offres vendables ; `Ingredient`, `Recipe` et `RecipeIngredient` décrivent
 * leur composition ; `StockItem` et `InventoryMovement` suivent les quantités disponibles et leurs
 * variations ; `PurchaseRequirement` et `Purchase` couvrent les besoins et achats fournisseurs.
 * Ces données alimentent les devis, la caisse et la préparation sans remplacer les instantanés
 * historiques conservés sur les ventes déjà conclues.
 */
import { Check, Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { AppendOnlyTenantEntity, TenantEntity } from "./base.entity";
import { InventoryMovementType, RequirementStatus } from "./enums";
import { Order } from "./sales.entity";
import { Membership } from "./membership.entity";

/**
 * Article ou service du catalogue commercial privé à un traiteur. Il fournit un nom, une catégorie,
 * une unité, un prix et des indicateurs d'activation/publication ; le même référentiel peut servir
 * au profil public, aux lignes de devis et à la caisse. Publier une offre ne crée pas une vente ni
 * une réservation : le devis ou le ticket conserve son propre instantané du libellé et du prix.
 */
@Entity("catalog_items")
@Index("ix_catalog_items_visible", ["tenantId", "isActive", "isPublished"])
export class CatalogItem extends TenantEntity {
  @Column({ type: "varchar", length: 180 })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ type: "varchar", length: 80 })
  category!: string;

  @Column({ name: "unit_label", type: "varchar", length: 32, default: "portion" })
  unitLabel!: string;

  @Column({ name: "price_minor", type: "bigint" })
  priceMinor!: string;

  @Column({ name: "currency", type: "char", length: 3, default: "XOF" })
  currency!: string;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean;

  @Column({ name: "is_published", type: "boolean", default: false })
  isPublished!: boolean;

  @Column({ name: "image_url", type: "text", nullable: true })
  imageUrl!: string | null;

  @Column({ name: "sort_order", type: "integer", default: 0 })
  sortOrder!: number;
}

/**
 * Collection nommée d'offres alimentaires, par exemple un menu de cérémonie ou une formule de
 * déjeuner. Le menu contrôle son activation et sa visibilité publique ; son contenu ordonné est
 * porté par `MenuItem`. Un menu est une structure de présentation et ne représente ni une commande
 * client ni une recette de production en soi.
 */
@Entity("menus")
@Index("ix_menus_tenant_active", ["tenantId", "isActive"])
export class Menu extends TenantEntity {
  @Column({ type: "varchar", length: 160 })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean;

  @Column({ name: "is_published", type: "boolean", default: false })
  isPublished!: boolean;
}

/**
 * Entrée ordonnée d'un menu, avec son propre nom et sa description commerciale. Elle peut référencer
 * une offre du catalogue et/ou une recette opérationnelle ; ces liens permettent de faire passer
 * un plat de la présentation commerciale au calcul des besoins sans confondre prix vendu et coût
 * ou composition de production. `sortOrder` détermine l'ordre affiché au client et à l'équipe.
 */
@Entity("menu_items")
@Index("ix_menu_items_menu", ["tenantId", "menuId", "sortOrder"])
export class MenuItem extends TenantEntity {
  @Column({ name: "menu_id", type: "uuid" })
  menuId!: string;

  @ManyToOne(() => Menu, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "menu_id", referencedColumnName: "id" },
  ])
  menu!: Menu;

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

  @Column({ name: "recipe_id", type: "uuid", nullable: true })
  recipeId!: string | null;

  @ManyToOne(() => Recipe, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "recipe_id", referencedColumnName: "id" },
  ])
  recipe!: Recipe | null;

  @Column({ type: "varchar", length: 160 })
  name!: string;

  @Column({ type: "text", nullable: true })
  description!: string | null;

  @Column({ name: "price_minor", type: "bigint", nullable: true })
  priceMinor!: string | null;

  @Column({ name: "sort_order", type: "integer", default: 0 })
  sortOrder!: number;
}

/**
 * Fiche de référence d'une matière première ou d'un consommable utilisé par les recettes et le
 * stock. Le nom, la référence interne facultative, l'unité de base et le seuil de réapprovisionnement permettent
 * de consolider les besoins de plusieurs commandes. L'ingrédient est un référentiel ; la quantité
 * réellement possédée se trouve dans `StockItem` et ses variations dans `InventoryMovement`.
 */
@Entity("ingredients")
@Index("uq_ingredients_tenant_sku", ["tenantId", "sku"], {
  unique: true,
})
export class Ingredient extends TenantEntity {
  @Column({ type: "varchar", length: 160 })
  name!: string;

  @Column({ type: "varchar", length: 64, nullable: true })
  sku!: string | null;

  @Column({ name: "base_unit", type: "varchar", length: 32 })
  baseUnit!: string;

  @Column({ name: "reorder_threshold", type: "numeric", precision: 14, scale: 3, default: 0 })
  reorderThreshold!: string;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean;
}

/**
 * Définition versionnée d'une préparation culinaire : instructions, rendement de base et unité de
 * rendement. Sa composition détaillée est portée par `RecipeIngredient`. Modifier une recette doit
 * produire une version identifiable ; les commandes déjà confirmées conservent un instantané de
 * la version utilisée afin que leurs besoins de stock et leur production restent reproductibles.
 */
@Entity("recipes")
@Check("ck_recipe_yield_positive", "base_yield > 0")
@Index("uq_recipes_tenant_name_version", ["tenantId", "name", "versionNumber"], {
  unique: true,
})
export class Recipe extends TenantEntity {
  @Column({ type: "varchar", length: 160 })
  name!: string;

  @Column({ type: "text", nullable: true })
  instructions!: string | null;

  @Column({ name: "base_yield", type: "numeric", precision: 14, scale: 3 })
  baseYield!: string;

  @Column({ name: "yield_unit", type: "varchar", length: 32 })
  yieldUnit!: string;

  @Column({ name: "version_number", type: "integer", default: 1 })
  versionNumber!: number;

  @Column({ name: "is_active", type: "boolean", default: true })
  isActive!: boolean;
}

/**
 * Association entre une recette et un ingrédient, avec la quantité nécessaire pour le rendement
 * de base et son unité. Le couple recette/ingrédient est unique dans le tenant. Le calculateur
 * multiplie cette quantité par le facteur de portions commandées, convertit si nécessaire les
 * unités, puis compare le résultat au stock disponible.
 */
@Entity("recipe_ingredients")
@Index("uq_recipe_ingredient", ["tenantId", "recipeId", "ingredientId"], {
  unique: true,
})
export class RecipeIngredient extends TenantEntity {
  @Column({ name: "recipe_id", type: "uuid" })
  recipeId!: string;

  @ManyToOne(() => Recipe, {
    nullable: false,
    onDelete: "CASCADE",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "recipe_id", referencedColumnName: "id" },
  ])
  recipe!: Recipe;

  @Column({ name: "ingredient_id", type: "uuid" })
  ingredientId!: string;

  @ManyToOne(() => Ingredient, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "ingredient_id", referencedColumnName: "id" },
  ])
  ingredient!: Ingredient;

  @Column({ type: "numeric", precision: 14, scale: 3 })
  quantity!: string;

  @Column({ type: "varchar", length: 32 })
  unit!: string;

  @Column({ type: "text", nullable: true })
  note!: string | null;
}

/**
 * Vue courante du stock d'un ingrédient dans l'entrepôt du tenant. `quantityOnHand` représente la
 * quantité physiquement détenue, tandis que `quantityReserved` protège les besoins des commandes
 * événementielles ; la quantité disponible est leur différence. Cette ligne est un solde de
 * consultation/mise à jour transactionnelle, pas le journal d'audit : toute variation doit aussi
 * créer un `InventoryMovement` et rester non négative.
 */
@Entity("stock_items")
@Check(
  "ck_stock_nonnegative",
  "quantity_on_hand >= 0 AND quantity_reserved >= 0 AND quantity_reserved <= quantity_on_hand",
)
@Index("uq_stock_item_ingredient", ["tenantId", "ingredientId"], {
  unique: true,
})
export class StockItem extends TenantEntity {
  @Column({ name: "ingredient_id", type: "uuid" })
  ingredientId!: string;

  @ManyToOne(() => Ingredient, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "ingredient_id", referencedColumnName: "id" },
  ])
  ingredient!: Ingredient;

  @Column({ name: "quantity_on_hand", type: "numeric", precision: 14, scale: 3, default: 0 })
  quantityOnHand!: string;

  @Column({ name: "quantity_reserved", type: "numeric", precision: 14, scale: 3, default: 0 })
  quantityReserved!: string;

  @Column({ name: "reorder_level", type: "numeric", precision: 14, scale: 3, default: 0 })
  reorderLevel!: string;

  @Column({ name: "last_counted_at", type: "timestamptz", nullable: true })
  lastCountedAt!: Date | null;
}

/**
 * Écriture immuable expliquant une variation du stock : réception, réservation, libération,
 * consommation, vente au comptoir, ajustement ou perte. Elle relie la quantité et le type à l'article de
 * stock, à un acteur éventuel et à une source métier polymorphe (commande, achat ou ticket). Le
 * solde de `StockItem` doit être modifié dans la même transaction que l'ajout de cette écriture ;
 * une correction ultérieure ajoute un mouvement compensatoire plutôt que de réécrire celui-ci.
 */
@Entity("inventory_movements")
@Check("ck_inventory_movement_quantity_positive", "quantity > 0")
@Index("ix_inventory_movements_item_time", ["tenantId", "stockItemId", "createdAt"])
export class InventoryMovement extends AppendOnlyTenantEntity {
  @Column({ name: "stock_item_id", type: "uuid" })
  stockItemId!: string;

  @ManyToOne(() => StockItem, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "stock_item_id", referencedColumnName: "id" },
  ])
  stockItem!: StockItem;

  @Column({ type: "enum", enum: InventoryMovementType, enumName: "inventory_movement_type" })
  type!: InventoryMovementType;

  @Column({ type: "numeric", precision: 14, scale: 3 })
  quantity!: string;

  @Column({ name: "source_type", type: "varchar", length: 40, nullable: true })
  sourceType!: string | null;

  @Column({ name: "source_id", type: "uuid", nullable: true })
  sourceId!: string | null;

  @Column({ name: "idempotency_key", type: "varchar", length: 128, nullable: true })
  idempotencyKey!: string | null;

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

  @Column({ type: "text", nullable: true })
  note!: string | null;
}

/**
 * Résultat du calcul entre la quantité requise pour une commande et le stock disponible au moment
 * du calcul. Il conserve besoin, disponibilité, manque, unité et état d'approvisionnement pour que
 * l'équipe sache quoi acheter. Cette ligne est propre à un couple commande/ingrédient ; elle ne
 * modifie pas le stock tant qu'une réception d'achat n'a pas été enregistrée.
 */
@Entity("purchase_requirements")
@Check(
  "ck_purchase_requirement_quantity",
  "quantity_needed >= 0 AND quantity_available >= 0 AND quantity_missing >= 0",
)
@Index("ix_purchase_requirements_order", ["tenantId", "orderId", "status"])
export class PurchaseRequirement extends TenantEntity {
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

  @Column({ name: "ingredient_id", type: "uuid" })
  ingredientId!: string;

  @ManyToOne(() => Ingredient, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "ingredient_id", referencedColumnName: "id" },
  ])
  ingredient!: Ingredient;

  @Column({ name: "quantity_needed", type: "numeric", precision: 14, scale: 3 })
  quantityNeeded!: string;

  @Column({ name: "quantity_available", type: "numeric", precision: 14, scale: 3 })
  quantityAvailable!: string;

  @Column({ name: "quantity_missing", type: "numeric", precision: 14, scale: 3 })
  quantityMissing!: string;

  @Column({ type: "varchar", length: 32 })
  unit!: string;

  @Column({
    type: "enum",
    enum: RequirementStatus,
    enumName: "requirement_status",
    default: RequirementStatus.TO_BUY,
  })
  status!: RequirementStatus;
}

/**
 * Achat concret effectué pour couvrir un `PurchaseRequirement`. Il enregistre fournisseur, quantité,
 * coût unitaire éventuel, date d'achat et référence de justificatif ; `receivedAt` distingue la
 * commande au fournisseur de la réception physique. Seule la réception validée doit générer le
 * mouvement d'entrée correspondant et augmenter le solde de `StockItem`.
 */
@Entity("purchases")
@Index("ix_purchases_requirement", ["tenantId", "purchaseRequirementId"])
export class Purchase extends TenantEntity {
  @Column({ name: "purchase_requirement_id", type: "uuid" })
  purchaseRequirementId!: string;

  @ManyToOne(() => PurchaseRequirement, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn([
    { name: "tenant_id", referencedColumnName: "tenantId" },
    { name: "purchase_requirement_id", referencedColumnName: "id" },
  ])
  requirement!: PurchaseRequirement;

  @Column({ name: "supplier_name", type: "varchar", length: 180, nullable: true })
  supplierName!: string | null;

  @Column({ type: "numeric", precision: 14, scale: 3 })
  quantity!: string;

  @Column({ type: "varchar", length: 32 })
  unit!: string;

  @Column({ name: "unit_cost_minor", type: "bigint", nullable: true })
  unitCostMinor!: string | null;

  @Column({ name: "purchased_at", type: "timestamptz", nullable: true })
  purchasedAt!: Date | null;

  @Column({ name: "received_at", type: "timestamptz", nullable: true })
  receivedAt!: Date | null;

  @Column({ name: "receipt_reference", type: "varchar", length: 100, nullable: true })
  receiptReference!: string | null;

  @Column({ type: "text", nullable: true })
  note!: string | null;
}
