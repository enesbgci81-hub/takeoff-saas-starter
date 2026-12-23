import { buildApp } from './app.js'
import { loadConfig } from './config.js'

const config = loadConfig()
const app = await buildApp(config)

const shutdown = async (signal: string) => {
  app.log.info(`${signal} received, closing`)
  await app.close()
  process.exit(0)
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)

try {
  await app.listen({ host: config.HOST, port: config.PORT })
  app.log.info(`docs at ${config.PUBLIC_URL}/docs, payments: ${app.payments.name}, push: ${app.push.name}`)
} catch (error) {
  app.log.error(error)
  process.exit(1)
}
