import express, { Request, Response } from 'express'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { query } from '../database/connection'
import { validationResult, body } from 'express-validator'
import speakeasy from 'speakeasy'
import QRCode from 'qrcode'
import { v4 as uuidv4 } from 'uuid'

const router = express.Router()

// Validation middleware
const validateSignup = [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }),
  body('firstName').trim().notEmpty(),
  body('lastName').trim().notEmpty(),
]

const validateLogin = [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
]

// Register
router.post('/register', validateSignup, async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() })
    }

    const { email, password, firstName, lastName } = req.body

    // Check if user exists
    const existingUser = await query('SELECT * FROM users WHERE email = $1', [email])
    if (existingUser.rows.length > 0) {
      return res.status(409).json({ error: 'User already exists' })
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)
    const userId = uuidv4()

    // Create user
    await query(
      'INSERT INTO users (id, email, password_hash, first_name, last_name, role, kyc_verified) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [userId, email, hashedPassword, firstName, lastName, 'user', false]
    )

    // Create JWT token
    const token = jwt.sign(
      { id: userId, email, role: 'user' },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    )

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: { id: userId, email, firstName, lastName, role: 'user' },
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Login
router.post('/login', validateLogin, async (req: Request, res: Response) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() })
    }

    const { email, password } = req.body

    // Find user
    const result = await query('SELECT * FROM users WHERE email = $1', [email])
    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    const user = result.rows[0]

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password_hash)
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    // Create JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    )

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
        kycVerified: user.kyc_verified,
        twoFactorEnabled: user.two_factor_enabled,
      },
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Setup 2FA
router.post('/2fa/setup', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id
    if (!userId) return res.status(401).json({ error: 'Unauthorized' })

    const secret = speakeasy.generateSecret({
      name: `Universal Platform (${userId})`,
      issuer: process.env['2FA_ISSUER'] || 'Universal Platform',
    })

    const qrCode = await QRCode.toDataURL(secret.otpauth_url!)

    res.json({
      secret: secret.base32,
      qrCode,
    })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

// Verify 2FA
router.post('/2fa/verify', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id
    const { secret, token } = req.body

    if (!userId) return res.status(401).json({ error: 'Unauthorized' })

    const verified = speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
    })

    if (!verified) {
      return res.status(400).json({ error: 'Invalid 2FA token' })
    }

    await query(
      'UPDATE users SET two_factor_secret = $1, two_factor_enabled = true WHERE id = $2',
      [secret, userId]
    )

    res.json({ message: '2FA enabled successfully' })
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: 'Internal server error' })
  }
})

export default router
