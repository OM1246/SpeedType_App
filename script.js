const typingArea = document.getElementById('typing-area');
const inputField = document.getElementById('input-field');
const timeDisplay = document.getElementById('time');
const wpmDisplay = document.getElementById('wpm');
const accuracyDisplay = document.getElementById('accuracy');
const footerMsg = document.querySelector('footer p');

// New UI Elements
const difficultySelect = document.getElementById('difficulty-select');
const themeSelect = document.getElementById('theme-select');
const caretSelect = document.getElementById('caret-select');
const soundToggle = document.getElementById('sound-toggle');
const customTextBtn = document.getElementById('custom-text-btn');
const virtualKeyboard = document.getElementById('virtual-keyboard');
const cursor = document.getElementById('cursor');

// Modals
const resultsModal = document.getElementById('results-modal');
const customTextModal = document.getElementById('custom-text-modal');
const customTextInput = document.getElementById('custom-text-input');
const useCustomTextBtn = document.getElementById('use-custom-text-btn');
const cancelCustomTextBtn = document.getElementById('cancel-custom-text-btn');
const restartBtn = document.getElementById('restart-btn');

// Results Elements
const resWpm = document.getElementById('result-wpm');
const resAcc = document.getElementById('result-acc');
const resMistakes = document.getElementById('result-mistakes');
const resHighScore = document.getElementById('result-highscore');

// Data
const paragraphs = {
    normal: [
        "The quick brown fox jumps over the lazy dog. This is a classic pangram that contains every letter of the alphabet.",
        "In the world of software development, debugging is like being the detective in a crime movie where you are also the murderer.",
        "To be or not to be, that is the question: Whether 'tis nobler in the mind to suffer the slings and arrows of outrageous fortune.",
        "A retro terminal aesthetic brings back memories of the early days of computing, where green screens and command lines ruled the world.",
        "Speed typing requires not just fast fingers but also a focused mind. Accuracy is just as important as speed in the long run."
    ],
    easy: [
        "the quick brown fox jumps over the lazy dog",
        "hello world this is a simple typing test",
        "coding is fun and rewarding",
        "keep practicing to improve your speed",
        "simple sentences are easier to type"
    ],
    hard: [
        "function init() { console.log('Hello World'); return true; }",
        "const regex = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,6}$/;",
        "<div><span class='error'>Error: 404 Not Found</span></div>",
        "SELECT * FROM users WHERE id = 12345 AND active = 1;",
        "background: linear-gradient(90deg, rgba(2,0,36,1) 0%, rgba(9,9,121,1) 35%);"
    ]
};

// State
let timer;
let maxTime = 60;
let timeLeft = maxTime;
let charIndex = 0;
let mistakes = 0;
let isTyping = false;
let currentDifficulty = 'normal';
let useCustomText = false;
let customTextContent = "";
let soundEnabled = true;
let audioCtx = null;

// --- Sound Engine ---
function playSound(type) {
    if (!soundEnabled) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'click') {
        // Mechanical click sound (short, high pitch, decay)
        osc.type = 'square';
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(300, audioCtx.currentTime + 0.05);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
    } else if (type === 'error') {
        // Error buzz (low saw, longer)
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(150, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(100, audioCtx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    }
}

// --- Virtual Keyboard ---
const keys = [
    "qwertyuiop[]\\",
    "asdfghjkl;'",
    "zxcvbnm,./"
];

function initKeyboard() {
    virtualKeyboard.innerHTML = '';
    keys.forEach(rowChars => {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'keyboard-row';
        rowChars.split('').forEach(char => {
            const keyDiv = document.createElement('div');
            keyDiv.className = 'key';
            keyDiv.innerText = char.toUpperCase();
            keyDiv.dataset.key = char;
            rowDiv.appendChild(keyDiv);
        });
        virtualKeyboard.appendChild(rowDiv);
    });
    // Add spacebar
    const spaceRow = document.createElement('div');
    spaceRow.className = 'keyboard-row';
    const spaceKey = document.createElement('div');
    spaceKey.className = 'key space';
    spaceKey.innerText = "SPACE";
    spaceKey.dataset.key = " ";
    spaceRow.appendChild(spaceKey);
    virtualKeyboard.appendChild(spaceRow);
}

function highlightKey(char) {
    const allKeys = virtualKeyboard.querySelectorAll('.key');
    allKeys.forEach(k => k.classList.remove('active'));
    
    if (!char) return;
    
    let targetKey = char.toLowerCase();
    if (targetKey === ' ') targetKey = ' ';
    
    const keyEl = Array.from(allKeys).find(k => k.dataset.key === targetKey);
    if (keyEl) keyEl.classList.add('active');
}

// --- Game Logic ---
function loadParagraph() {
    let text = "";
    if (useCustomText && customTextContent) {
        text = customTextContent;
    } else {
        const pool = paragraphs[currentDifficulty];
        const randIndex = Math.floor(Math.random() * pool.length);
        text = pool[randIndex];
    }

    typingArea.innerHTML = "";
    text.split("").forEach(char => {
        let span = `<span>${char}</span>`;
        typingArea.innerHTML += span;
    });
    
    // Re-append cursor
    typingArea.appendChild(cursor);
    
    const firstSpan = typingArea.querySelectorAll("span")[0];
    if (firstSpan) {
        firstSpan.classList.add("active");
        highlightKey(firstSpan.innerText);
    }
    
    document.addEventListener("keydown", () => inputField.focus());
    typingArea.addEventListener("click", () => inputField.focus());
}

function initTyping() {
    let characters = typingArea.querySelectorAll("span");
    let typedChar = inputField.value.split("")[charIndex];

    if (charIndex < characters.length && timeLeft > 0) {
        if (!isTyping) {
            timer = setInterval(initTimer, 1000);
            isTyping = true;
            footerMsg.style.display = 'none';
        }

        if (typedChar == null) { // Backspace
            if (charIndex > 0) {
                charIndex--;
                if (characters[charIndex].classList.contains("incorrect")) {
                    mistakes--;
                }
                characters[charIndex].classList.remove("correct", "incorrect");
            }
        } else {
            if (characters[charIndex].innerText === typedChar) {
                characters[charIndex].classList.add("correct", "bloom");
                playSound('click');
            } else {
                mistakes++;
                characters[charIndex].classList.add("incorrect");
                typingArea.classList.add("shake");
                setTimeout(() => typingArea.classList.remove("shake"), 200);
                playSound('error');
            }
            charIndex++;
        }

        characters.forEach(span => span.classList.remove("active"));
        if (charIndex < characters.length) {
             characters[charIndex].classList.add("active");
             highlightKey(characters[charIndex].innerText);
        } else {
            highlightKey(null);
            // End of text - finish game early
            clearInterval(timer);
            finishGame();
        }

        let wpm = Math.round(((charIndex - mistakes)  / 5) / (maxTime - timeLeft) * 60);
        wpm = wpm < 0 || !wpm || wpm === Infinity ? 0 : wpm;
        
        let accuracy = Math.floor(((charIndex - mistakes) / charIndex) * 100);
        accuracy = isNaN(accuracy) ? 100 : accuracy;

        wpmDisplay.innerText = wpm;
        accuracyDisplay.innerText = accuracy;
    } else if (timeLeft === 0) {
        clearInterval(timer);
        finishGame();
    }   
}

function initTimer() {
    if (timeLeft > 0) {
        timeLeft--;
        timeDisplay.innerText = timeLeft;
        let wpm = Math.round(((charIndex - mistakes)  / 5) / (maxTime - timeLeft) * 60);
        wpmDisplay.innerText = wpm;
    } else {
        finishGame();
    }
}

function finishGame() {
    clearInterval(timer);
    inputField.value = "";
    
    const wpm = wpmDisplay.innerText;
    const acc = accuracyDisplay.innerText;
    
    // Save High Score
    const savedScore = localStorage.getItem('speedtype_highscore') || 0;
    if (parseInt(wpm) > parseInt(savedScore)) {
        localStorage.setItem('speedtype_highscore', wpm);
    }

    // Show Results
    resWpm.innerText = wpm;
    resAcc.innerText = acc;
    resMistakes.innerText = mistakes;
    resHighScore.innerText = localStorage.getItem('speedtype_highscore');
    
    resultsModal.classList.remove('hidden');
}

function resetGame() {
    loadParagraph();
    clearInterval(timer);
    timeLeft = maxTime;
    charIndex = mistakes = 0;
    isTyping = false;
    timeDisplay.innerText = timeLeft;
    wpmDisplay.innerText = 0;
    accuracyDisplay.innerText = 100;
    inputField.value = "";
    footerMsg.style.display = 'block';
    resultsModal.classList.add('hidden');
    
    // Reset classes
    const characters = typingArea.querySelectorAll("span");
    characters.forEach(span => span.classList.remove("correct", "incorrect", "active", "bloom"));
    if (characters.length > 0) {
        characters[0].classList.add("active");
        highlightKey(characters[0].innerText);
    }
}

// --- Event Listeners ---
inputField.addEventListener("input", initTyping);

// Settings
difficultySelect.addEventListener('change', (e) => {
    currentDifficulty = e.target.value;
    useCustomText = false;
    resetGame();
    inputField.focus();
});

themeSelect.addEventListener('change', (e) => {
    document.body.className = '';
    if (e.target.value !== 'green') {
        document.body.classList.add(`theme-${e.target.value}`);
    }
    localStorage.setItem('speedtype_theme', e.target.value);
    inputField.focus();
});

caretSelect.addEventListener('change', (e) => {
    cursor.className = 'cursor'; // Reset
    if (e.target.value !== 'block') {
        cursor.classList.add(e.target.value);
    }
    localStorage.setItem('speedtype_caret', e.target.value);
    inputField.focus();
});

soundToggle.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundToggle.innerText = soundEnabled ? "ON" : "OFF";
    inputField.focus();
});

// Custom Text
customTextBtn.addEventListener('click', () => {
    customTextModal.classList.remove('hidden');
    customTextInput.focus();
});

useCustomTextBtn.addEventListener('click', () => {
    if (customTextInput.value.trim().length > 0) {
        customTextContent = customTextInput.value.trim();
        useCustomText = true;
        customTextModal.classList.add('hidden');
        resetGame();
    }
});

cancelCustomTextBtn.addEventListener('click', () => {
    customTextModal.classList.add('hidden');
    inputField.focus();
});

// Restart & Shortcuts
restartBtn.addEventListener('click', () => {
    resetGame();
    inputField.focus();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
        e.preventDefault();
        resetGame();
    } else if (e.key === 'Escape') {
        resetGame();
    }
});

// Initialization
function init() {
    initKeyboard();
    
    // Load saved settings
    const savedTheme = localStorage.getItem('speedtype_theme');
    if (savedTheme) {
        themeSelect.value = savedTheme;
        if (savedTheme !== 'green') document.body.classList.add(`theme-${savedTheme}`);
    }
    
    const savedCaret = localStorage.getItem('speedtype_caret');
    if (savedCaret) {
        caretSelect.value = savedCaret;
        if (savedCaret !== 'block') cursor.classList.add(savedCaret);
    }

    loadParagraph();
}

init();
