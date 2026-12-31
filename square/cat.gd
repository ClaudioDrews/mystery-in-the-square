extends RefCounted
# Niri, the tuxedo cat of the saucer's nights. She sits somewhere and waits to be found, on the second with a ball
# that is a piece of it, on the third just there, where everybody passes; in a dark sector only her
# eyes are seen from afar. She holds out a paw to whoever comes with nothing, and closes her eyes over a Churu.

const WHO = "gato"
const SIT = 0
const TAIL = 1
const SHUT = 2
const WASH = 3
const EAT = 4
const PAW = 5
const NEAR = 190.
const MEAL = 4.5 # seconds
const GREEN = Color(.45,1.,.35)

var square: Node
var eyes: Array = [] # for each row of the sheet and each pose, where they are
var light := Node2D.new()
var frame := SIT
var clock := 0.
var fed := false
var meal := 0.
var night = null
var ball := Node2D.new()

func setup(where: Node):
    square = where
    var w: Dictionary = square.bank.walkers[WHO]
    var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(w.path.get_basename()+".json"))
    eyes = [meta.eyes,meta.walk,meta.leap]
    light.material = square.halos.material
    light.draw.connect(paint_eyes)
    square.actors[WHO].add_child(light)
    ball.material = square.bank_mat
    ball.visible = false
    ball.set_meta("lift",0.)
    ball.draw.connect(square.paint_thing.bind(ball,"sphere"))
    square.actors[WHO].add_child(ball)
    ball.position = Vector2(-17,3)

func advance(delta: float):
    var w: Dictionary = square.bank.walkers[WHO]
    if not w.here: return
    light.queue_redraw()
    if w.get("led",false): return # strange.gd takes her aboard
    var told: Dictionary = square.link.state.get("guests",{}).get(WHO,{})
    ball.visible = told.get("ball",false)
    var full: bool = told.get("fed",false)
    if square.link.state.get("game") != night:
        night = square.link.state.get("game")
        fed = full
        meal = 0.
    elif full and not fed:
        fed = true
        meal = MEAL
    clock += delta
    meal = maxf(0.,meal-delta)
    var beat := fmod(clock,16.)
    if meal > 0.: frame = EAT
    elif not full and w.at.distance_to(square.hero) < NEAR: frame = PAW if fmod(clock,5.) > 1.4 else SIT
    elif beat > 11. and beat < 14. and dark() < .5: frame = WASH
    elif fmod(clock,4.6) < .16: frame = SHUT
    else: frame = TAIL if fmod(clock,3.2) > 2. else SIT
    w.act = {"row":0, "frame":frame, "side":1., "box":null, "shade":.6}
    if w.moving: w.act = walks(w)

# Tail in the air, a paw at a time.
func walks(w: Dictionary) -> Dictionary:
    return {"row":1, "frame":int(w.phase*8.)%8, "side":-1. if w.left else 1., "box":null, "shade":.8, "own":true}

func dark() -> float:
    return square.sectors.darkness(square.bank.walkers[WHO].at)

# They shine by themselves, so the dark does not reach them: sitting, on her way and in the air.
func shining() -> Array:
    var w: Dictionary = square.bank.walkers[WHO]
    if not w.here or not w.has("act") or dark() <= .3: return []
    var act: Dictionary = w.act
    return eyes[act.row][act.frame].map(func(eye): return (Vector2(eye[0],eye[1])-Vector2(w.cell.x*.5,w.cell.y))/w.scale*Vector2(act.side,1.)-Vector2(0,act.get("up",0.)))

func paint_eyes():
    var much := smoothstep(.3,.9,dark())
    for at in shining():
        light.draw_texture_rect(square.halo,Rect2(at-Vector2(15,15),Vector2(30,30)),false,Color(GREEN,.55*much))
        light.draw_rect(Rect2(at-Vector2(2.,1.5),Vector2(4.,3.)),Color(GREEN,much))
