extends RefCounted

# The character bank. Each one is a sheet in bank/ made by tools/bank.py, with rows of steps
# and gestures, plus a route in units of the plan. New characters only need an entry here.
const Stilts = preload("res://stilts.gd")
const DIR = "res://bank/"
# "guest" characters come and go (see visits below); a "seat" is a fixed place on the plan.
const CAST = {
    "Ramiro Milonga": {"sheet":"ramiro", "pace":70., "stride":76., "route":[
        Vector2(30,.1),Vector2(11,.1),Vector2(6.8,-6.6),Vector2(0,-8.6),Vector2(-6.8,-6.6),Vector2(-11,.1),Vector2(-22,.1)]},
    "Perna de Pau": {"sheet":"perna", "pace":78., "stride":92., "loop":true, "exit":[Vector2(0,-8.2),Vector2(0,-33)], "route":[
        Vector2(8.2,0),Vector2(5.8,5.8),Vector2(0,8.2),Vector2(-5.8,5.8),
        Vector2(-8.2,0),Vector2(-5.8,-5.8),Vector2(0,-8.2),Vector2(5.8,-5.8)]},
    "Atriz": {"sheet":"atriz", "pace":38., "stride":1., "ghost":true, "route":[
        Vector2(7,-35.2),Vector2(-7,-35.2)]},
    "Gaudério": {"sheet":"gauderio", "pace":62., "stride":92., "route":[
        Vector2(30.9,29.5),Vector2(11.7,11.2)]},
    "Herdeiro": {"sheet":"herdeiro", "pace":50., "stride":88., "route":[
        Vector2(-24,35),Vector2(24,35)]},
    "Doceira": {"sheet":"doceira", "pace":54., "stride":84., "route":[
        Vector2(-30.6,30.4),Vector2(-11.6,11.5)]},
    "Vigia": {"sheet":"vigia", "pace":46., "stride":90., "glow":Vector2(17,-46), "route":[
        Vector2(38.5,-26),Vector2(38.5,26)]},
    "Seu Menéndez": {"sheet":"menendez", "pace":58., "stride":88., "route":[
        Vector2(31,-30),Vector2(15,-15)]},
    "Mãe Noemia": {"sheet":"noemia", "pace":36., "stride":70., "route":[
        Vector2(-24,-20),Vector2(-12,-11.8)]},
    "Dr. Flávio": {"sheet":"flavio", "pace":74., "stride":92., "route":[
        Vector2(-24,20),Vector2(-12.8,12.6)]},
    "Dama da Vela": {"sheet":"dama", "pace":34., "stride":88., "ghost":true, "glow":Vector2(7,-66), "route":[
        Vector2(0,-12.5),Vector2(0,-32)]},
    # Those of the cases who also come for the walk (parade), under their own names. "walk": on no other night.
    "Seu Inácio": {"sheet":"tipografo", "pace":48., "stride":78., "walk":true, "route":[
        Vector2(31,-30),Vector2(15,-15)]},
    "Dona Eulália": {"sheet":"irma", "pace":36., "stride":70., "walk":true, "route":[
        Vector2(-24,-20),Vector2(-12,-11.8)]},
    "Dr. Fabrício": {"sheet":"bacharel", "pace":46., "stride":88., "walk":true, "route":[
        Vector2(-24,20),Vector2(-12.8,12.6)]},
    "Jade": {"sheet":"rimadora", "pace":66., "stride":88., "walk":true, "route":[
        Vector2(30.9,29.5),Vector2(11.7,11.2)]},
    "Acendedor de Lampiões": {"sheet":"acendedor", "pace":40., "stride":88., "ghost":true, "walk":true, "glow":Vector2(16,-112), "route":[
        Vector2(-38.5,-26),Vector2(-38.5,26)]},
    "Jornaleiro de 1931": {"sheet":"jornaleiro", "pace":60., "stride":90., "ghost":true, "walk":true, "route":[
        Vector2(-24,35),Vector2(24,35)]},
    "Prima-dona": {"sheet":"soprano", "pace":34., "stride":88., "ghost":true, "walk":true, "route":[
        Vector2(9,-35.2),Vector2(22,-35.2)]},
    "Poeta de 1888": {"sheet":"poeta", "pace":34., "stride":88., "ghost":true, "walk":true, "route":[
        Vector2(-22,.1),Vector2(-11,.1)]},
    "Barqueiro de 41": {"sheet":"barqueiro", "pace":40., "stride":88., "ghost":true, "walk":true, "glow":Vector2(22,-34), "route":[
        Vector2(31,-30),Vector2(15,-15)]},
    "Porta-estandarte": {"sheet":"vedete", "pace":44., "stride":88., "ghost":true, "walk":true, "route":[
        Vector2(30.9,29.5),Vector2(11.7,11.2)]},
    "Seu Ariosto": {"sheet":"banco", "seat":Vector2(-5.47,9.5)},
}
# Whoever comes for one case of the game, some of them passers-by of other nights. The game says who
# is there and in which cell (link.gd attend); "still" ones do not stroll, and their words come from the game.
const TALE = {
    "tipografo": {"sheet":"tipografo", "pace":48., "stride":78.},
    "catador": {"sheet":"catador", "pace":56., "stride":88.},
    "acendedor": {"sheet":"acendedor", "pace":0., "stride":88., "ghost":true, "still":true, "glow":Vector2(16,-112)},
    "jornaleiro": {"sheet":"jornaleiro", "pace":60., "stride":90., "ghost":true},
    "irma": {"sheet":"irma", "pace":36., "stride":70.},
    "bacharel": {"sheet":"bacharel", "pace":46., "stride":88.},
    "rimadora": {"sheet":"rimadora", "pace":66., "stride":88.},
    "momo": {"sheet":"momo", "pace":0., "stride":80., "still":true},
    "soprano": {"sheet":"soprano", "pace":0., "stride":88., "ghost":true, "still":true},
    "poeta": {"sheet":"poeta", "pace":0., "stride":88., "ghost":true, "still":true},
    "barqueiro": {"sheet":"barqueiro", "pace":0., "stride":88., "ghost":true, "still":true, "glow":Vector2(22,-34)},
    "vedete": {"sheet":"vedete", "pace":0., "stride":88., "ghost":true, "still":true},
    "doceira": {"sheet":"doceira", "pace":54., "stride":84.},
    "gauderio": {"sheet":"gauderio", "pace":62., "stride":92.},
    "herdeiro": {"sheet":"herdeiro", "pace":50., "stride":88.},
    "vigia": {"sheet":"vigia", "pace":46., "stride":90., "glow":Vector2(17,-46)},
    "ramiro": {"sheet":"ramiro", "pace":70., "stride":76.},
    "preto": {"sheet":"preto", "pace":40., "stride":90.},
    "preto2": {"sheet":"preto2", "pace":40., "stride":86.},
    # The people of the campaigns.
    "samman": {"sheet":"samman", "pace":50., "stride":66.},
    "sapo": {"sheet":"sapo", "pace":44., "stride":80.},
    "carmen": {"sheet":"carmen", "pace":48., "stride":82.},
    "emi": {"sheet":"emi", "pace":52., "stride":84.},
    "osiris": {"sheet":"osiris", "pace":58., "stride":70.},
    "hensen": {"sheet":"hensen", "pace":50., "stride":86.},
    "rosa": {"sheet":"rosa", "pace":66., "stride":60.},
    "notarial": {"sheet":"notarial", "pace":44., "stride":88.},
    "capanga": {"sheet":"capanga", "pace":62., "stride":90.},
    "estagiario": {"sheet":"estagiario", "pace":70., "stride":66., "size":.8}, # a small lad with a big head
    "menendez": {"sheet":"menendez", "pace":58., "stride":88.},
    "flavio": {"sheet":"flavio", "pace":74., "stride":92.},
    "gato": {"sheet":"gato", "pace":84., "stride":30., "still":true}, # cat.gd decides his poses; he only walks where he is sent
    "piloto": {"sheet":"piloto", "pace":70., "stride":88.}, # strange.gd decides his poses
    "jarra": {"sheet":"jarra", "pace":0., "stride":60.}, # drawn by scenes.gd in the place of the regulars
}
# Those of the walk with scenes of their own: they neither stroll nor take turns with the others (guide.gd, colonel.gd, ze.gd, miss.gd).
const Guide = preload("res://guide.gd")
const GUIDE = {"Antônio": {"sheet":"antonio", "ghost":true, "still":true},
    "Coronel": {"sheet":"coronel", "ghost":true, "still":true, "pace":58., "stride":88.},
    "Exu Tranca-Rua": {"sheet":"exu", "still":true, "drop":9., "shade":3},
    "Zé Pilintra": {"sheet":"ze", "still":true, "drop":2., "fade":.8, "veil":.84},
    "Miss Orlanda": {"sheet":"orlanda", "still":true, "drop":2., "fade":.8},
    "Lambe-Lambe": {"sheet":"lambe", "ghost":true, "still":true, "fade":1.4}}
const SITTER = "Seu Ariosto"
const REST = 2.5 # seconds at each end of a route
const NEAR = 100. # they stop when Cláudio comes this close

# Short out-and-back walks, relative to the original meeting points in screen pixels.
# The final number staggers the pauses, so the square never marches in unison.
const STROLLS = {
    "Lu": [Vector2(-85,-48), 74., 88., 2.1],
    "Dona Tereza": [Vector2(0,112), 48., 48., 4.8],
    "Guri": [Vector2(235,0), 102., 79., 1.3],
    "Leitor": [Vector2(0,-142), 58., 62., 5.7],
    "Seu Bento": [Vector2(0,-124), 76., 68., 3.2],
    "Fiscal": [Vector2(0,132), 85., 70., 2.6],
}
const GROUND = Vector2(1.,215./140.)
const LINGER = 9. # seconds until the next line, if Cláudio stays to listen
var walkers := {}
var near := "" # the performer he is with
var heard := {} # performer -> how many lines so far
var since := 0.
var residents := {}
var moods := {} # which set of gestures somebody is held to, and shows even in silence: 0 or 1
var voice := "" # whose words are being shown: nobody else gestures, and nobody stops to wait for his turn
var words := {} # what the passers-by say on a night of its own, from the game
# Visits: a few guests at a time, each for a while. The living come and go out of sight; ghosts
# simply appear. Nobody comes twice before all the others have come.
const STAY = Vector2(60,120)
const AWAY = Vector2(25,80)
var turns: Array = [] # who is still to come
var pause := 6.
var most := 2 # how many at once, drawn for each night
var company = null # who may come tonight, from the game; null: anybody
# The walk without a crime: four to seven at a time come in by different corners, cross the square by its
# paths, stop here and there and leave by another corner. Now and then a ghost, one at a time.
# Each way in: from the kerb to the round plaza, and the point of the ring around the fountain it meets.
const GATES = [
    [Vector2(38,.1),Vector2(30,.1),Vector2(11,.1)],
    [Vector2(33,32),Vector2(30.9,29.5),Vector2(11.7,11.2)],
    [Vector2(0,38),Vector2(0,33),Vector2(0,12.5)],
    [Vector2(-33,33),Vector2(-30.6,30.4),Vector2(-11.6,11.5)],
    [], # the Coronel stands in the middle of the west path
    [Vector2(-34,-29.5),Vector2(-30,-26),Vector2(-24,-20),Vector2(-12,-11.8)],
    [Vector2(0,-38),Vector2(0,-32),Vector2(0,-12.5)],
    [Vector2(33,-33),Vector2(31,-30),Vector2(15,-15)],
]
const RING = 8.3
const GROUP = Vector2i(4,7)
const HALT = Vector2(6,22) # seconds
const PATIENCE = 12. # seconds beside Cláudio, on top of LINGER, before they go on
const HAUNT = Vector2(50,140) # seconds between two ghosts
var free := false # whether tonight is the walk
var crowd := false # a night with more passers-by than the others
var coming: Array = [] # [who, gate, seconds left] of the group on its way
var spirits: Array = [] # which ghosts are still to come
var chill := 60.
var to_map: Callable
var hints: Array = [] # what the man on the bench has to say, from the game

func meet(people: Dictionary):
    for id in people:
        var path = STROLLS[id]
        residents[id] = walker([people[id],people[id]+path[0]],path[1],path[2],path[3])

func walker(route: Array, pace: float, stride: float, rest: float) -> Dictionary:
    return {"route":route, "next":1, "way":1, "at":route[0], "rest":rest, "phase":0.,
        "moving":false, "heading":0, "direction":Vector2.RIGHT, "left":false,
        "pace":pace, "stride":stride, "speed":0., "pause":rest+REST, "loop":false}

# Web exports can keep a smaller, pixel-identical WebP in place of a PNG.
# The walk's guests are in a separate pack, mounted only when it begins.
static func image_path(path: String) -> String:
    return path+(".webp" if FileAccess.file_exists(path+".webp") else ".png")

func setup(map: Callable):
    to_map = map
    for id in CAST.keys()+TALE.keys()+GUIDE.keys():
        var data: Dictionary = CAST.get(id,TALE.get(id,GUIDE.get(id,{})))
        var path: String = DIR+data.sheet
        var deferred := OS.has_feature("web") and GUIDE.has(id)
        if (not deferred and not FileAccess.file_exists(image_path(path))) or not FileAccess.file_exists(path+".json"):
            push_error("Missing character sheet "+path)
            continue
        var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(path+".json"))
        var route: Array = data.get("route",[data.get("seat",Vector2.ZERO)]).map(func(p): return to_map.call(p))
        var w := walker(route,data.get("pace",0.),data.get("stride",1.),0.)
        w.merge({"tex":null, "path":image_path(path), "cell":Vector2(meta.cell[0],meta.cell[1]), "rows":meta.rows, "names":["side","front","back","talk"],
            "scale":float(meta.get("scale",1))/data.get("size",1.), "seat":data.has("seat"), "glow":data.get("glow"),
            "ghost":data.get("ghost",false), "tale":TALE.has(id), "guide":GUIDE.has(id), "age":0., "pose":[], "drop":data.get("drop",0.), "shade":data.get("shade",0), "fade":data.get("fade",4.), "veil":data.get("veil",1.), "tilt":0., "sheet":data.sheet, "still":data.get("still",false), "errand":false, "loop":data.get("loop",false), "walk":data.get("walk",false),
            "round":route, "exit":data.get("exit",[]).map(func(p): return to_map.call(p)),
            "here":data.has("seat"), "shown":float(data.has("seat")), "stay":0.},true)
        walkers[id] = w

func present() -> Array:
    return walkers.keys().filter(func(id): return walkers[id].here)

# Another night: nobody has come yet.
func dusk():
    for w in walkers.values():
        if not w.seat: w.tex = null
        w.here = w.seat
        w.shown = float(w.seat)
        w.halts = {}
        if not w.seat and not w.tale and not w.guide: w.merge({"route":w["round"], "loop":CAST[walkers.find_key(w)].get("loop",false), "next":1, "way":1, "pause":REST},true)
    pause = randf_range(8.,25.)
    most = [1,2,2,3].pick_random()
    turns = []
    near = ""
    coming = []
    spirits = []
    chill = randf_range(HAUNT.x,HAUNT.y)
    if free or crowd: pause = 2.
    if crowd: most = 5

# Whether the same person is already here for the case: nobody is in two places.
func called(w: Dictionary) -> bool:
    return walkers.values().any(func(o): return o.tale and o.here and o.sheet == w.sheet)

# seen(at) tells whether a spot is in the picture.
func visits(delta: float, hero: Vector2, seen: Callable):
    if free:
        parade(delta,hero,seen)
        return
    var guests := 0
    for w in walkers.values():
        if w.seat: continue
        if not w.tale and w.here and called(w): w.here = false
        if w.tale:
            w.shown = move_toward(w.shown,float(w.here),delta*(.7 if w.ghost else 2.5))
            continue
        if w.here:
            guests += 1
            if crosses(w):
                patience(w,delta,hero)
                # From one side to the other, and gone there if nobody looks, else on to another corner.
                if w.way < 0:
                    if seen.call(w.at): cross(w,w.gate,onward(w.gate),false)
                    else: w.here = false
                w.shown = move_toward(w.shown,float(w.here),delta*4.)
                continue
            w.stay -= delta
            if w.exit and w.stay > 0. and not w.loop and w.at == w.exit[0]:
                w.merge({"route":w["round"], "loop":true, "next":(w["round"].find(w.at)+1)%w["round"].size(), "way":1, "rest":0.},true)
            # Gone when nobody looks; a ghost may also vanish before his eyes.
            if w.stay < 0. and (not seen.call(w.at) or w.ghost and w.at.distance_to(hero) > NEAR*1.5): w.here = false
            # He never gets out of sight on his round: he takes the way out.
            elif w.stay < 0. and w.exit and w.loop and w.at.distance_to(w.exit[0]) < 130.:
                w.merge({"route":[w.at]+w.exit, "loop":false, "next":1, "way":1},true)
        w.shown = move_toward(w.shown,float(w.here),delta*(.7 if w.ghost else 4.))
    pause -= delta
    if pause > 0. or guests >= most: return
    pause = randf_range(AWAY.x,AWAY.y)*(.25 if crowd else 1.)
    if turns.is_empty():
        turns = walkers.keys().filter(func(id): return not walkers[id].seat and not walkers[id].tale and not walkers[id].walk and not walkers[id].guide and (company == null or company.has(id)))
        turns.shuffle()
    for id in turns:
        if walkers[id].here or walkers[id].shown > 0. or called(walkers[id]): continue
        if come_in(walkers[id],hero,seen) if crosses(walkers[id]) else arrive(walkers[id],hero,seen):
            turns.erase(id)
            return

# How long somebody who crosses the square stays beside Cláudio.
func patience(w: Dictionary, delta: float, hero: Vector2):
    if w.at.distance_to(hero) > NEAR*2.: w.stay = PATIENCE
    elif w.at.distance_to(hero) < NEAR: w.stay -= delta

# With many about they cross the whole square instead of going up and down their own stretch. The ghosts and
# the man on stilts keep to their places.
func crosses(w: Dictionary) -> bool: return crowd and not w.ghost and w.exit.is_empty()

# Of a few ways across, the one that passes closest to Cláudio, from the last spot of it out of the picture.
func come_in(w: Dictionary, hero: Vector2, seen: Callable) -> bool:
    var best := {}
    for i in 5:
        var from: int = gates().pick_random()
        cross(w,from,onward(from),false)
        var spots := []
        for leg in w.route.size()-1: for k in 8: spots.append([w.route[leg].lerp(w.route[leg+1],k/8.),leg+1])
        var gaps := spots.map(func(one): return one[0].distance_to(hero))
        var least: float = gaps.min()
        var ahead := gaps.find(least)
        while ahead >= 0 and (gaps[ahead] < NEAR*2. or seen.call(spots[ahead][0])): ahead -= 1
        if ahead >= 0 and (not best or least < best.least): best = {"least":least,"route":w.route,"gate":w.gate,"at":spots[ahead][0],"next":spots[ahead][1]}
    if not best: return false
    w.merge({"here":true, "stay":PATIENCE, "route":best.route, "gate":best.gate, "at":best.at, "next":best.next},true)
    return true

# Who may cross the square on the walk.
func strollers() -> Array:
    return walkers.keys().filter(func(id): return not walkers[id].seat and not walkers[id].tale and not walkers[id].ghost and not walkers[id].guide)

func parade(delta: float, hero: Vector2, seen: Callable):
    var about := 0
    for w in walkers.values():
        if w.seat: continue
        if w.here and w.ghost:
            w.stay -= delta
            if w.stay < 0. and (not seen.call(w.at) or w.at.distance_to(hero) > NEAR*1.5): w.here = false
        elif w.here and not w.tale and not w.guide:
            about += 1
            patience(w,delta,hero)
            if w.way < 0:
                # At the other side: gone if nobody looks, else on to another corner.
                if not seen.call(w.at):
                    w.here = false
                    about -= 1
                else: cross(w,w.gate,onward(w.gate))
        w.shown = move_toward(w.shown,float(w.here),delta*(.7 if w.ghost else w.fade))
    for one in coming.duplicate():
        one[2] -= delta
        if one[2] > 0. or walkers[one[0]].shown > 0.: continue
        # Whoever would step out of thin air comes in by a corner that is out of the picture.
        if seen.call(corner(one[1])):
            var others := gates().filter(func(g): return not seen.call(corner(g)))
            if others.is_empty(): continue
            one[1] = others.pick_random()
        var w: Dictionary = walkers[one[0]]
        cross(w,one[1],onward(one[1]))
        w.merge({"here":true, "at":w.route[0], "stay":PATIENCE},true)
        coming.erase(one)
    pause -= delta
    if coming.is_empty() and about <= 1 and pause <= 0.:
        pause = randf_range(8.,20.)
        gather(randi_range(GROUP.x,GROUP.y)-about)
    chill -= delta
    if chill <= 0.:
        chill = randf_range(HAUNT.x,HAUNT.y)
        if walkers.values().any(func(w): return (w.ghost or w.guide) and w.shown > 0.): return
        if spirits.is_empty():
            spirits = walkers.keys().filter(func(id): return walkers[id].ghost and not walkers[id].tale and not walkers[id].guide)
            spirits.shuffle()
        for id in spirits:
            if not arrive(walkers[id],hero,seen): continue
            walkers[id].stay = randf_range(45.,80.)
            spirits.erase(id)
            break

# The next group. Nobody comes twice before all the others have come.
func gather(many: int):
    var ways := gates()
    ways.shuffle()
    for i in many:
        if turns.is_empty():
            turns = strollers()
            turns.shuffle()
        var free_now := turns.filter(func(id): return not walkers[id].here and not coming.any(func(c): return c[0] == id))
        if free_now.is_empty():
            turns = []
            free_now = strollers().filter(func(id): return not walkers[id].here and not coming.any(func(c): return c[0] == id))
        var id: String = free_now[0]
        turns.erase(id)
        coming.append([id,ways[i%ways.size()],i*randf_range(1.,4.)])

func gates() -> Array: return range(GATES.size()).filter(func(g): return not GATES[g].is_empty())
func corner(gate: int) -> Vector2: return to_map.call(GATES[gate][0])
# Somewhere across the square, not the corner next door.
func onward(gate: int) -> int:
    return gates().filter(func(g): return absi(posmod(g-gate+4,8)-4) >= 2).pick_random()

# From one corner to another by the paths and around the fountain, with a stop or two on the way.
func cross(w: Dictionary, from: int, to: int, stops := true):
    var lane := RING*randf_range(1.,1.18) # not all on the same line
    var points: Array = GATES[from].duplicate()
    var turn := posmod(to-from,8)
    var step := 1 if turn < 4 or turn == 4 and randf() < .5 else -1
    var at := from
    while true:
        points.append(Vector2.RIGHT.rotated(at*TAU/8.)*lane)
        if at == to: break
        at = posmod(at+step,8)
    var out: Array = GATES[to].duplicate()
    out.reverse()
    points.append_array(out)
    var halts := {}
    for i in randi_range(1,2) if stops else 0:
        var leg := randi_range(1,points.size()-3)
        points.insert(leg+1,points[leg].lerp(points[leg+1],randf_range(.25,.75)))
        # What was after the new point has moved on by one.
        var moved := {}
        for k in halts: moved[k+1 if k > leg else k] = halts[k]
        halts = moved
        halts[leg+1] = randf_range(HALT.x,HALT.y)
    w.merge({"route":points.map(func(p): return to_map.call(p)), "halts":halts, "gate":to, "next":1, "way":1, "loop":false,
        "rest":0., "pause":0., "speed":0., "moving":false},true)

# On a spot of the route out of the picture, often the closest one, so that they do meet.
func arrive(w: Dictionary, hero: Vector2, seen: Callable) -> bool:
    if w.exit: w.merge({"route":w["round"], "loop":true},true)
    var spots := []
    for i in w.route.size()-(0 if w.loop else 1):
        var to: int = (i+1)%w.route.size()
        for k in 8:
            var at: Vector2 = w.route[i].lerp(w.route[to],(k+.5)/8.)
            if at.distance_to(hero) > NEAR*2. and (w.ghost or not seen.call(at)): spots.append([at.distance_to(hero),at,i,to])
    if spots.is_empty() and w.exit and not seen.call(w.exit[-1]):
        # His whole round is in the picture: he comes in the way he will go.
        w.merge({"route":[w.exit[-1],w.exit[0]], "loop":false},true)
        spots = [[0.,w.exit[-1],0,1]]
    if spots.is_empty(): return false
    spots.sort_custom(func(a,b): return a[0] < b[0])
    var pick: Array = spots[0] if randf() < .6 else spots.pick_random()
    # On his way towards Cláudio when he can be.
    var onward: bool = w.loop or not w.exit.is_empty() or w.route[pick[3]].distance_to(hero) < w.route[pick[2]].distance_to(hero)
    w.merge({"here":true, "at":pick[1], "next":pick[3] if onward else pick[2], "way":1 if onward else -1,
        "rest":0., "speed":0., "moving":false, "stay":randf_range(STAY.x,STAY.y)},true)
    return true

func advance(delta: float, hero: Vector2, talking: String):
    for id in walkers:
        var w = walkers[id]
        if not w.here or w.seat or w.still or w.errand or w.get("led",false): continue
        # Whoever has stayed long enough takes his leave, even with company.
        move(w,delta,hero if w.stay > -LINGER else Vector2.INF,id == talking)
        if id == "Perna de Pau":
            # When approached, set the raised pole down without snapping to a
            # front-facing still. Keep both contact locations on the ground.
            w.load = move_toward(w.get("load",0.),float(w.moving),delta*6.)

func stroll(delta: float, hero: Vector2, talking: String, people: Dictionary):
    for id in people:
        var w = residents[id]
        move(w,delta,hero,id == talking)
        people[id] = w.at

func move(w: Dictionary, delta: float, hero: Vector2, talking: bool):
    w.moving = false
    if talking or w.at.distance_to(hero) < NEAR and (voice == "" or walkers.get(voice) == w):
        w.speed = 0.
        return
    if w.rest > 0.:
        w.rest -= delta
        return
    var to: Vector2 = (w.route[w.next]-w.at)*GROUND
    var distance := to.length()
    var halt: float = w.get("halts",{}).get(w.next,0.)
    var endpoint: bool = not w.loop and (w.next == 0 or w.next == w.route.size()-1)
    var accel: float = w.pace*4.
    var limit: float = minf(w.pace,sqrt(2.*accel*distance)) if endpoint or halt > 0. else w.pace
    w.speed = move_toward(w.speed,limit,delta*accel)
    var gone := minf(w.speed*delta,distance)
    if gone > 0.:
        w.direction = to.normalized()
        w.at += w.direction*gone/GROUND
        w.moving = true
        w.phase = fmod(w.phase+gone/w.stride,1.)
        w.heading = int(signf(to.y)) if absf(to.y) > absf(to.x)*1.35 else 0
        if w.heading == 0: w.left = to.x < 0
    if distance-gone < .01:
        w.at = w.route[w.next]
        if endpoint:
            w.way = -w.way
            w.rest = w.pause
            w.speed = 0.
            w.moving = false
        elif halt > 0.:
            w.rest = halt
            w.speed = 0.
            w.moving = false
        w.next = (w.next+w.way)%w.route.size()

# One line at a time, in order from a random first one, so that none repeats before all are heard.
# In a blackout every other line is about the dark. One in four is about the weather, or in the
# dark about the birds that sleep by the playground.
func listen(id: String, delta: float):
    since += delta
    if id == near and since < LINGER: return
    near = id
    since = 0.
    if id != "": heard[id] = heard.get(id,randi()%60)+1

func line(id: String, lines: Dictionary, dark: bool, sky := "") -> String:
    var n: int = heard.get(id,0)
    if id == SITTER and hints: return hints[n%hints.size()]
    if words.has(id): return words[id][n%words[id].size()]
    if dark and lines.get("dark",{}).has(id) and n%2 == 0: return lines.dark[id]
    var about: Dictionary = lines.get("sky",{}).get("birds" if dark else sky,{}) if sky else {}
    if about.has(id):
        if n%4 == 3: return about[id]
        n -= (n+1)/4
    var all = lines[id]
    if free: all = lines.get("walk",{}).get(id,all) # the walk has lines of its own
    return all[n%all.size()] if all is Array else all

func height(id: String) -> float:
    # The cat's cells have room for his tail.
    return walkers[id].cell.y/walkers[id].scale-(17. if id == "gato" else 6. if walkers[id].scale == 1. else 8.)

func paint(body: Node2D, id: String, talking: bool, time: float, hero: Vector2):
    var w = walkers[id]
    sheet(w)
    if id == "Perna de Pau" and not talking:
        Stilts.paint(body,w)
        return
    if w.has("act"):
        act(body,w,time)
        return
    var row := 3
    var frame := 0
    talking = talking or id == voice
    if w.guide and id != "Antônio":
        # Row, frame and whether turned round.
        if w.pose.is_empty(): return
        if not w.ghost and w.pose[0] >= w.shade:
            body.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
            for r in [30.,24.,16.]: body.draw_circle(Vector2.ZERO,r,Color(0,0,0,.28))
        var up := Vector2(0,-4.-2.*sin(time*1.6)) if w.ghost else Vector2(0,w.drop)
        body.draw_set_transform(up,w.tilt,Vector2(-1 if w.pose[2] else 1,1.))
        stamp(body,w,w.pose[1],w.pose[0])
        body.draw_set_transform(Vector2.ZERO)
        return
    if w.guide:
        var pose := Guide.pose(w,talking,time,hero)
        body.draw_set_transform(Vector2(0,-6.-2.4*sin(time*1.6)-.6*sin(time*3.2)),.033*sin(time*1.6-.5),Vector2(-1 if pose[1] else 1,1.))
        stamp(body,w,pose[0],3)
        body.draw_set_transform(Vector2.ZERO)
        return
    if w.seat:
        sit(body,w,time,talking,hero)
        return
    var flip: bool = w.scale == 1. and hero.x < w.at.x and not w.ghost and id != "Ramiro Milonga"
    var lift := 0.
    if talking and w.scale > 1.: frame = [0,2,2,3,3,1,4,4,5,5,0,6,6,7,7,1][int(time*2.6)%16]
    elif talking: frame = [0,1,2,2,3,0,4,4,5,5,0][int(time*3.2)%11]
    elif w.moving:
        row = 0 if w.heading == 0 else 1 if w.heading > 0 else 2
        frame = int(w.phase*w.rows[w.names[row]])%int(w.rows[w.names[row]])
        flip = row == 0 and w.left
    elif moods.get(id,0) == 1 or id == "rosa": frame = int(time*5.)%8
    # Some have more than one set of gestures, and go from one to the other.
    if row == 3 and moods.has(id): frame = frame%8+8*int(moods[id])
    elif row == 3 and talking and w.rows.talk > 8: frame += 8*(int(time*2.6/16.)%int(w.rows.talk/8))
    if w.ghost:
        lift = 6.+2.4*sin(time*1.6)+.6*sin(time*3.2)
    else:
        body.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
        for r in [24.,19.,13.]: body.draw_circle(Vector2.ZERO,r,Color(0,0,0,.28))
    var sway := .033*sin(time*1.6-.5) if w.ghost else 0.
    if not w.moving and not w.ghost: lift = .45*sin(time*2.8+float(id.hash()%7))
    body.draw_set_transform(Vector2(0,-lift),sway,Vector2(-1 if flip else 1,1.))
    stamp(body,w,frame,row)
    body.draw_set_transform(Vector2.ZERO)

# A pose decided elsewhere (intern.gd), with what he has let fall beside him.
func act(body: Node2D, w: Dictionary, time: float):
    body.draw_set_transform(Vector2.ZERO,0,Vector2(1,.24))
    for r in [24.,19.,13.]: body.draw_circle(Vector2.ZERO,r*w.act.get("shade",1.),Color(0,0,0,.28))
    var row: int = w.act.row
    var frame: int = w.act.frame
    var turned: float = w.act.side
    # On his way he has it in his arms, whatever he is saying.
    if w.moving and not w.act.get("own",false):
        row = 0 if w.heading == 0 else 1 if w.heading > 0 else 2
        frame = int(w.phase*w.rows[w.names[row]])%int(w.rows[w.names[row]])
        turned = -1. if w.left and (row == 0 or w.act.get("profile",false)) else 1.
    body.draw_set_transform(Vector2(0,(0. if w.moving else -.45*sin(time*2.8))-w.act.get("up",0.)),0,Vector2(turned,1.))
    stamp(body,w,frame,row)
    if w.act.box != null:
        body.draw_set_transform(Vector2(w.act.box.x,w.act.box.y))
        stamp(body,w,8,0)
    body.draw_set_transform(Vector2.ZERO)

# A sheet is only read when its owner first comes: most never do in one sitting.
# It is cut between two figures where it is wider than what many phones take.
func sheet(w: Dictionary) -> Array:
    w.used = Time.get_ticks_msec()
    if w.tex == null:
        var whole := Image.load_from_file(image_path(DIR+w.sheet))
        var wide := figures(w)*int(w.cell.x)
        w.bytes = whole.get_data_size()
        w.tex = []
        for x in range(0,whole.get_width(),wide):
            w.tex.append(ImageTexture.create_from_image(whole.get_region(Rect2i(x,0,mini(wide,whole.get_width()-x),whole.get_height()))))
    return w.tex

# Keep a small reserve for returning passers-by. Never evict a visible figure.
const RESERVE = 16 * 1024 * 1024
func trim():
    var idle := []
    var size := 0
    for w in walkers.values():
        if w.tex == null or w.seat or w.here or w.shown > 0.: continue
        idle.append(w)
        size += w.bytes
    if size <= RESERVE: return
    idle.sort_custom(func(a,b): return a.used < b.used)
    for w in idle:
        w.tex = null
        size -= w.bytes
        if size <= RESERVE: break

# How many figures of a row go in one picture.
func figures(w: Dictionary) -> int: return int(4096./w.cell.x)

func stamp(body: Node2D, w: Dictionary, frame: int, row: int):
    var size: Vector2 = w.cell/w.scale
    var many := figures(w)
    body.draw_texture_rect_region(sheet(w)[frame/many],Rect2(Vector2(-size.x*.5,-size.y),size),Rect2(Vector2(frame%many,row)*w.cell,w.cell))

# The man on the bench reads his paper, looks around, and puts it down to speak.
func sit(body: Node2D, w: Dictionary, time: float, speaking: bool, hero: Vector2):
    var frame: int = [1,1,1,1,1,2,1,1,1,3,3,0][int(time/3.)%12]
    if speaking: frame = [2,4,4,5,5,4,6,6,7,7][int(minf(since,LINGER)*1.6)%10] if since < 6.5 else 2
    elif w.at.distance_to(hero) < NEAR*2.4: frame = 2
    body.draw_set_transform(Vector2(0,-2),0,Vector2(1,.3))
    body.draw_circle(Vector2.ZERO,22.,Color(0,0,0,.25))
    body.draw_set_transform(Vector2.ZERO)
    stamp(body,w,frame,0)
