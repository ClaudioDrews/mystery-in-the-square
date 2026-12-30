extends RefCounted

# The boitatá, the snake of fire (scenes.gd). Whoever is accused in "The light that ate eyes" turns into it, in
# the place where they stand, and it winds away over the ground until nothing is left. It is as thin as a ghost and
# gives a blue-green light, and the light around it goes ("crown" in night.gdshaderinc). Each tuft of its body is a
# node of its own, so that trees and benches hide the ones behind them.
const SEA = Vector3(.10,.92,.74) # its light
const AMBER = Vector3(1.,.74,.12)
const TUFTS = 12
const GAP = 27. # from one tuft to the next
const NECK = 40.
const RISE = 1.7 # seconds from the accusation until it sets out
const SLOW = 70. # its pace at first, and later
const FAST = 250.
const WAVE = 210. # length of one winding
const SWING = 34. # and how far it goes to each side
const FADE = 170. # the last stretch of the way, over which it goes out
const LONGEST = 1100.
const TIMES = 11. # seconds after which it is gone, whatever happened

var square: Node
var scenes: Node
var parts := [] # the head first
var route: Array = []
var long := 0.
var gone := 0. # how far the head has come along the route
var time := -1. # since the accusation; -1 when there is none
var sparks := []

func setup(where: Node, from: Node):
    square = where
    scenes = from

func here() -> bool:
    return time >= 0.

func rise(at: Vector2):
    clear()
    time = 0.
    route = way_out(at)
    long = square.link.ground(square,route)
    for i in TUFTS+2:
        var part := {"i":i, "node":Node2D.new(), "at":at, "go":Vector2.RIGHT, "show":0.}
        part.node.position = at.round()
        part.node.material = square.snake_mat
        part.node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
        part.node.draw.connect(paint.bind(part))
        square.depth.add_child(part.node)
        parts.append(part)

func clear():
    for part in parts: part.node.queue_free()
    parts = []
    sparks = []
    gone = 0.
    time = -1.
    if square.told.get("ember") != SEA: return
    square.tell(square.lit_materials(),"ember",AMBER)
    square.tell(square.shaded_materials(),"crown",Vector4.ZERO)
    square.crown = Vector3.ZERO

# The longest way that stays in the picture, and away from whoever accused.
func way_out(from: Vector2) -> Array:
    var frame := Rect2(square.view_corner(),square.view).grow_individual(-50,-130,-50,-60)
    var best := [from,from+Vector2(0,-260)]
    var most := -INF
    for i in 24:
        var ray := Vector2.from_angle(i*TAU/24.)
        for far in [260.,400.,560.,740.]:
            var to: Vector2 = from+ray*far
            if not frame.has_point(to) or not square.open_at(to): continue
            var found: Array = square.link.way(from,to)
            var length: float = square.link.ground(square,found)
            # The grid may lead around half the square.
            if length > LONGEST or length > far*2.2: continue
            var worth: float = far+.6*to.distance_to(square.hero)-(length-far)*.5
            if worth > most:
                most = worth
                best = found
    # The corners of the grid are not those of a snake.
    return scenes.soften(best) if best.size() > 2 else best

# The place this far along the route, and the direction there.
func along(s: float) -> Array:
    var left := maxf(s,0.)
    for i in route.size()-1:
        var step: Vector2 = route[i+1]-route[i]
        var size: float = (step*square.bank.GROUND).length()
        if size <= 0.: continue
        if left <= size or i == route.size()-2: return [route[i]+step*(left/size),step.normalized()]
        left -= size
    return [route[-1],Vector2.RIGHT]

# It winds to both sides of its way, and every tuft goes through where the head has been.
func bend(s: float) -> Vector2:
    var on := along(s)
    var side: Vector2 = on[1].orthogonal()*Vector2(1,.72)
    return on[0]+side*sin(s*TAU/WAVE-time*1.5)*SWING*smoothstep(0.,120.,s)

func behind(i: int) -> float:
    return 0. if i == 0 else NECK+(i-1)*GAP

func advance(delta: float):
    if not here(): return
    time += delta
    var pace := lerpf(SLOW,FAST,smoothstep(RISE,RISE+2.,time)) if time > RISE else 0.
    gone += pace*delta
    var strength := 0.
    for part in parts:
        var s: float = gone-behind(part.i)
        # What has not left the ground yet is still where they stood.
        part.at = bend(s)
        part.go = bend(s+6.)-bend(maxf(0.,s)-1.)
        var out := smoothstep(.5,RISE,time) if part.i == 0 else smoothstep(-GAP,GAP*.6,s)
        part.show = out*(1.-smoothstep(long-FADE,long,s))
        strength = maxf(strength,part.show)
        part.node.position = part.at.round()
        part.node.modulate.a = part.show
        part.node.visible = part.show > 0.
        part.node.queue_redraw()
        if part.show > .4 and randf() < delta*2.6:
            sparks.append({"at":part.at+Vector2(randf_range(-26,26),randf_range(-60,-4)), "go":Vector2(randf_range(-10,10),randf_range(-34,-12)), "age":0., "long":randf_range(.8,1.9), "size":2 if randf() < .7 else 4})
    for e in sparks:
        e.age += delta
        e.at += e.go*delta
    sparks = sparks.filter(func(e): return e.age < e.long)
    if time > RISE and strength <= 0. and sparks.is_empty() or time > TIMES:
        clear()
        if square.link.on(): square.link.host.event("away")
        return
    var core := middle()
    square.tell(square.lit_materials(),"ember",SEA)
    square.tell(square.shaded_materials(),"crown",Vector4(roundf(core.x),roundf(core.y),snappedf(strong()*.88,.01),0.))
    square.crown = Vector3(core.x,core.y,strong()*.88)

# How bright it is, from the first glow around the accused on.
func strong() -> float:
    if time < RISE: return smoothstep(0.,RISE*.8,time)
    var sum := 0.
    for part in parts: sum = maxf(sum,part.show)
    return sum

# The middle of what is seen of it.
func middle() -> Vector2:
    var sum: Vector2 = parts[0].at*.001
    var much := .001
    for part in parts:
        sum += part.at*part.show
        much += part.show
    return sum/much

func size_of(i: int) -> float:
    return lerpf(.76,.27,pow((i-1.)/TUFTS,1.15))

# The corners are turned here and not by the node: figure.gdshader takes the ground from where the node is.
func quad(node: Node2D, id: String, cell: Vector2, at: Vector2, size: float, angle := 0., flip := false):
    var s: Dictionary = scenes.sheet(id)
    var half: Vector2 = s.cell*.25*size
    var whole: Vector2 = s.tex.get_size()
    var points := PackedVector2Array()
    var from := PackedVector2Array()
    for c in [Vector2(-1,-1),Vector2(1,-1),Vector2(1,1),Vector2(-1,1)]:
        points.append(at+(c*half).rotated(angle))
        from.append((cell+Vector2(.5-c.x*.5 if flip else .5+c.x*.5,.5+c.y*.5))*s.cell/whole)
    node.draw_polygon(points,PackedColorArray([Color.WHITE]),from,s.tex)

func paint(part: Dictionary):
    var bob := 3.*sin(time*3.-part.i*.7)
    if part.i == 0:
        # Eight ways to look; before it sets out it faces whoever accused.
        var go: Vector2 = part.go if time > RISE else Vector2.DOWN
        var turn := posmod(roundi(go.angle()/(TAU/8.)),8)
        var cell: Vector2 = [Vector2(2,1),Vector2(2,2),Vector2(1,2),Vector2(0,2),Vector2(0,1),Vector2(0,0),Vector2(1,0),Vector2(2,0)][turn]
        quad(part.node,"boitata",cell,Vector2(0,-58.+bob),lerpf(.6,1.,smoothstep(.5,RISE,time)))
    elif part.i <= TUFTS:
        var size := size_of(part.i)
        quad(part.node,"coil",Vector2(0,0),Vector2(0,-46.*size-14.+bob),size,.22*sin(time*4.-part.i*.8)+part.i*1.3)
    else:
        # The tip of the tail, turned away from the way it goes.
        var back: Vector2 = -part.go.normalized()
        quad(part.node,"coil",Vector2(1,0),Vector2(0,-24.+bob)+back*12.,.55,(back.angle() if back.x >= 0. else back.angle()+PI)+.3*sin(time*6.),back.x < 0.)

# The lights, over the fog; scenes.gd calls it while it draws its own.
func light(on: Node2D):
    if not here(): return
    var beat := .92+.08*sin(time*5.)*sin(time*2.3)
    for part in parts:
        var much: float = maxf(part.show,strong()*float(part.i == 0)) if time < RISE else part.show
        if much <= 0. or part.i%2 and part.i > 0: continue
        var at: Vector2 = part.at-Vector2(0,40)
        var wide: Vector2 = Vector2(330,290) if part.i == 0 else Vector2(200,170)
        on.draw_texture_rect(square.halo,Rect2(at-wide*beat*.5,wide*beat),false,Color(.10,.95,.78,(.46 if part.i == 0 else .20)*much*beat))
    # The flash in which they change.
    var burst := smoothstep(.1,.7,time)*(1.-smoothstep(.7,1.6,time))
    if burst > 0.: on.draw_texture_rect(square.halo,Rect2(parts[0].at-Vector2(150,210),Vector2(300,320)),false,Color(.55,1.,.92,.75*burst))
    for e in sparks: on.draw_rect(Rect2((e.at/2.).floor()*2.,Vector2(e.size,e.size)),Color(.50,1.,.88,sin(PI*e.age/e.long)))
