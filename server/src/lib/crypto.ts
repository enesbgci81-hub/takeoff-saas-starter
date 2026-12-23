import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcryptjs'

export const hashPassword = (password: string) => bcrypt.hash(password, 12)

export const verifyPassword = (password: string, hash: string) => bcrypt.compare(password, hash)

export const randomToken = (bytes = 48) => randomBytes(bytes).toString('base64url')

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')
