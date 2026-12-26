require('dotenv').config()
const express = require('express')
const mongoose = require('mongoose')
const helmet = require('helmet')
const { rateLimit } = require('express-rate-limit')
const cors = require('cors')
const path = require('path')

const userRouter = require('./routers/user')
const itemRouter = require('./routers/item')
const cartRouter = require('./routers/cart')
const orderRouter = require('./routers/order')
const feedbackRouter = require('./routers/feedback')
const authRouters = require('./routers/auth')

const app = express()
const allowedOrigins = new Set([
  ...(process.env.CLIENT_ORIGIN || '').split(','),
  ...(process.env.CLIENT_ORIGINS || '').split(','),
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5175',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
  'http://127.0.0.1:5175',
  'https://tuktails.vercel.app'
].map((origin) => origin.trim().replace(/\/+$/, '')).filter(Boolean))

app.disable('x-powered-by')
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin.replace(/\/+$/, ''))) return callback(null, true)
    return callback(new Error('Origin not allowed'))
  }
}))
app.use(express.json({ limit: '32kb' }))
app.use('/images', express.static(path.join(__dirname, 'middleware', 'image'), { maxAge: '1d', immutable: true }))

app.get('/health', (req, res) => res.status(200).send({ status: 'ok' }))
app.get('/ready', (req, res) => {
  const ready = mongoose.connection.readyState === 1
  return res.status(ready ? 200 : 503).send({ status: ready ? 'ready' : 'not_ready', database: ready ? 'connected' : 'disconnected' })
})

app.use((req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).send({ message: 'The database is unavailable. Please try again shortly.' })
  }
  return next()
})

app.use('/orders', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many order attempts. Please try again in 15 minutes.' }
}))
app.use('/feedback', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many feedback submissions. Please try again in 15 minutes.' }
}))
app.use('/admin', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many admin requests. Please try again later.' }
}))
app.use(['/login', '/register', '/users/login'], rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Please try again in 15 minutes.' }
}))

app.use(userRouter)
app.use(itemRouter)
app.use(cartRouter)
app.use(authRouters)
app.use(orderRouter)
app.use(feedbackRouter)

app.use((req, res) => res.status(404).send({ message: 'Endpoint not found.' }))

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error.type === 'entity.too.large') return res.status(413).send({ message: 'Request body is too large.' })
  if (error.type === 'entity.parse.failed') return res.status(400).send({ message: 'Request body must contain valid JSON.' })
  if (error.message === 'Origin not allowed') return res.status(403).send({ message: 'Origin not allowed.' })
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).send({ message: 'Image must be 5 MB or smaller.' })
  if (error.message === 'Only JPEG, PNG, and WebP images are allowed.') return res.status(400).send({ message: error.message })
  console.error('Unhandled request error:', error.message)
  return res.status(500).send({ message: 'Something went wrong. Please try again.' })
})

module.exports = app
