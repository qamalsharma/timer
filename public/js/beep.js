// Beep sound generator using Web Audio API
// Used as fallback if HTML5 audio can't play

let audioContext = null;

function initAudioContext() {
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    return audioContext;
  } catch (e) {
    console.log('Web Audio API not supported');
    return null;
  }
}

function playBeep(frequency = 880, duration = 0.5) {
  if (!audioContext) audioContext = initAudioContext();
  if (!audioContext) return;

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gainNode.gain.value = 0.3;

  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);

  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + duration);
}

// Make it globally available
window.playBeep = playBeep;