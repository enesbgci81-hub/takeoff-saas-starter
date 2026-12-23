import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const plans = [
  {
    code: 'free',
    name: 'Free',
    description: 'Everything you need to try it out',
    priceCents: 0,
    interval: 'month',
    features: ['1 project', 'Community support'],
    sortOrder: 0,
  },
  {
    code: 'pro_monthly',
    name: 'Pro',
    description: 'For people who ship every week',
    priceCents: 900,
    interval: 'month',
    features: ['Unlimited projects', 'Priority support', 'Early access to new features'],
    stripePriceId: process.env.STRIPE_PRICE_PRO_MONTHLY || null,
    sortOrder: 1,
  },
  {
    code: 'pro_yearly',
    name: 'Pro (yearly)',
    description: 'Two months free',
    priceCents: 9000,
    interval: 'year',
    features: ['Unlimited projects', 'Priority support', 'Early access to new features'],
    stripePriceId: process.env.STRIPE_PRICE_PRO_YEARLY || null,
    sortOrder: 2,
  },
]

async function main() {
  for (const plan of plans) {
    await prisma.plan.upsert({ where: { code: plan.code }, update: plan, create: plan })
  }

  const email = (process.env.ADMIN_EMAIL || 'admin@takeoff.dev').toLowerCase()
  const password = process.env.ADMIN_PASSWORD || 'takeoff-admin'

  await prisma.user.upsert({
    where: { email },
    update: { role: 'ADMIN' },
    create: { email, name: 'Admin', role: 'ADMIN', passwordHash: await bcrypt.hash(password, 12) },
  })

  console.log(`seeded ${plans.length} plans and admin ${email}`)
}

main()
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
