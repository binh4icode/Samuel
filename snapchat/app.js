// --- DOM ELEMENTS: CAMERA & LAYOUT ---
const videoStream = document.getElementById('video-stream');
const captureCanvas = document.getElementById('capture-canvas');
const captureBtn = document.getElementById('capture-btn');
const captureBtnContainer = captureBtn.parentElement;
const bottomChatBtn = document.getElementById('bottom-chat-btn');

const previewModal = document.getElementById('preview-modal');
const photoPreview = document.getElementById('photo-preview');
const videoPreview = document.getElementById('video-preview');
const discardBtn = document.getElementById('discard-btn');
const sendBtn = document.getElementById('send-btn');
const navItems = document.querySelectorAll('.nav-item');
const chatView = document.getElementById('chat-view');

// --- DOM ELEMENTS: PENCIL TOOL & CANVAS ---
const pencilBtn = document.getElementById('pencil-btn');
const drawingCanvas = document.getElementById('drawing-canvas');
const ctx = drawingCanvas.getContext('2d');

// --- DOM ELEMENTS: CHAT INTERFACE ---
const chatListScreen = document.getElementById('chat-list-screen');
const dmScreen = document.getElementById('dm-screen');
const backToListBtn = document.getElementById('back-to-list-btn');
const activeFriendName = document.getElementById('active-friend-name');
const chatMessagesContainer = document.getElementById('chat-messages-container');
const chatTextInput = document.getElementById('chat-text-input');
const sendChatTextBtn = document.getElementById('send-chat-text-btn');

// --- DOM ELEMENTS: FRIENDS SELECTION MODAL ---
const sendToModal = document.getElementById('send-to-modal');
const closeSendModalBtn = document.getElementById('close-send-modal-btn');
const sendFriendsList = document.getElementById('send-friends-list');

// --- STATE MANAGEMENT POOLS ---
let mediaRecorder;
let recordedChunks = [];
let stream;
let useFrontCamera = true;
let isRecording = false;
let pressTimer;

let isDrawingMode = false;
let isDrawing = false;

let activeSelectedFriendId = 0;
let conversationHistory = { 0: [], 1: [], 2: [] };
let pendingSnapDataUrl = ""; // Holds processed image before picker finishes

// Simulated Friends Database
let contactsData = [
    { id: 0, name: "Alex Rivera", handle: "alex_riv", status: "Active now", color: "#ff4757" },
    { id: 1, name: "Jamie Vance", handle: "jvance_up", status: "Active 5m ago", color: "#2ed573" },
    { id: 2, name: "Taylor Smith", handle: "tay_tay", status: "Opened", color: "#1e90ff" }
];

// Conversational AI Keyword System
const chatKeywords = {
    greetings: ["hey", "hi", "hello", "yo", "sup", "whats up"],
    status: ["how are you", "hows it going", "what are you doing", "wyd", "hru"],
    compliments: ["cool", "nice", "awesome", "love it", "great"],
    goodbyes: ["bye", "gtg", "cya", "later"]
};

const botResponses = {
    greetings: [
        "Hey! What's up?",
        "Yo! How's your day going?",
        "Hey there! What are you up to?",
        "Hi! Glad you messaged."
    ],
    status: [
        "Just chilling and working on some stuff. You?",
        "Not much, just hanging out! What about you?",
        "Pretty good day so far! Just listening to some music.",
        "Stuck doing some chores, honestly bored out of my mind haha. You?"
    ],
    thanks: [
        "Haha thanks!",
        "Appreciate it! 🙌",
        "Right?? I thought it was cool too."
    ],
    goodbyes: [
        "Catch ya later!",
        "Bye! Have a good one!",
        "Talk to you later, gtg!"
    ],
    defaultText: [
        "That's wild! Tell me more.",
        "Oh really? I didn't know that!",
        "Haha no way! 😂",
        "Wait, for real?",
        "That sounds awesome. What else is new?"
    ],
    photoReplies: [
        "Omg I love this snapshot! Where are you?",
        "Wow, look at those colors! Check out what I'm looking at right now:",
        "Haha love the drawing on this. Here's my view:",
        "Target acquired! Check out what I just found:"
    ]
};

// --- CORE FUNCTION: INIT CAMERA ---
async function initCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
    }

    const constraints = {
        video: {
            facingMode: useFrontCamera ? "user" : "environment",
            width: { ideal: 1080 },
            height: { ideal: 1920 }
        },
        audio: true
    };

    try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        videoStream.srcObject = stream;
    } catch (err) {
        console.error("Error accessing camera: ", err);
        alert("Camera access is required for this Snapchat clone to work!");
    }
}

// Flip Camera Trigger
document.getElementById('flip-btn').addEventListener('click', () => {
    useFrontCamera = !useFrontCamera;
    initCamera();
});

// --- CORE FUNCTION: CAPTURE PHOTO ---
function takePhoto() {
    const context = captureCanvas.getContext('2d');
    captureCanvas.width = videoStream.videoWidth;
    captureCanvas.height = videoStream.videoHeight;
    
    context.drawImage(videoStream, 0, 0, captureCanvas.width, captureCanvas.height);
    
    const imageDataUrl = captureCanvas.toDataURL('image/jpeg');
    
    photoPreview.src = imageDataUrl;
    photoPreview.classList.remove('hidden');
    videoPreview.classList.add('hidden');
    previewModal.classList.remove('hidden');

    resizeDrawingCanvas();
}

// --- CORE FUNCTION: VIDEO RECORDING ---
function startRecording() {
    isRecording = true;
    recordedChunks = [];
    captureBtnContainer.classList.add('recording');

    mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9' });
    
    mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
            recordedChunks.push(e.data);
        }
    };

    mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        const videoURL = URL.createObjectURL(blob);
        
        videoPreview.src = videoURL;
        videoPreview.classList.remove('hidden');
        photoPreview.classList.add('hidden');
        previewModal.classList.remove('hidden');
        
        drawingCanvas.style.display = "none";
    };

    mediaRecorder.start();
}

function stopRecording() {
    if (!isRecording) return;
    isRecording = false;
    captureBtnContainer.classList.remove('recording');
    mediaRecorder.stop();
}

// Quick link hook to open chat list from the bottom HUD shortcut
bottomChatBtn.addEventListener('click', () => {
    // 1. Update the bottom nav active indicator to highlight the "Chat" tab
    navItems.forEach(i => i.classList.remove('active'));
    document.querySelector('.nav-item:nth-child(2)').classList.add('active'); // Highlights Chat tab

    // 2. Reveal the chat layout and render the fake contact list
    chatView.classList.remove('hidden-view');
    renderContactList();
});

// --- HARDWARE INTERACTION LISTENERS (TAP / HOLD) ---
captureBtn.addEventListener('mousedown', () => {
    pressTimer = setTimeout(() => { startRecording(); }, 400);
});

captureBtn.addEventListener('mouseup', () => {
    clearTimeout(pressTimer);
    if (isRecording) stopRecording();
    else takePhoto();
});

captureBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    pressTimer = setTimeout(() => { startRecording(); }, 400);
});

captureBtn.addEventListener('touchend', (e) => {
    e.preventDefault();
    clearTimeout(pressTimer);
    if (isRecording) stopRecording();
    else takePhoto();
});

discardBtn.addEventListener('click', () => {
    previewModal.classList.add('hidden');
    photoPreview.src = "";
    videoPreview.src = "";
    resetDrawingCanvas();
});

// --- PENCIL DRAWING MECHANICS ---
function resizeDrawingCanvas() {
    drawingCanvas.style.display = "block";
    drawingCanvas.width = previewModal.clientWidth;
    drawingCanvas.height = previewModal.clientHeight;
    
    ctx.strokeStyle = "#fffc00"; 
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
}

pencilBtn.addEventListener('click', (e) => {
    e.stopPropagation(); // Stops sketch overlay click pass-through bugs
    if (photoPreview.classList.contains('hidden')) return;

    isDrawingMode = !isDrawingMode;

    if (isDrawingMode) {
        pencilBtn.classList.add('active');
        drawingCanvas.style.pointerEvents = "auto"; 
    } else {
        pencilBtn.classList.remove('active');
        drawingCanvas.style.pointerEvents = "none"; 
    }
});

function getCoordinates(e) {
    const rect = drawingCanvas.getBoundingClientRect();
    if (e.touches && e.touches.length > 0) {
        return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    } else {
        return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
}

function startDrawPath(e) {
    if (!isDrawingMode) return;
    isDrawing = true;
    const coords = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
}

function drawPath(e) {
    if (!isDrawing || !isDrawingMode) return;
    e.preventDefault(); 
    const coords = getCoordinates(e);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
}

function endDrawPath() { isDrawing = false; }

function resetDrawingCanvas() {
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    isDrawingMode = false;
    pencilBtn.classList.remove('active');
    drawingCanvas.style.pointerEvents = "none";
}

drawingCanvas.addEventListener('mousedown', startDrawPath);
drawingCanvas.addEventListener('mousemove', drawPath);
window.addEventListener('mouseup', endDrawPath);

drawingCanvas.addEventListener('touchstart', startDrawPath);
drawingCanvas.addEventListener('touchmove', drawPath, { passive: false });
window.addEventListener('touchend', endDrawPath);

// --- TAB NAVIGATION SWITCHER ---
navItems.forEach(item => {
    item.addEventListener('click', () => {
        navItems.forEach(i => i.classList.remove('active'));
        item.classList.add('active');

        const label = item.querySelector('span').textContent.toLowerCase();
        if (label === 'chat') {
            chatView.classList.remove('hidden-view');
            renderContactList();
        } else {
            chatView.classList.add('hidden-view');
            dmScreen.classList.add('hidden-view');
        }
    });
});

// --- CHAT INTERFACE FUNCTIONS ---
function renderContactList() {
    chatListScreen.innerHTML = "";
    contactsData.forEach(friend => {
        const row = document.createElement('div');
        row.className = "chat-item-row";
        row.innerHTML = `
            <div class="friend-avatar" style="background-color: ${friend.color}">${friend.name[0]}</div>
            <div class="friend-info">
                <h4>${friend.name}</h4>
                <p>${friend.status}</p>
            </div>
        `;
        row.addEventListener('click', () => openDirectConversation(friend.id));
        chatListScreen.appendChild(row);
    });
}

function openDirectConversation(friendId) {
    activeSelectedFriendId = friendId;
    const clientRecord = contactsData.find(f => f.id === friendId);
    activeFriendName.textContent = clientRecord.name;
    
    dmScreen.classList.remove('hidden-view');
    renderMessages();
}

backToListBtn.addEventListener('click', () => {
    dmScreen.classList.add('hidden-view');
    renderContactList();
});

function renderMessages() {
    chatMessagesContainer.innerHTML = "";
    const activeStream = conversationHistory[activeSelectedFriendId] || [];
    
    activeStream.forEach(msg => {
        const bubble = document.createElement('div');
        bubble.className = `msg-bubble ${msg.type}`;
        
        if (msg.text) {
            bubble.textContent = msg.text;
        } else if (msg.imageSrc) {
            const img = document.createElement('img');
            img.src = msg.imageSrc;
            img.className = "chat-media-img";
            bubble.appendChild(img);
        }
        
        chatMessagesContainer.appendChild(bubble);
    });
    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
}

// --- CONTEXT CONVERSATION SMART ENGINE ---
// --- NEW UTILITY: SAFE MATH EVALUATOR ---
function tryEvaluateMath(text) {
    // Regular expression checking for basic equations: numbers followed by +, -, *, or / and another number
    const mathRegex = /(\d+)\s*([\+\-\*\/])\s*(\d+)/;
    const match = text.match(mathRegex);
    
    if (match) {
        const num1 = parseInt(match[1], 10);
        const operator = match[2];
        const num2 = parseInt(match[3], 10);
        
        switch (operator) {
            case '+': return num1 + num2;
            case '-': return num1 - num2;
            case '*': return num1 * num2;
            case '/': return num2 !== 0 ? (num1 / num2).toFixed(1) : "infinity (can't divide by zero!)";
            default: return null;
        }
    }
    return null;
}

// --- UPGRADED CONTEXT CONVERSATION SMART ENGINE ---
function pushSystemBotReply(targetId, userMessageText = null, isPhoto = false) {
    const matchingFriend = contactsData.find(f => f.id === targetId);
    let replyText = "";
    let shouldSendPhoto = false;

    if (isPhoto) {
        replyText = botResponses.photoReplies[Math.floor(Math.random() * botResponses.photoReplies.length)];
        shouldSendPhoto = true; 
    } else if (userMessageText) {
        const lowerText = userMessageText.toLowerCase().trim();

        // 1. Check if the user is asking a basic math equation
        const mathResult = tryEvaluateMath(lowerText);
        if (mathResult !== null) {
            replyText = `That's easy, it's ${mathResult}! Six Seven math skills right there. 😎`;
        }
        // 2. Check for Greetings
        else if (chatKeywords.greetings.some(keyword => lowerText.includes(keyword))) {
            replyText = botResponses.greetings[Math.floor(Math.random() * botResponses.greetings.length)];
        } 
        // 3. Check for Status Questions ("how are you", "wyd")
        else if (chatKeywords.status.some(keyword => lowerText.includes(keyword))) {
            replyText = botResponses.status[Math.floor(Math.random() * botResponses.status.length)];
        } 
        // 4. Check for Compliments
        else if (chatKeywords.compliments.some(keyword => lowerText.includes(keyword))) {
            replyText = botResponses.thanks[Math.floor(Math.random() * botResponses.thanks.length)];
        } 
        // 5. Check for Goodbyes
        else if (chatKeywords.goodbyes.some(keyword => lowerText.includes(keyword))) {
            replyText = botResponses.goodbyes[Math.floor(Math.random() * botResponses.goodbyes.length)];
        } 
        // 6. Handle General Questions ("why", "what", "who", "?")
        else if (lowerText.includes('?') || lowerText.startsWith('what') || lowerText.startsWith('why') || lowerText.startsWith('how')) {
            const questionReplies = [
                "Hmm, honestly I'm not totally sure about that one! Let me look it up.",
                "Good question! Idk though, what do you think?",
                "Haha that depends! Tell me what you think first.",
                "Wait, why are you asking me that right now? 😂"
            ];
            replyText = questionReplies[Math.floor(Math.random() * questionReplies.length)];
        }
        // 7. Fallback standard small talk conversations
        else {
            replyText = botResponses.defaultText[Math.floor(Math.random() * botResponses.defaultText.length)];
            if (Math.random() > 0.7) shouldSendPhoto = true; 
        }
    }

    // Text Delivery Delay Layout
    setTimeout(() => {
        conversationHistory[targetId].push({ type: 'incoming', text: replyText });
        matchingFriend.status = "Received a response";
        if (!dmScreen.classList.contains('hidden-view') && activeSelectedFriendId === targetId) {
            renderMessages();
        }
    }, 1000 + (Math.random() * 600));

    // Photo Delivery Delay
    if (shouldSendPhoto) {
        const cacheBuster = Math.floor(Math.random() * 100000);
        const mockRandomImageUrl = `https://picsum.photos/400/600?random=${cacheBuster}`;

        setTimeout(() => {
            conversationHistory[targetId].push({ type: 'incoming', imageSrc: mockRandomImageUrl });
            matchingFriend.status = "New Snap 🟡";
            if (!dmScreen.classList.contains('hidden-view') && activeSelectedFriendId === targetId) {
                renderMessages();
            }
        }, 2600 + (Math.random() * 800));
    }
}

// --- SUBMIT UTILITY ACTIONS ---
function fireTextChatOutbound() {
    const rawVal = chatTextInput.value.trim();
    if (!rawVal) return;
    
    conversationHistory[activeSelectedFriendId].push({ type: 'outgoing', text: rawVal });
    chatTextInput.value = "";
    renderMessages();
    
    pushSystemBotReply(activeSelectedFriendId, rawVal, false);
}

sendChatTextBtn.addEventListener('click', fireTextChatOutbound);
chatTextInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') fireTextChatOutbound(); });

// Step 1: Click primary yellow "Send To" inside image modal
sendBtn.addEventListener('click', () => {
    if (!photoPreview.classList.contains('hidden')) {
        const renderMergeCanvas = document.createElement('canvas');
        renderMergeCanvas.width = captureCanvas.width;
        renderMergeCanvas.height = captureCanvas.height;
        const mergeCtx = renderMergeCanvas.getContext('2d');
        
        mergeCtx.drawImage(captureCanvas, 0, 0);
        mergeCtx.drawImage(drawingCanvas, 0, 0, renderMergeCanvas.width, renderMergeCanvas.height);
        
        pendingSnapDataUrl = renderMergeCanvas.toDataURL('image/jpeg');
    } else {
        pendingSnapDataUrl = photoPreview.src;
    }
    
    // Open picker window instead of auto-sending
    renderSendToFriendsList();
    sendToModal.classList.remove('hidden');
});

closeSendModalBtn.addEventListener('click', () => {
    sendToModal.classList.add('hidden');
    pendingSnapDataUrl = "";
});

// Step 2: Render picker items
function renderSendToFriendsList() {
    sendFriendsList.innerHTML = "";
    contactsData.forEach(friend => {
        const row = document.createElement('div');
        row.className = "send-friend-row";
        row.innerHTML = `
            <div class="friend-avatar" style="background-color: ${friend.color}; color: #fff; margin-right: 15px;">${friend.name[0]}</div>
            <div class="friend-info">
                <h4 style="color: #000;">${friend.name}</h4>
                <p style="color: #666; font-size: 12px;">@${friend.handle}</p>
            </div>
        `;
        row.addEventListener('click', () => {
            executeFinalSnapDelivery(friend.id);
        });
        sendFriendsList.appendChild(row);
    });
}

// Step 3: Finalize click action and route channels
function executeFinalSnapDelivery(chosenFriendId) {
    conversationHistory[chosenFriendId].push({ type: 'outgoing', imageSrc: pendingSnapDataUrl });
    contactsData.find(f => f.id === chosenFriendId).status = "Delivered Snap";
    
    sendToModal.classList.add('hidden');
    previewModal.classList.add('hidden');
    resetDrawingCanvas();
    pendingSnapDataUrl = ""; 
    
    navItems.forEach(i => i.classList.remove('active'));
    document.querySelector('.nav-item:nth-child(2)').classList.add('active');
    chatView.classList.remove('hidden-view');
    
    openDirectConversation(chosenFriendId);
    pushSystemBotReply(chosenFriendId, null, true);
}

// App Entry Execution
window.addEventListener('DOMContentLoaded', initCamera);