extends Node2D

# The ghost of Coronel Pedro Osório, on the walk (src/stroll.js in the game). He walks about near his
# monument, points at whoever comes close and judges them. After some minutes of that the ground cracks,
# gunpowder flares, the smoke of sulphur rises, and out of it comes Exu Tranca-Rua, who runs him off the
# picture with his trident. He gives a red light, and the light around him goes ("crown" in night.gdshaderinc).
# Once a walk: the game keeps count. This node draws the smoke, over everybody.
const Places = preload("res://places.gd")
const WHO = "Coronel"
const EXU = "Exu Tranca-Rua"
const AROUND = 700. # how near the monument the player has to be
const RING = Vector2(190,430) # how far from it he keeps
const HEAR = 230. # whoever comes this close is judged
const SAY = 6.5
const COMES = 35. # seconds spent on his side of the square before he appears
const MANNERS = 150. # seconds of judging people, while the player is about
const LEAST = 4 # and how many he judges at least
const FLAT = Vector2(1.,1.6)
# The coming of the Exu, in seconds.
const FIRE = 1.8
const RISE = 3.5
const REVEAL = 5.2
const HAT = 6.7
const FLEE = 8.6
const CHASE = 9.5
const LONGEST = 24.
const EMBER = Vector3(1.,.16,.07)
const AMBER = Vector3(1.,.74,.12)

var square: Node
var stage := "" # "", here, omen, chase
var time := 0. # in this stage
var waited := 0.
var began := Vector2.INF
var judged := {} # who -> when, on his own clock
var many := 0
var hold := 0. # seconds left of what he is saying
var target := ""
var side_on := false
var words := []
var turns := {"you":[], "them":[]}
var told = null
var hole := Vector2.INF
var open := 0. # of the hole
var dim := 0.
var fled := false
var over := false # for tonight
var puffs := []
var track := [] # the way the Coronel took
var ground := Node2D.new()
var haze := Node2D.new() # the smoke behind him
var glow := Sprite2D.new()
var flare := Sprite2D.new()

func setup(where: Node):
    square = where
    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    z_index = 6
    ground.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    ground.draw.connect(paint_hole)
    square.add_child(ground)
    square.move_child(ground,square.depth.get_index())
    haze.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    haze.draw.connect(func(): paint_smoke(haze,true))
    square.depth.add_child(haze) # sorted by where it comes from
    for light in [glow,flare]:
        light.texture = square.halo
        light.material = square.halos.material
        light.visible = false
        light.z_index = 5
        square.add_child(light)
    square.actors[EXU].material = square.exu_mat

func colonel() -> Dictionary: return square.bank.walkers[WHO]
func exu() -> Dictionary: return square.bank.walkers[EXU]

func on() -> bool: return stage != ""
# Something is going on that nobody else walks into.
func busy_now() -> bool: return on() and stage != "here"
# Left behind at his monument he is in nobody's way.
func holds() -> bool: return on() and (stage != "here" or colonel().at.distance_to(square.hero) < 900.)
# What stands there has a name once it can be seen.
func known() -> bool: return stage == "chase" or stage == "omen" and time > REVEAL+.5
# The Exu has come: nobody is talked to any more.
func upset() -> bool: return stage in ["omen","chase"]

func reset():
    stage = ""
    over = false
    time = 0.
    waited = 0.
    began = Vector2.INF
    judged = {}
    many = 0
    hold = 0.
    words = []
    turns = {"you":[], "them":[]}
    puffs = []
    hole = Vector2.INF
    open = 0.
    for w in [colonel(),exu()]: w.merge({"here":false,"shown":0.},true)
    shine(0.)
    show_all()

func monument() -> Vector2: return square.to_map(Places.LANDMARKS["Coronel Pedro Osório"])
func from_stone(at: Vector2) -> float: return ((at-monument())*FLAT).length()

func seen(at: Vector2, margin := 0.) -> bool:
    return Rect2(square.view_corner(),square.view).grow_individual(-margin,-margin-90.,-margin,-margin).has_point(at)

func clear_at(at: Vector2) -> bool:
    if not square.open_at(at) or from_stone(at) < RING.x: return false
    var tile := Vector2i((at/square.link.TILE).floor())
    return square.link.paths.is_in_boundsv(tile) and not square.link.paths.is_point_solid(tile)

# How badly something hides whoever stands here.
func hidden(at: Vector2) -> float:
    var much := 0.
    for t in square.trees:
        var trunk: Vector2 = t.node.position-at
        if absf(trunk.x) < 50. and trunk.y > 0. and trunk.y < 230.: much += 90.
    if at.y < monument().y and absf(at.x-monument().x) < 150.: much += 200.
    if not square.open_at(at+Vector2(0,30)): much += 60.
    return much

func say(kind: String) -> String:
    if turns[kind].is_empty():
        turns[kind] = range(told[kind].size())
        turns[kind].shuffle()
    return told[kind][turns[kind].pop_back()]

func advance(delta: float, news, busy: bool):
    if over: return
    if news != null: told = news
    elif not on(): return
    time += delta
    for w in [colonel(),exu()]: w.stay = 1e9
    match stage:
        "": wait(delta,busy)
        "here": judge(delta,busy)
        _: scene(delta)
    smoke(delta)
    show_all()

# Antônio is telling about a monument: nobody interrupts him. Then he makes room.
func guided() -> bool:
    var a: Dictionary = square.bank.walkers[square.link.guide.WHO]
    return a.here and a.age < 14.

func wait(delta: float, busy: bool):
    if began == Vector2.INF: began = square.hero
    var near: bool = from_stone(square.hero) < AROUND and square.hero.distance_to(began) > 20.
    waited = waited+delta if near and not busy else waited
    if waited < COMES or busy or guided(): return
    waited = COMES-1.
    var at := place(square.hero,Vector2(190,430))
    if at == Vector2.INF: return
    for other in square.bank.walkers.values():
        if other.ghost and not other.tale and not other.guide: other.here = false
    colonel().merge({"here":true, "at":at, "left":square.hero.x < at.x, "moving":false, "route":[at,at], "next":1, "way":-1, "rest":0., "speed":0.},true)
    stage = "here"
    time = 0.
    hold = 0.
    judged = {}
    square.bank.walkers[square.link.guide.WHO].here = false
    square.link.host.event("coronel:come")

# Open ground near the monument, so far from somebody, in the picture and in plain view.
func place(from: Vector2, far: Vector2) -> Vector2:
    var best := Vector2.INF
    var least := INF
    for i in 90:
        var at: Vector2 = monument()+Vector2(randf_range(RING.x,RING.y),0).rotated(randf()*TAU)/FLAT
        var gap := at.distance_to(from)
        if not clear_at(at) or gap < far.x or gap > far.y or not seen(at,60.): continue
        var worth := hidden(at)+randf()*60.
        if worth < least:
            least = worth
            best = at
    return best

func judge(delta: float, busy: bool):
    var w := colonel()
    var close: bool = w.at.distance_to(square.hero) < 900.
    if not close: time -= delta # he waits for somebody to judge
    var talking: bool = square.dialogue and square.speaker == WHO
    if talking:
        time -= delta
        hold = 0.
        words = []
        w.moving = false
        w.left = square.hero.x < w.at.x
        w.pose = [5,[0,1,2,3,2,1,0,0,4,5,6,7][int(square.speech_time*2.4)%12],w.left]
        return
    if hold > 0.:
        hold -= delta
        var to: Vector2 = square.place_of(target) if target != square.HERO else square.hero
        w.left = to.x < w.at.x
        var since := SAY-hold
        var frame := mini(int(since*5.),7) if since < 1.4 else 4+int(since*2.)%4
        if hold < .4: frame = 0
        # Somebody right below him is pointed at towards the viewer.
        w.pose = [3,frame,to.x > w.at.x] if absf(to.x-w.at.x) < 46. and to.y > w.at.y else [4 if side_on else 5,frame,w.left]
        w.moving = false
        if hold <= 0.:
            words = []
            w.rest = .8
        return
    if guided(): busy = true
    if not busy and time > MANNERS and (many >= LEAST or time > MANNERS*1.6) and close and seen(w.at,120.) and time-waited > 3.:
        waited = time
        if crack(): return
    if not busy and time > 1.8 and find(w.at): return
    if w.way < 0:
        var to := place(w.at,Vector2(120,420))
        if to == Vector2.INF: to = home(w.at)
        w.merge({"route":square.link.way(w.at,to), "next":1, "way":1, "speed":0., "rest":randf_range(.6,2.2), "pause":0.},true)
    square.bank.move(w,delta,Vector2.INF,false)
    if w.moving: w.pose = [0 if w.heading == 0 else 1 if w.heading > 0 else 2,int(w.phase*8.)%8,w.heading == 0 and w.left]
    else: w.pose = [4,0,w.left]

# Out of the picture he keeps to his own side of the square all the same.
func home(from: Vector2) -> Vector2:
    for i in 60:
        var at: Vector2 = monument()+Vector2(randf_range(RING.x,RING.y),0).rotated(randf()*TAU)/FLAT
        if clear_at(at) and at.distance_to(from) > 60.: return at
    return from

# Somebody close by whom he has not judged for a while: the player first.
func find(at: Vector2) -> bool:
    var near := HEAR
    target = ""
    for id in [square.HERO]+square.people.keys()+square.bank.present():
        if id in [WHO,EXU] or not square.actors[id].visible or square.actors[id].modulate.a < .6: continue
        if time-judged.get(id,-99.) < (17. if id == square.HERO else 34.): continue
        var to: Vector2 = square.hero if id == square.HERO else square.place_of(id)
        var gap := to.distance_to(at)*(.7 if id == square.HERO else 1.)
        if gap < near and gap > 30.:
            near = gap
            target = id
    if target == "": return false
    judged[target] = time+SAY
    many += 1
    hold = SAY
    side_on = randf() < .5
    words = [WHO,say("you" if target == square.HERO else "them")]
    return true

# --- the Exu
# Beside him on open ground, with the way out on the other side, and not at the player's feet.
func crack() -> bool:
    var from: Vector2 = colonel().at
    var best := Vector2.INF
    var least := INF
    for side in [-1.,1.]: for gap in [150.,180.,210.]: for dy in [0.,16.,-16.,34.,-34.,56.,-56.]:
        var at := from+Vector2(side*gap,dy)
        if not seen(at,70.) or not clear_at(at) or not square.open_at(at+Vector2(-34,0)) or not square.open_at(at+Vector2(34,0)): continue
        if at.distance_to(square.hero) < 105.: continue
        var worth := hidden(at)+absf(dy)+absf(gap-180.)*.5
        # Better that he does not run through the player.
        if (square.hero.x-from.x)*side < 0. and absf(square.hero.y-from.y) < 70.: worth += 50.
        worth += roofed(from,-side)
        if worth < least:
            least = worth
            best = at
    if best == Vector2.INF: return false
    hole = best
    haze.position = hole-Vector2(0,2)
    stage = "omen"
    time = 0.
    words = []
    puffs = []
    fled = false
    var w := colonel()
    w.moving = false
    w.speed = 0. # he forgets where he was going
    w.left = hole.x < w.at.x
    track = []
    exu().merge({"here":true, "at":hole, "shown":1., "left":w.at.x < hole.x, "moving":false, "speed":0., "pose":[]},true)
    square.link.host.event("coronel:crack")
    return true

# How much of the way out on that side lies under the crowns of trees, where nobody would see them run.
func roofed(from: Vector2, side: float) -> float:
    var much := 0.
    for t in square.trees:
        var to: Vector2 = t.center-from
        if to.x*side > -60. and to.x*side < 620. and absf(to.y+50.) < 170.: much += 45.
    return much

func scene(delta: float):
    var w := colonel()
    var x := exu()
    var before := time-delta
    open = clampf(time/FIRE,0.,1.)*(1.-clampf((time-CHASE-1.2)/1.8,0.,1.))
    if before < FIRE and time >= FIRE: square.link.host.event("coronel:exu")
    words = [WHO,told.fright] if time > FIRE+1.1 and time < HAT-.4 else [EXU,told.exu] if time > HAT and time < CHASE+2. else []
    # He sees it coming, jumps, and cannot take his eyes off it.
    if time < FIRE+.3: w.pose = [5,0,w.left]
    elif time < FLEE:
        var f := int((time-FIRE-.3)*6.)
        w.pose = [6,f,w.left] if f < 8 else [7,[0,7,6,7,1,7,2,3,4,5,6,7][(f-8)%12],w.left]
    else: run(w,delta,320.)
    if time < RISE: x.pose = []
    elif time < REVEAL: x.pose = [2,mini(int((time-RISE)*5.),7),false]
    elif time < HAT: x.pose = [3,mini(int((time-REVEAL)*6.),7),false]
    elif time < CHASE: x.pose = [4,mini(int((time-HAT)*4.),7),false]
    else: run(x,delta,335.)
    if time > FLEE and stage == "omen": stage = "chase"
    var ends: bool = time > LONGEST
    if stage == "chase":
        # Out of the picture, or at the end of his way: gone.
        if w.here and (w.way < 0 or not near_view(w.at) or ends): w.here = false
        if time > CHASE and not w.here and (x.way < 0 or not near_view(x.at) or ends): x.here = false
    dim = move_toward(dim,float(time > FIRE and x.here),delta*(1.1 if x.here else .9))
    shine(dim)
    var flash := maxf(0.,1.-absf(time-FIRE-.12)/.5)
    flare.visible = flash > 0.
    flare.position = hole-Vector2(0,30)
    flare.scale = Vector2(6.,5.)*(.5+flash*.5)
    flare.modulate = Color(1.,.90,.55,flash)
    if not fled and not w.here and not x.here:
        fled = true
        square.link.host.event("coronel:gone")
    if fled and open == 0. and dim == 0. and puffs.is_empty() and w.shown == 0. and x.shown == 0.:
        stage = ""
        over = true
        told = null

func near_view(at: Vector2) -> bool:
    return Rect2(square.view_corner(),square.view).grow_individual(60,20,60,120).has_point(at)

func run(w: Dictionary, delta: float, pace: float):
    if w.speed == 0.:
        var route := escape(w.at)
        # The Exu follows in his steps.
        if w.sheet == "exu": route = square.link.way(w.at,track[0]).slice(0,-1)+track
        else: track = route
        w.merge({"route":route, "next":1, "way":1, "rest":0., "pause":0., "pace":pace, "stride":150., "speed":pace},true)
    square.bank.move(w,delta,Vector2.INF,false)
    # He is drawn from the side whichever way he runs.
    if absf(w.direction.x) > .1: w.left = w.direction.x < 0.
    w.pose = [5 if w.sheet == "exu" else 8,int(w.phase*8.)%8,w.left]

# The shortest way out of the picture, away from the hole.
func escape(from: Vector2) -> Array:
    var side := signf(from.x-hole.x)
    var best := []
    var least := INF
    for far in [420.,200.]:
        for dy in [0.,70.,-70.,150.,-150.,240.,-240.,330.,-330.]:
            var at := Vector2(square.camera.position.x+side*(square.view.x*.5+far),from.y+dy)
            if not square.open_at(at): continue
            var route: Array = square.link.way(from,at)
            var long: float = square.link.ground(square,route)
            if long < least:
                least = long
                best = route
        if best: return best
    return [from,from+Vector2(side*260.,0)]

func shine(much: float):
    var x := exu()
    var at: Vector2 = x.at
    glow.visible = much > 0.
    if much > 0.:
        var beat := .9+.1*sin(square.elapsed*7.)*sin(square.elapsed*3.1)
        glow.position = at-Vector2(0,48)
        glow.scale = Vector2(2.7,2.3)*beat
        glow.modulate = Color(1.,.13,.06,.60*much*beat)
        square.tell(square.lit_materials(),"ember",EMBER)
        square.tell(square.shaded_materials(),"crown",Vector4(roundf(at.x),roundf(at.y),snappedf(much*.86,.01),0.))
        square.crown = Vector3(at.x,at.y,much*.86)
    elif square.told.get("ember") == EMBER:
        square.tell(square.lit_materials(),"ember",AMBER)
        square.tell(square.shaded_materials(),"crown",Vector4.ZERO)
        square.crown = Vector3.ZERO

# Sulphur: yellow, heavy, low over the ground before it rises.
func smoke(delta: float):
    if stage == "omen" and time > .9 and time < HAT and randf() < delta*(21. if time > FIRE else 8.):
        puffs.append({"at":hole+Vector2(randf_range(-40,40),randf_range(-14,6)), "go":Vector2(randf_range(-34,34),randf_range(-64,-20)), "age":0., "long":randf_range(2.4,4.4), "r":randf_range(5,12), "hue":randf(), "back":randf() < .7})
    for p in puffs:
        p.age += delta
        p.at += p.go*delta
        p.go.x += sin(p.age*2.+p.hue*6.)*8.*delta
        p.go.y *= 1.-.25*delta
    puffs = puffs.filter(func(p): return p.age < p.long)

func show_all():
    ground.queue_redraw()
    haze.queue_redraw()
    queue_redraw()
    if stage == "" and flare.visible: flare.visible = false

func cell(node: Node2D, row: int, frame: int, at: Vector2):
    var w := exu()
    node.draw_set_transform(at+Vector2(0,9))
    square.bank.stamp(node,w,frame,row)
    node.draw_set_transform(Vector2.ZERO)

func paint_hole():
    if open > 0.: cell(ground,0,mini(int(open*8.),7),hole)

# Most of the smoke is behind him; what is in front is thin.
func paint_smoke(node: Node2D, back: bool):
    for p in puffs:
        if p.back != back: continue
        var share: float = p.age/p.long
        var much: float = minf(share*5.,1.)*(1.-share)*(.42 if back else .17)
        var r: float = snappedf(p.r*(1.+share*1.7),2.)
        var tint := Color(.86,.80,.26).lerp(Color(.62,.66,.24),p.hue)
        # In blocks, like everything painted here.
        var at: Vector2 = ((p.at-node.position)/2.).floor()*2.
        for y in range(-int(r),int(r),4):
            var half := snappedf(sqrt(maxf(0.,r*r-(y+2.)*(y+2.))),2.)
            if half > 0.: node.draw_rect(Rect2(at.x-half,at.y+y,half*2.,4.),Color(tint,much))

func _draw():
    if stage == "omen" and time > FIRE and time < RISE+.5:
        var f := int((time-FIRE)*6.)
        # It flares up and sinks again.
        cell(self,1,f if f < 8 else maxi(0,15-f*1),hole)
    paint_smoke(self,false)
