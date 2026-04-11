const express = require('express');
const router = express.Router();
const Message = require('../models/message');
const User = require('../models/user');
const { auth } = require('../middleware/user');

router.post('/send', auth, async (req, res) => {
  const { senderId, receiverId, content } = req.body;

  if (!senderId || !receiverId || !content?.trim()) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const savedMessage = await Message.create({ senderId, receiverId, content });
    res.status(201).json(savedMessage);
  } catch (err) {
    console.error('Error saving message:', err);
    res.status(500).json({ error: 'Failed to save message' });
  }
});

router.get('/:userId', auth, async (req, res) => {
  const { userId } = req.params;
  const currentUserId = req.user.id;

  if (!userId) {
    return res.status(400).json({ error: 'Missing userId' });
  }

  try {
    const [participant, messages] = await Promise.all([
      User.findById(userId).select('name avatar role email'),
      Message.find({
        $or: [
          { senderId: currentUserId, receiverId: userId },
          { senderId: userId, receiverId: currentUserId },
        ],
      }).sort({ timestamp: 1 }),
    ]);

    if (!participant) {
      return res.status(404).json({ error: 'Participant not found' });
    }

    res.json({ participant, messages });
  } catch (err) {
    console.error('Error fetching message history:', err);
    res.status(500).json({ error: 'Failed to fetch message history' });
  }
});

module.exports = router;
