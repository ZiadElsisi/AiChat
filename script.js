// DOM Elements
const loginScreen = document.getElementById('login-screen');
const chatScreen = document.getElementById('chat-screen');
const clearBtn = document.getElementById('clear-btn');
const logoutBtn = document.getElementById('logout-btn');
const messageForm = document.getElementById('message-form');
const messageInput = document.getElementById('message-input');
const messagesContainer = document.getElementById('messages-container');
const loginForm = document.getElementById('login-form');
const usernameInput = document.getElementById('username-input');
const apiKeyInput = document.getElementById('api-key-input');

// State
let currentUser = localStorage.getItem('chat_username') || '';
let apiKey = localStorage.getItem('chat_api_key') || '';

// Init
if (currentUser) {
    showChat();
}

// Login Handler
if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = usernameInput.value.trim();
        const key = apiKeyInput.value.trim();

        if (username) {
            currentUser = username;
            localStorage.setItem('chat_username', currentUser);

            if (key) {
                apiKey = key;
                localStorage.setItem('chat_api_key', apiKey);
            }

            showChat();
        }
    });
}

// Logout Handler
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        currentUser = '';
        // We don't clear API key so they don't have to re-enter it every time
        localStorage.removeItem('chat_username');
        if (loginScreen) loginScreen.classList.add('active');
        chatScreen.classList.remove('active');
    });
}

// Clear Chat Handler
clearBtn.addEventListener('click', () => {
    const enteredKey = prompt('Please enter your API Key to confirm clearing the chat:');

    if (!enteredKey) return; // User cancelled

    if (enteredKey === apiKey) {
        fetch('/api/messages', { method: 'DELETE' })
            .then(() => {
                loadMessages();
                alert('Chat history cleared.');
            })
            .catch(err => console.error('Failed to clear chat:', err));
    } else {
        alert('Incorrect API Key. Chat was not cleared.');
    }
});

// Show Chat Screen
function showChat() {
    loginScreen.classList.remove('active');
    chatScreen.classList.add('active');
    loadMessages();
    scrollToBottom();
}

// Listen for storage changes (Sync between tabs) - REMOVED in favor of polling
// window.addEventListener('storage', (e) => { ... });

// Polling for new messages
setInterval(loadMessages, 3000);

// Send Message
messageForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = messageInput.value.trim();
    if (!text) return;

    // 1. Add User Message
    await addMessage({ user: currentUser, text, isAi: false });
    messageInput.value = '';

    // 2. Call AI
    if (apiKey) {
        try {
            const messages = await getMessages();
            // Prepare context (last 10 messages)
            const history = messages.slice(-10).map(m => ({
                role: m.isAi ? "assistant" : "user",
                content: m.isAi ? m.text : `${m.user}: ${m.text}`
            }));

            const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    messages: [
                        { role: "system", content: "You are a helpful AI assistant in a group chat. Be brief and friendly." },
                        ...history
                    ],
                    model: "openai/gpt-oss-20b",
                    stream: false,
                    temperature: 0.7
                })
            });

            const data = await response.json();

            if (data.choices && data.choices[0]) {
                const aiText = data.choices[0].message.content;
                await addMessage({ user: "Grok", text: aiText, isAi: true });
            } else {
                console.error("Grok API Error:", data);
                await addMessage({ user: "System", text: "Error calling Grok. Check console.", isAi: true });
            }

        } catch (error) {
            console.error("Failed to call Grok API:", error);
            await addMessage({ user: "System", text: "Failed to connect to Grok.", isAi: true });
        }
    }
});

// Helper: Get Messages from Server
async function getMessages() {
    try {
        const res = await fetch('/api/messages');
        return await res.json();
    } catch (err) {
        console.error('Failed to fetch messages:', err);
        return [];
    }
}

// Helper: Add Message to Server
async function addMessage(msg) {
    msg.timestamp = new Date().toISOString();
    try {
        await fetch('/api/messages', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(msg)
        });
        loadMessages(); // Re-render
    } catch (err) {
        console.error('Failed to send message:', err);
    }
}

// State for polling optimization
let lastMessagesJSON = '';

// Render Messages
async function loadMessages() {
    const messages = await getMessages();
    const currentJSON = JSON.stringify(messages);

    // Only re-render if data has changed
    if (currentJSON === lastMessagesJSON) {
        return;
    }

    // Update cache
    lastMessagesJSON = currentJSON;

    messagesContainer.innerHTML = '';

    if (messages.length === 0) {
        messagesContainer.innerHTML = '<div class="message system-message"><p>No messages yet. Start chatting!</p></div>';
        return;
    }

    messages.forEach(msg => {
        const div = document.createElement('div');
        const isOwn = msg.user === currentUser;

        div.className = `message ${isOwn ? 'own' : 'other'}`;

        const senderHtml = !isOwn ? `<span class="message-sender">${msg.user}</span>` : '';

        // Use marked.parse for Markdown rendering
        div.innerHTML = `
            ${senderHtml}
            <div class="message-content">${marked.parse(msg.text)}</div>
        `;

        messagesContainer.appendChild(div);
    });

    scrollToBottom();
}

function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Configure marked options
marked.setOptions({
    breaks: true, // Enable line breaks
    gfm: true     // Enable GitHub Flavored Markdown
});
