/* ==========================================
   VOICELEARN - APP.JS
   ========================================== */
/* BACKEND CONNECTION */

const API_BASE_URL = (
  window.VOICELEARN_API_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");
/* 1. HTML ELEMENTS */

const homeScreen = document.getElementById("home-screen");
const chatScreen = document.getElementById("text-chat-screen");
const recordScreen = document.getElementById("record-screen");
const quizScreen = document.getElementById("quiz-screen");
const myQuizzesScreen = document.getElementById("my-quizzes-screen");
const teacherDashboardScreen = document.getElementById("teacher-dashboard-screen");
const studentClassesScreen = document.getElementById("student-classes-screen");
const transcriptsScreen = document.getElementById("transcripts-screen");
const transcriptsList = document.getElementById("transcripts-list");
const refreshTranscriptsBtn = document.getElementById("refresh-transcripts");
const roleScreen = document.getElementById("role-screen");
const roleMessage = document.getElementById("role-message");

const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const chatMessages = document.getElementById("chat-messages");
let isChatRequestPending = false;
let activeChatAbortController = null;
let restartListeningAfterInterrupt = false;

const voiceChatStatus = document.getElementById("voice-chat-status");
const startVoiceChatBtn = document.getElementById("start-voice-chat");
const stopVoiceChatBtn = document.getElementById("stop-voice-chat");

const startRecordingBtn = document.getElementById("start-recording");
const stopRecordingBtn = document.getElementById("stop-recording");
const recordStatus = document.getElementById("record-status");
const recordTimer = document.getElementById("record-timer");
const recordOrb = document.getElementById("record-orb");
const recordingsList = document.getElementById("recordings-list");
const refreshRecordingsBtn = document.getElementById("refresh-recordings");


/* 2. PAGE NAVIGATION */

const pageNames = {
  home: "Your magical portals",
  record: "Record lesson",
  "lumi-chat": "Chat with Lumi",
  "text-chat": "Chat with Lumi",
  "voice-chat": "Chat with Lumi",
  transcripts: "Transcripts",
  quizzes: "Quizzes",
  progress: "My progress",
  "student-classes": "My classes",
  "teacher-dashboard": "Teacher dashboard",
  "my-quizzes": "My Quizzes"
};

function navigateToPage(page) {

  if (!document.body.classList.contains("role-selected")) {
    return;
  }

  if (!pageNames[page]) return;

  document.querySelectorAll(".nav-item").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  if (homeScreen) homeScreen.hidden = true;
  if (chatScreen) chatScreen.hidden = true;
  if (recordScreen) recordScreen.hidden = true;
  if (quizScreen) quizScreen.hidden = true;
  if (myQuizzesScreen) myQuizzesScreen.hidden = true;
  if (teacherDashboardScreen) teacherDashboardScreen.hidden = true;
  if (transcriptsScreen) transcriptsScreen.hidden = true;
  if (studentClassesScreen) studentClassesScreen.hidden = true;
  if (page === "home") {

    if (homeScreen) {
      homeScreen.hidden = false;
      homeScreen.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });
    }

    return;
  }

  if (page === "lumi-chat" || page === "text-chat" || page === "voice-chat") {
    if (chatScreen) chatScreen.hidden = false;
    return;
  }

  if (page === "record") {
    if (recordScreen) recordScreen.hidden = false;
    loadRecordings();
    return;
  }

  if (page === "quizzes") {
  if (quizScreen) quizScreen.hidden = false;
  return;
}

if (page === "my-quizzes") {
  if (myQuizzesScreen) myQuizzesScreen.hidden = false;
  loadAvailableQuizzes();
  return;
}

if (page === "student-classes") {
  if (studentClassesScreen) studentClassesScreen.hidden = false;
  loadStudentClasses();
  return;
}


if (page === "transcripts") {
  if (transcriptsScreen) transcriptsScreen.hidden = false;
  loadTranscripts();
  return;
}



    if (homeScreen) homeScreen.hidden = false;

  alert(`${pageNames[page]} is part of the next VoiceLearn build stage.`);
}


/* 3. NAVIGATION BUTTONS */

document.getElementById("chat-home")?.addEventListener("click", () => {
  navigateToPage("home");
});

document.getElementById("voice-chat-home")?.addEventListener("click", () => {
  navigateToPage("home");
});

document.getElementById("record-home")?.addEventListener("click", () => {
  navigateToPage("home");
});
document.getElementById("quiz-home")?.addEventListener("click", () => navigateToPage("home"));
document.getElementById("my-quizzes-home")?.addEventListener("click", () => {
  navigateToPage("home");
});
document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    navigateToPage(button.dataset.page);
  });
});
document.getElementById("teacher-dashboard-home")?.addEventListener("click", () => {
  navigateToPage("home");
});

document.getElementById("student-classes-home")?.addEventListener("click", () => {
  navigateToPage("home");
});


3
/* 4. BACKEND STATUS */

async function checkBackend() {

  const status = document.getElementById("backend-status");

  if (!status) return;

  try {

    const response = await fetch(`${API_BASE_URL}/api/health`);

    if (!response.ok) {
      throw new Error("Backend response failed");
    }

    const data = await response.json();

    status.textContent = `? ${data.app} is online!`;
    status.style.color = "#A9F2C5";

  } catch (error) {

    status.textContent = "?? Backend offline   check Python";
    status.style.color = "#FF9CCF";

  }
}

checkBackend();


/* ==========================================
   5. LUMI AI TEXT CHAT
   ========================================== */

/* CHAT STORAGE */

const CHAT_STORAGE_KEY = "voicelearn_chats_v1";
const ACTIVE_CHAT_KEY = "voicelearn_active_chat_v1";

const initialChatMarkup = chatMessages
  ? chatMessages.innerHTML
  : "";

function makeChatId() {

  return (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : `chat-${Date.now()}-${Math.random().toString(16).slice(2)}`;

}

function makeConversation() {

  return {
    id: makeChatId(),
    title: "New conversation",
    messages: [],
    updatedAt: Date.now()
  };

}

function loadSavedChats() {

  try {

    const saved = JSON.parse(
      localStorage.getItem(CHAT_STORAGE_KEY) || "[]"
    );

    if (!Array.isArray(saved)) return [];

    return saved.filter(chat =>
      chat &&
      typeof chat.id === "string" &&
      Array.isArray(chat.messages)
    );

  } catch (error) {

    console.warn("Could not read saved chats:", error);
    return [];

  }

}

let conversations = loadSavedChats();

let activeConversationId = null;

try {

  activeConversationId = localStorage.getItem(ACTIVE_CHAT_KEY);

} catch (error) {

  console.warn("Could not read active chat:", error);

}

if (!conversations.length) {
  conversations = [makeConversation()];
}

if (!conversations.some(chat => chat.id === activeConversationId)) {
  activeConversationId = conversations[0].id;
}

function getActiveConversation() {

  return conversations.find(chat =>
    chat.id === activeConversationId
  ) || conversations[0];

}

let conversationHistory = getActiveConversation().messages;


/* SAVE CONVERSATIONS */

function saveConversations() {

  try {

    localStorage.setItem(
      CHAT_STORAGE_KEY,
      JSON.stringify(conversations)
    );

    localStorage.setItem(
      ACTIVE_CHAT_KEY,
      activeConversationId
    );

  } catch (error) {

    console.warn("Could not save chats:", error);

  }

}


/* DISPLAY CHAT MESSAGES */

function renderChatMessages() {

  if (!chatMessages) return;

  const chat = getActiveConversation();

  chatMessages.replaceChildren();

  if (!chat.messages.length) {

    chatMessages.innerHTML = initialChatMarkup;
    return;

  }

  chat.messages.forEach(message => {

    const bubble = document.createElement("div");

    bubble.className =
      `chat-bubble ${message.role === "user" ? "user" : "ai"}`;

    bubble.textContent = message.content;

    chatMessages.appendChild(bubble);

  });

  chatMessages.scrollTop = chatMessages.scrollHeight;

}


/* DISPLAY CHAT HISTORY */

function renderChatList() {

  const list = document.getElementById("voicelearn-chat-list");

  if (!list) return;

  list.replaceChildren();

  [...conversations]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .forEach(chat => {

      const item = document.createElement("button");

      item.type = "button";
      item.className = "vl-chat-history-item";

      item.classList.toggle(
        "active",
        chat.id === activeConversationId
      );

      item.textContent = chat.title || "New conversation";
      item.title = chat.title || "New conversation";

      item.addEventListener("click", () => {

        activeConversationId = chat.id;
        conversationHistory = chat.messages;

        saveConversations();
        renderChatList();
        renderChatMessages();

        navigateToPage("text-chat");

      });

      list.appendChild(item);

    });

}


/* CREATE NEW CHAT */

function startNewChat() {

  const chat = makeConversation();

  conversations.unshift(chat);

  activeConversationId = chat.id;
  conversationHistory = chat.messages;

  saveConversations();
  renderChatList();
  renderChatMessages();

  navigateToPage("text-chat");

  chatInput?.focus();

}


/* ==========================================
   6. SIDEBAR TOOLS
   ========================================== */

function addChatSidebarTools() {

  const sidebar = document.querySelector(".sidebar");

  if (!sidebar || document.getElementById("voicelearn-chat-tools")) {
    return;
  }

  const style = document.createElement("style");

  style.textContent = `

    .sidebar {
      overflow-y: auto;
      overflow-x: hidden;
    }

    .vl-chat-tools {
      margin: 14px 4px;
      padding: 12px 8px 8px;
      border-top: 1px solid rgba(130,130,150,.18);
      display: flex;
      flex-direction: column;
      flex: 0 0 auto;
      min-height: 0;
    }

    .vl-chat-panel-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      margin-bottom: 8px;
    }

    .vl-chat-panel-heading {
      font-weight: 800;
      min-width: 0;
    }

    .vl-chat-panel-toggle {
      border: 0;
      border-radius: 8px;
      padding: 5px 9px;
      background: rgba(145,120,210,.18);
      color: inherit;
      cursor: pointer;
    }

    .vl-chat-tools button {
      font: inherit;
      cursor: pointer;
    }

    .vl-new-chat {
      width: 100%;
      padding: 10px 12px;
      border: 0;
      border-radius: 12px;
      background: #eee8ff;
      color: #49347c;
      font-weight: 800;
      text-align: left;
    }

    .vl-chat-list {
      display: grid;
      gap: 5px;
      margin-top: 9px;
      min-height: 0;
      max-height: min(30vh, 260px);
      overflow-y: auto;
      overscroll-behavior: contain;
      padding-right: 4px;
    }

    .vl-chat-history-item {
      width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding: 9px 10px;
      border: 0;
      border-radius: 9px;
      background: transparent;
      color: inherit;
      text-align: left;
    }

    .vl-chat-history-item:hover,
    .vl-chat-history-item.active {
      background: rgba(145,120,210,.14);
    }

    .vl-chat-tools.vl-history-collapsed .vl-chat-panel-heading,
    .vl-chat-tools.vl-history-collapsed .vl-new-chat,
    .vl-chat-tools.vl-history-collapsed .vl-chat-list {
      display: none;
    }

    .vl-sidebar-toggle {
      margin: 8px 12px;
      padding: 8px 10px;
      border: 0;
      border-radius: 9px;
      background: transparent;
      cursor: pointer;
      color: inherit;
      white-space: nowrap;
    }

    .sidebar.vl-collapsed {
      width: 78px !important;
      padding-inline: 10px !important;
    }

    body.vl-sidebar-collapsed .main-content {
      margin-left: 78px !important;
    }

    .sidebar.vl-collapsed .vl-chat-tools,
    .sidebar.vl-collapsed .sidebar-label,
    .sidebar.vl-collapsed .sidebar-bottom,
    .sidebar.vl-collapsed .vl-brand-label,
    .sidebar.vl-collapsed .nav-item .vl-nav-label {
      display: none !important;
    }

    .sidebar.vl-collapsed .brand {
      justify-content: center;
    }

    .sidebar.vl-collapsed .nav-item {
      justify-content: center;
      padding-inline: 8px;
      gap: 0;
    }

    .sidebar.vl-collapsed .vl-sidebar-toggle {
      align-self: center;
      margin-inline: 0;
      font-size: 0;
      width: 42px;
      height: 40px;
      padding: 0;
    }

    .sidebar.vl-collapsed .vl-sidebar-toggle::first-letter {
      font-size: 18px;
    }

    @media (max-width: 760px) {

      .sidebar.vl-collapsed {
        width: 100% !important;
      }

      body.vl-sidebar-collapsed .main-content {
        margin-left: 0 !important;
      }

      .vl-chat-list {
        max-height: 180px;
      }

    }

    .vl-image-tools {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      padding: 0 0 8px;
      flex: 1 0 100%;
      order: -1;
    }

    .vl-image-button {
      border: 1px solid #8066b5;
      border-radius: 10px;
      background: transparent;
      color: inherit;
      padding: 7px 11px;
      cursor: pointer;
    }

    .vl-image-preview {
      max-width: 110px;
      max-height: 76px;
      border-radius: 8px;
      object-fit: contain;
    }

    .vl-image-remove {
      border: 0;
      background: transparent;
      color: inherit;
      cursor: pointer;
    }

    .vl-image-note {
      font-size: 12px;
      opacity: .8;
    }

  `;

  document.head.appendChild(style);


  /* WRAP SIDEBAR LABELS */

  function wrapSidebarText(element, className) {

    [...element.childNodes].forEach(node => {

      if (
        node.nodeType === Node.TEXT_NODE &&
        node.textContent.trim()
      ) {

        const label = document.createElement("span");

        label.className = className;
        label.textContent = node.textContent.trim();

        element.replaceChild(label, node);

      } else if (
        node.nodeType === Node.ELEMENT_NODE &&
        node.tagName.toLowerCase() !== "svg" &&
        !/icon|emoji|symbol/i.test(
          typeof node.className === "string" ? node.className : ""
        )
      ) {

        wrapSidebarText(node, className);

      }

    });

  }

  sidebar.querySelectorAll(".nav-item").forEach(button => {
    wrapSidebarText(button, "vl-nav-label");
  });

  const brand = sidebar.querySelector(".brand");

  if (brand) {
    wrapSidebarText(brand, "vl-brand-label");
  }


  /* SIDEBAR COLLAPSE */

  const toggle = document.createElement("button");

  toggle.type = "button";
  toggle.className = "vl-sidebar-toggle";
  toggle.textContent = "?  Collapse sidebar";
  toggle.setAttribute("aria-label", "Collapse sidebar");

  toggle.addEventListener("click", () => {

    const collapsed = sidebar.classList.toggle("vl-collapsed");

    document.body.classList.toggle(
      "vl-sidebar-collapsed",
      collapsed
    );

    toggle.textContent = collapsed
      ? "?"
      : "?  Collapse sidebar";

    toggle.setAttribute(
      "aria-label",
      collapsed ? "Expand sidebar" : "Collapse sidebar"
    );

  });

  const brandElement = sidebar.querySelector(".brand");

  if (brandElement) {
    brandElement.insertAdjacentElement("afterend", toggle);
  } else {
    sidebar.prepend(toggle);
  }


  /* CHAT PANEL */

  const panel = document.createElement("section");

  panel.id = "voicelearn-chat-tools";
  panel.className = "vl-chat-tools";

  const panelHeader = document.createElement("div");
  panelHeader.className = "vl-chat-panel-header";

  const heading = document.createElement("div");
  heading.className = "vl-chat-panel-heading";
  heading.textContent = "Your chats";

  const historyToggle = document.createElement("button");

  historyToggle.type = "button";
  historyToggle.className = "vl-chat-panel-toggle";
  historyToggle.textContent = "^";

  historyToggle.setAttribute("aria-label", "Collapse chat history");
  historyToggle.setAttribute("aria-expanded", "true");

  historyToggle.addEventListener("click", () => {

    const collapsed = panel.classList.toggle("vl-history-collapsed");

    historyToggle.textContent = collapsed ? "?" : "^";

    historyToggle.setAttribute(
      "aria-label",
      collapsed ? "Expand chat history" : "Collapse chat history"
    );

    historyToggle.setAttribute(
      "aria-expanded",
      String(!collapsed)
    );

  });

  const newButton = document.createElement("button");

  newButton.type = "button";
  newButton.className = "vl-new-chat";
  newButton.textContent = "+ New chat";

  newButton.addEventListener("click", startNewChat);

  const list = document.createElement("div");

  list.id = "voicelearn-chat-list";
  list.className = "vl-chat-list";

  panelHeader.append(heading, historyToggle);
  panel.append(panelHeader, newButton, list);

  const bottom = sidebar.querySelector(".sidebar-bottom");

  if (bottom) {
    sidebar.insertBefore(panel, bottom);
  } else {
    sidebar.appendChild(panel);
  }

}


/* INITIALIZE CHAT SIDEBAR */

addChatSidebarTools();
renderChatList();
renderChatMessages();
saveConversations();


/* ==========================================
   7. IMAGE ATTACHMENTS
   ========================================== */

let selectedChatImage = null;
let selectedChatImageName = "";
let selectedChatImagePreviewUrl = "";

function clearSelectedImage() {

  selectedChatImage = null;
  selectedChatImageName = "";
  selectedChatImagePreviewUrl = "";

  const file = document.querySelector(
    "#vl-image-tools input[type=file]"
  );

  if (file) file.value = "";

  const preview = document.querySelector(
    "#vl-image-tools img"
  );

  if (preview) {
    preview.removeAttribute("src");
    preview.hidden = true;
  }

  const note = document.querySelector(
    "#vl-image-tools .vl-image-note"
  );

  if (note) note.textContent = "";

  const remove = document.querySelector(
    "#vl-image-tools .vl-image-remove"
  );

  if (remove) remove.hidden = true;

}


function addImageAttachmentControl() {

  if (!chatForm || document.getElementById("vl-image-tools")) {
    return;
  }

  const tools = document.createElement("div");

  tools.id = "vl-image-tools";
  tools.className = "vl-image-tools";

  const choose = document.createElement("button");

  choose.type = "button";
  choose.className = "vl-image-button";
  choose.textContent = "+ Add picture";

  const file = document.createElement("input");

  file.type = "file";
  file.accept = "image/png,image/jpeg,image/webp,image/gif";
  file.hidden = true;

  const preview = document.createElement("img");

  preview.className = "vl-image-preview";
  preview.hidden = true;
  preview.alt = "Selected picture preview";

  const note = document.createElement("span");
  note.className = "vl-image-note";

  const remove = document.createElement("button");

  remove.type = "button";
  remove.className = "vl-image-remove";
  remove.textContent = "Remove";
  remove.hidden = true;

  choose.addEventListener("click", () => file.click());

  file.addEventListener("change", () => {

    const picked = file.files && file.files[0];

    if (!picked) return;

    if (!picked.type.startsWith("image/")) {
      note.textContent = "Please choose an image file.";
      file.value = "";
      return;
    }

    if (picked.size > 8 * 1024 * 1024) {
      note.textContent = "Choose an image smaller than 8 MB.";
      file.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {

      selectedChatImage = String(reader.result).split(",")[1] || null;

      selectedChatImageName = picked.name;
      selectedChatImagePreviewUrl = String(reader.result);

      preview.src = selectedChatImagePreviewUrl;
      preview.hidden = false;

      remove.hidden = false;
      note.textContent = picked.name;

    };

    reader.onerror = () => {
      note.textContent = "Couldn't read that image. Try another one.";
    };

    reader.readAsDataURL(picked);

  });

  remove.addEventListener("click", clearSelectedImage);

  tools.append(choose, file, preview, note, remove);

  chatForm.style.flexWrap = "wrap";
  chatForm.insertBefore(tools, chatForm.firstChild);

}

addImageAttachmentControl();


/* ==========================================
   8. LUMI RESPONSE FORMATTING
   ========================================== */

function cleanLumiFormatting(value) {

  return String(value || "")
    .replace(/\\\*/g, "")
    .replace(/(^|\n)(\s*\d+\.)\s*\*+/g, "$1$2 ")
    .replace(/\*([^*\n]+)\*/g, "$1")
    .replace(/\*/g, "")
    .replace(/\\([*_#])/g, "$1")
    .replace(/[ \t]+\n/g, "\n");

}


/* ==========================================
   9. SEND MESSAGE TO LUMI
   ========================================== */

if (chatForm && chatInput && chatMessages) {

  chatForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const message = chatInput.value.trim();

    if (!message && !selectedChatImage) return;

    const promptMessage = message ||
      "Please explain this picture clearly.";

    const imageForThisMessage = selectedChatImage;
    const imageNameForThisMessage = selectedChatImageName;
    const imagePreviewForThisMessage = selectedChatImagePreviewUrl;

    const chatForThisReply = getActiveConversation();

    const historyForRequest = chatForThisReply.messages.slice();

    /* USER MESSAGE */

    const userBubble = document.createElement("div");

    userBubble.className = "chat-bubble user";

    userBubble.textContent = imageForThisMessage
      ? `${promptMessage}\n[Picture: ${imageNameForThisMessage}]`
      : promptMessage;

    if (imageForThisMessage && imagePreviewForThisMessage) {

      const attachedPreview = document.createElement("img");

      attachedPreview.src = imagePreviewForThisMessage;
      attachedPreview.alt = "Picture sent to Lumi";

      attachedPreview.style.cssText =
        "display:block;max-width:220px;max-height:180px;object-fit:contain;border-radius:10px;margin-top:8px;";

      userBubble.appendChild(attachedPreview);

    }

    chatMessages.appendChild(userBubble);

    chatInput.value = "";


    /* LOADING BUBBLE */

    const loadingBubble = document.createElement("div");

    loadingBubble.className = "chat-bubble ai";
    loadingBubble.textContent = "? Lumi is thinking...";

    chatMessages.appendChild(loadingBubble);

    chatMessages.scrollTop = chatMessages.scrollHeight;


    /* DISABLE INPUT */

    const sendButton = chatForm.querySelector(
      'button[type="submit"]'
    );

    if (sendButton) sendButton.disabled = true;

    chatInput.disabled = true;
    isChatRequestPending = true;
    if (voiceChatStatus) voiceChatStatus.textContent = "Lumi is thinking...";


    activeChatAbortController = new AbortController();

    try {

      /* SEND REQUEST */

      const response = await fetch(
        `${API_BASE_URL}/api/chat`,
        {
          method: "POST",

          signal: activeChatAbortController.signal,

          headers: {
            "Content-Type": "application/json"
          },

          body: JSON.stringify({

            message: promptMessage,
            history: historyForRequest,
            image: imageForThisMessage,
            image_name: imageNameForThisMessage

          })

        }
      );


      if (!response.ok) {

        let errorMessage = "Something went wrong.";

        try {
          const errorData = await response.json();
          errorMessage = errorData.detail || errorMessage;
        } catch {}

        throw new Error(errorMessage);

      }


      /* READ STREAM */

      if (!response.body) {

        throw new Error(
          "The server did not send a chat stream. Check your Python backend."
        );

      }

loadingBubble.textContent = "";

const reader = response.body.getReader();
const decoder = new TextDecoder();

let fullReply = "";
let speechBuffer = "";
let lastSpeechUtterance = null;
let speechStreamFinished = false;


function queueSpeech(text) {
  const spokenText = cleanLumiFormatting(text).trim();

  if (!spokenText || !("speechSynthesis" in window)) return;

  const voices = window.speechSynthesis.getVoices();

  // Prefer the Egyptian Arabic natural voice.
  const arabicVoice =
    voices.find(v =>
      v.lang.toLowerCase() === "ar-eg" &&
      v.name.includes("سلمى")
    ) ||
    voices.find(v => v.lang.toLowerCase() === "ar-eg");

  // Prefer a natural English voice.
  const englishVoice =
    voices.find(v =>
      /Microsoft Ava Online \(Natural\)/i.test(v.name)
    ) ||
    voices.find(v =>
      /Microsoft Emma Online \(Natural\)/i.test(v.name)
    ) ||
    voices.find(v => v.lang.toLowerCase() === "en-us") ||
    voices.find(v => v.lang.toLowerCase().startsWith("en"));

  // Split mixed Arabic-English text into language segments.
  const tokens = spokenText.match(
    /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+|[A-Za-z]+(?:['’-][A-Za-z]+)*|\d+|[^\s]|\s+/gu
  ) || [];

  const segments = [];

  for (const token of tokens) {
    if (/^\s+$/u.test(token)) {
      if (segments.length) {
        segments[segments.length - 1].text += token;
      }
      continue;
    }

    let language;

    if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u.test(token)) {
      language = "ar";
    } else if (/[A-Za-z]/.test(token)) {
      language = "en";
    } else {
      language = segments[segments.length - 1]?.language || "en";
    }

    const lastSegment = segments[segments.length - 1];

    if (lastSegment && lastSegment.language === language) {
      lastSegment.text += token;
    } else {
      segments.push({ language, text: token });
    }
  }

  // Queue each segment using its matching voice.
  for (const segment of segments) {
    const utterance = new SpeechSynthesisUtterance(
      segment.text.trim()
    );

    if (!utterance.text) continue;

    utterance.lang =
      segment.language === "ar" ? "ar-EG" : "en-US";

    utterance.voice =
  segment.language === "ar" ? arabicVoice : englishVoice;

utterance.onend = () => {
  if (
    speechStreamFinished &&
    !window.speechSynthesis.speaking &&
    !window.speechSynthesis.pending
  ) {
    if (voiceChatStatus) {
      voiceChatStatus.textContent = "Lumi has finished speaking.";
    }
  }
};

window.speechSynthesis.speak(utterance);
    lastSpeechUtterance = utterance;
  }
}

while (true) {
  const { value, done } = await reader.read();

  if (done) break;

  const chunk = decoder.decode(value, { stream: true });

  fullReply += chunk;
  speechBuffer += chunk;

  loadingBubble.textContent = fullReply;
  chatMessages.scrollTop = chatMessages.scrollHeight;

  const sentences =
  speechBuffer.match(/[^.!???]+[.!???]+(?:\s+|$)/g) || [];

  if (sentences.length) {
    const readyToSpeak = sentences.join("");
    queueSpeech(readyToSpeak);
    speechBuffer = speechBuffer.slice(readyToSpeak.length);
  }
}

const remainingText = decoder.decode();

fullReply += remainingText;
speechBuffer += remainingText;

speechStreamFinished = true;

fullReply = cleanLumiFormatting(fullReply);
loadingBubble.textContent = fullReply;

if (lastSpeechUtterance) {
  lastSpeechUtterance.onend = () => {
    if (voiceChatStatus) {
      voiceChatStatus.textContent = "Lumi has finished speaking.";
    }
  };
}

if (voiceChatStatus && lastSpeechUtterance) {
  voiceChatStatus.textContent = "Lumi is speaking...";
}


      /* SAVE CONVERSATION */

      const savedUserText = imageForThisMessage
        ? `${promptMessage}\n[Picture attached: ${imageNameForThisMessage}]`
        : promptMessage;

      chatForThisReply.messages.push(
        {
          role: "user",
          content: savedUserText
        },
        {
          role: "assistant",
          content: fullReply
        }
      );

      if (chatForThisReply.title === "New conversation") {

        const titleSource = message ||
          `Picture: ${imageNameForThisMessage}`;

        chatForThisReply.title =
          titleSource.length > 34
            ? `${titleSource.slice(0, 34)} `
            : titleSource;

      }

      chatForThisReply.updatedAt = Date.now();

      conversationHistory = getActiveConversation().messages;

      saveConversations();
      renderChatList();

      if (imageForThisMessage) {
        clearSelectedImage();
      }


    } catch (error) {

      if (error.name === "AbortError") {
        loadingBubble.remove();
      } else {
        loadingBubble.textContent =
          `Lumi couldn't respond: ${error.message}`;

        console.error("Lumi chat error:", error);
      }

       } finally {
      const shouldRestartListening = restartListeningAfterInterrupt;
      restartListeningAfterInterrupt = false;

      activeChatAbortController = null;
      chatInput.disabled = false;
      isChatRequestPending = false;

      if (voiceChatStatus) {
  voiceChatStatus.textContent =
    window.speechSynthesis?.speaking || window.speechSynthesis?.pending
      ? "Lumi is speaking..."
      : "Ready when you are. Type or use the microphone.";
}

      if (sendButton) {
        sendButton.disabled = false;
      }

      chatInput.focus();
      chatMessages.scrollTop = chatMessages.scrollHeight;

      if (shouldRestartListening && voiceRecognition) {
        try {
          voiceRecognition.lang = voiceChatLanguage?.value || "ar-EG";
          voiceRecognition.start();
        } catch (error) {
          console.error("Could not restart microphone:", error);
        }
      }
    }
  });
}

/* SHARED LUMI CHAT   SPEECH RECOGNITION */

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const voiceChatLanguage = document.getElementById("voice-chat-language");
let voiceRecognition = null;

if (!SpeechRecognition) {
  if (voiceChatStatus) {
    voiceChatStatus.textContent = "Voice input is not supported in this browser. Try Chrome.";
  }
  if (startVoiceChatBtn) startVoiceChatBtn.disabled = true;
} else {
  voiceRecognition = new SpeechRecognition();
  voiceRecognition.lang = voiceChatLanguage?.value || "ar-EG";
  voiceRecognition.continuous = false;
  voiceRecognition.interimResults = false;

  voiceRecognition.onstart = () => {
    if (voiceChatStatus) voiceChatStatus.textContent = "Listening... Speak now.";
    if (startVoiceChatBtn) startVoiceChatBtn.disabled = true;
    if (stopVoiceChatBtn) stopVoiceChatBtn.disabled = false;
  };

  voiceRecognition.onresult = (event) => {
    const spokenText = event.results?.[0]?.[0]?.transcript?.trim();
    if (!spokenText || !chatInput || !chatForm) return;
    chatInput.value = spokenText;
    if (voiceChatStatus) voiceChatStatus.textContent = "Sending your message to Lumi...";
    chatForm.requestSubmit();
  };

  voiceRecognition.onerror = (event) => {
    console.error("Voice recognition error:", event.error);
    if (voiceChatStatus) {
      voiceChatStatus.textContent = event.error === "not-allowed"
        ? "Microphone permission was denied. Please allow microphone access."
        : "I couldn't hear that clearly. Please try again.";
    }
  };

  voiceRecognition.onend = () => {
  if (startVoiceChatBtn) {
    startVoiceChatBtn.disabled = false;
  }

  if (!isChatRequestPending && voiceChatStatus && !window.speechSynthesis?.speaking) {
    voiceChatStatus.textContent = "Ready when you are. Type or use the microphone.";
  }
};

startVoiceChatBtn?.addEventListener("click", () => {
  if (!voiceRecognition) return;

  // Interrupt Lumi while she is generating a response.
  if (isChatRequestPending) {
    restartListeningAfterInterrupt = true;

    window.speechSynthesis?.cancel();
    activeChatAbortController?.abort();

    if (voiceChatStatus) {
      voiceChatStatus.textContent = "Interrupting Lumi...";
    }

    return;
  }

  // Stop Lumi speaking before opening the microphone.
  window.speechSynthesis?.cancel();

  try {
    voiceRecognition.lang = voiceChatLanguage?.value || "ar-EG";
    voiceRecognition.start();
  } catch (error) {
    console.error("Could not start microphone:", error);

    if (voiceChatStatus) {
      voiceChatStatus.textContent =
        "The microphone is already starting. Please wait.";
    }
  }
});

stopVoiceChatBtn?.addEventListener("click", () => {
  try { voiceRecognition?.stop(); } catch {}
  window.speechSynthesis?.cancel();
  if (voiceChatStatus) voiceChatStatus.textContent = "Voice playback stopped.";
});

}

 /* ==========================================
    10. STUDENT AND TEACHER AUTHENTICATION
    ========================================== */


const authScreen = document.getElementById("auth-screen");
const authForm = document.getElementById("auth-form");
const authHeading = document.getElementById("auth-heading");
const authDescription = document.getElementById("auth-description");
const authNameField = document.getElementById("auth-name-field");
const authInvitationField = document.getElementById("auth-invitation-field");
const authInvitationCode = document.getElementById("auth-invitation-code");
const authName = document.getElementById("auth-name");
const authEmail = document.getElementById("auth-email");
const authPassword = document.getElementById("auth-password");
const authSubmit = document.getElementById("auth-submit");
const authToggle = document.getElementById("auth-toggle");
const authSwitch = document.getElementById("auth-switch");
const authMessage = document.getElementById("auth-message");
const authBack = document.getElementById("auth-back");

let selectedRole = null;
let authMode = "login";
// RESTORE PREVIOUS LOGIN WHEN THE PAGE OPENS

function restoreSavedLogin() {

    const token = localStorage.getItem("voicelearn_access_token");
    const savedUser = localStorage.getItem("voicelearn_user");

    if (!token || !savedUser) return;

    try {

        const user = JSON.parse(savedUser);

        if (!user || !user.role) return;

        selectedRole = user.role;

        if (roleScreen) roleScreen.hidden = true;
        if (authScreen) authScreen.hidden = true;
        if (homeScreen) homeScreen.hidden = false;

        document.body.classList.add("role-selected");

    } catch (error) {

        console.error("Could not restore saved login:", error);

    }

}

restoreSavedLogin();

function updateAuthScreen() {

  const isRegistering = authMode === "register";
  const isTeacher = selectedRole === "teacher";

  authHeading.textContent = isRegistering
    ? "Create your VoiceLearn account ?"
    : "Welcome to VoiceLearn ?";

  authDescription.textContent = isRegistering
    ? isTeacher
      ? "Create your teacher account using your invitation code."
      : "Create your student account to get started."
    : `Sign in to your ${selectedRole} account.`;

  authNameField.hidden = !isRegistering;
  authName.required = isRegistering;

  authInvitationField.hidden = !(isRegistering && isTeacher);
  authInvitationCode.required = isRegistering && isTeacher;

  if (!isRegistering || !isTeacher) {
    authInvitationCode.value = "";
  }

  authSubmit.textContent = isRegistering
    ? "Create account"
    : "Sign in";

  authToggle.hidden = false;

  authSwitch.textContent = isRegistering
    ? "Sign in instead"
    : "Create one";

  authMessage.textContent = "";
  authPassword.value = "";
}
document.querySelectorAll(".role-card").forEach(button => {

  button.addEventListener("click", event => {

    event.preventDefault();

    selectedRole = button.dataset.role;

    if (!roleScreen || !authScreen || !homeScreen) {
      console.error("A required screen is missing from the HTML.");
      return;
    }

    authMode = "login";

    roleScreen.hidden = true;
    homeScreen.hidden = true;
    authScreen.hidden = false;

    updateAuthScreen();

  });

});


/* SWITCH BETWEEN STUDENT LOGIN AND REGISTRATION */

authSwitch?.addEventListener("click", () => {

  authMode = authMode === "login"
    ? "register"
    : "login";

  updateAuthScreen();

});


/* RETURN TO ROLE SELECTION */

authBack?.addEventListener("click", () => {

  authScreen.hidden = true;
  roleScreen.hidden = false;

  authForm.reset();
  authMessage.textContent = "";

  selectedRole = null;
  authMode = "login";

});


/* REGISTER OR LOG IN */

authForm?.addEventListener("submit", async event => {

  event.preventDefault();

  authMessage.textContent = "";

  const isRegistering = authMode === "register";

  const endpoint = isRegistering
    ? "/api/auth/register"
    : "/api/auth/login";
const requestData = isRegistering
  ? {
      name: authName.value.trim(),
      email: authEmail.value.trim(),
      password: authPassword.value,
      role: selectedRole,
      invitation_code: selectedRole === "teacher"
        ? authInvitationCode.value.trim()
        : ""
    }
  : {
      email: authEmail.value.trim(),
      password: authPassword.value
    };  authSubmit.disabled = true;
  authSubmit.textContent = "Please wait...";

  try {

    const response = await fetch(
      `${API_BASE_URL}${endpoint}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestData)
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const detail = Array.isArray(data.detail)
        ? data.detail.map(item => item.msg).join(", ")
        : data.detail;

      throw new Error(detail || "Authentication failed.");
    }

    if (data.user.role !== selectedRole) {
      throw new Error(
        `This account is registered as a ${data.user.role}. Please choose the correct role.`
      );
    }

    localStorage.setItem(
      "voicelearn_access_token",
      data.access_token
    );

    localStorage.setItem(
      "voicelearn_user",
      JSON.stringify(data.user)
    );
    // REFRESH THE SIGNED-IN PROFILE
    signedInUser = data.user;
    updateTeacherNavigation();
    avatarStorageKey = `voicelearn_avatar_${signedInUser.id}`;
    currentAvatar = loadSavedAvatar();
    updateProfileInformation();
    updateAvatarDisplay();

    authScreen.hidden = true;
    homeScreen.hidden = false;

    document.body.classList.add("role-selected");

    navigateToPage("home");

  } catch (error) {

    authMessage.textContent = `? ${error.message}`;
    console.error("Authentication error:", error);

  } finally {

    authSubmit.disabled = false;
    authSubmit.textContent = authMode === "register"
      ? "Create account"
      : "Sign in";

  }

});

// ================================

/* ==========================================
   11. PROFILE & AVATAR CUSTOMIZATION
   ========================================== */

const profileButton = document.getElementById("profile-button");
const profilePanel = document.getElementById("profile-panel");
const closeProfile = document.getElementById("close-profile");

const avatarEditor = document.getElementById("avatar-editor");
const customizeAvatarButton = document.getElementById("customize-avatar");
const closeAvatarEditor = document.getElementById("close-avatar-editor");
const saveAvatarButton = document.getElementById("save-avatar");

const profileName = document.getElementById("profile-name");
const profileEmail = document.getElementById("profile-email");
const profileRole = document.getElementById("profile-role");

const avatarPreview = document.getElementById("avatar-preview");
const profileAvatarPreview = document.getElementById("profile-avatar-preview");
const smallProfileAvatar = document.getElementById("profile-avatar-small");

const avatarChoices = document.getElementById("avatar-choices");
const avatarCategories = document.querySelectorAll(".avatar-category");

const logoutButton = document.getElementById("logout-button");


// CURRENT ACCOUNT

function getSignedInUser() {
    try {
        return JSON.parse(localStorage.getItem("voicelearn_user"));
    } catch {
        return null;
    }
}

let signedInUser = getSignedInUser();
function updateTeacherNavigation() {
  const teacherNav = document.getElementById("teacher-dashboard-nav");
  const studentNav = document.getElementById("student-classes-nav");

  if (teacherNav) {
    teacherNav.hidden = signedInUser?.role !== "teacher";
  }

  if (studentNav) {
    studentNav.hidden = signedInUser?.role !== "student";
  }
}

updateTeacherNavigation();
async function loadTeacherClasses() {
  const classesList = document.getElementById("teacher-classes-list");
  const classSelect = document.getElementById("teacher-class-select");
  const token = localStorage.getItem("voicelearn_access_token");

  if (!classesList || !classSelect || !token) return;

  classesList.textContent = "Loading classes...";
  classSelect.innerHTML = '<option value="">Choose a class</option>';

  try {
    const response = await fetch(`${API_BASE_URL}/api/classes`, {
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not load classes.");
    }

    classesList.innerHTML = "";

    if (data.length === 0) {
      classesList.textContent = "You haven't created any classes yet.";
      return;
    }

    data.forEach(classroom => {
      const classCard = document.createElement("div");
      classCard.className = "quiz-card";
      classCard.textContent = classroom.name;
      classesList.appendChild(classCard);

      const option = document.createElement("option");
      option.value = classroom.id;
      option.textContent = classroom.name;
      classSelect.appendChild(option);
    });

  } catch (error) {
    classesList.textContent = error.message;
  }
}

async function loadTeacherDashboard() {
  if (signedInUser?.role !== "teacher") return;
  await loadTeacherClasses();
}

async function loadStudentClasses() {
  const classesList = document.getElementById("student-classes-list");
  const token = localStorage.getItem("voicelearn_access_token");

  if (!classesList || !token || signedInUser?.role !== "student") return;

  classesList.textContent = "Loading your classes...";

  try {
    const response = await fetch(`${API_BASE_URL}/api/classes`, {
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not load your classes.");
    }

    classesList.innerHTML = "";

    if (data.length === 0) {
      classesList.textContent = "You haven't been enrolled in any classes yet.";
      return;
    }

    data.forEach(classroom => {
      const classCard = document.createElement("div");
      classCard.className = "quiz-card";
      classCard.textContent = classroom.name;
      classesList.appendChild(classCard);
    });

  } catch (error) {
    classesList.textContent = error.message;
  }
}


// CREATE A CLASS
document.getElementById("create-class-button")?.addEventListener("click", async () => {
  const nameInput = document.getElementById("teacher-class-name");
  const message = document.getElementById("teacher-class-message");
  const token = localStorage.getItem("voicelearn_access_token");
  const name = nameInput?.value.trim();

  if (!name) {
    message.textContent = "Please enter a class name.";
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/classes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ name })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not create class.");
    }

    message.textContent = "Class created successfully!";
    nameInput.value = "";
    await loadTeacherClasses();

  } catch (error) {
    message.textContent = error.message;
  }
});


// ADD A STUDENT TO A CLASS
document.getElementById("enroll-student-button")?.addEventListener("click", async () => {
  const classId = document.getElementById("teacher-class-select")?.value;
  const emailInput = document.getElementById("student-email");
  const message = document.getElementById("teacher-enroll-message");
  const token = localStorage.getItem("voicelearn_access_token");
  const studentEmail = emailInput?.value.trim();

  if (!classId) {
    message.textContent = "Please choose a class first.";
    return;
  }

  if (!studentEmail) {
    message.textContent = "Please enter the student's email.";
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/classes/${classId}/students`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify({ student_email: studentEmail })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not add student.");
    }

    message.textContent = data.message || "Student added successfully!";
    emailInput.value = "";

  } catch (error) {
    message.textContent = error.message;
  }
});


let avatarStorageKey = signedInUser
    ? `voicelearn_avatar_${signedInUser.id}`
    : null;


// AVATAR DEFAULTS

const defaultAvatar = {
    gender: "female",
    skin: "medium",
    hair: "long",
    hairColor: "brown",
    clothes: "hoodie",
    outfit: "purple",
    accessory: "none"
};
function loadSavedAvatar() {
    if (!avatarStorageKey) return { ...defaultAvatar };

    try {
        const saved = JSON.parse(
            localStorage.getItem(avatarStorageKey)
        );

        return {
            ...defaultAvatar,
            ...(saved || {})
        };
    } catch {
        return { ...defaultAvatar };
    }
}

let currentAvatar = loadSavedAvatar();


// UPDATE ALL AVATAR PREVIEWS
// Draw the avatar using our own SVG artwork.

function createAvatarSVG(avatar) {
    avatar = avatar || {};

    const skinColors = {
        light: "#F6D6C2",
        medium: "#D9A47F",
        tan: "#B97850",
        deep: "#75452F"
    };

    const hairColors = {
        brown: "#65402E",
        black: "#29232D",
        blonde: "#E6BD68",
        red: "#B95742",
        purple: "#8656A5",
        pink: "#E88CBF",
        blue: "#648BD8",
        silver: "#B9BCCB"
    };

    const outfitColors = {
        pink: "#EBA6CB",
        blue: "#8DBDEB",
        purple: "#A991DC",
        green: "#91C9AE",
        black: "#454052",
        white: "#F3F0FA",
        red: "#E47778",
        yellow: "#F1CF72",
        orange: "#E99A62"
    };

    const skin = skinColors[avatar.skin] || skinColors.medium;
    const hairColor = hairColors[avatar.hairColor] || hairColors.brown;
    const outfit = outfitColors[avatar.outfit] || outfitColors.purple;
    const isMale = avatar.gender === "male";
    const hairBackStyles = {
        long: `
            <path d="M49 45 Q30 25 38 65
                     L30 143 Q38 157 49 144
                     L55 93 Z
                     M109 45 Q128 25 120 65
                     L128 143 Q120 157 109 144
                     L103 93 Z"
                  fill="${hairColor}"/>
        `,
        short: `
            <path d="M49 39 Q29 45 39 91
                     L44 108 L53 91 Z
                     M111 39 Q131 45 121 91
                     L116 108 L107 91 Z"
                  fill="${hairColor}"/>
        `,
        curly: `
            <g fill="${hairColor}">
                <circle cx="48" cy="43" r="19"/>
                <circle cx="65" cy="31" r="19"/>
                <circle cx="85" cy="29" r="19"/>
                <circle cx="105" cy="43" r="19"/>
                <circle cx="43" cy="66" r="16"/>
                <circle cx="117" cy="66" r="16"/>
                <circle cx="43" cy="91" r="13"/>
                <circle cx="117" cy="91" r="13"/>
            </g>
        `,
        bun: `
            <circle cx="107" cy="20" r="19" fill="${hairColor}"/>
            <path d="M45 43 Q31 35 38 86
                     L48 106 L57 75 Z
                     M115 43 Q129 35 122 86
                     L112 106 L103 75 Z"
                  fill="${hairColor}"/>
        `,
        braids: `
            <path d="M44 48 Q31 35 39 94 L45 110
                     L55 80 Z
                     M116 48 Q129 35 121 94
                     L115 110 L105 80 Z"
                  fill="${hairColor}"/>
            <path d="M40 76 Q25 97 38 112
                     Q24 130 40 146
                     Q53 133 43 117
                     Q55 99 47 85"
                  fill="none" stroke="${hairColor}"
                  stroke-width="11" stroke-linecap="round"/>
            <path d="M120 76 Q135 97 122 112
                     Q136 130 120 146
                     Q107 133 117 117
                     Q105 99 113 85"
                  fill="none" stroke="${hairColor}"
                  stroke-width="11" stroke-linecap="round"/>
        `,
        ponytail: `
            <path d="M109 45 Q139 48 133 88
                     Q127 111 138 128
                     Q116 137 110 112
                     L101 75 Z"
                  fill="${hairColor}"/>
            <path d="M46 44 Q30 38 38 91
                     L48 108 L56 77 Z"
                  fill="${hairColor}"/>
        `,
        wavy: `
            <path d="M44 44 Q28 60 38 88
                     Q27 109 42 129
                     Q34 145 49 151
                     Q62 131 53 111
                     Q65 91 53 74 Z
                     M116 44 Q132 60 122 88
                     Q133 109 118 129
                     Q126 145 111 151
                     Q98 131 107 111
                     Q95 91 107 74 Z"
                  fill="${hairColor}"/>
        `,
        fade: `
            <path d="M48 43 Q31 44 39 84
                     L46 94 L54 70 Z
                     M112 43 Q129 44 121 84
                     L114 94 L106 70 Z"
                  fill="${hairColor}"/>
        `
    };

    const hairFrontStyles = {
        long: `
            <path d="M48 65 Q43 24 79 22
                     Q116 21 112 65
                     Q101 48 91 48
                     Q72 63 48 65 Z"
                  fill="${hairColor}"/>
        `,
        short: `
            <path d="M47 63 Q40 26 78 23
                     Q115 22 113 64
                     Q96 50 84 51
                     Q65 62 47 63 Z"
                  fill="${hairColor}"/>
        `,
        curly: `
            <g fill="${hairColor}">
                <circle cx="51" cy="46" r="15"/>
                <circle cx="67" cy="34" r="17"/>
                <circle cx="84" cy="34" r="17"/>
                <circle cx="101" cy="46" r="15"/>
                <circle cx="58" cy="57" r="13"/>
                <circle cx="94" cy="57" r="13"/>
            </g>
        `,
        bun: `
            <path d="M47 63 Q40 26 78 23
                     Q115 22 113 64
                     Q94 49 84 51
                     Q64 62 47 63 Z"
                  fill="${hairColor}"/>
        `,
        braids: `
            <path d="M47 63 Q40 26 78 23
                     Q115 22 113 64
                     Q96 49 84 51
                     Q65 62 47 63 Z"
                  fill="${hairColor}"/>
        `,
        ponytail: `
            <path d="M47 63 Q40 26 78 23
                     Q115 22 113 64
                     Q96 49 84 51
                     Q65 62 47 63 Z"
                  fill="${hairColor}"/>
        `,
        wavy: `
            <path d="M47 63 Q34 37 56 25
                     Q77 12 98 27
                     Q119 39 112 68
                     Q99 53 91 49
                     Q76 68 62 54
                     Q54 65 47 63 Z"
                  fill="${hairColor}"/>
        `,
        fade: `
            <path d="M47 63 Q40 26 78 23
                     Q115 22 113 64
                     Q96 49 84 51
                     Q65 62 47 63 Z"
                  fill="${hairColor}"/>
        `
    };

    const maleHairBackStyles = {
    short: `
        <path d="M47 47 Q35 43 40 83 L48 91 L54 67 Z
                 M113 47 Q125 43 120 83 L112 91 L106 67 Z"
              fill="${hairColor}"/>
    `,
    curly: `
        <g fill="${hairColor}">
            <circle cx="48" cy="45" r="13"/>
            <circle cx="62" cy="34" r="15"/>
            <circle cx="80" cy="29" r="15"/>
            <circle cx="98" cy="34" r="15"/>
            <circle cx="112" cy="45" r="13"/>
        </g>
    `,
    fade: `
        <path d="M46 48 Q34 47 40 78 L48 86 L54 65 Z
                 M114 48 Q126 47 120 78 L112 86 L106 65 Z"
              fill="${hairColor}"/>
    `,
    wavy: `
        <path d="M45 46 Q32 55 40 84 L49 92 L56 65 Z
                 M115 46 Q128 55 120 84 L111 92 L104 65 Z"
              fill="${hairColor}"/>
    `
};

const maleHairFrontStyles = {
    short: `
        <path d="M45 63 Q43 30 79 27
                 Q113 27 115 63
                 Q100 49 87 48
                 Q68 57 45 63 Z"
              fill="${hairColor}"/>
        <path d="M83 30 Q96 34 108 44"
              fill="none" stroke="#FFFFFF"
              stroke-width="2" opacity=".18"/>
    `,
    curly: `
        <g fill="${hairColor}">
            <circle cx="51" cy="48" r="12"/>
            <circle cx="64" cy="37" r="14"/>
            <circle cx="80" cy="34" r="15"/>
            <circle cx="96" cy="37" r="14"/>
            <circle cx="109" cy="48" r="12"/>
            <circle cx="61" cy="53" r="10"/>
            <circle cx="99" cy="53" r="10"/>
        </g>
    `,
    fade: `
        <path d="M45 62 Q44 28 80 26
                 Q116 28 115 62
                 Q101 52 91 49
                 Q81 55 70 49
                 Q57 53 45 62 Z"
              fill="${hairColor}"/>
    `,
    wavy: `
        <path d="M45 64 Q37 39 57 29
                 Q76 18 95 29
                 Q116 38 115 63
                 Q99 49 89 48
                 Q72 61 60 52
                 Q52 61 45 64 Z"
              fill="${hairColor}"/>
    `
};

const hairBack = isMale
    ? (maleHairBackStyles[avatar.hair] || maleHairBackStyles.short)
    : (hairBackStyles[avatar.hair] || hairBackStyles.long);

const hairFront = isMale
    ? (maleHairFrontStyles[avatar.hair] || maleHairFrontStyles.short)
    : (hairFrontStyles[avatar.hair] || hairFrontStyles.long);
    const clothes = {
        hoodie: `
            <path d="M59 124 L43 130
                     Q30 134 26 153
                     L18 211 Q17 222 29 225
                     L131 225 Q143 222 142 211
                     L134 153 Q130 134 117 130
                     L101 124 Q92 143 80 143
                     Q68 143 59 124 Z"
                  fill="${outfit}"/>
            <path d="M61 126 Q80 151 99 126"
                  fill="none" stroke="#FFFFFF"
                  stroke-width="4" opacity=".7"/>
            <path d="M61 178 Q80 168 99 178
                     L101 202 Q80 211 59 202 Z"
                  fill="#FFFFFF" opacity=".16"/>
            <path d="M70 151 L69 167 M90 151 L91 167"
                  stroke="#FFFFFF" stroke-width="2"
                  stroke-linecap="round" opacity=".8"/>
            <path d="M56 216 L104 216"
                  stroke="#FFFFFF" stroke-width="4"
                  opacity=".35"/>
        `,
        jacket: `
            <path d="M59 124 L43 130
                     Q30 134 26 153
                     L18 211 Q17 222 29 225
                     L131 225 Q143 222 142 211
                     L134 153 Q130 134 117 130
                     L101 124 Z"
                  fill="${outfit}"/>
            <path d="M80 143 L80 224"
                  stroke="#FFFFFF" stroke-width="4"
                  opacity=".75"/>
            <path d="M59 128 L73 151 L80 143
                     L87 151 L101 128"
                  fill="#FFFFFF" opacity=".25"/>
            <circle cx="88" cy="177" r="2.5" fill="#FFFFFF"/>
            <circle cx="88" cy="193" r="2.5" fill="#FFFFFF"/>
        `,
        tshirt: `
            <path d="M59 124 L43 130
                     Q30 134 26 153
                     L18 211 Q17 222 29 225
                     L131 225 Q143 222 142 211
                     L134 153 Q130 134 117 130
                     L101 124 Q92 143 80 143
                     Q68 143 59 124 Z"
                  fill="${outfit}"/>
            <path d="M61 126 Q80 151 99 126"
                  fill="none" stroke="#FFFFFF"
                  stroke-width="4" opacity=".8"/>
        `,
        sweater: `
            <path d="M59 124 L43 130
                     Q30 134 26 153
                     L18 211 Q17 222 29 225
                     L131 225 Q143 222 142 211
                     L134 153 Q130 134 117 130
                     L101 124 Q92 143 80 143
                     Q68 143 59 124 Z"
                  fill="${outfit}"/>
            <path d="M61 126 Q80 151 99 126"
                  fill="none" stroke="#FFFFFF"
                  stroke-width="4" opacity=".55"/>
            <path d="M23 205 L137 205"
                  stroke="#FFFFFF" stroke-width="7"
                  opacity=".3"/>
            <path d="M69 162 L91 162"
                  stroke="#FFFFFF" stroke-width="2"
                  opacity=".35"/>
        `,
        dress: `
            <path d="M59 124 L43 130
                     Q30 134 26 153
                     L18 211 Q15 239 7 263
                     Q80 282 153 263
                     Q145 239 142 211
                     L134 153 Q130 134 117 130
                     L101 124 Q92 143 80 143
                     Q68 143 59 124 Z"
                  fill="${outfit}"/>
            <path d="M61 126 Q80 151 99 126"
                  fill="none" stroke="#FFFFFF"
                  stroke-width="4" opacity=".75"/>
            <path d="M25 235 Q80 251 135 235"
                  fill="none" stroke="#FFFFFF"
                  stroke-width="2" opacity=".5"/>
            <path d="M80 151 L80 251"
                  stroke="#FFFFFF" stroke-width="2"
                  opacity=".18"/>
        `,
        overalls: `
            <path d="M59 124 L43 130
                     Q30 134 26 153
                     L18 211 Q17 222 29 225
                     L131 225 Q143 222 142 211
                     L134 153 Q130 134 117 130
                     L101 124 Z"
                  fill="#83A9D8"/>
            <path d="M48 127 L57 174
                     L103 174 L112 127"
                  fill="none" stroke="${outfit}"
                  stroke-width="9" stroke-linecap="round"/>
            <path d="M55 164 L105 164
                     L105 224 L55 224 Z"
                  fill="${outfit}"/>
            <path d="M55 164 L105 164 L105 224"
                  fill="none" stroke="#FFFFFF"
                  stroke-width="2" opacity=".35"/>
            <circle cx="64" cy="171" r="3" fill="#FFFFFF"/>
            <circle cx="96" cy="171" r="3" fill="#FFFFFF"/>
            <path d="M61 194 L99 194"
                  stroke="#FFFFFF" stroke-width="2"
                  opacity=".35"/>
        `
    };


const maleClothes = {
    hoodie: `
        <path d="M59 124 L43 130
                 Q30 134 26 153
                 L18 211 Q17 222 29 225
                 L131 225 Q143 222 142 211
                 L134 153 Q130 134 117 130
                 L101 124 Q92 143 80 143
                 Q68 143 59 124 Z"
              fill="${outfit}"/>
        <path d="M61 126 Q80 151 99 126"
              fill="none" stroke="#FFFFFF"
              stroke-width="4" opacity=".7"/>
        <path d="M61 178 Q80 168 99 178
                 L101 202 Q80 211 59 202 Z"
              fill="#FFFFFF" opacity=".16"/>
        <path d="M70 151 L69 167 M90 151 L91 167"
              stroke="#FFFFFF" stroke-width="2"
              stroke-linecap="round"/>
    `,
    jacket: `
        <path d="M59 124 L43 130
                 Q30 134 26 153
                 L18 211 Q17 222 29 225
                 L131 225 Q143 222 142 211
                 L134 153 Q130 134 117 130
                 L101 124 Z"
              fill="${outfit}"/>
        <path d="M80 143 L80 224"
              stroke="#FFFFFF" stroke-width="4"/>
        <path d="M59 128 L73 151 L80 143
                 L87 151 L101 128"
              fill="#FFFFFF" opacity=".25"/>
        <circle cx="88" cy="177" r="2.5" fill="#FFFFFF"/>
        <circle cx="88" cy="193" r="2.5" fill="#FFFFFF"/>
    `,
    tshirt: `
        <path d="M59 124 L43 130
                 Q30 134 26 153
                 L18 211 Q17 222 29 225
                 L131 225 Q143 222 142 211
                 L134 153 Q130 134 117 130
                 L101 124 Q92 143 80 143
                 Q68 143 59 124 Z"
              fill="${outfit}"/>
        <path d="M61 126 Q80 151 99 126"
              fill="none" stroke="#FFFFFF"
              stroke-width="4" opacity=".8"/>
    `,
    sweater: `
        <path d="M59 124 L43 130
                 Q30 134 26 153
                 L18 211 Q17 222 29 225
                 L131 225 Q143 222 142 211
                 L134 153 Q130 134 117 130
                 L101 124 Q92 143 80 143
                 Q68 143 59 124 Z"
              fill="${outfit}"/>
        <path d="M61 126 Q80 151 99 126"
              fill="none" stroke="#FFFFFF"
              stroke-width="4" opacity=".55"/>
        <path d="M23 205 L137 205"
              stroke="#FFFFFF" stroke-width="7"
              opacity=".3"/>
    `,
    polo: `
        <path d="M59 124 L43 130
                 Q30 134 26 153
                 L18 211 Q17 222 29 225
                 L131 225 Q143 222 142 211
                 L134 153 Q130 134 117 130
                 L101 124 L92 143 L80 150
                 L68 143 Z"
              fill="${outfit}"/>
        <path d="M68 125 L80 150 L92 125"
              fill="#FFFFFF" opacity=".9"/>
        <path d="M80 150 L80 188"
              stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="80" cy="162" r="1.8" fill="#FFFFFF"/>
        <circle cx="80" cy="174" r="1.8" fill="#FFFFFF"/>
    `,
    varsity: `
        <path d="M59 124 L43 130
                 Q30 134 26 153
                 L18 211 Q17 222 29 225
                 L131 225 Q143 222 142 211
                 L134 153 Q130 134 117 130
                 L101 124 Z"
              fill="${outfit}"/>
        <path d="M80 143 L80 224"
              stroke="#FFFFFF" stroke-width="5"/>
        <path d="M59 128 L73 151 L80 143
                 L87 151 L101 128"
              fill="#FFFFFF" opacity=".25"/>
        <path d="M23 205 L36 208 M124 208 L137 205"
              stroke="#FFFFFF" stroke-width="5"/>
        <path d="M58 165 L70 165 M58 173 L70 173"
              stroke="#FFFFFF" stroke-width="2"/>
    `,
    ziphoodie: `
        <path d="M59 124 L43 130
                 Q30 134 26 153
                 L18 211 Q17 222 29 225
                 L131 225 Q143 222 142 211
                 L134 153 Q130 134 117 130
                 L101 124 Z"
              fill="${outfit}"/>
        <path d="M80 143 L80 224"
              stroke="#FFFFFF" stroke-width="3"/>
        <path d="M61 126 Q80 151 99 126"
              fill="none" stroke="#FFFFFF"
              stroke-width="3" opacity=".7"/>
        <path d="M80 155 L80 213"
              stroke="#FFFFFF" stroke-width="1.5"
              opacity=".6"/>
        <path d="M48 181 L69 181 L69 202 L48 202 Z
                 M91 181 L112 181 L112 202 L91 202 Z"
              fill="#FFFFFF" opacity=".13"/>
    `
};

const clothing = avatar.gender === "male"
    ? (maleClothes[avatar.clothes] || maleClothes.hoodie)
    : (clothes[avatar.clothes] || clothes.hoodie);


    const accessories = {
        none: "",
        glasses: `
            <g fill="none" stroke="#51465E"
               stroke-width="3.5">
                <rect x="49" y="75" width="24" height="17" rx="7"/>
                <rect x="87" y="75" width="24" height="17" rx="7"/>
                <path d="M73 82 L87 82"/>
            </g>
        `,
        cap: `
            <path d="M44 54 Q47 17 80 17
                     Q111 17 116 54
                     Q81 43 44 54 Z"
                  fill="${outfit}"/>
            <path d="M43 53 Q81 42 121 57
                     Q109 67 84 62
                     Q61 58 43 53 Z"
                  fill="${outfit}" stroke="#FFFFFF"
                  stroke-width="2" opacity=".95"/>
        `,
        headphones: `
            <path d="M39 78 Q35 19 80 17
                     Q125 19 121 78"
                  fill="none" stroke="#7654A8"
                  stroke-width="8" stroke-linecap="round"/>
            <rect x="34" y="66" width="15" height="31"
                  rx="7" fill="#7654A8"/>
            <rect x="111" y="66" width="15" height="31"
                  rx="7" fill="#7654A8"/>
            <path d="M38 72 L45 72 M115 72 L122 72"
                  stroke="#FFFFFF" stroke-width="2"
                  opacity=".7"/>
        `,
        bow: `
            <path d="M111 35 Q91 13 89 34
                     Q88 53 108 46
                     Q130 57 130 35
                     Q129 15 111 35 Z"
                  fill="#F18CB8"/>
            <circle cx="110" cy="39" r="5" fill="#FFFFFF"/>
        `,
        scarf: `
            <path d="M57 126 Q80 139 103 126
                     L108 145 Q80 160 52 145 Z"
                  fill="#F18CB8"/>
            <path d="M94 143 L108 180
                     L93 178 L83 150 Z"
                  fill="#F18CB8"/>
            <path d="M57 136 Q80 147 103 136"
                  fill="none" stroke="#FFFFFF"
                  stroke-width="2" opacity=".6"/>
        `
    };

    const accessory = accessories[avatar.accessory] || "";

    return `
        <svg viewBox="0 0 160 300"
             xmlns="http://www.w3.org/2000/svg"
             role="img"
             aria-label="Your full-body custom avatar">

            <defs>
                <linearGradient id="avatarSkin" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="${skin}"/>
                    <stop offset="100%" stop-color="${skin}" stop-opacity=".88"/>
                </linearGradient>
                <linearGradient id="avatarClothes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${outfit}"/>
                    <stop offset="100%" stop-color="${outfit}" stop-opacity=".82"/>
                </linearGradient>
            </defs>

            <!-- Ground shadow -->
            <ellipse cx="80" cy="286" rx="43" ry="7"
                     fill="#9A8BB5" opacity=".22"/>

            <!-- Hair behind the head -->
            ${hairBack}

            <!-- Legs -->
            <path d="M51 215
                     Q49 238 49 264
                     L48 277 Q55 282 67 278
                     L76 225 Z"
                  fill="#59617E"/>
            <path d="M84 225
                     L91 278 Q103 282 112 277
                     L108 264 Q109 238 109 215 Z"
                  fill="#59617E"/>

            <!-- Shoes -->
            <path d="M48 269 Q39 268 36 280
                     Q36 285 43 285 L72 285
                     Q77 282 72 276 L65 269 Z"
                  fill="#FFFFFF" stroke="#C8BEDA"
                  stroke-width="2"/>
            <path d="M89 276 Q84 282 89 285
                     L117 285 Q125 285 124 280
                     Q121 268 111 269 L95 269 Z"
                  fill="#FFFFFF" stroke="#C8BEDA"
                  stroke-width="2"/>
            <path d="M43 280 L68 280 M94 280 L118 280"
                  stroke="#C8BEDA" stroke-width="2"
                  stroke-linecap="round"/>

            <!-- Arms behind the torso -->
            <path d="M49 133
                     Q34 135 29 151
                     L20 195 Q17 207 26 214
                     Q34 218 38 207
                     L51 171 Z"
                  fill="url(#avatarSkin)"/>
            <path d="M111 133
                     Q126 135 131 151
                     L140 195 Q143 207 134 214
                     Q126 218 122 207
                     L109 171 Z"
                  fill="url(#avatarSkin)"/>

            <!-- Neck -->
            <path d="M68 105 L92 105
                     L94 137 Q80 148 66 137 Z"
                  fill="url(#avatarSkin)"/>

            <!-- Torso and outfit -->
            <g>
                ${clothing}
            </g>

            <!-- Hands -->
            <ellipse cx="26" cy="211" rx="8" ry="10"
                     fill="url(#avatarSkin)"/>
            <ellipse cx="134" cy="211" rx="8" ry="10"
                     fill="url(#avatarSkin)"/>

            <!-- Head -->
            <ellipse
                cx="80"
                cy="73"
                rx="${isMale ? 36 : 34}"
                ry="${isMale ? 42 : 43}"
                fill="url(#avatarSkin)"
/>

            <!-- Face -->
            <g>
               ${isMale ? `
                  <path d="M57 67 Q66 62 73 67"
                        fill="none" stroke="#493744"
                        stroke-width="2.5" stroke-linecap="round"/>
                  <path d="M87 67 Q94 62 103 67"
                        fill="none" stroke="#493744"
                        stroke-width="2.5" stroke-linecap="round"/>
    ` : ""}
                <ellipse cx="66" cy="78" rx="3" ry="4"
                         fill="#493744"/>
                <ellipse cx="94" cy="78" rx="3" ry="4"
                         fill="#493744"/>
                <circle cx="67" cy="77" r="1"
                        fill="#FFFFFF"/>
                <circle cx="95" cy="77" r="1"
                        fill="#FFFFFF"/>
                <path d="M76 88 Q80 92 84 88"
                      fill="none" stroke="#C18479"
                      stroke-width="1.8" stroke-linecap="round"/>
                <path d="M72 100 Q80 107 88 100"
                      fill="none" stroke="#A75D69"
                      stroke-width="2.5" stroke-linecap="round"/>
                <ellipse cx="59" cy="96" rx="7" ry="4"
                         fill="#E99A9D" opacity=".34"/>
                <ellipse cx="101" cy="96" rx="7" ry="4"
                         fill="#E99A9D" opacity=".34"/>
            </g>

            <!-- Front hair -->
            ${hairFront}

            <!-- Accessories -->
            ${accessory}

            <!-- Small decorative sparkle -->
            <path d="M139 28 L142 36 L150 39
                     L142 42 L139 50 L136 42
                     L128 39 L136 36 Z"
                  fill="#F2C96D"/>
        </svg>
    `;
}
function updateAvatarDisplay() {
    const svg = createAvatarSVG(currentAvatar);

    if (avatarPreview) {
        avatarPreview.innerHTML = svg;
    }

    if (profileAvatarPreview) {
        profileAvatarPreview.innerHTML = svg;
    }

    if (smallProfileAvatar) {
        smallProfileAvatar.innerHTML = svg;
    }
}
// PROFILE INFORMATION

function updateProfileInformation() {
    if (!signedInUser) return;

    if (profileName) {
        profileName.textContent = signedInUser.name;
    }

    if (profileEmail) {
        profileEmail.textContent = signedInUser.email;
    }

    if (profileRole) {
        profileRole.textContent =
            signedInUser.role.charAt(0).toUpperCase() +
            signedInUser.role.slice(1);
    }
}


// VISUAL AVATAR OPTIONS

const avatarOptions = {
    skin: [
        { value: "light" },
        { value: "medium" },
        { value: "tan" },
        { value: "deep" }
    ],

    hair: [
        { value: "long" },
        { value: "short" },
        { value: "curly" },
        { value: "bun" },
        { value: "braids" },
        { value: "ponytail" },
        { value: "wavy" },
        { value: "fade" }
    ],

    hairColor: [
        { value: "brown" },
        { value: "black" },
        { value: "blonde" },
        { value: "red" },
        { value: "purple" },
        { value: "pink" },
        { value: "blue" },
        { value: "silver" }
    ],

    clothes: [
    { value: "hoodie" },
    { value: "jacket" },
    { value: "tshirt" },
    { value: "sweater" },
    { value: "dress" },
    { value: "overalls" },
    { value: "polo" },
    { value: "varsity" },
    { value: "ziphoodie" }
],

    outfit: [
        { value: "pink" },
        { value: "blue" },
        { value: "purple" },
        { value: "green" },
        { value: "black" },
        { value: "white" },
        { value: "red" },
        { value: "yellow" },
        { value: "orange" }
    ],

    accessory: [
        { value: "none" },
        { value: "glasses" },
        { value: "cap" },
        { value: "headphones" },
        { value: "bow" },
        { value: "scarf" }
    ]
};


// CREATE PICTURE-BASED CHOICES

let activeAvatarCategory = "skin";


function renderAvatarChoices(category) {
    if (!avatarChoices || !avatarOptions[category]) return;

    activeAvatarCategory = category;
    avatarChoices.replaceChildren();

    let options = avatarOptions[category];

    if (category === "hair" && currentAvatar.gender === "male") {
        options = options.filter(option =>
            ["short", "curly", "fade", "wavy"].includes(option.value)
        );
    }

    if (category === "clothes" && currentAvatar.gender === "male") {
        options = options.filter(option =>
            ["hoodie", "jacket", "tshirt", "sweater", "polo", "varsity", "ziphoodie"].includes(option.value)
        );
    }

    if (category === "clothes" && currentAvatar.gender === "female") {
        options = options.filter(option =>
            ["hoodie", "jacket", "tshirt", "sweater", "dress", "overalls"].includes(option.value)
        );
    }

    options.forEach(option => {
        const previewAvatar = {
            ...currentAvatar,
            [category]: option.value
        };

        const choice = document.createElement("button");
        choice.type = "button";
        choice.className = "avatar-choice";

        const selected = currentAvatar[category] === option.value;

        choice.classList.toggle("selected", selected);
        choice.setAttribute("aria-label", `${category}: ${option.value}`);
        choice.setAttribute("aria-pressed", String(selected));

        choice.innerHTML = createAvatarSVG(previewAvatar);

        choice.addEventListener("click", () => {
            currentAvatar = {
                ...currentAvatar,
                [category]: option.value
            };

            updateAvatarDisplay();
            renderAvatarChoices(category);
        });

        avatarChoices.appendChild(choice);
    });
}

// GENDER SELECTION

const avatarGenderButtons = document.querySelectorAll(".avatar-gender-option");

function updateAvatarGenderButtons() {
    avatarGenderButtons.forEach(button => {
        const selected = button.dataset.gender === currentAvatar.gender;

        button.classList.toggle("active", selected);
        button.setAttribute("aria-pressed", String(selected));
    });
}

avatarGenderButtons.forEach(button => {
    button.addEventListener("click", () => {
        const gender = button.dataset.gender;

        currentAvatar = {
            ...currentAvatar,
            gender,

            hair: gender === "male" &&
                !["short", "curly", "fade", "wavy"].includes(currentAvatar.hair)
                ? "short"
                : currentAvatar.hair,

            clothes: gender === "male" &&
                currentAvatar.clothes === "dress"
                ? "hoodie"
                : gender === "female" &&
                    !["hoodie", "jacket", "tshirt", "sweater", "dress", "overalls"].includes(currentAvatar.clothes)
                    ? "hoodie"
                    : currentAvatar.clothes
        };

        updateAvatarGenderButtons();
        updateAvatarDisplay();
        renderAvatarChoices(activeAvatarCategory);
    });
});

// CATEGORY BUTTONS

avatarCategories.forEach(button => {

    button.addEventListener("click", () => {

        const category = button.dataset.category;

        if (!avatarOptions[category]) return;

        avatarCategories.forEach(item => {
            item.classList.toggle("active", item === button);
        });

        renderAvatarChoices(category);

    });

});


// OPEN PROFILE

profileButton?.addEventListener("click", () => {
    if (profilePanel) {
        profilePanel.hidden = !profilePanel.hidden;
    }
});

closeProfile?.addEventListener("click", () => {
    if (profilePanel) profilePanel.hidden = true;
});


// OPEN AVATAR CREATOR

customizeAvatarButton?.addEventListener("click", () => {

    currentAvatar = loadSavedAvatar();

    updateAvatarDisplay();
    updateAvatarGenderButtons();

    if (profilePanel) profilePanel.hidden = true;

    if (avatarEditor) avatarEditor.hidden = false;

    avatarCategories.forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.category === "skin"
        );
    });

    renderAvatarChoices("skin");

});


// CLOSE WITHOUT SAVING

closeAvatarEditor?.addEventListener("click", () => {

    if (avatarEditor) avatarEditor.hidden = true;

    currentAvatar = loadSavedAvatar();

    updateAvatarDisplay();

});


// SAVE AVATAR

saveAvatarButton?.addEventListener("click", () => {

    if (!avatarStorageKey) {
        alert("Please sign in again to save your avatar.");
        return;
    }

    try {

        localStorage.setItem(
            avatarStorageKey,
            JSON.stringify(currentAvatar)
        );

        updateAvatarDisplay();

        if (avatarEditor) avatarEditor.hidden = true;

        if (profilePanel) profilePanel.hidden = false;

        alert("Your new avatar has been saved! ✨");

    } catch (error) {

        console.error("Avatar saving error:", error);

        alert("Couldn't save your avatar. Please try again.");

    }

});


// LOG OUT

logoutButton?.addEventListener("click", () => {

    const confirmed = confirm("Are you sure you want to log out?");

    if (!confirmed) return;

    localStorage.removeItem("voicelearn_access_token");
    localStorage.removeItem("voicelearn_user");

    window.location.reload();

});


// INITIAL PROFILE SETUP

updateProfileInformation();
updateAvatarDisplay();

/* ==========================================
   12. RECORD LESSON
   ========================================== */

let mediaRecorder = null;
let microphoneStream = null;
let audioChunks = [];

let recordingStartedAt = null;
let timerInterval = null;


function formatTime(seconds) {

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;

}


function updateRecordingTimer() {

  if (!recordingStartedAt || !recordTimer) return;

  const elapsed = Math.floor(
    (Date.now() - recordingStartedAt) / 1000
  );

  recordTimer.textContent = formatTime(elapsed);

}


/* START RECORDING */

async function startRecording() {

  if (mediaRecorder && mediaRecorder.state === "recording") {
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {

    if (recordStatus) {
      recordStatus.textContent =
        "❌ Recording is not supported in this browser.";
    }

    return;

  }

  try {

    if (recordStatus) {
      recordStatus.textContent =
        "??? Requesting microphone permission...";
    }

    microphoneStream = await navigator.mediaDevices.getUserMedia({
      audio: true
    });

    audioChunks = [];

    const options = {};

    if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
      options.mimeType = "audio/webm;codecs=opus";
    }

    mediaRecorder = new MediaRecorder(
      microphoneStream,
      options
    );

    mediaRecorder.addEventListener("dataavailable", event => {

      if (event.data.size > 0) {
        audioChunks.push(event.data);
      }

    });

    mediaRecorder.addEventListener("stop", saveRecording);

    mediaRecorder.start();

    recordingStartedAt = Date.now();

    if (recordTimer) recordTimer.textContent = "00:00";

    if (recordStatus) {
      recordStatus.textContent =
        "?? Recording live audio...";
    }

    recordOrb?.classList.add("recording");

    if (startRecordingBtn) startRecordingBtn.disabled = true;
    if (stopRecordingBtn) stopRecordingBtn.disabled = false;

    timerInterval = setInterval(
      updateRecordingTimer,
      1000
    );

  } catch (error) {

    console.error("Recording error:", error);

    if (recordStatus) {
      recordStatus.textContent =
        "? Microphone permission denied or unavailable.";
    }

    if (microphoneStream) {

      microphoneStream.getTracks().forEach(track => track.stop());

      microphoneStream = null;

    }

  }

}


/* STOP RECORDING */

function stopRecording() {

  if (!mediaRecorder || mediaRecorder.state !== "recording") {
    return;
  }

  mediaRecorder.stop();

  if (microphoneStream) {

    microphoneStream.getTracks().forEach(track => track.stop());

    microphoneStream = null;

  }

  clearInterval(timerInterval);
  timerInterval = null;

  recordOrb?.classList.remove("recording");

  if (startRecordingBtn) startRecordingBtn.disabled = false;
  if (stopRecordingBtn) stopRecordingBtn.disabled = true;

  if (recordStatus) {
    recordStatus.textContent = " Saving recording...";
  }

}


/* ==========================================
   12. SAVE RECORDINGS TO BACKEND
   ========================================== */

async function saveRecording() {

  const mimeType = mediaRecorder?.mimeType || "audio/webm";

  const audioBlob = new Blob(audioChunks, {
    type: mimeType
  });

  if (audioBlob.size === 0) {

    if (recordStatus) {
      recordStatus.textContent = " Recording was empty.";
    }

    recordingStartedAt = null;
    mediaRecorder = null;
    audioChunks = [];

    return;

  }

  const formData = new FormData();

  const extension = mimeType.includes("mp4") ? "mp4" : "webm";

  formData.append(
    "audio",
    audioBlob,
    `VoiceLearn_${Date.now()}.${extension}`
  );

  try {

    if (recordStatus) {
      recordStatus.textContent = " Uploading recording...";
    }

    const response = await fetch(
      `${API_BASE_URL}/api/recordings`,
      {
        method: "POST",
        body: formData
      }
    );

    let data = {};

    try {
      data = await response.json();
    } catch {}

    if (!response.ok) {
      throw new Error(data.detail || "Upload failed.");
    }

    if (recordStatus) {
      recordStatus.textContent =
        "? Recording saved successfully!";
    }

    await loadRecordings();

  } catch (error) {

    console.error("Recording upload error:", error);

   if (recordStatus) {
  recordStatus.textContent =
    `? Save failed: ${error.message}`;
}

  } finally {

    recordingStartedAt = null;
    mediaRecorder = null;
    audioChunks = [];

  }

}


/* ==========================================
   13. LOAD RECORDINGS
   ========================================== */

async function loadRecordings() {

  if (!recordingsList) return;

  recordingsList.textContent = "? Loading recordings...";

  try {

    const response = await fetch(
      `${API_BASE_URL}/api/recordings`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not load recordings.");
    }

    renderRecordings(data.recordings);

  } catch (error) {

    console.error("Loading recordings error:", error);

    recordingsList.textContent =
      "? Could not load recordings. Check the backend.";

  }

}


/* ==========================================
   14. DISPLAY RECORDINGS
   ========================================== */

function renderRecordings(recordings = []) {

  if (!recordingsList) return;

  recordingsList.replaceChildren();

  if (recordings.length === 0) {

    recordingsList.textContent =
      "?? Your recordings will appear here!";

    return;

  }

  recordings.forEach(recording => {

    const container = document.createElement("div");

    container.className = "recording-item";

    const title = document.createElement("p");

    title.textContent = recording.filename;

    const size = document.createElement("p");

    size.textContent =
      `?? ${(recording.size_bytes / 1024 / 1024).toFixed(2)} MB`;

    const audioPlayer = document.createElement("audio");

    audioPlayer.controls = true;
    audioPlayer.preload = "metadata";

    audioPlayer.src =
      `${API_BASE_URL}/api/recordings/${encodeURIComponent(recording.filename)}`;

    audioPlayer.style.width = "100%";


/* TRANSCRIBE RECORDING */

const languageSelect = document.createElement("select");
languageSelect.className = "transcription-language";
languageSelect.setAttribute("aria-label", "Transcription language");

const arabicOption = document.createElement("option");
arabicOption.value = "ar";
arabicOption.textContent = "العربية (Arabic)";

const englishOption = document.createElement("option");
englishOption.value = "en";
englishOption.textContent = "English";

languageSelect.append(arabicOption, englishOption);

const transcribeButton = document.createElement("button");
transcribeButton.type = "button";
transcribeButton.textContent = "✨ Transcribe";

transcribeButton.addEventListener("click", async () => {
  const selectedLanguage = languageSelect.value;

  transcribeButton.disabled = true;
  languageSelect.disabled = true;
  transcribeButton.textContent = "Transcribing...";

  if (recordStatus) {
    recordStatus.textContent = "Transcribing your lesson...";
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/recordings/${encodeURIComponent(recording.filename)}/transcribe?language=${selectedLanguage}`,
      { method: "POST" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Transcription failed.");
    }

    if (recordStatus) {
      recordStatus.textContent =
        `✨ Transcript saved! Language: ${data.language}`;
    }

    if (typeof loadTranscripts === "function") {
      await loadTranscripts();
    }

  } catch (error) {
    console.error("Transcription error:", error);

    if (recordStatus) {
      recordStatus.textContent = error.message;
    }

  } finally {
    transcribeButton.disabled = false;
    languageSelect.disabled = false;
    transcribeButton.textContent = "✨ Transcribe";
  }
});


    /* DELETE RECORDING */

    const deleteButton = document.createElement("button");

    deleteButton.type = "button";
    deleteButton.textContent = "??? Delete ";

    deleteButton.addEventListener("click", async () => {

      const confirmed = confirm(
        `Delete ${recording.filename}?`
      );

      if (!confirmed) return;

      try {

        const response = await fetch(
          `${API_BASE_URL}/api/recordings/${encodeURIComponent(recording.filename)}`,
          {
            method: "DELETE"
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.detail || "Delete failed.");
        }

        await loadRecordings();

        if (recordStatus) {
          recordStatus.textContent =
            "??? Recording deleted successfully!";
        }

      } catch (error) {

        console.error("Delete recording error:", error);

        if (recordStatus) {
          recordStatus.textContent =
            "? Could not delete recording.";
        }

      }

    });

    container.append(
  title,
  size,
  audioPlayer,
  languageSelect,
  transcribeButton,
  deleteButton
);

    recordingsList.appendChild(container);

  });

}



/* ==========================================
   15. RECORDING BUTTONS
   ========================================== */

startRecordingBtn?.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  startRecording();
});

stopRecordingBtn?.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  stopRecording();
});

refreshRecordingsBtn?.addEventListener("click", (event) => {
  event.preventDefault();
  event.stopPropagation();
  loadRecordings();
});

if (stopRecordingBtn) {
  stopRecordingBtn.disabled = true;
}


/* ==========================================
   QUIZ GENERATION AND GRADING
   ========================================== */

const generateQuizBtn = document.getElementById("generate-quiz");
const quizStatus = document.getElementById("quiz-status");
const quizResults = document.getElementById("quiz-results");
const savedQuizPreview = document.getElementById("saved-quiz-preview");
const savedQuizStatus = document.getElementById("saved-quiz-status");

let activeQuizResults = quizResults;
let activeQuizStatus = quizStatus;

let activeQuiz = null;

const savedQuizzesList = document.getElementById("saved-quizzes");

async function loadAvailableQuizzes() {
  if (!savedQuizzesList) return;

  const token = localStorage.getItem("voicelearn_access_token");
  savedQuizzesList.replaceChildren();

  const heading = document.createElement("h2");
  heading.textContent = "Your saved quizzes";
  savedQuizzesList.appendChild(heading);

  if (!token) {
    const message = document.createElement("p");
    message.textContent = "Please sign in to view your saved quizzes.";
    savedQuizzesList.appendChild(message);
    return;
  }

  const loading = document.createElement("p");
  loading.textContent = "Loading saved quizzes...";
  savedQuizzesList.appendChild(loading);

  try {
    const response = await fetch(`${API_BASE_URL}/api/quizzes`, {
      headers: {
        "Authorization": `Bearer ${token}`
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not load saved quizzes.");
    }

    savedQuizzesList.replaceChildren(heading);

    const quizzes = Array.isArray(data.quizzes) ? data.quizzes : [];

    if (quizzes.length === 0) {
      const emptyMessage = document.createElement("p");
      emptyMessage.textContent =
        "No saved quizzes yet. Generate a quiz and it will appear here.";
      savedQuizzesList.appendChild(emptyMessage);
      return;
    }

    quizzes.forEach((quiz) => {
      const item = document.createElement("article");
      item.className = "saved-quiz-item";

      const title = document.createElement("h3");
      title.textContent = quiz.title;

      const details = document.createElement("p");
      details.textContent =
        `${quiz.class_name} · ${quiz.question_count} questions`;

      const openButton = document.createElement("button");
      openButton.type = "button";
      openButton.className = "primary-button";
      openButton.textContent = "Open quiz";
      openButton.addEventListener("click", () => openSavedQuiz(quiz.id));

      item.append(title, details, openButton);
      savedQuizzesList.appendChild(item);
    });
  } catch (error) {
    console.error("Saved quizzes error:", error);

    savedQuizzesList.replaceChildren(heading);

    const errorMessage = document.createElement("p");
    errorMessage.textContent = `Could not load quizzes: ${error.message}`;
    savedQuizzesList.appendChild(errorMessage);
  }
}

async function openSavedQuiz(examId) {
  activeQuizResults = savedQuizPreview;
  activeQuizStatus = savedQuizStatus;
  savedQuizzesList.hidden = true;
  const token = localStorage.getItem("voicelearn_access_token");

  if (!token) {
    activeQuizStatus.textContent = "Please sign in first.";
    return;
  }

  activeQuizStatus.textContent = "Opening quiz...";
  activeQuizResults.replaceChildren();
  activeQuizResults.hidden = false;
  activeQuiz = null;

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/quizzes/${examId}`,
      {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not open this quiz.");
    }

    activeQuiz = {
      examId: data.exam_id,
      questions: data.questions
    };

    const heading = document.createElement("h2");
    heading.textContent = data.title || "Saved quiz";
    activeQuizResults.appendChild(heading);

    const backButton = document.createElement("button");
    backButton.type = "button";
    backButton.className = "back-button";
    backButton.textContent = "← Back to saved quizzes";
    backButton.addEventListener("click", () => {
      activeQuiz = null;
      activeQuizResults.replaceChildren();
      activeQuizResults.hidden = true;
      savedQuizzesList.hidden = false;
      activeQuizStatus.textContent = "Choose a quiz to open.";
    });
    activeQuizResults.appendChild(backButton);

    const isTeacher = signedInUser?.role === "teacher";

    if (isTeacher) {
      const notice = document.createElement("p");
      notice.textContent = "Teacher preview — student answers are not being submitted.";
      activeQuizResults.appendChild(notice);
    }

    data.questions.forEach((question, index) => {
      const card = document.createElement("div");
      card.className = "quiz-question";
      card.dataset.questionId = question.id;

      const title = document.createElement("h3");
      title.textContent = `${index + 1}. ${question.question_text}`;
      card.appendChild(title);

      question.options.forEach((option) => {
        if (isTeacher) {
          const optionText = document.createElement("p");
          optionText.textContent = option;
          card.appendChild(optionText);
        } else {
          const label = document.createElement("label");
          label.className = "quiz-option";

          const radio = document.createElement("input");
          radio.type = "radio";
          radio.name = `question-${question.id}`;
          radio.value = option;

          const text = document.createElement("span");
          text.textContent = option;

          label.append(radio, text);
          card.appendChild(label);
        }
      });

      activeQuizResults.appendChild(card);
    });

    if (!isTeacher) {
      const submitButton = document.createElement("button");
      submitButton.type = "button";
      submitButton.textContent = "Submit Quiz";
      submitButton.className = "primary-button";
      submitButton.id = "submit-quiz";
      submitButton.addEventListener("click", submitActiveQuiz);
      activeQuizResults.appendChild(submitButton);
    }

    activeQuizStatus.textContent = isTeacher
      ? "Quiz opened in preview mode."
      : "Quiz opened. Answer the questions and submit when you're ready.";
  } catch (error) {
    console.error("Open saved quiz error:", error);
    activeQuiz = null;
    activeQuizResults.hidden = true;
    savedQuizzesList.hidden = false;
    activeQuizStatus.textContent = `Could not open quiz: ${error.message}`;
  }
}


generateQuizBtn?.addEventListener("click", async () => {
  activeQuizResults = quizResults;
  activeQuizStatus = quizStatus;
  const subject = document.getElementById("quiz-subject")?.value;
  const topic = document.getElementById("quiz-topic")?.value.trim();
  const difficulty = document.getElementById("quiz-difficulty")?.value;
  const count = Number(document.getElementById("quiz-count")?.value);
  const token = localStorage.getItem("voicelearn_access_token");

  if (!subject) {
    quizStatus.textContent = "Please choose a school subject.";
    return;
  }

  if (!token) {
    quizStatus.textContent = "Please sign in first.";
    return;
  }

  generateQuizBtn.disabled = true;
  quizStatus.textContent = "Lumi is creating your quiz...";
  quizResults.hidden = true;
  quizResults.replaceChildren();
  activeQuiz = null;

  try {
    const pdfInput = document.getElementById("quiz-pdf");
    const selectedPdf = pdfInput?.files?.[0];

    let response;

    if (selectedPdf) {
      const formData = new FormData();

      formData.append("file", selectedPdf);
      formData.append("subject", subject);
      formData.append("topic", topic || "");
      formData.append("difficulty", difficulty);
      formData.append("count", String(count));

      quizStatus.textContent = "Lumi is reading your PDF and creating questions...";

      response = await fetch(
        `${API_BASE_URL}/api/quizzes/generate-from-pdf`,
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${token}`
          },
          body: formData
        }
      );
    } else {
      response = await fetch(
        `${API_BASE_URL}/api/quizzes/generate`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            subject,
            topic: topic || null,
            difficulty,
            count
          })
        }
      );
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Quiz generation failed.");
    }

    activeQuiz = {
      examId: data.exam_id,
      questions: data.questions
    };

    const heading = document.createElement("h2");
    heading.textContent = data.title || "Your new quiz";
    quizResults.appendChild(heading);

    if (data.is_partial) {
      const notice = document.createElement("p");
      notice.textContent =
        `Lumi generated ${data.generated_count} of ${data.requested_count} requested questions.`;
      quizResults.appendChild(notice);
    }

    data.questions.forEach((question, index) => {
      const card = document.createElement("div");
      card.className = "quiz-question";
      card.dataset.questionId = question.id;

      const title = document.createElement("h3");
      title.textContent = `${index + 1}. ${question.question_text}`;
      card.appendChild(title);

      question.options.forEach((option, optionIndex) => {
        const label = document.createElement("label");
        label.className = "quiz-option";

        const radio = document.createElement("input");
        radio.type = "radio";
        radio.name = `question-${question.id}`;
        radio.value = option;

        const text = document.createElement("span");
        text.textContent = option;

        label.append(radio, text);
        card.appendChild(label);
      });

      quizResults.appendChild(card);
    });

    const submitButton = document.createElement("button");
    submitButton.type = "button";
    submitButton.textContent = "Submit Quiz";
    submitButton.className = "primary-button";
    submitButton.id = "submit-quiz";

    submitButton.addEventListener("click", submitActiveQuiz);
    quizResults.appendChild(submitButton);

    quizResults.hidden = false;
    quizStatus.textContent = "Your quiz is ready! Answer the questions and submit when you're finished.";
    await loadAvailableQuizzes();

  } catch (error) {
    console.error("Quiz generation error:", error);
    quizStatus.textContent = `Error: ${error.message}`;
  } finally {
    generateQuizBtn.disabled = false;
  }
});

async function submitActiveQuiz() {
  if (!activeQuiz) return;

  const token = localStorage.getItem("voicelearn_access_token");
  const submitButton = document.getElementById("submit-quiz");

  if (!submitButton) {
    console.error("Submit quiz button not found.");
    return;
  }

  const answers = activeQuiz.questions.map((question) => {
    const selected = document.querySelector(
      `input[name="question-${question.id}"]:checked`
    );

    return {
      question_id: question.id,
      answer_text: selected ? selected.value : null
    };
  });

  if (answers.every((answer) => !answer.answer_text)) {
    activeQuizStatus.textContent = "Please answer at least one question first.";
    return;
  }

  submitButton.disabled = true;
  activeQuizStatus.textContent = "Lumi is checking your answers...";

  try {
    const response = await fetch(
      `${API_BASE_URL}/api/quizzes/submit`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          exam_id: activeQuiz.examId,
          answers
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Quiz submission failed.");
    }

    const scoreHeading = document.createElement("h2");
    scoreHeading.textContent =
      `Your score: ${data.score} / ${data.total_points}`;

    const percentage = document.createElement("p");
    percentage.textContent = `${data.percentage}%`;

    const feedbackHeading = document.createElement("h3");
    feedbackHeading.textContent = "Let's review your answers";

    activeQuizResults.replaceChildren(
      scoreHeading,
      percentage,
      feedbackHeading
    );

    data.results.forEach((result, index) => {
      const card = document.createElement("div");
      card.className = "quiz-question";
      card.classList.add(
        result.is_correct ? "quiz-correct" : "quiz-incorrect"
      );

      const title = document.createElement("h3");
      title.textContent =
        `${index + 1}. ${result.question_text}`;

      const yourAnswer = document.createElement("p");
      yourAnswer.textContent =
        `Your answer: ${result.selected_answer || "Not answered"}`;

      const correctAnswer = document.createElement("p");
      correctAnswer.textContent =
        `Correct answer: ${result.correct_answer}`;
const explanation = document.createElement("p");

if (result.explanation) {
  explanation.textContent = `Explanation: ${result.explanation}`;
}
      const status = document.createElement("p");
      status.textContent = result.is_correct
        ? "Correct!"
        : "Not quite - review this concept.";

      card.append(title, yourAnswer, correctAnswer);

if (result.explanation) {
  card.appendChild(explanation);
}

card.appendChild(status);
      quizResults.appendChild(card);
    });

    quizStatus.textContent =
      "Quiz submitted and graded successfully!";

    activeQuiz = null;

  } catch (error) {
    console.error("Quiz submission error:", error);
    quizStatus.textContent = `Error: ${error.message}`;
    submitButton.disabled = false;
  }
}
/* ==========================================
   16. TRANSCRIPTS
   ========================================== */

async function loadTranscripts() {
  if (!transcriptsList) return;

  transcriptsList.textContent = "Loading your transcripts...";

  try {
    const response = await fetch(`${API_BASE_URL}/api/transcripts`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Could not load transcripts.");
    }

    renderTranscripts(data.transcripts || []);

  } catch (error) {
    console.error("Loading transcripts error:", error);
    transcriptsList.textContent =
      "Could not load transcripts. Please check the backend.";
  }
}


function renderTranscripts(transcripts = []) {
  if (!transcriptsList) return;

  transcriptsList.replaceChildren();

  if (transcripts.length === 0) {
    transcriptsList.textContent =
      "No transcripts saved yet. Transcribe a lesson recording to see it here.";
    return;
  }

  transcripts.forEach(item => {
    const card = document.createElement("article");
    card.className = "transcript-item";

    const title = document.createElement("h3");
    title.textContent = item.filename || "Untitled transcript";

    const details = document.createElement("p");
    details.textContent =
      `Language: ${item.language || "Not specified"}`;

    const date = document.createElement("p");
    const parsedDate = item.created_at
      ? new Date(item.created_at)
      : null;

    date.textContent =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? `Saved: ${parsedDate.toLocaleString()}`
        : "Saved date unavailable";

    const content = document.createElement("p");
    content.className = "transcript-content";
    content.textContent = item.transcript || "No transcript text available.";

    card.append(title, details, date, content);
    transcriptsList.appendChild(card);
  });
}


/* TRANSCRIPT PAGE BUTTONS */

refreshTranscriptsBtn?.addEventListener("click", loadTranscripts);

document.getElementById("transcripts-home")?.addEventListener(
  "click",
  () => navigateToPage("home")
);
