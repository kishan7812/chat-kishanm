import { useState, useEffect, useRef } from "react";
import {
  signInAnonymously,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  addDoc,
  query,
  orderBy,
  onSnapshot,
  getDocs,
  serverTimestamp,
  type Timestamp,
} from "firebase/firestore";
import {
  Send,
  Trash2,
  MapPin,
  User as UserIcon,
  ShieldCheck,
  LogOut,
  MessageSquare,
  ArrowLeft,
  Bot,
} from "lucide-react";
import { auth, db, googleProvider, ADMIN_EMAIL, isFirebaseConfigured } from "./firebase";
import { getKishanBotReply } from "./kishanBot";

interface ChatRoom {
  id: string;
  visitorUid: string;
  visitorName: string;
  visitorLocation: string;
  visitorEmail?: string;
  mode?: "temp" | "permanent";
  expiresAt?: number;
  lastMessage: string;
  unreadByAdmin?: boolean;
  updatedAt?: Timestamp;
}

interface SpamAttempt {
  id: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  attemptedAt?: Timestamp;
}

interface ChatMessage {
  id: string;
  sender: "visitor" | "admin" | "bot";
  text: string;
  createdAt?: Timestamp;
}

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdminMode, setIsAdminMode] = useState(
    () => window.location.search.includes("admin=1") || window.location.pathname === "/admin"
  );

  // Visitor state
  const [visitorRoom, setVisitorRoom] = useState<ChatRoom | null>(null);
  const [nameInput, setNameInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [permNameInput, setPermNameInput] = useState("");
  const [permEmailInput, setPermEmailInput] = useState("");
  const [permPasswordInput, setPermPasswordInput] = useState("");
  const [permError, setPermError] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState(false);

  // Admin state
  const [allChats, setAllChats] = useState<ChatRoom[]>([]);
  const [spamAttempts, setSpamAttempts] = useState<SpamAttempt[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [adminFilter, setAdminFilter] = useState<"all" | "temp" | "permanent" | "spam">("all");

  // Shared messages state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const isAdmin = Boolean(
    user && !user.isAnonymous && user.email === ADMIN_EMAIL
  );

  // 1. Auth listener
  useEffect(() => {
    if (!isFirebaseConfigured) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser && !isAdminMode) {
        try {
          await signInAnonymously(auth);
          return;
        } catch (err) {
          console.error("Anonymous sign-in failed:", err);
        }
      }
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, [isAdminMode]);

  // 2. Load Visitor's own chat room (and auto-delete if Temp 5h expired)
  useEffect(() => {
    if (!user || isAdminMode || isAdmin || !isFirebaseConfigured) return;

    const roomRef = doc(db, "chats", user.uid);
    getDoc(roomRef).then(async (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Omit<ChatRoom, "id">;
        if (data.mode === "temp" && data.expiresAt && Date.now() > data.expiresAt) {
          try {
            const msgsSnap = await getDocs(collection(db, "chats", user.uid, "messages"));
            await Promise.all(msgsSnap.docs.map((m) => deleteDoc(m.ref)));
            await deleteDoc(roomRef);
          } catch {
            // ignore cleanup error
          }
          setVisitorRoom(null);
          return;
        }
        setVisitorRoom({ id: snap.id, ...data });
      }
    });
  }, [user, isAdminMode, isAdmin]);

  // 3. Admin: Subscribe to all chats
  useEffect(() => {
    if (!isAdmin || !isFirebaseConfigured) return;

    const q = query(collection(db, "chats"), orderBy("updatedAt", "desc"));
    const unsub = onSnapshot(q, (snap) => {
      const list: ChatRoom[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ChatRoom, "id">),
      }));
      setAllChats(list);
    });
    const spamQ = query(collection(db, "unauthorized_attempts"), orderBy("attemptedAt", "desc"));
    const unsubSpam = onSnapshot(spamQ, (snap) => {
      setSpamAttempts(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SpamAttempt, "id">),
        }))
      );
    });
    return () => {
      unsub();
      unsubSpam();
    };
  }, [isAdmin]);

  // 4. Subscribe to active 1:1 messages
  const activeChatId = isAdmin ? selectedChatId : visitorRoom?.id ?? null;

  useEffect(() => {
    if (!activeChatId || !isFirebaseConfigured) {
      setMessages([]);
      return;
    }

    const q = query(
      collection(db, "chats", activeChatId, "messages"),
      orderBy("createdAt", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setMessages(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessage, "id">),
        }))
      );
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
    });
    return () => unsub();
  }, [activeChatId]);

  // Visitor: Start Temp 1:1 chat (5-hour expiry)
  const handleStartChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || !locationInput.trim()) return;
    setStartingChat(true);
    try {
      let currentUser = auth.currentUser;
      if (!currentUser) {
        const cred = await signInAnonymously(auth);
        currentUser = cred.user;
        setUser(currentUser);
      }
      const roomData = {
        visitorUid: currentUser.uid,
        visitorName: nameInput.trim(),
        visitorLocation: locationInput.trim(),
        mode: "temp" as const,
        expiresAt: Date.now() + 5 * 60 * 60 * 1000,
        lastMessage: "Started a temp conversation",
        unreadByAdmin: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, "chats", currentUser.uid), roomData);
      setVisitorRoom({ id: currentUser.uid, ...roomData } as unknown as ChatRoom);
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || String(err);
      console.error("Failed to create chat:", err);
      alert(`Could not start chat: ${msg}`);
    } finally {
      setStartingChat(false);
    }
  };

  // Visitor: Permanent Account (Email + Password)
  const handlePermanentAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permNameInput.trim() || !permEmailInput.trim() || !permPasswordInput.trim()) return;
    setPermError(null);
    setStartingChat(true);
    try {
      let cred;
      try {
        cred = await createUserWithEmailAndPassword(
          auth,
          permEmailInput.trim(),
          permPasswordInput
        );
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || "";
        if (code === "auth/email-already-in-use") {
          cred = await signInWithEmailAndPassword(
            auth,
            permEmailInput.trim(),
            permPasswordInput
          );
        } else {
          throw err;
        }
      }
      const uid = cred.user.uid;
      const roomRef = doc(db, "chats", uid);
      const existing = await getDoc(roomRef);
      if (existing.exists()) {
        setVisitorRoom({ id: existing.id, ...(existing.data() as Omit<ChatRoom, "id">) });
      } else {
        const roomData = {
          visitorUid: uid,
          visitorName: permNameInput.trim(),
          visitorLocation: "Permanent Account",
          visitorEmail: permEmailInput.trim(),
          mode: "permanent" as const,
          lastMessage: "Started a permanent conversation",
          unreadByAdmin: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(roomRef, roomData);
        setVisitorRoom({ id: uid, ...roomData } as unknown as ChatRoom);
      }
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || "Authentication failed";
      setPermError(msg);
    } finally {
      setStartingChat(false);
    }
  };

  const visitorMessageCount = messages.filter((m) => m.sender === "visitor").length;
  const isTempLimitReached = Boolean(
    !isAdmin && visitorRoom?.mode === "temp" && visitorMessageCount >= 10
  );

  // Send 1:1 message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatId || !messageText.trim() || sending || isTempLimitReached) return;
    const text = messageText.trim();
    setMessageText("");
    setSending(true);
    try {
      await addDoc(collection(db, "chats", activeChatId, "messages"), {
        sender: isAdmin ? "admin" : "visitor",
        text,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, "chats", activeChatId), {
        lastMessage: text,
        updatedAt: serverTimestamp(),
        unreadByAdmin: !isAdmin,
      });

      // Log visitor request to improve bot conversations
      if (!isAdmin && visitorRoom) {
        addDoc(collection(db, "bot_logs"), {
          question: text,
          visitorName: visitorRoom.visitorName,
          mode: visitorRoom.mode || "temp",
          createdAt: serverTimestamp(),
        }).catch(() => {});

        const nextCount = visitorMessageCount + 1;
        const botReply =
          visitorRoom.mode === "temp" && nextCount >= 10
            ? `You've reached the end of this temp session — please create a Permanent account to continue chatting!`
            : getKishanBotReply(
                text,
                visitorRoom.visitorName,
                messages.map((m) => m.text)
              );

        setTimeout(async () => {
          try {
            await addDoc(collection(db, "chats", activeChatId, "messages"), {
              sender: "bot",
              text: botReply,
              createdAt: serverTimestamp(),
            });
            await updateDoc(doc(db, "chats", activeChatId), {
              lastMessage: botReply,
              updatedAt: serverTimestamp(),
              unreadByAdmin: true,
            });
          } catch (botErr) {
            console.error("Bot reply failed:", botErr);
          }
        }, 350);
      }
    } catch (err: unknown) {
      const msg = (err as { message?: string })?.message || String(err);
      console.error("Failed to send message:", err);
      alert(`Send failed: ${msg}`);
      setMessageText(text);
    } finally {
      setSending(false);
    }
  };

  // Admin: Delete a single message
  const handleDeleteMessage = async (chatId: string, messageId: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, "chats", chatId, "messages", messageId));
    } catch (err) {
      console.error("Delete message failed:", err);
    }
  };

  // Admin: Delete a chat and its messages
  const handleDeleteChat = async (chatId: string) => {
    if (!isAdmin) return;
    if (!confirm("Delete this entire conversation permanently?")) return;
    try {
      const msgsSnap = await getDocs(collection(db, "chats", chatId, "messages"));
      await Promise.all(msgsSnap.docs.map((m) => deleteDoc(m.ref)));
      await deleteDoc(doc(db, "chats", chatId));
      if (selectedChatId === chatId) setSelectedChatId(null);
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const [adminError, setAdminError] = useState<string | null>(null);

  // Admin: Google Sign-In
  const handleAdminLogin = async () => {
    setAdminError(null);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      if (res.user.email !== ADMIN_EMAIL) {
        try {
          await addDoc(collection(db, "unauthorized_attempts"), {
            email: res.user.email || "unknown",
            displayName: res.user.displayName || "Unknown",
            photoURL: res.user.photoURL || "",
            attemptedAt: serverTimestamp(),
          });
        } catch {
          // Silent log
        }
        await signOut(auth);
        setAdminError("Invalid email ID");
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/operation-not-allowed") {
        setAdminError("Google Sign-In is not enabled in Firebase Console yet.");
      } else if (code === "auth/unauthorized-domain") {
        setAdminError("Add chat.kishanm.me to Firebase Authorized Domains.");
      } else if (code !== "auth/popup-closed-by-user") {
        setAdminError(`Sign-in failed (${code || "unknown"}). Please try again.`);
      }
      console.error("Admin login failed:", err);
    }
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-[#e4e5e5] flex items-center justify-center p-6 text-[#111827]">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 shadow-md border border-black/10 text-center space-y-4">
          <MessageSquare className="w-10 h-10 text-blue-600 mx-auto" />
          <h1 className="text-2xl font-extrabold">Kishan Direct Chat</h1>
          <p className="text-sm text-[#4B5563]">
            Firebase environment variables are not configured yet. Add your{" "}
            <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">VITE_FIREBASE_*</code>{" "}
            keys in <code className="bg-gray-100 px-1.5 py-0.5 rounded text-xs">.env</code> to connect Firestore.
          </p>
        </div>
      </div>
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#e4e5e5] flex items-center justify-center text-[#111827] font-semibold">
        Connecting to private chat...
      </div>
    );
  }

  // ADMIN VIEW
  if (isAdminMode) {
    if (!isAdmin) {
      return (
        <div className="chat-bg-pattern min-h-screen flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#161616] text-white rounded-2xl p-8 shadow-xl border border-white/10 text-center space-y-5">
            <button
              onClick={handleAdminLogin}
              className="w-full py-3 px-4 rounded-xl font-bold text-sm text-[#111827] bg-white hover:bg-gray-200 transition-colors cursor-pointer"
            >
              Continue with Google
            </button>
            {adminError && (
              <p className="text-xs font-semibold text-red-400">{adminError}</p>
            )}
            <button
              onClick={() => {
                setAdminError(null);
                setIsAdminMode(false);
              }}
              className="text-xs text-gray-400 hover:text-white underline cursor-pointer"
            >
              Back
            </button>
          </div>
        </div>
      );
    }

    const activeAdminChat = allChats.find((c) => c.id === selectedChatId);

    return (
      <div className="min-h-screen bg-[#0d0d0d] text-white flex flex-col">
        <header className="bg-[#161616] border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-blue-400" />
            <span className="font-extrabold text-white">Kishan&apos;s Private 1:1 Inbox</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-semibold border border-blue-500/30">
              {allChats.length} chats
            </span>
          </div>
          <button
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-300 hover:text-red-400 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </header>

        <div className="flex-1 max-w-6xl w-full mx-auto grid grid-cols-1 md:grid-cols-12 gap-4 p-4 sm:p-6">
          {/* Left: Chat List */}
          <div className="md:col-span-4 bg-[#161616] rounded-2xl border border-white/10 overflow-hidden flex flex-col max-h-[78vh]">
            <div className="p-4 border-b border-white/10 space-y-3">
              <div className="font-bold text-sm text-white">All Conversations</div>
              <div className="grid grid-cols-4 gap-1 bg-[#0d0d0d] p-1 rounded-xl border border-white/10 text-[11px] font-semibold">
                {(["all", "temp", "permanent", "spam"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setAdminFilter(tab)}
                    className={`py-1.5 rounded-lg capitalize transition-colors cursor-pointer ${
                      adminFilter === tab
                        ? tab === "spam"
                          ? "bg-red-600 text-white"
                          : "bg-blue-600 text-white"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    {tab === "spam" ? `Spam (${spamAttempts.length})` : tab}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-white/10">
              {adminFilter === "spam" ? (
                <>
                  {spamAttempts.length === 0 && (
                    <p className="p-6 text-xs text-gray-500 text-center">No unauthorized login attempts.</p>
                  )}
                  {spamAttempts.map((attempt) => (
                    <div key={attempt.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {attempt.photoURL ? (
                          <img
                            src={attempt.photoURL}
                            alt={attempt.displayName || attempt.email}
                            className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center text-xs font-bold shrink-0">
                            {(attempt.email || "?")[0].toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">
                            {attempt.displayName || "Unknown"}
                          </p>
                          <p className="text-xs text-red-400 truncate">{attempt.email}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteDoc(doc(db, "unauthorized_attempts", attempt.id))}
                        title="Delete record"
                        className="p-1.5 rounded-lg text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  {allChats.filter((c) => adminFilter === "all" || (c.mode || "temp") === adminFilter).length === 0 && (
                    <p className="p-6 text-xs text-gray-500 text-center">No {adminFilter === "all" ? "" : adminFilter} chats yet.</p>
                  )}
                  {allChats
                    .filter((c) => adminFilter === "all" || (c.mode || "temp") === adminFilter)
                    .map((chat) => (
                <div
                  key={chat.id}
                  onClick={() => setSelectedChatId(chat.id)}
                  className={`p-4 cursor-pointer transition-colors flex items-start justify-between gap-2 ${selectedChatId === chat.id ? "bg-blue-50/70" : "hover:bg-gray-50"
                    }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#111827] truncate">
                        {chat.visitorName}
                      </span>
                      {chat.unreadByAdmin && (
                        <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-gray-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3" /> {chat.visitorLocation}
                    </p>
                    <p className="text-xs text-gray-600 truncate mt-1">{chat.lastMessage}</p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteChat(chat.id);
                    }}
                    title="Delete Chat"
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Right: Active 1:1 Thread */}
          <div className="md:col-span-8 bg-[#161616] rounded-2xl border border-white/10 flex flex-col max-h-[78vh] overflow-hidden">
            {activeAdminChat ? (
              <>
                <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                  <div>
                    <h2 className="font-bold text-base text-[#111827]">
                      {activeAdminChat.visitorName}
                    </h2>
                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {activeAdminChat.visitorLocation}
                    </p>
                  </div>
                  <button
                    onClick={() => handleDeleteChat(activeAdminChat.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Chat
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50/30">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`group flex items-end gap-1.5 ${
                        m.sender === "admin" || m.sender === "bot" ? "justify-end" : "justify-start"
                      }`}
                    >
                      {(m.sender === "admin" || m.sender === "bot") && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(activeAdminChat.id, m.id)}
                          title="Delete message"
                          className="opacity-60 hover:opacity-100 p-1 text-gray-500 hover:text-red-400 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <div
                        className={`max-w-[75%] px-4 py-2.5 rounded-2xl text-sm ${
                          m.sender === "admin" || m.sender === "bot"
                            ? "bg-blue-600 text-white rounded-br-sm"
                            : "bg-[#222222] border border-white/10 text-gray-100 rounded-bl-sm"
                        }`}
                      >
                        <div>{m.text}</div>
                        {m.sender === "bot" && (
                          <div className="mt-1 flex justify-end opacity-75" title="Bot reply">
                            <Bot className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                      {m.sender === "visitor" && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(activeAdminChat.id, m.id)}
                          title="Delete message"
                          className="opacity-60 hover:opacity-100 p-1 text-gray-500 hover:text-red-400 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  <div ref={messagesEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-100 flex gap-2">
                  <input
                    type="text"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder={`Reply to ${activeAdminChat.visitorName}...`}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageText.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#111827] text-white hover:bg-blue-600 transition-colors disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-gray-400 p-8">
                Select a conversation on the left to reply.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // VISITOR VIEW (1:1 Private Chat)
  if (!visitorRoom) {
    return (
      <div className="chat-bg-pattern min-h-screen flex flex-col justify-between">
        <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
          <div className="doodle-wrapper">
            <input
              type="checkbox"
              id="doodle-flip"
              className="doodle-toggle"
              aria-label="Toggle Temp and Permanent"
            />

            <div className="doodle-header">
              <span className="doodle-mode-text login-text">Temp</span>
              <label className="doodle-switch-label" htmlFor="doodle-flip" tabIndex={0}>
                <span className="doodle-switch-handle"></span>
              </label>
              <span className="doodle-mode-text signup-text">Permanent</span>
            </div>

            <div className="doodle-card-scene">
              <svg
                className="doodle-svg doodle-star"
                viewBox="0 0 24 24"
                fill="#ffd166"
                stroke="var(--ink)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
              </svg>
              <svg
                className="doodle-svg doodle-sparkle"
                viewBox="0 0 24 24"
                fill="#06d6a0"
                stroke="var(--ink)"
                strokeWidth="1.5"
              >
                <path d="M12 2 Q12 12 22 12 Q12 12 12 22 Q12 12 2 12 Q12 12 12 2 Z" />
              </svg>
              <svg
                className="doodle-svg doodle-swirl"
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--ink)"
                strokeWidth="1.5"
                strokeLinecap="round"
              >
                <path d="M3 12 C 3 5 10 5 16 5 C 20 5 21 9 18 12 C 15 15 10 13 12 9 C 14 5 22 9 21 16" />
              </svg>

              <div className="doodle-card-inner">
                <div className="doodle-card-front">
                  <div className="doodle-title">Welcom!</div>
                  <form className="doodle-form" onSubmit={handleStartChat}>
                    <div className="doodle-input-wrapper">
                      <input
                        className="doodle-input"
                        name="name"
                        placeholder="Name"
                        type="text"
                        required
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                      />
                    </div>
                    <div className="doodle-input-wrapper">
                      <input
                        className="doodle-input"
                        name="location"
                        placeholder="Location"
                        type="text"
                        required
                        value={locationInput}
                        onChange={(e) => setLocationInput(e.target.value)}
                      />
                    </div>
                    <button type="submit" disabled={startingChat} className="doodle-btn">
                      {startingChat ? "..." : "Let's talk!"}
                    </button>
                  </form>
                </div>

                <div className="doodle-card-back">
                  <div className="doodle-title doodle-title-alt">Join Us!</div>
                  <form className="doodle-form" onSubmit={handlePermanentAuth}>
                    <div className="doodle-input-wrapper">
                      <input
                        className="doodle-input"
                        name="username"
                        placeholder="Name"
                        type="text"
                        required
                        value={permNameInput}
                        onChange={(e) => setPermNameInput(e.target.value)}
                      />
                    </div>
                    <div className="doodle-input-wrapper">
                      <input
                        className="doodle-input"
                        name="email"
                        placeholder="Email"
                        type="email"
                        required
                        value={permEmailInput}
                        onChange={(e) => setPermEmailInput(e.target.value)}
                      />
                    </div>
                    <div className="doodle-input-wrapper">
                      <input
                        className="doodle-input"
                        name="password"
                        placeholder="Password"
                        type="password"
                        required
                        value={permPasswordInput}
                        onChange={(e) => setPermPasswordInput(e.target.value)}
                      />
                    </div>
                    {permError && (
                      <p className="text-[11px] font-bold text-red-600 text-center px-2">
                        {permError}
                      </p>
                    )}
                    <button type="submit" disabled={startingChat} className="doodle-btn doodle-btn-alt">
                      {startingChat ? "..." : "Confirm!"}
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>

        <footer className="w-full bg-black text-white border-t border-white/10 px-6 py-8">
          <div className="max-w-5xl mx-auto flex flex-col-reverse md:flex-row items-center justify-between gap-6">
            <div className="flex justify-center md:justify-start px-6 pointer-events-none select-none">
              <div className="loader-wrapper !m-0 px-4">
                <span className="loader-letter">k</span>
                <span className="loader-letter">i</span>
                <span className="loader-letter">s</span>
                <span className="loader-letter">h</span>
                <span className="loader-letter">a</span>
                <span className="loader-letter">n</span>
                <div className="loader"></div>
              </div>
            </div>

            <div className="relative z-10 text-center md:text-right space-y-2 max-w-md">
              <p className="text-xs sm:text-sm font-semibold text-white">
                Private 1:1 Direct Chat &bull; End-to-End Isolated
              </p>
              <p className="text-xs text-gray-400 leading-relaxed">
                Your conversation is strictly 1:1 between you and Kishan M. Patil. Other visitors cannot view your messages, and only Kishan has admin access to manage or delete chats.
              </p>
              <div className="flex items-center justify-center md:justify-end gap-4 pt-1 text-xs text-gray-400">
                <a href="https://kishanm.me" className="hover:text-white transition-colors">
                  Back to kishanm.me
                </a>
                <span>&bull;</span>
                <button
                  type="button"
                  onClick={() => setIsAdminMode(true)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  MY LOGIN
                </button>
              </div>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="chat-bg-pattern flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-xl glass-card flex flex-col h-[82vh] max-h-[720px]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#111827] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <a
              href="https://kishanm.me"
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
              title="Back to Portfolio"
            >
              <ArrowLeft className="w-4 h-4" />
            </a>
            <div>
              <h1 className="font-bold text-base">
                {visitorRoom ? `${visitorRoom.visitorName} × Kishan` : "Chat with Kishan M. Patil"}
              </h1>
              <p className="text-[11px] text-gray-300">
                {visitorRoom
                  ? `Private 1:1 Chat • ${visitorRoom.visitorLocation}`
                  : "Direct 1:1 Private Conversation"}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsAdminMode(true)}
            className="text-[11px] text-gray-400 hover:text-white transition-colors"
          >
            Admin
          </button>
        </div>

        {/* Body */}
        {!visitorRoom ? (
          <form onSubmit={handleStartChat} className="flex-1 flex flex-col justify-center p-6 sm:p-8 space-y-5">
            <div className="space-y-1">
              <h2 className="text-xl font-extrabold text-[#111827]">Start a 1:1 Chat</h2>
              <p className="text-sm text-[#4B5563]">
                Enter your name and location to open your private chat with Kishan. Only you and Kishan can see this conversation.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                Your Name
              </label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                Your Location
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-gray-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  required
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="e.g. Bengaluru, India"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={startingChat}
              className="w-full py-3 rounded-xl font-bold text-sm text-white bg-[#111827] hover:bg-blue-600 transition-colors disabled:opacity-50"
            >
              {startingChat ? "Starting Private Chat..." : "Start Chat"}
            </button>
          </form>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3 bg-gray-50/50">
              <div className="text-center text-[11px] text-gray-400 my-2">
                Private 1:1 chat started as <strong>{visitorRoom.visitorName}</strong> ({visitorRoom.visitorLocation})
              </div>
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === "visitor" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[78%] px-4 py-2.5 rounded-2xl text-sm shadow-xs ${m.sender === "visitor"
                      ? "bg-blue-600 text-white rounded-br-sm"
                      : "bg-white border border-gray-200 text-[#111827] rounded-bl-sm"
                      }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-100 bg-white flex gap-2">
              <input
                type="text"
                disabled={isTempLimitReached}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder={
                  isTempLimitReached
                    ? "Create a Permanent account to continue..."
                    : "Type your message to Kishan..."
                }
                className="flex-1 px-4 py-2.5 rounded-xl border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              <button
                type="submit"
                disabled={sending || !messageText.trim() || isTempLimitReached}
                className="px-4 py-2.5 rounded-xl bg-[#111827] text-white hover:bg-blue-600 transition-colors disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

export default App;
