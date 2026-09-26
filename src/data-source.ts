import "reflect-metadata";
import "dotenv/config";
import { DataSource } from "typeorm";

const required = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
};

export const AppDataSource = new DataSource({
  type: "postgres",
  host: required("DB_HOST"),
  port: Number(process.env.DB_PORT ?? 5432),
  database: required("DB_NAME"),
  username: required("DB_USER"),
  password: required("DB_PASSWORD"),
  ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : false,
  entities: [__dirname + "/entities/**/*.{js,ts}"],
  migrations: [__dirname + "/migrations/*.{js,ts}"],
  migrationsTableName: "typeorm_migrations",
  synchronize: false,
  migrationsRun: false,
  logging: process.env.DB_LOGGING === "true" ? ["error", "warn", "schema", "migration"] : ["error"],
  applicationName: "kpota-api",
  maxQueryExecutionTime: 1000,
  extra: {
    max: Number(process.env.DB_POOL_MAX ?? 20),
    idleTimeoutMillis: Number(process.env.DB_POOL_IDLE_TIMEOUT_MS ?? 30000),
    connectionTimeoutMillis: Number(process.env.DB_CONNECTION_TIMEOUT_MS ?? 5000),
  },
});
