extends Node2D

# The King in Yellow on his night (scenes.gd). He is in the square like anybody else: he comes in at the edge of
# the picture on the side the game says, keeps his distance, steps out and in again, and leaves when the
# game lets him go. He begins as a yellow ghost with a crown; with half of the lamps out he is solid, and
# the crown is branches. He gives a yellow light, and the light around him goes ("crown" in night.gdshaderinc).
# When the night is lost he runs to Cláudio, and only then the page goes dark (scenes.gd "veil").
const HALF := 2 # sectors out when he becomes solid
const INSET := 92. # how far from the edge of the picture he likes to stand
const OUTSIDE := 190.
const DRIFT := 74. # pixels a second
const FLIGHT := 330. # when somebody comes closer
const TURN := 1.8 # seconds from one form to the other
const REACH := 64. # he has him
const HOLD := .8 # and stands over him
const PATIENCE := 3.4 # the chase takes no longer

var square: Node
var scenes: Node
var mode := "" # in, out, hunt, caught
var side := -1.
var show_ := 0.
var form := 0. # 0 the ghost, 1 the tree
var route := []
var goal := Vector2.INF
var speed := 0.
var phase := 0.
var heading := 0
var left := false
var moving := false
var time := 0. # in this mode
var away := false # out of the picture for a moment
var pause := 8.
var body := Node2D.new() # the solid one; this node is the ghost

func setup(where: Node, night: Node):
    square = where
    scenes = night
    material = square.king_ghost_mat
    body.material = square.king_mat
    for node in [self,body]:
        node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
        node.visible = false
        square.depth.add_child(node)
    draw.connect(paint_ghost)
    body.draw.connect(paint_tree)

func gone():
    mode = ""
    show_ = 0.
    route = []
    goal = Vector2.INF
    visible = false
    body.visible = false
    tell()

func here() -> bool:
    return mode != ""

func caught() -> bool:
    return mode == "caught" and time > HOLD

# A place to stand at the edge of the picture, on open ground and about as high as Cláudio; "out" beyond it.
func edge(out := 0.) -> Vector2:
    var middle: Vector2 = square.camera.position
    var best := Vector2.INF
    var least := INF
    for inset in [0.,40.,80.,130.,190.,250.]:
        for step in 15:
            var dy := (step/2+step%2)*(26. if step%2 else -26.)
            var p := Vector2(middle.x+side*(square.view.x*.5-INSET-inset+out),square.hero.y+dy)
            var worth: float = absf(dy)+inset*1.2
            if worth >= least or absf(p.y-middle.y) > square.view.y*.5-70. or not clear_at(p): continue
            if not out and p.distance_to(square.hero) < 230.: continue
            least = worth
            best = p
    return best

func clear_at(p: Vector2) -> bool:
    if not square.open_at(p): return false
    var tile := Vector2i((p/square.link.TILE).floor())
    return square.link.paths.is_in_boundsv(tile) and not square.link.paths.is_point_solid(tile)

func seen() -> bool:
    return absf(position.x-square.camera.position.x) < square.view.x*.5+50. and absf(position.y-square.camera.position.y) < square.view.y*.5+110.

func go(to: Vector2, pace: float):
    speed = pace
    if to == Vector2.INF or goal != Vector2.INF and goal.distance_to(to) < 34.: return
    goal = to
    route = square.link.way(position,to).slice(1)

func enter() -> bool:
    var spot := edge()
    if spot == Vector2.INF: return false
    var from := edge(OUTSIDE)
    # At the border of the map there is nowhere to come from: he is just there.
    position = from if from != Vector2.INF and absf(from.y-spot.y) < 160. else spot
    goal = Vector2.INF
    form = float(scenes.deep >= HALF)
    away = false
    pause = 8.
    begin("in")
    return true

func begin(what: String):
    mode = what
    time = 0.

func advance(delta: float):
    var wanted := 0.
    if scenes.over() == "" and scenes.omen.get("king"): wanted = -signf(float(scenes.omen.king)) # the grid runs from right to left
    if scenes.over() == "king":
        if mode != "hunt" and mode != "caught": hunt()
    elif mode in ["hunt","caught"]: gone()
    elif wanted:
        if mode == "" or mode == "out" and (not seen() or show_ == 0.):
            side = wanted
            enter()
        elif side == wanted and mode == "out": begin("in")
        elif side != wanted and mode == "in": begin("out")
    elif mode == "in": begin("out")
    if mode == "": return
    time += delta
    form = move_toward(form,float(scenes.deep >= HALF or mode in ["hunt","caught"]),delta/(TURN if mode != "hunt" else .5))
    match mode:
        "in": keep(delta)
        "out":
            go(edge(OUTSIDE) if goal == Vector2.INF or time < .1 else goal,DRIFT*1.7)
            if not seen() or time > 5.: show_ = 0.
        "hunt": chase()
    if mode == "out" and (route.is_empty() or time > 2.2): show_ = move_toward(show_,0.,delta*.9)
    elif mode != "out": show_ = move_toward(show_,1.,delta*(1.1 if mode == "in" else 3.))
    if mode == "out" and show_ == 0.: return gone()
    walk(delta)
    visible = form < 1.
    modulate.a = show_*(1.-form)
    body.visible = form > 0.
    body.modulate.a = show_*form
    body.position = position+Vector2(0,.1)
    queue_redraw()
    body.queue_redraw()
    tell()

# He is never nearer than the edge of the picture. Whoever walks away leaves him behind for a while.
func keep(delta: float):
    # Now and then he steps out of the picture, and comes in again.
    pause -= delta
    if pause < 0.:
        away = not away
        pause = randf_range(4.,5.) if away else randf_range(8.,12.)
        goal = Vector2.INF
    if away:
        go(edge(OUTSIDE),DRIFT*1.2)
        return
    var spot := edge()
    if spot == Vector2.INF: return
    var near: bool = (position.x-spot.x)*side < -24. or position.distance_to(square.hero) < 250.
    if near: go(spot,FLIGHT)
    elif position.distance_to(spot) > 90.: go(spot,DRIFT)

func hunt():
    if (mode == "" or not seen()) and not enter():
        # Nowhere to come from: the other side, or else he is already there.
        side = -side
        if not enter(): position = square.hero+Vector2(REACH*.8*side,0)
    begin("hunt")
    goal = Vector2.INF
    var far: float = square.link.ground(square,square.link.way(position,square.hero))
    speed = maxf(260.,far/2.3)

func chase():
    if position.distance_to(square.hero) < REACH or time > PATIENCE:
        route = []
        begin("caught")
        return
    go(square.hero,speed)

func walk(delta: float):
    var before := position
    var much := speed*delta
    while route and much > 0.:
        var step: Vector2 = route[0]-position
        # As far on the ground, up and down the picture, as across it.
        var far: float = (step*square.bank.GROUND).length() if mode != "hunt" else step.length()
        if mode == "hunt" and position.distance_to(square.hero) < REACH: break
        if far <= much:
            position = route.pop_front()
            much -= far
        else:
            position += step*much/far
            much = 0.
    var moved := position-before
    moving = moved.length() > .02
    if moving:
        phase = fmod(phase+moved.length()/(96. if mode != "hunt" else 128.),1.)
        heading = int(signf(moved.y)) if absf(moved.y) > absf(moved.x)*1.3 else 0
        if absf(moved.x) > .02: left = moved.x < 0.
    if not moving:
        heading = 0
        left = square.hero.x < position.x

func strength() -> float:
    var ghost: float = .30+.55*square.sectors.darkness(position)
    return show_*lerpf(ghost,.95,form)

func tell():
    var z := snappedf(strength(),.01) if here() else 0.
    square.tell(square.shaded_materials(),"crown",Vector4(roundf(position.x),roundf(position.y),z,0.))
    square.crown = Vector3(position.x,position.y,z)

func paint_ghost():
    # He always looks at whoever he came for, and does not walk: he is only elsewhere.
    var turned := -1. if square.hero.x < position.x else 1.
    draw_set_transform(Vector2(0,-4.-2.5*sin(scenes.clock*1.4)),0,Vector2(turned,1))
    var calls: bool = not moving and fmod(scenes.clock,9.) > 6.4
    scenes.stamp(self,"king",Vector2.ZERO,int(fmod(scenes.clock,9.)*3.1)%8 if calls else int(scenes.clock*2.6)%8,0 if calls else 1,.98)
    draw_set_transform(Vector2.ZERO)

func paint_tree():
    scenes.shade(body,30.)
    body.draw_set_transform(Vector2.ZERO,0,Vector2(-1. if heading == 0 and left else 1.,1))
    scenes.stamp(body,"branch",Vector2(0,4),int(phase*8.)%8 if moving else 0,0 if heading == 0 else 1 if heading > 0 else 2)
    body.draw_set_transform(Vector2.ZERO)
