extends Node2D

# The nights of the campaigns (src/campaigns.js in the game), told by "omen" in its state like the strange
# ones: toads, the King in Yellow, the fortune-teller's table and tent, the datacenter and the hatches of the
# tunnels. Nothing here touches the rules or is in anybody's way. This node draws the lights, over the fog.
const DIR = "res://scenes/"
const Strange = preload("res://strange.gd")
const POND = Rect2(1290,2330,520,600) # where its bank is looked for
const SHY = 118. # how close to a toad before it leaps
const WEEDS = [Vector2(1492,2424),Vector2(1632,2756),Vector2(1372,2852)]
const SIGNS = [Vector2i(8,5),Vector2i(17,12),Vector2i(24,12),Vector2i(9,13),Vector2i(17,17),Vector2i(29,13),Vector2i(8,20),Vector2i(25,20),Vector2i(3,7),Vector2i(31,5)]
# The machines on the island of the pond: column of the sheet, place, and how far along the night each one comes.
const RACKS = [[6,Vector2(1550,2692),1],[5,Vector2(1236,2520),1],[0,Vector2(1366,2534),2],[4,Vector2(1624,2516),2],[11,Vector2(1290,2742),3],
    [3,Vector2(1212,2694),3],[1,Vector2(1712,2502),4],[7,Vector2(1392,2760),4],[9,Vector2(1840,2486),5],[2,Vector2(1730,2592),5],[8,Vector2(1250,2806),6],[10,Vector2(1470,2718),2]]
const CABLES = 10 # this one only lies on the grass
const ISLE = [Vector2(1178,2454),Vector2(1931,2449),Vector2(1970,2540),Vector2(1250,2847),Vector2(1152,2809),Vector2(1102,2538)]
const HEART = Vector2(1480,2606) # its middle, by the little tower
const MOST = 80 # mushrooms
const DOWN = 1.5 # seconds: down to somebody, over them, and away
const HOLD = 2.4
const GONE = 4.4
const CLOSE = 72. # how near Lu the pink jar stops

var square: Node
var sheets := {}
var omen := {}
var kind := ""
var winking := false
var deep := 0
var blood := 0. # how red the water of the fountain is: Carmen's second card
var slime := 0. # and how green: the doctor of the toads
const ROSE = Vector3(1.,.17,.10) # the light of Carmen's ghost
const AMBER = Vector3(1.,.74,.12)
var flame := 0. # how much of it there is
var embers := [] # and the gold in it
var clock := 0.
var props := [] # what stands about: node, sheet, row, column, size
var flat := Node2D.new() # on the ground, under everybody
var veil := Node2D.new() # over everything
var veil_top := Node2D.new() # hearts
var toads := []
var banks := [] # where a toad may sit: place, side of the water
var jars := {} # who is in one -> the node that draws it
var flyers := [] # the Mi-Go in the air
var held := {} # who is in their claws, or not back on the ground yet
var last := 0 # the last errand of theirs that was seen
var idle := 6. # seconds until one of them crosses the picture
var shroom_spots := []
var threads := []
var hearts := []
var suit := {"still":0., "at":Vector2.ZERO, "think":0.} # how the courtship goes
var on_isle := false
var king := preload("res://king.gd").new()
var snake := preload("res://snake.gd").new()
var shed := false # the culprit of the boitatá has already changed
var ended := 0. # seconds since a night was lost to somebody

func setup(where: Node):
    square = where
    material = square.halos.material
    square.add_child(flat)
    square.move_child(flat,square.depth.get_index())
    flat.draw.connect(paint_threads)
    king.setup(square,self)
    snake.setup(square,self)
    veil.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    veil.draw.connect(paint_veil)
    veil.visible = false
    veil.z_index = 10 # over the birds and every light
    square.add_child(veil)
    veil_top.z_index = 7
    veil_top.draw.connect(func(): for h in hearts: paint_heart(h))
    square.add_child(veil_top)

func sheet(id: String) -> Dictionary:
    if not sheets.has(id):
        var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(DIR+id+".json"))
        sheets[id] = {"tex":ImageTexture.create_from_image(Image.load_from_file(DIR+id+".png")), "cell":Vector2(meta.cell[0],meta.cell[1])}
    return sheets[id]

func stamp(node: Node2D, id: String, at: Vector2, column: int, row := 0, size := 1., tint := Color.WHITE):
    var s := sheet(id)
    var full: Vector2 = s.cell*.5*size
    node.draw_texture_rect_region(s.tex,Rect2(at-Vector2(full.x*.5,full.y),full),Rect2(Vector2(column,row)*s.cell,s.cell),tint)

func shade(node: Node2D, r: float, thick := .28):
    node.draw_set_transform(Vector2.ZERO,0,Vector2(1,.26))
    node.draw_circle(Vector2.ZERO,r,Color(0,0,0,thick))
    node.draw_set_transform(Vector2.ZERO)

# A thing in the square, lit like everything else; "show" is how much of it there is.
func prop(at: Vector2, draw_it: Callable, under := false) -> Dictionary:
    var p := {"node":Node2D.new(), "at":at, "show":0., "want":1.}
    p.node.position = at.round()
    p.node.material = square.bank_mat
    p.node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    p.node.draw.connect(func(): draw_it.call(p))
    (flat if under else square.depth).add_child(p.node)
    props.append(p)
    return p

func over() -> String:
    return omen.get("end","")

func clear():
    sheets.clear()
    for p in props: p.node.queue_free()
    props = []
    toads = []
    threads = []
    for id in jars: jars[id].queue_free()
    jars = {}
    for f in flyers: f.node.queue_free()
    flyers = []
    for id in held.keys(): let_go(id)
    hearts = []
    square.bank.moods.clear()
    if square.bank.walkers.has("rosa"): square.bank.walkers.rosa.led = false
    king.gone()
    snake.clear()
    ended = 0.
    shed = false
    veil.visible = false
    bleed(0.)
    turn_green(0.)
    put_out()
    flat.queue_redraw()

func bleeding() -> float: return float(omen.get("blood",false))

func bleed(much: float):
    blood = much
    square.fountain_mat.set_shader_parameter("blood",blood)

func greening() -> float: return float(omen.get("charm",0))

func turn_green(much: float):
    slime = much
    square.fountain_mat.set_shader_parameter("slime",slime)

func read(fresh: bool):
    if fresh: tell_isle(false)
    omen = square.strange.omen
    var now: String = omen.get("kind","")
    deep = int(omen.get("deep",0))
    if omen.get("wink",false) != winking:
        winking = not winking
        if winking: square.sectors.wink()
    if fresh or now != kind:
        clear()
        kind = now
        match kind:
            "toads": pond_life()
            "yellow": signs()
            "carmen": table()
            "migo": datacenter()
            "mafia": hatches()
        if bleeding() > 0.: bleed(1.) # a saved night, already red
        turn_green(greening())
    if kind == "tent": tent()
    # Whoever was accused rightly is not there any more: the snake is, where they stood.
    if kind == "snake" and omen.get("who") and not fresh and not snake.here() and not shed:
        shed = true
        snake.rise(square.bank.walkers[omen.who].at)
    if kind == "migo": pickle(fresh)

func advance(delta: float):
    clock += delta
    if kind == "" and props.is_empty(): return
    for p in props:
        p.show = move_toward(p.show,p.want,delta*p.get("pace",1.2))
        p.node.modulate.a = p.show
        p.node.visible = p.show > 0. and square.in_view(p.at)
        if p.node.visible: p.node.queue_redraw()
    if blood != bleeding(): bleed(move_toward(blood,bleeding(),delta*.4))
    if slime != greening(): turn_green(move_toward(slime,greening(),delta*.3))
    match kind:
        "toads": hop(delta)
        "yellow": haunt(delta)
        "migo": swarm(delta)
        "tent": burn(delta)
        "snake": snake.advance(delta)
    var lost: bool = over() == "grid" or over() == "king" and king.caught()
    ended = ended+delta if lost else 0.
    veil.visible = lost
    if veil.visible:
        veil.position = square.camera.position
        veil.queue_redraw()
    queue_redraw()
    veil_top.queue_redraw()

func stirring() -> bool:
    return ended > 0. or burning() > 0. and square.in_view(square.bank.walkers.carmen.at) or blood != bleeding() or slime != greening() or king.here() or snake.here() or not flyers.is_empty() or not hearts.is_empty()

# --- The toads: more of them as the charm grows, all by the water, and all of them looking.
func pond_life():
    if banks.is_empty():
        for y in range(int(POND.position.y),int(POND.end.y),12): for x in range(int(POND.position.x),int(POND.end.x),12):
            var at := Vector2(x,y)
            if not square.open_at(at): continue
            for way in [Vector2(46,0),Vector2(-46,0),Vector2(0,34),Vector2(0,-34)]:
                if square.kind_at(at+way).b > .5:
                    banks.append([at,way])
                    break
        var dice := RandomNumberGenerator.new()
        dice.seed = 7
        for i in range(banks.size()-1,0,-1):
            var j := dice.randi_range(0,i)
            var keep = banks[i]
            banks[i] = banks[j]
            banks[j] = keep
    for bank in banks:
        if toads.size() >= 14: break
        if toads.any(func(t): return t.at.distance_to(bank[0]) < 62.): continue
        var t := prop(bank[0],paint_toad)
        t.merge({"way":bank[1], "size":randf_range(.8,1.12), "beat":randf()*4., "leap":-1., "away":0., "rank":toads.size(), "want":0., "pace":2.})
        toads.append(t)

func hop(delta: float):
    for t in toads:
        var due: bool = t.rank < 2+deep*2 and over() != "calm"
        t.away = maxf(0.,t.away-delta)
        if t.leap >= 0.:
            t.leap += delta*11.
            if t.leap >= 8.:
                # Under at once. The node is only looked at again in the next round, and a toad
                # that has dived must not show up on the bank for a frame.
                t.merge({"leap":-1.,"show":0.,"away":randf_range(9.,20.)},true)
                t.node.modulate.a = 0.
                t.node.visible = false
        elif due and t.show == 1. and ((t.at-square.hero)*Vector2(1,1.5)).length() < SHY: t.leap = 0.
        t.want = float(due and t.away == 0.)

func paint_toad(t: Dictionary):
    var left: bool = t.way.x < 0. if t.way.x else square.hero.x < t.at.x
    if t.leap < 0.: shade(t.node,15.*t.size,.3)
    var far: Vector2 = t.way*clampf(t.leap/5.,0.,1.)*1.25 if t.leap >= 0. else Vector2.ZERO
    t.node.draw_set_transform(far,0,Vector2(-1 if left else 1,1)*t.size)
    # They answer each other, except when there is almost no light: then they are all silent.
    var beat := fmod(clock*.9+t.beat,4.)
    var frame: int = int(t.leap) if t.leap >= 0. else [0,1,2,1,0,4,5,4][int(beat*5.)] if beat < 1.6 and deep < 6 else 0
    stamp(t.node,"frog",Vector2(0,6),frame,1 if t.leap >= 0. else 0)
    t.node.draw_set_transform(Vector2.ZERO)

# --- The King's night.
func signs():
    for i in SIGNS.size():
        var p := prop(square.link.spot(square,SIGNS[i]),paint_sign,true)
        p.merge({"rank":i, "column":[0,2,5,0,3,1,0,4,6,7][i], "want":0., "pace":.35})
    for i in WEEDS.size():
        var p := prop(WEEDS[i],paint_weed)
        p.merge({"rank":i, "want":0., "pace":.4})
        p.weed = true

func haunt(delta: float):
    for p in props:
        if p.get("weed"): p.want = float(deep >= 2 and over() != "calm")
        else: p.want = float(p.rank < 2+deep*3 and over() != "calm")
    king.advance(delta)
    if king.here(): square.halos.queue_redraw()

func paint_sign(p: Dictionary):
    var pulse: float = .55+.25*sin(clock*1.3+p.rank*2.)
    p.node.draw_set_transform(Vector2.ZERO,0,Vector2(1,.62))
    stamp(p.node,"sign",Vector2(0,22),p.column,0,1.25,Color(1,1,1,pulse+.2))
    p.node.draw_set_transform(Vector2.ZERO)

func paint_weed(p: Dictionary):
    var beat := fmod(clock*.45+p.rank*.37,1.)
    var sob: bool = beat > .6
    var bob := 2.5*sin(clock*1.1+p.rank)
    stamp(p.node,"weed",Vector2(0,20+bob),int((beat-.6)*20.)%8 if sob else int(clock*5.+p.rank*3)%8,int(sob)+(2 if deep >= 3 else 0),.92)

# --- Carmen's table by the fountain, and her tent, where nobody put it up.
func table():
    var c = square.link.state.get("guests",{}).get("carmen")
    if not c: return
    # The game chooses the lawn (LAWNS in its src/campaigns.js); older saves do not say.
    var on = omen.get("table")
    var at: Vector2 = square.link.middle(square,Vector2i(int(on.x),int(on.y))) if on else square.link.spot(square,Vector2i(int(c.x),int(c.y)))+Vector2(46,-8)
    prop(at,func(p):
        shade(p.node,26.)
        stamp(p.node,"table",Vector2(0,4),0,0,1.05))

func tent():
    var at = omen.get("tent")
    for p in props: p.want = float(at != null and p.cell == Vector2i(int(at.x),int(at.y)))
    if at == null: return
    var cell := Vector2i(int(at.x),int(at.y))
    if props.any(func(p): return p.cell == cell): return
    var p := prop(square.link.middle(square,cell)-Vector2(0,16),func(p):
        shade(p.node,92.,.22)
        stamp(p.node,"tent",Vector2(0,10),0,0,1.06))
    p.merge({"cell":cell, "pace":.8, "glow":Vector2(0,-40)})

# While she is a ghost she gives a red light with gold in it, and the light around her goes, as with the
# others who bring their own. Alive again, in her tent, she has none.
func burning() -> float:
    return flame*square.bank.walkers.carmen.shown

func burn(delta: float):
    var w: Dictionary = square.bank.walkers.carmen
    flame = move_toward(flame,float(w.here and w.get("spectral",false)),delta*.8)
    var much := burning()
    if much > .5 and randf() < delta*11.:
        embers.append({"at":w.at+Vector2(randf_range(-34,34),randf_range(-104,0)), "go":Vector2(randf_range(-8,8),randf_range(-30,-10)), "age":0., "long":randf_range(1.,2.4), "size":2 if randf() < .7 else 4})
    for e in embers:
        e.age += delta
        e.at += e.go*delta
    embers = embers.filter(func(e): return e.age < e.long)
    if much <= 0.:
        if square.told.get("ember") == ROSE: put_out()
        return
    square.tell(square.lit_materials(),"ember",ROSE)
    square.tell(square.shaded_materials(),"crown",Vector4(roundf(w.at.x),roundf(w.at.y),snappedf(much*.80,.01),0.))
    square.crown = Vector3(w.at.x,w.at.y,much*.80)

func put_out():
    flame = 0.
    embers = []
    if square.told.get("ember") != ROSE: return
    square.tell(square.lit_materials(),"ember",AMBER)
    square.tell(square.shaded_materials(),"crown",Vector4.ZERO)
    square.crown = Vector3.ZERO

# --- The hatches. The number of each is on a plate beside it, as the notaries like it.
func hatches():
    for i in omen.get("hatches",[]).size():
        var h: Dictionary = omen.hatches[i]
        var p := prop(square.link.middle(square,Vector2i(int(h.x),int(h.y))),paint_hatch,true)
        p.merge({"i":i, "show":1.})

func paint_hatch(p: Dictionary):
    var all: Array = omen.get("hatches",[])
    var wide: bool = p.i < all.size() and all[p.i].open
    stamp(p.node,"hatch",Vector2(0,24),int(wide),0,1.1)
    p.node.draw_rect(Rect2(-10,18,20,13),Color("#8d7a45"))
    p.node.draw_rect(Rect2(-9,19,18,11),Color("#c9b26b"))
    p.node.draw_string(square.font,Vector2(-9,29),str(p.i+1),HORIZONTAL_ALIGNMENT_CENTER,18,11,Color("#2a2210"))

# --- The datacenter: mushrooms first, on the lawns and on the trunks, then threads, machines and neighbours.
func datacenter():
    if shroom_spots.is_empty():
        var dice := RandomNumberGenerator.new()
        dice.seed = 34
        for n in 6000:
            if shroom_spots.size() >= MOST: break
            # One in four on the way everybody takes to the island.
            var at := Vector2(dice.randf_range(700,square.extent.x-700),dice.randf_range(1000,square.extent.y-500)) if n%4 else HEART+Vector2(dice.randf_range(-900,900),dice.randf_range(-420,420))
            var ground: Color = square.kind_at(at)
            if ground.r < .5 or ground.g > .4 or shroom_spots.any(func(s): return s.distance_to(at) < 84.): continue
            shroom_spots.append(at)
    for i in shroom_spots.size():
        var p := prop(shroom_spots[i],func(p):
            var grown: float = p.show*(.8+.2*sin(clock*.8+p.rank))
            stamp(p.node,"shroom",Vector2(0,5),p.rank%8,int(p.rank/3)%2,.7+.5*grown,Color(1.25,.78,1.05)))
        p.merge({"rank":i, "want":0., "pace":.25, "shroom":true})
        # What the mushrooms stand on: the white threads under the grass.
        var web := prop(shroom_spots[i]+Vector2(0,4),paint_web,true)
        web.merge({"rank":i, "want":0., "pace":.12, "web":2+i%5, "size":.75+.12*(i%5)})
    # Around the machines there is hardly any grass left to see.
    for i in 13:
        var at := HEART+Vector2.from_angle(i*TAU/13.)*Vector2(330.-(i%3)*90.,118.-(i%2)*34.)
        if not island(at) or square.kind_at(at).g > .4: continue
        var web := prop(at,paint_web,true)
        web.merge({"rank":i, "want":0., "pace":.2, "web":0, "size":1.15, "home":1+i%4})
    # On the trunks, as they grow all over Pelotas.
    var n := 0
    for t in square.trees:
        if t.kind == "palm": continue
        for k in 3:
            var p := prop(t.node.position+Vector2(0,1),paint_shelf)
            p.merge({"rank":n, "tree":t, "column":(n*3+k)%8, "want":0., "pace":.3, "shelf":Vector2([-7,8,-3][k],-26.-k*21.-(n%3)*5.)})
            n += 1
    for rack in RACKS:
        var flat_one: bool = rack[0] == CABLES
        var p := prop(rack[1],func(p):
            if p.column != CABLES: shade(p.node,40.,.25)
            stamp(p.node,"rack",Vector2(0,8),p.column,0,.96),flat_one)
        p.merge({"column":rack[0], "after":rack[2], "want":0., "pace":.7})

func island(at: Vector2) -> bool:
    return Geometry2D.is_point_in_polygon(at,PackedVector2Array(ISLE))

# Nobody walks through a machine.
func in_the_way(at: Vector2) -> bool:
    if kind != "migo" or not island(at): return false
    for p in props:
        if p.has("after") and p.want > 0. and p.column != CABLES and ((at-p.at)*Vector2(1,2.1)).length() < 34.: return true
    return false

func paint_web(p: Dictionary):
    var beat := .5+.5*sin(clock*1.7-p.at.distance_to(HEART)*.012)
    p.node.draw_set_transform(Vector2.ZERO,p.rank*1.3,Vector2(1,.62)*(.35+.65*p.show))
    stamp(p.node,"thread",Vector2(0,48.*p.size),[0,1,3,5,6,4,2,7][(p.rank*3)%8],0,p.size,Color(1.,.90+.10*beat,1.,.50+.30*beat))
    p.node.draw_set_transform(Vector2.ZERO)

func paint_shelf(p: Dictionary):
    p.node.draw_set_transform(p.shelf,0,Vector2(-1 if p.shelf.x < 0. else 1,1))
    stamp(p.node,"shelf",Vector2(0,10),p.column,0,.55+.35*p.show,Color(1.15,1.05,1.,p.tree.fade))
    p.node.draw_set_transform(Vector2.ZERO)

func pickle(fresh: bool):
    var now: Dictionary = omen.get("flight") if omen.get("flight") else {}
    if fresh: last = int(now.get("n",0))
    elif int(now.get("n",0)) != last:
        last = int(now.n)
        send_one(now)
    for key in omen.get("jars",[]):
        var id: String = square.link.IDS[key]
        if not jars.has(id): bottle(id)
    var grow := int(omen.get("grow",deep))
    for p in props:
        var on := over() != "calm"
        if p.has("shroom"): p.want = float(p.rank < 5+grow*6 and on)
        elif p.has("shelf"): p.want = float(p.rank%12 < 2+grow and on)
        elif p.has("home"): p.want = float(deep >= p.home and on)
        elif p.has("web"): p.want = float(p.rank < 2+grow*7 and grow > 0 and on)
        elif p.has("after"): p.want = float(deep >= p.after and on)
    if omen.get("smitten"): square.bank.moods["hensen"] = 1
    else: square.bank.moods["hensen"] = 0
    join()
    if over() == "calm":
        for id in jars: jars[id].queue_free()
        jars = {}
    square.settled = false

# From every jar to the island, over the bridges.
func join():
    threads = []
    if over() != "calm":
        for id in jars: threads.append(soften(square.link.way(square.people[id],HEART+Vector2(-190,20))))
    flat.queue_redraw()

# A thread grows; it does not turn corners.
func soften(way: Array) -> Array:
    for turn in 3:
        var out := [way[0]]
        for i in range(1,way.size()-1): out.append((way[i-1]+way[i]*2.+way[i+1])/4.)
        out.append(way[-1])
        way = out
    return way

func bottle(id: String):
    var node := Node2D.new()
    node.material = square.bank_mat
    node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    node.draw.connect(paint_jar.bind(node,id))
    square.actors[id].add_child(node)
    square.actors[id].queue_redraw()
    jars[id] = node

func paint_jar(node: Node2D, id: String):
    if not square.bank.walkers.has("jarra"): return
    var w: Dictionary = square.bank.walkers.jarra
    var r: Dictionary = square.bank.residents[id]
    var row := 1
    var frame := int(clock*4.)%8
    var talks: bool = square.dialogue and square.speaker == id
    if r.moving and not talks:
        row = 0 if r.heading == 0 else 1 if r.heading > 0 else 2
        frame = int(r.phase*8.)%8
    shade(node,28.)
    var hop_up: float = absf(sin(clock*7.))*3. if talks else 0.
    # The sheet looks to the left.
    node.draw_set_transform(Vector2(0,-hop_up),0,Vector2(-1. if row == 0 and not r.left else 1.,1.))
    square.bank.stamp(node,w,frame,row)
    node.draw_set_transform(Vector2.ZERO)
    # A label, as on any preserve.
    var name_: String = square.link.name_of(id)
    var wide := name_.length()*5.+8.
    node.draw_rect(Rect2(-wide*.5,-37-hop_up,wide,12),Color("#efe3c2"))
    node.draw_string(square.font,Vector2(-wide*.5,-28-hop_up),name_,HORIZONTAL_ALIGNMENT_CENTER,wide,8,Color("#3a2a1c"))

# --- The Mi-Go. One comes down, takes somebody by the shoulders and leaves the picture; it comes back with a jar.
func send_one(order: Dictionary):
    var who: String = square.link.HERO if order.who == "me" else square.link.IDS.get(order.who,order.who)
    var back: bool = order.get("back",false)
    if back:
        # Not on the ground until it is set down.
        held[who] = {"lift":Vector2.ZERO, "hidden":true}
        launch({"mode":"back", "who":who})
    elif who == square.link.HERO: launch({"mode":"look", "who":who})
    elif square.in_view(spot_of(who)) and Rect2(square.camera.position-square.view*.5,square.view).grow(60).has_point(spot_of(who)):
        held[who] = {"lift":Vector2.ZERO, "hidden":false}
        square.link.walking.erase(who)
        if square.bank.residents.has(who): square.bank.residents[who].moving = false
        launch({"mode":"take", "who":who})
    # Somewhere else: they go by overhead, with whoever it is.
    else:
        held[who] = {"lift":Vector2.ZERO, "hidden":false}
        cross(who,true)
    if square.link.host: square.link.host.event("migo")

func spot_of(who: String) -> Vector2:
    if who == square.link.HERO: return square.hero
    return square.people[who] if square.people.has(who) else square.bank.walkers[who].at

func launch(more: Dictionary) -> Dictionary:
    var f := {"time":0., "node":Node2D.new(), "side":-1. if randf() < .5 else 1., "at":Vector2.ZERO, "high":0., "jar":false, "left":false, "who":"", "size":1.12}
    f.merge(more,true)
    f.node.material = square.strange.mat
    f.node.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    f.node.z_index = 6
    f.node.draw.connect(paint_flyer.bind(f))
    square.depth.add_child(f.node)
    flyers.append(f)
    return f

# From one side of the picture to the other.
func cross(who := "", late := false):
    var f := launch({"mode":"cross", "who":who, "jar":who == "" and randf() < .6, "size":randf_range(.8,1.05) if who == "" else 1.12})
    f.wide = square.view.x*.5+230.
    f.line = randf_range(-.30,.02) if who == "" else -.12
    f.span = randf_range(4.2,6.5) if who == "" else 3.6
    f.time = 0. if not late else -.3

func let_go(id: String):
    held.erase(id)
    square.actors[id].z_index = 0

func swarm(delta: float):
    for id in jars: if square.in_view(square.people[id]): jars[id].queue_redraw()
    if threads: flat.queue_redraw()
    # Some go about their business, and more of them at the end.
    if omen.get("haunted") and over() == "":
        idle = minf(idle,1.2 if omen.get("swarm") else idle)-delta
        if idle <= 0. and flyers.size() < (6 if omen.get("swarm") else 2):
            cross()
            idle = randf_range(.7,1.6) if omen.get("swarm") else randf_range(9.,18.)
    for f in flyers.duplicate():
        f.time += delta
        fly(f)
        f.node.queue_redraw()
        if f.time > (f.span if f.mode == "cross" else GONE+(1. if f.mode == "look" else 0.)):
            if f.mode != "back" and held.has(f.who):
                let_go(f.who)
                square.actors[f.who].modulate.a = 0.
                if square.bank.walkers.has(f.who): square.bank.walkers[f.who].shown = 0.
            f.node.queue_free()
            flyers.erase(f)
    court(delta)
    for h in hearts:
        h.time += delta
        h.at += Vector2(sin(h.time*4.+h.sway)*10.,-26.)*delta
    hearts = hearts.filter(func(h): return h.time < 1.7)
    var there := island(square.hero) and deep > 0
    if there != on_isle: tell_isle(there)

func tell_isle(there: bool):
    on_isle = there
    if square.link.host: square.link.host.event("isle:"+str(int(there)))

func fly(f: Dictionary):
    var t: float = f.time
    if f.mode == "cross":
        var k: float = t/f.span
        f.left = f.side < 0.
        f.at = square.camera.position+Vector2(f.side*lerpf(-f.wide,f.wide,k),square.view.y*(f.line+.05*sin(k*7.))+150.)
        f.high = 170.+9.*sin(t*5.)
        if f.who: held[f.who].lift = f.at+Vector2(0,-f.high+78.)-spot_of(f.who)
    else:
        var hold := HOLD+(1. if f.mode == "look" else 0.)
        var end := hold+GONE-HOLD
        var ground := spot_of(f.who)
        var down := 1.-smoothstep(0.,DOWN,t)
        var up := pow(clampf((t-hold)/(end-hold),0.,1.),1.9)
        var rise: float = up*(square.view.y*.5+420.)
        var beside: float = f.side*(66. if f.mode == "look" else 0.)
        f.at = ground+Vector2(beside+f.side*(360.*down-300.*up),3)
        f.high = (66. if f.mode == "take" else 30.)+(square.view.y*.5+260.)*down+rise+4.*sin(clock*9.)*float(f.mode != "take" or t < DOWN)
        f.left = f.side > 0. if up == 0. else f.side < 0.
        if f.mode == "look": f.left = f.side > 0.
        if f.mode == "take" and t > hold: held[f.who].lift = Vector2(f.side*-300.*up,-rise)
        if f.mode == "back":
            f.jar = t < DOWN+.35
            if not f.jar and held.has(f.who): let_go(f.who)
    f.node.position = f.at.round()

func paint_flyer(f: Dictionary):
    var wide: float = 26.*clampf(1.-f.high/700.,.25,1.)
    f.node.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
    f.node.draw_circle(Vector2.ZERO,wide,Color(0,0,0,.30*clampf(1.-f.high/600.,.35,1.)))
    f.node.draw_set_transform(Vector2(0,-f.high),0,Vector2(-1. if f.left else 1.,1.))
    stamp(f.node,"migo",Vector2.ZERO,int(clock*15.+f.side)%8,0 if f.jar else 1,f.size)
    f.node.draw_set_transform(Vector2.ZERO)

# Whoever is in their claws goes where they go (square.gd sync_actors, after everybody has a place).
func lift():
    for id in held:
        var body: Node2D = square.actors[id]
        body.visible = not held[id].hidden
        body.modulate.a = float(not held[id].hidden)
        body.z_index = 5 if held[id].lift != Vector2.ZERO else 0
        body.position = (body.position+held[id].lift).round()

# --- Hensen Juan, in his pink jar, behind Lu wherever she goes; when she stops, he has flowers.
func court(delta: float):
    if not square.bank.walkers.has("rosa"): return
    var w: Dictionary = square.bank.walkers.rosa
    var dear: String = omen.get("dear","")
    w.led = dear != "" and w.here
    if not w.led: return
    var at: Vector2 = square.hero if dear == "me" else square.people["Lu"]
    suit.still = 0. if at.distance_to(suit.at) > .3 else suit.still+delta
    suit.at = at
    if held.has("rosa"): return
    var talks: bool = square.link.partner == "rosa"
    if talks: at = square.hero
    var gap: float = ((at-w.at)*Vector2(1,1.3)).length()
    if gap > 1500. or gap < 24.:
        for side in [Vector2(64,6),Vector2(-64,6),Vector2(0,46)]:
            if square.open_at(at+side):
                w.at = at+side
                break
    var near: float = CLOSE*(1.25 if not w.moving else 1.)
    if gap <= near:
        w.moving = false
        w.speed = 0.
        w.phase = 0.
    else:
        suit.think -= delta
        if suit.think <= 0. or w.route.size() < 2 or w.way < 0:
            suit.think = .35
            w.merge({"route":square.link.way(w.at,at),"next":1,"way":1,"rest":0.,"loop":false},true)
        w.pace = clampf(40.+gap*.62,60.,190.)
        square.bank.move(w,delta,Vector2.INF,false)
    # Without the flowers while he is on his way.
    square.bank.moods["rosa"] = int(not w.moving and suit.still > .8)
    suit.beat = suit.get("beat",0.)-delta
    if suit.beat <= 0. and gap < 260. and w.shown > .5:
        suit.beat = randf_range(.35,.8)
        hearts.append({"at":w.at+Vector2(randf_range(-20,20),-88), "time":0., "sway":randf()*TAU, "size":[1.,1.5,2.].pick_random()})

const HEART_ROWS = ["0110110","1111111","1111111","0111110","0011100","0001000"]
func paint_heart(h: Dictionary):
    var fade: float = smoothstep(0.,.2,h.time)*(1.-smoothstep(1.1,1.7,h.time))
    for y in 6: for x in 7:
        if HEART_ROWS[y][x] == "1": veil_top.draw_rect(Rect2(h.at+Vector2(x-3.5,y)*h.size,Vector2.ONE*h.size),Color(1.,.28 if x+y > 2 else .75,.42 if x+y > 2 else .82,fade))

# What joins them, just under the grass.
func paint_threads():
    for way in threads:
        for i in way.size()-1:
            if not square.in_view(way[i]): continue
            var beat := .42+.36*sin(clock*3.-i*.55)
            var a: Vector2 = way[i]+Vector2(0,5.*sin(i*1.7))
            var b: Vector2 = way[i+1]+Vector2(0,5.*sin((i+1)*1.7))
            flat.draw_line(a,b,Color(.96,.90,.84,beat),2.)
            if i%2 == 0: flat.draw_line(a,a+Vector2(16,8).rotated(i*2.4),Color(.96,.88,.90,beat*.8),1.)
            if i%5 == 0: flat.draw_line(a,a+Vector2(-26,10).rotated(i*1.9),Color(.96,.88,.90,beat*.7),1.)

# --- Lights, added over everything.
func _draw():
    var halo: Texture2D = square.halo
    for p in props:
        if not p.node.visible: continue
        if p.has("glow"): draw_texture_rect(halo,Rect2(p.at+p.glow-Vector2(120,90),Vector2(240,190)),false,Color(1.,.66,.28,(.40+.05*sin(clock*7.))*p.show))
        elif p.has("shroom"): draw_texture_rect(halo,Rect2(p.at-Vector2(46,46),Vector2(92,74)),false,Color(1.,.35,.75,(.16+.10*sin(clock*1.2+p.rank))*p.show))
        elif p.has("after"):
            # Green phosphorus, brighter the darker it is around.
            var dim: float = square.sectors.darkness(p.at)
            var warm := Color(.62,.45,1.) if p.column == 11 else Color(.20,1.,.48)
            var wide := 1. if p.column in [3,4,6,7,8,11] else .6
            if p.column not in [5,9,CABLES]: draw_texture_rect(halo,Rect2(p.at-Vector2(110,150)*wide,Vector2(220,220)*wide),false,Color(warm,(.26+.50*dim+.05*sin(clock*11.+p.column))*p.show))
            # The screens themselves, which the darkness does not reach.
            if dim > .05 and p.column not in [5,9]: stamp(self,"rack",p.at+Vector2(0,8),p.column,0,.96,Color(warm.lerp(Color.WHITE,.25),(.55+.06*sin(clock*17.+p.column*2.))*dim*p.show))
        elif p.has("leap") and p.leap < 0. and square.sectors.darkness(p.at) > .5:
            # The eyes go with the way it faces.
            var turned := -1. if (p.way.x < 0. if p.way.x else square.hero.x < p.at.x) else 1.
            for eye in [-3.,6.]: draw_texture_rect(halo,Rect2(p.at+Vector2(eye*p.size*turned-6.,-26.*p.size-6.),Vector2(12,12)),false,Color(1.,.85,.3,.8*p.show))
        elif p.has("column") and kind == "yellow": draw_texture_rect(halo,Rect2(p.at-Vector2(60,44),Vector2(120,88)),false,Color(1.,.80,.12,(.22+.10*sin(clock*1.3+p.rank*2.))*p.show))
    if kind == "migo":
        # And the flowers of the threads, faintly, so that the way to the island shows at night.
        for p in props: if p.has("web") and p.node.visible and square.sectors.darkness(p.at) > .3: draw_texture_rect(halo,Rect2(p.at-Vector2(60,34),Vector2(120,68)),false,Color(.80,.85,.70,.16*p.show))
        for id in jars: if square.actors[id].visible: glow(square.actors[id].position,Color(.20,1.,.42),square.actors[id].modulate.a)
        var rosa: Dictionary = square.bank.walkers.get("rosa",{})
        if rosa and rosa.shown > 0. and square.actors["rosa"].visible: glow(square.actors["rosa"].position,Color(1.,.25,.55),rosa.shown)
        for f in flyers: if f.jar: glow(f.at-Vector2(0,f.high-26.),Color(.20,1.,.42),1.)
    if burning() > 0.:
        var beat := .92+.08*sin(clock*2.3)*sin(clock*1.1)
        var at: Vector2 = square.bank.walkers.carmen.at-Vector2(0,48)
        for ring in [[Vector2(360,320),Color(1.,.10,.06,.46)],[Vector2(150,210),Color(1.,.66,.20,.24)]]:
            draw_texture_rect(halo,Rect2(at-ring[0]*beat*.5,ring[0]*beat),false,Color(ring[1],ring[1].a*burning()*beat))
    for e in embers: draw_rect(Rect2((e.at/2.).floor()*2.,Vector2(e.size,e.size)),Color(1.,.82,.36,sin(PI*e.age/e.long)))
    snake.light(self)
    if king.here():
        var much: float = king.strength()*(.9+.1*sin(clock*2.))
        for r in [1.,.55]: draw_texture_rect(halo,Rect2(king.position-Vector2(150,220)*r-Vector2(0,60)*(1.-r),Vector2(300,300)*r),false,Color(1.,.74,.10,.30*much))

func glow(at: Vector2, tint: Color, much: float):
    draw_texture_rect(square.halo,Rect2(at-Vector2(80,122),Vector2(160,160)),false,Color(tint,(.34+.06*sin(clock*3.+at.x))*much))

# What the King leaves of a light at this place; the same as in night.gdshaderinc.
func left(at: Vector2) -> float:
    var c: Vector3 = square.crown
    if square.dim > 0.: return 1.-square.dim
    if c.z <= 0.: return 1.
    var d := (at-Vector2(c.x,c.y))/Vector2(400,270)
    return 1.-.90*c.z*exp(-d.length_squared()*1.4)

func paint_veil():
    var dark := smoothstep(0.,1.6,ended)
    var all := Rect2(-square.view*.5-Vector2(40,40),square.view+Vector2(80,80))
    veil.draw_rect(all,Color(.004,.003,.006,.96*dark))
    if over() == "king":
        # He gives light, and everything around him loses what it had.
        var come := smoothstep(1.2,4.4,ended)
        var tall: float = square.view.y*.0052*(.72+.28*come)
        var foot := Vector2(0,square.view.y*.36)
        var beat := .8+.2*sin(clock*2.)
        for r in [1.9,1.3,.8]:
            var span: Vector2 = Vector2(1.,1.15)*square.view.y*r*.62
            veil.draw_texture_rect(square.halo,Rect2(foot-Vector2(0,square.view.y*.36)-span*.5,span),false,Color(1.,.76,.10,.34*come*beat))
        stamp(veil,"final",foot,int(clock*3.)%8,0,tall,Color(1.25,1.12,.72,come))
        return
    # The machines, one screen after another, and what the last one says.
    var font: Font = square.font
    var lines := clampi(int((ended-1.4)*5.),0,16)
    for i in 16:
        if i >= lines: break
        var at: Vector2 = Vector2((i%4-1.5)*square.view.x*.22,(i/4-1.6)*square.view.y*.21)
        stamp(veil,"rack",at+Vector2(0,60),4,0,1.1,Color(1,1,1,.55+.2*sin(clock*13.+i*2.)))
    if ended > 4.8:
        var said: String = "> "+square.link.name_of(square.link.HERO)+("_" if fmod(clock,1.) < .5 else " ")
        veil.draw_rect(Rect2(-260,-46,520,92),Color(0,.03,.01,.94))
        veil.draw_string(font,Vector2(-240,12),said.left(maxi(2,int((ended-4.8)*9.))),HORIZONTAL_ALIGNMENT_LEFT,480,34,Color("#5dff9b"))
