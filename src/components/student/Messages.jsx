import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import {
  Search,
  Send,
  MoreVertical,
  Paperclip,
  Phone,
  Video,
  Smile
} from 'lucide-react';

export default function StudentMessages() {
  const [selectedChat, setSelectedChat] = useState(null);
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const chatEndRef = useRef(null);
  const socketRef = useRef(null);
  const selectedChatRef = useRef(null);
  const currentUserId = localStorage.getItem('userId');
  const token = localStorage.getItem('token');

  const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

  useEffect(() => {
    selectedChatRef.current = selectedChat;
  }, [selectedChat]);

  const mapMessage = (msg, index = 0) => ({
    id:
      msg._id ||
      msg.id ||
      `${msg.senderId}-${msg.receiverId}-${msg.timestamp || Date.now()}-${index}`,
    ...msg,
    isOwn: String(msg.senderId) === String(currentUserId),
    timestamp: msg.timestamp
      ? new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });

  const loadMessageHistory = async (otherUserId, conversation = null) => {
    if (!otherUserId) return;
    try {
      const res = await axios.get(`/api/messages/${otherUserId}`, { headers: authHeaders });
      if (conversation) {
        setSelectedChat(conversation);
      } else if (res.data?.participant) {
        setSelectedChat({
          id: otherUserId,
          participant: res.data.participant,
          lastMessage: '',
          lastMessageTime: '',
          unread: 0,
          gigTitle: '',
        });
      }
      setMessages((res.data?.messages || []).map((msg, index) => mapMessage(msg, index)));
    } catch (err) {
      console.error('Failed to fetch message history:', err);
    }
  };

  useEffect(() => {
    const fetchConversations = async () => {
      try {
        const res = await axios.get('/api/conversations', { headers: authHeaders });
        const loadedConversations = Array.isArray(res.data) ? res.data : [];
        setConversations(loadedConversations);

        const pendingId = localStorage.getItem('openConversationWith');
        if (pendingId) {
          localStorage.removeItem('openConversationWith');
          const match =
            loadedConversations.find((c) => String(c.id) === String(pendingId)) ||
            loadedConversations.find((c) => String(c.participant?._id) === String(pendingId));
          await loadMessageHistory(pendingId, match || {
            id: pendingId,
            participant: { _id: pendingId, name: 'Unknown', avatar: '?', online: false },
            lastMessage: '', lastMessageTime: '', unread: 0, gigTitle: '',
          });
        }
      } catch (err) {
        console.error('Failed to fetch conversations:', err);
      }
    };
    fetchConversations();
  }, []);

  // User search with debounce
  useEffect(() => {
    const fetchUsers = async () => {
      const query = searchQuery.trim();
      if (!query) { setSearchResults([]); return; }
      try {
        const res = await axios.get(`/api/user/search?name=${encodeURIComponent(query)}`, { headers: authHeaders });
        setSearchResults(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        console.error('Failed to search users:', err);
        setSearchResults([]);
      }
    };
    const timeoutId = setTimeout(fetchUsers, 250);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  useEffect(() => {
    const socket = io('http://localhost:5001', {
      auth: { token: localStorage.getItem('token') }
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('register_user', localStorage.getItem('userId'));
    });

    socket.on('user_online', ({ userId: onlineId }) => {
      setOnlineUsers((prev) => new Set([...prev, String(onlineId)]));
    });
    socket.on('user_offline', ({ userId: offlineId }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(String(offlineId));
        return next;
      });
    });

    socket.on('receive_message', (msg) => {
      const isIncoming = String(msg.senderId) !== String(currentUserId);
      const otherParticipantId = isIncoming ? String(msg.senderId) : String(msg.receiverId);

      setConversations((prev) => {
        const existing = prev.find(
          (c) => String(c.participant?._id || c.id) === otherParticipantId
        );
        if (existing) {
          return prev.map((c) =>
            String(c.participant?._id || c.id) === otherParticipantId
              ? { ...c, lastMessage: msg.content, lastMessageTime: msg.timestamp }
              : c
          );
        }
        return prev;
      });

      const activeChat = selectedChatRef.current;
      if (
        isIncoming &&
        activeChat &&
        String(activeChat.participant?._id || activeChat.id) === otherParticipantId
      ) {
        setMessages((prev) => [...prev, mapMessage(msg, prev.length)]);
      }
    });

    return () => socket.disconnect();
  }, [currentUserId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleConversationSelect = async (conversation) => {
    const otherUserId = conversation?.participant?._id || conversation?.id;
    await loadMessageHistory(otherUserId, conversation);
  };

  const handleSearchResultSelect = async (user) => {
    const conversation = {
      id: user._id,
      participant: {
        _id: user._id,
        name: user.name,
        avatar: user.name?.[0] || '?',
        role: user.role,
        online: false,
      },
      lastMessage: '', lastMessageTime: '', unread: 0, gigTitle: '',
    };
    setConversations((prev) => {
      const exists = prev.some((item) => String(item.participant?._id || item.id) === String(user._id));
      return exists ? prev : [conversation, ...prev];
    });
    setSearchQuery('');
    setSearchResults([]);
    await loadMessageHistory(user._id, conversation);
  };

  const handleSendMessage = async () => {
    const receiverId = selectedChat?.participant?._id || selectedChat?.id;
    if (!message.trim() || !receiverId || !currentUserId) return;

    const newMessage = {
      senderId: currentUserId,
      receiverId,
      content: message.trim(),
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, mapMessage(newMessage, prev.length)]);
    setMessage('');
    socketRef.current?.emit('send_message', newMessage);

    setConversations((prev) =>
      prev.map((c) =>
        String(c.participant?._id || c.id) === String(receiverId)
          ? { ...c, lastMessage: newMessage.content, lastMessageTime: newMessage.timestamp }
          : c
      )
    );
  };

  const isUserOnline = (uid) => onlineUsers.has(String(uid));

  return (
    <div className="p-6 h-[calc(100vh-6rem)]">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Messages</h1>
        <p className="text-muted-foreground">Chat with your employers</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-full">
        {/* Left panel - conversation list */}
        <Card className="lg:col-span-1 h-fit max-h-full overflow-hidden">
          <CardContent className="p-0">
            <div className="p-4 border-b">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={16} />
                <Input
                  placeholder="Search users by name..."
                  className="pl-10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              {searchResults.length > 0 && (
                <div className="mt-3 rounded-md border bg-background shadow-sm overflow-hidden">
                  {searchResults.map((result) => (
                    <button
                      key={result._id}
                      type="button"
                      onClick={() => handleSearchResultSelect(result)}
                      className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted/50"
                    >
                      <span className="font-medium text-sm">{result.name}</span>
                      <span className="text-xs text-muted-foreground capitalize">{result.role}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="overflow-y-auto max-h-96">
              {conversations.map((conversation) => {
                const participantId = conversation.participant?._id || conversation.id;
                const online = isUserOnline(participantId);
                return (
                  <div
                    key={conversation.id}
                    onClick={() => handleConversationSelect(conversation)}
                    className={`p-4 border-b cursor-pointer hover:bg-muted/50 transition-colors ${
                      String(selectedChat?.participant?._id || selectedChat?.id) ===
                      String(participantId) ? 'bg-muted' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative">
                        <div className="w-10 h-10 bg-primary text-white rounded-full flex items-center justify-center">
                          <span className="font-semibold text-sm">
                            {conversation.participant?.name?.[0] || '?'}
                          </span>
                        </div>
                        <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${online ? 'bg-green-500' : 'bg-gray-400'}`} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-1">
                          <h4 className="font-medium text-sm truncate">{conversation.participant?.name}</h4>
                          <span className="text-xs text-muted-foreground">
                            {conversation.lastMessageTime
                              ? new Date(conversation.lastMessageTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : ''}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground truncate mb-1">
                          {conversation.participant?.role || ''}
                        </p>
                        <p className="text-sm text-muted-foreground truncate mb-2">
                          Re: {conversation.gigTitle || 'Conversation'}
                        </p>
                        <div className="flex items-center justify-between">
                          <p className="text-sm text-muted-foreground truncate flex-1">
                            {conversation.lastMessage || 'No messages yet'}
                          </p>
                          {conversation.unread > 0 && (
                            <Badge variant="default" className="text-xs">
                              {conversation.unread}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Right panel - active chat */}
        <Card className="lg:col-span-2 flex flex-col h-full overflow-hidden">
          {selectedChat ? (
            <>
              <div className="p-4 border-b flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 bg-primary text-white rounded-full flex items-center justify-center">
                      <span className="font-semibold">
                        {selectedChat.participant?.name?.[0] || '?'}
                      </span>
                    </div>
                    <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-white ${isUserOnline(selectedChat.participant?._id || selectedChat.id) ? 'bg-green-500' : 'bg-gray-400'}`} />
                  </div>
                  <div>
                    <h4 className="font-medium">{selectedChat.participant?.name}</h4>
                    <p className="text-sm text-muted-foreground">
                      {selectedChat.participant?.role || ''} •{' '}
                      <span className={isUserOnline(selectedChat.participant?._id || selectedChat.id) ? 'text-green-600' : 'text-muted-foreground'}>
                        {isUserOnline(selectedChat.participant?._id || selectedChat.id) ? 'Online' : 'Offline'}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm"><Phone size={16} /></Button>
                  <Button variant="outline" size="sm"><Video size={16} /></Button>
                  <Button variant="outline" size="sm"><MoreVertical size={16} /></Button>
                </div>
              </div>

              <div className="flex-1 p-4 overflow-y-auto">
                <div className="space-y-4">
                  {messages.map((msg, i) => (
                    <div key={msg.id || i} className={`flex ${msg.isOwn ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-xs px-4 py-2 rounded-lg ${msg.isOwn ? 'bg-primary text-primary-foreground' : 'bg-muted'}`}>
                        <p className="text-sm">{msg.content}</p>
                        <p className={`text-xs mt-1 ${msg.isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>
                          {msg.timestamp}
                        </p>
                      </div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
              </div>

              <div className="p-4 border-t">
                <div className="flex gap-2">
                  <Button variant="outline" size="sm"><Paperclip size={16} /></Button>
                  <Button variant="outline" size="sm" onClick={() => {}}><Smile size={16} /></Button>
                  <Input
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Type a message..."
                    onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                    className="flex-1"
                  />
                  <Button onClick={handleSendMessage}><Send size={16} /></Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-center text-muted-foreground">
              Select a conversation to start chatting
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}