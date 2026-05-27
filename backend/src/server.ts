import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { createServer } from 'http'
import { Server as SocketIOServer } from 'socket.io'
import rateLimit from 'express-rate-limit'
import dotenv from 'dotenv'

dotenv.config()

import { initializeDatabase } from './database/connection'
import authRoutes from './routes/auth'
import transactionRoutes from './routes/transactions'
import messagingRoutes from './routes/messaging'
import adminRoutes from './routes/admin'
import { socketHandler } from './sockets/handler'

const app = express()
const httpServer = createServer(app)
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  },
})

// Middleware
app.use(helmet())
app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again later.',
})
app.use(limiter)

// Routes
app.use('/api/auth', authRoutes)
app.use('/api/transactions', transactionRoutes)
app.use('/api/messaging', messagingRoutes)
app.use('/api/admin', adminRoutes)

// Socket.io handler
socketHandler(io)

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Error handling
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error(err)
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  })
})

// Initialize database and start server
const PORT = process.env.PORT || 3000

initializeDatabase()
  .then(() => {
    httpServer.listen(PORT, () => {
      console.log(`\n🚀 Server running on http://localhost:${PORT}`)
      console.log(`📊 WebSocket server ready`)
      console.log(`✅ Database connected\n`)
    })
  })
  .catch((error) => {
    console.error('Failed to initialize database:', error)
    process.exit(1)
  })

export { app, httpServer, io }
