/**
 * MotoMath - Coordinador del juego.
 * Controla la lógica matemática, los estados de pantalla (Menú, Juego, Game Over),
 * puntuación, vidas, y sincronización con el motor 3D y de Audio.
 */

class MotoMathGame {
    constructor() {
        // Instancias del motor 3D y Audio
        this.scene3d = new MotoScene3D('game-container');
        this.audio = new MotoAudio();

        // Estados de Flujo de Juego
        this.isPlaying = false;
        this.isMenuOpen = true;
        this.isGameOver = false;
        this.isCrashing = false;
        
        // Parámetros de Juego
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('motoMath_highscore')) || 0;
        this.level = 1;
        this.lives = 3;
        this.correctAnswersCount = 0;
        
        // Velocidad y Distancia
        this.speed = 0;             // Velocidad actual (unidades 3D por segundo)
        this.targetSpeed = 0;       // Velocidad objetivo (suaviza aceleración)
        this.baseSpeed = 12;        // Velocidad inicial
        this.maxSpeed = 18;         // Velocidad máxima permitida por nivel
        this.minSpeed = 4;
        
        this.distanceToGates = 80;  // Distancia restante hasta las siguientes compuertas
        this.gateSpawnZ = -85;      // Distancia a la que se crean las compuertas
        this.hasCollided = false;   // Bandera para evitar colisiones múltiples
        
        // Estructuras de Preguntas
        this.currentQuestion = null;
        this.lastMistakeText = "Ninguno";
        
        // Loops
        this.lastTime = 0;
        this.crashTimer = 0;
        this.nitroTimer = 0;

        // Inicializaciones de botones e interfaz
        this.initUI();
        this.bindInput();
        this.showStartMenu();
        
        // Bucle de renderizado principal
        requestAnimationFrame((time) => this.gameLoop(time));
    }

    /**
     * Inicializa los elementos DOM y los eventos de clic de los menús
     */
    initUI() {
        this.dom = {
            hud: document.getElementById('hud'),
            score: document.getElementById('score-val'),
            question: document.getElementById('question-text'),
            level: document.getElementById('level-val'),
            speed: document.getElementById('speed-val'),
            speedBar: document.getElementById('speed-bar'),
            distanceBar: document.getElementById('distance-bar'),
            livesContainer: document.getElementById('lives-container'),
            
            startMenu: document.getElementById('start-menu'),
            btnStart: document.getElementById('btn-start'),
            btnAudio: document.getElementById('btn-audio-toggle'),
            highScore: document.getElementById('high-score-val'),
            startLevel: document.getElementById('start-level'),
            
            gameOver: document.getElementById('game-over'),
            btnRestart: document.getElementById('btn-restart'),
            finalScore: document.getElementById('final-score'),
            finalLevel: document.getElementById('final-level'),
            finalCorrect: document.getElementById('final-correct'),
            lastMistake: document.getElementById('last-mistake'),
            
            touchControls: document.getElementById('touch-controls'),
            btnLeft: document.getElementById('btn-left'),
            btnRight: document.getElementById('btn-right')
        };

        // Mostrar récord almacenado
        this.dom.highScore.innerText = this.highScore;

        // Actualizar botón de audio inicial
        this.updateAudioButtonState();
    }

    /**
     * Enlaza eventos de teclado y pantalla táctil
     */
    bindInput() {
        // Teclado
        window.addEventListener('keydown', (e) => {
            if (!this.isPlaying || this.isCrashing) return;
            
            if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
                this.scene3d.moveLeft();
            } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
                this.scene3d.moveRight();
            }
        });

        // Controles Táctiles (Móviles / Tablets)
        this.dom.btnLeft.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (this.isPlaying && !this.isCrashing) this.scene3d.moveLeft();
        });
        this.dom.btnRight.addEventListener('touchstart', (e) => {
            e.preventDefault();
            if (this.isPlaying && !this.isCrashing) this.scene3d.moveRight();
        });
        
        // Soporte clics del mouse para testear toques
        this.dom.btnLeft.addEventListener('click', () => {
            if (this.isPlaying && !this.isCrashing) this.scene3d.moveLeft();
        });
        this.dom.btnRight.addEventListener('click', () => {
            if (this.isPlaying && !this.isCrashing) this.scene3d.moveRight();
        });

        // Eventos de botones de menú
        this.dom.btnStart.addEventListener('click', () => this.startGame());
        this.dom.btnRestart.addEventListener('click', () => this.restartGame());
        this.dom.btnAudio.addEventListener('click', () => this.toggleAudio());
        
        // Detectar si es dispositivo táctil para mostrar flechas en pantalla
        if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
            this.dom.touchControls.classList.remove('hidden');
        }
    }

    /**
     * Activa o desactiva los efectos de sonido
     */
    toggleAudio() {
        const active = this.audio.toggle();
        this.updateAudioButtonState();
    }

    /**
     * Actualiza el texto y estilo del botón de silencio
     */
    updateAudioButtonState() {
        if (this.audio.enabled) {
            this.dom.btnAudio.innerText = "🔊 Sonidos: Activos";
            this.dom.btnAudio.classList.remove('btn-secondary');
            this.dom.btnAudio.classList.add('neon-btn-blue');
        } else {
            this.dom.btnAudio.innerText = "🔇 Sonidos: Silenciados";
            this.dom.btnAudio.classList.remove('neon-btn-blue');
            this.dom.btnAudio.classList.add('btn-secondary');
        }
    }

    /**
     * Muestra el menú de inicio
     */
    showStartMenu() {
        this.isMenuOpen = true;
        this.isPlaying = false;
        this.isGameOver = false;
        this.isCrashing = false;
        
        this.dom.startMenu.classList.remove('hidden');
        this.dom.hud.classList.add('hidden');
        this.dom.gameOver.classList.add('hidden');
        
        // Colocar velocidad lenta de fondo
        this.speed = 3;
        this.targetSpeed = 3;
    }

    /**
     * Inicia una nueva partida con los valores configurados
     */
    startGame() {
        // Inicializar contexto de audio en primer interacción
        this.audio.init();
        
        // Leer nivel inicial
        this.level = parseInt(this.dom.startLevel.value);
        this.score = 0;
        this.lives = 3;
        this.correctAnswersCount = 0;
        this.hasCollided = false;
        this.isCrashing = false;
        this.lastMistakeText = "Ninguno";
        
        // Configurar velocidades del nivel
        this.updateLevelSpeeds();
        this.speed = 0; // Arranca desde parado
        this.targetSpeed = this.baseSpeed;
        
        // Ocultar menús y mostrar HUD
        this.dom.startMenu.classList.add('hidden');
        this.dom.hud.classList.remove('hidden');
        this.dom.gameOver.classList.add('hidden');
        
        // Generar primera pregunta
        this.generateQuestion();
        this.updateHUD();
        this.updateLivesDisplay();
        
        // Reiniciar moto a la posición central
        this.scene3d.changeLane(1);
        this.scene3d.playerCurrentX = 0;
        this.scene3d.playerTargetX = 0;
        
        // Encender sonido del motor
        this.audio.startEngine();
        
        // Iniciar
        this.isMenuOpen = false;
        this.isPlaying = true;
    }

    /**
     * Ajusta la velocidad base y la velocidad máxima en función del nivel actual
     */
    updateLevelSpeeds() {
        // Nivel 1: base 14, max 20. Cada nivel sube +1.5 de velocidad.
        const speedMultiplier = 1.0 + (this.level - 1) * 0.08;
        this.baseSpeed = 13 * speedMultiplier;
        this.maxSpeed = 18 * speedMultiplier;
        
        // Limitar velocidades extremas
        this.baseSpeed = Math.min(30, this.baseSpeed);
        this.maxSpeed = Math.min(42, this.maxSpeed);
    }

    /**
     * Genera una pregunta matemática de multiplicación acorde al nivel y spawnea las compuertas
     */
    generateQuestion() {
        let num1, num2;
        
        // Selección de multiplicadores según nivel
        switch (this.level) {
            case 1: // Tablas 1, 2, 3
                num1 = Math.floor(Math.random() * 3) + 1; // 1-3
                num2 = Math.floor(Math.random() * 10) + 1; // 1-10
                break;
            case 2: // Tablas 4, 5
                num1 = Math.floor(Math.random() * 2) + 4; // 4-5
                num2 = Math.floor(Math.random() * 10) + 1; // 1-10
                break;
            case 3: // Tablas 6, 7
                num1 = Math.floor(Math.random() * 2) + 6; // 6-7
                num2 = Math.floor(Math.random() * 10) + 1; // 1-10
                break;
            case 4: // Tablas 8, 9
                num1 = Math.floor(Math.random() * 2) + 8; // 8-9
                num2 = Math.floor(Math.random() * 10) + 1; // 1-10
                break;
            case 5: // Tablas 10, 11, 12
                num1 = Math.floor(Math.random() * 3) + 10; // 10-12
                num2 = Math.floor(Math.random() * 12) + 1; // 1-12
                break;
            default: // Nivel 6 en adelante (Tablas mixtas 2-12)
                num1 = Math.floor(Math.random() * 11) + 2; // 2-12
                num2 = Math.floor(Math.random() * 12) + 1; // 1-12
                break;
        }

        const answer = num1 * num2;
        
        // Generar 2 opciones incorrectas creíbles (cercanas al resultado)
        let optWrong1, optWrong2;
        
        // Algoritmo para obtener respuestas falsas plausibles
        do {
            // Opción falsa 1: Modificando un factor ligeramente
            const diff = Math.random() > 0.5 ? 1 : -1;
            optWrong1 = num1 * Math.max(1, num2 + diff);
            
            // Si da igual a la respuesta, forzar otra variante
            if (optWrong1 === answer) {
                optWrong1 += num1;
            }
        } while (optWrong1 === answer);

        do {
            // Opción falsa 2: Añadiendo o restando una cantidad aleatoria
            const randomAdd = (Math.floor(Math.random() * 4) + 1) * (Math.random() > 0.5 ? 1 : -1);
            optWrong2 = answer + randomAdd;
            
            // Garantizar que no sea negativa, no sea igual a la respuesta ni a la otra opción falsa
            if (optWrong2 <= 0 || optWrong2 === answer || optWrong2 === optWrong1) {
                optWrong2 = answer + (num1 * 2);
            }
        } while (optWrong2 === answer || optWrong2 === optWrong1 || optWrong2 <= 0);

        // Meter las opciones en un array y barajar
        const options = [answer, optWrong1, optWrong2];
        options.sort(() => Math.random() - 0.5); // Barajar aleatorio

        this.currentQuestion = {
            num1: num1,
            num2: num2,
            answer: answer,
            options: options
        };

        // Mostrar la pregunta en el HUD
        this.dom.question.innerText = `${num1} x ${num2}`;

        // Resetear parámetros de la compuerta
        this.distanceToGates = Math.abs(this.gateSpawnZ);
        this.hasCollided = false;

        // Generar las 3 compuertas en el escenario 3D
        this.scene3d.spawnGates(options, this.gateSpawnZ);
    }

    /**
     * Registra un acierto matemático (Aceleración y puntos)
     */
    registerCorrect() {
        this.hasCollided = true;
        this.correctAnswersCount++;
        
        // Sumar puntos
        const pointsGained = this.level * 10;
        this.score += pointsGained;
        
        // Audio
        this.audio.playCorrect();

        // Efecto visual: Nitroglicerina (Acelera un 40% más del máximo)
        this.targetSpeed = this.maxSpeed * 1.35;
        this.nitroTimer = 0.8; // Duración del boost en segundos

        // Cada 4 aciertos sube de nivel automáticamente (Niveles Infinitos)
        if (this.correctAnswersCount % 4 === 0) {
            this.levelUp();
        }

        // Animación de flashes del HUD
        this.dom.score.classList.remove('neon-text-blue');
        this.dom.score.classList.add('neon-text-green');
        setTimeout(() => {
            this.dom.score.classList.remove('neon-text-green');
            this.dom.score.classList.add('neon-text-blue');
        }, 300);

        // Cargar nueva pregunta después de una pequeña fracción de segundo para cruzar
        setTimeout(() => {
            this.generateQuestion();
            this.updateHUD();
        }, 250);
    }

    /**
     * Incrementa la dificultad e indica el cambio
     */
    levelUp() {
        this.level++;
        this.audio.playLevelUp();
        this.updateLevelSpeeds();
        
        // Efecto flash en el HUD
        this.dom.level.classList.remove('neon-text-pink');
        this.dom.level.classList.add('neon-text-yellow');
        setTimeout(() => {
            this.dom.level.classList.remove('neon-text-yellow');
            this.dom.level.classList.add('neon-text-pink');
        }, 800);
    }

    /**
     * Registra un choque por respuesta incorrecta (Deceleración y pérdida de vida)
     * @param {number} selectedValue El valor de la compuerta que chocó
     */
    registerCrash(selectedValue) {
        this.hasCollided = true;
        this.isCrashing = true;
        this.lives--;
        
        // Guardar detalles del error
        this.lastMistakeText = `${this.currentQuestion.num1} x ${this.currentQuestion.num2} = ${this.currentQuestion.answer} (Elegiste: ${selectedValue})`;
        
        // Audio de explosión
        this.audio.playWrong();
        
        // Efecto físico: Sacudida de cámara
        this.scene3d.shakeCamera();

        // Parar la moto
        this.targetSpeed = 0;
        this.speed = 1.5; // Frenazo súbito

        this.updateLivesDisplay();
        this.updateHUD();

        // Si se acaban las vidas -> Fin del juego
        if (this.lives <= 0) {
            setTimeout(() => {
                this.gameOver();
            }, 1200);
        } else {
            // Esperar recuperación del choque y resetear
            this.crashTimer = 1.6; // Segundos paralizado
            
            setTimeout(() => {
                this.isCrashing = false;
                this.targetSpeed = this.baseSpeed;
                // Devolver moto a carril central
                this.scene3d.changeLane(1);
                // Nueva pregunta
                this.generateQuestion();
                this.updateHUD();
            }, 1600);
        }
    }

    /**
     * Actualiza las vidas del jugador (corazones iluminados)
     */
    updateLivesDisplay() {
        const hearts = this.dom.livesContainer.querySelectorAll('.heart');
        hearts.forEach((heart, idx) => {
            if (idx < this.lives) {
                heart.classList.add('active');
            } else {
                heart.classList.remove('active');
            }
        });
    }

    /**
     * Actualiza los valores del HUD (Score, Level, Speed)
     */
    updateHUD() {
        // Rellenar ceros del puntaje
        const paddedScore = String(this.score).padStart(4, '0');
        this.dom.score.innerText = paddedScore;
        
        // Nivel
        this.dom.level.innerText = this.level;
        
        // Velocidad en pantalla (multiplicado por 10 para simular km/h)
        const kmh = Math.round(this.speed * 10);
        this.dom.speed.innerText = `${kmh} km/h`;
        
        // Ancho de la barra de velocidad
        const ratio = Math.min(100, (this.speed / (this.maxSpeed * 1.35)) * 100);
        this.dom.speedBar.style.width = `${ratio}%`;
    }

    /**
     * Termina la partida actual y muestra la ventana de puntuación
     */
    gameOver() {
        this.isPlaying = false;
        this.isGameOver = true;
        
        // Apagar motor
        this.audio.stopEngine();
        
        // Guardar record
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('motoMath_highscore', this.highScore);
            this.dom.highScore.innerText = this.highScore;
        }

        // Llenar datos de la tarjeta de fin
        this.dom.finalScore.innerText = this.score;
        this.dom.finalLevel.innerText = this.level;
        this.dom.finalCorrect.innerText = this.correctAnswersCount;
        this.dom.lastMistake.innerText = this.lastMistakeText;
        
        // Animación overlays
        this.dom.hud.classList.add('hidden');
        this.dom.gameOver.classList.remove('hidden');
    }

    /**
     * Vuelve al menú inicial para configurar y jugar de nuevo
     */
    restartGame() {
        this.showStartMenu();
    }

    /**
     * Bucle lógico y gráfico principal sincronizado por frames
     */
    gameLoop(time) {
        requestAnimationFrame((t) => this.gameLoop(t));

        // Calcular deltaTime (en segundos)
        let deltaTime = (time - this.lastTime) / 1000;
        this.lastTime = time;

        // Limitar deltaTime para evitar saltos locos al cambiar pestañas
        if (deltaTime > 0.1) deltaTime = 0.1;
        if (deltaTime <= 0) deltaTime = 0.016;

        // Gestión de aceleración suave hacia la velocidad objetivo (lerp)
        const speedLerp = this.isCrashing ? 8 * deltaTime : 2.5 * deltaTime;
        this.speed += (this.targetSpeed - this.speed) * speedLerp;

        // Si no estamos en nitro boost, desacelerar gradualmente a la velocidad base
        if (this.isPlaying && !this.isCrashing) {
            if (this.nitroTimer > 0) {
                this.nitroTimer -= deltaTime;
            } else {
                // Volver suavemente a la velocidad base del nivel
                this.targetSpeed = this.baseSpeed;
            }
        }

        // Actualizar sonido del motor según velocidad actual
        if (this.isPlaying && !this.isCrashing) {
            // Relación de velocidad para el pitch de sonido
            const ratio = Math.max(0, Math.min(1.0, (this.speed - this.minSpeed) / (this.maxSpeed * 1.35)));
            this.audio.updateEngine(ratio);
        }

        // Actualizar escena 3D y chequear colisión
        const collidedGate = this.scene3d.update(this.speed, deltaTime);

        // Si colisiona con una compuerta y no se ha registrado antes
        if (this.isPlaying && collidedGate && !this.hasCollided && !this.isCrashing) {
            const selectedVal = collidedGate.userData.value;
            
            if (selectedVal === this.currentQuestion.answer) {
                this.registerCorrect();
            } else {
                this.registerCrash(selectedVal);
            }
        }

        // Actualizar indicador de distancia a compuerta en el HUD
        if (this.isPlaying && !this.isCrashing) {
            this.distanceToGates -= this.speed * deltaTime;
            const distRatio = Math.max(0, Math.min(100, (this.distanceToGates / Math.abs(this.gateSpawnZ)) * 100));
            // La barra se llena a medida que nos acercamos (100% en colisión)
            this.dom.distanceBar.style.width = `${100 - distRatio}%`;
        }

        // HUD general
        if (this.isPlaying) {
            this.updateHUD();
        }
    }
}

// Arrancar cuando la ventana cargue
window.addEventListener('load', () => {
    new MotoMathGame();
});
