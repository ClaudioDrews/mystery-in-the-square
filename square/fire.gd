extends RefCounted

# The green fire of the shared dream (src/dream.js in the game), on the lawn of Simões Lopes Neto. It gives light in
# the middle and takes it all around ("crown" in night.gdshaderinc), and whoever has seen the statuette dances about
# it in a hood. The game says when it burns and how many dance ("omen"); this tells it when they are in the picture.
const AT = Vector2(3937,1588)
const PATCH = Vector2(82,40) # nobody walks through it
const RING = Vector2(150,72) # where they dance
const SIZE = .62
const TALL = .56
const ROUND = 17. # seconds once around
const COMES = 4. # and until a new one has reached the ring
const SHADE = .55 # how much it takes from the light around it
const GREEN = Vector3(.26,1.,.40)
const AMBER = Vector3(1.,.74,.12)
const LAST = 6.5 # seconds that the last picture stays

var square: Node
var strange: Node
var mat := ShaderMaterial.new() # its own light: nothing of it is dark
var robe := ShaderMaterial.new() # black cloth, with the fire on it
var node := Node2D.new()
var lit := false
var much := 0. # how far it has come up
var dancers := []
var sparks := []
var angle := 0.
var solid := [] # the tiles that it closes
var watched := false # what the page was last told

func setup(where: Node, from: Node):
    square = where
    strange = from
    for m in [mat,robe]:
        m.shader = preload("res://figure.gdshader")
        m.set_shader_parameter("keyed",0.)
    mat.set_shader_parameter("gleam",1.)
    mat.set_shader_parameter("own",Vector3.ONE)
    robe.set_shader_parameter("gleam",1.)
    robe.set_shader_parameter("own",Vector3(.75,1.7,.95))
    node.position = AT
    node.material = mat
    node.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    node.visible = false
    node.draw.connect(paint)
    square.depth.add_child(node)

func read(omen: Dictionary, fresh: bool):
    if fresh: clear()
    var on: bool = omen.get("fire",false)
    if on != lit:
        lit = on
        square.settled = false # the crowns over it open
        if fresh: much = float(lit)
    var many := int(omen.get("dancers",0)) if lit else 0
    while dancers.size() < many: join(fresh or strange.over() == "dance")

func clear():
    for d in dancers: d.node.queue_free()
    dancers = []
    sparks = []
    lit = false
    much = 0.
    node.visible = false
    open()
    if watched: tell_page(false)
    if square.told.get("ember") != GREEN: return
    square.tell(square.lit_materials(),"ember",AMBER)
    square.tell(square.shaded_materials(),"crown",Vector4.ZERO)
    square.crown = Vector3.ZERO

func join(there: bool):
    # Between the last and the first; the others make room.
    var d := {"node":Node2D.new(), "come":float(there), "slot":TAU*dancers.size()/(dancers.size()+1.), "beat":dancers.size()*3}
    d.node.material = robe
    d.node.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    d.node.draw.connect(paint_dancer.bind(d))
    square.depth.add_child(d.node)
    dancers.append(d)
    if there: for i in dancers.size(): dancers[i].slot = TAU*i/dancers.size()
    place(d)

func in_the_way(at: Vector2) -> bool:
    return not solid.is_empty() and ((at-AT)/PATCH).length() < 1.

# Whoever stands there when it lights can still walk off.
func close():
    if ((square.hero-AT)/(PATCH+Vector2(20,16))).length() < 1.: return
    var paths: AStarGrid2D = square.link.paths
    if paths.region.size == Vector2i.ZERO: return
    var box := Rect2(AT-PATCH,PATCH*2.).grow(32)
    for y in range(int(box.position.y/32),int(box.end.y/32)+1): for x in range(int(box.position.x/32),int(box.end.x/32)+1):
        var tile := Vector2i(x,y)
        if ((Vector2(x+.5,y+.5)*32.-AT)/(PATCH+Vector2(14,12))).length() >= 1. or paths.is_point_solid(tile): continue
        paths.set_point_solid(tile,true)
        solid.append(tile)

func open():
    for tile in solid: square.link.paths.set_point_solid(tile,false)
    solid = []

func advance(delta: float):
    if not lit: return
    if solid.is_empty(): close()
    much = move_toward(much,1.,delta*.5)
    angle = fmod(angle+delta*TAU/ROUND,TAU)
    for i in dancers.size():
        var d: Dictionary = dancers[i]
        d.come = move_toward(d.come,1.,delta/COMES)
        d.slot = move_toward(d.slot,TAU*i/dancers.size(),delta*.35)
        place(d)
    watch()
    var glow := snappedf(strength(),.01)
    square.tell(square.lit_materials(),"ember",GREEN)
    square.tell(square.shaded_materials(),"crown",Vector4(AT.x,AT.y,glow,0.))
    square.crown = Vector3(AT.x,AT.y,glow)
    node.visible = square.in_view(AT)
    if not node.visible: return
    if randf() < delta*9.: sparks.append({"at":AT+Vector2(randf_range(-26,26),randf_range(-90,-50)), "go":Vector2(randf_range(-9,9),randf_range(-52,-26)), "age":0., "long":randf_range(1.,2.2), "size":2 if randf() < .7 else 4})
    for e in sparks:
        e.age += delta
        e.at += e.go*delta
    sparks = sparks.filter(func(e): return e.age < e.long)
    node.queue_redraw()

func strength() -> float:
    return SHADE*much

func place(d: Dictionary):
    var a: float = angle+d.slot
    d.turn = Vector2(cos(a),sin(a))
    d.at = AT+d.turn*RING*(1.+1.5*(1.-smoothstep(0.,1.,d.come)))
    d.node.position = d.at.round()
    d.node.modulate.a = smoothstep(0.,.35,d.come)
    d.node.visible = square.in_view(d.at)
    if d.node.visible: d.node.queue_redraw()

# He sees the dance as soon as one of them is well in the picture, and until none of them is.
func watch():
    var frame := Rect2(square.view_corner(),square.view).grow(12. if watched else -28.)
    var now: bool = strange.over() == "" and dancers.any(func(d): return d.come > .4 and frame.has_point(d.at-Vector2(0,50)))
    if now != watched: tell_page(now)

func tell_page(now: bool):
    watched = now
    if square.link.on(): square.link.host.event("dance:"+str(int(now)))

func paint():
    if not strange.sheets.has("fire"): return
    var sheet: Dictionary = strange.sheets.fire
    var size: Vector2 = sheet.cell*SIZE
    node.draw_set_transform(Vector2.ZERO,0,Vector2(1,.45))
    node.draw_circle(Vector2.ZERO,78.,Color(0,0,0,.35))
    node.draw_set_transform(Vector2.ZERO)
    # The wood is there before the flames are.
    node.draw_texture_rect_region(sheet.tex,Rect2(Vector2(-size.x*.5,-size.y*.72),size),Rect2(Vector2(int(strange.clock*9.)%8,0)*sheet.cell,sheet.cell),Color(1,1,1,much))

func paint_dancer(d: Dictionary):
    if d.node.is_queued_for_deletion() or not strange.sheets.has("dance"): return
    var sheet: Dictionary = strange.sheets.dance
    var near: bool = d.turn.y > 0. # with the back to whoever looks at the picture
    d.node.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
    d.node.draw_circle(Vector2.ZERO,24.,Color(0,0,0,.4))
    d.node.draw_set_transform(Vector2.ZERO,0,Vector2(-1. if near else 1.,1.))
    var size: Vector2 = sheet.cell*TALL
    d.node.draw_texture_rect_region(sheet.tex,Rect2(Vector2(-size.x*.5,-size.y+3.),size),Rect2(Vector2((int(strange.clock*6.)+d.beat)%8,int(near))*sheet.cell,sheet.cell))

# The light, over the fog; strange.gd calls it while it draws its own.
func light(on: Node2D):
    if not lit or not node.visible: return
    var beat := .90+.07*sin(strange.clock*7.)*sin(strange.clock*2.9)+.03*sin(strange.clock*17.)
    for glow in [[Vector2(1150,640),Vector2(0,-10),.26],[Vector2(620,390),Vector2(0,-30),.36],[Vector2(190,210),Vector2(0,-66),.42]]:
        var wide: Vector2 = glow[0]*lerpf(1.,beat,.5)
        on.draw_texture_rect(square.halo,Rect2(AT+glow[1]-wide*.5,wide),false,Color(.16,.92,.34,glow[2]*much*beat))
    for e in sparks: on.draw_rect(Rect2((e.at/2.).floor()*2.,Vector2(e.size,e.size)),Color(.55,1.,.55,sin(PI*e.age/e.long)))
