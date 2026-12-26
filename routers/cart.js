const express = require('express')
const mongoose = require('mongoose')
const Cart = require('../models/Cart')
const Item = require('../models/Item')
const Auth = require('../middleware/auth')

const router = express.Router()
const maxQuantity = 10
const maxCartItems = 12

function calculateBill(items) {
  return items.reduce((total, item) => total + item.quantity * item.price, 0)
}

router.get('/cart', Auth, async (req, res) => {
  try {
    const cart = await Cart.findOne({ owner: req.user._id })
    return res.status(200).send(cart && cart.items.length ? cart : null)
  } catch (error) {
    console.error('Cart query failed:', error.message)
    return res.status(500).send({ message: 'Could not load the cart.' })
  }
})

router.post('/cart', Auth, async (req, res) => {
  const { itemId, quantity } = req.body || {}
  if (!mongoose.isValidObjectId(itemId) || !Number.isInteger(quantity) || quantity < 1 || quantity > maxQuantity) {
    return res.status(400).send({ message: 'Choose a valid product and a quantity between 1 and 10.' })
  }

  try {
    const product = await Item.findById(itemId).select('name price')
    if (!product) return res.status(404).send({ message: 'Product not found.' })

    let cart = await Cart.findOne({ owner: req.user._id })
    if (!cart) {
      cart = new Cart({ owner: req.user._id, items: [], bill: 0 })
    }

    const existing = cart.items.find((entry) => String(entry.itemId) === String(product._id))
    if (existing) {
      if (existing.quantity + quantity > maxQuantity) {
        return res.status(400).send({ message: 'A product cannot exceed 10 per order.' })
      }
      existing.quantity += quantity
      existing.name = product.name
      existing.price = product.price
    } else {
      if (cart.items.length >= maxCartItems) {
        return res.status(400).send({ message: 'A cart can contain up to 12 different products.' })
      }
      cart.items.push({ itemId: product._id, name: product.name, quantity, price: product.price })
    }

    cart.bill = calculateBill(cart.items)
    await cart.save()
    return res.status(200).send(cart)
  } catch (error) {
    console.error('Cart update failed:', error.message)
    return res.status(500).send({ message: 'Could not update the cart.' })
  }
})

router.delete('/cart', Auth, async (req, res) => {
  const { itemId } = req.query
  if (!mongoose.isValidObjectId(itemId)) {
    return res.status(400).send({ message: 'Choose a valid product to remove.' })
  }

  try {
    const cart = await Cart.findOne({ owner: req.user._id })
    if (!cart) return res.status(404).send({ message: 'Cart not found.' })

    const index = cart.items.findIndex((item) => String(item.itemId) === String(itemId))
    if (index === -1) return res.status(404).send({ message: 'Product not found in the cart.' })

    cart.items.splice(index, 1)
    cart.bill = calculateBill(cart.items)
    await cart.save()
    return res.status(200).send(cart.items.length ? cart : null)
  } catch (error) {
    console.error('Cart item removal failed:', error.message)
    return res.status(500).send({ message: 'Could not remove the product from the cart.' })
  }
})

module.exports = router
