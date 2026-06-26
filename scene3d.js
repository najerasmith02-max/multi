/**
 * MotoScene3D - Maneja el motor gráfico 3D usando Three.js.
 * Dibuja la carretera infinita, la moto cyberpunk, la HUD 3D, partículas y las compuertas.
 */
class MotoScene3D {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        
        // Elementos de Three.js
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        
        // Objetos del juego
        this.playerBike = null;
        this.wheelFront = null;
        this.wheelBack = null;
        this.roadTexture = null;
        this.sun = null;
        
        // Listas de elementos animados
        this.obstacles = []; // Compuertas en escena
        this.scenery = []; // Edificios decorativos a los lados
        this.particles = []; // Partículas de humo/escape de neón
        
        // Posiciones de los carriles (X)
        this.lanes = [-3.2, 0, 3.2];
        this.playerLaneIndex = 1; // Inicialmente en el centro (índice 1)
        this.playerTargetX = 0;
        this.playerCurrentX = 0;
        
        // Parámetros de la cámara
        this.camBasePos = { x: 0, y: 3.5, z: 7.5 };
        this.camLookAt = { x: 0, y: 1.2, z: -4 };
        
        this.init();
    }

    /**
     * Inicializa la escena 3D, cámara, luces y renderizador
     */
    init() {
        // 1. Crear Escena
        this.scene = new THREE.Scene();
        // Neblina para el efecto de desvanecimiento en el horizonte (Synthwave)
        this.scene.fog = new THREE.FogExp2(0x05030a, 0.015);

        // 2. Crear Cámara
        const aspect = this.container.clientWidth / this.container.clientHeight;
        this.camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 1000);
        this.camera.position.set(this.camBasePos.x, this.camBasePos.y, this.camBasePos.z);
        this.camera.lookAt(new THREE.Vector3(this.camLookAt.x, this.camLookAt.y, this.camLookAt.z));

        // 3. Crear Renderizador
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.container.appendChild(this.renderer.domElement);

        // 4. Crear Iluminación
        const ambientLight = new THREE.AmbientLight(0x2a1055, 0.8);
        this.scene.add(ambientLight);

        // Luz direccional superior para dar relieve 3D
        const dirLight = new THREE.DirectionalLight(0xff00ff, 0.8);
        dirLight.position.set(5, 15, 2);
        dirLight.castShadow = true;
        this.scene.add(dirLight);

        // Luz de apoyo azul
        const pointLight = new THREE.PointLight(0x00f0ff, 1.2, 50);
        pointLight.position.set(-5, 5, -10);
        this.scene.add(pointLight);

        // 5. Construir Entorno
        this.buildRoad();
        this.buildSun();
        this.buildPlayerBike();
        
        // Generar decoraciones de fondo iniciales
        for (let i = 0; i < 15; i++) {
            this.spawnSceneryItem(-20 - i * 15);
        }

        // 6. Listener de redimensionamiento
        window.addEventListener('resize', () => this.onWindowResize());
    }

    /**
     * Construye la autopista neón de 3 carriles con textura en movimiento
     */
    buildRoad() {
        const roadWidth = 11;
        const roadLength = 300;
        
        // Crear un Canvas para pintar las líneas de la autopista y usarlo como textura
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');

        // Fondo oscuro
        ctx.fillStyle = '#06030c';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Rejilla de fondo sutil
        ctx.strokeStyle = '#180a30';
        ctx.lineWidth = 2;
        const gridRows = 32;
        for (let i = 0; i < gridRows; i++) {
            const y = (i / gridRows) * canvas.height;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }

        // Bordes de la carretera (Líneas rosa neón gruesas)
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#ff007f';
        ctx.strokeStyle = '#ff007f';
        ctx.lineWidth = 14;
        
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(7, canvas.height);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(canvas.width - 7, 0);
        ctx.lineTo(canvas.width - 7, canvas.height);
        ctx.stroke();

        // Líneas divisorias de carriles (Líneas segmentadas cyan neón)
        ctx.shadowColor = '#00f0ff';
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 6;
        ctx.setLineDash([40, 60]); // Segmentos de 40px, espacios de 60px

        // Carril 1 (Separador izquierdo-centro)
        ctx.beginPath();
        ctx.moveTo(canvas.width / 3, 0);
        ctx.lineTo(canvas.width / 3, canvas.height);
        ctx.stroke();

        // Carril 2 (Separador centro-derecho)
        ctx.beginPath();
        ctx.moveTo((canvas.width / 3) * 2, 0);
        ctx.lineTo((canvas.width / 3) * 2, canvas.height);
        ctx.stroke();

        // Crear textura a partir del canvas
        this.roadTexture = new THREE.CanvasTexture(canvas);
        this.roadTexture.wrapS = THREE.RepeatWrapping;
        this.roadTexture.wrapT = THREE.RepeatWrapping;
        this.roadTexture.repeat.set(1, 4); // Repetir verticalmente para dar fluidez

        // Crear geometría y material
        const roadGeo = new THREE.PlaneGeometry(roadWidth, roadLength);
        const roadMat = new THREE.MeshStandardMaterial({
            map: this.roadTexture,
            roughness: 0.1,
            metalness: 0.8
        });

        const road = new THREE.Mesh(roadGeo, roadMat);
        road.rotation.x = -Math.PI / 2; // Acostar plano
        road.position.set(0, 0, -roadLength / 2 + 10);
        road.receiveShadow = true;
        this.scene.add(road);
    }

    /**
     * Construye el Sol retro gigante al final del horizonte
     */
    buildSun() {
        const sunRadius = 32;
        
        // Crear canvas con degradado naranja-rosa y líneas retro (Synthwave Sun)
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
        grad.addColorStop(0, '#fffb00'); // Amarillo arriba
        grad.addColorStop(0.5, '#ff007f'); // Rosa
        grad.addColorStop(1, '#530080'); // Morado abajo
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Cortar las franjas horizontales retro del sol (más gruesas hacia abajo)
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = '#000000';
        
        const startY = canvas.height * 0.45;
        const numLines = 14;
        for (let i = 0; i < numLines; i++) {
            const h = 4 + i * 2.8; // Grosor de la franja aumenta hacia abajo
            const y = startY + i * 18;
            ctx.fillRect(0, y, canvas.width, h);
        }

        const sunTex = new THREE.CanvasTexture(canvas);
        const sunGeo = new THREE.CircleGeometry(sunRadius, 64);
        const sunMat = new THREE.MeshBasicMaterial({
            map: sunTex,
            transparent: true,
            side: THREE.DoubleSide
        });

        this.sun = new THREE.Mesh(sunGeo, sunMat);
        // Posicionar al fondo de la escena, elevado
        this.sun.position.set(0, 16, -140);
        this.scene.add(this.sun);
    }

    /**
     * Construye la motocicleta 3D procedimentalmente con materiales neón
     */
    buildPlayerBike() {
        this.playerBike = new THREE.Group();

        // 1. Chasis central (Cuerpo de la moto)
        const bodyGeo = new THREE.BoxGeometry(0.5, 0.7, 1.8);
        const bodyMat = new THREE.MeshStandardMaterial({
            color: 0x0c071a,
            roughness: 0.2,
            metalness: 0.9
        });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.55;
        body.castShadow = true;
        this.playerBike.add(body);

        // 2. Líneas neón de adorno (Placas laterales luminosas)
        const trimGeo = new THREE.BoxGeometry(0.54, 0.25, 1.1);
        const trimMat = new THREE.MeshStandardMaterial({
            color: 0x00f0ff,
            emissive: 0x00f0ff,
            emissiveIntensity: 1.5
        });
        const trim = new THREE.Mesh(trimGeo, trimMat);
        trim.position.set(0, 0.55, -0.15);
        this.playerBike.add(trim);

        // Luz trasera rosa neón
        const tailLightGeo = new THREE.BoxGeometry(0.4, 0.1, 0.1);
        const tailLightMat = new THREE.MeshStandardMaterial({
            color: 0xff0055,
            emissive: 0xff0055,
            emissiveIntensity: 2
        });
        const tailLight = new THREE.Mesh(tailLightGeo, tailLightMat);
        tailLight.position.set(0, 0.7, 0.9);
        this.playerBike.add(tailLight);

        // 3. Ruedas (Cilindros oscuros con rines cyan brillante)
        const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 16);
        
        // Material para el neumático
        const tyreMat = new THREE.MeshStandardMaterial({ color: 0x09080d, roughness: 0.8 });
        // Material para el rin neón
        const rimMat = new THREE.MeshStandardMaterial({
            color: 0xff007f,
            emissive: 0xff007f,
            emissiveIntensity: 1.2
        });

        // Crear grupo rueda trasera (permite rotación)
        this.wheelBack = new THREE.Group();
        const tyreB = new THREE.Mesh(wheelGeo, tyreMat);
        tyreB.rotation.z = Math.PI / 2;
        const rimB = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.34, 8), rimMat);
        rimB.rotation.z = Math.PI / 2;
        this.wheelBack.add(tyreB);
        this.wheelBack.add(rimB);
        this.wheelBack.position.set(0, 0.42, 0.75);
        this.wheelBack.castShadow = true;
        this.playerBike.add(this.wheelBack);

        // Crear grupo rueda delantera
        this.wheelFront = new THREE.Group();
        const tyreF = new THREE.Mesh(wheelGeo, tyreMat);
        tyreF.rotation.z = Math.PI / 2;
        const rimF = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.34, 8), rimMat);
        rimF.rotation.z = Math.PI / 2;
        this.wheelFront.add(tyreF);
        this.wheelFront.add(rimF);
        this.wheelFront.position.set(0, 0.42, -0.75);
        this.wheelFront.castShadow = true;
        this.playerBike.add(this.wheelFront);

        // 4. Manillar y Cúpula
        const forkGeo = new THREE.BoxGeometry(0.1, 0.9, 0.1);
        const forkMat = new THREE.MeshStandardMaterial({ color: 0x1f1a30, metalness: 0.9 });
        
        const forkL = new THREE.Mesh(forkGeo, forkMat);
        forkL.position.set(-0.2, 0.7, -0.6);
        forkL.rotation.x = 0.2;
        this.playerBike.add(forkL);
        
        const forkR = new THREE.Mesh(forkGeo, forkMat);
        forkR.position.set(0.2, 0.7, -0.6);
        forkR.rotation.x = 0.2;
        this.playerBike.add(forkR);

        const handleBarGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.9, 12);
        const handleBar = new THREE.Mesh(handleBarGeo, forkMat);
        handleBar.rotation.z = Math.PI / 2;
        handleBar.position.set(0, 1.05, -0.68);
        this.playerBike.add(handleBar);

        const visorGeo = new THREE.BoxGeometry(0.35, 0.3, 0.3);
        const visorMat = new THREE.MeshStandardMaterial({
            color: 0x00f0ff,
            transparent: true,
            opacity: 0.6,
            roughness: 0
        });
        const visor = new THREE.Mesh(visorGeo, visorMat);
        visor.position.set(0, 1.0, -0.5);
        visor.rotation.x = -0.4;
        this.playerBike.add(visor);

        // 5. Haz de luz del faro delantero (Cono translúcido amarillo)
        const lightConeGeo = new THREE.ConeGeometry(1.6, 10, 16, 1, true);
        const lightConeMat = new THREE.MeshBasicMaterial({
            color: 0xfffb00,
            transparent: true,
            opacity: 0.15,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide
        });
        const lightCone = new THREE.Mesh(lightConeGeo, lightConeMat);
        lightCone.rotation.x = -Math.PI / 2; // Apuntar adelante
        lightCone.position.set(0, 0.7, -5.7);
        this.playerBike.add(lightCone);

        // Posición inicial de la moto
        this.playerBike.position.set(0, 0, 1.2);
        this.scene.add(this.playerBike);
    }

    /**
     * Spawnea un elemento decorativo del paisaje (Edificio cyberpunk)
     * @param {number} startZ Posición inicial Z
     */
    spawnSceneryItem(startZ = -120) {
        const side = Math.random() > 0.5 ? 1 : -1;
        const xPos = side * (7.5 + Math.random() * 8);
        
        // Crear un edificio de neón procedimental
        const w = 2.0 + Math.random() * 2.5;
        const h = 8.0 + Math.random() * 18.0;
        const d = 2.0 + Math.random() * 2.5;
        
        const buildingGeo = new THREE.BoxGeometry(w, h, d);
        
        // Colores aleatorios synthwave
        const colors = [0x530080, 0x8a2be2, 0xff00ff, 0x00f0ff, 0x110228];
        const randomColor = colors[Math.floor(Math.random() * colors.length)];
        
        const buildingMat = new THREE.MeshStandardMaterial({
            color: randomColor,
            roughness: 0.4,
            metalness: 0.8
        });
        
        const building = new THREE.Mesh(buildingGeo, buildingMat);
        building.position.set(xPos, h / 2, startZ);
        
        // Agregar rejillas o líneas neón en los bordes para estilo cyberpunk
        const edges = new THREE.EdgesGeometry(buildingGeo);
        const lineMat = new THREE.LineBasicMaterial({ 
            color: Math.random() > 0.4 ? 0xff007f : 0x00f0ff,
            linewidth: 1
        });
        const wireframe = new THREE.LineSegments(edges, lineMat);
        building.add(wireframe);
        
        this.scene.add(building);
        
        // Agregar a la lista para animar y reciclar
        this.scenery.push(building);
    }

    /**
     * Genera una textura dinámica en Canvas para renderizar números nítidos en 3D
     */
    createNumberTexture(text, colorHex = '#fffb00') {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Dibujar borde brillante de la respuesta
        ctx.fillStyle = 'rgba(10, 5, 25, 0.85)';
        ctx.strokeStyle = colorHex;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.roundRect(10, 10, canvas.width - 20, canvas.height - 20, 15);
        ctx.fill();
        ctx.stroke();
        
        // Escribir el número
        ctx.font = 'bold 64px "Orbitron", sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        // Sombra de neón en el texto
        ctx.shadowColor = colorHex;
        ctx.shadowBlur = 10;
        
        ctx.fillText(text, canvas.width / 2, canvas.height / 2);
        
        const texture = new THREE.CanvasTexture(canvas);
        return texture;
    }

    /**
     * Spawnea un grupo de 3 compuertas de respuestas matemáticas
     * @param {Array} options Array con las 3 opciones (números/respuestas)
     * @param {number} startZ Distancia inicial (generalmente -80 o -100)
     */
    spawnGates(options, startZ = -90) {
        // Asegurarse de limpiar compuertas anteriores antes de spawnear nuevas
        this.clearGates();

        const gateWidth = 2.4;
        const gateHeight = 3.2;
        const depth = 0.4;
        
        const colors = ['#00f0ff', '#ff007f', '#fffb00']; // Variedad de neones

        for (let i = 0; i < 3; i++) {
            const laneX = this.lanes[i];
            const optionValue = options[i];
            const colorHex = colors[i % colors.length];
            const colorNum = parseInt(colorHex.replace('#', '0x'));
            
            const gateGroup = new THREE.Group();
            gateGroup.position.set(laneX, 0, startZ);
            gateGroup.userData = {
                laneIndex: i,
                value: optionValue,
                color: colorHex
            };

            // 1. Columnas laterales del arco de la compuerta
            const postGeo = new THREE.BoxGeometry(0.18, gateHeight, depth);
            const postMat = new THREE.MeshStandardMaterial({
                color: colorNum,
                emissive: colorNum,
                emissiveIntensity: 0.6
            });
            
            const postLeft = new THREE.Mesh(postGeo, postMat);
            postLeft.position.set(-gateWidth / 2, gateHeight / 2, 0);
            gateGroup.add(postLeft);

            const postRight = new THREE.Mesh(postGeo, postMat);
            postRight.position.set(gateWidth / 2, gateHeight / 2, 0);
            gateGroup.add(postRight);

            // 2. Travesaño superior
            const barGeo = new THREE.BoxGeometry(gateWidth + 0.18, 0.18, depth);
            const bar = new THREE.Mesh(barGeo, postMat);
            bar.position.set(0, gateHeight, 0);
            gateGroup.add(bar);

            // 3. Panel de neón semi-transparente que bloquea el carril
            const panelGeo = new THREE.PlaneGeometry(gateWidth - 0.18, gateHeight - 0.18);
            const panelMat = new THREE.MeshBasicMaterial({
                color: colorNum,
                transparent: true,
                opacity: 0.22,
                side: THREE.DoubleSide
            });
            const panel = new THREE.Mesh(panelGeo, panelMat);
            panel.position.set(0, gateHeight / 2 + 0.09, 0);
            gateGroup.add(panel);

            // 4. Letrero con el número flotante (Textura sobre plano)
            const labelTex = this.createNumberTexture(optionValue.toString(), colorHex);
            const labelGeo = new THREE.PlaneGeometry(1.9, 0.95);
            const labelMat = new THREE.MeshBasicMaterial({
                map: labelTex,
                transparent: true,
                side: THREE.DoubleSide
            });
            const label = new THREE.Mesh(labelGeo, labelMat);
            label.position.set(0, gateHeight + 0.55, 0); // Flota arriba de la compuerta
            gateGroup.add(label);

            // Añadir luz de foco apuntando al suelo en la compuerta
            const gateLight = new THREE.PointLight(colorNum, 1.5, 6);
            gateLight.position.set(0, gateHeight - 0.2, 0.2);
            gateGroup.add(gateLight);

            this.scene.add(gateGroup);
            this.obstacles.push(gateGroup);
        }
    }

    /**
     * Elimina las compuertas de la escena
     */
    clearGates() {
        this.obstacles.forEach((gate) => {
            // Eliminar hijos recursivamente para liberar memoria
            while(gate.children.length > 0){
                const obj = gate.children[0];
                gate.remove(obj);
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    if (Array.isArray(obj.material)) {
                        obj.material.forEach(m => m.dispose());
                    } else {
                        obj.material.dispose();
                    }
                }
            }
            this.scene.remove(gate);
        });
        this.obstacles = [];
    }

    /**
     * Genera partículas de humo de neón en el escape de la motocicleta
     */
    spawnExhaustParticles() {
        if (!this.playerBike) return;

        const count = 2; // Cantidad por frame
        for (let i = 0; i < count; i++) {
            // Posición de escape de la moto
            const xOffset = -0.15 + Math.random() * 0.3;
            const yOffset = 0.2 + Math.random() * 0.15;
            const zOffset = 0.95; // Justo detrás de la rueda trasera
            
            const pGeo = new THREE.SphereGeometry(0.06 + Math.random() * 0.08, 6, 6);
            
            // Color neón de escape (azul o rosa)
            const color = Math.random() > 0.5 ? 0x00f0ff : 0xff00ff;
            const pMat = new THREE.MeshBasicMaterial({
                color: color,
                transparent: true,
                opacity: 0.8
            });
            
            const p = new THREE.Mesh(pGeo, pMat);
            p.position.set(
                this.playerBike.position.x + xOffset,
                this.playerBike.position.y + yOffset,
                this.playerBike.position.z + zOffset
            );
            
            // Velocidad y tiempo de vida
            p.userData = {
                vx: -0.01 + Math.random() * 0.02,
                vy: 0.01 + Math.random() * 0.03, // Asciende
                vz: 0.1 + Math.random() * 0.15, // Se aleja hacia atrás
                life: 1.0, // Opacidad/vida inicial
                decay: 0.03 + Math.random() * 0.03
            };
            
            this.scene.add(p);
            this.particles.push(p);
        }
    }

    /**
     * Controla el movimiento de cambio de carril (X)
     * @param {number} laneIndex Índice del carril (0: Izq, 1: Centro, 2: Der)
     */
    changeLane(laneIndex) {
        if (laneIndex < 0 || laneIndex > 2) return;
        this.playerLaneIndex = laneIndex;
        this.playerTargetX = this.lanes[laneIndex];
    }

    /**
     * Mueve el jugador a la izquierda si es posible
     */
    moveLeft() {
        if (this.playerLaneIndex > 0) {
            this.changeLane(this.playerLaneIndex - 1);
        }
    }

    /**
     * Mueve el jugador a la derecha si es posible
     */
    moveRight() {
        if (this.playerLaneIndex < 2) {
            this.changeLane(this.playerLaneIndex + 1);
        }
    }

    /**
     * Ejecuta una pequeña animación de sacudida de la cámara (efecto choque)
     */
    shakeCamera() {
        const duration = 500;
        const startTime = Date.now();
        
        const shake = () => {
            const elapsed = Date.now() - startTime;
            if (elapsed < duration) {
                const ratio = 1 - (elapsed / duration); // Atenuación progresiva
                const offsetAmount = 0.35 * ratio;
                
                this.camera.position.x = this.camBasePos.x + (Math.random() * 2 - 1) * offsetAmount;
                this.camera.position.y = this.camBasePos.y + (Math.random() * 2 - 1) * offsetAmount;
                
                requestAnimationFrame(shake);
            } else {
                // Volver a la normalidad
                this.camera.position.set(this.camBasePos.x, this.camBasePos.y, this.camBasePos.z);
            }
        };
        
        shake();
    }

    /**
     * Actualiza y renderiza los elementos en cada frame
     * @param {number} speed Velocidad actual de avance del juego
     * @param {number} deltaTime Tiempo transcurrido desde el último frame (segundos)
     * @returns {Object|null} Devuelve la compuerta con la que choca, si colisiona
     */
    update(speed, deltaTime) {
        // 1. Mover la textura del suelo para dar ilusión de velocidad infinita
        if (this.roadTexture) {
            // Dividido entre constante para velocidad visual adecuada
            this.roadTexture.offset.y -= (speed * 0.22) * deltaTime;
        }

        // 2. Rotar las ruedas de la moto para dar ilusión de rodaje
        if (this.wheelFront && this.wheelBack) {
            // Velocidad de rotación proporcional a la velocidad lineal
            const rotationSpeed = (speed * 0.8) * deltaTime;
            this.wheelFront.rotation.x += rotationSpeed;
            this.wheelBack.rotation.x += rotationSpeed;
        }

        // 3. Suavizar movimiento del jugador (desplazamiento lateral X)
        const lerpFactor = 12 * deltaTime; // Velocidad de giro
        const prevX = this.playerCurrentX;
        this.playerCurrentX += (this.playerTargetX - this.playerCurrentX) * lerpFactor;
        
        if (this.playerBike) {
            this.playerBike.position.x = this.playerCurrentX;
            
            // Efecto de inclinación (Roll Z) de la moto al girar
            const steerX = this.playerCurrentX - prevX; // Diferencia de movimiento lateral
            const rollTarget = -steerX * 1.6; // Inclinación
            
            // Interpolar inclinación actual de la moto hacia el target
            this.playerBike.rotation.z += (rollTarget - this.playerBike.rotation.z) * 10 * deltaTime;
            
            // Limitador de rotación extrema de seguridad
            this.playerBike.rotation.z = Math.max(-0.4, Math.min(0.4, this.playerBike.rotation.z));
            
            // Ligera rotación del manillar e inclinación en Y (Yaw)
            this.playerBike.rotation.y = this.playerBike.rotation.z * 0.4;
        }

        // 4. Efecto de "retroceso" de la cámara basado en velocidad acelerada
        const targetCamZ = this.camBasePos.z + (speed * 0.05); // Retrocede un poco
        this.camera.position.z += (targetCamZ - this.camera.position.z) * 4 * deltaTime;
        
        // 5. Animación de las partículas de escape
        if (speed > 5) {
            this.spawnExhaustParticles();
        }
        
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.position.x += p.userData.vx;
            p.position.y += p.userData.vy;
            p.position.z += p.userData.vz;
            
            p.userData.life -= p.userData.decay;
            p.material.opacity = p.userData.life;
            p.scale.multiplyScalar(0.97); // Se encoge
            
            if (p.userData.life <= 0) {
                this.scene.remove(p);
                p.geometry.dispose();
                p.material.dispose();
                this.particles.splice(i, 1);
            }
        }

        // 6. Mover y procesar el Paisaje (Edificios a los lados)
        const travelDistance = speed * deltaTime;
        
        for (let i = this.scenery.length - 1; i >= 0; i--) {
            const item = this.scenery[i];
            item.position.z += travelDistance; // Mover hacia la cámara
            
            // Si el edificio pasa detrás de la cámara, reposicionarlo al horizonte
            if (item.position.z > 15) {
                item.position.z = -150 - Math.random() * 20;
                
                // Variar la escala para que parezca otro edificio
                const scaleY = 0.5 + Math.random() * 1.5;
                item.scale.set(1, scaleY, 1);
                // reposicionar X levemente
                const side = item.position.x > 0 ? 1 : -1;
                item.position.x = side * (7.5 + Math.random() * 8);
            }
        }

        // 7. Mover y chequear colisiones de las Compuertas
        let collisionGate = null;
        
        for (let i = 0; i < this.obstacles.length; i++) {
            const gate = this.obstacles[i];
            gate.position.z += travelDistance; // Mover hacia la cámara
            
            // Detección de Colisión / Paso
            // La moto está en Z = 1.2
            // El grosor de la compuerta es 0.4.
            // Si el frente de la compuerta supera la posición de la moto:
            if (gate.position.z >= 0.8 && gate.position.z <= 2.2) {
                // Verificar si es la compuerta en el carril del jugador
                if (gate.userData.laneIndex === this.playerLaneIndex) {
                    collisionGate = gate;
                }
            }
        }

        // 8. Rotar sol retro lentamente
        if (this.sun) {
            this.sun.rotation.z += 0.015 * deltaTime;
        }

        // 9. Renderizar escena
        this.renderer.render(this.scene, this.camera);
        
        return collisionGate;
    }

    /**
     * Ajusta el visor 3D al cambiar tamaño del navegador
     */
    onWindowResize() {
        const w = this.container.clientWidth;
        const h = this.container.clientHeight;
        
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        
        this.renderer.setSize(w, h);
    }
}
