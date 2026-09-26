/**
 * Valeurs contrôlées communes aux différents domaines de Kpota. Ces énumérations décrivent les
 * états du compte et des accès, les étapes commerciales et événementielles, les états des devis,
 * commandes, ventes et paiements, les mouvements de stock, les tâches opérationnelles, les
 * livraisons et les exports comptables. Les stocker comme valeurs partagées évite que les entités
 * et services n'inventent des états textuels incompatibles.
 */
/** États possibles d'une entreprise cliente de la plateforme. */
export enum TenantStatus {
  /** Inscription créée, en attente de validation ou de configuration. */
  PENDING = "PENDING",
  /** Entreprise autorisée à utiliser Kpota. */
  ACTIVE = "ACTIVE",
  /** Accès temporairement suspendu sans suppression des données. */
  SUSPENDED = "SUSPENDED",
  /** Activité clôturée ; les données sont conservées selon la politique de rétention. */
  CLOSED = "CLOSED",
}

/** Rôles d'une entreprise ; le serveur vérifie aussi les permissions de chaque opération. */
export enum MembershipRole {
  /** Propriétaire pouvant administrer l'entreprise et son équipe. */
  OWNER = "OWNER",
  /** Responsable des opérations et de l'activité commerciale. */
  MANAGER = "MANAGER",
  /** Utilisateur autorisé à encaisser et gérer une session de caisse. */
  CASHIER = "CASHIER",
  /** Membre de l'équipe de cuisine chargé de la production. */
  KITCHEN = "KITCHEN",
  /** Membre affecté aux livraisons. */
  DRIVER = "DRIVER",
  /** Utilisateur autorisé à consulter et exporter les données financières. */
  ACCOUNTANT = "ACCOUNTANT",
}

/** État générique d'activation d'une configuration ou d'une offre. */
export enum RecordStatus {
  /** Élément utilisable dans les workflows actifs. */
  ACTIVE = "ACTIVE",
  /** Élément conservé mais non proposé pour de nouvelles opérations. */
  INACTIVE = "INACTIVE",
}

/** Canal d'origine d'une demande commerciale. */
export enum LeadSource {
  /** Formulaire transmis depuis l'annuaire public Kpota. */
  PUBLIC_DIRECTORY = "PUBLIC_DIRECTORY",
  /** Demande reçue sur WhatsApp. */
  WHATSAPP = "WHATSAPP",
  /** Demande reçue par appel téléphonique. */
  PHONE = "PHONE",
  /** Demande issue d'un réseau social. */
  SOCIAL = "SOCIAL",
  /** Contact transmis par une recommandation. */
  REFERRAL = "REFERRAL",
  /** Contact établi directement sur le lieu de vente. */
  WALK_IN = "WALK_IN",
  /** Source qui ne correspond à aucune catégorie connue. */
  OTHER = "OTHER",
}

/** Étape du pipeline de qualification d'un prospect. */
export enum LeadStage {
  /** Demande reçue et pas encore qualifiée. */
  NEW = "NEW",
  /** Besoin et coordonnées du prospect vérifiés. */
  QUALIFIED = "QUALIFIED",
  /** Proposition tarifaire envoyée au prospect. */
  QUOTE_SENT = "QUOTE_SENT",
  /** Conditions ou détails de la prestation en discussion. */
  NEGOTIATION = "NEGOTIATION",
  /** Demande convertie en activité commerciale gagnée. */
  WON = "WON",
  /** Demande abandonnée ou perdue, avec motif conservé. */
  LOST = "LOST",
}

/** Nature d'une interaction enregistrée dans l'historique commercial. */
export enum ActivityType {
  /** Appel téléphonique avec le prospect ou le client. */
  CALL = "CALL",
  /** Échange par courrier électronique. */
  EMAIL = "EMAIL",
  /** Échange par messagerie WhatsApp. */
  WHATSAPP = "WHATSAPP",
  /** Rencontre ou rendez-vous en personne. */
  MEETING = "MEETING",
  /** Note interne sans échange externe. */
  NOTE = "NOTE",
  /** Événement ajouté automatiquement par le système. */
  SYSTEM = "SYSTEM",
}

/** État du cycle de vie d'un événement client. */
export enum EventStatus {
  /** Événement saisi mais pas encore confirmé par une commande. */
  PLANNED = "PLANNED",
  /** Un devis est en cours pour cet événement. */
  QUOTED = "QUOTED",
  /** Prestation confirmée et planifiable. */
  CONFIRMED = "CONFIRMED",
  /** Prestation terminée. */
  COMPLETED = "COMPLETED",
  /** Événement annulé avec son historique conservé. */
  CANCELLED = "CANCELLED",
}

/** État d'un devis et de sa révision commerciale. */
export enum QuoteStatus {
  /** Brouillon modifiable en interne. */
  DRAFT = "DRAFT",
  /** Devis envoyé au client. */
  SENT = "SENT",
  /** Proposition acceptée par le client. */
  ACCEPTED = "ACCEPTED",
  /** Proposition refusée par le client. */
  REJECTED = "REJECTED",
  /** Proposition arrivée à sa date d'expiration. */
  EXPIRED = "EXPIRED",
  /** Proposition remplacée par une nouvelle révision. */
  SUPERSEDED = "SUPERSEDED",
}

/** État d'exécution de la commande confirmée. */
export enum OrderStatus {
  /** Commande confirmée et prête à être exécutée. */
  CONFIRMED = "CONFIRMED",
  /** La préparation opérationnelle est en cours. */
  IN_PREPARATION = "IN_PREPARATION",
  /** La checklist obligatoire permet de déclarer la commande prête. */
  READY = "READY",
  /** Commande partie en livraison. */
  OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY",
  /** Livraison remise au destinataire. */
  DELIVERED = "DELIVERED",
  /** Dossier opérationnel clôturé. */
  COMPLETED = "COMPLETED",
  /** Commande annulée, sans effacer ses écritures ni son historique. */
  CANCELLED = "CANCELLED",
}

/** État de règlement d'une vente directe au point de vente. */
export enum SaleStatus {
  /** Ticket saisi, paiement pas encore finalisé. */
  OPEN = "OPEN",
  /** Total du ticket réglé. */
  PAID = "PAID",
  /** Une partie du ticket reste à régler. */
  PARTIALLY_PAID = "PARTIALLY_PAID",
  /** Ticket annulé avec une opération tracée. */
  VOIDED = "VOIDED",
  /** Totalement ou partiellement remboursée. */
  REFUNDED = "REFUNDED",
}

/** Type d'écriture immuable inscrite dans le registre financier. */
export enum PaymentEntryType {
  /** Encaissement reçu ou en attente de confirmation. */
  PAYMENT = "PAYMENT",
  /** Remboursement compensant un encaissement précédent. */
  REFUND = "REFUND",
  /** Contestation ou rétrofacturation signalée par un prestataire. */
  CHARGEBACK = "CHARGEBACK",
  /** Écriture compensatoire annulant une écriture précédente. */
  REVERSAL = "REVERSAL",
}

/** État de traitement ou de rapprochement d'une écriture de paiement. */
export enum PaymentStatus {
  /** Paiement initié, confirmation attendue. */
  PENDING = "PENDING",
  /** Paiement confirmé par le prestataire ou un rapprochement autorisé. */
  CONFIRMED = "CONFIRMED",
  /** Prestataire ou saisie a signalé un échec. */
  FAILED = "FAILED",
  /** Tentative arrêtée avant confirmation. */
  CANCELLED = "CANCELLED",
  /** Écriture reçue mais à vérifier avant de modifier le solde. */
  RECONCILIATION_REQUIRED = "RECONCILIATION_REQUIRED",
}

/** Moyen déclaré pour une écriture financière. */
export enum PaymentMethod {
  /** Espèces reçues directement par l'équipe. */
  CASH = "CASH",
  /** Paiement via un service Mobile Money. */
  MOBILE_MONEY = "MOBILE_MONEY",
  /** Paiement par carte traité par un prestataire externe. */
  CARD = "CARD",
  /** Virement bancaire. */
  BANK_TRANSFER = "BANK_TRANSFER",
  /** Moyen non couvert par les catégories précédentes. */
  OTHER = "OTHER",
}

/** Prestataire externe ou mode manuel associé à une opération financière. */
export enum ProviderName {
  /** Écriture saisie ou rapprochée par un membre autorisé. */
  MANUAL = "MANUAL",
  /** Prestataire Mobile Money MTN. */
  MTN_MOMO = "MTN_MOMO",
  /** Prestataire Mobile Money Moov. */
  MOOV_MONEY = "MOOV_MONEY",
  /** Prestataire de paiement Stripe. */
  STRIPE = "STRIPE",
  /** Prestataire non encore catégorisé. */
  OTHER = "OTHER",
}

/** Nature d'un mouvement du journal de stock. */
export enum InventoryMovementType {
  /** Réception physique d'une marchandise. */
  RECEIPT = "RECEIPT",
  /** Quantité mise de côté pour une commande confirmée. */
  RESERVATION = "RESERVATION",
  /** Réservation libérée après modification ou annulation. */
  RELEASE = "RELEASE",
  /** Quantité consommée pour exécuter une prestation. */
  CONSUMPTION = "CONSUMPTION",
  /** Sortie de stock enregistrée par la caisse lors d'une vente immédiate au point de vente. */
  POS_SALE = "POS_SALE",
  /** Correction issue d'un inventaire contrôlé. */
  ADJUSTMENT = "ADJUSTMENT",
  /** Perte, casse ou produit impropre à la vente. */
  WASTE = "WASTE",
}

/** Cycle de traitement d'un besoin d'approvisionnement. */
export enum RequirementStatus {
  /** Quantité manquante identifiée, achat à effectuer. */
  TO_BUY = "TO_BUY",
  /** Achat commandé au fournisseur. */
  ORDERED = "ORDERED",
  /** Marchandise reçue et stock mise à jour. */
  RECEIVED = "RECEIVED",
  /** Besoin supprimé car la prestation n'en a plus besoin. */
  CANCELLED = "CANCELLED",
}

/** État du plan de production associé à une commande. */
export enum PreparationStatus {
  /** Plan créé, démarrage non encore enregistré. */
  PENDING = "PENDING",
  /** Au moins une tâche de préparation est en cours. */
  IN_PROGRESS = "IN_PROGRESS",
  /** Une difficulté bloque l'exécution. */
  BLOCKED = "BLOCKED",
  /** Préparation validée par les contrôles requis. */
  READY = "READY",
  /** Plan arrêté à la suite d'une annulation. */
  CANCELLED = "CANCELLED",
}

/** État d'une tâche individuelle de préparation. */
export enum TaskStatus {
  /** Tâche à réaliser. */
  TODO = "TODO",
  /** Tâche commencée mais pas terminée. */
  IN_PROGRESS = "IN_PROGRESS",
  /** Tâche terminée et horodatée. */
  DONE = "DONE",
  /** Tâche bloquée avec un motif à traiter. */
  BLOCKED = "BLOCKED",
}

/** Étape de la livraison d'une commande. */
export enum DeliveryStatus {
  /** Course planifiée mais pas encore préparée. */
  PLANNED = "PLANNED",
  /** Commande en cours de chargement. */
  TO_LOAD = "TO_LOAD",
  /** Livreur en route vers le lieu de livraison. */
  IN_TRANSIT = "IN_TRANSIT",
  /** Réception confirmée par le destinataire. */
  DELIVERED = "DELIVERED",
  /** Livraison impossible, motif à conserver. */
  FAILED = "FAILED",
  /** Livraison annulée. */
  CANCELLED = "CANCELLED",
}

/** État d'un export ou d'une synchronisation comptable. */
export enum AccountingExportStatus {
  /** Export demandé et en attente de traitement. */
  QUEUED = "QUEUED",
  /** Fichier en cours de génération ou d'envoi. */
  PROCESSING = "PROCESSING",
  /** Export terminé sans erreur. */
  SUCCEEDED = "SUCCEEDED",
  /** Export interrompu avec erreur enregistrée. */
  FAILED = "FAILED",
  /** Export arrêté avant son achèvement. */
  CANCELLED = "CANCELLED",
}
