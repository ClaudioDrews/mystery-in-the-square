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

# Where the lamps have gone out, candles at the foot of each of them, lit one after the other, and one in the hand of
# everybody but the two ghosts: the dark hides nobody tonight.
const WAX = [[Vector2(-15,3),13.],[Vector2(-8,7),8.],[Vector2(9,6),15.],[Vector2(16,2),9.],[Vector2(1,10),6.]] # foot of each, and its height
const REACH = 140. # as the height of a lamp: how far their light goes
const LIGHTING = 3.5 # seconds until the last one burns
const HAND = Vector2(13,-43)
var candles := {} # lamp -> its candles: node, how far lit, seconds to wait

# What the dog or the cat does for the ghost, while the scene of it is read and a little after ("show" in the omen).
const AFTER = 5. # seconds
const WEAVE = 46. # how far to each side of his feet she goes
var show := ""
var left := 0.
var way := 1. # of Niri

# Once the two ghosts are gone, whoever they had taken hangs his head ("sad" in the omen), and stands up again little by little.
const BOWS = 1.6 # seconds it takes, one way or the other
const TEAR = 2.6 # seconds from one to the next
const HEAD = Vector2(9,-58)
var sad := []
var bows := {} # who -> how far bent

# The night is lost ("empty" as the end): the ghosts take everybody away, and when nobody is left ("alone") the two friends
# go home too, and the view goes to the man on the bench.
const HOME = 1.4 # seconds
const TURN = 3.2
var alone := 0. # seconds

func setup(where: Node):
    square = where
    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    visible = false
    glow.material = square.halos.material
    glow.draw.connect(paint_glow)
    add_child(glow)

func read(omen: Dictionary):
    var now: bool = omen.get("kind","") == "valentine"
    sad = omen.get("sad",[]) if now else []
    if not now or omen.get("show") != "alone": alone = 0.
    elif alone == 0.: alone = .001
    var asked = omen.get("show") if now and alone == 0. else null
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
    for lamp in candles: candles[lamp].node.queue_free()
    candles = {}
    if on:
        set_candles()
        bloom()
        hang()
    else:
        # The actors are reused, and advance() no longer runs to straighten them.
        for id in bows: square.actors[actor(id)].set_meta("bow",0.)
        bows.clear()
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

func set_candles():
    for lamp in square.lamps:
        var node := Node2D.new()
        node.position = lamp.position+Vector2(0,1)
        node.visible = false
        square.depth.add_child(node)
        # Those already burning when the night is opened again do not have to be lit.
        candles[lamp] = {"node":node,"lit":float(square.sectors.dark[lamp.sector]),"wait":0.}
        node.draw.connect(paint_candles.bind(lamp))

# The light that a lamp gives, or its candles once it is out: where, how high, how much.
func burning(lamp: Node2D) -> Vector4:
    var c = candles.get(lamp)
    if not c or c.lit <= 0. or lamp.light > .3: return Vector4(lamp.position.x,lamp.position.y,lamp.height,lamp.light)
    return Vector4(lamp.position.x,lamp.position.y,REACH,maxf(lamp.light,c.lit*.85))

func burn(delta: float):
    for lamp in candles:
        var c: Dictionary = candles[lamp]
        var out: bool = square.sectors.fade[lamp.sector] >= 1.
        if not out:
            c.lit = 0.
            c.wait = randf_range(.4,LIGHTING)
        elif c.wait > 0.: c.wait -= delta
        elif c.lit < 1.:
            c.lit = move_toward(c.lit,1.,delta*1.4)
            square.glow += 1
        c.node.visible = c.lit > 0. and square.in_view(lamp.position)
        if c.node.visible: c.node.queue_redraw()

func flicker(beat: float) -> float: return .86+.09*sin(clock*7.3+beat)+.05*sin(clock*12.7+beat*2.3)

func paint_stick(on_what: CanvasItem, foot: Vector2, tall: float, lit: float, beat: float):
    on_what.draw_rect(Rect2(foot+Vector2(-2,-tall),Vector2(5,tall)),Color("#b98a5a"))
    on_what.draw_rect(Rect2(foot+Vector2(-2,-tall),Vector2(3,tall)),Color("#f3dcae"))
    on_what.draw_rect(Rect2(foot+Vector2(0,-tall-2),Vector2(1,2)),Color("#3a2a24"))
    if lit <= 0.: return
    var up: float = roundf(6.*lit*flicker(beat))
    on_what.draw_rect(Rect2(foot+Vector2(-1,-tall-2-up),Vector2(3,up)),Color("#ff9d3c"))
    on_what.draw_rect(Rect2(foot+Vector2(0,-tall-1-up),Vector2(1,up)),Color("#fff3c0"))

func paint_candles(lamp: Node2D):
    var c: Dictionary = candles[lamp]
    for i in WAX.size(): paint_stick(c.node,WAX[i][0],WAX[i][1],c.lit,lamp.position.x+i*2.1)

# Whoever carries a candle, where it is and how much of its light is needed.
func carried() -> Array:
    var all := []
    for who in square.link.homes.keys()+square.link.attending.keys():
        var body: Node2D = square.actors[who]
        if not body.visible or SHINE.has(who) or who == square.cat.WHO: continue
        var dim: float = square.sectors.darkness(body.position)*body.modulate.a
        if dim < .05: continue
        var w: Dictionary = square.bank.residents[who] if square.people.has(who) else square.bank.walkers[who]
        all.append([body.position+HAND*Vector2(-1. if w.left else 1.,1.),dim,float(who.hash()%19)])
    return all

# How much their own candle lifts them out of the dark: less where the player's sight (figure.gdshader) already shows them.
func lit_by_hand(id: String, at: Vector2) -> float:
    if not on or SHINE.has(id) or not (square.link.homes.has(id) or square.link.attending.has(id)): return 1.
    var sight := exp(-((at-square.hero)/Vector2(300,200)).length_squared()*1.5)
    return lerpf(1.,maxf(1.,.56/(.07+.57*sight)),square.sectors.darkness(at))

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

# The two friends, over the dates they have made.
func laughing() -> bool: return show == "laugh"

func winds() -> bool: return show == "niri"

func begin(what: String):
    finish()
    show = what
    if show == "dance": square.ze.partner = "cavendish"
    elif show == "niri":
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
    burn(delta)
    if alone > 0.: alone += delta
    for id in bows.keys()+sad:
        bows[id] = move_toward(bows.get(id,0.),float(sad.has(id)),delta/BOWS)
        square.actors[actor(id)].set_meta("bow",smoothstep(0.,1.,bows[id]))
        if bows[id] == 0.: bows.erase(id)
    for b in blooms: b.node.self_modulate.a = b.tree.fade
    queue_redraw()
    glow.queue_redraw()

# The game has names of its own for the regulars.
func actor(id: String) -> String: return square.link.IDS.get(id,id)

func turning() -> bool: return alone > 0. and alone < TURN+1.

# From wherever the player was to the bench, once there is nobody else to look at.
func watch(from: Vector2) -> Vector2:
    if alone <= HOME*.5: return from
    var bench: Vector2 = square.bank.walkers[square.bank.SITTER].at-Vector2(0,40)
    return from.lerp((bench-square.view*.5).clamp(Vector2.ZERO,square.extent-square.view),smoothstep(HOME*.5,TURN,alone))

# The two friends and the dog are not there any more either.
func leave():
    var left_ := 1.-clampf(alone/HOME,0.,1.)
    for id in [square.HERO,square.DOG]:
        square.actors[id].modulate.a = left_
        square.actors[id].visible = left_ > 0. # and with them their names
    if alone > 0.:
        square.actors["Lu"].modulate.a = minf(square.actors["Lu"].modulate.a,left_)
        square.actors["Lu"].visible = square.actors["Lu"].modulate.a > 0.

# A tear now and then, from whoever hangs his head.
func paint_tears():
    for id in bows:
        var body: Node2D = square.actors[actor(id)]
        if not body.visible or bows[id] < .9 or not square.in_view(body.position): continue
        var beat := fmod(clock+float(id.hash()%26)*.1,TEAR)
        if beat > .9: continue
        var way_ := -1. if square.link.IDS.has(id) and square.hero.x < body.position.x else 1.
        var at := body.position+HEAD*Vector2(way_,1.)+Vector2(0,46.*beat*beat)
        draw_circle(at,2.2,Color(.62,.84,1.,.95*(1.-smoothstep(.6,.9,beat))))
        draw_circle(at-Vector2(0,2.2),1.2,Color(.85,.95,1.,.95*(1.-smoothstep(.6,.9,beat))))

func light(b: Dictionary) -> float:
    return b.by.light*(.93+.07*sin(clock*1.3+b.beat))

func _draw():
    for c in carried(): paint_stick(self,c[0],9.,c[1],c[2])
    paint_tears()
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

func paint_flames():
    for lamp in candles:
        var c: Dictionary = candles[lamp]
        if not c.node.visible: continue
        var much: float = c.lit*flicker(lamp.position.x)
        for r in [[Vector2(34,30),14.,.42],[Vector2(215,122),4.,.50]]:
            glow.draw_texture_rect(square.halo,Rect2(c.node.position-Vector2(0,r[1])-r[0],r[0]*2.),false,Color(AMBER,r[2]*much))
    for c in carried():
        var much: float = c[1]*flicker(c[2])
        glow.draw_texture_rect(square.halo,Rect2(c[0]-Vector2(16,28),Vector2(32,32)),false,Color(AMBER,.5*much))
        glow.draw_texture_rect(square.halo,Rect2(c[0]-Vector2(84,70),Vector2(168,140)),false,Color(AMBER,.34*much))

func paint_glow():
    paint_ghosts()
    paint_flames()
    for b in bulbs:
        if not square.in_view(b.at): continue
        var much := light(b)
        if much <= 0.: continue
        for r in [[26.,.30],[52.,.13]]:
            glow.draw_texture_rect(square.halo,Rect2(b.at-Vector2.ONE*r[0],Vector2.ONE*2.*r[0]),false,Color(AMBER,r[1]*much*2.))
