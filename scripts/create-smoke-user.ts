import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import * as dotenv from 'dotenv'

dotenv.config()

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] })
const prisma = new PrismaClient({ adapter })

async function main() {
  await prisma.user.upsert({
    where: { id: 'smoke-test' },
    create: { id: 'smoke-test' },
    update: {},
  })
  console.log('User smoke-test created/exists')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
