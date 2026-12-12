import 'dotenv/config'
import { defineConfig } from 'prisma/config'

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Las migraciones usan la conexion directa (sin pooler) si existe.
    // Neon desde Vercel crea DATABASE_URL (pooler) y DATABASE_URL_UNPOOLED (directa).
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '',
  },
})