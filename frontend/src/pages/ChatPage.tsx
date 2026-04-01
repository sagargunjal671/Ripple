import { useAuth } from '../hooks/useAuth.js';

export default function ChatPage() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      {/* Header */}
      <header className="bg-gray-900 border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <h1 className="text-xl font-bold text-ripple-400">Ripple</h1>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm font-medium text-white">{user?.displayName}</p>
            <p className="text-xs text-gray-500">@{user?.username}</p>
          </div>
          <button
            onClick={logout}
            className="text-sm text-gray-400 hover:text-white transition px-3 py-1.5 rounded-lg hover:bg-gray-800"
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Main content — Phase 2 will add real-time chat here */}
      <main className="flex-1 flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="text-5xl">💬</div>
          <h2 className="text-xl font-semibold text-white">
            Welcome, {user?.displayName}!
          </h2>
          <p className="text-gray-500 max-w-sm">
            Real-time messaging is coming in Phase 2. You're all set up and authenticated.
          </p>
        </div>
      </main>
    </div>
  );
}
