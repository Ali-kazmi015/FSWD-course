import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialFixFlowSchema1700000000000 implements MigrationInterface {
  name = 'InitialFixFlowSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE "user_role_enum" AS ENUM ('REQUESTER', 'TECHNICIAN', 'DISPATCHER');
    `);
    await queryRunner.query(`
      CREATE TYPE "request_status_enum" AS ENUM (
        'OPEN',
        'ASSIGNED',
        'IN_PROGRESS',
        'RESOLVED',
        'CLOSED',
        'CANCELLED'
      );
    `);
    await queryRunner.query(`
      CREATE TYPE "priority_enum" AS ENUM ('LOW', 'MEDIUM', 'HIGH');
    `);

    await queryRunner.query(`
      CREATE TABLE "categories" (
        "id" SERIAL NOT NULL,
        "name" character varying(50) NOT NULL,
        "description" character varying(300) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_categories_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_categories_name" UNIQUE ("name")
      );
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_categories_name_lower" ON "categories" (LOWER("name"));
    `);

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" SERIAL NOT NULL,
        "full_name" character varying(80) NOT NULL,
        "email" character varying(255) NOT NULL,
        "password_hash" character varying(255) NOT NULL,
        "role" "user_role_enum" NOT NULL DEFAULT 'REQUESTER',
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      );
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_users_email_lower" ON "users" (LOWER("email"));
    `);

    await queryRunner.query(`
      CREATE TABLE "user_supported_categories" (
        "user_id" integer NOT NULL,
        "category_id" integer NOT NULL,
        CONSTRAINT "PK_user_supported_categories" PRIMARY KEY ("user_id", "category_id"),
        CONSTRAINT "FK_usc_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_usc_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      );
    `);

    await queryRunner.query(`
      CREATE TABLE "service_requests" (
        "id" SERIAL NOT NULL,
        "title" character varying(100) NOT NULL,
        "description" text NOT NULL,
        "category_id" integer NOT NULL,
        "building" character varying(80) NOT NULL,
        "room" character varying(30) NOT NULL,
        "priority" "priority_enum" NOT NULL,
        "requester_id" integer NOT NULL,
        "status" "request_status_enum" NOT NULL DEFAULT 'OPEN',
        "assigned_technician_id" integer,
        "resolved_by_technician_id" integer,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_service_requests_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sr_category" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_sr_requester" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_sr_assigned_tech" FOREIGN KEY ("assigned_technician_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_sr_resolved_tech" FOREIGN KEY ("resolved_by_technician_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      );
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_sr_requester_id" ON "service_requests" ("requester_id");
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_sr_assigned_technician_id" ON "service_requests" ("assigned_technician_id");
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_sr_status" ON "service_requests" ("status");
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_sr_category_id" ON "service_requests" ("category_id");
    `);

    await queryRunner.query(`
      CREATE TABLE "status_histories" (
        "id" SERIAL NOT NULL,
        "request_id" integer NOT NULL,
        "old_status" "request_status_enum",
        "new_status" "request_status_enum" NOT NULL,
        "actor_id" integer NOT NULL,
        "timestamp" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "note" text,
        CONSTRAINT "PK_status_histories_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_sh_request" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_sh_actor" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_sh_request_time_id" ON "status_histories" ("request_id", "timestamp", "id");
    `);

    await queryRunner.query(`
      CREATE TABLE "feedbacks" (
        "id" SERIAL NOT NULL,
        "request_id" integer NOT NULL,
        "requester_id" integer NOT NULL,
        "technician_id" integer NOT NULL,
        "rating" integer NOT NULL,
        "comment" character varying(500),
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT "PK_feedbacks_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_feedbacks_request_id" UNIQUE ("request_id"),
        CONSTRAINT "CHK_feedbacks_rating" CHECK ("rating" >= 1 AND "rating" <= 5),
        CONSTRAINT "FK_fb_request" FOREIGN KEY ("request_id") REFERENCES "service_requests"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_fb_requester" FOREIGN KEY ("requester_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
        CONSTRAINT "FK_fb_technician" FOREIGN KEY ("technician_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE NO ACTION
      );
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "feedbacks";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_sh_request_time_id";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "status_histories";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_sr_category_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_sr_status";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_sr_assigned_technician_id";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_sr_requester_id";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "service_requests";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_supported_categories";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_email_lower";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_categories_name_lower";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "categories";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "priority_enum";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "request_status_enum";`);
    await queryRunner.query(`DROP TYPE IF EXISTS "user_role_enum";`);
  }
}
