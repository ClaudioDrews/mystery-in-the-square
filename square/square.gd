extends Node2D

# One continuous square. The camera follows Cláudio and never turns:
# Grande Hotel up, Theatro down, Museu do Doce left, Prefeitura right.
const CORNER = 64 # how far to the side he looks for a way around
const TOWER = Vector2i(5434,120) # the domed corner of the mansion towards the market, painted over the ground
const TILE = 1600 # side of a tile of the ground on the map; its picture has half of that, as each of its dots covers two by two
const ROUND = Vector2(1,1.9) # the room around somebody, seen from above
const TROT_STRIDE = 64.
const Places = preload("res://places.gd")
const Lamp = preload("res://lantern.gd")
const Sectors = preload("res://sectors.gd")
const GOLD = Color("#edba76")
const PAPER = Color("#f4ede0")
const SIZE = Vector2(1400,1000)
const HERO = "Cláudio"
const DOG = "Christopher"
const RANGE = 190.
const BODY = 104.
const SIGHT = 330.
const PACE = Vector2(150,150.*140./215.)
const MAX_LAMPS = 40

var link := preload("res://link.gd").new()
var view := SIZE # larger inside the game's page, where the window sets the shape
var bank := preload("res://bank.gd").new()
var birds := preload("res://birds.gd").new()
var fireflies := preload("res://fireflies.gd").new()
var pane := preload("res://window.gd").new()
var strange := preload("res://strange.gd").new()
var scenes := preload("res://scenes.gd").new()
var screening := preload("res://screening.gd").new()
var cafe := preload("res://cafe.gd").new()
var valentine := preload("res://valentine.gd").new()
var finale := preload("res://finale.gd").new()
var colonel := preload("res://colonel.gd").new()
var ze := preload("res://ze.gd").new()
var miss := preload("res://miss.gd").new()
var intern := preload("res://intern.gd").new()
var cat := preload("res://cat.gd").new()
var bank_mat := ShaderMaterial.new()
var ghost_mat := ShaderMaterial.new()
var cast := preload("res://cast.gd").new()
var sectors := Sectors.new()
var floor_mat := ShaderMaterial.new()
var figure_mat := ShaderMaterial.new()
var piece_mat := ShaderMaterial.new()
var tree_mat := ShaderMaterial.new()
var fountain_mat := ShaderMaterial.new()
var lamp_mat := ShaderMaterial.new()
var backdrop := Node2D.new() # the ground, in tiles: many phones take no picture wider than 4096
var depth := Node2D.new()
var camera := Camera2D.new()
var hud := Node2D.new()
var font := SystemFont.new()
var lamps := []
var trees := []
var art_sheet: Texture2D # the drawings of the things on the ground, cut by tools/things.py
var art_index: Dictionary
var actors := {}
var world: Dictionary
var lines: Dictionary
var mask: Image
var extent: Vector2
var people := {} # name -> feet on the map
var hero: Vector2
var dog: Vector2 # Footprint on the trail
var dog_offset := 0.
var trail: Array[Vector2] = []
var facing_left := false
var dog_left := false
var heading := 0 # -1 up, 0 side, 1 down
var dog_heading := 0
var sprinting := false
var bounding := false
var speech_time := 0.
# How each weather looks: what falls, how wet the ground gets, the fog and the light of the sky.
const WEATHER = {
    "clear": {"name":"Limpo", "falling":0., "wet":0., "mist":0., "sky":Vector3(1.13,1.15,1.17)},
    "fog": {"name":"Neblina", "falling":0., "wet":.35, "mist":1., "sky":Vector3(.98,1.,1.02)},
    "drizzle": {"name":"Garoa", "falling":.3, "wet":1., "mist":0., "sky":Vector3.ONE},
    "rain": {"name":"Chuva", "falling":1., "wet":2.3, "mist":.22, "sky":Vector3(.72,.77,.86)},
}
var weather := "drizzle"
var falling := .3
var wet := 1.
var mist := 0.
var sky := Vector3.ONE
var fog := ColorRect.new()
var fog_mat := ShaderMaterial.new()
var halos := Node2D.new()
var halo: GradientTexture2D
var notice := ""
var notice_time := 0.
var elapsed := 0.0
var stride := 0.0
var dog_stride := 0.0
var walking := false
var running := false
var turning := 1. # the side he last took around somebody
var dialogue := false
var talk_lift := 0.
var talk_side := 0.
var lean := Vector2.ZERO # the view goes towards the bait while he waits for somebody to take it
var moving := true # the view itself is changing: it scrolls, lamps flicker or crowns fade
var settled := false # the crowns have faded as far as they should
var stood := [] # where everybody was in the last frame
var glow := 0 # grows whenever a lamp changes
var told := {} # last values sent to the shaders
var labels := [] # what the labels were drawn from
var drizzle := MeshInstance2D.new()
var rain_mat := ShaderMaterial.new()
var king_mat := ShaderMaterial.new() # the King in Yellow, solid
var exu_mat := ShaderMaterial.new() # lit by himself
var ze_mat := ShaderMaterial.new() # and so is he
var miss_mat := ShaderMaterial.new() # a ghost that keeps her colours
var carmen_mat := ShaderMaterial.new() # and Carmen, while she is one
var lady_mat := ShaderMaterial.new() # the two of Valentine's night
var gent_mat := ShaderMaterial.new()
var lambe_mat := ShaderMaterial.new() # and one like an old photograph
var snake_mat := ShaderMaterial.new() # the boitatá
var king_ghost_mat := ShaderMaterial.new() # and before that
var dim := 0. # how much of all the light Zé Pilintra takes away
var crown := Vector3.ZERO # where he is, and how much light he takes
var things := [] # what lies on the ground, from the game
var glints := Node2D.new()
var speaker := ""
var atlas := false

var bare := [] # tiles of the ground whose pictures are still to be read, with their places
var later := [] # what else can be read while the title is on the screen

# The painted ground is a drawing of 3200 by 1824 dots, kept at twice that size: back to one pixel for each.
static func painted_ground(dusk: bool) -> Image:
    var ground := Image.load_from_file("res://world/dusk.webp" if dusk else "res://world/ground.webp")
    if not ground: return null
    if dusk:
        var corner := Image.load_from_file("res://world/corner.webp")
        corner.convert(ground.get_format())
        ground.blit_rect(corner,Rect2i(Vector2i.ZERO,corner.get_size()),TOWER)
    ground.shrink_x2()
    return ground

static func tile_path(at: Vector2i) -> String: return "res://world/tile-%d-%d.webp" % [at.x,at.y]

static func tile_of(ground: Image, at: Vector2i) -> Image:
    var side := TILE/2
    return ground.get_region(Rect2i(at*side,Vector2i(side,side)).intersection(Rect2i(Vector2i.ZERO,ground.get_size())))

# At once what is about to be seen, and one more thing in each frame.
func unpack():
    var near := Rect2(view_corner(),view).grow(300)
    var left := bare.filter(func(b): return not near.intersects(Rect2(Vector2(b[1]*TILE),Vector2(TILE,TILE))))
    var now := bare.filter(func(b): return not left.has(b))
    if now.is_empty() and left: now.append(left.pop_front())
    elif now.is_empty() and later: later.pop_front().call()
    for b in now: b[0].texture = ImageTexture.create_from_image(Image.load_from_file(tile_path(b[1])))
    bare = left

func lit_materials() -> Array:
    return [floor_mat,figure_mat,piece_mat,tree_mat,fountain_mat,lamp_mat,bank_mat,ghost_mat,rain_mat,fog_mat,strange.mat,strange.fire.mat,strange.fire.robe,king_mat,king_ghost_mat,exu_mat,ze_mat,miss_mat,lambe_mat,carmen_mat,lady_mat,gent_mat,snake_mat]

# Everything his light darkens; not himself.
func shaded_materials() -> Array:
    return [floor_mat,figure_mat,piece_mat,tree_mat,fountain_mat,lamp_mat,bank_mat,ghost_mat,fog_mat,strange.mat]

# One of the scenes of the walk has the stage, or keeps the companion.
func acting() -> bool: return ze.near() or miss.near()
func holds(id: String) -> bool: return ze.holds(id) or miss.holds(id)

func to_map(at: Vector2) -> Vector2:
    return Vector2(world.origin[0]-at.x*world.unit[0], world.origin[1]-at.y*world.unit[1])

# The closest free spot to a point of the plan.
func standing(at: Vector2) -> Vector2:
    var p := to_map(at)
    for r in range(0,400,8):
        for i in 16:
            var q := p + Vector2(r,0).rotated(i*TAU/16)
            if free_at(q): return q
    push_error("No free spot near %s" % at)
    return p

func _ready():
    intern.square = self
    link.connect_page()
    if OS.has_feature("web") and not ProjectSettings.load_resource_pack("/art.pck",false):
        set_process(false)
        if link.on(): link.host.packError("art")
        return
    world = JSON.parse_string(FileAccess.get_file_as_string("res://world/world.json"))
    lines = JSON.parse_string(FileAccess.get_file_as_string("res://lines.json"))
    cast.load_cast(not OS.has_feature("web"))
    for id in cast.wanted: later.append(cast.fetch.bind(id))
    art_sheet = ImageTexture.create_from_image(Image.load_from_file("res://things/things.png"))
    art_index = JSON.parse_string(FileAccess.get_file_as_string("res://things/things.json"))
    floor_mat.shader = preload("res://pavement.gdshader")
    for m in [figure_mat,bank_mat,ghost_mat,king_mat,king_ghost_mat,exu_mat,ze_mat,miss_mat,lambe_mat,carmen_mat,lady_mat,gent_mat,snake_mat]: m.shader = preload("res://figure.gdshader")
    for m in [bank_mat,ghost_mat,king_mat,king_ghost_mat,exu_mat,ze_mat,miss_mat,lambe_mat,carmen_mat,lady_mat,gent_mat,snake_mat]: m.set_shader_parameter("keyed",0.)
    for m in [ghost_mat,king_ghost_mat]: m.set_shader_parameter("ghost",1.)
    king_ghost_mat.set_shader_parameter("pale",Vector3(1.42,1.08,.30))
    king_mat.set_shader_parameter("gleam",1.)
    exu_mat.set_shader_parameter("gleam",1.)
    ze_mat.set_shader_parameter("gleam",1.)
    miss_mat.set_shader_parameter("ghost",1.)
    lambe_mat.set_shader_parameter("ghost",1.)
    lambe_mat.set_shader_parameter("keep",.45)
    lambe_mat.set_shader_parameter("body",.26)
    lambe_mat.set_shader_parameter("pale",Vector3(1.,.86,.62))
    carmen_mat.set_shader_parameter("ghost",1.)
    carmen_mat.set_shader_parameter("keep",.8)
    carmen_mat.set_shader_parameter("body",.22)
    carmen_mat.set_shader_parameter("pale",Vector3(1.,.80,.68))
    for m in [lady_mat,gent_mat]:
        m.set_shader_parameter("ghost",1.)
        m.set_shader_parameter("keep",1.)
        m.set_shader_parameter("body",.30)
    lady_mat.set_shader_parameter("pale",Vector3(.94,1.04,.92))
    gent_mat.set_shader_parameter("pale",Vector3(1.06,1.,.84))
    snake_mat.set_shader_parameter("ghost",1.)
    snake_mat.set_shader_parameter("keep",1.)
    snake_mat.set_shader_parameter("body",.06)
    snake_mat.set_shader_parameter("pale",Vector3(.80,1.05,1.))
    miss_mat.set_shader_parameter("keep",.85)
    miss_mat.set_shader_parameter("body",.24)
    miss_mat.set_shader_parameter("pale",Vector3(.74,.82,.98))
    ze_mat.set_shader_parameter("own",Vector3(.86,.86,.94))
    exu_mat.set_shader_parameter("own",Vector3(1.,.74,.68))
    king_mat.set_shader_parameter("own",Vector3(.98,.86,.56))
    for m in [piece_mat,tree_mat,fountain_mat]: m.shader = preload("res://piece.gdshader")
    tree_mat.set_shader_parameter("trunk",.34)
    fountain_mat.set_shader_parameter("water",1.)
    mask = Image.load_from_file("res://world/mask.png")
    # The export has the tiles already cut (tools/bake.gd).
    var cut := FileAccess.file_exists(tile_path(Vector2i.ZERO))
    var dusk := (cut or FileAccess.file_exists("res://world/dusk.webp")) and FileAccess.file_exists("res://world/dusk-depth.png")
    var front := Image.load_from_file("res://world/dusk-depth.png" if dusk else "res://world/front.png")
    var ground: Image = null if cut else painted_ground(dusk)
    if not mask or not front or not (cut or ground):
        push_error("Run tools/assemble.py first")
        get_tree().quit(1)
        return
    extent = Vector2(mask.get_size()*4)
    lamp_mat.shader = preload("res://lantern.gdshader")
    rain_mat.shader = preload("res://rain.gdshader")
    fog_mat.shader = preload("res://fog.gdshader")
    sectors.setup(world,extent)
    var shares := ImageTexture.create_from_image(sectors.weights)
    for m in lit_materials():
        m.set_shader_parameter("sectors",shares)
        m.set_shader_parameter("extent",extent)
    var rows := ImageTexture.create_from_image(front)
    for m in [figure_mat,piece_mat,tree_mat,fountain_mat,lamp_mat,bank_mat,ghost_mat,strange.mat,strange.fire.mat,strange.fire.robe,king_mat,king_ghost_mat,exu_mat,ze_mat,miss_mat,lambe_mat,carmen_mat,lady_mat,gent_mat,snake_mat]:
        m.set_shader_parameter("front",rows)
    var kinds := ImageTexture.create_from_image(mask)
    for m in [floor_mat,rain_mat]: m.set_shader_parameter("mask",kinds)
    for y in range(0,int(extent.y),TILE): for x in range(0,int(extent.x),TILE):
        var tile := Sprite2D.new()
        var at := Vector2i(x,y)/TILE
        if cut: bare.append([tile,at])
        else: tile.texture = ImageTexture.create_from_image(tile_of(ground,at))
        tile.position = Vector2(x,y)
        tile.scale = Vector2(2,2)
        tile.centered = false
        tile.material = floor_mat
        tile.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
        backdrop.add_child(tile)
    ground = null # The tiles now own their pixels.
    add_child(backdrop)
    depth.y_sort_enabled = true
    add_child(depth)
    var textures := {}
    for id in world.sprites:
        var path := "res://world/sprites/"+str(id)+".webp"
        var painted := "res://world/sprites/dusk-"+str(id)+".webp"
        textures[id] = ImageTexture.create_from_image(Image.load_from_file(painted if dusk and FileAccess.file_exists(painted) else path))
        if not id.begins_with("tree-"):
            var at = world.sprites[id].at
            add_piece(textures[id],world.sprites[id],Vector2(at[0],at[1]),1.,false,
                fountain_mat if id == "fonte" else piece_mat)
    for i in world.trees.size():
        var t = world.trees[i]
        var kind: String = "tree-"+t.kind
        if t.kind == "dark" or t.kind == "red": kind = "tree-a" if i%2 else "tree-b"
        var size: float = t.top/world.sprites[kind].top
        var node := add_piece(textures[kind],world.sprites[kind],Vector2(t.at[0],t.at[1]),size,i%3 == 0,tree_mat)
        var full: Vector2 = textures[kind].get_size()*size
        var left: float = world.sprites[kind].dx*size
        var middle := (left+full.x*.5) * (-1. if i%3 == 0 else 1.)
        trees.append({"node":node, "kind":kind, "fade":1., "half":Vector2(full.x*.5,full.y*.34),
            "center":node.position+Vector2(middle,world.sprites[kind].dy*size+full.y*.34)})
    for data in world.lamps:
        if data[3] == "street": continue
        var lamp := Lamp.new()
        lamp.position = Vector2(data[0],data[1])
        lamp.height = data[2]
        lamp.triple = data[3] == "candelabra"
        lamp.material = lamp_mat
        lamp.sector = sectors.sector_at(lamp.position)
        lamp.set_meta("rank",world.lamps.find(data))
        depth.add_child(lamp)
        lamps.append(lamp)
    for id in Places.CAST: people[id] = standing(Places.CAST[id])
    hero = standing(Places.START)
    dog = hero
    # Start beside Cláudio on a short, clear stretch of the plaza.
    trail.append(hero)
    for i in 9:
        var next := dog+Vector2(6,0)
        if not free_at(next): break
        dog = next
        trail.push_front(dog)
    dog_left = true
    for person in [HERO,DOG] + people.keys():
        var body := Node2D.new()
        body.material = figure_mat
        body.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
        body.position = people.get(person,hero)
        body.draw.connect(paint_actor.bind(body,person))
        depth.add_child(body)
        actors[person] = body
    bank.setup(to_map)
    bank.meet(people)
    for id in bank.walkers:
        var body := Node2D.new()
        body.material = ghost_mat if bank.walkers[id].ghost else bank_mat
        body.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
        body.draw.connect(paint_walker.bind(body,id))
        depth.add_child(body)
        actors[id] = body
        body.visible = bank.walkers[id].here
    make_fog()
    for id in bank.walkers: if bank.walkers[id].glow: carry_light(id)
    cat.setup(self)
    glints.material = halos.material
    glints.draw.connect(paint_glints)
    add_child(glints)
    fireflies.setup(self)
    add_child(fireflies)
    strange.setup(self)
    add_child(strange)
    scenes.setup(self)
    screening.setup(self)
    add_child(screening)
    cafe.setup(self)
    add_child(cafe)
    valentine.setup(self)
    add_child(valentine)
    finale.setup(self)
    add_child(finale)
    add_child(scenes)
    colonel.setup(self)
    add_child(colonel)
    ze.setup(self)
    add_child(ze)
    miss.setup(self)
    add_child(miss)
    birds.setup(self)
    add_child(birds)
    pane.setup(self)
    add_child(pane)
    move_child(pane,depth.get_index()) # on the wall: behind whoever walks by
    camera.limit_left = 0
    camera.limit_top = 0
    camera.limit_right = int(extent.x*1.5) # view_corner decides how far past the map to go
    camera.limit_bottom = int(extent.y*1.5)
    RenderingServer.set_default_clear_color(Color("#05060a")) # the night beyond the map
    add_child(camera)
    camera.make_current()
    font.font_names = ["JetBrainsMono Nerd Font", "monospace"]
    var layer := CanvasLayer.new()
    add_child(layer)
    layer.add_child(drizzle)
    layer.add_child(hud)
    hud.draw.connect(draw_hud)
    var rng := RandomNumberGenerator.new()
    rng.seed = 216
    var ends := PackedVector2Array()
    var parts := PackedVector2Array()
    var ranks := PackedColorArray()
    # The first 270 are the drizzle, .3 of them all (SHARE in the shader). It has 400 more of its own.
    for i in 1300:
        var own := i >= 900
        var drop := Vector2(rng.randf()*1400,rng.randf()*1000)
        var close := rng.randf()
        var turns := [-1.,-2.]
        for j in 12: turns.append_array([j*TAU/12,(j+1)*TAU/12])
        for turn in turns:
            ends.append(drop)
            parts.append(Vector2(close,turn))
            ranks.append(Color((i-900)/400.*.3 if own else i/900.,1. if own else 0.,0))
    var sheet := []
    sheet.resize(Mesh.ARRAY_MAX)
    sheet[Mesh.ARRAY_VERTEX] = ends
    sheet[Mesh.ARRAY_TEX_UV] = parts
    sheet[Mesh.ARRAY_COLOR] = ranks
    var streaks := ArrayMesh.new()
    streaks.add_surface_from_arrays(Mesh.PRIMITIVE_LINES,sheet)
    drizzle.mesh = streaks
    drizzle.material = rain_mat
    if link.on():
        get_tree().root.content_scale_aspect = Window.CONTENT_SCALE_ASPECT_EXPAND
        link.setup(self)
    sync_actors(1.)

# A lantern or a candle: a warm glow in the hand of whoever carries it.
func carry_light(id: String):
    var light := Sprite2D.new()
    light.texture = halo
    light.scale = Vector2(.8,.8)
    light.modulate = Color(1.,.66,.30,.55)
    light.position = bank.walkers[id].glow
    light.material = halos.material
    actors[id].add_child(light)

# Small things to be found: each on open ground by the middle of its cell of the game.
# A strip of silk hangs on the trunk of a tree when there is one close by.
func lay(items: Array):
    for node in things: node.queue_free()
    things = []
    for item in items:
        var node := Node2D.new()
        node.material = bank_mat
        node.position = link.spot(self,Vector2i(int(item.x),int(item.y))).round()
        node.set_meta("cell",Vector2i(int(item.x),int(item.y)))
        node.set_meta("lift",0.)
        if str(item.art).begins_with("silk_"):
            var near := 120.
            var spot := node.position
            for t in trees:
                var gap: float = ((t.node.position-spot)*Vector2(1,1.3)).length()
                if gap >= near: continue
                near = gap
                node.position = (t.node.position+Vector2(0,3)).round()
                node.set_meta("lift",42.)
        node.draw.connect(paint_thing.bind(node,str(item.art)))
        depth.add_child(node)
        things.append(node)
    glints.queue_redraw()

func paint_thing(node: Node2D, art: String):
    var i: int = art_index.names.find(art)
    if i < 0:
        push_error("No drawing of "+art)
        return
    var cell := float(art_index.cell)
    node.draw_texture_rect_region(art_sheet,Rect2(-cell/4.,-cell/2.+10.-node.get_meta("lift"),cell/2.,cell/2.),
        Rect2(i%int(art_index.columns)*cell,floorf(i/art_index.columns)*cell,cell,cell))

# A glint now and then, over the crowns, so that nothing is lost behind a tree.
func paint_glints():
    for i in things.size():
        var t := fposmod(elapsed+i*.9,2.8)/.8
        if t < .05 or t > .95: continue
        var at: Vector2 = things[i].position-Vector2(-3,8+things[i].get_meta("lift"))
        var r := 17.*sin(t*PI)
        for way in [Vector2(1,0),Vector2(0,1)]:
            var side: Vector2 = way.orthogonal()*2.2
            glints.draw_colored_polygon(PackedVector2Array([at-way*r,at+side,at+way*r,at-side]),Color(1.,.88,.55,.95))

# Another night begins: the guests, the birds and the window start over.
func dusk():
    bank.dusk()
    birds.dusk()
    pane.dusk()

# What goes on by itself. It waits while a menu covers the square.
func live(delta: float):
    if int(elapsed) != int(elapsed-delta): bank.trim()
    bank.visits(delta,hero,func(at): return Rect2(view_corner(),view).grow_individual(70,20,70,130).has_point(at))
    birds.advance(delta)
    fireflies.advance(delta)
    valentine.advance(delta)
    pane.advance(delta)
    strange.advance(delta)
    scenes.advance(delta)

func add_piece(tex: Texture2D, data: Dictionary, at: Vector2, size: float, flip: bool, mat: Material) -> Sprite2D:
    var node := Sprite2D.new()
    node.texture = tex
    node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST if size == 1. else CanvasItem.TEXTURE_FILTER_LINEAR
    node.centered = false
    node.offset = Vector2(data.dx,data.dy)
    node.position = at
    node.scale = Vector2(-size if flip else size,size)
    node.material = mat
    depth.add_child(node)
    return node

func _unhandled_key_input(event: InputEvent):
    if link.on() or not event.is_pressed() or event.is_echo(): return
    match event.keycode:
        KEY_ESCAPE:
            if dialogue: dialogue = false
            elif atlas: atlas = false
            else: get_tree().quit()
        KEY_M, KEY_TAB:
            if not dialogue: atlas = not atlas
        KEY_L:
            if sectors.all_dark(): notify("A luz voltou à praça.")
            sectors.cut()
        KEY_R: weather = WEATHER.keys()[(WEATHER.keys().find(weather)+1)%WEATHER.size()]
        KEY_E, KEY_ENTER:
            if not atlas and speaker:
                dialogue = not dialogue
                if dialogue and bank.walkers.has(speaker): bank.listen(speaker,bank.LINGER)
                speech_time = 0.
        KEY_F11:
            var win := get_window()
            win.mode = Window.MODE_FULLSCREEN if win.mode == Window.MODE_WINDOWED else Window.MODE_WINDOWED

func kind_at(at: Vector2) -> Color:
    if at.x < 0 or at.y < 0 or at.x >= extent.x or at.y >= extent.y: return Color.BLACK
    return mask.get_pixel(int(at.x/4),int(at.y/4))

# Pavement, lawn and street alike: anywhere without an obstacle or water.
func open_at(at: Vector2) -> bool:
    return kind_at(at).r > .5 and not strange.in_the_way(at) and not scenes.in_the_way(at)

func free_at(at: Vector2, from := Vector2.INF) -> bool:
    if not open_at(at): return false
    for id in people:
        if link.escorting(id) or link.fleeing.has(id): continue
        if crowds(people[id],at,38.,from): return false
    var bench: Vector2 = bank.walkers[bank.SITTER].at if bank.walkers.has(bank.SITTER) else Vector2.INF
    return not crowds(bench,at,30.,from)

# Too close to somebody, unless the step from `from` only leaves him: people walk up to Cláudio,
# and one who ends up against him must not hold him there.
func crowds(feet: Vector2, at: Vector2, room: float, from: Vector2) -> bool:
    var gap := ((feet-at)*ROUND).length()
    return gap < room and (from == Vector2.INF or gap <= ((feet-from)*ROUND).length())

# The way around a post, a trunk, a bench or somebody right in front: one step to the side where
# there is soon room to go on. Nothing for a wall, where neither side opens.
func around(step: Vector2) -> Vector2:
    var ahead := step.normalized()
    var aside := Vector2(-ahead.y,ahead.x)
    var open: Array[float] = [turning,-turning]
    for d in range(4,CORNER,4):
        for side: float in open.duplicate():
            var at := hero+aside*side*d
            if not free_at(at,hero): open.erase(side)
            elif free_at(at+ahead*10.,hero):
                turning = side
                return aside*side*step.length()
    return Vector2.ZERO

# Use ground distance before the camera's vertical compression.
func ground_motion(motion: Vector2) -> Vector2:
    return motion * Vector2(1,PACE.x/PACE.y)

func orientation(motion: Vector2) -> int:
    if absf(motion.y) > absf(motion.x)*1.35: return int(signf(motion.y))
    return 0

# Step to one side on a straight approach so the dog stays visible behind
# Cláudio. Keep the center line through narrow gaps and around obstacles.
func heel(delta: float):
    var gap := hero-dog
    var target := 0.
    if gap.y > 8 and absf(gap.x) < 48:
        # Keep the chosen side through small steering corrections.
        var direction := signf(dog_offset) if absf(gap.x) < 8. else -signf(gap.x)
        if direction == 0.: direction = 1.
        target = (48.-absf(gap.x))*direction
    dog_offset = move_toward(dog_offset,target,delta*128.)
    var side := signf(dog_offset)
    for step in range(1,ceili(absf(dog_offset))+1):
        if not free_at(dog+Vector2(side*step,0)):
            dog_offset = side*(step-1)
            break

# A held key or stick also goes around people; on the way to a click he may have to stop at one.
func walk(direction: Vector2, delta: float, hurry := false, rounds := true):
    var start := hero
    var motion := direction.normalized() * PACE * (1.75 if hurry else 1.) * minf(delta,.05)
    # No substep skips a mask texel. Slide on the free axis along a blocked edge.
    var n := maxi(1,ceili(motion.length()/3.))
    for i in n:
        var step := motion/n
        if free_at(hero+step,hero): hero += step
        elif absf(step.x) > .01 and free_at(hero+Vector2(step.x,0),hero): hero.x += step.x
        elif absf(step.y) > .01 and free_at(hero+Vector2(0,step.y),hero): hero.y += step.y
        elif rounds: hero += around(step)
    var moved := ground_motion(hero-start)
    walking = moved.length() > .01
    sprinting = walking and hurry
    if walking:
        stride = fmod(stride+moved.length()/step_length(HERO,sprinting),1.)
        heading = orientation(moved)
        if heading == 0: facing_left = moved.x < 0
        # Sample at a fixed spacing, independent of frame rate and speed.
        while trail.back().distance_to(hero) >= 6.:
            trail.append(trail.back().move_toward(hero,6.))
    # Follow the actual path, including turns around the basin and the pond.
    var before := dog+Vector2(dog_offset,0)
    var budget := PACE.x*(2.1 if hurry else 1.25)*delta
    while trail.size() > 10 and budget > 0:
        # trail[0] starts the current segment. Interpolation may already
        # have carried us past it, so only ever aim at the next endpoint.
        var target := trail[1]
        var distance := dog.distance_to(target)
        dog = dog.move_toward(target,budget)
        budget -= distance
        if dog == target: trail.pop_front()
    # Interpolate the remaining fraction of a sample. Without this, a slow
    # walk alternates between idle and trot at high frame rates.
    if trail.size() == 10 and budget > 0:
        var follow := trail[0].move_toward(trail[1],trail.back().distance_to(hero))
        dog = dog.move_toward(follow,budget)
    heel(delta)
    var followed := ground_motion(dog+Vector2(dog_offset,0)-before)
    running = followed.length() > .1
    bounding = running and hurry
    if running:
        dog_stride = fmod(dog_stride+followed.length()/(86. if bounding else TROT_STRIDE),1.)
        dog_heading = orientation(followed)
        if dog_heading == 0: dog_left = followed.x < 0

func held(key: Key) -> float:
    return float(Input.is_key_pressed(key))

func _process(delta: float):
    elapsed += delta
    if link.on():
        delta = minf(delta,.05) # building a new case holds a frame; nobody leaps for it
        link.frame(self,delta)
        if bare or later: unpack()
        if link.waiting: return
        advance(delta)
        link.pace(self,delta)
        return
    var direction := Vector2(held(KEY_D)-held(KEY_A),held(KEY_S)-held(KEY_W))
    direction += Input.get_vector("ui_left","ui_right","ui_up","ui_down")
    if dialogue or atlas: direction = Vector2.ZERO
    walk(direction,delta,Input.is_key_pressed(KEY_SHIFT))
    advance(delta)

func advance(delta: float):
    if dialogue: speech_time += delta
    screening.advance(delta)
    cafe.advance(delta)
    finale.advance(delta)
    talk_lift = move_toward(talk_lift,float(link.panel and link.side == 0.),delta*2.2)
    talk_side = move_toward(talk_side,link.side,delta*.9)
    lean = lean.lerp(link.leaning(self),1.-exp(-delta*1.8))
    if lean.length() < .5: lean = Vector2.ZERO
    bank.advance(delta,hero,speaker if dialogue else "")
    intern.advance(delta)
    cat.advance(delta)
    if not link.on(): bank.stroll(delta,hero,speaker if dialogue else "",people)
    notice_time = maxf(0.,notice_time-delta)
    var gone := sectors.advance(delta)
    if not link.covered: live(delta)
    if gone == 3: birds.dark()
    if gone >= 0:
        notify("O último setor apagou. A praça ficou no breu." if sectors.all_dark()
            else "Os postes "+Sectors.NAMES[gone]+" piscam e apagam.")
    tell(lit_materials(),"outage",sectors.outage())
    change_weather(delta)
    var tint: float = snappedf(strange.eerie,.02)
    var turned := Lamp.green != tint or Lamp.gold != strange.gold or Lamp.rose != valentine.rose
    Lamp.green = tint
    Lamp.gold = strange.gold
    Lamp.rose = valentine.rose
    for lamp in lamps:
        var power := sectors.power(lamp.sector)
        if lamp.light != power or turned:
            lamp.light = power
            lamp.queue_redraw()
            glow += 1
    sync_actors(delta)
    # The labels are drawn again only when something in them has changed.
    var looks := [camera.position,view,glow,sectors.fade.duplicate(),link.revision,link.atlas,link.remark(self)]
    for id in actors: looks.append([actors[id].position,actors[id].visible] if in_view(actors[id].position) else null)
    if not link.on() or looks != labels:
        labels = looks
        hud.queue_redraw()

func notify(text: String):
    notice = text
    notice_time = 4.5

# Top left corner of the view, with the camera held inside the map. Towards the upper
# kerb show the hotel while keeping room below for the dog and the controls.
func view_corner() -> Vector2:
    # In the game the panels take the bottom corners, so the figures stay nearer the middle.
    var rise := 60. + (150. if link.on() else 290.)*smoothstep(1710.,1090.,hero.y)
    # In a conversation of the game the panel covers the lower part: the figures move above it.
    # A column at the right leaves the rest to them, also at the edge of the map: it covers what lies beyond.
    var aside := Vector2(talk_side*view.x,0)
    var corner := (hero+lean-Vector2(0,lerpf(rise,0.,talk_lift))-view*.5+aside*.5).clamp(Vector2.ZERO,extent-view+aside)
    # Portrait phones have controls across the lower edge, even near the theatre.
    # He stands near the middle and comes down towards the buttons at the lower edge of the map;
    # only then does the view go past it, no further than it takes to keep him above them.
    if link.on() and view.y > view.x:
        corner.y = maxf(corner.y,minf(hero.y-view.y*.53,maxf(extent.y-view.y,hero.y-view.y*.68)))
    var low := maxf(corner.y,hero.y-view.y*.40)
    return valentine.watch(strange.watch(Vector2(corner.x,lerpf(corner.y,low,talk_lift)))).round()

# Sends a value to the shaders only when it is another one: each change uploads the material again.
func tell(mats: Array, what: String, value):
    if told.get(what) == value: return
    told[what] = value
    for m in mats: m.set_shader_parameter(what,value)

func in_view(at: Vector2) -> bool:
    return Rect2(camera.position-view*.5,view).grow(240).has_point(at)

# The weather comes in over some seconds; wet stone takes longer to dry.
func change_weather(delta: float):
    var to: Dictionary = WEATHER[weather]
    var fogged := mist
    falling = move_toward(falling,to.falling,delta*.12)
    wet = move_toward(wet,to.wet,delta*(.16 if to.wet > wet else .035))
    mist = move_toward(mist,to.mist,delta*.13)
    sky = sky.move_toward(to.sky,delta*.05)
    tell([floor_mat],"wet",wet)
    tell([rain_mat],"falling",falling)
    tell([fog_mat],"mist",mist)
    tell(lit_materials(),"sky",sky)
    drizzle.visible = falling > 0.
    fog.visible = mist > 0.
    halos.visible = mist > 0.
    if mist != fogged or halos.get_meta("glow",-1) != glow:
        halos.set_meta("glow",glow)
        halos.queue_redraw()

# Another game: its weather is simply there.
func settle_weather():
    falling = WEATHER[weather].falling
    wet = WEATHER[weather].wet
    mist = WEATHER[weather].mist
    sky = WEATHER[weather].sky
    halos.queue_redraw()

# The fog lies over everything in the square; the light of the lamps spreads in it.
static func fog_image() -> Image:
    var noise := FastNoiseLite.new()
    noise.seed = 216
    noise.frequency = .012
    noise.fractal_octaves = 4
    return noise.get_seamless_image(256,256)

func make_fog():
    var path := "res://world/banks.png"
    var banks := Image.load_from_file(path) if FileAccess.file_exists(path) else fog_image()
    fog_mat.set_shader_parameter("banks",ImageTexture.create_from_image(banks))
    fog.material = fog_mat
    fog.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(fog)
    var fall := Gradient.new()
    fall.offsets = [0.,.12,.4,1.]
    fall.colors = [Color(1,1,1,.62),Color(1,1,1,.36),Color(1,1,1,.12),Color(1,1,1,0)]
    halo = GradientTexture2D.new()
    halo.gradient = fall
    halo.width = 128
    halo.height = 128
    halo.fill = GradientTexture2D.FILL_RADIAL
    halo.fill_from = Vector2(.5,.5)
    halo.fill_to = Vector2(1,.5)
    var glowing := CanvasItemMaterial.new()
    glowing.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
    halos.material = glowing
    halos.draw.connect(paint_halos)
    add_child(halos)

# A lamp by its order in world.json.
func lamps_at(rank: int):
    for lamp in lamps: if lamp.get_meta("rank") == rank: return lamp
    return null

func paint_halos():
    for lamp in lamps:
        if lamp.light <= 0.: continue
        var r: float = lamp.height*1.25
        var at: Vector2 = lamp.position-Vector2(0,lamp.height*.98)
        var mist := mist*scenes.left(lamp.position)
        halos.draw_texture_rect(halo,Rect2(at-Vector2(r,r),Vector2(r,r)*2.),false,Color(1.,.72,.40,mist*lamp.light*.75).lerp(Color(1.,.26,.38,mist*lamp.light*.85),Lamp.rose).lerp(Color(.28,1.,.52,mist*lamp.light*.75).lerp(Color(1.,.80,.10,mist*lamp.light*.8),Lamp.gold),strange.eerie))

func sync_actors(delta: float):
    var before := camera.position
    var places := [hero]+people.values()
    actors[HERO].position = hero.round()
    actors[DOG].position = (dog+Vector2(dog_offset,0) if ze.pup == Vector2.INF else ze.pup).round()
    for id in people: actors[id].position = people[id].round()
    for id in bank.walkers:
        actors[id].position = bank.walkers[id].at.round()
        actors[id].modulate.a = bank.walkers[id].shown*bank.walkers[id].veil
        actors[id].visible = bank.walkers[id].shown > 0.
    valentine.leave()
    scenes.lift()
    if things: glints.queue_redraw()
    var corner := view_corner()
    camera.position = corner+view*.5
    tell(lit_materials(),"hero",hero)
    tell([rain_mat,fog_mat],"corner",corner)
    tell([rain_mat,fog_mat],"view",view)
    fog.position = corner
    fog.size = view
    # Only the lamps that can reach the view go to the shaders.
    var near := Rect2(corner,view).grow(430)
    var lights := PackedVector4Array()
    for lamp in lamps:
        if near.has_point(lamp.position) and lights.size() < MAX_LAMPS:
            lights.append(valentine.burning(lamp))
    var count := lights.size()
    lights.resize(MAX_LAMPS)
    var lit := [floor_mat,piece_mat,tree_mat,fountain_mat]
    tell(lit,"count",count)
    tell(lit,"lamps",lights)
    # Whoever Cláudio is talking to stays the speaker, even if someone else walks by.
    if not dialogue:
        speaker = ""
        var nearest := RANGE
        for id in people.keys() + bank.present():
            var distance := hero.distance_to(place_of(id))
            if distance < nearest:
                nearest = distance
                speaker = id
    # Open the canopy around Cláudio, and a little around everyone else.
    var stirred := places != stood or camera.position != before
    stood = places
    if stirred or strange.pilot.visible or scenes.king.here() or scenes.snake.here(): settled = false
    var still := true
    var shown := [strange.fire.AT] if strange.fire.lit else ([strange.DISC]+([strange.pilot.position] if strange.pilot.visible else [])) if strange.turn > 0. else [scenes.king.position] if scenes.king.here() else [scenes.snake.middle()] if scenes.snake.here() else [] # nor does a crown hide the saucer as it leaves
    var canopy := near.grow(300)
    var under := places + shown
    for t in trees:
        if settled: break
        # Nobody sees the others; they fade as they come near the view.
        if not canopy.has_point(t.center): continue
        var clear := 1.
        for who in under:
            var room := Vector2(190,150) if who == hero else Vector2(170,60) if who == strange.DISC or who == strange.fire.AT else Vector2(20,40)
            var gap: float = ((who-Vector2(0,50)-t.center)/(t.half+room)).length()
            clear = minf(clear,smoothstep(.82,1.08,gap))
        var aim := lerpf(.10,1.,clear)
        if t.fade == aim: continue
        t.fade = move_toward(t.fade,aim,delta*3.)
        t.node.self_modulate.a = t.fade
        still = still and t.fade == aim
    settled = still
    moving = camera.position != before or sectors.failing >= 0 or sectors.lid >= 0. or not settled or birds.airborne > 0 or strange.leaving() or strange.over() == "dance" or scenes.stirring() or screening.on() or cafe.on() or finale.on() or valentine.turning()
    # A lamp out of reach warms nobody: in_view goes 240 past the screen, and the light of a lamp 1.2 times its height.
    var fires := []
    var warmed := Rect2(camera.position-view*.5,view).grow(500)
    for lamp in lamps: if warmed.has_point(lamp.position): fires.append(valentine.burning(lamp))
    for id in actors:
        var body: Node2D = actors[id]
        if not body.visible or not in_view(body.position): continue
        body.queue_redraw()
        var held: float = valentine.lit_by_hand(id,body.position)
        var here := Vector4(body.position.x,body.position.y,glow,held)
        if body.get_meta("warm",Vector4.INF) == here: continue
        body.set_meta("warm",here)
        var warmth := 0.
        for fire: Vector4 in fires:
            var offset: Vector2 = (body.position - Vector2(fire.x,fire.y)) * Vector2(1,1.8)
            warmth = maxf(warmth,fire.w*(1.-offset.length()/(fire.z*1.2)))
        body.self_modulate = Color(.88,.90,1.).lerp(Color(1.35,1.18,1.).lerp(Color(1.38,1.04,1.08),Lamp.rose).lerp(Color(.92,1.30,1.04).lerp(Color(1.34,1.16,.62),Lamp.gold),Lamp.green),warmth)
        if held > 1.: body.self_modulate *= Color(held*1.12,held,held*.82)

func place_of(id: String) -> Vector2:
    return people[id] if people.has(id) else bank.walkers[id].at

func paint_walker(body: Node2D, id: String):
    var talking := dialogue and id == speaker
    bank.paint(body,id,talking,speech_time if talking else elapsed,hero)

func actor_height(id: String) -> float:
    if bank.walkers.has(id): return bank.height(id)
    if id == DOG: return BODY*.35
    if looks_of(id) == HERO: return BODY
    return BODY * (.86 if looks_of(id) in ["Lu","Dona Tereza"] else .96)

func paint_actor(body: Node2D, id: String):
    if scenes.jars.has(id): return # what is left of him is in a jar
    var flip := hero.x < body.position.x
    var pose := id
    var frame := 0
    var lift := 0.
    var breath := .009*sin(elapsed*2.6+float(id.hash()%17))
    var looks := looks_of(id)
    if id in [HERO,"Lu"] and (ze.laughing() or miss.laughing() or valentine.laughing()): breath -= .07*absf(sin(elapsed*11.+(1. if id == HERO else 0.)))
    if id == HERO:
        flip = facing_left
        var talks: bool = dialogue and not speaker.is_empty()
        if talks: flip = place_of(speaker).x < hero.x
        if looks == "Lu": lu_walks(body,flip,talks,breath)
        else: claudio(body,flip,walking and not talks,stride,0 if talks else heading,sprinting,breath)
        return
    elif id == DOG:
        if ze.pup != Vector2.INF:
            ze.paint_dog(body)
            return
        flip = dog_left
        if running:
            frame = int(dog_stride*4.)
            breath = 0.
            if dog_heading != 0:
                pose = "approach" if dog_heading > 0 else "depart"
                flip = false
                frame /= 2
            else:
                pose = "bound" if bounding else "trot"
            if dog_heading == 0 and not bounding:
                lift = .65*(1.-cos(TAU*2.*dog_stride))
            if not cast.bodies.has(pose):
                pose = id
                frame = 1+int(dog_stride*4.)
        elif cast.bodies.has("wag"):
            pose = "wag"
            frame = [0,0,1,2,3,2,1,0][int(elapsed*6.)%8]
            flip = hero.x < body.position.x
    elif looks == HERO:
        var w: Dictionary = bank.residents[id]
        # At rest he turns to the player, unless he has just walked away and nobody is near.
        var away: bool = not w.moving and w.heading < 0 and hero.distance_to(body.position) > RANGE
        claudio(body,w.left if w.moving else flip,w.moving,w.phase,w.heading if w.moving or away else 0,w.get("run",false),breath)
        return
    else:
        if dialogue and id == speaker and not bank.residents[id].moving: frame = cast.gesture(id,speech_time)
        elif bank.residents[id].moving:
            cast.stroll(body,id,actor_height(id),bank.residents[id])
            return
        elif id == "Lu" and bank.residents[id].heading < 0 and hero.distance_to(body.position) > RANGE:
            # She keeps looking where she was going until somebody comes.
            cast.paint(body,"Lu3",actor_height(id),false,1,-breath*50.,0.)
            return
        if id == "Lu" and frame == 0: flip = not flip
        if id in ["Dona Tereza","Fiscal","Seu Bento"] and frame in [3,4]: flip = not flip
        if id == "Guri" and frame == 6: flip = not flip
    cast.paint(body,pose,actor_height(id),flip,frame,lift-breath*50.,0.)

# Who is drawn for an actor: with Lu as the player, the two change places.
func looks_of(id: String) -> String:
    if link.lead != "lu": return id
    return "Lu" if id == HERO else HERO if id == "Lu" else id

# Ground covered by one cycle of steps, as each of them is drawn.
func step_length(id: String, run: bool) -> float:
    if looks_of(id) == HERO: return 142. if run else 104.
    if looks_of(id) == "Lu": return 122. if run else 88.
    return bank.STROLLS[id][2]

func claudio(body: Node2D, flip: bool, moves: bool, cycle: float, way: int, run: bool, breath: float):
    var pose := HERO
    var frame := 0
    var lift := 0.
    if moves:
        breath = 0.
        frame = int(fmod(cycle*8.+.5,8.))
        if way != 0:
            pose = "away" if way < 0 else "toward"
            if run and cast.bodies.has("dash_up"):
                pose = "dash_up" if way < 0 else "dash_down"
            # Alternate the leading foot. Several source cells repeat the same leg.
            flip = frame >= 4
            frame %= 4
            lift = (3. if run else 1.)*absf(sin(TAU*cycle))
        else:
            pose = "sprint" if run else "profile"
            if not run: lift = 1.4*absf(sin(TAU*cycle))
            elif frame%4 == 0: lift = 2.
        if not cast.bodies.has(pose):
            pose = HERO
            frame = [1,2,4,3][frame/2]
    elif way != 0 and cast.bodies.has("away"):
        pose = "away" if way < 0 else "toward"
        frame = 3
        flip = false
    cast.paint(body,pose,BODY,flip,frame,lift-breath*50.,0.)

# Lu as the player: the steps of her sheet, and her gestures in a conversation.
func lu_walks(body: Node2D, flip: bool, talks: bool, breath: float):
    var tall := actor_height(HERO)
    if talks:
        var frame := cast.gesture("Lu",speech_time)
        cast.paint(body,"Lu",tall,flip != (frame == 0),frame,-breath*50.,0.)
    elif walking: cast.stroll(body,"Lu",tall,{"heading":heading,"left":facing_left,"phase":stride,"run":sprinting})
    elif heading < 0: cast.paint(body,"Lu3",tall,false,1,-breath*50.,0.)
    else: cast.paint(body,"Lu",tall,not flip,0,-breath*50.,0.)

# How much larger names and remarks are drawn, so that a small screen shows them at 12 px or more.
func letters() -> float:
    if not link.on(): return 1.
    var shown := get_tree().root.size.x/view.x/maxf(1.,DisplayServer.screen_get_scale())
    return clampf(12./(16.*shown),1.,2.2)

func label_at(pos: Vector2, value: String, size := 16, tint := PAPER, centered := false):
    if centered: pos.x -= font.get_string_size(value,HORIZONTAL_ALIGNMENT_LEFT,-1,size).x*.5
    hud.draw_string_outline(font,pos.round(),value,HORIZONTAL_ALIGNMENT_LEFT,-1,size,5,Color(0,0,0,.84))
    hud.draw_string(font,pos.round(),value,HORIZONTAL_ALIGNMENT_LEFT,-1,size,tint)

func plaque(rect: Rect2):
    hud.draw_rect(rect,Color(.018,.023,.035,.89))
    hud.draw_rect(rect.grow(-3),Color(.77,.62,.41,.46),false,1.)

func landmark() -> String:
    var best := ""
    var nearest := 620.
    for id in Places.LANDMARKS:
        var d: float = ((to_map(Places.LANDMARKS[id])-hero)*Vector2(1,1.6)).length()
        if d < nearest:
            nearest = d
            best = id
    return best if best else "Praça"

func draw_hud():
    var corner := view_corner()
    if strange.over() in ["rise","king","grid"]: return
    if atlas or link.atlas:
        # Drawn for the size of the study, fitted to whatever window the game has.
        var k := minf(view.x/SIZE.x,view.y/SIZE.y)
        hud.draw_rect(Rect2(Vector2.ZERO,view),Color(0,0,0,.72))
        hud.draw_set_transform((view-SIZE*k)*.5,0,Vector2(k,k))
        draw_atlas()
        hud.draw_set_transform(Vector2.ZERO)
        return
    var occupied := [] if link.on() else [Rect2(24,24,392,86),Rect2(1065,24,311,86)]
    var big := letters()
    for id in people.keys() + bank.present() + [HERO]:
        var p: Vector2 = actors[id].position-corner
        if id == colonel.EXU and not colonel.known() or id == ze.WHO and not ze.known(): continue
        if strange.boarding.has(id): continue # a name would stay on the ground without him
        if not actors[id].visible or not Rect2(-40,-20,view.x+80,view.y+160).has_point(p): continue
        # In a dark sector nobody can tell who stands beyond the reach of the eyes.
        if sectors.darkness(actors[id].position) > .5 and ((actors[id].position-hero)*Vector2(1,1.5)).length() > SIGHT: continue
        var called := link.name_of(id)
        var width := font.get_string_size(called,HORIZONTAL_ALIGNMENT_LEFT,-1,int(16*big)).x + 16.
        var tag := Rect2(clampf(p.x-width/2,8,view.x-8-width),maxf(4,p.y-actor_height(id)-5-25*big),width,25*big)
        for area in occupied:
            if tag.intersects(area):
                if area.position.y < 112: tag.position.y = area.end.y+1
                else: tag.position.y = area.position.y-tag.size.y
        occupied.append(tag)
        label_at(tag.position+Vector2(width/2,19*big),called,int(16*big),Color("#ff8a70") if link.entry(id).get("suspect") else GOLD if link.entry(id).get("near") else PAPER,true)
    if link.on():
        draw_remark(corner)
        return
    plaque(Rect2(24,24,392,86))
    label_at(Vector2(44,59),"Praça Coronel Pedro Osório",19)
    label_at(Vector2(44,88),"Pelotas, RS  ·  21:43" + "  ·  "+WEATHER[weather].name,15,GOLD)
    # One light per sector, placed as on the screen: Museu, centro, Prefeitura and Theatro below.
    for q in 4:
        var spot: Vector2 = Vector2(378,78)+[Vector2(0,15),Vector2(17,0),Vector2.ZERO,Vector2(-17,0)][q]
        hud.draw_circle(spot,5.,Color("#3a4152").lerp(GOLD,sectors.power(q)))
    if notice_time > 0:
        plaque(Rect2(436,24,609,50))
        label_at(Vector2(740,55),notice,16,GOLD,true)
    plaque(Rect2(1065,24,311,86))
    label_at(Vector2(1086,57),"[M]  Mapa",15,GOLD)
    label_at(Vector2(1086,87),landmark(),18)
    # The panel moves up when it would cover the player, as on the street of the Theatro.
    hud.draw_set_transform(Vector2(0,-730 if maxf(hero.y,dog.y)-corner.y > (850 if dialogue else 915) else 0))
    if dialogue:
        plaque(Rect2(245,854,910,120))
        label_at(Vector2(271,889),speaker,18,GOLD)
        var line := bank.line(speaker,lines,sectors.darkness(hero) > .5)
        var split := line.rfind(" ",70) if line.length() > 70 else line.length()
        label_at(Vector2(271,920),line.left(split),18)
        label_at(Vector2(271,948),line.substr(split).strip_edges(),18)
        label_at(Vector2(1084,948),"[E]",16,GOLD)
    else:
        plaque(Rect2(215,925,970,54))
        label_at(Vector2(243,958),"[WASD]  Andar",16)
        label_at(Vector2(401,958),"[Shift]  Correr",16)
        label_at(Vector2(581,958),"[E]  Falar" + (" com "+speaker if speaker else ""),16,GOLD if speaker else Color.DIM_GRAY)
        label_at(Vector2(877,958),"[R]  Clima",16)
        label_at(Vector2(1021,958),"[L]  Apagão",16)
    hud.draw_set_transform(Vector2.ZERO)

# Where a statue that speaks stands.
func statue(id: String) -> Vector2:
    var at: Array = world.sprites[link.STATUES[id][0]].at
    return Vector2(at[0],at[1])

func draw_remark(corner: Vector2):
    var said := link.remark(self)
    if said.is_empty(): return
    var rows: Array[String] = [""]
    for word in said[1].split(" "):
        if rows[-1].length()+word.length() > 38: rows.append("")
        rows[-1] += ("" if rows[-1].is_empty() else " ")+word
    var big := letters()
    var type := int(15*big)
    var size := Vector2(0,rows.size()*21*big+16)
    for row in rows: size.x = maxf(size.x,font.get_string_size(row,HORIZONTAL_ALIGNMENT_LEFT,-1,type).x+28)
    var stone: bool = link.STATUES.has(said[0])
    var foot: Vector2 = statue(said[0]) if stone else actors[said[0]].position
    var tall: float = link.STATUES[said[0]][1] if stone else actor_height(said[0])
    var top: Vector2 = foot-corner-Vector2(size.x*.5,tall+15+25*big+size.y)
    # Side by side with Cláudio, clear of his name too.
    var gap: Vector2 = (hero-foot).abs()
    if gap.x < size.x*.5+40. and gap.y < 60.: top.y = minf(top.y,hero.y-corner.y-actor_height(HERO)-43.-25*big-size.y)
    # Antônio's words leave the work he speaks of in view.
    # The two who watch Zé Pilintra dance speak to the side, so that he stays in view.
    if ze.on() and said[0] != ze.WHO and ze.him().shown > 0.: top.x += (size.x*.5-36.)*(1. if ze.him().at.x <= foot.x else -1.)
    if said[0] == link.guide.WHO: top.x += (size.x*.5-28.)*(1. if bank.walkers[said[0]].left else -1.)
    top = top.clamp(Vector2(8,8),view-size-Vector2(8,8)).round()
    plaque(Rect2(top,size))
    for i in rows.size(): label_at(top+Vector2(14,8+(16+i*21)*big),rows[i],type)

# The map is the ground itself, so it always agrees with where the player walks.
func draw_atlas():
    var k := 1080./extent.x
    var box := Rect2(Vector2(160,170),extent*k)
    plaque(box.grow(12))
    for tile in backdrop.get_children():
        hud.draw_texture_rect(tile.texture,Rect2(box.position+tile.position*k,tile.texture.get_size()*k),false,Color(.9,.88,.86))
    hud.draw_texture_rect(sectors.veil,box,false,Color(.01,.015,.04,.8))
    label_at(Vector2(700,120),"Praça Coronel Pedro Osório",24,GOLD,true)
    var taken: Array[Rect2] = []
    for id in Places.LANDMARKS:
        var p := box.position+to_map(Places.LANDMARKS[id])*k+Vector2(0,5)
        label_at(p,id,14 if not link.on() else 12,PAPER if not link.on() else Color("#a9a294"),true)
        var wide := font.get_string_size(id,HORIZONTAL_ALIGNMENT_LEFT,-1,12).x
        taken.append(Rect2(p-Vector2(wide*.5,11),Vector2(wide,14)))
    for id in Places.SIDES:
        var way: Vector2 = Places.SIDES[id]
        var p := box.position+box.size*.5+way*box.size*.5
        if way.x: p.x -= way.x*76
        p.y += 40 if way.y < 0 else -20 if way.y > 0 else 5
        label_at(p,id,18,GOLD,true)
    for spot in link.pins(self):
        var at: Vector2 = box.position+spot[1]*k
        hud.draw_circle(at,6,Color.BLACK)
        hud.draw_circle(at,4,spot[2])
        # Beside its pin, on the first free line around it.
        var wide := font.get_string_size(spot[0],HORIZONTAL_ALIGNMENT_LEFT,-1,14).x
        for turn in [Vector2(10,0),Vector2(-10-wide,0),Vector2(10,17),Vector2(10,-17),Vector2(-10-wide,17),Vector2(-10-wide,-17),Vector2(10,34),Vector2(10,-34),Vector2(-10-wide,34)]:
            var tag := Rect2(at+turn+Vector2(0,-8),Vector2(wide,16))
            if turn != Vector2(-10-wide,34) and taken.any(func(t): return t.intersects(tag)): continue
            taken.append(tag)
            label_at(at+turn+Vector2(0,5),spot[0],14,spot[2])
            break
    var me := box.position+hero*k
    hud.draw_circle(me,8+sin(elapsed*4.)*2.,Color.BLACK)
    hud.draw_circle(me,6+sin(elapsed*4.)*2.,GOLD)
    label_at(me+Vector2(0,-14),link.name_of(HERO),14,GOLD,true)
