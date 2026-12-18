import { useMemo, useState } from 'react';
import { Card, PageHeader } from '../../components/common/index.js';
import ChatWindow from '../../components/chat/ChatWindow.jsx';
import ConversationList from '../../components/chat/ConversationList.jsx';
import {
  MOCK_CONVERSATIONS,
  MOCK_CURRENT_USER,
  MOCK_MESSAGES,
  getUserById,
} from '../../data/mockData.js';

function groupMessages(messages) {
  return messages.reduce((acc, msg) => {
    acc[msg.conversationId] = acc[msg.conversationId] || [];
    acc[msg.conversationId].push(msg);
    return acc;
  }, {});
}

export default function ChatPage() {
  const [conversations, setConversations] = useState(MOCK_CONVERSATIONS);
  const [messagesByConversation, setMessagesByConversation] = useState(() =>
    groupMessages(MOCK_MESSAGES)
  );
  const [activeConversationId, setActiveConversationId] = useState(
    MOCK_CONVERSATIONS[0]?.id || null
  );
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((conv) => {
      const peer = getUserById(conv.participantId);
      return (
        peer.name.toLowerCase().includes(q) ||
        peer.role.toLowerCase().includes(q)
      );
    });
  }, [conversations, searchQuery]);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) || null;

  const handleSelectConversation = (conversationId) => {
    setActiveConversationId(conversationId);
    setMobileShowChat(true);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: 0 } : c
      )
    );
  };

  const handleSendMessage = (conversationId, text) => {
    const newMsg = {
      id: `temp-msg-${Date.now()}`,
      conversationId,
      senderId: MOCK_CURRENT_USER.id,
      text,
      createdAt: new Date().toISOString(),
    };

    setMessagesByConversation((prev) => ({
      ...prev,
      [conversationId]: [...(prev[conversationId] || []), newMsg],
    }));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Messaging"
        title="Private Chat"
        description="Local UI preview of 1-on-1 conversations. Socket.IO real-time delivery will be wired in Phase 8."
      />

      <Card
        padding="none"
        className="overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[calc(100vh-14.5rem)] min-h-[460px]"
      >
        <div
          className={`md:col-span-4 lg:col-span-4 h-full min-h-0 ${
            mobileShowChat ? 'hidden md:block' : 'block'
          }`}
        >
          <ConversationList
            conversations={filteredConversations}
            messagesByConversation={messagesByConversation}
            activeConversationId={activeConversationId}
            searchQuery={searchQuery}
            onSearchChange={(e) => setSearchQuery(e.target.value)}
            onClearSearch={() => setSearchQuery('')}
            onSelectConversation={handleSelectConversation}
          />
        </div>

        <div
          className={`md:col-span-8 lg:col-span-8 h-full min-h-0 min-w-0 ${
            mobileShowChat ? 'block' : 'hidden md:block'
          }`}
        >
          <ChatWindow
            conversation={activeConversation}
            messages={
              activeConversation
                ? messagesByConversation[activeConversation.id] || []
                : []
            }
            onSendMessage={handleSendMessage}
            onBackMobile={() => setMobileShowChat(false)}
          />
        </div>
      </Card>
    </div>
  );
}
