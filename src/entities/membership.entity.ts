/**
 * Domaine des rattachements entre les comptes et les entreprises traiteurs. `Membership` indique
 * à quelle entreprise un utilisateur appartient, son rôle dans cette équipe et l'état de son
 * accès. Cette entité porte le contexte d'autorisation utilisé pour attribuer les tâches et les
 * opérations ; les rôles ne doivent pas être interprétés comme des permissions suffisantes sans
 * vérification par les services applicatifs.
 */
import { Column, Entity, Index, JoinColumn, ManyToOne } from "typeorm";
import { TenantEntity } from "./base.entity";
import { MembershipRole } from "./enums";
import { PlatformUser } from "./identity.entity";

/**
 * Lien entre un compte utilisateur et une entreprise traiteur. Cette entité porte le rôle et
 * l'état d'accès propres à cette entreprise : un utilisateur peut être propriétaire d'un tenant
 * et n'avoir qu'un rôle limité dans un autre. La paire `(tenant_id, user_id)` est unique et sert
 * aussi de cible aux clés étrangères d'affectation, afin qu'une tâche ne soit confiée qu'à un
 * membre de la même entreprise.
 */
@Entity("memberships")
@Index("uq_membership_tenant_user", ["tenantId", "userId"], {
  unique: true,
})
export class Membership extends TenantEntity {
  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @ManyToOne(() => PlatformUser, {
    nullable: false,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "user_id", referencedColumnName: "id" })
  user!: PlatformUser;

  @Column({ type: "enum", enum: MembershipRole, enumName: "membership_role" })
  role!: MembershipRole;

  @Column({ type: "varchar", length: 24, default: "ACTIVE" })
  status!: string;

  @Column({ name: "invited_by_user_id", type: "uuid", nullable: true })
  invitedByUserId!: string | null;

  @ManyToOne(() => PlatformUser, {
    nullable: true,
    onDelete: "RESTRICT",
  })
  @JoinColumn({ name: "invited_by_user_id", referencedColumnName: "id" })
  invitedBy!: PlatformUser | null;

  @Column({ name: "accepted_at", type: "timestamptz", nullable: true })
  acceptedAt!: Date | null;

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null;
}
