const express = require('express');
const router = express.Router();
const { register, login , verifyOtp} = require('../controllers/user');
const { auth } = require('../middleware/user');
const User = require('../models/user');

router.post('/register', register);
router.post('/login', login); // We will modify this for OTP later
router.post('/verify-otp', verifyOtp); 

router.get('/search', auth, async (req, res) => {
  try {
    const query = String(req.query.name || '').trim();

    if (!query) {
      return res.json([]);
    }

    const users = await User.find({
      _id: { $ne: req.user.id },
      name: { $regex: query, $options: 'i' },
    })
      .select('_id name role')
      .limit(10);

    res.json(users);
  } catch (err) {
    console.error('User search failed:', err);
    res.status(500).json({ error: 'Failed to search users' });
  }
});

module.exports = router;
