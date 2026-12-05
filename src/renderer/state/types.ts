export type CharsetId =
  | 'standard'
  | 'detailed'
  | 'blocks'
  | 'braille'
  | 'binary'
  | 'hex'
  | 'katakana'
  | 'shades'
  | 'dots'
  | 'dotdense'
  | 'numbers'
  | 'roman'
  | 'brackets'
  | 'symbols'
  | 'box'
  | 'lines'
  | 'arrows'
  | 'circles'
  | 'asciiart'
  | 'matrix'
  | 'custom';

export type ShapeCategory = 'all' | 'geo' | 'space' | 'tech' | 'nature' | 'art';

export interface BuiltInShapeMeta {
  id: BuiltInShapeId;
  label: string;
  category: Exclude<ShapeCategory, 'all'>;
  keywords: string;
}

export type BuiltInShapeId = string;

export type SourceKind = 'shape' | 'animated' | 'model' | 'image' | 'video' | 'webcam';

export type AnimatedSceneCategory = 'all' | 'nature' | 'space' | 'cyber' | 'math' | 'geo' | 'art';

export interface AnimatedSceneMeta {
  id: AnimatedSceneId;
  label: string;
  category: Exclude<AnimatedSceneCategory, 'all'>;
  keywords: string;
  desc: string;
}

export type AnimatedSceneId = string;

export const ANIMATED_SCENES: ReadonlyArray<AnimatedSceneMeta> = [
  // Nature & Blooming Flora (19)
  { id: 'bloomingLotus', label: 'Blooming Lotus', category: 'nature', keywords: 'flower petals bud pond bloom', desc: '28-petal lotus unfurling from bud with glowing pollen & ripples' },
  { id: 'sakuraBlossom', label: 'Sakura Blossom', category: 'nature', keywords: 'cherry flower pink spring petals', desc: '5-petal cherry blossom opening with drifting sakura petals' },
  { id: 'sunflowerBloom', label: 'Sunflower Bloom', category: 'nature', keywords: 'sun flower yellow gold rays', desc: '24 golden ray petals unfurling around a Fibonacci seed head' },
  { id: 'roseUnfurl', label: 'Rose Unfurl', category: 'nature', keywords: 'rose flower crimson bloom romance', desc: '4-tier velvety spiral rose slowly opening its heart' },
  { id: 'orchidBloom', label: 'Orchid Bloom', category: 'nature', keywords: 'flower exotic tropical petals', desc: 'Symmetrical exotic orchid unfurling arched wings' },
  { id: 'waterLilyBloom', label: 'Water Lily', category: 'nature', keywords: 'pond lily flower water ripples', desc: 'Floating lily pad & layered petals blooming over ripples' },
  { id: 'dandelionPuff', label: 'Dandelion Puff', category: 'nature', keywords: 'seeds float blow puff wish', desc: 'Spherical seed head expanding into floating spores & reforming' },
  { id: 'hibiscusBloom', label: 'Hibiscus Tropica', category: 'nature', keywords: 'flower tropical stamen bloom', desc: '5-petal hibiscus flaring wide around a central column' },
  { id: 'tulipCup', label: 'Spring Tulip', category: 'nature', keywords: 'tulip flower cup spring', desc: '6-petal sculpted tulip breathing open and closed' },
  { id: 'daisyOpen', label: 'Morning Daisy', category: 'nature', keywords: 'daisy white yellow bloom', desc: 'Bright radial daisy petals greeting the light' },
  { id: 'chrysanthemum', label: 'Star Chrysanthemum', category: 'nature', keywords: 'flower firework burst petals', desc: 'Dense multi-ringed starburst flower pulsing in waves' },
  { id: 'monarchFlutter', label: 'Monarch Butterfly', category: 'nature', keywords: 'butterfly wings insect flight', desc: 'Stained-glass butterfly wings flapping over hovering blooms' },
  { id: 'dragonflyHover', label: 'Neon Dragonfly', category: 'nature', keywords: 'dragonfly four wings insect pond', desc: 'Four translucent wings beating at dual phase above ripples' },
  { id: 'koiSwimSpiral', label: 'Koi Pond Swim', category: 'nature', keywords: 'fish koi swim water zen', desc: 'Sinuous multi-segment koi swimming an infinity figure-8' },
  { id: 'mantaGlide', label: 'Manta Ray Glide', category: 'nature', keywords: 'manta ocean wing swim glide', desc: 'Graceful oceanic manta undulating its wide pectoral wings' },
  { id: 'fireflyMeadow', label: 'Firefly Swarm', category: 'nature', keywords: 'fireflies glow bugs forest night', desc: 'Glowing firefly lights weaving through swaying blades' },
  { id: 'coralReefPulse', label: 'Living Coral Reef', category: 'nature', keywords: 'coral sea anemone underwater', desc: 'Branching sea coral swaying gently with rising bubbles' },
  { id: 'bambooSway', label: 'Bamboo Wind', category: 'nature', keywords: 'bamboo zen forest wind sway', desc: 'Segmented bamboo grove bending rhythmically in wind gusts' },
  { id: 'venusTrapSnap', label: 'Venus Flytrap', category: 'nature', keywords: 'plant carnivorous jaw snap', desc: 'Twin toothed trap lobes opening wide and snapping shut' },

  // Cosmos & Space (18)
  { id: 'cosmicNova', label: 'Supernova', category: 'space', keywords: 'star explosion shockwave blast', desc: 'Collapsing core erupting outward in a glowing shockwave ring' },
  { id: 'solarSystemOrbit', label: 'Solar Orrery', category: 'space', keywords: 'planets sun moons orbit system', desc: 'Sun & five planets circling along concentric orbital tracks' },
  { id: 'saturnMoons', label: 'Saturn & Moons', category: 'space', keywords: 'saturn rings moons planet tilt', desc: 'Ringed giant with shepherding moons & icy ring shimmer' },
  { id: 'binaryStarDance', label: 'Binary Stars', category: 'space', keywords: 'twin stars gravity dance orbit', desc: 'Two stars spiraling tightly with bridging mass stream' },
  { id: 'dysonSwarm', label: 'Dyson Swarm', category: 'space', keywords: 'megastructure solar panels sci-fi', desc: 'Tri-axis hexagonal collector rings harvesting a central star' },
  { id: 'pulsarLighthouse', label: 'Pulsar Beams', category: 'space', keywords: 'neutron star laser jet spin', desc: 'Spinning neutron star sweeping twin polar plasma cones' },
  { id: 'blackHoleAccretion', label: 'Black Hole Disk', category: 'space', keywords: 'singularity event horizon warp', desc: 'Event horizon surrounded by swirling relativistic rings' },
  { id: 'wormholeTunnel', label: 'Wormhole Tunnel', category: 'space', keywords: 'portal travel space funnel', desc: 'Traveling rings rushing through a flared spacetime throat' },
  { id: 'meteorShower', label: 'Meteor Shower', category: 'space', keywords: 'shooting stars asteroid streaks', desc: 'Inclined meteor streaks raining around a tiny planetoid' },
  { id: 'galaxySpiralArms', label: 'Spiral Galaxy', category: 'space', keywords: 'milky way arms stars spin', desc: 'Two-arm logarithmic spiral galaxy swirling with starlight' },
  { id: 'nebulaCloudMorph', label: 'Nebula Bloom', category: 'space', keywords: 'gas cloud pillar stars space', desc: 'Layer-blooming ionized gas shells pulsing around young stars' },
  { id: 'eclipseAlignment', label: 'Solar Eclipse', category: 'space', keywords: 'moon sun corona alignment', desc: 'Moon sliding into totality as diamond corona flares' },
  { id: 'cometTailSweep', label: 'Comet Orbit', category: 'space', keywords: 'halley comet tail ice sun', desc: 'Icy nucleus whipping past a sun with flaring plasma tail' },
  { id: 'ringStationSpin', label: 'Orbital Habitat', category: 'space', keywords: 'space station ring wheel sci-fi', desc: 'Centrifuge space station with docked shuttlebay spokes' },
  { id: 'gravityWellWave', label: 'Spacetime Well', category: 'space', keywords: 'gravity relativity grid ripple', desc: 'Orbital bodies depressing and rippling a spacetime mesh' },
  { id: 'starClusterBirth', label: 'Star Nursery', category: 'space', keywords: 'stars constellation flare cluster', desc: 'Proto-stars igniting and orbiting inside a stellar cradle' },
  { id: 'rocketBoosters', label: 'Orbital Launch', category: 'space', keywords: 'rocket flame thrust space exhaust', desc: 'Rocket firing pulsing plasma plumes and exhaust shock rings' },
  { id: 'warpDriveGrid', label: 'Hyperjump Warp', category: 'space', keywords: 'ftl lightspeed stars stretch', desc: 'Starfield rods stretching into hyperspace warp streaks' },

  // Cyber & Sci-Fi (19)
  { id: 'cyberPortal', label: 'Portal Awake', category: 'cyber', keywords: 'iris rings sci-fi gate', desc: 'Concentric holographic rings aligning as an energy iris opens' },
  { id: 'arcReactorCore', label: 'Arc Reactor', category: 'cyber', keywords: 'iron fusion turbine glow ring', desc: 'Toroidal copper coils & spinning core blades pulsing energy' },
  { id: 'reactorMeltdown', label: 'Fusion Containment', category: 'cyber', keywords: 'plasma magnetic core warning', desc: 'Pulsing core caged by counter-oscillating field rings' },
  { id: 'radarSweep3D', label: '3D Sonar Radar', category: 'cyber', keywords: 'radar sweep scan ping target', desc: 'Sweeping sonar beam lighting up orbiting blip targets' },
  { id: 'synthwaveSunGrid', label: 'Synthwave Sun', category: 'cyber', keywords: 'outrun retro 80s grid sun', desc: 'Sliced neon sun pulsing over scrolling perspective terrain' },
  { id: 'hologramGlobe', label: 'Holo Earth Scan', category: 'cyber', keywords: 'globe hologram wireframe scan', desc: 'Spinning wireframe planet swept by latitude laser bands' },
  { id: 'matrixRain3D', label: '3D Digital Rain', category: 'cyber', keywords: 'matrix code rain cascade cyber', desc: 'Cascading columns of luminous blocks falling through space' },
  { id: 'laserVaultGrid', label: 'Laser Security Grid', category: 'cyber', keywords: 'beams vault heist cyber trap', desc: 'Sweeping security lasers criss-crossing a protected core' },
  { id: 'hudTargetLock', label: 'Target Lock Iris', category: 'cyber', keywords: 'crosshair reticle hud zoom aim', desc: 'HUD brackets zooming and locking onto a spinning diamond' },
  { id: 'cyberEyeScan', label: 'Bionic Cyber Eye', category: 'cyber', keywords: 'eye iris pupil camera scan', desc: 'Mechanical iris blades dilating and scanning smoothly' },
  { id: 'shieldHexDome', label: 'Hex Forcefield', category: 'cyber', keywords: 'shield defense barrier dome ripple', desc: 'Energy impact ripples sweeping across a faceted dome' },
  { id: 'teleportBeam', label: 'Teleport Pad', category: 'cyber', keywords: 'transporter beam rings sci-fi', desc: 'Rising containment rings lifting energy motes in a column' },
  { id: 'dataStreamHelix', label: 'Data Conduit', category: 'cyber', keywords: 'fiber optic bits stream helix', desc: 'Packet blocks spiraling rapidly up twin data rails' },
  { id: 'glitchTesseract', label: 'Glitch Cube Matrix', category: 'cyber', keywords: 'cubes jitter glitch hypercube', desc: 'Shifting 3×3×3 cyber blocks snapping into alignment' },
  { id: 'mechaTurbine', label: 'Jet Afterburner', category: 'cyber', keywords: 'turbine fan engine thrust jet', desc: 'Counter-rotating compressor blades with pulsing thrust cones' },
  { id: 'neuralSynapse', label: 'Neural Network', category: 'cyber', keywords: 'brain ai nodes synapse fire', desc: 'Interconnected neuron nodes firing sequential signal pulses' },
  { id: 'serverBladePulse', label: 'Mainframe Rack', category: 'cyber', keywords: 'server datacenter leds blade', desc: 'Circular server monolith breathing telemetry status rings' },
  { id: 'scannerBeamWall', label: 'LiDAR Sweeper', category: 'cyber', keywords: 'lidar laser scan 3d plane', desc: 'Laser sheet sweeping back and forth over a sculpted core' },
  { id: 'quantumGateLock', label: 'Quantum Stargate', category: 'cyber', keywords: 'stargate chevron ring portal', desc: 'Chevron locks engaging around an undulating event iris' },

  // Physics & Wave Math (19)
  { id: 'kineticWave', label: 'Kinetic Wave', category: 'math', keywords: 'sine wave ribbon blocks sculpture', desc: 'Harmonic 3D ribbon wave of floating beveled prisms' },
  { id: 'ripplePondGrid', label: 'Drop Ripple Tank', category: 'math', keywords: 'water drop interference grid wave', desc: 'Radial standing wave ripples emanating from center impact' },
  { id: 'audioSpectrum3D', label: '3D EQ Spectrum', category: 'math', keywords: 'music visualizer bars bass', desc: 'Circular 3D equalizer towers pumping to harmonic beats' },
  { id: 'dnaDoubleWave', label: 'Unzipping DNA', category: 'math', keywords: 'dna genetics helix split merge', desc: 'Double helix gently breathing apart & snapping back together' },
  { id: 'pendulumWave', label: 'Pendulum Wave', category: 'math', keywords: 'physics pendulums phase sync', desc: '15-ball pendulum row cycling through snakes, waves & chaos' },
  { id: 'newtonsCradle', label: 'Newtons Cradle', category: 'math', keywords: 'physics collision balls momentum', desc: 'Steel spheres transferring kinetic swings side-to-side' },
  { id: 'lissajousRibbon', label: 'Lissajous Morph', category: 'math', keywords: 'oscilloscope knot math curve', desc: 'Glowing tracer beads orbiting a 3D harmonic knot' },
  { id: 'morseTorusPulse', label: 'Toroidal Pulse', category: 'math', keywords: 'torus donut ring bead wave', desc: 'Beaded ring undulating into a star-lobed standing wave' },
  { id: 'standingStringHarmonic', label: 'Harmonic Strings', category: 'math', keywords: 'guitar vibration sine nodes', desc: 'Plucked multi-harmonic strings vibrating cleanly' },
  { id: 'breathingMobius', label: 'Twisting Mobius', category: 'math', keywords: 'mobius strip topology loop', desc: 'Tilting Möbius bead track flexing through 3D space' },
  { id: 'kleinPulseLoop', label: 'Flux Vortex Torus', category: 'math', keywords: 'torus knot curl spin math', desc: 'Self-turning vortex coils cycling inside-out smoothly' },
  { id: 'parametricRose3D', label: 'Rhodonea Curve', category: 'math', keywords: 'polar math rose curve', desc: '3D mathematical polar rose rotating & blooming lobes' },
  { id: 'fourierEpicycles', label: 'Fourier Orbiters', category: 'math', keywords: 'epicycles circles vectors math', desc: 'Nested rotating arm wheels tracing harmonic orbits' },
  { id: 'plasmaFilament', label: 'Plasma Arcs', category: 'math', keywords: 'electricity sparks high voltage', desc: 'High-voltage plasma tendrils crackling between electrodes' },
  { id: 'gyroscopeGimbal', label: '3-Axis Gimbal', category: 'math', keywords: 'gyroscope rings compass spin', desc: 'Nested gimbal rings spinning harmoniously on X/Y/Z' },
  { id: 'foucaultSwing', label: 'Orbital Pendulum', category: 'math', keywords: 'gravity swing well orbit', desc: 'Heavy bob sweeping a rosette path over floor markers' },
  { id: 'doubleHelixLadder', label: 'Helix Ladder Spin', category: 'math', keywords: 'dna spiral climb rungs', desc: 'Translating spiral ladder rungs ascending endlessly' },
  { id: 'voronoiCellsPulse', label: 'Cellular Matrix', category: 'math', keywords: 'cells grid pulse organic math', desc: 'Organic hex-packed domes swelling in traveling waves' },
  { id: 'magneticFieldLines', label: 'Dipole Field Flux', category: 'math', keywords: 'magnet physics field beads', desc: 'Flux particles streaming continuously along dipole loops' },

  // Crystals & Mechanical Geometry (19)
  { id: 'crystalGrowth', label: 'Crystal Bloom', category: 'geo', keywords: 'quartz cluster gems erupt', desc: 'Quartz spires erupting and retracting with orbiting shards' },
  { id: 'rubiksTwist', label: 'Rubiks Twist Cube', category: 'geo', keywords: 'puzzle cube slices turn', desc: '3×3×3 cube layers slicing and twisting cleanly back home' },
  { id: 'platonicMorph', label: 'Platonic Nest', category: 'geo', keywords: 'icosahedron octahedron cube nest', desc: 'Five nested Platonic solids breathing outward in sequence' },
  { id: 'explodingIcosa', label: 'Icosahedron Bloom', category: 'geo', keywords: 'geodesic explode shards reform', desc: 'Faceted shards bursting cleanly outward and re-locking' },
  { id: 'voxelTowerWave', label: 'Voxel City Wave', category: 'geo', keywords: 'cubes grid blocks rise fall', desc: '6×6 grid of architectural voxel columns rising in waves' },
  { id: 'pyramidUnfold', label: 'Pyramid Unfold', category: 'geo', keywords: 'pyramid triangles bloom open', desc: 'Golden pyramid sides hinging open like a geometric flower' },
  { id: 'origamiLotusFold', label: 'Origami Bloom', category: 'geo', keywords: 'paper fold geometric diamond', desc: 'Sharp faceted origami blades folding into a star dome' },
  { id: 'geodesicPulse', label: 'Geodesic Dome', category: 'geo', keywords: 'dome struts breathing architecture', desc: 'Struts & nodes of a geodesic cage expanding gracefully' },
  { id: 'kaleidoscopePrism', label: 'Kaleidoscope', category: 'geo', keywords: 'mirrors symmetry prism tunnel', desc: 'Mirrored triangular prism wedges rotating symmetrically' },
  { id: 'clockworkGears', label: 'Clockwork Train', category: 'geo', keywords: 'gears cogs interlock machine', desc: 'Interlocking toothed gears driving a steady escapement' },
  { id: 'escapementWheel', label: 'Watch Tourbillon', category: 'geo', keywords: 'watch horology balance wheel', desc: 'Rotating tourbillon cage with oscillating balance wheel' },
  { id: 'sierpinskiBreathe', label: 'Fractal Tetrahedra', category: 'geo', keywords: 'sierpinski pyramid fractal math', desc: 'Recursive tetrahedron cluster expanding and nesting' },
  { id: 'mengerPulse', label: 'Menger Lattice', category: 'geo', keywords: 'fractal sponge cube hollow', desc: 'Hollowed Menger cube blocks pulsing along corners' },
  { id: 'ribbonCrown', label: 'Interlocked Rings', category: 'geo', keywords: 'mobius crown halo weave', desc: 'Six braided rings tilting through synchronized phases' },
  { id: 'spiralStairClimb', label: 'Endless Staircase', category: 'geo', keywords: 'escher stairs spiral architecture', desc: 'Circular helix steps cycling upward in seamless loop' },
  { id: 'facetedDiamond', label: 'Refracting Diamond', category: 'geo', keywords: 'gem crystal facet shine', desc: 'Crown & pavilion gem segments twisting in counter-phase' },
  { id: 'pistonEngine4', label: '4-Cylinder Engine', category: 'geo', keywords: 'pistons engine crank mechanical', desc: 'Four reciprocating pistons firing in crisp crank timing' },
  { id: 'dominoSpiral', label: 'Domino Ring Wave', category: 'geo', keywords: 'dominoes cascade tip circle', desc: 'Circle of slabs tipping in a continuous circular wave' },
  { id: 'honeycombCells', label: 'Honeycomb Hive', category: 'geo', keywords: 'hexagons bee cells wave', desc: 'Hexagonal prism cluster extruding in golden ripples' },

  // Creatures, FX & Optical Art (18)
  { id: 'jellySwim', label: 'Abyss Jelly', category: 'art', keywords: 'jellyfish ocean swim glow', desc: 'Rhythmic bioluminescent jellyfish bell & tentacle sweep' },
  { id: 'beatingHeart3D', label: 'Cyber Heartbeat', category: 'art', keywords: 'heart pulse lub-dub love glow', desc: 'Sculpted 3D heart pulsing with realistic double-beat glow' },
  { id: 'phoenixWings', label: 'Phoenix Rising', category: 'art', keywords: 'wings fire bird feathers', desc: 'Sweeping feathered fire wings beating upward with embers' },
  { id: 'owlFlight', label: 'Wingbeat Glide', category: 'art', keywords: 'bird wings fly soar', desc: 'Articulated wing spans rowing powerfully through the air' },
  { id: 'carouselSpin', label: 'Floating Carousel', category: 'art', keywords: 'merry go round carnival ride', desc: 'Canopy & rising/falling pillars of a luminous carousel' },
  { id: 'auroraBorealis', label: 'Aurora Curtains', category: 'art', keywords: 'northern lights sky wave ribbon', desc: 'Undulating celestial curtains shimmering across the horizon' },
  { id: 'fireworksBurst', label: 'ASCII Fireworks', category: 'art', keywords: 'fireworks celebration sparks sky', desc: 'Twin rockets launching upward and bursting in radial trails' },
  { id: 'fountainSpray', label: 'Particle Fountain', category: 'art', keywords: 'water fountain spray arcs', desc: 'Continuous parabolic water arcs cascading into a basin' },
  { id: 'candleFlame', label: 'Candlelight Glow', category: 'art', keywords: 'flame fire wax candle', desc: 'Warm wax pillar with a dancing, swaying teardrop flame' },
  { id: 'campfireEmbers', label: 'Campfire Sparks', category: 'art', keywords: 'fire wood logs sparks night', desc: 'Crossed logs with flickering flames & rising glowing embers' },
  { id: 'lanternFestival', label: 'Sky Lanterns', category: 'art', keywords: 'lanterns glow float celebration', desc: 'Paper sky lanterns drifting upward in warm spiral currents' },
  { id: 'windmillBlades', label: 'Windmill Breeze', category: 'art', keywords: 'windmill sails spin tower', desc: 'Tower & lattice sails turning serenely in the breeze' },
  { id: 'bellChimeSway', label: 'Temple Wind Chime', category: 'art', keywords: 'chime bells sway zen wind', desc: 'Suspended tubes and clapper swaying in harmonic arcs' },
  { id: 'mandalaWheel', label: 'Sacred Mandala', category: 'art', keywords: 'mandala kaleido sacred wheel', desc: 'Multi-ringed sacred geometry lotus wheel counter-rotating' },
  { id: 'hourglassFlow', label: 'Time Hourglass', category: 'art', keywords: 'sand time clock flow flip', desc: 'Sand granules streaming downward between glass bulbs' },
  { id: 'confettiBurst', label: 'Ribbon Confetti', category: 'art', keywords: 'party confetti tumble ribbons', desc: 'Spinning diamond confetti motes swirling upward in a vortex' },
  { id: 'dragonSerpent', label: 'Sky Dragon', category: 'art', keywords: 'dragon snake serpent sine', desc: 'Long sinuous dragon spine weaving in graceful 3D loops' },
  { id: 'eyeBlinkOrbit', label: 'Watchful Eye', category: 'art', keywords: 'eye blink pupil look orbit', desc: 'Sculpted eyelids blinking smoothly over a glancing iris' },
];

export const ANIMATED_SCENE_CATEGORIES: ReadonlyArray<{ id: AnimatedSceneCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'nature', label: 'Nature' },
  { id: 'space', label: 'Space' },
  { id: 'cyber', label: 'Cyber' },
  { id: 'math', label: 'Physics' },
  { id: 'geo', label: 'Geo' },
  { id: 'art', label: 'Art & FX' },
];

export function filterAnimatedScenes(
  query: string,
  category: AnimatedSceneCategory,
): AnimatedSceneMeta[] {
  const q = query.trim().toLowerCase();
  return ANIMATED_SCENES.filter((s) => {
    if (category !== 'all' && s.category !== category) return false;
    if (!q) return true;
    return (
      s.label.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q) ||
      s.keywords.toLowerCase().includes(q) ||
      s.desc.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
    );
  });
}

export type MediaMode = 'flat' | 'relief';

export type ViewMode = 'ascii' | 'raw' | 'split';

export type DitherMode = 'none' | 'bayer4' | 'bayer8' | 'noise';

export type LumaMode =
  | 'rec709'
  | 'rec601'
  | 'max'
  | 'min'
  | 'alpha'
  | 'red'
  | 'green'
  | 'blue'
  | 'average';

export type ColorChannel = 'luma' | 'red' | 'green' | 'blue' | 'alpha' | 'saturation';

export type PaletteId =
  | 'matrix'
  | 'cyan'
  | 'amber'
  | 'cyberpunk'
  | 'original'
  | 'mono'
  | 'ocean'
  | 'sunset'
  | 'magma'
  | 'vaporwave'
  | 'emerald'
  | 'gold'
  | 'rose'
  | 'ice'
  | 'synthwave'
  | 'grayscale'
  | 'pastel'
  | 'neon'
  | 'fire'
  | 'forest'
  | 'custom';

export type MaterialMode =
  | 'standard'
  | 'toon'
  | 'chrome'
  | 'normals'
  | 'wireframe'
  | 'metal'
  | 'glass'
  | 'clay'
  | 'flat'
  | 'emissive';

export type WallpaperPresetId =
  | '1920x1080'
  | '2560x1440'
  | '3840x2160'
  | '2560x1080'
  | '3440x1440'
  | '1080x1920'
  | 'custom';

export interface WallpaperPreset {
  id: WallpaperPresetId;
  label: string;
  width: number;
  height: number;
}

export const WALLPAPER_PRESETS: ReadonlyArray<WallpaperPreset> = [
  { id: '1920x1080', label: '1920 × 1080 (FHD)', width: 1920, height: 1080 },
  { id: '2560x1440', label: '2560 × 1440 (QHD)', width: 2560, height: 1440 },
  { id: '3840x2160', label: '3840 × 2160 (4K)', width: 3840, height: 2160 },
  { id: '2560x1080', label: '2560 × 1080 (Ultrawide)', width: 2560, height: 1080 },
  { id: '3440x1440', label: '3440 × 1440 (UWQHD)', width: 3440, height: 1440 },
  { id: '1080x1920', label: '1080 × 1920 (Phone)', width: 1080, height: 1920 },
  { id: 'custom', label: 'Custom', width: 1920, height: 1080 },
];

export type WallpaperQuality = 'performance' | 'balanced' | 'high' | 'ultra';

export const WALLPAPER_QUALITIES: ReadonlyArray<{
  id: WallpaperQuality;
  label: string;
  scale: number;
  hint: string;
}> = [
  {
    id: 'performance',
    label: 'Performance (75%)',
    scale: 0.75,
    hint: 'Lowest GPU load; slightly softer glyphs.',
  },
  {
    id: 'balanced',
    label: 'Balanced (100%)',
    scale: 1,
    hint: 'Native resolution with a good GPU/quality balance.',
  },
  {
    id: 'high',
    label: 'High (125%)',
    scale: 1.25,
    hint: 'Sharper glyph edges; moderate extra GPU load.',
  },
  {
    id: 'ultra',
    label: 'Ultra (150%)',
    scale: 1.5,
    hint: 'Maximum sharpness; highest GPU load.',
  },
];

export const WALLPAPER_FPS_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: 'Unlimited' },
  { value: 30, label: '30 FPS' },
  { value: 60, label: '60 FPS' },
  { value: 90, label: '90 FPS' },
  { value: 120, label: '120 FPS' },
  { value: 144, label: '144 FPS' },
];

export interface WallpaperState {
  enabled: boolean;
  preset: WallpaperPresetId;
  width: number;
  height: number;
  showSafeZones: boolean;
  offsetX: number;
  offsetY: number;
  /** Live-wallpaper render resolution multiplier. */
  quality: WallpaperQuality;
  /** Maximum live-wallpaper frame rate; 0 = unlimited. */
  fpsLimit: number;
  /** Freeze the live-wallpaper animation until resumed. */
  paused: boolean;
  /** Automatically pause the live wallpaper while on battery power. */
  pauseOnBattery: boolean;
}

export interface RotateAxes {
  x: boolean;
  y: boolean;
  z: boolean;
}

export interface EffectToggle {
  enabled: boolean;
  strength: number;
}

export interface EffectsState {
  scanlines: EffectToggle;
  bloom: EffectToggle;
  vignette: EffectToggle;
  chromaticAberration: EffectToggle;
  flicker: EffectToggle;
  grain: EffectToggle;
  pixelate: EffectToggle;
  sepia: EffectToggle;
  posterize: EffectToggle;
  invert: EffectToggle;
  glitch: EffectToggle;
  barrelDistortion: EffectToggle;
  hueRotate: EffectToggle;
  sharpen: EffectToggle;
  extraNoise: EffectToggle;
  crtCurve: EffectToggle;
}

export interface LightingState {
  keyIntensity: number;
  lightAngle: number;
  ambientLevel: number;
  rimIntensity: number;
  keyColor: string;
  ambientColor: string;
  rimColor: string;
  lightHeight: number;
}

export type UiSurfaceId = 'obsidian' | 'midnight' | 'slate' | 'pitch' | 'graphite' | 'lagoon';

export interface UiThemeState {
  accentColor: string;
  surface: UiSurfaceId;
  showHud: boolean;
  showHints: boolean;
}

export const UI_ACCENT_PRESETS: ReadonlyArray<{ label: string; color: string }> = [
  { label: 'Emerald', color: '#39ff9e' },
  { label: 'Cyan', color: '#3ee8ff' },
  { label: 'Amber', color: '#ffb020' },
  { label: 'Violet', color: '#a87bff' },
  { label: 'Rose', color: '#ff4d8d' },
  { label: 'Ice', color: '#e6edf3' },
  { label: 'Ultraviolet', color: '#8b5cf6' },
  { label: 'Sunset', color: '#ff7a45' },
  { label: 'Matrix', color: '#4ade80' },
];

export const UI_SURFACE_THEMES: ReadonlyArray<{
  id: UiSurfaceId;
  label: string;
  bgApp: string;
  bgPanel: string;
  bgElevated: string;
  bgInput: string;
  border: string;
}> = [
  {
    id: 'obsidian',
    label: 'Obsidian',
    bgApp: '#090c10',
    bgPanel: '#10151c',
    bgElevated: '#171e28',
    bgInput: '#0c1016',
    border: '#222c3a',
  },
  {
    id: 'midnight',
    label: 'Midnight Blue',
    bgApp: '#070b14',
    bgPanel: '#0d1424',
    bgElevated: '#131d33',
    bgInput: '#090f1c',
    border: '#1e2c4a',
  },
  {
    id: 'slate',
    label: 'Carbon Slate',
    bgApp: '#111317',
    bgPanel: '#181b20',
    bgElevated: '#20242b',
    bgInput: '#13161a',
    border: '#2d333d',
  },
  {
    id: 'pitch',
    label: 'Pitch Black',
    bgApp: '#020304',
    bgPanel: '#080a0d',
    bgElevated: '#0f1318',
    bgInput: '#050709',
    border: '#1c222b',
  },
  {
    id: 'graphite',
    label: 'Graphite',
    bgApp: '#0d0d10',
    bgPanel: '#141419',
    bgElevated: '#1c1c26',
    bgInput: '#121218',
    border: '#2b2b38',
  },
  {
    id: 'lagoon',
    label: 'Lagoon',
    bgApp: '#04120e',
    bgPanel: '#062019',
    bgElevated: '#082a22',
    bgInput: '#052019',
    border: '#0f3a30',
  },
];

export const BUILTIN_SHAPES: ReadonlyArray<BuiltInShapeMeta> = [
  // Geo & Math (38)
  { id: 'torusKnot', label: 'Torus Knot', category: 'geo', keywords: 'knot twist loop' },
  { id: 'sphere', label: 'Sphere', category: 'geo', keywords: 'ball orb globe round' },
  { id: 'cube', label: 'Cube', category: 'geo', keywords: 'box square block' },
  { id: 'torus', label: 'Donut / Torus', category: 'geo', keywords: 'ring donut torus' },
  { id: 'icosahedron', label: 'Icosahedron', category: 'geo', keywords: 'polyhedron d20 gem' },
  { id: 'octahedron', label: 'Octahedron', category: 'geo', keywords: 'diamond d8 polyhedron' },
  { id: 'dodecahedron', label: 'Dodecahedron', category: 'geo', keywords: 'd12 polyhedron' },
  { id: 'tetrahedron', label: 'Tetrahedron', category: 'geo', keywords: 'd4 pyramid triangle' },
  { id: 'pyramid', label: 'Pyramid', category: 'geo', keywords: 'egypt cone four' },
  { id: 'cone', label: 'Cone', category: 'geo', keywords: 'spike point' },
  { id: 'cylinder', label: 'Cylinder', category: 'geo', keywords: 'pillar tube column' },
  { id: 'capsule', label: 'Capsule', category: 'geo', keywords: 'pill cylinder' },
  { id: 'hexPrism', label: 'Hex Prism', category: 'geo', keywords: 'hexagon column' },
  { id: 'octPrism', label: 'Oct Prism', category: 'geo', keywords: 'octagon column' },
  { id: 'bipyramid', label: 'Bipyramid', category: 'geo', keywords: 'crystal gem diamond' },
  { id: 'doubleCone', label: 'Double Cone', category: 'geo', keywords: 'hourglass geometry' },
  { id: 'mobius', label: 'Möbius Strip', category: 'geo', keywords: 'mobius infinity math topology' },
  { id: 'lissajous', label: 'Lissajous Knot', category: 'geo', keywords: 'curve wave math tube' },
  { id: 'torusKnot23', label: 'Trefoil Knot (2,3)', category: 'geo', keywords: 'knot braid' },
  { id: 'torusKnot35', label: 'Knot (3,5)', category: 'geo', keywords: 'knot braid complex' },
  { id: 'torusKnot47', label: 'Knot (4,7)', category: 'geo', keywords: 'knot complex spiral' },
  { id: 'cinquefoilKnot', label: 'Cinquefoil Knot', category: 'geo', keywords: 'star knot 5' },
  { id: 'figureEightKnot', label: 'Figure-8 Knot', category: 'geo', keywords: 'loop braid math' },
  { id: 'solenoidCoil', label: 'Toroidal Coil', category: 'geo', keywords: 'coil spring torus' },
  { id: 'kleinBottle', label: 'Klein Bottle', category: 'geo', keywords: 'topology math surface' },
  { id: 'waveSurface', label: 'Ripple Wave', category: 'geo', keywords: 'sine water surface' },
  { id: 'twistedTower', label: 'Twisted Tower', category: 'geo', keywords: 'skyscraper helix stack' },
  { id: 'springHelix', label: 'Spring Helix', category: 'geo', keywords: 'coil spiral' },
  { id: 'doubleTorus', label: 'Double Torus', category: 'geo', keywords: 'interlocking rings' },
  { id: 'tripleRings', label: 'Triple Gimbal', category: 'geo', keywords: 'axis rings sphere' },
  { id: 'chainLinks', label: 'Chain Links', category: 'geo', keywords: 'chain metal loops' },
  { id: 'olympicRings', label: '5 Interlock Rings', category: 'geo', keywords: 'olympic circles' },
  { id: 'geodesicDome', label: 'Geodesic Dome', category: 'geo', keywords: 'wireframe sphere buckyball' },
  { id: 'voxelCluster', label: 'Voxel Cluster', category: 'geo', keywords: 'cubes blocks 3d grid' },
  { id: 'spiralStairs', label: 'Spiral Stairs', category: 'geo', keywords: 'staircase steps architecture' },
  { id: 'archGate', label: 'Arch Gate', category: 'geo', keywords: 'portal pillar monument' },
  { id: 'obelisk', label: 'Obelisk', category: 'geo', keywords: 'monument pillar egypt' },
  { id: 'hyperCube', label: 'Tesseract 4D', category: 'geo', keywords: 'hypercube 4d cube frame' },

  // Space & Sci-Fi (22)
  { id: 'blackHole', label: 'Black Hole', category: 'space', keywords: 'singularity accretion cosmos' },
  { id: 'saturn', label: 'Saturn & Rings', category: 'space', keywords: 'planet rings cosmos' },
  { id: 'galaxy', label: 'Spiral Galaxy', category: 'space', keywords: 'stars cosmos milky way' },
  { id: 'gridGlobe', label: 'Grid Globe', category: 'space', keywords: 'earth planet wireframe world' },
  { id: 'rocket', label: 'Rocket Ship', category: 'space', keywords: 'spacecraft launch shuttle' },
  { id: 'spaceship', label: 'Sci-Fi Fighter', category: 'space', keywords: 'starfighter jet wing' },
  { id: 'ufo', label: 'Flying Saucer', category: 'space', keywords: 'alien ufo saucer disc' },
  { id: 'binaryStars', label: 'Binary Stars', category: 'space', keywords: 'twin suns orbit' },
  { id: 'pulsar', label: 'Pulsar Jet', category: 'space', keywords: 'neutron star beam' },
  { id: 'spaceStation', label: 'Space Station', category: 'space', keywords: 'orbital ring sci-fi' },
  { id: 'satellite', label: 'Satellite', category: 'space', keywords: 'solar dish orbit' },
  { id: 'tieWing', label: 'Hex Wing Craft', category: 'space', keywords: 'tie fighter sci-fi' },
  { id: 'warpGate', label: 'Warp Stargate', category: 'space', keywords: 'portal ring sci-fi' },
  { id: 'comet', label: 'Ice Comet', category: 'space', keywords: 'meteor tail space' },
  { id: 'asteroid', label: 'Asteroid', category: 'space', keywords: 'rock crater moon' },
  { id: 'wormhole', label: 'Wormhole Tunnel', category: 'space', keywords: 'funnel warp grid' },
  { id: 'lunarLander', label: 'Lunar Lander', category: 'space', keywords: 'moon apollo craft' },
  { id: 'monolith2001', label: 'Space Monolith', category: 'space', keywords: 'slab orb 2001' },
  { id: 'dysonSphere', label: 'Dyson Sphere', category: 'space', keywords: 'megastructure sun rings' },
  { id: 'nebulaCore', label: 'Nebula Core', category: 'space', keywords: 'cosmos star cage' },
  { id: 'planetRingedIce', label: 'Ice Ring Planet', category: 'space', keywords: 'uranus neptune planet' },
  { id: 'orbitingMoons', label: 'Planetary System', category: 'space', keywords: 'solar moons orbit' },

  // Tech & Mechanical (22)
  { id: 'gear', label: 'Gear', category: 'tech', keywords: 'cog wheel mechanical' },
  { id: 'doubleGear', label: 'Double Gears', category: 'tech', keywords: 'cogs machine clockwork' },
  { id: 'planetaryGears', label: 'Planetary Gears', category: 'tech', keywords: 'transmission cogs' },
  { id: 'gyroscope', label: 'Gyroscope', category: 'tech', keywords: 'gimbal rings spin' },
  { id: 'robotHead', label: 'Cyber Robot', category: 'tech', keywords: 'bot mecha visor face' },
  { id: 'atom', label: 'Atom Model', category: 'tech', keywords: 'science electron orbit nucleus' },
  { id: 'turbine', label: 'Jet Turbine', category: 'tech', keywords: 'fan engine blades' },
  { id: 'propeller', label: 'Propeller', category: 'tech', keywords: 'aero plane blades' },
  { id: 'radarDish', label: 'Radar Dish', category: 'tech', keywords: 'antenna signal dish' },
  { id: 'cyberCube', label: 'Cyber Core Cube', category: 'tech', keywords: 'matrix box core' },
  { id: 'microchip', label: 'Microchip CPU', category: 'tech', keywords: 'processor silicon pins' },
  { id: 'serverRack', label: 'Server Rack', category: 'tech', keywords: 'datacenter tower blades' },
  { id: 'droneQuad', label: 'Quad Drone', category: 'tech', keywords: 'uav quadcopter rotors' },
  { id: 'cameraLens', label: 'Camera Lens', category: 'tech', keywords: 'optics glass photography' },
  { id: 'headphones', label: 'Headphones', category: 'tech', keywords: 'audio music headset' },
  { id: 'gamepad', label: 'Game Controller', category: 'tech', keywords: 'console joystick gaming' },
  { id: 'vinylRecord', label: 'Vinyl Record', category: 'tech', keywords: 'music lp disc' },
  { id: 'speakerCone', label: 'Studio Speaker', category: 'tech', keywords: 'audio woofer bass' },
  { id: 'wrench', label: 'Wrench Tool', category: 'tech', keywords: 'spanner mechanic' },
  { id: 'boltHex', label: 'Hex Bolt', category: 'tech', keywords: 'screw hardware' },
  { id: 'anvil', label: 'Blacksmith Anvil', category: 'tech', keywords: 'forge iron metal' },
  { id: 'teslaCoil', label: 'Tesla Coil', category: 'tech', keywords: 'electricity spark tower' },

  // Nature & Organic (15)
  { id: 'dna', label: 'DNA Helix', category: 'nature', keywords: 'science biology helix gene' },
  { id: 'crystal', label: 'Crystal Cluster', category: 'nature', keywords: 'gem mineral quartz' },
  { id: 'pineTree', label: 'Pine Tree', category: 'nature', keywords: 'forest evergreen nature' },
  { id: 'cactus', label: 'Saguaro Cactus', category: 'nature', keywords: 'desert plant' },
  { id: 'mushroom', label: 'Mushroom', category: 'nature', keywords: 'fungi toadstool forest' },
  { id: 'palmTree', label: 'Palm Tree', category: 'nature', keywords: 'tropical island beach' },
  { id: 'bonsai', label: 'Bonsai Tree', category: 'nature', keywords: 'zen plant tree' },
  { id: 'flowerLotus', label: 'Lotus Flower', category: 'nature', keywords: 'petal blossom sakura' },
  { id: 'snowflake', label: 'Snowflake', category: 'nature', keywords: 'ice winter crystal' },
  { id: 'mountainRange', label: 'Mountain Peaks', category: 'nature', keywords: 'terrain landscape peaks' },
  { id: 'volcano', label: 'Volcano', category: 'nature', keywords: 'lava magma mountain' },
  { id: 'nautilusShell', label: 'Nautilus Shell', category: 'nature', keywords: 'fibonacci spiral ocean' },
  { id: 'butterfly', label: 'Butterfly', category: 'nature', keywords: 'wings insect' },
  { id: 'jellyfish', label: 'Jellyfish', category: 'nature', keywords: 'ocean sea tentacles' },
  { id: 'fishLowPoly', label: 'Low-Poly Fish', category: 'nature', keywords: 'ocean swim animal' },

  // Art, Architecture & Symbols (19)
  { id: 'text3d', label: '3D Text', category: 'art', keywords: 'font letters typography' },
  { id: 'heart', label: '3D Heart', category: 'art', keywords: 'love shape valentine' },
  { id: 'star', label: '5-Point Star', category: 'art', keywords: 'badge award shape' },
  { id: 'crown', label: 'Royal Crown', category: 'art', keywords: 'king queen gold' },
  { id: 'sword', label: 'Cyber Sword', category: 'art', keywords: 'blade weapon katana' },
  { id: 'hourglass', label: 'Hourglass', category: 'art', keywords: 'time sand clock' },
  { id: 'diamondCut', label: 'Cut Diamond', category: 'art', keywords: 'gem jewel facet' },
  { id: 'shield', label: 'Knight Shield', category: 'art', keywords: 'armor crest defense' },
  { id: 'keyVintage', label: 'Vintage Key', category: 'art', keywords: 'lock skeleton key' },
  { id: 'trophyCup', label: 'Trophy Cup', category: 'art', keywords: 'award win gold' },
  { id: 'chessPawn', label: 'Chess Pawn', category: 'art', keywords: 'board game piece' },
  { id: 'chessRook', label: 'Chess Rook', category: 'art', keywords: 'castle tower game' },
  { id: 'chessKing', label: 'Chess King', category: 'art', keywords: 'crown cross game' },
  { id: 'diceD6', label: '6-Sided Die', category: 'art', keywords: 'dice cube random' },
  { id: 'infinityLoop', label: 'Infinity Loop', category: 'art', keywords: 'lemniscate forever 8' },
  { id: 'musicNote', label: 'Music Note', category: 'art', keywords: 'sound song melody' },
  { id: 'lightningBolt', label: 'Lightning Bolt', category: 'art', keywords: 'thunder zap electric' },
  { id: 'crescentMoon', label: 'Crescent Moon', category: 'art', keywords: 'night lunar sky' },
  { id: 'templePagoda', label: 'Pagoda Temple', category: 'art', keywords: 'zen asia architecture' },
];

export const SHAPE_CATEGORIES: ReadonlyArray<{ id: ShapeCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'geo', label: 'Geo' },
  { id: 'space', label: 'Space' },
  { id: 'tech', label: 'Tech' },
  { id: 'nature', label: 'Nature' },
  { id: 'art', label: 'Art' },
];

export function filterBuiltInShapes(
  query: string,
  category: ShapeCategory,
): BuiltInShapeMeta[] {
  const q = query.trim().toLowerCase();
  return BUILTIN_SHAPES.filter((s) => {
    if (category !== 'all' && s.category !== category) return false;
    if (!q) return true;
    return (
      s.label.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q) ||
      s.keywords.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q)
    );
  });
}

export const PALETTE_LABELS: ReadonlyArray<{ id: PaletteId; label: string }> = [
  { id: 'matrix', label: 'Matrix Green' },
  { id: 'cyan', label: 'Cyan' },
  { id: 'amber', label: 'Amber' },
  { id: 'cyberpunk', label: 'Cyberpunk' },
  { id: 'original', label: 'Original Colors' },
  { id: 'mono', label: 'Monochrome White' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'magma', label: 'Magma' },
  { id: 'vaporwave', label: 'Vaporwave' },
  { id: 'emerald', label: 'Emerald' },
  { id: 'gold', label: 'Gold' },
  { id: 'rose', label: 'Rose' },
  { id: 'ice', label: 'Ice' },
  { id: 'synthwave', label: 'Synthwave' },
  { id: 'grayscale', label: 'Grayscale' },
  { id: 'pastel', label: 'Pastel' },
  { id: 'neon', label: 'Neon' },
  { id: 'fire', label: 'Fire' },
  { id: 'forest', label: 'Forest' },
  { id: 'custom', label: 'Custom Gradient' },
];

export const ASCII_STATE_SCHEMA_VERSION = 1;

export interface AsciiState {
  schemaVersion: number;
  sourceKind: SourceKind;
  shape: BuiltInShapeId;
  animatedScene: AnimatedSceneId;
  text3d: string;
  mediaMode: MediaMode;
  reliefDepth: number;
  viewMode: ViewMode;
  splitPosition: number;
  columns: number;
  charset: CharsetId;
  customCharset: string;
  crispGlyphs: boolean;
  invert: boolean;
  contrast: number;
  brightness: number;
  gamma: number;
  dithering: DitherMode;
  ditherStrength: number;
  edgeDetection: boolean;
  edgeThreshold: number;
  edgeStrength: number;
  edgeColor: string;
  lumaMode: LumaMode;
  colorChannel: ColorChannel;
  glyphScale: number;
  hue: number;
  saturation: number;
  blackPoint: number;
  whitePoint: number;
  fov: number;
  autoRotate: boolean;
  autoRotateSpeed: number;
  rotateAxes: RotateAxes;
  /** Drag on an empty desktop area to orbit the live wallpaper. */
  desktopDrag: boolean;
  animationSpeed: number;
  palette: PaletteId;
  customColorA: string;
  customColorB: string;
  backgroundColor: string;
  backgroundColorB: string;
  backgroundGradient: boolean;
  transparentBg: boolean;
  temperature: number;
  tint: number;
  grayscale: number;
  originalBlend: number;
  paletteReverse: boolean;
  colorQuantization: number;
  colorDithering: boolean;
  lighting: LightingState;
  material: MaterialMode;
  effects: EffectsState;
  wallpaper: WallpaperState;
  ui: UiThemeState;
}

export const DEFAULT_ASCII_STATE: AsciiState = {
  schemaVersion: ASCII_STATE_SCHEMA_VERSION,
  sourceKind: 'shape',
  shape: 'torusKnot',
  animatedScene: 'bloomingLotus',
  text3d: 'ASCII',
  mediaMode: 'flat',
  reliefDepth: 0.75,
  viewMode: 'ascii',
  splitPosition: 0.5,
  columns: 140,
  charset: 'standard',
  customCharset: ' .:-=+*#%@',
  crispGlyphs: false,
  invert: false,
  contrast: 1.15,
  brightness: 0.0,
  gamma: 1.0,
  dithering: 'none',
  ditherStrength: 1,
  edgeDetection: false,
  edgeThreshold: 0.24,
  edgeStrength: 1,
  edgeColor: '#ffffff',
  lumaMode: 'rec709',
  colorChannel: 'luma',
  glyphScale: 1,
  hue: 0,
  saturation: 1,
  blackPoint: 0,
  whitePoint: 1,
  fov: 45,
  autoRotate: true,
  autoRotateSpeed: 0.65,
  rotateAxes: { x: false, y: true, z: false },
  desktopDrag: true,
  animationSpeed: 1.0,
  palette: 'matrix',
  customColorA: '#ff2a85',
  customColorB: '#3ee8ff',
  backgroundColor: '#070a0e',
  backgroundColorB: '#070a0e',
  backgroundGradient: false,
  transparentBg: false,
  temperature: 0,
  tint: 0,
  grayscale: 0,
  originalBlend: 0,
  paletteReverse: false,
  colorQuantization: 0,
  colorDithering: false,
  lighting: {
    keyIntensity: 2.2,
    lightAngle: 40,
    ambientLevel: 0.42,
    rimIntensity: 0.7,
    keyColor: '#ffffff',
    ambientColor: '#ffffff',
    rimColor: '#88ccff',
    lightHeight: 4.5,
  },
  material: 'standard',
  effects: {
    scanlines: { enabled: false, strength: 0.45 },
    bloom: { enabled: false, strength: 0.55 },
    vignette: { enabled: false, strength: 0.5 },
    chromaticAberration: { enabled: false, strength: 0.4 },
    flicker: { enabled: false, strength: 0.3 },
    grain: { enabled: false, strength: 0.3 },
    pixelate: { enabled: false, strength: 0.4 },
    sepia: { enabled: false, strength: 0.8 },
    posterize: { enabled: false, strength: 0.5 },
    invert: { enabled: false, strength: 1 },
    glitch: { enabled: false, strength: 0.4 },
    barrelDistortion: { enabled: false, strength: 0.4 },
    hueRotate: { enabled: false, strength: 0.5 },
    sharpen: { enabled: false, strength: 0.5 },
    extraNoise: { enabled: false, strength: 0.4 },
    crtCurve: { enabled: false, strength: 0.5 },
  },
  wallpaper: {
    enabled: false,
    preset: '1920x1080',
    width: 1920,
    height: 1080,
    showSafeZones: true,
    offsetX: 0,
    offsetY: 0,
    quality: 'balanced',
    fpsLimit: 60,
    paused: false,
    pauseOnBattery: false,
  },
  ui: {
    accentColor: '#39ff9e',
    surface: 'obsidian',
    showHud: true,
    showHints: true,
  },
};
