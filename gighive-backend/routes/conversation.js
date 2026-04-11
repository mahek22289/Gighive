const express = require('express');
const router = express.Router();
const Message = require('../models/message'); // if needed
const User = require('../models/user'); // if needed
const { auth } = require('../middleware/user');

router.get('/', auth, async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const messages = await Message.find({
      $or: [{ senderId: currentUserId }, { receiverId: currentUserId }]
    }).sort({ timestamp: -1 }).lean();

    const latestByParticipant = new Map();

    messages.forEach((message) => {
      const otherParticipantId =
        String(message.senderId) === String(currentUserId)
          ? String(message.receiverId)
          : String(message.senderId);

      if (!latestByParticipant.has(otherParticipantId)) {
        latestByParticipant.set(otherParticipantId, message);
      }
    });

    const participantIds = Array.from(latestByParticipant.keys());
    const participants = await User.find({ _id: { $in: participantIds } })
      .select('name avatar role email')
      .lean();

    const participantMap = new Map(
      participants.map((participant) => [String(participant._id), participant])
    );

    const conversations = participantIds
      .map((participantId) => {
        const participant = participantMap.get(participantId);
        const latestMessage = latestByParticipant.get(participantId);

        if (!participant || !latestMessage) return null;

        return {
          id: participantId,
          participant: {
            _id: participant._id,
            name: participant.name,
            avatar: participant.avatar || participant.name?.[0] || '?',
            role: participant.role,
            email: participant.email,
            online: false,
          },
          lastMessage: latestMessage.content,
          lastMessageTime: latestMessage.timestamp,
          unread: 0,
          gigTitle: '',
        };
      })
      .filter(Boolean);

    res.json(conversations);
  } catch (err) {
    console.error('Error in /api/conversations:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:userId', auth, async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId) {
      return res.status(400).json({ error: 'Missing userId' });
    }

    // Example: fetch messages where user is either sender or receiver
    const messages = await Message.find({
      $or: [{ senderId: userId }, { receiverId: userId }]
    }).sort({ timestamp: 1 });

    // Example: fetch participant info (adjust as needed)
    const participant = await User.findById(userId).select('name avatar university online');

    if (!participant) {
      return res.status(404).json({ error: 'Participant not found' });
    }

    res.json({ participant, messages });
  } catch (err) {
    console.error('❌ Error in /api/conversations/:userId:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = router;
