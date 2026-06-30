(() => {
  const app = document.querySelector("[data-chat-app]");

  if (!app) {
    return;
  }

  const CHANNELS = [
    { id: "general", name: "#general", topic: "Open lounge for Bud Rich cannabis conversation." },
    { id: "grow-help", name: "#grow-help", topic: "Rooms, lights, soil, environment, safety, and plant troubleshooting." },
    { id: "strains", name: "#strains", topic: "Cultivar talk, terp notes, favorites, misses, and jar memories." },
    { id: "breeding", name: "#breeding", topic: "Line work, selections, phenos, seeds, pollen, and genetic rabbit holes." },
    { id: "products", name: "#products", topic: "Gear, hash tools, rolling papers, devices, jars, and product chatter." },
    { id: "industry", name: "#industry", topic: "Licensing, markets, media, brands, regulations, and business reality." },
    { id: "events", name: "#events", topic: "Sessions, cups, pop-ups, drops, radio plans, and community meetups." },
    { id: "off-topic", name: "#off-topic", topic: "The side table. Keep it respectful and human." }
  ];

  const ROLES = {
    Grower: "GR",
    Breeder: "BR",
    Smoker: "SM",
    Industry: "IN",
    "Product Maker": "PM",
    Curious: "CU",
    Guest: "GT"
  };

  const PROMPTS = [
    {
      name: "Haze Signal",
      prompt: "Favorite terp profile: fruit, gas, chem, haze, funk, or dessert?"
    },
    {
      name: "Jar Thunder",
      prompt: "What's the loudest strain you've ever opened in a jar?"
    },
    {
      name: "Daytime Dial",
      prompt: "Best daytime smoke with no fog?"
    },
    {
      name: "Market Heat",
      prompt: "What product is overrated right now?"
    },
    {
      name: "Breeder Respect",
      prompt: "What breeder deserves more respect?"
    }
  ];

  const REACTIONS = ["🔥", "🌱", "🧪", "👀", "💨", "🧬"];
  const MESSAGE_LIMIT = 75;
  const OLDER_LIMIT = 50;
  const MAX_MESSAGE_LENGTH = 600;
  const MAX_NAME_LENGTH = 28;
  const SEND_COOLDOWN_MS = 3500;
  const PROFILE_KEY = "bud-rich-chat-profile-v1";
  const SESSION_KEY = "bud-rich-chat-session-v1";

  const dom = {
    channelList: document.querySelector("[data-channel-list]"),
    chatState: document.querySelector("[data-chat-state]"),
    connectionDot: document.querySelector("[data-connection-dot]"),
    connectionLabel: document.querySelector("[data-connection-label]"),
    backendLabel: document.querySelector("[data-backend-label]"),
    joinPanel: document.querySelector("[data-join-panel]"),
    joinForm: document.querySelector("[data-join-form]"),
    messageForm: document.querySelector("[data-message-form]"),
    messageInput: document.querySelector("#chat-message"),
    sendButton: document.querySelector("[data-send-button]"),
    cooldownLabel: document.querySelector("[data-cooldown-label]"),
    channelTitle: document.querySelector("[data-channel-title]"),
    channelTopic: document.querySelector("[data-channel-topic]"),
    messageFeed: document.querySelector("[data-message-feed]"),
    onlineList: document.querySelector("[data-online-list]"),
    moodLabel: document.querySelector("[data-mood-label]"),
    strainName: document.querySelector("[data-strain-name]"),
    strainPrompt: document.querySelector("[data-strain-prompt]"),
    usePrompt: document.querySelector("[data-use-prompt]"),
    demoNote: document.querySelector("[data-demo-note]")
  };

  const state = {
    room: "general",
    messages: [],
    reactions: new Map(),
    profile: loadJson(PROFILE_KEY, null),
    joined: false,
    loadingOlder: false,
    hasMoreHistory: true,
    lastSentAt: 0,
    unsubscribe: null,
    presenceTimer: null,
    promptIndex: 0,
    sessionId: getSessionId(),
    backend: null
  };

  class LocalDemoBackend {
    constructor() {
      this.messageKey = "bud-rich-chat-demo-messages-v1";
      this.reactionKey = "bud-rich-chat-demo-reactions-v1";
      this.reportKey = "bud-rich-chat-demo-reports-v1";
      this.presenceKey = "bud-rich-chat-demo-presence-v1";
      this.channel = "BroadcastChannel" in window ? new BroadcastChannel("bud-rich-chat-demo") : null;
    }

    async loadMessages(room, options = {}) {
      const messages = this.readMessages()
        .filter((message) => message.room === room && !message.is_deleted && message.moderation_status === "visible")
        .filter((message) => !options.before || message.created_at < options.before)
        .sort((a, b) => a.created_at.localeCompare(b.created_at));
      return messages.slice(-(options.limit || MESSAGE_LIMIT));
    }

    async sendMessage(payload) {
      const message = {
        ...payload,
        id: randomId(),
        created_at: new Date().toISOString(),
        is_deleted: false,
        moderation_status: "visible"
      };
      const messages = this.readMessages();
      messages.push(message);
      localStorage.setItem(this.messageKey, JSON.stringify(messages.slice(-800)));
      this.broadcast({ type: "message", message });
      return message;
    }

    subscribe(room, onMessage, onStatus) {
      onStatus("LOCAL_DEMO");
      const onStorage = (event) => {
        if (event.key !== this.messageKey || !event.newValue) {
          return;
        }
        const messages = JSON.parse(event.newValue);
        const message = messages[messages.length - 1];
        if (message?.room === room) {
          onMessage(message);
        }
      };
      const onBroadcast = (event) => {
        if (event.data?.type === "message" && event.data.message?.room === room) {
          onMessage(event.data.message);
        }
      };
      window.addEventListener("storage", onStorage);
      this.channel?.addEventListener("message", onBroadcast);
      return async () => {
        window.removeEventListener("storage", onStorage);
        this.channel?.removeEventListener("message", onBroadcast);
      };
    }

    async countMessages(room) {
      return this.readMessages().filter((message) => message.room === room && !message.is_deleted).length;
    }

    async updatePresence(profile, room, sessionId) {
      const presence = this.readPresence().filter((person) => Date.now() - Date.parse(person.last_seen) < 10 * 60 * 1000);
      const next = presence.filter((person) => person.session_id !== sessionId);
      next.push({
        session_id: sessionId,
        display_name: profile.displayName,
        role: profile.role,
        status: profile.status,
        room,
        last_seen: new Date().toISOString()
      });
      localStorage.setItem(this.presenceKey, JSON.stringify(next));
      return next;
    }

    async loadPresence(room) {
      return this.readPresence()
        .filter((person) => person.room === room && Date.now() - Date.parse(person.last_seen) < 10 * 60 * 1000)
        .sort((a, b) => b.last_seen.localeCompare(a.last_seen));
    }

    async loadReactions(messageIds) {
      return this.readReactions().filter((reaction) => messageIds.includes(reaction.message_id));
    }

    async addReaction(messageId, emoji, clientId) {
      const reactions = this.readReactions();
      const exists = reactions.some((reaction) => reaction.message_id === messageId && reaction.emoji === emoji && reaction.client_id === clientId);
      if (!exists) {
        reactions.push({ message_id: messageId, emoji, client_id: clientId, created_at: new Date().toISOString() });
        localStorage.setItem(this.reactionKey, JSON.stringify(reactions.slice(-1200)));
      }
      return true;
    }

    async reportMessage(messageId, reporter, room) {
      const reports = loadJson(this.reportKey, []);
      reports.push({
        id: randomId(),
        message_id: messageId,
        room,
        reporter_display_name: reporter,
        reason: "user_reported",
        created_at: new Date().toISOString()
      });
      localStorage.setItem(this.reportKey, JSON.stringify(reports.slice(-300)));
      return true;
    }

    readMessages() {
      return loadJson(this.messageKey, []);
    }

    readReactions() {
      return loadJson(this.reactionKey, []);
    }

    readPresence() {
      return loadJson(this.presenceKey, []);
    }

    broadcast(payload) {
      this.channel?.postMessage(payload);
    }
  }

  class SupabaseBackend {
    constructor(config) {
      this.client = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey);
      this.currentChannel = null;
    }

    async loadMessages(room, options = {}) {
      let query = this.client
        .from("chat_messages")
        .select("*")
        .eq("room", room)
        .eq("is_deleted", false)
        .eq("moderation_status", "visible")
        .order("created_at", { ascending: false })
        .limit(options.limit || MESSAGE_LIMIT);

      if (options.before) {
        query = query.lt("created_at", options.before);
      }

      const { data, error } = await query;
      if (error) {
        throw error;
      }
      return (data || []).reverse();
    }

    async sendMessage(payload) {
      const { data, error } = await this.client
        .from("chat_messages")
        .insert(payload)
        .select()
        .single();

      if (error) {
        throw error;
      }
      return data;
    }

    subscribe(room, onMessage, onStatus) {
      const channel = this.client
        .channel(`green-room:${room}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "chat_messages", filter: `room=eq.${room}` },
          (payload) => {
            if (!payload.new?.is_deleted && payload.new?.moderation_status === "visible") {
              onMessage(payload.new);
            }
          }
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "chat_messages", filter: `room=eq.${room}` },
          (payload) => {
            if (payload.new?.is_deleted || payload.new?.moderation_status !== "visible") {
              removeMessage(payload.new.id);
            }
          }
        )
        .subscribe((status) => onStatus(status));

      this.currentChannel = channel;
      return async () => {
        await this.client.removeChannel(channel);
      };
    }

    async countMessages(room) {
      const { count, error } = await this.client
        .from("chat_messages")
        .select("id", { count: "exact", head: true })
        .eq("room", room)
        .eq("is_deleted", false)
        .eq("moderation_status", "visible");
      if (error) {
        return 0;
      }
      return count || 0;
    }

    async updatePresence(profile, room, sessionId) {
      const { error } = await this.client.from("chat_presence").upsert(
        {
          session_id: sessionId,
          display_name: profile.displayName,
          role: profile.role,
          status: profile.status,
          room,
          last_seen: new Date().toISOString()
        },
        { onConflict: "session_id" }
      );
      if (error) {
        throw error;
      }
      return this.loadPresence(room);
    }

    async loadPresence(room) {
      const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data, error } = await this.client
        .from("chat_presence")
        .select("session_id, display_name, role, status, room, last_seen")
        .eq("room", room)
        .gte("last_seen", cutoff)
        .order("last_seen", { ascending: false })
        .limit(40);
      if (error) {
        return [];
      }
      return data || [];
    }

    async loadReactions(messageIds) {
      if (!messageIds.length) {
        return [];
      }
      const { data, error } = await this.client
        .from("chat_reactions")
        .select("message_id, emoji, client_id")
        .in("message_id", messageIds);
      if (error) {
        return [];
      }
      return data || [];
    }

    async addReaction(messageId, emoji, clientId) {
      const { error } = await this.client.from("chat_reactions").upsert(
        {
          message_id: messageId,
          emoji,
          client_id: clientId
        },
        { onConflict: "message_id,client_id,emoji" }
      );
      if (error) {
        throw error;
      }
      return true;
    }

    async reportMessage(messageId, reporter, room) {
      const { error } = await this.client.from("chat_reports").insert({
        message_id: messageId,
        room,
        reporter_display_name: reporter,
        reason: "user_reported"
      });
      if (error) {
        throw error;
      }
      return true;
    }
  }

  boot();

  async function boot() {
    state.backend = createBackend();
    renderChannels();
    attachEvents();
    restoreProfile();
    rotatePrompt();
    setInterval(rotatePrompt, 45 * 1000);
    await switchRoom(state.room);
  }

  function createBackend() {
    const config = window.BUD_RICH_CHAT_CONFIG || {};
    const canUseSupabase = Boolean(config.supabaseUrl && config.supabaseAnonKey && window.supabase?.createClient);
    if (canUseSupabase) {
      dom.backendLabel.textContent = "Supabase Realtime";
      dom.demoNote.hidden = true;
      return new SupabaseBackend(config);
    }

    dom.backendLabel.textContent = "Local demo mode";
    dom.demoNote.hidden = false;
    return new LocalDemoBackend();
  }

  function renderChannels() {
    dom.channelList.replaceChildren(
      ...CHANNELS.map((channel) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "channel-button";
        button.dataset.room = channel.id;

        const title = document.createElement("strong");
        title.textContent = channel.name;

        const count = document.createElement("span");
        count.className = "channel-count";
        count.dataset.channelCount = channel.id;
        count.textContent = "0";
        title.append(count);

        const topic = document.createElement("span");
        topic.textContent = channel.topic;

        button.append(title, topic);
        return button;
      })
    );
  }

  function attachEvents() {
    dom.channelList.addEventListener("click", (event) => {
      const button = event.target.closest("[data-room]");
      if (button) {
        switchRoom(button.dataset.room);
      }
    });

    dom.joinForm.addEventListener("submit", (event) => {
      event.preventDefault();
      joinRoom(new FormData(dom.joinForm));
    });

    dom.messageForm.addEventListener("submit", (event) => {
      event.preventDefault();
      sendCurrentMessage();
    });

    dom.messageInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendCurrentMessage();
      }
    });

    dom.messageInput.addEventListener("input", updateComposer);

    document.querySelector("[data-spark-list]").addEventListener("click", (event) => {
      const button = event.target.closest("[data-spark]");
      if (!button) {
        return;
      }
      insertComposerText(`[${button.dataset.spark}] `);
    });

    dom.usePrompt.addEventListener("click", () => {
      insertComposerText(dom.strainPrompt.textContent);
    });

    dom.messageFeed.addEventListener("scroll", () => {
      if (dom.messageFeed.scrollTop < 24 && state.hasMoreHistory && !state.loadingOlder) {
        loadOlderMessages();
      }
    });
  }

  function restoreProfile() {
    if (!state.profile) {
      return;
    }
    dom.joinForm.elements.displayName.value = state.profile.displayName || "";
    dom.joinForm.elements.role.value = state.profile.role || "Guest";
    dom.joinForm.elements.status.value = state.profile.status || "Just browsing";
  }

  async function joinRoom(formData) {
    const displayName = cleanDisplayName(formData.get("displayName"));
    const role = safeOption(formData.get("role"), Object.keys(ROLES), "Guest");
    const status = safeOption(
      formData.get("status"),
      ["Just browsing", "Talking strains", "Grow help", "Industry chat", "Product talk", "Breeding nerd mode", "Smoke break"],
      "Just browsing"
    );

    if (displayName.length < 2) {
      setStateMessage("Display name needs at least two characters.", "warning");
      return;
    }

    state.profile = { displayName, role, status };
    state.joined = true;
    localStorage.setItem(PROFILE_KEY, JSON.stringify(state.profile));
    app.classList.add("is-joined");
    dom.messageInput.disabled = false;
    dom.sendButton.disabled = true;
    dom.messageInput.focus();
    addSystemMessage(`${displayName} joined ${currentChannel().name}.`);
    await touchPresence();
    startPresenceTimer();
    renderOnline();
    updateComposer();
  }

  async function switchRoom(room) {
    const channel = CHANNELS.find((item) => item.id === room) || CHANNELS[0];
    state.room = channel.id;
    state.messages = [];
    state.reactions = new Map();
    state.hasMoreHistory = true;
    dom.channelTitle.textContent = channel.name;
    dom.channelTopic.textContent = channel.topic;
    document.querySelectorAll("[data-room]").forEach((button) => {
      button.classList.toggle("is-active", button.dataset.room === channel.id);
    });
    setStateMessage("Loading room...");
    renderMessages();
    if (state.unsubscribe) {
      await state.unsubscribe();
    }
    try {
      const messages = await state.backend.loadMessages(channel.id, { limit: MESSAGE_LIMIT });
      state.messages = messages;
      state.hasMoreHistory = messages.length >= MESSAGE_LIMIT;
      await refreshReactions();
      renderMessages(true);
      await refreshCounts();
      await renderOnline();
      state.unsubscribe = await state.backend.subscribe(channel.id, receiveRealtimeMessage, updateConnection);
      if (state.joined) {
        addSystemMessage(`You moved to ${channel.name}.`);
        await touchPresence();
      }
      setStateMessage(state.messages.length ? "" : "Nobody has sparked this channel yet. Drop the first message and make the room smell interesting.");
    } catch (error) {
      updateConnection("error");
      setStateMessage(`Chat failed to load: ${error.message || "unknown error"}`, "error");
    }
  }

  async function sendCurrentMessage() {
    if (!state.joined || !state.profile) {
      setStateMessage("Join the room before sending.", "warning");
      return;
    }

    const raw = dom.messageInput.value;
    const message = cleanMessage(raw);

    try {
      guardMessage(message);
    } catch (error) {
      setStateMessage(error.message, "warning");
      return;
    }

    const commandHandled = await handleCommand(message);
    if (commandHandled) {
      dom.messageInput.value = "";
      updateComposer();
      return;
    }

    const remaining = SEND_COOLDOWN_MS - (Date.now() - state.lastSentAt);
    if (remaining > 0) {
      setStateMessage(`Easy on the throttle. Try again in ${Math.ceil(remaining / 1000)}s.`, "warning");
      return;
    }

    const payload = {
      room: state.room,
      display_name: state.profile.displayName,
      role: state.profile.role,
      status: state.profile.status,
      message,
      client_id: state.sessionId
    };

    dom.sendButton.disabled = true;
    try {
      const saved = await state.backend.sendMessage(payload);
      state.lastSentAt = Date.now();
      dom.messageInput.value = "";
      receiveRealtimeMessage(saved, true);
      await touchPresence();
      updateComposer();
      startCooldownTicker();
      setStateMessage("");
    } catch (error) {
      updateConnection("error");
      setStateMessage(`Message did not send: ${error.message || "unknown error"}`, "error");
      updateComposer();
    }
  }

  async function handleCommand(message) {
    const lower = message.toLowerCase();
    if (lower === "/help") {
      addSystemMessage("Commands: /topic shows the room topic, /me action posts an action, /clear clears this local view.");
      return true;
    }
    if (lower === "/topic") {
      addSystemMessage(`${currentChannel().name}: ${currentChannel().topic}`);
      return true;
    }
    if (lower === "/clear") {
      state.messages = [];
      renderMessages();
      addSystemMessage("Local view cleared. Reload or switch channels to fetch history again.");
      return true;
    }
    if (lower.startsWith("/me ")) {
      dom.messageInput.value = `* ${state.profile.displayName} ${message.slice(4).trim()}`;
      await sendCurrentMessage();
      return true;
    }
    return false;
  }

  function receiveRealtimeMessage(message, forceScroll = false) {
    if (!message || message.room !== state.room) {
      return;
    }
    if (state.messages.some((item) => item.id === message.id)) {
      return;
    }

    const shouldStick = forceScroll || isNearBottom();
    state.messages.push(message);
    state.messages = state.messages
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .slice(-160);
    renderMessages(shouldStick);
    refreshCounts();
    renderOnline();
    setStateMessage("");
  }

  function removeMessage(messageId) {
    state.messages = state.messages.filter((message) => message.id !== messageId);
    renderMessages();
  }

  async function loadOlderMessages() {
    const oldest = state.messages[0];
    if (!oldest) {
      return;
    }
    state.loadingOlder = true;
    const previousHeight = dom.messageFeed.scrollHeight;
    try {
      const older = await state.backend.loadMessages(state.room, { before: oldest.created_at, limit: OLDER_LIMIT });
      state.hasMoreHistory = older.length >= OLDER_LIMIT;
      const known = new Set(state.messages.map((message) => message.id));
      state.messages = [...older.filter((message) => !known.has(message.id)), ...state.messages].sort((a, b) => a.created_at.localeCompare(b.created_at));
      await refreshReactions();
      renderMessages();
      dom.messageFeed.scrollTop = dom.messageFeed.scrollHeight - previousHeight;
    } catch (error) {
      setStateMessage(`Older messages did not load: ${error.message || "unknown error"}`, "error");
    } finally {
      state.loadingOlder = false;
    }
  }

  function renderMessages(scrollToBottom = false) {
    const fragment = document.createDocumentFragment();
    state.messages.forEach((message) => {
      fragment.append(renderMessage(message));
    });
    dom.messageFeed.replaceChildren(fragment);
    updateMood();
    if (scrollToBottom) {
      dom.messageFeed.scrollTop = dom.messageFeed.scrollHeight;
    }
  }

  function renderMessage(message) {
    const isSystem = message.type === "system";
    const isSelf = message.client_id && message.client_id === state.sessionId;
    const item = document.createElement("article");
    item.className = `message${isSelf ? " is-self" : ""}${isSystem ? " is-system" : ""}`;
    item.dataset.messageId = message.id;

    if (!isSystem) {
      const avatar = document.createElement("span");
      avatar.className = "message-avatar";
      avatar.textContent = roleInitials(message.role, message.display_name);
      item.append(avatar);
    }

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";

    if (!isSystem) {
      const meta = document.createElement("div");
      meta.className = "message-meta";

      const name = document.createElement("span");
      name.className = "message-name";
      name.textContent = message.display_name || "Guest";

      const role = document.createElement("span");
      role.className = "role-badge";
      role.textContent = message.role || "Guest";

      const status = document.createElement("span");
      status.className = "status-badge";
      status.textContent = message.status || "Just browsing";

      const time = document.createElement("time");
      time.className = "message-time";
      time.dateTime = message.created_at;
      time.textContent = formatTime(message.created_at);

      meta.append(name, role, status, time);
      bubble.append(meta);
    }

    const body = document.createElement("div");
    body.className = "message-body";
    body.textContent = message.message;
    bubble.append(body);

    if (!isSystem) {
      bubble.append(renderReactionRow(message));
    }

    item.append(bubble);
    return item;
  }

  function renderReactionRow(message) {
    const row = document.createElement("div");
    row.className = "reaction-row";
    const reactions = state.reactions.get(message.id) || [];

    REACTIONS.forEach((emoji) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "reaction-button";
      button.setAttribute("aria-label", `React ${emoji}`);
      const count = reactions.filter((reaction) => reaction.emoji === emoji).length;
      const active = reactions.some((reaction) => reaction.emoji === emoji && reaction.client_id === state.sessionId);
      button.classList.toggle("is-active", active);
      button.textContent = count ? `${emoji} ${count}` : emoji;
      button.addEventListener("click", () => reactToMessage(message.id, emoji));
      row.append(button);
    });

    const report = document.createElement("button");
    report.type = "button";
    report.className = "report-button";
    report.textContent = "Report";
    report.addEventListener("click", () => reportMessage(message.id));
    row.append(report);

    return row;
  }

  async function reactToMessage(messageId, emoji) {
    try {
      await state.backend.addReaction(messageId, emoji, state.sessionId);
      await refreshReactions();
      renderMessages();
    } catch (error) {
      setStateMessage(`Reaction did not save: ${error.message || "unknown error"}`, "error");
    }
  }

  async function reportMessage(messageId) {
    if (!state.profile) {
      setStateMessage("Join first so the report has a display name.", "warning");
      return;
    }
    try {
      await state.backend.reportMessage(messageId, state.profile.displayName, state.room);
      addSystemMessage("Report queued for moderators.");
    } catch (error) {
      setStateMessage(`Report did not save: ${error.message || "unknown error"}`, "error");
    }
  }

  async function refreshReactions() {
    const messageIds = state.messages.map((message) => message.id).filter(Boolean);
    const rows = await state.backend.loadReactions(messageIds);
    const grouped = new Map();
    rows.forEach((row) => {
      if (!grouped.has(row.message_id)) {
        grouped.set(row.message_id, []);
      }
      grouped.get(row.message_id).push(row);
    });
    state.reactions = grouped;
  }

  async function refreshCounts() {
    await Promise.all(
      CHANNELS.map(async (channel) => {
        const count = await state.backend.countMessages(channel.id);
        const node = document.querySelector(`[data-channel-count="${channel.id}"]`);
        if (node) {
          node.textContent = String(count);
        }
      })
    );
  }

  async function renderOnline() {
    let people = [];
    try {
      people = await state.backend.loadPresence(state.room);
    } catch {
      people = derivePresenceFromMessages();
    }
    if (!people.length) {
      people = derivePresenceFromMessages();
    }

    if (!people.length) {
      const empty = document.createElement("p");
      empty.className = "join-note";
      empty.textContent = "Nobody recent yet.";
      dom.onlineList.replaceChildren(empty);
      return;
    }

    dom.onlineList.replaceChildren(
      ...people.slice(0, 14).map((person) => {
        const row = document.createElement("div");
        row.className = "online-person";
        const avatar = document.createElement("span");
        avatar.className = "message-avatar";
        avatar.textContent = roleInitials(person.role, person.display_name);
        const name = document.createElement("strong");
        name.textContent = person.display_name || "Guest";
        const detail = document.createElement("span");
        detail.textContent = `${person.role || "Guest"} - ${person.status || "Just browsing"}`;
        row.append(avatar, name, detail);
        return row;
      })
    );
  }

  function derivePresenceFromMessages() {
    const byName = new Map();
    state.messages.slice(-40).forEach((message) => {
      if (!message.display_name) {
        return;
      }
      byName.set(message.display_name, {
        display_name: message.display_name,
        role: message.role,
        status: message.status,
        last_seen: message.created_at,
        room: message.room
      });
    });
    if (state.joined && state.profile) {
      byName.set(state.profile.displayName, {
        display_name: state.profile.displayName,
        role: state.profile.role,
        status: state.profile.status,
        last_seen: new Date().toISOString(),
        room: state.room
      });
    }
    return Array.from(byName.values()).sort((a, b) => b.last_seen.localeCompare(a.last_seen));
  }

  async function touchPresence() {
    if (!state.joined || !state.profile) {
      return;
    }
    try {
      await state.backend.updatePresence(state.profile, state.room, state.sessionId);
    } catch {
      // Presence is helpful, not mission critical.
    }
  }

  function startPresenceTimer() {
    clearInterval(state.presenceTimer);
    state.presenceTimer = setInterval(async () => {
      await touchPresence();
      await renderOnline();
    }, 30 * 1000);
  }

  function updateConnection(status) {
    const text = String(status || "").toUpperCase();
    dom.connectionDot.classList.remove("is-online", "is-warning", "is-offline");

    if (text === "SUBSCRIBED") {
      dom.connectionDot.classList.add("is-online");
      dom.connectionLabel.textContent = "Connected";
      return;
    }

    if (text === "LOCAL_DEMO" || text === "BOOTED") {
      dom.connectionDot.classList.add("is-warning");
      dom.connectionLabel.textContent = "Demo room";
      return;
    }

    if (text.includes("ERROR") || text.includes("TIMED") || text.includes("CLOSED")) {
      dom.connectionDot.classList.add("is-offline");
      dom.connectionLabel.textContent = "Offline or reconnecting";
      return;
    }

    dom.connectionDot.classList.add("is-warning");
    dom.connectionLabel.textContent = "Reconnecting...";
  }

  function setStateMessage(message, type = "info") {
    dom.chatState.textContent = message;
    dom.chatState.classList.toggle("is-hidden", !message);
    dom.chatState.dataset.state = type;
  }

  function addSystemMessage(message) {
    state.messages.push({
      id: `system-${randomId()}`,
      type: "system",
      room: state.room,
      message,
      created_at: new Date().toISOString()
    });
    renderMessages(true);
  }

  function updateComposer() {
    const message = cleanMessage(dom.messageInput.value);
    const canSend = state.joined && message.length > 0 && Date.now() - state.lastSentAt >= SEND_COOLDOWN_MS;
    dom.sendButton.disabled = !canSend;
  }

  function startCooldownTicker() {
    const timer = setInterval(() => {
      const remaining = SEND_COOLDOWN_MS - (Date.now() - state.lastSentAt);
      if (remaining <= 0) {
        dom.cooldownLabel.textContent = "";
        clearInterval(timer);
        updateComposer();
        return;
      }
      dom.cooldownLabel.textContent = `${Math.ceil(remaining / 1000)}s`;
      updateComposer();
    }, 250);
  }

  function insertComposerText(text) {
    if (!state.joined) {
      setStateMessage("Join the room first, then bring that topic in.", "warning");
      return;
    }
    const existing = dom.messageInput.value.trim();
    dom.messageInput.value = existing ? `${existing}\n${text}` : text;
    dom.messageInput.focus();
    updateComposer();
  }

  function rotatePrompt() {
    const prompt = PROMPTS[state.promptIndex % PROMPTS.length];
    state.promptIndex += 1;
    dom.strainName.textContent = prompt.name;
    dom.strainPrompt.textContent = prompt.prompt;
  }

  function updateMood() {
    const recentCutoff = Date.now() - 5 * 60 * 1000;
    const recentCount = state.messages.filter((message) => message.type !== "system" && Date.parse(message.created_at) > recentCutoff).length;
    if (recentCount >= 28) {
      dom.moodLabel.textContent = "Channel is blazing";
    } else if (recentCount >= 16) {
      dom.moodLabel.textContent = "Terp storm";
    } else if (recentCount >= 8) {
      dom.moodLabel.textContent = "Full smoke circle";
    } else if (recentCount >= 3) {
      dom.moodLabel.textContent = "Light chatter";
    } else {
      dom.moodLabel.textContent = "Quiet grow tent";
    }
  }

  function currentChannel() {
    return CHANNELS.find((channel) => channel.id === state.room) || CHANNELS[0];
  }

  function isNearBottom() {
    return dom.messageFeed.scrollHeight - dom.messageFeed.scrollTop - dom.messageFeed.clientHeight < 100;
  }

  function guardMessage(message) {
    if (!message) {
      throw new Error("Empty messages do not make good smoke.");
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      throw new Error(`Keep it under ${MAX_MESSAGE_LENGTH} characters.`);
    }

    const lower = message.toLowerCase();
    const blockedPatterns = [
      /\b(buy|sell|ship|mail|source|sourcing)\s+(weed|cannabis|flower|hash|edibles|shrooms|pills)\b/,
      /\b(telegram|whatsapp|cashapp|zelle)\b.*\b(plug|menu|ship|delivery)\b/,
      /\b(guaranteed|guarantees)\s+(cure|treatment|heal|heals)\b/,
      /\bunder\s*21\b.*\b(buy|sell|smoke|consume)\b/
    ];

    if (blockedPatterns.some((pattern) => pattern.test(lower))) {
      throw new Error("That looks like sales, sourcing, spam, or a medical guarantee. Please rephrase.");
    }

    const linkCount = (message.match(/https?:\/\//g) || []).length;
    if (linkCount > 1) {
      throw new Error("One link at a time. Keep the room readable.");
    }
  }

  function cleanDisplayName(value) {
    return String(value || "")
      .replace(/[<>]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_NAME_LENGTH);
  }

  function cleanMessage(value) {
    return String(value || "")
      .replace(/\r/g, "")
      .trim()
      .slice(0, MAX_MESSAGE_LENGTH);
  }

  function safeOption(value, allowed, fallback) {
    const text = String(value || "");
    return allowed.includes(text) ? text : fallback;
  }

  function roleInitials(role, name) {
    if (ROLES[role]) {
      return ROLES[role];
    }
    const clean = String(name || "GT").replace(/[^a-z0-9]/gi, "");
    return clean.slice(0, 2).toUpperCase() || "GT";
  }

  function formatTime(dateValue) {
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function randomId() {
    if (crypto?.randomUUID) {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function getSessionId() {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) {
      return existing;
    }
    const next = randomId();
    localStorage.setItem(SESSION_KEY, next);
    return next;
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
})();
