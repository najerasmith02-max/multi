/**
 * MotoAudio - Sintetizador de audio en tiempo real usando Web Audio API
 * Genera sonidos de motor, aciertos, choques y efectos de manera procedimental.
 */
class MotoAudio {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.enabled = localStorage.getItem('motoMath_audio') !== 'false';
        
        // Estado del motor
        this.engineActive = false;
        this.engineOsc1 = null;
        this.engineOsc2 = null;
        this.engineFilter = null;
        this.engineGain = null;
        this.engineLfo = null;
        this.engineLfoGain = null;
        
        // Rango de frecuencias del motor
        this.baseFreqIdle = 45;   // Hz en ralentí
        this.baseFreqMax = 180;   // Hz a máxima velocidad
        this.filterIdle = 160;    // Frecuencia del filtro en ralentí
        this.filterMax = 700;     // Frecuencia del filtro a máxima velocidad
    }

    /**
     * Inicializa el contexto de audio (debe ser invocado por un gesto del usuario)
     */
    init() {
        if (this.ctx) return;
        
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioContextClass();
            
            // Nodo master gain
            this.masterGain = this.ctx.createGain();
            this.masterGain.connect(this.ctx.destination);
            
            // Ajustar volumen inicial
            this.masterGain.gain.setValueAtTime(this.enabled ? 0.35 : 0, this.ctx.currentTime);
        } catch (e) {
            console.error("Web Audio API no soportado en este navegador:", e);
        }
    }

    /**
     * Alterna el estado de audio general (Mute/Unmute)
     */
    toggle() {
        this.enabled = !this.enabled;
        localStorage.setItem('motoMath_audio', this.enabled);
        
        if (this.masterGain && this.ctx) {
            // Animación suave de ganancia
            const targetGain = this.enabled ? 0.35 : 0;
            this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.05);
        }
        
        return this.enabled;
    }

    /**
     * Inicia el sintetizador del motor de la moto
     */
    startEngine() {
        this.init();
        if (!this.ctx || this.engineActive) return;
        
        try {
            // Asegurar que el contexto no esté pausado
            if (this.ctx.state === 'suspended') {
                this.ctx.resume();
            }

            const now = this.ctx.currentTime;
            
            // 1. Oscilador 1 (Diente de sierra - sonido rugoso de pistón)
            this.engineOsc1 = this.ctx.createOscillator();
            this.engineOsc1.type = 'sawtooth';
            this.engineOsc1.frequency.setValueAtTime(this.baseFreqIdle, now);
            
            // 2. Oscilador 2 (Triangular - añade sub-graves y cuerpo)
            this.engineOsc2 = this.ctx.createOscillator();
            this.engineOsc2.type = 'triangle';
            this.engineOsc2.frequency.setValueAtTime(this.baseFreqIdle * 0.5, now);
            
            // 3. Filtro pasa-bajos (Elimina frecuencias estridentes para dar tono de escape)
            this.engineFilter = this.ctx.createBiquadFilter();
            this.engineFilter.type = 'lowpass';
            this.engineFilter.Q.setValueAtTime(4.0, now); // Resonancia del escape
            this.engineFilter.frequency.setValueAtTime(this.filterIdle, now);
            
            // 4. Nodo de ganancia del motor
            this.engineGain = this.ctx.createGain();
            this.engineGain.gain.setValueAtTime(0.08, now);
            
            // 5. LFO (Low Frequency Oscillator) para simular la vibración rítmica del motor
            this.engineLfo = this.ctx.createOscillator();
            this.engineLfo.type = 'sine';
            this.engineLfo.frequency.setValueAtTime(14, now); // Vibración a 14Hz
            
            this.engineLfoGain = this.ctx.createGain();
            this.engineLfoGain.gain.setValueAtTime(12, now); // Modulación de frecuencia
            
            // Conexiones:
            // LFO -> Modula la frecuencia del oscilador 1
            this.engineLfo.connect(this.engineLfoGain);
            this.engineLfoGain.connect(this.engineOsc1.frequency);
            
            // Osciladores -> Filtro
            this.engineOsc1.connect(this.engineFilter);
            this.engineOsc2.connect(this.engineFilter);
            
            // Filtro -> Ganancia -> Master
            this.engineFilter.connect(this.engineGain);
            this.engineGain.connect(this.masterGain);
            
            // Encender nodos de audio
            this.engineOsc1.start(now);
            this.engineOsc2.start(now);
            this.engineLfo.start(now);
            
            this.engineActive = true;
        } catch (e) {
            console.error("Error al iniciar sonido del motor:", e);
        }
    }

    /**
     * Ajusta el tono y volumen del motor basándose en la velocidad de la moto
     * @param {number} speedRatio Valor de 0.0 (ralentí) a 1.0 (máxima velocidad)
     */
    updateEngine(speedRatio) {
        if (!this.ctx || !this.engineActive) return;
        
        const now = this.ctx.currentTime;
        
        // Calcular nuevas frecuencias
        const targetFreq1 = this.baseFreqIdle + (this.baseFreqMax - this.baseFreqIdle) * speedRatio;
        const targetFreq2 = targetFreq1 * 0.5;
        const targetFilter = this.filterIdle + (this.filterMax - this.filterIdle) * speedRatio;
        
        // Frecuencia del LFO de vibración (más rápida a mayor RPM)
        const targetLfoSpeed = 14 + 18 * speedRatio;
        // Amplitud de vibración (mayor a altas revoluciones)
        const targetLfoDepth = 12 + 10 * speedRatio;
        
        // Volumen del motor aumenta sutilmente al acelerar
        const targetVol = 0.08 + 0.12 * speedRatio;
        
        // Aplicar cambios con transiciones muy suaves para evitar clics
        this.engineOsc1.frequency.setTargetAtTime(targetFreq1, now, 0.08);
        this.engineOsc2.frequency.setTargetAtTime(targetFreq2, now, 0.08);
        this.engineFilter.frequency.setTargetAtTime(targetFilter, now, 0.1);
        this.engineLfo.frequency.setTargetAtTime(targetLfoSpeed, now, 0.15);
        this.engineLfoGain.gain.setTargetAtTime(targetLfoDepth, now, 0.15);
        this.engineGain.gain.setTargetAtTime(targetVol, now, 0.08);
    }

    /**
     * Detiene el sintetizador del motor
     */
    stopEngine() {
        if (!this.ctx || !this.engineActive) return;
        
        try {
            const now = this.ctx.currentTime;
            
            // Apagado progresivo para evitar cortes secos
            this.engineGain.gain.setTargetAtTime(0, now, 0.05);
            
            setTimeout(() => {
                if (this.engineOsc1) { this.engineOsc1.stop(); this.engineOsc1.disconnect(); }
                if (this.engineOsc2) { this.engineOsc2.stop(); this.engineOsc2.disconnect(); }
                if (this.engineLfo) { this.engineLfo.stop(); this.engineLfo.disconnect(); }
                if (this.engineLfoGain) this.engineLfoGain.disconnect();
                if (this.engineFilter) this.engineFilter.disconnect();
                if (this.engineGain) this.engineGain.disconnect();
                
                this.engineOsc1 = null;
                this.engineOsc2 = null;
                this.engineLfo = null;
                this.engineLfoGain = null;
                this.engineFilter = null;
                this.engineGain = null;
                
                this.engineActive = false;
            }, 100);
        } catch (e) {
            console.error("Error al apagar motor:", e);
            this.engineActive = false;
        }
    }

    /**
     * Sonido de respuesta correcta (Arpegio retro)
     */
    playCorrect() {
        this.init();
        if (!this.ctx || !this.enabled) return;

        const now = this.ctx.currentTime;
        
        // Tres notas rápidas ascendentes: C5 (523.25 Hz), E5 (659.25 Hz), G5 (783.99 Hz), C6 (1046.50 Hz)
        const notes = [523.25, 659.25, 783.99, 1046.50];
        const noteDuration = 0.07; // 70ms por nota
        
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * noteDuration);
            
            // Envelope de volumen
            gainNode.gain.setValueAtTime(0, now + idx * noteDuration);
            gainNode.gain.linearRampToValueAtTime(0.2, now + idx * noteDuration + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + idx * noteDuration + noteDuration * 2);
            
            osc.connect(gainNode);
            gainNode.connect(this.masterGain);
            
            osc.start(now + idx * noteDuration);
            osc.stop(now + idx * noteDuration + noteDuration * 2);
        });
    }

    /**
     * Sonido de choque / respuesta incorrecta (Explosión + caída grave)
     */
    playWrong() {
        this.init();
        if (!this.ctx || !this.enabled) return;

        const now = this.ctx.currentTime;
        const duration = 0.8; // Duración del choque

        // 1. Generador de Ruido Blanco para simular la explosión / fricción
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        
        // Llenar el búfer con ruido blanco
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noiseNode = this.ctx.createBufferSource();
        noiseNode.buffer = buffer;
        
        // Filtro pasa-bajos dinámico que decrece en frecuencia para la explosión
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.setValueAtTime(1000, now);
        noiseFilter.frequency.exponentialRampToValueAtTime(30, now + duration);
        
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.35, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        
        noiseNode.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.masterGain);
        
        // 2. Sintetizador de graves (Impacto metálico)
        const subOsc = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        
        subOsc.type = 'sawtooth';
        subOsc.frequency.setValueAtTime(150, now);
        // Caída de frecuencia muy rápida
        subOsc.frequency.exponentialRampToValueAtTime(10, now + 0.4);
        
        subGain.gain.setValueAtTime(0.4, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        
        subOsc.connect(subGain);
        subGain.connect(this.masterGain);
        
        // Arrancar y detener
        noiseNode.start(now);
        noiseNode.stop(now + duration);
        subOsc.start(now);
        subOsc.stop(now + 0.45);
    }

    /**
     * Sonido de subida de nivel (Fanfarria futurista)
     */
    playLevelUp() {
        this.init();
        if (!this.ctx || !this.enabled) return;

        const now = this.ctx.currentTime;
        
        // Dos acordes sintéticos en progresión ascendente
        const rootFreqs = [293.66, 329.63, 392.00]; // Re4, Mi4, Sol4 (Acorde 1)
        const nextFreqs = [392.00, 440.00, 523.25]; // Sol4, La4, Do5  (Acorde 2)
        
        // Primer acorde
        rootFreqs.forEach((freq) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now);
            
            gain.gain.setValueAtTime(0, now);
            gain.gain.linearRampToValueAtTime(0.12, now + 0.05);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
            
            osc.connect(gain);
            gain.connect(this.masterGain);
            
            osc.start(now);
            osc.stop(now + 0.4);
        });

        // Segundo acorde, 0.25 segundos después
        setTimeout(() => {
            if (!this.ctx || !this.enabled) return;
            const later = this.ctx.currentTime;
            
            nextFreqs.forEach((freq) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, later);
                
                gain.gain.setValueAtTime(0, later);
                gain.gain.linearRampToValueAtTime(0.15, later + 0.05);
                gain.gain.exponentialRampToValueAtTime(0.001, later + 0.5);
                
                osc.connect(gain);
                gain.connect(this.masterGain);
                
                osc.start(later);
                osc.stop(later + 0.55);
            });
        }, 220);
    }
}
