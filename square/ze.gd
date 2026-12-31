extends "res://act.gd"

# Zé Pilintra, on the walk (src/stroll.js in the game). His music comes in, the night gets darker and a black
# shape leans on the column of the doorway, at the corner towards the market. It turns into him, a little
# transparent, with a pale pink light. He greets and dances, and so does Christopher. The companion comes to
# see, and the two talk about him. Then he sees Lu: he starts, falls in love, leaps, blows her a kiss and dances
# again, for her now, with a word for her here and there and an answer from her, and slides away backwards. When he
# is gone, petals of red roses rain on her and the two laugh. Once a walk: the game keeps count.
# This node draws the petals in the air.
#
# All of it follows his song (src/music/ze-midnight-fever.ogg, 120 beats a minute): it is heard from second 12, the
# drums enter as he begins to dance, and he sees Lu where they stop.
const WHO = "Zé Pilintra"
const DOOR = Vector2(5352,831) # his back against the column at the left of the door
const FLOOR = Vector2(5440,856) # where he dances
const NEAR = 520.
const HALF = .25 # half a beat
const START = 12. # of the song, as in src/music.js
const DUSK = 11.83 # and from there to the drums
const SHAPE = 2.6 # when the black shape comes
const TURN = 6. # and when it turns into him
const LOVE = 8.25
const SLIDE = 9. # pixels for each half beat, backwards
const DIM = .45 # how much of the light goes
const PINK = Vector3(1.,.52,.70)
# Row and frame for each half beat. The two without his hat stay out.
const STEPS = [[1,0],[1,1],[1,0],[1,1],[1,2],[1,3],[1,4],[1,3],[1,5],[1,6],[1,5],[1,6],[1,7],[1,3],[1,4],[1,7],
    [3,5],[3,6],[3,7],[3,7],[3,3],[3,4],[3,4],[3,3]]
const KICKS = [[4,0],[4,1],[4,2],[4,3],[4,4],[4,5],[4,6],[4,7],[5,0],[5,1],[5,4],[5,5],[5,6],[5,7],[3,1],[3,2],
    [4,0],[4,3],[5,4],[5,6],[4,1],[4,2],[4,3],[4,5]]
const MOON = [[2,0],[2,1],[2,2],[2,3],[2,4],[2,5],[2,6],[2,7],[2,0],[2,1],[2,2],[2,3],[2,4],[2,5],[2,6],[2,7]]
const SHOWER = 9. # seconds of petals
# Christopher's steps, one for each half beat.
const JIG = [0,1,0,1,2,3,2,3,4,5,6,7,4,5,6,7,8,9,8,9,10,11,10,11,12,12,13,13,14,14,15,15,16,17,16,17,18,18,19,19,20,20,21,21,22,22,23,23]

var first := [] # the two dances
var second := []
# Stages: dusk, first, wait, love, second, petals.
var petals := []
var singing := false # his music is heard
var asked := 0. # since the song was last asked where it is
var beat := 0. # Christopher's own time
var pup := Vector2.INF # where he dances
var pup_left := false
var partner := "" # on another night he dances around somebody else (valentine.gd)
var paws := 0.
var dim := 0. # how much of the light has gone
var pink := 0. # and how much he gives
var glow := Sprite2D.new()
var ground := Node2D.new()

func setup(where: Node):
    square = where
    who = WHO
    tag = "ze"
    z_index = 6
    first = STEPS+MOON+KICKS+MOON+STEPS.slice(0,16)+KICKS.slice(0,16)+MOON
    second = KICKS+MOON+STEPS+MOON+KICKS+MOON+STEPS.slice(0,16)+MOON+KICKS+MOON
    for node in [self,ground]: node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    ground.draw.connect(paint_petals.bind(ground,true))
    square.add_child(ground)
    square.move_child(ground,square.depth.get_index())
    square.actors[WHO].material = square.ze_mat
    glow.texture = square.colonel.glow.texture
    glow.material = square.colonel.glow.material
    glow.z_index = square.colonel.glow.z_index
    glow.visible = false
    square.add_child(glow)

# The shape has no name yet.
func known() -> bool: return stage != "dusk" or time > TURN+1.5
# The player may walk away from him: he waits, and is in nobody's way.
func near() -> bool: return on() and (stage == "petals" or lost < 2.5)

func reset():
    him().merge({"here":false,"shown":0.},true)
    stage = ""
    over = false
    called = false
    words = []
    petals = []
    pup = Vector2.INF
    sing(false)
    redraw()

# Lu herself, whoever plays.
func beloved() -> Vector2: return place(lu_is())

func advance(delta: float, news, busy: bool):
    if partner == "" and over and petals.is_empty() and dim == 0. and pink == 0. and pup == Vector2.INF: return
    if news != null: told = news
    fall(delta)
    redraw()
    lost = 0. if on() and seen(him().at) else lost+delta
    var there := near()
    sing(there and stage != "petals")
    delta += keep_time(delta)
    shine(delta,there)
    jig(delta,partner != "" or there and stage in ["first","wait","love","second"])
    if over or stage == "" and news == null or busy: return # in a conversation he waits for it to end
    var w := him()
    w.stay = 1e9
    if stage == "":
        begin()
        return
    if not there: called = false
    # Nothing of it happens behind the player's back.
    if stage != "petals" and not seen(w.at): return
    time = maxf(0.,time+delta)
    if not called and stage in ["love","second"]: call_mate()
    match stage:
        "dusk":
            if time > SHAPE: w.here = true
            w.pose = [0,int(time*2.6)%8 if time > TURN else 0,false]
            square.tell([square.ze_mat],"shape",snappedf(1.-smoothstep(TURN,TURN+2.,time),.02))
            words = [WHO,told.hello] if time > TURN+2.2 else []
            if time >= DUSK: dance("first")
        "first":
            step(first)
            if not called and time > HALF*8.: call_mate()
            # They talk about him as soon as both are there.
            if time > 7.4 and beside(): talk("first",delta)
            else: words = []
            if time >= HALF*first.size(): turn("love" if near_enough() else "wait")
        "wait":
            # Until she is there he keeps time on the spot.
            var n := int(time/HALF)%16
            w.pose = [STEPS[n][0],STEPS[n][1],false]
            if not called: call_mate()
            if near_enough() and n%4 == 3 or time > 7.: turn("love")
        "love": love()
        "second":
            if time > HALF*second.size()-5.2: words = [WHO,told.bye]
            elif time > .8: talk("second",delta)
            step(second)
            if time > HALF*(second.size()-5): w.here = false
            if time >= HALF*second.size():
                turn("petals")
                square.link.host.event("ze:petals")
        "petals":
            if time < SHOWER and randf() < delta*24.: petal()
            if time > 1.8 and (talk("after",delta) or not beside()):
                turn("")
                over = true
                called = false
                told = null
                square.link.host.event("ze:gone")

# Both laugh at the last two lines.
func laughing() -> bool: return stage == "petals" and words and said >= told.talk.after.size()-2

func sing(yes: bool):
    if yes == singing: return
    singing = yes
    square.link.host.event("ze:tune" if yes else "ze:hush")

# How much sooner or later to be with the song. Without music he keeps his own time.
func keep_time(delta: float) -> float:
    if not singing: return 0.
    asked += delta
    if asked < .4: return 0.
    asked = 0.
    var at := float(square.link.host.tune())
    if at < START: return 0.
    var late := at-START-time
    if stage == "dusk" and absf(late) < 3.: return late*.6
    return wrapf(at-START-DUSK-time,-HALF*.5,HALF*.5)*.5

func shine(delta: float, there: bool):
    var body := him()
    dim = move_toward(dim,DIM if there and stage != "petals" else 0.,delta*.2)
    pink = move_toward(pink,1. if body.here and known() else 0.,delta*.7)
    glow.visible = pink > 0.
    var breath: float = .93+.07*sin(square.elapsed*2.2)
    glow.position = body.at-Vector2(0,46)
    glow.scale = Vector2(2.3,2.3)*breath
    glow.modulate = Color(1.,.50,.68,.34*pink*breath)
    if dim > 0. or pink > 0.:
        square.tell(square.lit_materials(),"ember",PINK)
        square.tell(square.shaded_materials(),"crown",Vector4(roundf(body.at.x),roundf(body.at.y),snappedf(pink*.55,.01),snappedf(dim,.01)))
        square.dim = dim
    elif square.told.get("ember") == PINK:
        square.tell(square.lit_materials(),"ember",AMBER)
        square.tell(square.shaded_materials(),"crown",Vector4.ZERO)
        square.dim = 0.

func begin():
    if ((square.hero-DOOR)*FLAT).length() > NEAR or not seen(DOOR): return
    if square.bank.walkers.values().any(func(o): return o.guide and o.shown > 0. and seen(o.at)) or square.colonel.holds(): return
    for other in square.bank.walkers.values():
        if other.ghost and not other.tale and not other.guide: other.here = false
    him().merge({"here":false, "shown":0., "at":DOOR, "tilt":-.07, "left":false, "moving":false, "pose":[0,0,false]},true)
    square.tell([square.ze_mat],"shape",1.)
    turn("dusk")
    lost = 0.
    square.link.host.event("ze:come")

func dance(which: String):
    turn(which)
    square.link.host.event("ze:dance")

# Everything on the beat; in the moonwalk he looks one way and goes the other, and every second time he turns round.
func step(steps: Array):
    var w := him()
    var n := mini(int(time/HALF),steps.size()-1)
    var turned := false
    var x := FLOOR.x if stage == "first" else from.x
    var way := 1.
    for i in range(0,n+1):
        if steps[i][0] != 2: continue
        turned = way < 0.
        x -= SLIDE*way*(clampf(time/HALF-i,0.,1.))
        if i+1 == steps.size() or steps[i+1][0] != 2: way = -way
    w.pose = [steps[n][0],steps[n][1],turned and steps[n][0] == 2]
    w.at = Vector2(x,FLOOR.y)
    if stage == "first":
        # Off the column, with a step.
        var out := smoothstep(0.,1.1,time)
        w.at = DOOR.lerp(FLOOR,out) if time < 1.1 else w.at
        w.tilt = -.07*(1.-out)
        if time < 1.1: w.pose = [5,int(time/HALF)%2,false]

func love():
    var w := him()
    var left: bool = beloved().x < w.at.x
    if time < 1.8:
        w.pose = [6,mini(int(time*5.),7),left]
    elif time < 5.4:
        w.pose = [7,[0,1,2,3,4,5,6,3,4,5,6,7][int((time-1.8)*5.)%12],left]
        words = [WHO,told.wow]
    elif time < 8.2:
        w.pose = [8,mini(int((time-5.4)*4.),7),left]
        words = []
    if time >= LOVE: dance("second")

# --- Christopher
# He dances on two legs around the player and the companion, and trots back when it is over.
func jig(delta: float, on_: bool):
    var home: Vector2 = square.dog+Vector2(square.dog_offset,0)
    if not on_ and pup == Vector2.INF: return
    if pup == Vector2.INF:
        pup = home
        beat = 0.
    beat += delta
    var goal := home
    if on_ and partner != "":
        var turn := beat*TAU/9.-PI*.5
        goal = square.bank.walkers[partner].at+Vector2(cos(turn)*70.,sin(turn)*30.+4.)
        if not square.open_at(goal): goal = pup
    elif on_:
        var other: Vector2 = square.people[MATE]
        var both: bool = other.distance_to(square.hero) < 260.
        var middle: Vector2 = (square.hero+other)*.5 if both else square.hero
        var wide := 74.+(absf(square.hero.x-other.x)*.5 if both else 0.)
        goal = middle+Vector2(cos(beat*TAU/13.+1.2)*wide,sin(beat*TAU/13.+1.2)*44.+4.)
        if not square.free_at(goal) and not square.open_at(goal): goal = home
    var gap := goal-pup
    var pace := 120. if on_ and gap.length() < 90. else 330.
    var go := gap.limit_length(pace*delta)
    pup += go
    paws = fmod(paws+go.length()/62.,1.)
    if absf(gap.x) > 3.: pup_left = gap.x < 0.
    if not on_ and pup.distance_to(goal) < 2.: pup = Vector2.INF

func dances() -> bool: return partner != "" or stage in ["first","wait","love","second"] and near()

func paint_dog(body: Node2D):
    if not dances():
        square.cast.paint(body,"trot",square.actor_height(square.DOG),pup_left,int(paws*4.),0.,0.)
        return
    body.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
    for r in [17.,13.,9.]: body.draw_circle(Vector2.ZERO,r,Color(0,0,0,.28))
    var n: int = JIG[int(beat/HALF)%JIG.size()]
    # A small hop on every beat.
    body.draw_set_transform(Vector2(0,2.-3.*absf(sin(beat*PI/HALF/2.))),0,Vector2(-1 if pup_left else 1,1))
    # Some of the light is for him, or nobody would see his steps.
    square.scenes.stamp(body,"christopher",Vector2.ZERO,n%8,n/8,1.,Color(1.7,1.6,1.7))
    body.draw_set_transform(Vector2.ZERO)

# --- petals
func petal():
    if beloved() == square.link.NOWHERE: return
    var at := beloved()+Vector2(randf_range(-74,74),randf_range(-24,30))
    petals.append({"foot":at, "high":randf_range(190,250), "age":0., "kind":randi()%8, "way":randf()*TAU, "spin":randf_range(-2.4,2.4), "pace":randf_range(52,84), "lies":0.})

func fall(delta: float):
    for p in petals:
        p.age += delta
        if p.high > 0.: p.high = maxf(0.,p.high-p.pace*delta)
        else: p.lies += delta
    petals = petals.filter(func(p): return p.lies < 26.)

func redraw():
    queue_redraw()
    ground.queue_redraw()

func _draw(): paint_petals(self,false)

func paint_petals(node: Node2D, lying: bool):
    if petals.is_empty(): return
    var s: Dictionary = square.scenes.sheet("petals")
    for p in petals:
        if (p.high == 0.) != lying: continue
        var swing := sin(p.age*2.6+p.way)
        var at: Vector2 = p.foot-Vector2(0,p.high)+Vector2(swing*11.*minf(p.high/40.,1.),0)
        var turned: float = p.way+(p.age-p.lies)*p.spin
        # Lying down it is flat on the ground.
        node.draw_set_transform(at.round(),turned if not lying else 0.,Vector2(1.,.55) if lying else Vector2(1.,.55+.45*absf(swing)))
        node.draw_texture_rect_region(s.tex,Rect2(-10,-10,20,20),Rect2(Vector2(p.kind,0)*s.cell,s.cell),Color(1.,1.,1.,minf(p.age*4.,1.)*(1.-smoothstep(20.,26.,p.lies))))
    node.draw_set_transform(Vector2.ZERO)
