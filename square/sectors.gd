extends RefCounted

# The four sectors of the game's blackouts. As in src/engine.js, each spot belongs to
# the sector of the closest of seven places, measured in cells of the game's grid.
# The game calls them North, West, Center and East; here they go by what stands there.
const NAMES = ["do lado do Theatro","do lado da Prefeitura","do centro","do lado do Museu"]
const PLACES = [
    [Vector2(9,4),Vector2(17,8)], # Q1
    [Vector2(5,13),Vector2(14,19)], # Q2
    [Vector2(17,15)], # Q3
    [Vector2(28,13),Vector2(25,22)], # Q4
]
const CENTER = 2 # by the fountain
const TEXEL = 32
const SOFT = 1.1 # width of the edge between two sectors, in cells
const WARNING = 1.5 # seconds of flicker before a sector goes out
const WINK = 2.4 # seconds the lamps take to dim, all together, and come back

var origin: Vector2
var unit: Vector2
var weights: Image # one channel per sector, adding up to 1
var veil: ImageTexture # what is out, drawn over the map
var order: Array = []
var dark := [false,false,false,false]
var fade := [0.,0.,0.,0.] # 1 when the sector is fully out
var failing := -1
var waning := -1 # the next to go: its lamps falter now and then
var beat := 0.
var lid := -1. # seconds into a wink of all the lamps together; below zero, there is none
var clock := 0.

func setup(world: Dictionary, extent: Vector2):
    origin = Vector2(world.origin[0],world.origin[1])
    unit = Vector2(world.unit[0],world.unit[1])
    if FileAccess.file_exists("res://world/weights.png"):
        weights = Image.load_from_file("res://world/weights.png")
    else:
        compute_weights(extent)
    cover()
    draw_order()

func compute_weights(extent: Vector2):
    var size := Vector2i((extent/TEXEL).ceil())
    weights = Image.create_empty(size.x,size.y,false,Image.FORMAT_RGBA8)
    for y in size.y: for x in size.x:
        var near := distances(Vector2(x+.5,y+.5)*extent/Vector2(size))
        var share := [0.,0.,0.,0.]
        var total := 0.
        for q in 4:
            var other := INF
            for o in 4: if o != q: other = minf(other,near[o])
            share[q] = smoothstep(-SOFT,SOFT,other-near[q])
            total += share[q]
        weights.set_pixel(x,y,Color(share[0]/total,share[1]/total,share[2]/total,share[3]/total))

# As in the game, the lights never start to go out in the center.
func draw_order():
    order = range(4)
    order.shuffle()
    if order[0] == CENTER:
        order.remove_at(0)
        order.insert(randi_range(1,3),CENTER)

# From the map to the grid of the game.
func cell(at: Vector2) -> Vector2:
    var plan := (origin-at)/unit
    return Vector2((plan.x+33.)/2.,(plan.y+36.)/3.6+3.).clamp(Vector2.ZERO,Vector2(33,26))

func distances(at: Vector2) -> Array:
    var here := cell(at)
    return PLACES.map(func(spots): return spots.map(func(s): return here.distance_to(s)).min())

func sector_at(at: Vector2) -> int:
    var near := distances(at)
    return near.find(near.min())

# How dark a spot of the map is, from 0 to 1. The shaders do the same sum.
func darkness(at: Vector2) -> float:
    var p := Vector2i((at/TEXEL).floor()).clamp(Vector2i.ZERO,weights.get_size()-Vector2i.ONE)
    var w := weights.get_pixelv(p)
    return minf(1.,w.r*fade[0]+w.g*fade[1]+w.b*fade[2]+w.a*fade[3])

# Half the detail is enough for the map, and it only changes with the sectors.
func cover():
    var size := weights.get_size()/2
    var sheet := Image.create_empty(size.x,size.y,false,Image.FORMAT_RGBA8)
    for y in size.y: for x in size.x:
        var w := weights.get_pixel(x*2,y*2)
        var shade := 0.
        for q in 4: if dark[q]: shade += w[q]
        sheet.set_pixel(x,y,Color(1,1,1,minf(1.,shade)))
    veil = ImageTexture.create_from_image(sheet)

func outage() -> Vector4:
    # The light on the ground is part of the picture: it dims together with a lamp that falters.
    var out := Vector4(fade[0],fade[1],fade[2],fade[3])
    if waning >= 0: out[waning] = maxf(out[waning],.6*weak())
    for q in 4: out[q] = maxf(out[q],.85*shut())
    return out

func all_dark() -> bool:
    return not false in dark

# The next sector starts to fail. Once the whole square is out, the power comes back.
func cut():
    if failing >= 0: return
    if all_dark():
        dark.fill(false)
        draw_order()
        cover()
        return
    for q in order:
        if not dark[q]:
            failing = q
            clock = 0.
            return

# Returns the sector that has just gone out, or -1.
func advance(delta: float) -> int:
    var gone := -1
    beat = fmod(beat+delta,3.7)
    if lid >= 0.:
        lid += delta
        if lid >= WINK: lid = -1.
    if failing >= 0:
        clock += delta
        if clock >= WARNING:
            gone = failing
            dark[gone] = true
            failing = -1
            cover()
    for q in 4: fade[q] = move_toward(fade[q],float(dark[q]),delta*4.2)
    return gone

# The lamps of a failing sector dip three times, slowly enough not to strobe.
func power(q: int) -> float:
    var open := 1.-.9*shut()
    if q != failing:
        return open*(1.-fade[q])*(1.-(.7*weak() if q == waning else 0.))
    return open*(1.-.7*dip(fmod(clock,.5)))

func wink(): lid = 0.

# As an eyelid: down, a moment closed, and up again.
func shut() -> float:
    return 0. if lid < 0. else smoothstep(.2,.8,lid)*(1.-smoothstep(1.3,WINK,lid))

# How far a faltering sector is from its full light: two dips close together, then a pause.
func weak() -> float:
    return maxf(dip(beat),dip(beat-.42))

func dip(t: float) -> float:
    return smoothstep(0.,.08,t)*(1.-smoothstep(.14,.28,t))
