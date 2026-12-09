'use strict';

const byId = id => document.getElementById(id);
const screens = [...document.querySelectorAll('.vista')];
const navigation = [...document.querySelectorAll('nav a')];
const storageKey = 'trama-urbana-viaje';
const storedRoutes = {
  12: 'Línea 12 + Línea 5. Sube frente a la biblioteca. Baja en Plaza Central y toma la línea 5.',
  8: 'Línea 8 directa. Sube en calle Olmo, esquina Mercado. Baja en Parque Cívico.'
};

function showScreen(moveFocus) {
  const target = location.hash.slice(1);
  if (target === 'contenido') return;
  const active = screens.find(screen => screen.id === target) ?? screens[0];
  for (const screen of screens) screen.hidden = screen !== active;
  for (const link of navigation) {
    if (link.hash === '#' + active.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (active.id !== 'sin-escaleras' && activeSpeech) stopReading('Lectura detenida.');
  if (moveFocus) active.querySelector('h1').focus();
}

function savedRoute() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function showSaved() {
  const value = savedRoute();
  const description = Object.hasOwn(storedRoutes, value) ? storedRoutes[value] : '';
  byId('viaje-guardado').textContent = description
    ? 'Guardado en este navegador · ' + description + ' Referencia de muestra del momento de guardado.'
    : '';
  byId('borrar').hidden = !description;
}

byId('guardar').addEventListener('click', () => {
  try {
    localStorage.setItem(storageKey, byId('guardar-ruta').value);
    showSaved();
    byId('estado-guardado').textContent = 'Viaje guardado.';
  } catch {
    byId('estado-guardado').textContent = 'El navegador no permite guardar en este dispositivo.';
  }
});

byId('borrar').addEventListener('click', () => {
  try {
    localStorage.removeItem(storageKey);
    byId('guardar').focus();
    showSaved();
    byId('estado-guardado').textContent = 'Viaje quitado.';
  } catch {
    byId('estado-guardado').textContent = 'El navegador no pudo quitar el viaje.';
  }
});

function optionalAdvice(selectId, triggerId, resultId, dismissId, results) {
  const select = byId(selectId);
  const trigger = byId(triggerId);
  const result = byId(resultId);
  const dismiss = byId(dismissId);

  function clear() {
    result.textContent = '';
    dismiss.hidden = true;
  }
  select.addEventListener('change', clear);
  trigger.addEventListener('click', () => {
    result.textContent = results[select.value];
    dismiss.hidden = false;
  });
  dismiss.addEventListener('click', () => {
    trigger.focus();
    clear();
  });
}

optionalAdvice('criterio-diario', 'prevision', 'resultado-diario', 'ocultar-diario', {
  margen: 'Compara primero la línea 8: tarda 38 min y evita la conexión de 2 min. La llegada puede variar.',
  tiempo: 'Compara primero las líneas 12 y 5: tardan 32 min si alcanzas la conexión. El margen estimado es 2 min.'
});

byId('orden-bici').addEventListener('change', event => {
  byId('rutas-bici').prepend(byId(event.target.value));
});
optionalAdvice('criterio-bici', 'sugerir-bici', 'resultado-bici', 'ocultar-bici', {
  noche: 'Considera la Ribera por su iluminación en la muestra. Toma 6 min más.',
  carga: 'Considera la Ribera: el último tramo es llano y la ciclovía continúa hasta el parque.',
  tiempo: 'Avenida Central tarda 18 min. Revisa el cruce sin ciclovía y la iluminación parcial.'
});

let activeSpeech = null;
const speaker = window.speechSynthesis;
const voiceSelect = byId('ruta-voz');
const voiceStatus = byId('estado-voz');
const readButton = byId('leer');
const stopButton = byId('detener');

function stopReading(message, returnFocus = false) {
  const focusStop = returnFocus && document.activeElement === stopButton;
  if (activeSpeech) {
    activeSpeech = null;
    speaker.cancel();
  }
  if (focusStop) readButton.focus();
  stopButton.disabled = true;
  voiceStatus.textContent = message;
}

readButton.addEventListener('click', () => {
  if (!speaker || !('SpeechSynthesisUtterance' in window)) {
    voiceStatus.textContent = 'Audio no disponible. Abre los pasos escritos del recorrido.';
    return;
  }
  const steps = [...byId('pasos-' + voiceSelect.value).querySelectorAll('li')];
  stopReading('');
  const speech = new SpeechSynthesisUtterance(steps.map(step => step.textContent).join(' '));
  speech.lang = 'es';
  const localVoice = speaker.getVoices().find(voice => voice.localService && voice.lang.startsWith('es'));
  if (!localVoice) {
    voiceStatus.textContent = 'El navegador no ofrece una voz local en español. Los pasos siguen disponibles por escrito.';
    return;
  }
  speech.voice = localVoice;
  speech.onend = () => {
    if (activeSpeech === speech) stopReading('Lectura finalizada.', true);
  };
  speech.onerror = () => {
    if (activeSpeech === speech) stopReading('Audio no disponible. Puedes leer los pasos en pantalla.', true);
  };
  activeSpeech = speech;
  stopButton.disabled = false;
  voiceStatus.textContent = 'Lectura iniciada.';
  speaker.speak(speech);
});

stopButton.addEventListener('click', () => stopReading('Lectura detenida.', true));
voiceSelect.addEventListener('change', () => {
  if (activeSpeech) stopReading('Recorrido cambiado. Puedes iniciar otra lectura.');
});

byId('pendiente').addEventListener('change', event => {
  const avoid = event.target.checked;
  byId('alternativa-acceso').hidden = avoid;
  voiceSelect.querySelector('[value="luna"]').disabled = avoid;
  if (avoid && voiceSelect.value === 'luna') {
    voiceSelect.value = 'rio';
    if (activeSpeech) stopReading('Lectura detenida. Cambió el recorrido disponible.');
  }
  byId('estado-acceso').textContent = avoid
    ? '1 recorrido sin pendiente fuerte según la muestra.'
    : '2 recorridos sin escaleras en la muestra.';
});

showScreen(false);
showSaved();
window.addEventListener('hashchange', () => showScreen(true));
if ('serviceWorker' in navigator && /^(http|https):$/.test(location.protocol)) {
  navigator.serviceWorker.register('./offline.js').catch(() => {
    // The online views and local trip storage remain available without a cache.
  });
}
