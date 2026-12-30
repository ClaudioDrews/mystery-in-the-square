extends Node2D

# The strange nights of the game (src/strange.js there), told by "omen" in its state: the lamps gone
# green, arms out of the pond and the fountain, people of the water in the dark sectors, what rises
# when the last lamp is out, and the saucer on the lawn. None of it touches the rules: only the saucer
# is in the way. This node draws the lights, over the fog; the rest stands among the trees.
const DIR = "res://strange/"
const DISC = Vector2(2390,1570) # the middle of the furrow
const FURROW = Vector2(176,50)
const DISC_SIZE = .56
const AFTER = .5 # how long the empty furrow is seen
# When the night is lost the saucer goes without its pilot, who comes running too late. Seconds since it
# began to stir: when he sets out, at what pace, and what he does from the moment he is under it.
const LATE = 1.3
const SPRINT = 330.
const FARTHEST = 620.
const TOO_LATE = [ # seconds, row, column, how high he jumps
    [.16,1,1,0.],[.20,1,2,34.],[.22,1,3,46.],[.16,1,4,0.],[.14,1,1,0.],[.20,1,2,44.],[.24,1,3,60.],[.22,1,4,0.],
    [.28,1,5,0.],[.28,1,6,0.],[.28,1,5,0.],[.28,1,6,0.],[.34,1,5,0.],[.42,1,6,0.],[1.1,1,7,0.],
    [.7,2,0,0.],[.9,2,1,0.],[1.1,2,2,0.],[.9,2,3,0.],[.7,2,4,0.],[.4,2,5,0.],[1.,2,6,0.],[1.1,2,7,0.]]
# On its first night it tries to leave and falls back, on the second it calls somebody with its five lights, and
# when either is lost it ends under a tarpaulin. Seconds from the moment it stirs until the page is told.
const STAYS = {"hop":5.6,"call":8.4,"tarp":4.2}
# Where they stand when the view comes to the saucer at the end, from its middle.
const MARKS = {"gato":Vector2(98,112), "preto":Vector2(-82,94), "preto2":Vector2(-142,98)}
# The pilot among the people of the square, on the last night: row and frame, and for how long. A sip now and then.
const WHO = "piloto"
const SIPS = [[3.2,4],[.35,5],[1.7,6],[.35,5],[2.6,4],[1.8,0],[1.2,1],[1.6,0]]
# They go aboard before it leaves: to the foot of the furrow, and up onto the hull with a leap. Where each stands
# before it, from the middle of the furrow, how fast he gets there, how long he waits there, and how long he is in the air.
const ABOARD = {"gato":[Vector2(66,70),120.,.5,.75], "piloto":[Vector2(-58,74),120.,1.2,.85]}
const HULL = Vector2(0,-98) # where they disappear
const PATIENCE = 6. # seconds: whoever is still on his way by then is there
const SAYS = [[.9,0],[1.1,3],[1.3,0],[.9,1]]
const PORTS = [Vector2(-160,-150),Vector2(-132,-135),Vector2(-72,-122),Vector2(24,-120),Vector2(12,-91)]
const REACH = 150. # how close to one of the water before it runs
const MOST = 3
# Where an arm may come out of the water, how large, and how many sectors must be dark before it does.
# The whole splash (SPLASH, at size 1) has to lie on water: off the banks, and behind the wall of the basin.
const SPLASH = Rect2(-76,-24,152,38)
const BASIN = Rect2(3100,2172,196,75) # the open water of the fountain, in front of its stem
const ARMS = [
    [Vector2(1492,2424),.62,1], [Vector2(1632,2756),.70,1], [Vector2(1726,2428),.54,2], [Vector2(1372,2852),.62,2],
    [Vector2(3148,2235),.60,2], [Vector2(3226,2236),.56,2], [Vector2(3133,2192),.42,3], [Vector2(3264,2190),.40,3],
]
const GREEN = Color(.36,1.,.58)

var square: Node
var sheets := {}
var omen := {}
var cult := false
var saucer := false
var eerie := 0. # how green the lamps are
var gold := 0. # 1 when they are yellow instead
var risen := 0. # how far the one who was asleep has come up
var lift := 0. # how far the saucer has gone, in seconds
var turn := 0. # how far the view has gone from Cláudio to the saucer
var gone := 0. # seconds since the saucer left the view
var arms := []
var deep := [] # the people of the water
var pause := 2.
var mat := ShaderMaterial.new()
var disc := Node2D.new()
var smoke := Node2D.new()
var god := Node2D.new()
var pilot := Node2D.new() # without his disguise, so that nobody learns who it was
var lane := {} # the way he comes: from, to, seconds
var clock := 0.
var boarding := {} # who is going aboard: the way there, and how long since he got there
var aboard := 0. # seconds
var bare := false # nothing left to show
var fire := preload("res://fire.gd").new() # of the shared dream

func setup(where: Node):
    square = where
    mat.shader = preload("res://figure.gdshader")
    mat.set_shader_parameter("keyed",0.)
    mat.set_shader_parameter("gleam",.62)
    material = square.halos.material
    for data in ARMS:
        var arm := {"node":Node2D.new(), "at":data[0], "size":data[1], "after":data[2], "frame":-1., "wait":randf_range(.5,5.), "sway":0.}
        # The fountain is one picture: whatever is in its basin stands in front of it.
        arm.node.position = Vector2(data[0].x,maxf(data[0].y,BASIN.end.y)) if BASIN.has_point(data[0]) else data[0]
        arm.node.material = mat
        arm.node.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
        arm.node.draw.connect(paint_arm.bind(arm))
        arm.node.visible = false
        square.depth.add_child(arm.node)
        arms.append(arm)
    disc.position = DISC+Vector2(0,FURROW.y*.55)
    disc.material = square.piece_mat
    disc.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    disc.draw.connect(paint_disc)
    disc.visible = false
    square.depth.add_child(disc)
    smoke.draw.connect(paint_smoke)
    disc.add_child(smoke)
    pilot.material = mat
    pilot.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    pilot.draw.connect(paint_pilot)
    pilot.visible = false
    square.depth.add_child(pilot)
    fire.setup(square,self)
    god.draw.connect(paint_god)
    god.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    god.visible = false
    square.add_child(god)

func prepare(batch: Array):
    for id in batch:
        if sheets.has(id): continue
        var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(DIR+id+".json"))
        var pixels := Image.load_from_file(DIR+id+".png")
        pixels.generate_mipmaps()
        sheets[id] = {"tex":ImageTexture.create_from_image(pixels), "cell":Vector2(meta.cell[0],meta.cell[1])}

# What the game says of this night. It comes before anybody is put in place: the saucer is in the way.
func read(told, fresh: bool):
    omen = told if told is Dictionary else {}
    cult = omen.get("kind","") == "cult"
    if omen.get("kind","") in ["yellow","toads"]: gold = 1.
    elif cult: gold = 0.
    var landed: bool = omen.get("kind","") == "saucer"
    if fresh:
        god.visible = false
        for arm in arms: arm.node.visible = false
        sheets.clear()
    if landed: prepare(["disc","pilot","tarp"])
    if cult: prepare(["arm","deep","god"])
    if omen.has("fire"): prepare(["fire","dance"])
    fire.read(omen,fresh)
    if landed != saucer:
        saucer = landed
        lift = 0.
        disc.visible = saucer
        block(saucer)
    if not fresh: return
    lift = 0.
    turn = 0.
    gone = 0.
    risen = 0.
    lane = {}
    pilot.visible = false
    aboard = 0.
    boarding = {}
    for id in ABOARD: square.bank.walkers[id].merge({"led":false,"veil":1.},true)
    eerie = green()
    pause = randf_range(1.,4.)
    for d in deep: d.node.queue_free()
    deep = []
    for arm in arms:
        arm.frame = -1.
        arm.wait = randf_range(.5,6.)

func over() -> String:
    return omen.get("end","")

func green() -> float:
    if over() == "calm": return 0.
    if omen.get("kind","") == "yellow": return minf(1.,.42+.16*float(omen.get("deep",0)))
    # The more Cláudio is taken with the doctor, the yellower they are.
    if omen.get("kind","") == "toads": return .9*float(omen.get("charm",0))
    if not cult: return 0.
    return minf(1.,.62+.14*float(omen.get("deep",0)))

func in_the_way(at: Vector2) -> bool:
    return saucer and ((at-DISC)/FURROW).length() < 1. or fire.in_the_way(at)

func block(on: bool):
    var paths: AStarGrid2D = square.link.paths
    if paths.region.size == Vector2i.ZERO: return
    var box := Rect2(DISC-FURROW,FURROW*2.).grow(square.link.TILE)
    for y in range(int(box.position.y/32),int(box.end.y/32)+1): for x in range(int(box.position.x/32),int(box.end.x/32)+1):
        var at := Vector2(x+.5,y+.5)*32.
        if ((at-DISC)/(FURROW+Vector2(14,12))).length() < 1.: paths.set_point_solid(Vector2i(x,y),on)

func advance(delta: float):
    clock += delta
    eerie = move_toward(eerie,green(),delta*.35)
    var up: bool = cult and over() == "rise"
    risen = move_toward(risen,float(up),delta*(.22 if up else .8))
    if leaving(): depart(delta)
    if over() == "dance": linger(delta)
    fire.advance(delta)
    var busy: bool = cult or saucer or eerie > 0. or risen > 0. or not deep.is_empty()
    if not busy and bare: return
    bare = not busy
    square.tell(square.lit_materials(),"eerie",eerie)
    square.tell(square.lit_materials(),"gold",gold)
    square.tell([square.floor_mat],"starry",float(omen.get("kind","") == "yellow"))
    square.tell(square.lit_materials(),"risen",risen)
    for arm in arms: reach(arm,delta)
    people(delta)
    god.visible = risen > 0.
    if god.visible:
        god.position = square.camera.position
        god.queue_redraw()
    if square.bank.walkers[WHO].here and not boarding.has(WHO): stands(square.bank.walkers[WHO])
    if saucer and square.in_view(DISC):
        disc.queue_redraw()
        smoke.queue_redraw()
    queue_redraw()

# Where the end puts somebody beside the saucer (MARKS). When it leaves they go aboard instead.
func marked(id: String) -> bool:
    return leaving() and over() != "leave" and MARKS.has(id)

func all_aboard(delta: float) -> bool:
    if turn < .45: return false
    aboard += delta
    var done := true
    for id in ABOARD:
        var w: Dictionary = square.bank.walkers[id]
        if not boarding.has(id):
            if not w.here: continue
            w.merge({"led":true,"errand":false,"moving":false},true)
            boarding[id] = {"way":square.link.way(w.at,DISC+ABOARD[id][0]).slice(1), "since":0.}
        var b: Dictionary = boarding[id]
        if not b.way.is_empty() and aboard > PATIENCE:
            w.at = DISC+ABOARD[id][0]
            b.way = []
        if not b.way.is_empty():
            done = false
            goes(w,b.way,ABOARD[id][1]*delta)
            if id == square.cat.WHO: w.act = square.cat.walks(w)
            else: w.act = {"row":0,"frame":int(w.phase*8.)%8,"side":-1. if w.left else 1.,"box":null,"own":true}
            continue
        w.moving = false
        b.since += delta
        var air: float = clampf((b.since-ABOARD[id][2])/ABOARD[id][3],0.,1.)
        if air < 1.: done = false
        leaps(w,id,air)
    return done

func goes(w: Dictionary, way: Array, far: float):
    var gap: Vector2 = (way[0]-w.at)*square.bank.GROUND
    w.moving = true
    if absf(gap.x) > 2.: w.left = gap.x < 0.
    w.phase = fmod(w.phase+minf(far,gap.length())/w.stride,1.)
    if gap.length() <= far:
        w.at = way[0]
        way.pop_front()
    else: w.at += gap.normalized()*far/square.bank.GROUND

func leaps(w: Dictionary, id: String, air: float):
    var foot: Vector2 = DISC+ABOARD[id][0]
    # The feet stay on the ground for the picture: what rises is only how he is drawn.
    w.at = Vector2(lerpf(foot.x,DISC.x+HULL.x,air*.8),foot.y)
    var up: float = (foot.y-DISC.y-HULL.y)*sin(air*PI*.5)+22.*sin(air*PI)
    w.veil = 1.-smoothstep(.72,1.,air)
    if id == square.cat.WHO:
        w.left = foot.x > DISC.x
        w.act = {"row":2,"frame":0 if air == 0. else 1 if air < .4 else 2 if air < .8 else 3,"side":-1. if w.left else 1.,"box":null,"shade":.8*(1.-air),"up":up,"own":true}
    else: w.act = {"row":2,"frame":0 if air == 0. and boarding[id].since < .8 else 1 if air == 0. else 2 if air < .5 else 3,"side":1.,"box":null,"shade":1.-air,"up":up,"own":true}

func stands(w: Dictionary):
    var poses: Array = SAYS if square.dialogue and square.speaker == WHO else SIPS
    var at := fmod(clock,poses.reduce(func(sum,pose): return sum+pose[0],0.))
    var frame := 0
    for pose in poses:
        at -= pose[0]
        if at < 0.:
            frame = pose[1]
            break
    w.act = {"row":3, "frame":frame, "side":1., "box":null, "profile":true}

# --- Arms: bubbles first, then up, swaying for a while, down again.
func reach(arm: Dictionary, delta: float):
    var due: bool = cult and over() != "calm" and int(omen.get("deep",0)) >= arm.after
    var hint: bool = cult and over() != "calm" and int(omen.get("deep",0)) == arm.after-1
    if arm.frame < 0.:
        arm.wait -= delta
        if arm.wait < 0.:
            if due: arm.merge({"frame":0.,"sway":randf_range(7.,16.)},true)
            arm.wait = randf_range(2.,7.)
    elif arm.frame < 7.: arm.frame += delta*6.
    elif arm.frame < 19.:
        arm.sway -= delta
        arm.frame += delta*4.2
        # The swaying frames repeat until it has had enough.
        if arm.frame >= 18. and arm.sway > 0. and due: arm.frame -= 10.
        if not due: arm.frame = 19.
    else:
        arm.frame += delta*6.
        if arm.frame >= 24.: arm.frame = -1.
    arm.bubbles = arm.frame < 0. and hint and fmod(clock*.8+arm.size*7.,3.) < 1.
    arm.node.visible = (arm.frame >= 0. or arm.bubbles) and square.in_view(arm.node.position)
    if arm.node.visible: arm.node.queue_redraw()

func paint_arm(arm: Dictionary):
    var sheet: Dictionary = sheets.arm
    var frame: int = clampi(int(arm.frame),0,23) if arm.frame >= 0. else 0 if fmod(clock*2.,2.) < 1. else 23
    var size: Vector2 = sheet.cell*arm.size
    arm.node.draw_texture_rect_region(sheet.tex,Rect2(arm.at-arm.node.position+Vector2(-size.x*.5,-size.y+SPLASH.end.y*arm.size),size),
        Rect2(Vector2(frame%8,frame/8)*sheet.cell,sheet.cell))

# --- The people of the water: they stand where it is dark, look, and run from whoever comes near.
func people(delta: float):
    pause -= delta
    var about: bool = cult and int(omen.get("deep",0)) > 0 and over() != "calm"
    if about and pause < 0. and deep.size() < MOST:
        pause = randf_range(1.5,4.)
        come()
    for d in deep.duplicate():
        d.time += delta
        var gap: Vector2 = (d.at-square.hero)*Vector2(1,1.6)
        if d.state == "watch":
            d.shown = move_toward(d.shown,1.,delta*1.4)
            d.moving = false
            # A few slow steps closer, as long as it stays dark.
            if d.time > d.still:
                var next: Vector2 = d.at-gap.normalized()*Vector2(1,.65)*34.*delta
                if gap.length() > REACH*1.5 and gap.length() < 420. and hides(next): step(d,next,96.)
                elif d.time > d.still+3.: d.merge({"time":0.,"still":randf_range(2.,6.)},true)
            if gap.length() < REACH or not about or square.sectors.darkness(d.at) < .5: d.merge({"state":"fright","time":0.},true)
            elif gap.length() > 900.: d.merge({"state":"run","time":3.},true)
        elif d.state == "fright":
            d.moving = false
            if d.time > .75: d.merge({"state":"run","time":0.,"way":flight(d)},true)
        else:
            var next: Vector2 = d.at+d.way*Vector2(1,.65)*300.*delta
            if hides(next): step(d,next,150.)
            else: d.time += delta*2.
            if d.time > 1.1: d.shown = move_toward(d.shown,0.,delta*2.2)
        d.node.position = d.at.round()
        d.node.modulate.a = d.shown
        if d.shown <= 0. and d.state == "run":
            d.node.queue_free()
            deep.erase(d)
        else: d.node.queue_redraw()

func hides(at: Vector2) -> bool:
    return square.open_at(at) and square.sectors.darkness(at) > .7

# The clearest way out, away from him.
func flight(d: Dictionary) -> Vector2:
    var away: Vector2 = (d.at-square.hero).normalized()
    var best := away
    var most := -INF
    for i in 12:
        var way := away.rotated((i-5.5)*.22)
        var far := 0
        while far < 14 and hides(d.at+way*Vector2(1,.65)*far*28.): far += 1
        var worth := far+way.dot(away)*3.
        if worth > most:
            most = worth
            best = way
    return best

func step(d: Dictionary, to: Vector2, stride: float):
    var by: Vector2 = square.ground_motion(to-d.at)
    d.at = to
    d.moving = true
    d.phase = fmod(d.phase+by.length()/stride,1.)
    d.heading = square.orientation(by)
    if d.heading == 0: d.left = by.x < 0.

# In the dark, at the edge of what he can see.
func come():
    for i in 24:
        var at: Vector2 = square.hero+Vector2(randf_range(230.,400.),0).rotated(randf()*TAU)*Vector2(1,.62)
        if not hides(at) or deep.any(func(d): return d.at.distance_to(at) < 120.): continue
        if not Rect2(square.view_corner(),square.view).grow(-50).has_point(at): continue
        var d := {"node":Node2D.new(), "at":at, "state":"watch", "time":0., "still":randf_range(1.5,5.), "shown":0.,
            "moving":false, "phase":0., "heading":1, "left":at.x > square.hero.x, "way":Vector2.ZERO}
        d.node.material = mat
        d.node.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
        d.node.position = at.round()
        d.node.modulate.a = 0.
        d.node.draw.connect(paint_deep.bind(d))
        square.depth.add_child(d.node)
        deep.append(d)
        return

func paint_deep(d: Dictionary):
    # A redraw may already be queued when a new case releases the sheet.
    if d.node.is_queued_for_deletion(): return
    var sheet: Dictionary = sheets.deep
    var row := 0
    var frame := 0
    var flip := false
    if d.state == "fright":
        row = 4
        frame = mini(7,int(d.time*9.))
        flip = d.at.x > square.hero.x
    elif d.moving:
        row = 0 if d.heading > 0 else 1 if d.heading < 0 else 3 if d.state == "run" else 2
        frame = int(d.phase*8.)%8
        flip = d.heading == 0 and d.left
    d.node.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
    d.node.draw_circle(Vector2.ZERO,24.,Color(0,0,0,.3))
    var breath: float = .008*sin(clock*2.2+d.at.x)
    d.node.draw_set_transform(Vector2.ZERO,0,Vector2(-1. if flip else 1.,1.+breath))
    var size: Vector2 = sheet.cell*.5
    d.node.draw_texture_rect_region(sheet.tex,Rect2(Vector2(-size.x*.5,-size.y+2.),size),Rect2(Vector2(frame,row)*sheet.cell,sheet.cell))

# --- The saucer. It leaves when its story ends well: the view goes to it, it shakes itself loose and
# rises out of the picture, and the page is told, which then shows the last page.
func leaving() -> bool:
    return saucer and (over() in ["leave","without"] or STAYS.has(over())) and gone < AFTER

func depart(delta: float):
    var way: float = square.hero.distance_to(DISC)
    turn = minf(1.,turn+delta/clampf(way/1000.,1.,3.4))
    # It stirs while the view is still coming to rest, so that nothing ever stands still.
    if over() == "leave" and not all_aboard(delta): return
    if turn > .85: lift += delta
    if over() == "without":
        if lane.is_empty(): lane = find_lane()
        pilot.visible = lift > LATE
        pilot.position = lane.from.lerp(lane.to,clampf((lift-LATE)/lane.time,0.,1.)).round()
        pilot.queue_redraw()
        if lift < LATE+lane.time+TOO_LATE.reduce(func(sum,act): return sum+act[0],0.): return
    if STAYS.has(over()):
        disc.queue_redraw()
        smoke.queue_redraw()
        if lift < STAYS[over()]: return
    # Above the picture counts only once the view is there: from the south it starts out above it.
    elif turn < 1. or disc.position.y-height() > square.camera.position.y-square.view.y*.5-90.: return
    gone += delta
    if gone >= AFTER and square.link.on(): square.link.host.event("away")

# The last picture of the shared dream: the view goes to the fire and stays there; it burns on behind the last page.
func linger(delta: float):
    turn = minf(1.,turn+delta/clampf(square.hero.distance_to(fire.AT)/1000.,1.,3.4))
    if turn < 1. or gone >= fire.LAST: return
    gone += delta
    if gone >= fire.LAST and square.link.on(): square.link.host.event("away")

# The corner of the view, on its way from Cláudio to the saucer. It lies low in the picture, with
# room to rise, and the view goes up a little after it.
func watch(from: Vector2) -> Vector2:
    if turn <= 0.: return from
    # The view comes down again to the one who stayed.
    var up := smoothstep(0.,900.,height())*(1.-smoothstep(5.6,7.4,lift) if over() == "without" else 1.)
    var room := Vector2(0,square.view.y*.14+180.*up)
    var to: Vector2 = ((fire.AT-Vector2(0,40) if over() == "dance" else DISC-room)-square.view*.5).clamp(Vector2.ZERO,square.extent-square.view)
    return from.lerp(to,turn*turn*turn*(turn*(turn*6.-15.)+10.))

func height() -> float:
    if over() == "hop": return hop()
    if STAYS.has(over()): return 0.
    # It hangs there for a moment, as if somebody aboard had asked to wait.
    if over() == "without": return 74.*smoothstep(.8,2.2,lift)+900.*pow(maxf(0.,lift-2.9)/3.2,2.2)
    return 900.*pow(maxf(0.,lift-.8)/3.6,2.2)

# Up by a hand, a moment in the air, and down again, with one small bounce.
func hop() -> float:
    if lift < 3.: return 46.*smoothstep(1.1,2.3,lift)+3.*sin(lift*30.)*smoothstep(1.4,2.2,lift)
    var fall := lift-3.
    if fall < .22: return 46.*(1.-pow(fall/.22,2.))
    return maxf(0.,10.*sin((fall-.22)/.26*PI)) if fall < .48 else 0.

# How bright one of the five lights is while it calls: one after another, a pause, and again.
func signal_of(port: int) -> float:
    var beat := fmod(maxf(0.,lift-.6),3.6)-port*.42
    return smoothstep(0.,.12,beat)*(1.-smoothstep(2.5,2.9,beat+port*.42)) if lift > .6 else 0.

# The longest free way to the foot of the furrow, from either side, clear of whoever stands about.
func find_lane() -> Dictionary:
    var best := {}
    var worth := -INF
    for side in [1.,-1.]: for dy in range(int(FURROW.y)+10,int(FURROW.y)+90,8):
        var to: Vector2 = DISC+Vector2(side*46.,dy)
        var far := 0.
        while far < FARTHEST:
            var at := to+Vector2(side*(far+20.),0)
            if not square.open_at(at) or square.hero.distance_to(at) < 60. or square.people.values().any(func(p): return p.distance_to(at) < 60.): break
            far += 20.
        # Close to the furrow, where no flower bed hides him, rather than from farther away.
        if far-dy*4. > worth:
            worth = far-dy*4.
            best = {"from":to+Vector2(side*far,0), "to":to, "time":maxf(.1,far/SPRINT), "left":side > 0.}
    return best

func paint_pilot():
    var sheet: Dictionary = sheets.pilot
    var since: float = lift-LATE-lane.time
    var act := [0.,0,int((lift-LATE)*SPRINT/150.*8.)%8,0.]
    if since >= 0.:
        for step_of in TOO_LATE:
            act = step_of
            since -= act[0]
            if since < 0.: break
    pilot.modulate.a = smoothstep(0.,.3,lift-LATE)
    pilot.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
    pilot.draw_circle(Vector2.ZERO,20.-act[3]*.12,Color(0,0,0,.3))
    var size: Vector2 = sheet.cell*.6
    pilot.draw_set_transform(Vector2(0,-act[3]),0,Vector2(-1. if act[1] == 0 and lane.left else 1.,1.))
    pilot.draw_texture_rect_region(sheet.tex,Rect2(Vector2(-size.x*.5,-size.y+2.),size),Rect2(Vector2(act[2],act[1])*sheet.cell,sheet.cell))

func paint_disc():
    if over() == "tarp":
        # Already there when the view arrives; from close by one sees it come over.
        var cover: Vector2 = sheets.tarp.cell*DISC_SIZE
        var on := smoothstep(.1,.9,turn)
        if on < 1.: disc.draw_texture_rect_region(sheets.disc.tex,Rect2(Vector2(-cover.x*.5,-cover.y),cover),Rect2(Vector2.ZERO,sheets.disc.cell))
        disc.draw_texture_rect(sheets.tarp.tex,Rect2(Vector2(-cover.x*.5,-cover.y),cover),false,Color(1,1,1,on))
        return
    var sheet: Dictionary = sheets.disc
    var size: Vector2 = sheet.cell*DISC_SIZE
    var up := height()
    var shake := sin(clock*46.)*1.6*smoothstep(0.,.5,lift)*(1.-smoothstep(1.4,2.4,lift))
    var at := Rect2(Vector2(-size.x*.5,-size.y),size)
    # The furrow stays; what flies is the hull.
    if up < 1.: disc.draw_texture_rect_region(sheet.tex,Rect2(at.position+Vector2(shake,0),size),Rect2(Vector2.ZERO,sheet.cell))
    else:
        disc.draw_texture_rect_region(sheet.tex,at,Rect2(Vector2(sheet.cell.x,0),sheet.cell))
        # It rights itself as it rises. The first night it never gets that far.
        disc.draw_set_transform(Vector2(shake,-size.y*.55-up),-.30*smoothstep(0.,120.,up))
        disc.draw_texture_rect_region(sheet.tex,Rect2(-size*Vector2(.5,.45),size),Rect2(Vector2(sheet.cell.x*2.,0),sheet.cell),Color(2,1,1))
        disc.draw_set_transform(Vector2.ZERO)

func paint_smoke():
    # Where it falls back the smoke comes out thicker.
    var thin := 1.+1.6*smoothstep(3.1,3.5,lift) if over() == "hop" else 0. if over() == "tarp" else 1.-smoothstep(.4,1.8,lift)
    if thin <= 0.: return
    for i in 7:
        var t := fmod(clock*.16+i/7.,1.)
        var at := Vector2(96+sin(clock*.7+i*2.)*7.+t*26.,-92-t*120.)
        smoke.draw_circle(at.round(),5.+t*17.,Color(.42,.45,.52,.20*sin(t*PI)*thin))

# Lights, added over everything.
func _draw():
    var halo: Texture2D = square.halo
    if saucer and over() == "call":
        for i in PORTS.size():
            var at: Vector2 = disc.position+PORTS[i]
            var much := signal_of(i)
            draw_texture_rect(halo,Rect2(at-Vector2(40,40),Vector2(80,80)),false,Color(.45,1.,.9,much))
            draw_texture_rect(halo,Rect2(at-Vector2(150,110),Vector2(300,220)),false,Color(.20,.85,.72,.16*much))
    elif saucer and gone == 0. and over() != "tarp" and square.in_view(DISC-Vector2(0,height())):
        var beat := pow(.5+.5*sin(clock*2.1),2.)+.6*minf(1.,lift)
        var at: Vector2 = disc.position-Vector2(0,height())
        # It loses heart as it falls.
        if over() == "hop": beat *= 1.-.85*smoothstep(3.,3.3,lift)
        for port in PORTS:
            draw_texture_rect(halo,Rect2(at+port-Vector2(22,22),Vector2(44,44)),false,Color(.35,1.,.86,.25+.55*beat))
        draw_texture_rect(halo,Rect2(at-Vector2(330,250),Vector2(660,340)),false,Color(.20,.85,.72,.10+.20*beat))
    # What light there is on the one left behind: the saucer's, and then a little of it that stays.
    if pilot.visible: draw_texture_rect(halo,Rect2(pilot.position-Vector2(120,130),Vector2(240,190)),false,Color(.25,.75,.66,.16+.30*(1.-smoothstep(200.,900.,height()))))
    fire.light(self)
    if cult:
        for arm in arms:
            if arm.node.visible and arm.frame >= 1.:
                draw_texture_rect(halo,Rect2(arm.at-Vector2(90,64)*arm.size*1.4,Vector2(180,84)*arm.size*1.4),false,Color(.16,.75,.45,.30))
        # Eyes that catch what light there is.
        for d in deep:
            if d.state == "watch" and not d.moving:
                for side in [-13.,13.]: draw_texture_rect(halo,Rect2(d.at+Vector2(side-9.,-98.),Vector2(18,18)),false,Color(.6,1.,.7,.55*d.shown))

# --- The one who was asleep, over the whole square, thin as fog.
func paint_god():
    var sheet: Dictionary = sheets.god
    var tall: float = square.view.y*1.02
    var size := Vector2(tall*sheet.cell.x/sheet.cell.y,tall)
    var t := smoothstep(0.,1.,risen)
    var at := Vector2(-size.x*.5+sin(clock*.5)*6.,-size.y*.52+(1.-t)*square.view.y*.55)
    # Slightly apart, twice: it is not quite in one place.
    for ghost in [[Vector2(-7,3),.16],[Vector2(6,-3),.16],[Vector2.ZERO,.44]]:
        god.draw_texture_rect(sheet.tex,Rect2(at+ghost[0]*(1.+.5*sin(clock*1.7)),size),false,Color(.62,1.5,.95,ghost[1]*t))
    var glare := .55+.45*sin(clock*3.1)
    for side in [Vector2(.4045,.342),Vector2(.4954,.339)]:
        var eye: Vector2 = at+side*size
        for r in [16.,9.,4.]: god.draw_circle(eye,r*(size.y/900.),Color(1.,.30,.16,.16*t*glare+.05*t))
