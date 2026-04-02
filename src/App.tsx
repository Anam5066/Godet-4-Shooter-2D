import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Gamepad2, 
  Code2, 
  Play, 
  RotateCcw, 
  Heart, 
  Trophy, 
  MousePointer2, 
  Keyboard,
  ChevronRight,
  Copy,
  Check,
  Target,
  User,
  Zap
} from 'lucide-react';

// --- Types ---
interface Entity {
  id: number;
  x: number;
  y: number;
  radius: number;
}

interface Bullet extends Entity {
  vx: number;
  vy: number;
}

interface Enemy extends Entity {
  health: number;
}

// --- Constants ---
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const PLAYER_SPEED = 5;
const BULLET_SPEED = 10;
const ENEMY_SPEED = 2;
const SPAWN_RATE = 1500; // ms
const FIRE_RATE = 150; // ms

export default function App() {
  const [activeTab, setActiveTab] = useState<'demo' | 'code'>('demo');
  const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover'>('start');
  const [score, setScore] = useState(0);
  const [health, setHealth] = useState(100);
  const [copied, setCopied] = useState<string | null>(null);

  // Game Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const playerRef = useRef({ x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 });
  const bulletsRef = useRef<Bullet[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const keysRef = useRef<{ [key: string]: boolean }>({});
  const mousePosRef = useRef({ x: 0, y: 0 });
  const requestRef = useRef<number>(null);
  const lastSpawnRef = useRef<number>(0);
  const lastFireRef = useRef<number>(0);

  // --- Input Handlers ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysRef.current[e.key.toLowerCase()] = false; };
    const handleMouseMove = (e: MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      mousePosRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    };
    const handleMouseDown = () => {
      if (gameState === 'playing') shoot();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
    };
  }, [gameState]);

  const shoot = () => {
    const dx = mousePosRef.current.x - playerRef.current.x;
    const dy = mousePosRef.current.y - playerRef.current.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    bulletsRef.current.push({
      id: Date.now(),
      x: playerRef.current.x,
      y: playerRef.current.y,
      vx: (dx / dist) * BULLET_SPEED,
      vy: (dy / dist) * BULLET_SPEED,
      radius: 4
    });
  };

  const spawnEnemy = useCallback(() => {
    const side = Math.floor(Math.random() * 4);
    let x, y;
    if (side === 0) { x = Math.random() * CANVAS_WIDTH; y = -50; }
    else if (side === 1) { x = CANVAS_WIDTH + 50; y = Math.random() * CANVAS_HEIGHT; }
    else if (side === 2) { x = Math.random() * CANVAS_WIDTH; y = CANVAS_HEIGHT + 50; }
    else { x = -50; y = Math.random() * CANVAS_HEIGHT; }

    enemiesRef.current.push({
      id: Math.random(),
      x,
      y,
      radius: 15,
      health: 1
    });
  }, []);

  const resetGame = () => {
    setScore(0);
    setHealth(100);
    playerRef.current = { x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 };
    bulletsRef.current = [];
    enemiesRef.current = [];
    setGameState('playing');
  };

  // --- Game Loop ---
  const update = useCallback((time: number) => {
    if (gameState !== 'playing') return;

    // Movement
    if (keysRef.current['w'] || keysRef.current['arrowup']) playerRef.current.y -= PLAYER_SPEED;
    if (keysRef.current['s'] || keysRef.current['arrowdown']) playerRef.current.y += PLAYER_SPEED;
    if (keysRef.current['a'] || keysRef.current['arrowleft']) playerRef.current.x -= PLAYER_SPEED;
    if (keysRef.current['d'] || keysRef.current['arrowright']) playerRef.current.x += PLAYER_SPEED;

    // Constrain player
    playerRef.current.x = Math.max(20, Math.min(CANVAS_WIDTH - 20, playerRef.current.x));
    playerRef.current.y = Math.max(20, Math.min(CANVAS_HEIGHT - 20, playerRef.current.y));

    // Bullets
    bulletsRef.current = bulletsRef.current.filter(b => {
      b.x += b.vx;
      b.y += b.vy;
      return b.x > 0 && b.x < CANVAS_WIDTH && b.y > 0 && b.y < CANVAS_HEIGHT;
    });

    // Enemies
    if (time - lastSpawnRef.current > SPAWN_RATE) {
      spawnEnemy();
      lastSpawnRef.current = time;
    }

    // Auto-fire
    if (time - lastFireRef.current > FIRE_RATE) {
      shoot();
      lastFireRef.current = time;
    }

    enemiesRef.current.forEach(e => {
      const dx = playerRef.current.x - e.x;
      const dy = playerRef.current.y - e.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      e.x += (dx / dist) * ENEMY_SPEED;
      e.y += (dy / dist) * ENEMY_SPEED;

      // Collision with player
      if (dist < 30) {
        setHealth(prev => {
          const next = prev - 0.5;
          if (next <= 0) setGameState('gameover');
          return next;
        });
      }
    });

    // Bullet-Enemy Collision
    bulletsRef.current.forEach((b, bIdx) => {
      enemiesRef.current.forEach((e, eIdx) => {
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < e.radius + b.radius) {
          enemiesRef.current.splice(eIdx, 1);
          bulletsRef.current.splice(bIdx, 1);
          setScore(s => s + 100);
        }
      });
    });

    // Draw
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      
      // Background Grid
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 1;
      for(let i=0; i<CANVAS_WIDTH; i+=40) {
        ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, CANVAS_HEIGHT); ctx.stroke();
      }
      for(let i=0; i<CANVAS_HEIGHT; i+=40) {
        ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(CANVAS_WIDTH, i); ctx.stroke();
      }

      // Player
      ctx.save();
      ctx.translate(playerRef.current.x, playerRef.current.y);
      const angle = Math.atan2(mousePosRef.current.y - playerRef.current.y, mousePosRef.current.x - playerRef.current.x);
      ctx.rotate(angle);
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(-10, -10); ctx.lineTo(-10, 10); ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Bullets
      ctx.fillStyle = '#fbbf24';
      bulletsRef.current.forEach(b => {
        ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2); ctx.fill();
      });

      // Enemies
      ctx.fillStyle = '#ef4444';
      enemiesRef.current.forEach(e => {
        ctx.beginPath(); ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2); ctx.fill();
        // Glow effect
        ctx.shadowBlur = 10; ctx.shadowColor = '#ef4444';
      });
      ctx.shadowBlur = 0;
    }

    requestRef.current = requestAnimationFrame(update);
  }, [gameState, spawnEnemy]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [update]);

  // --- Code Snippets ---
  const godotCode = {
    player: `extends CharacterBody2D

const SPEED = 300.0
const FIRE_RATE = 0.15 # Seconds between shots
@export var bullet_scene: PackedScene

var fire_timer = 0.0

func _physics_process(delta):
    # Movement
    var direction = Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
    velocity = direction * SPEED
    move_and_slide()
    
    # Rotation to mouse
    look_at(get_global_mouse_position())
    
    # Auto-shooting logic
    fire_timer += delta
    if fire_timer >= FIRE_RATE:
        shoot()
        fire_timer = 0.0

func shoot():
    var bullet = bullet_scene.instantiate()
    get_parent().add_child(bullet)
    bullet.global_position = $Muzzle.global_position
    bullet.rotation = rotation`,
    enemy: `extends CharacterBody2D

var speed = 150.0
var player = null

func _ready():
    player = get_tree().get_first_node_in_group("player")

func _physics_process(delta):
    if player:
        var direction = global_position.direction_to(player.global_position)
        velocity = direction * speed
        move_and_slide()

func die():
    # Emit signal or update score
    queue_free()`,
    bullet: `extends Area2D

var speed = 600.0

func _process(delta):
    position += transform.x * speed * delta

func _on_body_entered(body):
    if body.has_method("die"):
        body.die()
        queue_free()

func _on_visible_on_screen_notifier_2d_screen_exited():
    queue_free()`
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-blue-500/30">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/20">
              <Target className="text-white" size={24} />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight">Godot 4 Shooter</h1>
              <p className="text-xs text-slate-400 font-mono">v1.0.0-stable</p>
            </div>
          </div>
          
          <nav className="flex bg-slate-800/50 p-1 rounded-lg border border-slate-700">
            <button 
              onClick={() => setActiveTab('demo')}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-md transition-all ${activeTab === 'demo' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <Gamepad2 size={18} />
              <span className="text-sm font-medium">Play Demo</span>
            </button>
            <button 
              onClick={() => setActiveTab('code')}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-md transition-all ${activeTab === 'code' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-200'}`}
            >
              <Code2 size={18} />
              <span className="text-sm font-medium">Godot Code</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        <AnimatePresence mode="wait">
          {activeTab === 'demo' ? (
            <motion.div 
              key="demo"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid lg:grid-cols-4 gap-8"
            >
              {/* Game Canvas Section */}
              <div className="lg:col-span-3 space-y-6">
                <div className="relative aspect-[4/3] bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl group">
                  <canvas 
                    ref={canvasRef}
                    width={CANVAS_WIDTH}
                    height={CANVAS_HEIGHT}
                    className="w-full h-full cursor-crosshair"
                  />

                  {/* UI Overlays */}
                  <div className="absolute top-6 left-6 flex gap-4">
                    <div className="bg-slate-950/80 backdrop-blur-md px-4 py-2 rounded-xl border border-slate-800 flex items-center gap-3">
                      <Heart className="text-red-500 fill-red-500" size={18} />
                      <div className="w-32 h-2 bg-slate-800 rounded-full overflow-hidden">
                        <motion.div 
                          className="h-full bg-red-500"
                          animate={{ width: `${health}%` }}
                        />
                      </div>
                    </div>
                    <div className="bg-slate-950/80 backdrop-blur-md px-4 py-2 rounded-xl border border-slate-800 flex items-center gap-3">
                      <Trophy className="text-yellow-500" size={18} />
                      <span className="font-mono font-bold text-yellow-500">{score.toLocaleString()}</span>
                    </div>
                  </div>

                  {/* Screens */}
                  <AnimatePresence>
                    {gameState === 'start' && (
                      <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="absolute inset-0 bg-slate-950/90 flex flex-center items-center justify-center text-center p-8"
                      >
                        <div className="max-w-md space-y-6">
                          <div className="w-20 h-20 bg-blue-600/20 rounded-3xl flex items-center justify-center mx-auto border border-blue-500/30">
                            <Play className="text-blue-500 fill-blue-500 ml-1" size={40} />
                          </div>
                          <h2 className="text-4xl font-black tracking-tighter">TOP-DOWN SHOOTER</h2>
                          <p className="text-slate-400">A web-based preview of the Godot 4 game logic. Survive as long as you can!</p>
                          <button 
                            onClick={resetGame}
                            className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-all shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 group"
                          >
                            START MISSION
                            <ChevronRight className="group-hover:translate-x-1 transition-transform" />
                          </button>
                        </div>
                      </motion.div>
                    )}

                    {gameState === 'gameover' && (
                      <motion.div 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="absolute inset-0 bg-red-950/90 flex flex-center items-center justify-center text-center p-8"
                      >
                        <div className="max-w-md space-y-6">
                          <h2 className="text-6xl font-black tracking-tighter text-red-500">GAME OVER</h2>
                          <div className="bg-slate-950/50 p-6 rounded-2xl border border-red-500/20">
                            <p className="text-slate-400 uppercase tracking-widest text-xs font-bold mb-1">Final Score</p>
                            <p className="text-4xl font-mono font-black text-white">{score.toLocaleString()}</p>
                          </div>
                          <button 
                            onClick={resetGame}
                            className="w-full py-4 bg-white text-slate-950 rounded-xl font-bold transition-all hover:bg-slate-200 flex items-center justify-center gap-2"
                          >
                            <RotateCcw size={20} />
                            TRY AGAIN
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Controls Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800 flex items-center gap-4">
                    <div className="w-10 h-10 bg-slate-800 rounded-lg flex items-center justify-center">
                      <Keyboard className="text-slate-400" size={20} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-500 uppercase">Movement</p>
                      <p className="text-sm font-medium">WASD or Arrow Keys</p>
                    </div>
                  </div>
                  <div className="bg-slate-900/50 p-4 rounded-xl border border-slate-800 flex items-center gap-4">
                    <div className="w-10 h-10 bg-blue-600/20 rounded-lg flex items-center justify-center">
                      <Zap className="text-blue-500" size={20} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-500 uppercase">Action</p>
                      <p className="text-sm font-medium">Automatic Fire Enabled</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Sidebar Info */}
              <div className="space-y-6">
                <div className="bg-blue-600/10 border border-blue-500/20 p-6 rounded-2xl space-y-4">
                  <h3 className="font-bold flex items-center gap-2">
                    <Zap className="text-blue-500" size={18} />
                    Game Features
                  </h3>
                  <ul className="space-y-3 text-sm text-slate-300">
                    <li className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5" />
                      Smooth 2D physics-based movement
                    </li>
                    <li className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5" />
                      Dynamic enemy spawning & tracking
                    </li>
                    <li className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5" />
                      Projectile collision detection
                    </li>
                    <li className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5" />
                      Health & Score management systems
                    </li>
                  </ul>
                </div>

                <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
                  <h3 className="font-bold">Godot 4 Migration</h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    This demo uses React Canvas, but the logic mirrors Godot's <code className="text-blue-400">_physics_process</code> loop. Switch to the Code tab to see the GDScript implementation.
                  </p>
                  <button 
                    onClick={() => setActiveTab('code')}
                    className="text-blue-500 text-sm font-bold hover:underline flex items-center gap-1"
                  >
                    View Godot Scripts <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="code"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-8"
            >
              <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                <div className="bg-slate-800/50 px-6 py-4 border-b border-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <User className="text-blue-400" size={20} />
                    <h3 className="font-bold">Player.gd</h3>
                  </div>
                  <button 
                    onClick={() => copyToClipboard(godotCode.player, 'player')}
                    className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white"
                  >
                    {copied === 'player' ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                  </button>
                </div>
                <pre className="p-6 overflow-x-auto font-mono text-sm leading-relaxed text-blue-300">
                  <code>{godotCode.player}</code>
                </pre>
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                  <div className="bg-slate-800/50 px-6 py-4 border-b border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Target className="text-red-400" size={20} />
                      <h3 className="font-bold">Enemy.gd</h3>
                    </div>
                    <button 
                      onClick={() => copyToClipboard(godotCode.enemy, 'enemy')}
                      className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white"
                    >
                      {copied === 'enemy' ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                    </button>
                  </div>
                  <pre className="p-6 overflow-x-auto font-mono text-sm leading-relaxed text-red-300">
                    <code>{godotCode.enemy}</code>
                  </pre>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
                  <div className="bg-slate-800/50 px-6 py-4 border-b border-slate-700 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Zap className="text-yellow-400" size={20} />
                      <h3 className="font-bold">Bullet.gd</h3>
                    </div>
                    <button 
                      onClick={() => copyToClipboard(godotCode.bullet, 'bullet')}
                      className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-white"
                    >
                      {copied === 'bullet' ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                    </button>
                  </div>
                  <pre className="p-6 overflow-x-auto font-mono text-sm leading-relaxed text-yellow-300">
                    <code>{godotCode.bullet}</code>
                  </pre>
                </div>
              </div>

              <div className="bg-slate-900/50 border border-slate-800 p-8 rounded-2xl">
                <h3 className="text-xl font-bold mb-4">Implementation Guide</h3>
                <div className="grid md:grid-cols-3 gap-8">
                  <div className="space-y-2">
                    <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center font-bold text-sm">1</div>
                    <h4 className="font-bold">Input Map</h4>
                    <p className="text-sm text-slate-400">Go to Project Settings &gt; Input Map. Add "ui_up", "ui_down", "ui_left", "ui_right" and "shoot" (Left Mouse Button).</p>
                  </div>
                  <div className="space-y-2">
                    <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center font-bold text-sm">2</div>
                    <h4 className="font-bold">Node Groups</h4>
                    <p className="text-sm text-slate-400">Select the Player node and add it to a group named "player" so enemies can find it using <code className="text-blue-400">get_first_node_in_group</code>.</p>
                  </div>
                  <div className="space-y-2">
                    <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center font-bold text-sm">3</div>
                    <h4 className="font-bold">Signals</h4>
                    <p className="text-sm text-slate-400">Connect the <code className="text-blue-400">body_entered</code> signal of the Bullet (Area2D) to its own script to handle enemy hits.</p>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
