import express from 'express'
import cors from 'cors'
import { prisma } from './lib/prisma.js'
import { handleTelegramWebhookUpdate, startTelegramPolling } from './lib/telegram.js'
import authRoutes from './routes/auth.routes.js'
import transactionRoutes from './routes/transaction.routes.js'
import categoryRoutes from './routes/category.routes.js'
import obligationAccountRoutes from './routes/obligation-account.routes.js'
import plannedMovementRoutes from './routes/planned-movement.routes.js'
import financialAccountRoutes from './routes/financial-account.routes.js'

const app = express()

function parsePort(rawPort?: string) {
  const parsedPort = Number(rawPort ?? '4000')

  if (!Number.isInteger(parsedPort) || parsedPort <= 0) {
    throw new Error('PORT no es valido')
  }

  return parsedPort
}

function getAllowedOrigins() {
  const rawOrigins =
    process.env.CORS_ORIGIN?.trim() || process.env.FRONTEND_URL?.trim() || ''

  if (!rawOrigins) {
    return []
  }

  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
}

const PORT = parsePort(process.env.PORT)
const HOST = process.env.HOST?.trim() || '0.0.0.0'
const allowedOrigins = getAllowedOrigins()

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0) {
        return callback(null, true)
      }

      if (allowedOrigins.includes(origin)) {
        return callback(null, true)
      }

      return callback(new Error('Origen no permitido por CORS'))
    },
  })
)
app.use(express.json())

app.get('/', (_req, res) => {
  res.json({
    message: 'Backend de control de gastos funcionando',
  })
})

app.get('/api/health', async (_req, res) => {
  try {
    const userCount = await prisma.user.count()

    res.json({
      ok: true,
      message: 'API saludable',
      users: userCount,
    })
  } catch (error) {
    console.error('Error en /api/health:', error)

    res.status(500).json({
      ok: false,
      message: 'Error conectando con la base de datos',
    })
  }
})

app.post('/api/telegram/webhook', async (req, res) => {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim()
  const receivedSecret = req.header('x-telegram-bot-api-secret-token')

  if (!expectedSecret || receivedSecret !== expectedSecret) {
    return res.status(401).json({ ok: false })
  }

  try {
    // En Vercel la funcion se congela al responder: procesamos antes de contestar.
    await handleTelegramWebhookUpdate(req.body)
  } catch (error) {
    console.error('Error procesando webhook de Telegram:', error)
  }

  // Siempre 200 para que Telegram no reintente el mismo mensaje en bucle.
  return res.json({ ok: true })
})

app.use('/api/auth', authRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/categories', categoryRoutes)
app.use('/api/obligation-accounts', obligationAccountRoutes)
app.use('/api/planned-movements', plannedMovementRoutes)
app.use('/api/financial-accounts', financialAccountRoutes)

// En Vercel la app corre como funcion serverless: no se abre un puerto
// ni se hace polling de Telegram (se usa el webhook de arriba).
if (!process.env.VERCEL) {
  app.listen(PORT, HOST, () => {
    console.log(`Servidor backend corriendo en puerto ${PORT}`)

    if (process.env.TELEGRAM_POLLING !== 'false') {
      void startTelegramPolling()
    }
  })
}

export default app
