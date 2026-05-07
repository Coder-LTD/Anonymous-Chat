import { useState, useEffect, useRef, useCallback } from "react";
import { io } from "socket.io-client";

const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || window.location.origin;

// ── Status constants ─────────────────────────────────────────────────────────

const STATUS = {
  IDLE: "idle",
  WAITING: "waiting",
  CHATTING: "chatting",
  ENDED: "ended",
};

// ── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [status, setStatus] = useState(STATUS.IDLE);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [interestsInput, setInterestsInput] = useState("");
  const [interestTags, setInterestTags] = useState([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [queueCount, setQueueCount] = useState(null);

  const socketRef = useRef(null);
  const chatRef = useRef(null);
  const typingTimerRef = useRef(null);
  const [isTyping, setIsTyping] = useState(false);

  // ── Socket setup ─────────────────────────────────────────────────────────

  useEffect(() => {
    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("[socket] connected", socket.id);
    });

    socket.on("matched", ({ sharedInterests }) => {
      setStatus(STATUS.CHATTING);
      if (sharedInterests && sharedInterests.length > 0) {
        setMessages((prev) => [
          ...prev,
          {
            id: "system-" + Date.now(),
            system: true,
            text: `Connected! Shared interests: ${sharedInterests.join(", ")}`,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { id: "system-" + Date.now(), system: true, text: "You're now chatting with a stranger." },
        ]);
      }
    });

    socket.on("waiting", () => {
      setStatus(STATUS.WAITING);
      setMessages([]);
    });

    socket.on("message", (text) => {
      setMessages((prev) => [
        ...prev,
        { id: Date.now().toString(), stranger: true, text },
      ]);
      setPartnerTyping(false);
    });

    socket.on("typing-start", () => setPartnerTyping(true));
    socket.on("typing-stop", () => setPartnerTyping(false));

    socket.on("stranger-disconnected", () => {
      setMessages((prev) => [
        ...prev,
        {
          id: "system-" + Date.now(),
          system: true,
          text: "Stranger has disconnected.",
        },
      ]);
      setStatus(STATUS.ENDED);
      setPartnerTyping(false);
    });

    socket.on("chat-ended", () => {
      setStatus(STATUS.IDLE);
      setMessages([]);
      setPartnerTyping(false);
    });

    socket.on("disconnect", () => {
      // Auto-reconnect handled by socket.io
      if (status === STATUS.CHATTING) {
        setMessages((prev) => [
          ...prev,
          {
            id: "system-" + Date.now(),
            system: true,
            text: "Connection lost. Trying to reconnect...",
          },
        ]);
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Auto-scroll ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages, partnerTyping]);

  // ── Actions ──────────────────────────────────────────────────────────────

  const findStranger = useCallback(() => {
    if (!socketRef.current?.connected) return;

    const tags = interestsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    setInterestTags(tags);
    setMessages([]);
    setStatus(STATUS.WAITING);

    socketRef.current.emit("find-stranger", { interests: tags });
  }, [interestsInput]);

  const stopChat = useCallback(() => {
    socketRef.current?.emit("stop-chat");
  }, []);

  const findNext = useCallback(() => {
    setStatus(STATUS.IDLE);
    setMessages([]);
    // Auto-trigger find after reset
    setTimeout(() => {
      const tags = interestsInput
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      setInterestTags(tags);
      setMessages([]);
      setStatus(STATUS.WAITING);
      socketRef.current?.emit("find-stranger", { interests: tags });
    }, 100);
  }, [interestsInput]);

  const sendMessage = useCallback(() => {
    const trimmed = input.trim();
    if (!trimmed || !socketRef.current?.connected) return;
    if (status !== STATUS.CHATTING) return;

    socketRef.current.emit("send-message", trimmed);
    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString(), me: true, text: trimmed },
    ]);
    setInput("");
  }, [input, status]);

  // ── Typing indicator (outgoing) ──────────────────────────────────────────

  const handleInputChange = (e) => {
    setInput(e.target.value);

    if (!isTyping) {
      setIsTyping(true);
      socketRef.current?.emit("typing-start");
    }

    clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      setIsTyping(false);
      socketRef.current?.emit("typing-stop");
    }, 1500);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="max-w-2xl mx-auto min-h-screen flex flex-col px-4 py-6">
      {/* Header */}
      <header className="text-center mb-6">
        <h1 className="text-3xl font-bold text-indigo-400 tracking-tight">
          Chat with Strangers
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Talk to strangers anonymously — no login required.
        </p>
      </header>

      {/* Interest tags input */}
      {status !== STATUS.CHATTING && (
        <div className="mb-4">
          <label className="block text-sm text-gray-400 mb-1">
            Interests (optional — comma separated)
          </label>
          <input
            type="text"
            value={interestsInput}
            onChange={(e) => setInterestsInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") findStranger();
            }}
            placeholder="e.g. movies, music, programming"
            className="w-full px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
            disabled={status === STATUS.WAITING}
          />
          {interestTags.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {interestTags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 text-xs rounded-full bg-indigo-600/30 text-indigo-300 border border-indigo-500/30"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col bg-gray-900 rounded-2xl border border-gray-800 overflow-hidden shadow-xl">
        {/* Chat messages */}
        <div
          ref={chatRef}
          className="flex-1 overflow-y-auto p-4 space-y-3"
          style={{ minHeight: "300px", maxHeight: "60vh" }}
        >
          {status === STATUS.IDLE && (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <svg
                className="w-16 h-16 mb-4 text-gray-700"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                />
              </svg>
              <p className="text-lg">Press the button to find a stranger</p>
            </div>
          )}

          {status === STATUS.WAITING && (
            <div className="flex flex-col items-center justify-center h-full">
              <div className="relative">
                <div className="w-16 h-16 border-4 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
              </div>
              <p className="mt-6 text-gray-400 text-lg font-medium">
                Looking for a stranger...
              </p>
              <p className="mt-2 text-gray-600 text-sm">
                This shouldn't take long
              </p>
            </div>
          )}

          {status === STATUS.ENDED && (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <svg
                className="w-16 h-16 mb-4 text-gray-700"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
              <p className="text-lg">Stranger disconnected</p>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.system) {
              return (
                <div key={msg.id} className="text-center">
                  <span className="inline-block px-3 py-1 text-xs text-gray-500 bg-gray-800 rounded-full">
                    {msg.text}
                  </span>
                </div>
              );
            }
            if (msg.me) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[75%] px-4 py-2.5 rounded-2xl rounded-br-md bg-indigo-600 text-white text-sm leading-relaxed break-words">
                    {msg.text}
                  </div>
                </div>
              );
            }
            return (
              <div key={msg.id} className="flex justify-start">
                <div className="max-w-[75%] px-4 py-2.5 rounded-2xl rounded-bl-md bg-gray-800 text-gray-200 text-sm leading-relaxed break-words">
                  {msg.text}
                </div>
              </div>
            );
          })}

          {/* Typing indicator */}
          {partnerTyping && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-2xl rounded-bl-md bg-gray-800">
                <div className="flex space-x-1.5">
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input area */}
        {status === STATUS.CHATTING && (
          <div className="border-t border-gray-800 p-3">
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Type a message..."
                rows={1}
                className="flex-1 resize-none px-4 py-3 rounded-xl bg-gray-800 border border-gray-700 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition text-sm"
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim()}
                className="px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 text-white transition font-medium text-sm"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="mt-4 flex justify-center gap-3">
        {status === STATUS.CHATTING && (
          <button
            onClick={stopChat}
            className="px-6 py-2.5 rounded-xl bg-red-600/20 text-red-400 border border-red-600/30 hover:bg-red-600/30 transition text-sm font-medium"
          >
            Stop Chat
          </button>
        )}

        {status === STATUS.ENDED && (
          <button
            onClick={findNext}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white transition text-sm font-medium"
          >
            Find Next Stranger
          </button>
        )}

        {(status === STATUS.IDLE || status === STATUS.ENDED) && status !== STATUS.WAITING && (
          <button
            onClick={findStranger}
            disabled={status === STATUS.WAITING}
            className="px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 text-white transition font-semibold text-base shadow-lg shadow-indigo-600/25"
          >
            {status === STATUS.ENDED ? "Find Next Stranger" : "Find a Stranger"}
          </button>
        )}
      </div>

      {/* Footer */}
      <footer className="mt-6 text-center text-gray-600 text-xs">
        Chat messages are not stored. Be respectful.
      </footer>
    </div>
  );
}
