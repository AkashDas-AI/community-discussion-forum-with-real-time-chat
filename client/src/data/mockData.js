export const MOCK_CURRENT_USER = {
  id: 'user-1',
  name: 'Akash Das',
  handle: 'akashdas',
  email: 'akash.das@communityforum.dev',
  role: 'Full-Stack Developer',
  bio: 'Building scalable MERN applications, clean REST APIs, and real-time collaboration tools.',
  joinedAt: '2025-09-14T10:00:00Z',
  online: true,
  avatarUrl: '',
};

export const MOCK_USERS = [
  MOCK_CURRENT_USER,
  {
    id: 'user-2',
    name: 'Priya Sharma',
    handle: 'priyasharma',
    role: 'Frontend Architect',
    bio: 'Design systems, accessibility, and React performance.',
    joinedAt: '2025-10-02T09:30:00Z',
    online: true,
    avatarUrl: '',
  },
  {
    id: 'user-3',
    name: 'Rohan Mehta',
    handle: 'rohanmehta',
    role: 'Backend Engineer',
    bio: 'Node.js, MongoDB indexing, and distributed messaging.',
    joinedAt: '2025-11-11T14:15:00Z',
    online: false,
    avatarUrl: '',
  },
  {
    id: 'user-4',
    name: 'Elena Vance',
    handle: 'elenavance',
    role: 'Security Engineer',
    bio: 'JWT lifecycle, rate limiting, and API hardening.',
    joinedAt: '2026-01-08T11:45:00Z',
    online: true,
    avatarUrl: '',
  },
  {
    id: 'user-5',
    name: 'Arjun Nair',
    handle: 'arjunnair',
    role: 'DevOps & Cloud',
    bio: 'CI/CD pipelines, Docker, and observability.',
    joinedAt: '2026-02-19T16:20:00Z',
    online: false,
    avatarUrl: '',
  },
];

export const MOCK_CATEGORIES = [
  'All',
  'Architecture',
  'Frontend',
  'Backend',
  'Real-Time',
  'Database',
  'Security',
];

export const MOCK_COMMUNITIES = [
  {
    id: 'comm-1',
    name: 'Full-Stack Architecture',
    category: 'Architecture',
    description:
      'Discuss modular monoliths, REST API design, clean separation of concerns, and scalable folder structures.',
    memberCount: 1240,
    accentColor: 'from-indigo-600 to-indigo-500',
    joined: true,
    weeklyPosts: 34,
  },
  {
    id: 'comm-2',
    name: 'React & Design Systems',
    category: 'Frontend',
    description:
      'Component composition, Tailwind CSS v4 tokens, accessibility, and responsive layout patterns.',
    memberCount: 985,
    accentColor: 'from-sky-600 to-indigo-500',
    joined: true,
    weeklyPosts: 28,
  },
  {
    id: 'comm-3',
    name: 'Socket.IO & Real-Time',
    category: 'Real-Time',
    description:
      'WebSocket authentication, private rooms, presence tracking, and resilient reconnection strategies.',
    memberCount: 742,
    accentColor: 'from-violet-600 to-purple-500',
    joined: false,
    weeklyPosts: 19,
  },
  {
    id: 'comm-4',
    name: 'MongoDB & Data Modeling',
    category: 'Database',
    description:
      'Mongoose schemas, compound indexes, aggregation pipelines, and Atlas performance tuning.',
    memberCount: 860,
    accentColor: 'from-emerald-600 to-teal-500',
    joined: false,
    weeklyPosts: 21,
  },
  {
    id: 'comm-5',
    name: 'API Security & Auth',
    category: 'Security',
    description:
      'JWT workflows, bcryptjs hashing, Zod validation, Helmet headers, and rate-limiting practices.',
    memberCount: 615,
    accentColor: 'from-amber-600 to-orange-500',
    joined: true,
    weeklyPosts: 15,
  },
  {
    id: 'comm-6',
    name: 'Node.js Backend Craft',
    category: 'Backend',
    description:
      'Express middleware, centralized error handling, async patterns, and structured logging.',
    memberCount: 1105,
    accentColor: 'from-slate-700 to-slate-600',
    joined: false,
    weeklyPosts: 26,
  },
];

export const MOCK_DISCUSSIONS = [
  {
    id: 'disc-1',
    title: 'Structuring a Modular Monolith for a MERN Forum & Chat Platform',
    content:
      'When building a full-stack community forum with real-time chat, keeping a clean boundary between routes, controllers, services, and Mongoose models prevents business logic from leaking into HTTP handlers.\n\nIn our setup, separating REST endpoints from Socket.IO event handlers while sharing service-layer functions ensures both channels enforce identical validation and ownership checks.',
    authorId: 'user-1',
    communityId: 'comm-1',
    category: 'Architecture',
    tags: ['mern', 'architecture', 'monolith'],
    createdAt: '2026-12-18T11:20:00Z',
    likes: 42,
    likedByCurrentUser: false,
    commentCount: 3,
    trending: true,
  },
  {
    id: 'disc-2',
    title: 'Designing Accessible Bento Grids with Tailwind CSS v4 Tokens',
    content:
      'Bento Box layouts work best when card density stays balanced and typography carries the hierarchy. Using CSS @theme tokens for primary, ink, muted, and border colors keeps every page consistent without duplicating utility overrides.\n\nAlways verify keyboard-visible focus rings and semantic landmarks when building responsive sidebars.',
    authorId: 'user-2',
    communityId: 'comm-2',
    category: 'Frontend',
    tags: ['tailwind', 'design-system', 'accessibility'],
    createdAt: '2026-12-18T08:45:00Z',
    likes: 35,
    likedByCurrentUser: true,
    commentCount: 2,
    trending: true,
  },
  {
    id: 'disc-3',
    title: 'Handling Multi-Tab Online Presence Safely with Socket.IO',
    content:
      'A common pitfall in real-time presence systems is marking a user offline when they close one browser tab while another tab is still open.\n\nTracking a Set of active socket IDs per userId—and only broadcasting offline status when the set becomes empty—eliminates flickering presence indicators.',
    authorId: 'user-3',
    communityId: 'comm-3',
    category: 'Real-Time',
    tags: ['socketio', 'presence', 'websockets'],
    createdAt: '2026-12-17T19:10:00Z',
    likes: 58,
    likedByCurrentUser: false,
    commentCount: 2,
    trending: true,
  },
  {
    id: 'disc-4',
    title: 'Compound Indexes for Paginated Discussion Feeds in MongoDB',
    content:
      'Sorting discussions by creation date within a specific category or community can slow down as collections grow. Adding a compound index on { communityId: 1, createdAt: -1 } allows MongoDB to satisfy both the filter and sort from the index.',
    authorId: 'user-3',
    communityId: 'comm-4',
    category: 'Database',
    tags: ['mongodb', 'indexes', 'pagination'],
    createdAt: '2026-12-17T14:05:00Z',
    likes: 27,
    likedByCurrentUser: false,
    commentCount: 1,
    trending: false,
  },
  {
    id: 'disc-5',
    title: 'Hardening Express APIs: Helmet, Rate Limiting, and Zod Schemas',
    content:
      'Defense in depth starts at the edge: Helmet sets secure HTTP headers, express-rate-limit protects auth and write endpoints from brute-force spikes, and Zod validates request payloads before any controller touches the database.',
    authorId: 'user-4',
    communityId: 'comm-5',
    category: 'Security',
    tags: ['security', 'zod', 'express'],
    createdAt: '2026-12-16T16:30:00Z',
    likes: 31,
    likedByCurrentUser: false,
    commentCount: 1,
    trending: false,
  },
  {
    id: 'disc-6',
    title: 'Centralized Error Handling Patterns in Express.js ES Modules',
    content:
      'Using an async handler wrapper or Express 5 error propagation with a custom AppError class keeps controllers concise and guarantees consistent JSON error envelopes across every endpoint.',
    authorId: 'user-1',
    communityId: 'comm-6',
    category: 'Backend',
    tags: ['express', 'error-handling', 'nodejs'],
    createdAt: '2026-12-15T10:15:00Z',
    likes: 19,
    likedByCurrentUser: false,
    commentCount: 1,
    trending: false,
  },
  {
    id: 'disc-7',
    title: 'Message Persistence & Optimistic UI in Private Conversations',
    content:
      'Persisting chat messages in MongoDB before emitting them to the recipient room ensures message history remains reliable across page reloads and offline reconnects.',
    authorId: 'user-5',
    communityId: 'comm-3',
    category: 'Real-Time',
    tags: ['chat', 'persistence', 'ux'],
    createdAt: '2026-12-14T13:40:00Z',
    likes: 23,
    likedByCurrentUser: false,
    commentCount: 0,
    trending: false,
  },
];

export const MOCK_COMMENTS = [
  {
    id: 'comment-1',
    discussionId: 'disc-1',
    authorId: 'user-2',
    parentId: null,
    content:
      'Completely agree on keeping business logic in services. It makes unit testing and Socket.IO reuse much cleaner.',
    createdAt: '2026-12-18T12:05:00Z',
    likes: 8,
  },
  {
    id: 'comment-2',
    discussionId: 'disc-1',
    authorId: 'user-3',
    parentId: 'comment-1',
    content:
      'Especially for notifications—both REST comment creation and Socket events can trigger the exact same notification service.',
    createdAt: '2026-12-18T12:30:00Z',
    likes: 5,
  },
  {
    id: 'comment-3',
    discussionId: 'disc-1',
    authorId: 'user-4',
    parentId: null,
    content:
      'Make sure authorization checks also live at the service/middleware boundary so socket rooms enforce participant membership.',
    createdAt: '2026-12-18T13:10:00Z',
    likes: 6,
  },
  {
    id: 'comment-4',
    discussionId: 'disc-2',
    authorId: 'user-1',
    parentId: null,
    content:
      'The Swiss typography scale paired with #4F46E5 primary accents keeps the dashboard super scannable.',
    createdAt: '2026-12-18T09:15:00Z',
    likes: 4,
  },
  {
    id: 'comment-5',
    discussionId: 'disc-2',
    authorId: 'user-4',
    parentId: null,
    content:
      'Keyboard focus rings on custom dropdowns and modals are a great touch for accessibility.',
    createdAt: '2026-12-18T10:00:00Z',
    likes: 3,
  },
  {
    id: 'comment-6',
    discussionId: 'disc-3',
    authorId: 'user-1',
    parentId: null,
    content:
      'Map<userId, Set<socketId>> works really well for single-instance servers, and is easy to adapt to Redis later.',
    createdAt: '2026-12-17T20:05:00Z',
    likes: 9,
  },
  {
    id: 'comment-7',
    discussionId: 'disc-3',
    authorId: 'user-2',
    parentId: 'comment-6',
    content:
      'And on the client side, showing a subtle green dot only when online is true keeps the chat list clean.',
    createdAt: '2026-12-17T20:45:00Z',
    likes: 4,
  },
  {
    id: 'comment-8',
    discussionId: 'disc-4',
    authorId: 'user-1',
    parentId: null,
    content:
      'Adding text indexes on title and tags will also help with Phase 6 discussion search.',
    createdAt: '2026-12-17T15:20:00Z',
    likes: 3,
  },
  {
    id: 'comment-9',
    discussionId: 'disc-5',
    authorId: 'user-3',
    parentId: null,
    content:
      'Good reminder to pair Zod validation with explicit JSON body size limits in Express.',
    createdAt: '2026-12-16T17:10:00Z',
    likes: 5,
  },
  {
    id: 'comment-10',
    discussionId: 'disc-6',
    authorId: 'user-2',
    parentId: null,
    content:
      'Consistent error envelopes make Axios interceptors and React error states much easier to wire up.',
    createdAt: '2026-12-15T11:30:00Z',
    likes: 2,
  },
];

export const MOCK_CONVERSATIONS = [
  {
    id: 'conv-1',
    participantId: 'user-2',
    unreadCount: 2,
    lastMessageAt: '2026-12-18T14:10:00Z',
  },
  {
    id: 'conv-2',
    participantId: 'user-3',
    unreadCount: 0,
    lastMessageAt: '2026-12-18T11:45:00Z',
  },
  {
    id: 'conv-3',
    participantId: 'user-4',
    unreadCount: 1,
    lastMessageAt: '2026-12-17T18:20:00Z',
  },
  {
    id: 'conv-4',
    participantId: 'user-5',
    unreadCount: 0,
    lastMessageAt: '2026-12-16T09:15:00Z',
  },
];

export const MOCK_MESSAGES = [
  {
    id: 'msg-1',
    conversationId: 'conv-1',
    senderId: 'user-2',
    text: 'Hey Akash! How is the Phase 2 design system coming along?',
    createdAt: '2026-12-18T14:02:00Z',
  },
  {
    id: 'msg-2',
    conversationId: 'conv-1',
    senderId: 'user-1',
    text: 'Almost done—just finished the Bento dashboard and reusable UI primitives.',
    createdAt: '2026-12-18T14:06:00Z',
  },
  {
    id: 'msg-3',
    conversationId: 'conv-1',
    senderId: 'user-2',
    text: 'Nice! Let me know once the chat UI shell is ready for review.',
    createdAt: '2026-12-18T14:10:00Z',
  },
  {
    id: 'msg-4',
    conversationId: 'conv-2',
    senderId: 'user-3',
    text: 'I drafted the Mongoose index plan for discussions and messages for Phase 4.',
    createdAt: '2026-12-18T11:40:00Z',
  },
  {
    id: 'msg-5',
    conversationId: 'conv-2',
    senderId: 'user-1',
    text: 'Great, we will wire that right after Phase 3 backend architecture.',
    createdAt: '2026-12-18T11:45:00Z',
  },
  {
    id: 'msg-6',
    conversationId: 'conv-3',
    senderId: 'user-4',
    text: 'Remember to keep JWT validation in both HTTP middleware and Socket.IO handshake.',
    createdAt: '2026-12-17T18:20:00Z',
  },
  {
    id: 'msg-7',
    conversationId: 'conv-4',
    senderId: 'user-1',
    text: 'We will configure GitHub Actions and production build checks in Phase 12.',
    createdAt: '2026-12-16T09:15:00Z',
  },
];

export const MOCK_NOTIFICATIONS = [
  {
    id: 'notif-1',
    type: 'comment',
    text: 'Priya Sharma commented on "Structuring a Modular Monolith for a MERN Forum & Chat Platform"',
    time: '45m ago',
    read: false,
    to: '/discussions/disc-1',
  },
  {
    id: 'notif-2',
    type: 'message',
    text: 'New message from Priya Sharma in Private Chat',
    time: '1h ago',
    read: false,
    to: '/chat',
  },
  {
    id: 'notif-3',
    type: 'community',
    text: 'API Security & Auth reached 615 members',
    time: '3h ago',
    read: true,
    to: '/communities/comm-5',
  },
];

export function getUserById(userId) {
  return (
    MOCK_USERS.find((user) => user.id === userId) || {
      id: userId || 'unknown',
      name: 'Unknown Member',
      handle: 'unknown',
      role: 'Member',
      online: false,
      avatarUrl: '',
    }
  );
}

export function getCommunityById(communityId) {
  return MOCK_COMMUNITIES.find((community) => community.id === communityId) || null;
}

export function getDiscussionById(discussionId) {
  return MOCK_DISCUSSIONS.find((discussion) => discussion.id === discussionId) || null;
}

export function getCommentsByDiscussionId(discussionId) {
  return MOCK_COMMENTS.filter((comment) => comment.discussionId === discussionId);
}

export function getDiscussionsByCommunityId(communityId) {
  return MOCK_DISCUSSIONS.filter((discussion) => discussion.communityId === communityId);
}

export function getDiscussionsByAuthorId(authorId) {
  return MOCK_DISCUSSIONS.filter((discussion) => discussion.authorId === authorId);
}

export function formatRelativeDate(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime(isoDate) {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}
