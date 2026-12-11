/* Guestbook - messages saved to the owner's own Firebase Realtime Database.
   Settings and the database connection live in config.js (made with setup.html).
   With no database connected it runs in demo mode and says so on the page. */

const CFG = window.GUESTBOOK_CONFIG || {};
const GUESTBOOK_FIREBASE_CONFIG = CFG.firebase || {};

// Check if Firebase is configured
const isFirebaseConfigured = !!(GUESTBOOK_FIREBASE_CONFIG.apiKey && /^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/i.test(GUESTBOOK_FIREBASE_CONFIG.databaseURL || ''));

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
    
    applyConfig();
    await initializeStorage();
    document.getElementById('demo-note').hidden = useFirebase && !!db;
    initForm();
    await loadEntries();
});

// ===== STORAGE INITIALIZATION =====
async function initializeStorage() {
    if (useFirebase) {
        try {
            // Load Firebase SDK dynamically
            await loadFirebaseSDK();
            
            // A named app, so another Firebase app on the same page can never be picked up by mistake.
            const guestbookApp = firebase.apps.find(app => app.name === 'guestbook')
                || firebase.initializeApp(GUESTBOOK_FIREBASE_CONFIG, 'guestbook');
            db = firebase.database(guestbookApp);
        } catch (error) {
            console.warn('Firebase initialization failed, using localStorage:', error);
            useFirebase = false;
            firebaseFailed = true;
        }
    } else {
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

    // Test for the database service itself, not just the firebase namespace.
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
            const site = safeWebsite(website);
            if (website && !site) {
                showMessage('Website must start with http:// or https://', 'error');
                submitBtn.disabled = false;
                submitBtn.textContent = CFG.button || 'SIGN GUESTBOOK';
                return;
            }
            const entry = {
                name: name.slice(0, 50),
                website: site,
                message: message.slice(0, 500),
                timestamp: Date.now()
            };
            
            await saveEntry(entry);
            
            // Reset form
            form.reset();
            charCount.textContent = '0';
            
            showMessage(CFG.thanks || 'Thank you for signing!', 'success');
            loadEntries();
            
        } catch (error) {
            console.error('Error saving entry:', error);
            showMessage('Error saving entry. Please try again.', 'error');
        }
        
        submitBtn.disabled = false;
        submitBtn.textContent = CFG.button || 'SIGN GUESTBOOK';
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
    
    // Only real web addresses become links; anything else (javascript:, junk) is dropped.
    const site = safeWebsite(entry.website);
    if (site) {
        websiteEl.href = site;
        websiteEl.textContent = '► ' + new URL(site).hostname;
    } else {
        websiteEl.remove();
    }
    
    return entryEl;
}

// ===== UTILITY FUNCTIONS =====
function safeWebsite(str) {
    if (!str) return '';
    try {
        const u = new URL(String(str).trim());
        return (u.protocol === 'https:' || u.protocol === 'http:') && u.href.length <= 200 ? u.href : '';
    } catch (e) {
        return '';
    }
}

function applyConfig() {
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    document.title = CFG.title || 'Guestbook';
    set('gb-title', CFG.title || 'Guestbook');
    set('gb-intro', CFG.intro || '');
    set('gb-footer', CFG.footer || '');
    set('submitBtn', CFG.button || 'SIGN GUESTBOOK');
    if (CFG.verseText) {
        set('gb-verse-text', '"' + CFG.verseText + '"');
        set('gb-verse-ref', CFG.verseRef ? ' - ' + CFG.verseRef : '');
        document.getElementById('gb-verse').hidden = false;
    }
    const box = document.getElementById('gb-symbols');
    Array.from(CFG.symbols || '').slice(0, 12).forEach(ch => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'emoji-btn';
        b.dataset.emoji = ch;
        b.textContent = ch;
        box.appendChild(b);
    });
    if (!box.children.length) box.parentElement.hidden = true;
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
