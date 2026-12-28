extends RefCounted

# Antônio, the sculptor, on the walk (src/stroll.js in the game). Whoever stands still for a while
# before a monument sees him appear beside it, point at it and say whose work it is. Once for each
# monument: the game keeps count and sends the lines that are still to be said.
const Places = preload("res://places.gd")
const WHO = "Antônio"
# Name on the map, and how far its foot reaches from its middle.
const WORKS = {
    "fonte": ["Fonte das Nereidas",210.], "coronel": ["Coronel Pedro Osório",120.], "maes": ["Monumento às Mães",45.],
    "yolanda": ["Yolanda Pereira",98.], "simoes": ["Simões Lopes Neto",55.], "amarante": ["Dr. Francisco Amarante",50.],
    "jogos": ["Jogos Intermunicipais",35.], "urbano": ["Dr. Urbano Garcia",72.], "brusque": ["Dr. Brusque Filho",60.],
    "relogio": ["Relógio de Sol",66.], "almeida": ["Domingos José de Almeida",40.], "barcellos": ["Dr. Miguel Barcellos",55.],
}
const WAIT = 5. # seconds in one place
const LOOSE = 24. # a step to the side does not count
const REACH = 130. # from the foot of the monument
const AFAR = 270. # and from the closest path, where whoever walks by clicking has to stop
const STAY = 12. # seconds, then until he is left behind
const LEFT = 300. # nobody is listening any more
const FLAT = Vector2(1.,1.6)

var still := 0.
var last := Vector2.INF
var walked := false # nobody has stopped before having taken a step
var line := ""
var met := Vector2.ZERO # where the player was as he came

func reset():
    still = 0.
    last = Vector2.INF
    walked = false
    line = ""

func place(square: Node, id: String) -> Vector2:
    return square.to_map(Places.LANDMARKS[WORKS[id][0]])

# The monument he stands before, or none. From farther away only one that is still to be told.
func before(square: Node, at: Vector2, lines := {}) -> String:
    var best := ""
    var least := INF
    for id in WORKS:
        var gap: float = ((place(square,id)-at)*FLAT).length()-WORKS[id][1]
        if gap > REACH: gap = gap+1000. if lines.has(id) and gap < AFAR else INF
        if gap < least:
            least = gap
            best = id
    return best

func advance(square: Node, delta: float, lines, busy: bool):
    var w: Dictionary = square.bank.walkers[WHO]
    if w.here:
        w.age += delta
        if w.at.distance_to(square.hero) > LEFT: w.stay = minf(w.stay,0.)
    if lines == null: return
    if last == Vector2.INF: last = square.hero
    if square.hero.distance_to(last) > LOOSE:
        last = square.hero
        still = 0.
        walked = true
        return
    # He has said his piece, and the player has gone on to a work close by: he comes along.
    var along: bool = w.here and w.age > STAY and square.hero.distance_to(met) > 60.
    if busy or not walked or w.shown > 0. and not along:
        still = 0.
        return
    still += delta
    if still < WAIT: return
    still = 0.
    if square.colonel.on():
        lines = lines.duplicate()
        lines.erase("coronel") # his own ghost is there
    var id := before(square,square.hero,lines)
    if not lines.has(id): return
    if along:
        w.here = false
        still = WAIT-2. # and is there as soon as he has faded
        return
    var at := spot(square,id)
    if at == Vector2.INF: return
    for other in square.bank.walkers.values():
        if other.ghost and not other.tale and not other.guide: other.here = false # one ghost at a time
    line = lines[id]
    met = square.hero
    w.merge({"here":true, "at":at, "age":0., "stay":STAY, "left":place(square,id).x < at.x},true)
    square.link.host.event("guide:"+id)

# Beside the player and close to the work, in plain view.
func spot(square: Node, id: String) -> Vector2:
    var work := place(square,id)
    var best := Vector2.INF
    var least := INF
    for gap in [66.,80.,96.,112.]: for i in 24:
        var at: Vector2 = square.hero+Vector2(gap,0).rotated(i*TAU/24.)
        if not square.free_at(at) or at.distance_to(square.dog+Vector2(square.dog_offset,0)) < 40.: continue
        var away: Vector2 = at-square.hero
        var effort: float = ((work-at)*FLAT).length()*.5+gap*.3
        if absf(away.x) < 50.: effort += 160. # one in front of the other
        # Not behind the work, nor over it.
        if absf(at.x-work.x) < WORKS[id][1]+34. and at.y < work.y+WORKS[id][1]/FLAT.y+70.: effort += 260.
        if not square.open_at(at+Vector2(0,34)): effort += 60. # nor behind a hedge or a bench
        for lamp in square.lamps:
            var post: Vector2 = lamp.position-at
            if absf(post.x) < 30. and post.y > 0. and post.y < 150.: effort += 60.
        for t in square.trees:
            var trunk: Vector2 = t.node.position-at
            if absf(trunk.x) < 46. and trunk.y > 0. and trunk.y < 230.: effort += 90.
        if effort < least:
            least = effort
            best = at
    return best

# He looks at the work and points at it, then waits; when he talks he turns to the player.
static func pose(w: Dictionary, talking: bool, time: float, hero: Vector2) -> Array:
    if talking: return [8+[0,1,2,3,4,3,5,6,7,6][int(time*3.)%10], hero.x < w.at.x]
    var since: float = w.age-1.
    if since < 0.: return [0,w.left]
    if since < 6.: return [[1,2,3,4,5,4,5,4,5,4,5,6,7,6,7,3,2,1][mini(int(since*3.),17)],w.left]
    return [16+[0,0,0,1,1,0,0,2,2,0,3,0][int(time*1.5)%12],hero.x < w.at.x]
