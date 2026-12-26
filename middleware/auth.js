const jwt = require('jsonwebtoken')
const User = require('../models/User')
const auth = async (req, res, next) => {
  if (!process.env.JWT_SECRET) {
    return res.status(503).send({ message: 'Authentication is not configured on the server.' })
  }

  const authorization = req.get('Authorization') || ''
  const match = authorization.match(/^Bearer\s+(.+)$/i)
  if (!match) return res.status(401).send({ message: 'Authentication required.' })

  try {
    const token = match[1]
    const decoded = jwt.verify(token, process.env.JWT_SECRET)
    const user = await User.findOne({ _id: decoded._id, 'tokens.token': token })
    if (!user) return res.status(401).send({ message: 'Authentication required.' })
    req.token = token
    req.user = user
    return next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).send({ message: 'Authentication required.' })
    }
    console.error('Authentication failed:', error.message)
    return res.status(500).send({ message: 'Could not verify this session.' })
  }
}
module.exports = auth