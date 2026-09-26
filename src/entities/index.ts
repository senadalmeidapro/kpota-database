/**
 * Point d'entrée public des modèles de persistance. Ce fichier réexporte les classes de base, les
 * énumérations et les entités de chaque domaine afin que la configuration TypeORM puisse les
 * importer depuis un seul module.
 */
export * from "./base.entity";
export * from "./base-record.entity";
export * from "./enums";
export * from "./identity.entity";
export * from "./membership.entity";
export * from "./subscription.entity";
export * from "./crm.entity";
export * from "./sales.entity";
export * from "./catalog-inventory.entity";
export * from "./operations.entity";
export * from "./payments.entity";
export * from "./tracking.entity";
export * from "./accounting.entity";
export * from "./audit.entity";
