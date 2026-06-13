# Minecraft-like Game with AI

A browser-based 3D voxel game inspired by Minecraft, with an AI companion that joins you after 5 seconds!

## Features

- 🎮 First-person 3D voxel world
- 🤖 AI companion joins after 5 seconds and explores with you
- ⛏️ Place and break blocks
- 🌲 Procedurally generated terrain with trees
- 💬 Chat system with AI messages
- 📦 Inventory system
- 🎯 Multiple block types (stone, dirt, grass, wood, leaves)

## Controls

| Key | Action |
|-----|--------|
| **WASD** | Move forward/backward/left/right |
| **Space** | Jump |
| **Mouse** | Look around (click canvas first) |
| **Left Click** | Break block |
| **Right Click** | Place block |
| **1-5** | Select block type |

## How to Play

1. Open `index.html` in your web browser
2. Click the canvas to capture mouse input
3. Explore the world and build!
4. After 5 seconds, an AI companion will join you
5. Watch the AI explore and build alongside you

## Block Types

- 🪨 **Stone** (Key 1)
- 🟫 **Dirt** (Key 2)
- 🟢 **Grass** (Key 3)
- 🪵 **Wood** (Key 4)
- 🍃 **Leaves** (Key 5)

## Technical Details

- Built with **Three.js** for 3D rendering
- Procedurally generated terrain using noise functions
- AI controlled by simple state machine
- Block system with chunk-based storage
- Real-time UI updates (FPS, position, player count)

## Files

- `index.html` - Game interface and UI
- `game.js` - Core game logic, rendering, and AI
- `README.md` - This file

## Browser Requirements

- Modern browser with WebGL support (Chrome, Firefox, Edge, Safari)
- Minimum 2GB RAM recommended
- Stable internet connection (for Three.js CDN)

## Game World

- Procedurally generated terrain with natural elevation
- Trees spawn randomly across the landscape
- Infinite horizontal space (render distance limited)
- Height limit: 64 blocks

## AI Behavior

The AI companion will:
- Explore the world randomly
- Build structures with various block types
- Say encouraging messages
- Move around and interact with the environment
- Jump over obstacles

Enjoy building! 🎮