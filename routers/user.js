const express = require('express')
const mongoose = require('mongoose')
const validator = require('validator')
const User = require('../models/User')
const Auth = require('../middleware/auth')

const router = express.Router()

router.post('/users', async (req, res) => {
  const { name, email, password } = req.body || {}
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80
      || typeof email !== 'string' || !validator.isEmail(email.trim())
      || typeof password !== 'string' || password.length < 7 || password.length > 128) {
    return res.status(400).send({ message: 'Enter a name, valid email, and password between 7 and 128 characters.' })
  }

  try {
    const user = new User({ name: name.trim(), email: email.trim().toLowerCase(), password })
    await user.save()
    return res.status(201).send({ user: { id: user._id, name: user.name, email: user.email } })
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      return res.status(400).send({ message: 'Please check the registration details.' })
    }
    if (error.code === 11000) return res.status(409).send({ message: 'An account with this email already exists.' })
    console.error('User registration failed:', error.message)
    return res.status(500).send({ message: 'Could not create this account.' })
  }
})

router.post('/users/login', async (req, res) => {
  if (!process.env.JWT_SECRET) {
    return res.status(503).send({ message: 'Authentication is not configured on the server.' })
  }
  const { email, password } = req.body || {}
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).send({ message: 'Email and password are required.' })
  }

  try {
    const user = await User.findByCredentials(email.trim().toLowerCase(), password)
    const token = await user.generateAuthToken()
    return res.send({ user: { id: user._id, name: user.name, email: user.email }, token })
  } catch (error) {
    if (error.message === 'Unable to log in') return res.status(401).send({ message: 'Email or password is incorrect.' })
    console.error('User login failed:', error.message)
    return res.status(500).send({ message: 'Could not sign in.' })
  }
})

router.post('/users/logout', Auth, async (req, res) => {
  try {
    req.user.tokens = req.user.tokens.filter(({ token }) => token !== req.token)
    await req.user.save()
    return res.send()
  } catch (error) {
    console.error('User logout failed:', error.message)
    return res.status(500).send({ message: 'Could not sign out.' })
  }
})

router.post('/users/logoutAll', Auth, async (req, res) => {
  try {
    req.user.tokens = []
    await req.user.save()
    return res.send()
  } catch (error) {
    console.error('User logout-all failed:', error.message)
    return res.status(500).send({ message: 'Could not sign out of all sessions.' })
  }
})

module.exports = router
