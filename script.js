// Configuración del modelo Teachable Machine
const URL = "https://teachablemachine.withgoogle.com/models/fl0VC0f_I/";

let model, webcam, labelContainer, maxPredictions;
let isDetecting = false;
let audioCtx = null;
let threshold = 0.80;

// Elementos del DOM
const startBtn = document.getElementById('start-btn');
const webcamContainer = document.getElementById('webcam-container');
const statusBadge = document.getElementById('status-badge');
const statusIcon = document.getElementById('status-icon');
const statusText = document.getElementById('status-text');
const thresholdInput = document.getElementById('threshold');
const thresholdVal = document.getElementById('threshold-val');

/**
 * Inicializa el modelo y la configuración de la cámara
 */
async function init() {
    try {
        startBtn.disabled = true;
        startBtn.textContent = "Cargando IA...";

        const modelURL = URL + "model.json";
        const metadataURL = URL + "metadata.json";

        // Cargar el modelo y los metadatos
        model = await tmImage.load(modelURL, metadataURL);
        maxPredictions = model.getTotalClasses();

        // Configuración de la webcam
        const flip = true; // Voltear la cámara
        webcam = new tmImage.Webcam(400, 300, flip); 
        await webcam.setup(); // Solicitar permisos
        await webcam.play();
        
        // Limpiar contenedor e insertar canvas de video
        webcamContainer.innerHTML = "";
        webcamContainer.appendChild(webcam.canvas);

        // Crear elementos de las barras de probabilidad
        labelContainer = document.getElementById("label-container");
        labelContainer.innerHTML = ""; // Limpiar
        for (let i = 0; i < maxPredictions; i++) {
            const div = document.createElement("div");
            div.className = "prob-item";
            div.innerHTML = `
                <div class="prob-label">
                    <span class="class-name"></span>
                    <span class="class-prob">0%</span>
                </div>
                <div class="prob-bar-bg">
                    <div class="prob-bar-fill"></div>
                </div>
            `;
            labelContainer.appendChild(div);
        }

        isDetecting = true;
        startBtn.disabled = false;
        startBtn.textContent = "Detener Detección";
        startBtn.classList.add("btn-stop");
        
        updateStatus("alert"); // Estado inicial alerta
        window.requestAnimationFrame(loop);
        
    } catch (error) {
        console.error("Error al iniciar:", error);
        alert("No se pudo acceder a la cámara o cargar el modelo. Por favor verifica los permisos.");
        startBtn.disabled = false;
        startBtn.textContent = "Iniciar Detección";
    }
}

/**
 * Ciclo principal de predicción
 */
async function loop() {
    if (!isDetecting) return;
    
    webcam.update(); // Actualizar frame de la cámara
    await predict();
    window.requestAnimationFrame(loop);
}

/**
 * Analiza el frame actual y toma decisiones
 */
async function predict() {
    const prediction = await model.predict(webcam.canvas);
    let isDrowsy = false;

    for (let i = 0; i < maxPredictions; i++) {
        const className = prediction[i].className.toLowerCase();
        const probability = prediction[i].probability;
        
        // Actualizar UI de barras
        const probItem = labelContainer.childNodes[i];
        probItem.querySelector('.class-name').textContent = prediction[i].className;
        probItem.querySelector('.class-prob').textContent = Math.round(probability * 100) + "%";
        probItem.querySelector('.prob-bar-fill').style.width = (probability * 100) + "%";

        // Lógica de detección de somnolencia
        // Basado en el modelo proporcionado (clases: Ojos Abiertos, Ojos Cerrados)
        // O si las clases se llaman "Somnoliento" o "Dormido"
        if ((className.includes("cerrados") || className.includes("somnoliento") || className.includes("dormido") || className.includes("closed")) && probability > threshold) {
            isDrowsy = true;
        }
    }

    if (isDrowsy) {
        updateStatus("drowsy");
        playAlarm();
    } else {
        updateStatus("alert");
    }
}

/**
 * Actualiza el indicador visual de estado
 */
function updateStatus(state) {
    statusBadge.classList.remove("status-neutral", "status-alert", "status-drowsy");
    
    if (state === "drowsy") {
        statusBadge.classList.add("status-drowsy");
        statusIcon.textContent = "⚠️";
        statusText.textContent = "¡DESPIERTA!";
        document.body.style.backgroundColor = "rgba(255, 118, 117, 0.2)"; // Flash rojo suave
    } else {
        statusBadge.classList.add("status-alert");
        statusIcon.textContent = "✅";
        statusText.textContent = "Estás atento";
        document.body.style.backgroundColor = ""; // Volver al gradiente original
    }
}

/**
 * Genera un sonido de alarma fuerte usando Web Audio API
 */
function playAlarm() {
    // Inicializar Contexto de Audio si no existe
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    // Solo sonar si el contexto está activo (interacción del usuario requerida)
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }

    // Crear oscilador para el bip
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'square'; // Sonido "áspero" para alarma
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // Nota A5
    
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.1);
}

/**
 * Manejadores de eventos
 */
startBtn.addEventListener('click', () => {
    if (!isDetecting) {
        init();
    } else {
        stopDetection();
    }
});

function stopDetection() {
    isDetecting = false;
    if (webcam) webcam.stop();
    startBtn.textContent = "Iniciar Detección";
    startBtn.classList.remove("btn-stop");
    updateStatus("neutral");
    statusBadge.classList.add("status-neutral");
    statusIcon.textContent = "⚪";
    statusText.textContent = "Esperando inicio...";
    webcamContainer.innerHTML = `
        <div class="camera-placeholder">
            <span class="icon">📷</span>
            <p>Inicia la cámara para comenzar</p>
        </div>
    `;
}

thresholdInput.addEventListener('input', (e) => {
    threshold = parseFloat(e.target.value);
    thresholdVal.textContent = threshold.toFixed(2);
});
