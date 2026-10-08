// ===== GUESTBOOK CONFIGURATION =====
// 
// SETUP INSTRUCTIONS:
// 1. Go to https://firebase.google.com/ and create a free account
// 2. Create a new project (any name)
// 3. Go to "Build" > "Realtime Database" and create a database
// 4. Set rules to allow read/write (for testing):
//    {
//      "rules": {
//        ".read": true,
//        ".write": true
//      }
//    }
// 5. Go to Project Settings > General > Your apps > Add web app
// 6. Copy your config values below
//
// For better security, set these rules instead:
// {
//   "rules": {
//     "guestbook": {
//       ".read": true,
//       ".write": "newData.hasChildren(['name', 'message', 'timestamp'])"
//     }
//   }
// }

const GUESTBOOK_FIREBASE_CONFIG = {
    // Paste your Firebase web app config here. Until you do, the guestbook
    // runs in demo mode and keeps entries in this browser's localStorage.
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT.firebaseapp.com",
    databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
    projectId: "YOUR_PROJECT",
    storageBucket: "YOUR_PROJECT.appspot.com",
    messagingSenderId: "",
    appId: ""
};

// Check if Firebase is configured
const isFirebaseConfigured = GUESTBOOK_FIREBASE_CONFIG.apiKey !== "YOUR_API_KEY";

// ===== STORAGE MODE =====
// Uses Firebase if configured, otherwise falls back to localStorage (demo mode)
let useFirebase = isFirebaseConfigured;
let firebaseFailed = false;
let db = null;

// ===== INITIALIZATION =====
document.addEventListener('DOMContentLoaded', async () => {
    // Check for embed mode (loaded in iframe)
    if (window.location.search.includes('embed=true') || window.self !== window.top) {
        document.body.classList.add('embed-mode');
    }
    
    await initializeStorage();
    initForm();
    await loadEntries();
});

// ===== STORAGE INITIALIZATION =====
async function initializeStorage() {
    if (useFirebase) {
        try {
            // Load Firebase SDK dynamically
            await loadFirebaseSDK();
            
            // Name the app 'guestbook'. The account widget (auth.js) creates its own
            // named app on a different Firebase project, so a bare apps.length check
            // would skip init here and point the database at the wrong project.
            const guestbookApp = firebase.apps.find(app => app.name === 'guestbook')
                || firebase.initializeApp(GUESTBOOK_FIREBASE_CONFIG, 'guestbook');
            db = firebase.database(guestbookApp);
            console.log('✟ Guestbook: Firebase connected');
        } catch (error) {
            console.warn('Firebase initialization failed, using localStorage:', error);
            useFirebase = false;
            firebaseFailed = true;
        }
    } else {
        console.log('✟ Guestbook: Using localStorage (demo mode)');
        console.log('To enable cloud storage, configure Firebase in guestbook.js');
    }
}

// Load Firebase SDK
function loadFirebaseSDK() {
    const SDK_BASE = 'https://www.gstatic.com/firebasejs/9.22.0/';

    const loadScript = (src) => new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
    });

    // Another script on the page (an account widget, say) may already have loaded
    // firebase-app-compat without the database service, so test for the service.
    // Test for what we actually use, or we skip loading the database SDK and
    // firebase.database() throws straight into the localStorage fallback.
    if (typeof firebase !== 'undefined' && typeof firebase.database === 'function') {
        return Promise.resolve();
    }

    const appLoaded = typeof firebase === 'undefined'
        ? loadScript(SDK_BASE + 'firebase-app-compat.js')
        : Promise.resolve();

    return appLoaded.then(() => loadScript(SDK_BASE + 'firebase-database-compat.js'));
}

// ===== FORM HANDLING =====
function initForm() {
    const form = document.getElementById('guestbookForm');
    const messageInput = document.getElementById('guestMessage');
    const charCount = document.getElementById('charCount');
    const emojiButtons = document.querySelectorAll('.emoji-btn');
    
    // Character counter
    messageInput.addEventListener('input', () => {
        charCount.textContent = messageInput.value.length;
    });
    
    // Emoji buttons
    emojiButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const emoji = btn.dataset.emoji;
            const cursorPos = messageInput.selectionStart;
            const textBefore = messageInput.value.substring(0, cursorPos);
            const textAfter = messageInput.value.substring(cursorPos);
            
            messageInput.value = textBefore + emoji + textAfter;
            messageInput.focus();
            messageInput.selectionStart = messageInput.selectionEnd = cursorPos + emoji.length;
            charCount.textContent = messageInput.value.length;
        });
    });
    
    // Form submission
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const submitBtn = document.getElementById('submitBtn');
        const name = document.getElementById('guestName').value.trim();
        const website = document.getElementById('guestWebsite').value.trim();
        const message = document.getElementById('guestMessage').value.trim();
        
        if (!name || !message) {
            showMessage('Please fill in required fields', 'error');
            return;
        }
        
        // Disable button during submission
        submitBtn.disabled = true;
        submitBtn.textContent = 'SENDING...';
        
        try {
            const entry = {
                name: sanitizeInput(name),
                website: website ? sanitizeInput(website) : '',
                message: sanitizeInput(message),
                timestamp: Date.now()
            };
            
            await saveEntry(entry);
            
            // Reset form
            form.reset();
            charCount.textContent = '0';
            
            showMessage('✟ Thank you for signing! God bless! ✟', 'success');
            loadEntries();
            
        } catch (error) {
            console.error('Error saving entry:', error);
            showMessage('Error saving entry. Please try again.', 'error');
        }
        
        submitBtn.disabled = false;
        submitBtn.textContent = '✟ SIGN GUESTBOOK ✟';
    });
}

// ===== DATA OPERATIONS =====
async function saveEntry(entry) {
    if (useFirebase && db) {
        // Save to Firebase
        return db.ref('guestbook').push(entry);
    } else {
        // Save to localStorage
        const entries = JSON.parse(localStorage.getItem('guestbook_entries') || '[]');
        entry.id = 'local_' + Date.now();
        entries.unshift(entry);
        localStorage.setItem('guestbook_entries', JSON.stringify(entries));
        return Promise.resolve();
    }
}

async function loadEntries() {
    const entriesContainer = document.getElementById('guestbookEntries');
    const entryCountEl = document.getElementById('entryCount');
    
    try {
        let entries = [];
        
        if (useFirebase && db) {
            // Load from Firebase
            const snapshot = await db.ref('guestbook').orderByChild('timestamp').limitToLast(100).once('value');
            const data = snapshot.val();
            
            if (data) {
                entries = Object.keys(data).map(key => ({
                    id: key,
                    ...data[key]
                })).reverse(); // Most recent first
            }
        } else {
            // Load from localStorage
            entries = JSON.parse(localStorage.getItem('guestbook_entries') || '[]');
        }
        
        // Update entry count
        entryCountEl.textContent = `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`;
        
        // Render entries
        if (entries.length === 0 && firebaseFailed) {
            entriesContainer.innerHTML = `
                <div class="no-entries">
                    <span class="icon">✗</span>
                    <p>Couldn't reach the guestbook. Please refresh.</p>
                </div>
            `;
        } else if (entries.length === 0) {
            entriesContainer.innerHTML = `
                <div class="no-entries">
                    <span class="icon">✎</span>
                    <p>No entries yet. Be the first to sign!</p>
                </div>
            `;
        } else {
            entriesContainer.innerHTML = '';
            entries.forEach(entry => {
                entriesContainer.appendChild(createEntryElement(entry));
            });
        }
        
    } catch (error) {
        console.error('Error loading entries:', error);
        entriesContainer.innerHTML = `
            <div class="no-entries">
                <span class="icon">✗</span>
                <p>Error loading entries. Please refresh.</p>
            </div>
        `;
    }
}

function createEntryElement(entry) {
    const template = document.getElementById('entryTemplate');
    const clone = template.content.cloneNode(true);
    
    const entryEl = clone.querySelector('.guestbook-entry');
    const nameEl = clone.querySelector('.entry-name');
    const dateEl = clone.querySelector('.entry-date');
    const messageEl = clone.querySelector('.entry-message');
    const websiteEl = clone.querySelector('.entry-website');
    
    nameEl.textContent = entry.name;
    dateEl.textContent = formatDate(entry.timestamp);
    messageEl.textContent = entry.message;
    
    if (entry.website) {
        websiteEl.href = entry.website;
        websiteEl.textContent = '► ' + new URL(entry.website).hostname;
    } else {
        websiteEl.remove();
    }
    
    return entryEl;
}

// ===== UTILITY FUNCTIONS =====
function sanitizeInput(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function formatDate(timestamp) {
    const date = new Date(timestamp);
    const options = { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    };
    return date.toLocaleDateString('en-US', options);
}

function showMessage(text, type) {
    // Remove existing messages
    document.querySelectorAll('.message-popup').forEach(el => el.remove());
    
    const popup = document.createElement('div');
    popup.className = `message-popup ${type}`;
    popup.textContent = text;
    document.body.appendChild(popup);
    
    setTimeout(() => {
        popup.remove();
    }, 3000);
}

// ===== REAL-TIME UPDATES (Firebase only) =====
function enableRealtimeUpdates() {
    if (useFirebase && db) {
        db.ref('guestbook').on('child_added', (snapshot) => {
            // Reload entries when new one is added
            loadEntries();
        });
    }
}
