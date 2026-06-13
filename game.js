// Three.js setup
const canvas = document.getElementById('gameCanvas');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x87CEEB);

scene.add(new THREE.AmbientLight(0xffffff, 0.8));
const sunLight = new THREE.DirectionalLight(0xffffff, 0.5);
sunLight.position.set(100, 100, 100);
scene.add(sunLight);

// Game constants
const CHUNK_SIZE = 16;
const BLOCK_SIZE = 1;
const WORLD_HEIGHT = 64;

// Block types
const BLOCK_TYPES = {
    AIR: 0,
    STONE: 1,
    DIRT: 2,
    GRASS: 3,
    WOOD: 4,
    LEAVES: 5
};

const BLOCK_COLORS = {
    [BLOCK_TYPES.STONE]: 0x888888,
    [BLOCK_TYPES.DIRT]: 0x8B4513,
    [BLOCK_TYPES.GRASS]: 0x228B22,
    [BLOCK_TYPES.WOOD]: 0xA0522D,
    [BLOCK_TYPES.LEAVES]: 0x228B22
};

const INVENTORY_BLOCKS = [
    BLOCK_TYPES.STONE,
    BLOCK_TYPES.DIRT,
    BLOCK_TYPES.GRASS,
    BLOCK_TYPES.WOOD,
    BLOCK_TYPES.LEAVES
];

// Player class
class Player {
    constructor(name, isAI = false) {
        this.name = name;
        this.isAI = isAI;
        this.position = new THREE.Vector3(0, 30, 0);
        this.velocity = new THREE.Vector3(0, 0, 0);
        this.rotation = new THREE.Euler(0, 0, 0, 'YXZ');
        this.speed = 0.2;
        this.jumpPower = 0.5;
        this.onGround = false;
        this.selectedBlock = BLOCK_TYPES.STONE;
        this.inventory = {};
        
        // Initialize inventory
        INVENTORY_BLOCKS.forEach(block => {
            this.inventory[block] = 64;
        });

        if (!isAI) {
            this.controls = new FirstPersonControls(camera, this);
        } else {
            this.aiController = new AIController(this);
        }
    }

    update(world, deltaTime) {
        if (!this.isAI) {
            this.controls.update(deltaTime);
        } else {
            this.aiController.update(deltaTime, world, player);
        }

        // Apply gravity
        this.velocity.y -= 0.015;
        this.position.add(this.velocity);

        // Check collisions with world bounds
        if (this.position.y < 0) {
            this.position.y = 30;
            this.velocity.y = 0;
        }

        // Update camera position if player
        if (!this.isAI) {
            camera.position.copy(this.position);
            camera.position.y += 0.6; // Eye height
        }
    }

    getBlockBelow() {
        const bx = Math.floor(this.position.x / BLOCK_SIZE);
        const by = Math.floor(this.position.y / BLOCK_SIZE) - 1;
        const bz = Math.floor(this.position.z / BLOCK_SIZE);
        return world.getBlock(bx, by, bz);
    }

    setSelectedBlock(blockType) {
        if (this.inventory[blockType] > 0) {
            this.selectedBlock = blockType;
            updateInventoryUI();
        }
    }
}

// First person controls
class FirstPersonControls {
    constructor(camera, player) {
        this.camera = camera;
        this.player = player;
        this.keys = {};
        this.isLocked = false;

        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));
        document.addEventListener('mousemove', (e) => this.onMouseMove(e));
        document.addEventListener('click', (e) => this.onClick(e));
        document.addEventListener('contextmenu', (e) => this.onContextMenu(e));

        document.addEventListener('pointerlockchange', () => {
            this.isLocked = document.pointerLockElement === canvas;
        });

        canvas.addEventListener('click', () => {
            canvas.requestPointerLock();
        });
    }

    onKeyDown(e) {
        this.keys[e.key.toLowerCase()] = true;
        
        // Block selection
        if (e.key >= '1' && e.key <= '5') {
            const index = parseInt(e.key) - 1;
            if (index < INVENTORY_BLOCKS.length) {
                this.player.setSelectedBlock(INVENTORY_BLOCKS[index]);
            }
        }

        // Jump
        if (e.key === ' ') {
            e.preventDefault();
            if (this.player.onGround) {
                this.player.velocity.y = this.player.jumpPower;
                this.player.onGround = false;
            }
        }
    }

    onKeyUp(e) {
        this.keys[e.key.toLowerCase()] = false;
    }

    onMouseMove(e) {
        if (!this.isLocked) return;

        const rotationSpeed = 0.005;
        this.player.rotation.order = 'YXZ';

        this.player.rotation.y -= e.movementX * rotationSpeed;
        this.player.rotation.x -= e.movementY * rotationSpeed;

        this.player.rotation.x = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.player.rotation.x));
        
        this.camera.rotation.order = 'YXZ';
        this.camera.rotation.copy(this.player.rotation);
    }

    onClick(e) {
        this.breakBlock();
    }

    onContextMenu(e) {
        e.preventDefault();
        this.placeBlock();
    }

    update(deltaTime) {
        const forward = new THREE.Vector3(0, 0, -1).applyEuler(this.player.rotation);
        const right = new THREE.Vector3(1, 0, 0).applyEuler(this.player.rotation);

        let moveVector = new THREE.Vector3();
        if (this.keys['w']) moveVector.add(forward);
        if (this.keys['s']) moveVector.sub(forward);
        if (this.keys['d']) moveVector.add(right);
        if (this.keys['a']) moveVector.sub(right);

        moveVector.y = 0;
        if (moveVector.length() > 0) {
            moveVector.normalize();
            this.player.velocity.x = moveVector.x * this.player.speed;
            this.player.velocity.z = moveVector.z * this.player.speed;
        } else {
            this.player.velocity.x = 0;
            this.player.velocity.z = 0;
        }

        // Ground detection
        const blockBelow = this.player.getBlockBelow();
        this.player.onGround = blockBelow !== BLOCK_TYPES.AIR;
        if (this.player.onGround && this.player.velocity.y < 0) {
            this.player.velocity.y = 0;
        }
    }

    breakBlock() {
        const raycaster = new THREE.Raycaster();
        raycaster.ray.origin.copy(camera.position);
        raycaster.ray.direction.setFromMatrixColumn(camera.matrix, 2).multiplyScalar(-1);

        const intersection = raycaster.ray.intersectBox(
            new THREE.Box3().setFromCenterAndSize(
                this.player.position,
                new THREE.Vector3(100, 100, 100)
            )
        );

        if (intersection) {
            const target = intersection.clone().add(raycaster.ray.direction.multiplyScalar(0.5));
            const bx = Math.floor(target.x / BLOCK_SIZE);
            const by = Math.floor(target.y / BLOCK_SIZE);
            const bz = Math.floor(target.z / BLOCK_SIZE);

            world.setBlock(bx, by, bz, BLOCK_TYPES.AIR);
        }
    }

    placeBlock() {
        const raycaster = new THREE.Raycaster();
        raycaster.ray.origin.copy(camera.position);
        raycaster.ray.direction.setFromMatrixColumn(camera.matrix, 2).multiplyScalar(-1);

        const target = this.player.position.clone().add(raycaster.ray.direction.multiplyScalar(5));
        const bx = Math.floor(target.x / BLOCK_SIZE);
        const by = Math.floor(target.y / BLOCK_SIZE);
        const bz = Math.floor(target.z / BLOCK_SIZE);

        if (this.player.inventory[this.player.selectedBlock] > 0) {
            world.setBlock(bx, by, bz, this.player.selectedBlock);
            this.player.inventory[this.player.selectedBlock]--;
            updateInventoryUI();
        }
    }
}

// AI Controller
class AIController {
    constructor(player) {
        this.player = player;
        this.targetPosition = null;
        this.buildMode = false;
        this.actionTimer = 0;
    }

    update(deltaTime, world, mainPlayer) {
        this.actionTimer += deltaTime;

        // Random exploration
        if (!this.targetPosition || this.actionTimer > 5) {
            this.targetPosition = new THREE.Vector3(
                (Math.random() - 0.5) * 100,
                30,
                (Math.random() - 0.5) * 100
            );
            this.actionTimer = 0;
        }

        // Move towards target
        const direction = this.targetPosition.clone().sub(this.player.position);
        if (direction.length() > 1) {
            direction.y = 0;
            direction.normalize();
            this.player.velocity.x = direction.x * this.player.speed;
            this.player.velocity.z = direction.z * this.player.speed;
        }

        // Random building
        if (Math.random() < 0.01) {
            this.buildBlock(world);
        }

        // Say something occasionally
        if (this.actionTimer > 8 && Math.random() < 0.3) {
            const messages = [
                "Found some trees!",
                "Building a house",
                "Nice view from here!",
                "Let's explore together!",
                "This spot looks good"
            ];
            addChatMessage(this.player.name, messages[Math.floor(Math.random() * messages.length)]);
        }

        // Ground detection for AI
        const blockBelow = this.player.getBlockBelow();
        this.player.onGround = blockBelow !== BLOCK_TYPES.AIR;
        if (this.player.onGround && this.player.velocity.y < 0) {
            this.player.velocity.y = 0;
        }

        // Occasional jump
        if (this.player.onGround && Math.random() < 0.02) {
            this.player.velocity.y = this.player.jumpPower;
        }
    }

    buildBlock(world) {
        const bx = Math.floor(this.player.position.x / BLOCK_SIZE);
        const by = Math.floor(this.player.position.y / BLOCK_SIZE);
        const bz = Math.floor(this.player.position.z / BLOCK_SIZE) + 2;

        const randomBlock = INVENTORY_BLOCKS[Math.floor(Math.random() * INVENTORY_BLOCKS.length)];
        if (this.player.inventory[randomBlock] > 0) {
            world.setBlock(bx, by, bz, randomBlock);
            this.player.inventory[randomBlock]--;
        }
    }
}

// World/Block management
class World {
    constructor() {
        this.chunks = new Map();
        this.blockGroup = new THREE.Group();
        scene.add(this.blockGroup);
        this.generateWorld();
    }

    generateWorld() {
        // Create terrain
        for (let x = -30; x < 30; x++) {
            for (let z = -30; z < 30; z++) {
                const height = Math.floor(20 + Math.sin(x * 0.1) * 5 + Math.cos(z * 0.1) * 5);
                
                for (let y = 0; y < height; y++) {
                    if (y < height - 1) {
                        this.setBlock(x, y, z, BLOCK_TYPES.STONE);
                    } else if (y === height - 1) {
                        this.setBlock(x, y, z, BLOCK_TYPES.GRASS);
                    }
                }

                // Add trees
                if (Math.random() < 0.05 && height > 15) {
                    const treeHeight = 5 + Math.floor(Math.random() * 3);
                    for (let ty = 0; ty < treeHeight; ty++) {
                        this.setBlock(x, height + ty, z, BLOCK_TYPES.WOOD);
                    }
                    for (let ty = treeHeight - 2; ty < treeHeight + 2; ty++) {
                        for (let tx = -2; tx <= 2; tx++) {
                            for (let tz = -2; tz <= 2; tz++) {
                                if (Math.random() < 0.6) {
                                    this.setBlock(x + tx, height + ty, z + tz, BLOCK_TYPES.LEAVES);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    getBlock(x, y, z) {
        if (y < 0 || y >= WORLD_HEIGHT) return BLOCK_TYPES.AIR;
        
        const key = `${x},${y},${z}`;
        const chunkKey = `${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`;
        
        if (!this.chunks.has(chunkKey)) {
            return BLOCK_TYPES.AIR;
        }

        const chunk = this.chunks.get(chunkKey);
        return chunk[key] || BLOCK_TYPES.AIR;
    }

    setBlock(x, y, z, blockType) {
        if (y < 0 || y >= WORLD_HEIGHT) return;

        const chunkKey = `${Math.floor(x / CHUNK_SIZE)},${Math.floor(z / CHUNK_SIZE)}`;
        
        if (!this.chunks.has(chunkKey)) {
            this.chunks.set(chunkKey, {});
        }

        const chunk = this.chunks.get(chunkKey);
        const key = `${x},${y},${z}`;

        if (blockType === BLOCK_TYPES.AIR) {
            delete chunk[key];
        } else {
            chunk[key] = blockType;
        }

        this.updateVisualization(x, y, z);
    }

    updateVisualization(x, y, z) {
        const blockId = `block_${x}_${y}_${z}`;
        
        // Remove old block if exists
        const oldBlock = this.blockGroup.getObjectByName(blockId);
        if (oldBlock) {
            this.blockGroup.remove(oldBlock);
        }

        const blockType = this.getBlock(x, y, z);
        if (blockType === BLOCK_TYPES.AIR) return;

        // Create cube geometry
        const geometry = new THREE.BoxGeometry(BLOCK_SIZE, BLOCK_SIZE, BLOCK_SIZE);
        const material = new THREE.MeshStandardMaterial({
            color: BLOCK_COLORS[blockType],
            roughness: 0.7
        });
        const cube = new THREE.Mesh(geometry, material);
        cube.position.set(x + 0.5, y + 0.5, z + 0.5);
        cube.name = blockId;
        this.blockGroup.add(cube);
    }
}

// Global variables
let world;
let players = [];
let player;
let lastTime = null;
let fps = 0;

// UI Management
function updateInventoryUI() {
    const container = document.getElementById('inventoryContainer');
    container.innerHTML = '';

    INVENTORY_BLOCKS.forEach((blockType, index) => {
        const count = player.inventory[blockType] || 0;
        const item = document.createElement('div');
        item.className = 'inventory-item';
        if (player.selectedBlock === blockType) {
            item.classList.add('selected');
        }
        item.style.backgroundColor = `#${BLOCK_COLORS[blockType].toString(16).padStart(6, '0')}`;
        item.textContent = count;
        item.title = `Block type ${index + 1}: ${count}`;
        item.addEventListener('click', () => player.setSelectedBlock(blockType));
        container.appendChild(item);
    });
}

function addChatMessage(name, message) {
    const chatMessages = document.getElementById('chatMessages');
    const msg = document.createElement('div');
    msg.className = `chat-message ${name === 'You' ? 'player' : 'ai'}`;
    msg.textContent = `${name}: ${message}`;
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Keep only last 10 messages
    while (chatMessages.children.length > 10) {
        chatMessages.removeChild(chatMessages.firstChild);
    }
}

function updateUI() {
    const now = performance.now();
    if (!lastTime) lastTime = now;
    const deltaTime = (now - lastTime) / 1000;
    lastTime = now;

    fps = Math.round(1 / deltaTime);
    document.getElementById('fps').textContent = fps;
    document.getElementById('pos').textContent = 
        `${player.position.x.toFixed(1)}, ${player.position.y.toFixed(1)}, ${player.position.z.toFixed(1)}`;
    document.getElementById('playerCount').textContent = players.length;
}

// Initialize game
function initGame() {
    world = new World();
    players = [];
    player = new Player('You', false);
    players.push(player);

    lastTime = null;

    // AI joins after 5 seconds
    setTimeout(() => {
        const ai = new Player('AI Helper', true);
        ai.position.set(10, 30, 10);
        players.push(ai);
        document.getElementById('playerCount').textContent = players.length;
        addChatMessage('AI Helper', 'Hello! I\'m here to explore with you!');
        document.getElementById('aiStatus').textContent = 'AI Joined!';
    }, 5000);

    // Update inventory UI
    updateInventoryUI();

    // Game loop
    function animate() {
        requestAnimationFrame(animate);

        const now = performance.now();
        if (!lastTime) lastTime = now;
        const deltaTime = Math.min((now - lastTime) / 1000, 0.016);
        lastTime = now;

        // Update all players
        players.forEach(p => p.update(world, deltaTime));

        updateUI();
        renderer.render(scene, camera);
    }

    animate();

    // Handle window resize
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

// Start game when page loads
window.addEventListener('load', initGame);