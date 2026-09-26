/**
 * Socle technique partagé par les enregistrements de la base. `BaseEntity` définit l'identifiant
 * unique, les dates de création et de modification ainsi qu'un numéro de version utilisé pour
 * détecter les modifications concurrentes. Les autres classes de base spécialisent ce socle pour
 * les données propres à un traiteur ou pour les historiques qui ne doivent pas être modifiés.
 */
import { CreateDateColumn, PrimaryGeneratedColumn, UpdateDateColumn, VersionColumn } from "typeorm";

/**
 * Socle des enregistrements que l'application est autorisée à modifier.
 * L'identifiant UUID (« identifiant universel unique ») distingue chaque ligne sans exposer de
 * séquence prévisible ; les dates sont gérées par TypeORM.
 * `version` sert de compteur optimiste pour détecter une modification concurrente avant d'écraser
 * les données d'un autre utilisateur. Les journaux financiers et d'audit utilisent plutôt la base
 * registre non modifiable après création, qui ne contient pas de date de mise à jour.
 */
export abstract class BaseEntity {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @VersionColumn({ name: "version", default: 1 })
  version!: number;
}
