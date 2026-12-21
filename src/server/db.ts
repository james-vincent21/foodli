import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaUrl?: string; prismaClass?: typeof PrismaClient };

function createClient(url: string | undefined) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
}

/**
 * One client per process. In development it is kept across hot reloads (each edit would otherwise
 * open a new pool), and rebuilt if DATABASE_URL changes or `prisma generate` produced a new client
 * (after a schema change), so new models work without restarting the dev server.
 */
const url = process.env.DATABASE_URL;
if (!globalForPrisma.prisma || globalForPrisma.prismaUrl !== url || globalForPrisma.prismaClass !== PrismaClient) {
  void globalForPrisma.prisma?.$disconnect().catch(() => {});
  globalForPrisma.prisma = createClient(url);
  globalForPrisma.prismaUrl = url;
  globalForPrisma.prismaClass = PrismaClient;
}
export const db: PrismaClient = globalForPrisma.prisma;

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];
