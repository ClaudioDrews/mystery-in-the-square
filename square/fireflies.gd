extends Node2D

# Fireflies, as Pelotas used to have, and only in the period cases (link.gd): small green and yellow lights around the pond and over some of the lawns.
# Each one wanders about a place of its own and glows now and then. They are only seen; nothing here touches the
# rules. Fewer of them fly in the rain.
const POND = 100 # how many by the water
const PATCHES = 11 # lawns that have some
const EACH = 13
const APART = 640. # between two of those lawns
const SHORE = 130. # how far from the water they stay
const SAND = Rect2(780,1690,790,560) # nothing flies over the playground
const GREEN = Color(.46,1.,.30)
const YELLOW = Color(1.,.90,.28)

const HOMES = "res://world/fireflies.json"

var square
var swarm := [] # home, colour, and a pace of its own
var clock := 0.

func setup(owner_square: Node):
    square = owner_square
    visible = false
    material = square.halos.material
    # The export brings their homes ready (tools/bake.gd).
    if FileAccess.file_exists(HOMES):
        swarm = str_to_var(JSON.parse_string(FileAccess.get_file_as_string(HOMES)))
        return
    settle(square)

func settle(owner_square):
    square = owner_square
    var dice := RandomNumberGenerator.new()
    dice.seed = 1912
    var shore := []
    var lawns := []
    for y in range(900,int(square.extent.y)-300,24): for x in range(700,int(square.extent.x)-600,24):
        var at := Vector2(x,y)
        if not lawn(at): continue
        lawns.append(at)
        if by_water(at): shore.append(at)
    for i in POND: add(shore[dice.randi()%shore.size()],dice)
    var middles := []
    for n in 4000:
        if middles.size() >= PATCHES: break
        var at: Vector2 = lawns[dice.randi()%lawns.size()]
        if by_water(at) or middles.any(func(m): return m.distance_to(at) < APART): continue
        middles.append(at)
        for i in EACH:
            for turn in 20:
                var home := at+Vector2(sqrt(dice.randf())*210.,0).rotated(dice.randf()*TAU)*Vector2(1,.6)
                if lawn(home):
                    add(home,dice)
                    break

func lawn(at: Vector2) -> bool:
    var ground: Color = square.kind_at(at)
    return ground.r > .5 and ground.g < .4 and ground.b < .5 and not SAND.has_point(at)

func by_water(at: Vector2) -> bool:
    for i in 12:
        for r in [.5,1.]:
            if square.kind_at(at+Vector2.from_angle(i*TAU/12.)*SHORE*r).b > .5: return true
    return false

func add(home: Vector2, dice: RandomNumberGenerator):
    swarm.append({"home":home, "tint":GREEN if swarm.size()%2 else YELLOW, "beat":dice.randf_range(.16,.30), "turn":dice.randf()*TAU,
        "wide":dice.randf_range(26.,58.), "pace":dice.randf_range(.22,.45), "high":dice.randf_range(16.,62.), "rank":dice.randf()})

# How many of them are out in this weather.
func share() -> float: return lerpf(1.,.35,square.falling)

# On the ground under it: a slow loop that never quite repeats.
func ground(f: Dictionary) -> Vector2:
    var t: float = clock*f.pace+f.turn
    return f.home+Vector2(sin(t*1.7)+.5*sin(t*3.1+f.turn),.6*cos(t*1.3)+.3*sin(t*2.3))*f.wide*.67

func height(f: Dictionary) -> float: return f.high+10.*sin(clock*f.pace*2.9+f.turn*2.)

# From nothing to its full light and back, and then dark for a while.
func shine(f: Dictionary) -> float:
    var beat := fposmod(clock*f.beat+f.turn,1.)
    return smoothstep(0.,.14,beat)*(1.-smoothstep(.42,.74,beat))*clampf((share()-f.rank)*8.,0.,1.)

func advance(delta: float):
    if not visible: return
    clock += delta
    queue_redraw()

func _draw():
    var frame := Rect2(square.view_corner(),square.view).grow(90)
    for f in swarm:
        if not frame.has_point(f.home): continue
        var much := shine(f)
        if much <= .01: continue
        var foot := ground(f)
        var at := (foot-Vector2(0,height(f))).round()
        # Stronger where the lamps are out.
        var gloom: float = .75+.25*square.sectors.darkness(foot)
        draw_texture_rect(square.halo,Rect2(foot-Vector2(60,28),Vector2(120,56)),false,Color(f.tint,.34*much*gloom))
        draw_texture_rect(square.halo,Rect2(at-Vector2(38,38),Vector2(76,76)),false,Color(f.tint,.80*much*gloom))
        draw_texture_rect(square.halo,Rect2(at-Vector2(11,11),Vector2(22,22)),false,Color(f.tint,much))
        draw_rect(Rect2(at-Vector2(2,2),Vector2(4,4)),Color(f.tint.lerp(Color.WHITE,.35),much))
