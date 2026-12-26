require('dotenv').config()
const mongoose = require('mongoose')
const app = require('./app')

async function start() {
  if (!process.env.MONGODB_URL) {
    throw new Error('MONGODB_URL is required. Copy .env.example to .env and configure your database.')
  }

  await mongoose.connect(process.env.MONGODB_URL, { serverSelectionTimeoutMS: 10000 })
  console.log('Connected to MongoDB')

  const port = Number(process.env.PORT) || 8000
  const server = app.listen(port, () => console.log(`tuk tails API listening on port ${port}`))

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(async () => {
        await mongoose.disconnect()
        process.exit(0)
      })
    })
  }

  return server
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Could not start the API:', error.message)
    process.exitCode = 1
  })
}

module.exports = { start }
