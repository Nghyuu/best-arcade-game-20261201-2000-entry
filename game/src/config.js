// config.js — every tuning number for STAR SALVAGE, in one place.
// Change a value here and the whole game retunes; no other file holds magic numbers.

export const CONFIG = {
  // Playfield (logical pixels; the canvas scales to the window).
  width: 960,
  height: 600,

  // The salvage tug.
  playerRadius: 16,
  playerThrust: 900, // px/s^2 of acceleration while a key is held
  playerMaxSpeed: 340, // px/s
  playerDrag: 2.6, // velocity damping per second
  playerTurnRate: 0, // the tug always faces its aim; no turn rate needed
  magnetRadius: 110, // pods closer than this drift toward the tug
  magnetPull: 260, // px/s^2 pull on pods inside the magnet radius
  fireCooldown: 0.22, // seconds between harpoon bolts
  boltSpeed: 620,
  boltRadius: 5,
  boltLife: 0.9, // seconds before a bolt fizzles

  // Lives and mercy.
  livesStart: 3,
  invulnerableSeconds: 2.2, // flashing mercy time after a hit
  respawnPause: 0.9, // frozen beat after losing a life

  // Asteroids.
  asteroidBaseSpeed: 55, // slowest drift at wave 1
  asteroidSpeedPerWave: 9, // extra speed each wave
  asteroidSpin: 2.4, // max radians per second of tumble
  asteroidRadiusMin: 14,
  asteroidRadiusMax: 46,
  asteroidSpawnMargin: 60, // spawned this far outside the playfield edge
  nearMissRadius: 46, // passing inside this ring (without touching) pays
  nearMissPoints: 25,

  // Cargo pods.
  podRadius: 13,
  podPoints: 50,
  goldenPodPoints: 150,
  goldenPodChance: 0.18, // share of pods that are golden
  podDrift: 24, // gentle drift speed of a pod
  comboWindow: 3.0, // seconds between grabs to keep the combo alive
  comboMax: 5, // multiplier caps at x5

  // Waves.
  podsPerWaveBase: 5, // wave 1 asks for 5 pods
  podsPerWaveExtra: 1, // one more pod each wave
  asteroidsPerWaveBase: 4, // wave 1 fields 4 asteroids
  asteroidsPerWaveExtra: 2, // two more each wave
  waveClearBonus: 200, // flat bonus for clearing a wave
  waveClearBonusPerWave: 50, // extra bonus per wave number

  // Scoring for shooting.
  shootBigPoints: 40, // breaking a large asteroid
  shootSmallPoints: 60, // breaking a small one (harder to hit)

  // Juice.
  shakeOnHit: 14, // screen shake pixels on losing a life
  shakeOnShoot: 1.5,
  particlesPerExplosion: 26,
  floatingTextLife: 1.1, // seconds a score popup stays up

  // Colours of the salvage yard.
  colors: {
    background: '#070a18',
    star: '#cdd7ff',
    tugHull: '#ffb02e',
    tugTrim: '#2e6bff',
    tugGlass: '#bfe8ff',
    pod: '#39d98a',
    podGold: '#ffd23e',
    asteroid: '#8a7f72',
    asteroidDark: '#5d5348',
    bolt: '#7df9ff',
    danger: '#ff4d5e',
    text: '#eef2ff',
    dim: '#8b93b8',
  },
};
