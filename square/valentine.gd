extends Node2D

# Valentine's night (src/valentine.js in the game; "valentine" in the omen): the globes of the lamps are hearts and
# burn between pink and red, trees and bushes are in bloom, and a few strings of warm bulbs hang over the middle
# of the square. This node draws the wires and the bulbs; the lamps themselves are lantern.gd.
# From lamp to lamp, by their order in world.json: each path's last lamp and the closest one of the fountain.
const STRINGS = [[33,1],[29,2],[21,5],[25,6]]
const GAP = 44. # pixels between two bulbs
const SAG = .15 # of the length
const WIRE = Color("#14131c")
const AMBER = Color(1.,.68,.28)
const SHINE = {"cavendish":Color(.42,1.,.58), "casanova":Color(1.,.88,.36)}
# Petal, light petal and heart of the flower.
const PINK = [Color("#e0618c"),Color("#ffabc4"),Color("#ffe08a")]
const RED = [Color("#c22f45"),Color("#ef6a70"),Color("#ffd76e")]
const WHITE = [Color("#dcc9d4"),Color("#fff4f3"),Color("#ffcf5e")]
const LILAC = [Color("#8a6ae0"),Color("#c0a6ff"),Color("#ffe08a")]
# What each kind of tree wears, one of them drawn for each tree, how many flowers, and how far down the crown goes.
const WEAR = {"tree-a":[[[PINK,WHITE],[RED,PINK]],190,.52], "tree-b":[[[WHITE,PINK],[PINK,RED]],180,.52],
    "tree-jacaranda":[[[LILAC,PINK]],70,.58], "tree-palm":[[[RED,PINK]],16,.22], "tree-conifer":[[[WHITE,RED]],46,.84]}
const SMALL = ["010","121","010"] # 1 petal, 2 the middle
const LARGE = ["01110","11111","11211","11111","01110"]

var square: Node
var on := false
var rose := 0.
var clock := 0.
var bulbs := [] # where, which lamps feed it, and its own beat
var lines := []
var blooms := [] # the flowers of each tree: node, tree
var bushes := []
var glow := Node2D.new()
var mat := ShaderMaterial.new()

# What the dog or the cat does for the ghost, while the scene of it is read and a little after ("show" in the omen).
const AFTER = 5. # seconds
const WEAVE = 46. # how far to each side of his feet she goes
var show := ""
var left := 0.
var way := 1. # of Niri

func setup(where: Node):
    square = where
    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    visible = false
    glow.material = square.halos.material
    glow.draw.connect(paint_glow)
    add_child(glow)

func read(omen: Dictionary):
    var now: bool = omen.get("kind","") == "valentine"
    var asked = omen.get("show") if now else null
    if asked:
        if asked != show: begin(asked)
        left = INF
    elif not now: finish()
    elif left == INF: left = AFTER
    if now == on: return
    on = now
    visible = on
    rose = float(on)
    for b in blooms: b.node.queue_free()
    for b in bushes: b.queue_free()
    blooms = []
    bushes = []
    if on:
        bloom()
        hang()
    square.tell(square.lit_materials(),"rose",rose)

func dab(sheet: Image, at: Vector2i, big: bool, colors: Array, size: int):
    var rows: Array = LARGE if big else SMALL
    var half: int = rows.size()/2
    for y in rows.size(): for x in rows.size():
        if rows[y][x] == "0": continue
        var tint: Color = colors[2] if rows[y][x] == "2" else colors[1] if y < half or y == half and x < half else colors[0]
        var box := Rect2i(at+Vector2i(x-half,y-half)*size,Vector2i(size,size)).intersection(Rect2i(Vector2i.ZERO,sheet.get_size()))
        if box.has_area(): sheet.fill_rect(box,tint)

# Flowers lie on a sheet of their own over the crown, so that they fade with it and take the same light.
func dressed(kind: String, wear: Array, colors: Array, dice: RandomNumberGenerator) -> ImageTexture:
    var crown := Image.load_from_file("res://world/sprites/"+kind+".webp")
    var full := crown.get_size()
    var sheet := Image.create_empty(full.x,full.y,false,Image.FORMAT_RGBA8)
    var set_down := []
    for i in wear[1]*8:
        if set_down.size() >= wear[1]: break
        var at := Vector2i(dice.randi_range(6,full.x-7),dice.randi_range(6,int(full.y*wear[2])))
        var leaf := crown.get_pixelv(at)
        # On the leaves that catch the light, not in the hollows between them.
        if leaf.a < .9 or maxf(leaf.g,leaf.b) < .24 or leaf.r > leaf.g*1.15 and leaf.b < leaf.g: continue
        if set_down.any(func(o): return Vector2(o-at).length() < 13.): continue
        set_down.append(at)
        dab(sheet,at,dice.randf() < .55,colors[int(dice.randf() < .35)],2)
    return ImageTexture.create_from_image(sheet)

func bloom():
    var dice := RandomNumberGenerator.new()
    dice.seed = 214
    var made := {}
    for i in square.trees.size():
        var t: Dictionary = square.trees[i]
        var wear: Array = WEAR.get(t.kind,[])
        if not wear: continue
        var n: int = int(i/2)%wear[0].size()
        var key: String = t.kind+str(n)
        if not made.has(key): made[key] = dressed(t.kind,wear,wear[0][n],dice)
        var node := Sprite2D.new()
        node.texture = made[key]
        node.texture_filter = t.node.texture_filter
        node.centered = false
        node.offset = t.node.offset
        node.material = t.node.material
        node.self_modulate.a = t.fade
        t.node.add_child(node)
        blooms.append({"node":node,"tree":t})
    # The bushes belong to the painted ground: their flowers stand where each of them ends, with what goes by behind or in front.
    mat.shader = preload("res://piece.gdshader")
    var i := 0
    for bush in JSON.parse_string(FileAccess.get_file_as_string("res://world/flowers.json")):
        var node := Node2D.new()
        var colors: Array = [[PINK,WHITE],[RED,PINK],[WHITE,PINK]][i%3]
        node.position = Vector2(bush[0],bush[1])
        var dots := []
        var box := Rect2i()
        for j in range(2,bush.size(),2):
            dots.append(Vector2i(int(bush[j]),int(bush[j+1])))
            box = Rect2i(dots[-1],Vector2i.ONE) if j == 2 else box.expand(dots[-1])
        if dots.is_empty(): continue
        box = box.grow(8)
        var sheet := Image.create_empty(box.size.x,box.size.y,false,Image.FORMAT_RGBA8)
        for at in dots: dab(sheet,at-box.position,dice.randf() < .5,colors[int(dice.randf() < .3)],2)
        var face := Sprite2D.new()
        face.texture = ImageTexture.create_from_image(sheet)
        face.centered = false
        face.offset = Vector2(box.position)
        face.material = square.piece_mat
        face.self_modulate = Color(2.,1.,1.) # nothing painted on the ground hides them
        node.add_child(face)
        square.depth.add_child(node)
        bushes.append(node)
        i += 1

func hang():
    bulbs = []
    lines = []
    var beat := 0.
    for pair in STRINGS:
        var a = square.lamps_at(pair[0])
        var b = square.lamps_at(pair[1])
        if not a or not b: continue
        var from: Vector2 = a.position-Vector2(0,a.height*.9)
        var to: Vector2 = b.position-Vector2(0,b.height*.9)
        var far: float = from.distance_to(to)
        var many := int(far/GAP)
        var line := PackedVector2Array()
        for i in many*3+1:
            var t := i/float(many*3)
            var at: Vector2 = (from.lerp(to,t)+Vector2(0,4.*SAG*far*t*(1.-t))).round()
            line.append(at)
            if i%3 == 0 and i > 0 and i < many*3:
                beat += 1.7
                bulbs.append({"at":at+Vector2(0,5),"by":a if t < .5 else b,"beat":beat})
        lines.append(line)

func winds() -> bool: return show == "niri"

func begin(what: String):
    finish()
    show = what
    if show == "dance": square.ze.partner = "cavendish"
    else:
        # She comes out of nowhere, as cats do, and only ever for a price.
        var puss: Dictionary = square.bank.walkers[square.cat.WHO]
        way = 1.
        puss.merge({"here":true,"shown":0.,"stay":1e9,"at":square.bank.walkers.casanova.at+Vector2(-WEAVE*2.,9)},true)

func finish():
    if winds(): square.bank.walkers[square.cat.WHO].merge({"here":false,"moving":false},true)
    square.ze.partner = ""
    show = ""
    left = 0.

# To and fro at his feet: in front of him one way, behind him the other.
func wind(delta: float):
    var puss: Dictionary = square.bank.walkers[square.cat.WHO]
    var goal: Vector2 = square.bank.walkers.casanova.at+Vector2(way*WEAVE,way*9.)
    var step: Vector2 = (goal-puss.at).limit_length(square.bank.TALE[square.cat.WHO].pace*.8*delta)
    puss.at += step
    puss.here = true # another night, read again, clears the guests
    puss.moving = true
    puss.left = way < 0.
    puss.phase = fmod(puss.phase+step.length()/puss.stride,1.)
    if puss.at.distance_to(goal) < 2.: way = -way

func advance(delta: float):
    if not on: return
    clock += delta
    if show != "":
        left -= delta
        if left <= 0.: finish()
        elif winds(): wind(delta)
    for b in blooms: b.node.self_modulate.a = b.tree.fade
    queue_redraw()
    glow.queue_redraw()

func light(b: Dictionary) -> float:
    return b.by.light*(.93+.07*sin(clock*1.3+b.beat))

func _draw():
    for line in lines:
        draw_polyline(line,WIRE,2.)
    for b in bulbs:
        if not square.in_view(b.at): continue
        var lit: float = b.by.light
        draw_rect(Rect2(b.at+Vector2(-2,-6),Vector2(4,4)),WIRE)
        draw_circle(b.at,5.,Color("#5b4a3c").lerp(Color("#ffb347"),lit))
        draw_circle(b.at,3.2,Color("#7d6b58").lerp(Color("#fff0c4"),lit))

# The two ghosts are not flesh: a pale light goes with each of them, and breathes.
func paint_ghosts():
    for id in SHINE:
        var w: Dictionary = square.bank.walkers.get(id,{})
        if not w or w.shown <= 0.: continue
        var breath: float = .92+.08*sin(clock*1.6+SHINE[id].r*9.)
        # Most of it on the ground and around, so that the colours of the figure stay.
        for r in [[Vector2(112,62),4.,.42],[Vector2(150,150),50.,.17]]:
            glow.draw_texture_rect(square.halo,Rect2(w.at-Vector2(0,r[1])-r[0]*breath,r[0]*2.*breath),false,Color(SHINE[id],r[2]*w.shown*breath))

func paint_glow():
    paint_ghosts()
    for b in bulbs:
        if not square.in_view(b.at): continue
        var much := light(b)
        if much <= 0.: continue
        for r in [[26.,.30],[52.,.13]]:
            glow.draw_texture_rect(square.halo,Rect2(b.at-Vector2.ONE*r[0],Vector2.ONE*2.*r[0]),false,Color(AMBER,r[1]*much*2.))
