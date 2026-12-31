extends RefCounted

# The square inside the game's page. The game (src/godot-square.js there) keeps its grid, rules
# and clock; this side asks it once per frame what to draw and tells it which cell Cláudio enters.
# The host answers frame(), state(), step(x,y) and click(x,y); check.gd uses a stand-in.
const IDS = {"bento":"Seu Bento", "fiscal":"Fiscal", "tereza":"Dona Tereza", "guri":"Guri",
    "leitor":"Leitor", "lu":"Lu"}
const GHOSTS = {"atriz":"Atriz", "dama":"Dama da Vela", "antonio":"Antônio", "coronel":"Coronel", "orlanda":"Miss Orlanda"}
const VISITORS = {"menendez":"Seu Menéndez", "noemia":"Mãe Noemia", "flavio":"Dr. Flávio"} # who stops to talk
const PASSERS = {"herdeiro":"Herdeiro", "doceira":"Doceira", "vigia":"Vigia"} # and who does so only on the walk
const TO_HER = [["O senhor","A senhora"],["o senhor","a senhora"],[", sir",", ma'am"],["meu filho","minha filha"],["my son","my daughter"],["Meu filho","Minha filha"],["My son","My daughter"]]
const HERO = "Cláudio"
const TILE = 32
const FAR = 620. # a jump this long is a new game or a scene change, not a walk
# The men in black are where they are said to be: they only walk for as long as they are being watched.
const SLIPS = ["preto","preto2","piloto"]
const HASTE = 1.5 # of their usual pace, when the lights go out and they move
const RUN = 1.7 # Lu has a run of her own
const FLIGHT = 250. # the pace of whoever has seen the statuette (src/dream.js), and for how many seconds at most
const FLIES = 7.
const BRISK = 92. # and never goes faster than this about the square, however long the way around a hedge is
const STROLL = 2.1 # seconds per cell when Lu walks about (src/game.js luStroll in the game)
const NOWHERE = Vector2(-9000,-9000)
const ZOOMS = [.8,1.,1.25,1.6]

var host = null
var paths := AStarGrid2D.new()
var state := {}
var revision := -1
var waiting := false
var mounted := {}
var told := Vector2i(-1,-1) # where the game has Cláudio
var here := Vector2i(-1,-1) # the cell he was last reported in
var follow: Array = [] # way to where the game has moved him
var stuck := 0.
var homes := {} # resident -> cell of the game
var walking := {} # residents on their way to a new cell
var zoom := 0.
var side := 0. # share of the view that a conversation covers at the right, as a column
var panel := false # a conversation is open in the game's page
var calm := 0. # seconds without anybody moving
var hurried := true # what the page was last told about the pace
var atlas := false # and so is the map
var partner := "" # who is in conversation with Cláudio
var visits := {} # resident who came to his side to talk -> the cell he left
var lead := "claudio" # who the player is; with "lu", Lu and Cláudio change places
var young := false # Miss Orlanda has no title yet
var haunted := "" # the ghost he is next to, as last told
var visitor := "" # and the passer-by he may talk to
var watched := false # the window of the hotel has him, as last told
var fleeing := {} # regulars who run off for good -> seconds since they set out, -1 before
var attending := {} # who came for a tale -> the cell the game has them in
var lying := "[]" # what lies on the ground, as last told
var guide := preload("res://guide.gd").new()
var covered := false # a menu or the title screen lies over the square

func connect_page():
    if not OS.has_feature("web"): return
    var page = JavaScriptBridge.get_interface("parent")
    if page and page.PracaHost: host = page.PracaHost

func on() -> bool:
    return host != null

func setup(square: Node):
    paths.region = Rect2i(Vector2i.ZERO,Vector2i(square.extent)/TILE)
    paths.cell_size = Vector2(TILE,TILE)
    paths.offset = paths.cell_size*.5
    paths.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_ONLY_IF_NO_OBSTACLES
    paths.update()
    var closed := Image.load_from_file(PLAN) if FileAccess.file_exists(PLAN) else survey(square,paths.region.size)
    for y in paths.region.size.y: for x in paths.region.size.x:
        if closed.get_pixel(x,y).r > .5: paths.set_point_solid(Vector2i(x,y))

# Where nobody can stand, a dot for each tile. The export brings it ready (tools/bake.gd).
const PLAN = "res://world/paths.png"
static func survey(square, size: Vector2i) -> Image:
    var closed := Image.create_empty(size.x,size.y,false,Image.FORMAT_L8)
    for y in size.y: for x in size.x:
        var p := Vector2(x+.5,y+.5)*TILE
        for d in [Vector2.ZERO,Vector2(-12,0),Vector2(12,0),Vector2(0,-10),Vector2(0,10)]:
            if not square.open_at(p+d):
                closed.set_pixel(x,y,Color.WHITE)
                break
    return closed

# The game's grid laid over the square: the reverse of sectors.cell().
func middle(square: Node, cell: Vector2i) -> Vector2:
    return square.to_map(Vector2(cell.x*2.-33.,(cell.y-3.)*3.6-36.))

# Half way to what he is watching, as far as the picture still holds him with some room around.
func leaning(square: Node) -> Vector2:
    var bait = state.get("bait")
    if not bait: return Vector2.ZERO
    var room: Vector2 = (square.view*.5-Vector2(90,150)).max(Vector2.ZERO)
    return ((middle(square,Vector2i(int(bait.x),int(bait.y)))-square.hero)*.5).clamp(-room,room)

func cell_at(square: Node, at: Vector2) -> Vector2i:
    return Vector2i(square.sectors.cell(at).round())

# Not every regular comes every night: out of the way, unseen, and nowhere to click or bump into.
func stay_away(square: Node, id: String):
    if not homes.has(id) and square.people[id] == NOWHERE: return
    homes.erase(id)
    visits.erase(id)
    put(square,id,NOWHERE)
    square.actors[id].modulate.a = 0.
    square.actors[id].visible = false

# The closest free spot to the middle of a cell, for one person.
func spot(square: Node, cell: Vector2i, id := "") -> Vector2:
    var p := middle(square,cell)
    var self_at = square.people.get(id)
    if id: square.people.erase(id)
    var best := p
    for r in range(0,400,8):
        var found := false
        for i in 16:
            var q := p+Vector2(r,0).rotated(i*TAU/16)
            if square.free_at(q) and (not id or q.distance_to(square.hero) > 56.):
                best = q
                found = true
                break
        if found: break
    if id: square.people[id] = self_at
    return best

func tile(at: Vector2) -> Vector2i:
    var c := Vector2i((at/TILE).floor()).clamp(Vector2i.ZERO,paths.region.size-Vector2i.ONE)
    for r in 6:
        for y in range(-r,r+1): for x in range(-r,r+1):
            var q := c+Vector2i(x,y)
            if maxi(absi(x),absi(y)) == r and paths.is_in_boundsv(q) and not paths.is_point_solid(q): return q
    return c

func way(from: Vector2, to: Vector2) -> Array:
    var points := Array(paths.get_point_path(tile(from),tile(to)))
    if points.size() < 2: return [from,to]
    points[0] = from
    points[-1] = to
    return points

func put(square: Node, id: String, at: Vector2):
    square.people[id] = at
    square.bank.residents[id].at = at
    square.bank.residents[id].moving = false
    walking.erase(id)

func place_hero(square: Node, at: Vector2):
    square.hero = at
    square.dog = at
    square.dog_offset = 0.
    square.trail.clear()
    square.trail.append(at)
    follow = []

# --- A conversation happens side by side. The game only asks for neighbouring cells, which may be
# far apart here, so whoever talks to Cláudio walks up to him and goes back when he leaves.
const ASIDE = [58.,68.,80.] # between the two, on either side
const LEFT_BEHIND = 200.
const DETOUR = 500.

func beside(square: Node, id: String) -> Vector2:
    var from: Vector2 = square.people[id]
    var him: Vector2 = square.hero if follow.is_empty() else follow[-1]
    var best := Vector2.INF
    var least := INF
    square.people.erase(id)
    for side in [-1,1]: for gap in ASIDE: for dy in [0.,8.,-8.,18.,-18.]:
        var at := him+Vector2(side*gap,dy)
        if not square.free_at(at) or not square.open_at(him.lerp(at,.5)): continue
        var effort: float = ground(square,way(from,at))+absf(dy)*2.+(gap-ASIDE[0])*1.5
        if at.distance_to(square.dog+Vector2(square.dog_offset,0)) < 44.: effort += 45.
        for t in square.trees: # not behind a trunk
            var trunk: Vector2 = t.node.position-at
            if absf(trunk.x) < 46. and trunk.y > 0. and trunk.y < 230.: effort += 90.
        if effort < least:
            least = effort
            best = at
    square.people[id] = from
    return best

# Length of a way before the camera's vertical compression.
func ground(square: Node, route: Array) -> float:
    var sum := 0.
    for i in route.size()-1: sum += ((route[i+1]-route[i])*square.bank.GROUND).length()
    return sum

func send(square: Node, id: String, goal: Vector2, haste: float):
    var w: Dictionary = square.bank.residents[id]
    var stroll: Array = square.bank.STROLLS[id]
    var running: bool = id == "Lu" and haste >= RUN
    w.merge({"route":way(square.people[id],goal),"at":square.people[id],"next":1,"way":1,
        "rest":0.,"speed":0.,"pace":stroll[1]*haste,"run":running,"stride":square.step_length(id,running)},true)
    walking[id] = true

# --- Where the game keeps the companion at the player's side, she walks behind him, at his pace and on
# his real way, instead of going from cell to cell; and he never bumps into her.
const COMES = 150. # she sets off when he is this far
const STAYS = 104. # and stops this close, with room for the dog
var retrace := 0.

func escorting(id: String) -> bool:
    return id == "Lu" and state.get("escort",false)

func escort(square: Node, delta: float):
    const ID = "Lu"
    if not escorting(ID) or partner == ID or square.holds(ID) or square.people[ID] == NOWHERE: return
    visits.erase(ID)
    var w: Dictionary = square.bank.residents[ID]
    var gap: float = ((square.hero-square.people[ID])*square.bank.GROUND).length()
    retrace -= delta
    if gap < (STAYS if walking.has(ID) else COMES):
        if walking.has(ID):
            walking.erase(ID)
            w.moving = false
            w.speed = 0.
        return
    if not walking.has(ID) or retrace <= 0.:
        retrace = .2
        w.merge({"route":way(square.people[ID],square.hero),"at":square.people[ID],"next":1,"way":1,"rest":0.},true)
        walking[ID] = true
    w.pace = clampf(gap*1.25,80.,330.)
    w.run = w.pace > (165. if w.get("run",false) else 200.)
    w.stride = square.step_length(ID,w.run)

func converse(square: Node, who: String):
    if who != partner:
        partner = who
        if IDS.values().has(who):
            var goal := beside(square,who)
            visits[who] = homes[who]
            # The farther, the brisker, so that nobody keeps him waiting.
            var far := ground(square,way(square.people[who],goal)) if goal != Vector2.INF else 0.
            # With a bench or a flower bed between them they talk over it.
            if far > DETOUR and square.people[who].distance_to(square.hero) < LEFT_BEHIND: walking.erase(who)
            elif far > 6.: send(square,who,goal,clampf(far/(1.3*square.bank.STROLLS[who][1]),HASTE,RUN))
            else: walking.erase(who)
    for id in visits.keys():
        if id == partner or walking.has(id) or square.holds(id) or escorting(id) or fleeing.has(id): continue
        if homes[id] == visits[id] and square.people[id].distance_to(square.hero) < LEFT_BEHIND: continue
        visits.erase(id)
        send(square,id,spot(square,homes[id],id),1.)

# Out of the picture as fast as he can, as soon as the conversation lets him go; from then on he is not here.
func flee(square: Node, delta: float):
    for id in fleeing.keys():
        if id == partner and fleeing[id] < 0.: continue
        if fleeing[id] < 0.:
            fleeing[id] = 0.
            var e := entry(id)
            send(square,id,spot(square,Vector2i(int(e.x),int(e.y)),id),1.)
            square.bank.residents[id].pace = FLIGHT
            homes.erase(id)
            visits.erase(id)
        fleeing[id] += delta
        if square.actors[id].modulate.a > 0. and fleeing[id] < FLIES+1.: continue
        fleeing.erase(id)
        stay_away(square,id)

func read(square: Node):
    var before = state.get("game")
    var fresh := state.is_empty()
    state = JSON.parse_string(str(host.state()))
    # Another case: everyone is simply in place, wherever they stood in the last one.
    fresh = fresh or state.get("game") != before
    lead = state.get("lead","claudio")
    square.fireflies.visible = bool(state.get("fireflies",false))
    square.strange.read(state.get("omen"),fresh)
    square.cafe.read(square.strange.omen)
    square.valentine.read(square.strange.omen)
    square.finale.read(square.strange.omen,fresh)
    square.scenes.read(fresh)
    square.screening.read(state.get("screening"),fresh)
    var night := fresh
    if fresh:
        partner = ""
        visits.clear()
        fleeing.clear()
        haunted = ""
        visitor = ""
        host.event("ghost:")
        guide.reset()
        square.colonel.reset()
        square.ze.reset()
        square.miss.reset()
        watched = false
        host.event("watch:0")
    var me := Vector2i(int(state.me.x),int(state.me.y))
    if fresh or me != told:
        told = me
        var goal := spot(square,me)
        if fresh or square.hero.distance_to(goal) > FAR:
            fresh = true
            place_hero(square,goal)
            here = cell_at(square,goal)
        else:
            follow = way(square.hero,goal).slice(1)
            stuck = 0.
    for key in IDS:
        var id: String = IDS[key]
        var e = state.ents.get(key)
        if not e:
            stay_away(square,id)
            continue
        if e.get("gone",false):
            if fresh or not homes.has(id) and not fleeing.has(id): stay_away(square,id)
            elif not fleeing.has(id): fleeing[id] = -1.
            continue
        var cell := Vector2i(int(e.x),int(e.y))
        var known = homes.get(id)
        if known == cell and not fresh: continue
        homes[id] = cell
        # The game may move him while he is still talking: he goes when they are done.
        if id == partner or square.holds(id) or escorting(id) and not fresh: continue
        visits.erase(id)
        var goal := spot(square,cell,id)
        # Whoever is brought back by air does not walk there.
        if square.scenes.held.get(id,{}).get("hidden",false):
            put(square,id,goal)
            continue
        var strolling: bool = known != null and absi(known.x-cell.x)+absi(known.y-cell.y) == 1
        var w: Dictionary = square.bank.residents[id]
        if fresh:
            put(square,id,goal)
            square.actors[id].modulate.a = float(e.vis)
            continue
        w.merge({"route":way(square.people[id],goal),"at":square.people[id],"next":1,"way":1,
            "rest":0.,"speed":0.,"pace":square.bank.STROLLS[id][1]*(RUN if id == "Lu" else HASTE),
            "run":id == "Lu", "stride":square.step_length(id,id == "Lu")},true)
        walking[id] = true
        if strolling:
            # Lu walks about one cell at a time: each takes as long as the next order to come.
            w.pace = clampf(ground(square,w.route)/STROLL,40.,BRISK)
            w.speed = w.pace
            w.run = false
            w.stride = square.step_length(id,false)
    var things = state.get("items",[])
    if fresh or JSON.stringify(things) != lying:
        lying = JSON.stringify(things)
        square.lay(things)
    square.weather = state.get("weather","drizzle" if state.rain else "clear")
    square.bank.hints = state.get("hints",[])
    # Not everybody is about every night.
    square.bank.company = state.get("company")
    square.bank.free = state.get("stroll",false)
    var words = state.get("words")
    square.bank.words = words if words else {}
    square.pane.tonight = square.bank.company == null or square.bank.company.has("window")
    if fresh:
        square.settle_weather()
    if night: square.dusk()
    attend(square,fresh)
    var weak = state.get("failing")
    square.sectors.waning = int(str(weak).right(1))-1 if weak else -1
    for q in 4:
        var out: bool = state.dark["Q%d" % (q+1)]
        if square.sectors.dark[q] == out or not fresh and out: continue
        square.sectors.dark[q] = out
        square.sectors.fade[q] = float(out)
        square.sectors.failing = -1
        square.sectors.cover()

# --- Whoever came for a tale: a cell of the game, a few steps around it, and to his side to talk.
func attend(square: Node, fresh: bool):
    var there: Dictionary = state.get("guests",{})
    for id in square.bank.TALE:
        var w: Dictionary = square.bank.walkers.get(id,{})
        if not w: continue
        if id == square.cat.WHO and square.valentine.winds(): continue
        if not there.has(id):
            w.here = false
            attending.erase(id)
            if fresh: w.shown = 0.
            continue
        # Anybody may come as somebody of the past.
        var ghost: bool = there[id].get("ghost",false)
        square.actors[id].material = square.lady_mat if id == "cavendish" else square.gent_mat if id == "casanova" else square.bank_mat if not ghost else square.carmen_mat if id == "carmen" else square.ghost_mat
        var was: bool = w.get("spectral",false)
        w.spectral = ghost
        w.still = square.bank.TALE[id].get("still",false) and not there[id].get("walks",false)
        var cell := Vector2i(int(there[id].x),int(there[id].y))
        var known = attending.get(id)
        if known == cell and not fresh and w.here: continue
        if w.get("led",false) and w.here and not fresh:
            attending[id] = cell
            continue
        var home := place_of(square,id,cell)
        # A ghost called from afar does not cross the square: out of sight, she is gone, and there she is,
        # even when it is to be alive again.
        # At the end they wait by the saucer: the view gets there before anybody could walk.
        var finale: bool = square.strange.marked(id)
        var appears: bool = finale or (ghost or was) and w.here and w.at.distance_to(home) > FAR and not seen(square,w.at)
        if fresh or not w.here or appears:
            attending[id] = cell
            w.merge({"here":true,"stay":1e9,"at":home,"errand":false},true)
            if fresh or appears: w.shown = float(fresh or finale)
            settle(square,id)
        elif id != partner:
            attending[id] = cell
            # The pilot keeps up with whoever he follows.
            var haste := 3. if SLIPS.has(id) else 1.
            if id == square.strange.WHO:
                var ahead: Dictionary = square.bank.walkers[square.cat.WHO]
                haste = 1.1 if ahead.here and ahead.errand else clampf(w.at.distance_to(home)/110.,1.1,3.)
            errand(square,id,home,haste)
            # In the line behind a ghost each walks a cell at a time, as Lu does: it takes as long as the next order to come.
            if square.valentine.on and w.errand and known != null and absi(known.x-cell.x)+absi(known.y-cell.y) == 1:
                w.pace = clampf(ground(square,w.route)/STROLL,40.,BRISK)
                w.speed = w.pace

# Carmen's table or tent stands on the lawn beside her cell: she waits next to it, not a whole cell away.
func place_of(square: Node, id: String, cell: Vector2i) -> Vector2:
    var home := spot(square,cell)
    if square.strange.marked(id): return square.strange.DISC+square.strange.MARKS[id]
    var omen = state.get("omen")
    var thing = (omen.get("tent") if omen.get("tent") else omen.get("table")) if id == "carmen" and omen else null
    if not thing: return home
    var to := middle(square,Vector2i(int(thing.x),int(thing.y)))-home
    var gap := 52. if omen.get("table") else 104.
    # Straight towards it, or a little to one side of that where something is in the way.
    for turn in [0.,.4,-.4,.8,-.8,1.2,-1.2]:
        var by: Vector2 = home+to-to.normalized().rotated(turn)*maxf(gap,to.length()-70.)*Vector2(1,.8)
        if square.open_at(by) and by.distance_to(home) < 100.: return by
    return home

# Back and forth over a short clear stretch.
func settle(square: Node, id: String):
    var w: Dictionary = square.bank.walkers[id]
    var to: Vector2 = w.at
    # Nobody strolls while the saucer is being watched.
    var steps := [] if square.strange.marked(id) else [Vector2(64,0),Vector2(-64,0),Vector2(0,44),Vector2(0,-44)]
    for step in steps:
        var clear := true
        for i in range(1,9): clear = clear and square.open_at(w.at+step*i/8.)
        if clear:
            to = w.at+step
            break
    w.merge({"route":[w.at,to],"next":1,"way":1,"rest":4.,"pause":6.5,"speed":0.,"moving":false,"loop":false,
        "errand":false,"pace":square.bank.TALE[id].pace if to != w.at else 0.},true)

func errand(square: Node, id: String, goal: Vector2, haste: float):
    var w: Dictionary = square.bank.walkers[id]
    if w.get("led",false) or w.still and id != square.cat.WHO or w.at.distance_to(goal) < 6.: return
    w.merge({"route":way(w.at,goal),"next":1,"way":1,"rest":0.,"speed":0.,"loop":false,"errand":true,
        "pace":square.bank.gait(id)*haste},true)

func errands(square: Node, delta: float, who: String):
    var before := partner
    if square.bank.TALE.has(who) and before != who and not square.bank.walkers[who].still:
        var w: Dictionary = square.bank.walkers[who]
        square.people[who] = w.at
        var goal := beside(square,who)
        square.people.erase(who)
        if goal != Vector2.INF:
            var far := ground(square,way(w.at,goal))
            if far > 6. and far < DETOUR: errand(square,who,goal,clampf(far/(1.3*square.bank.gait(who)),HASTE,3.4))
        w.left = square.hero.x < w.at.x
    for id in attending:
        var w: Dictionary = square.bank.walkers[id]
        if w.get("led",false): w.errand = false
        elif w.errand and SLIPS.has(id) and id != who and not seen(square,w.at) and w.at.distance_to(place_of(square,id,attending[id])) > 100.:
            w.at = place_of(square,id,attending[id])
            w.shown = 0.
            settle(square,id)
        elif w.errand and id == square.strange.WHO and overtakes(square,w):
            w.moving = false
            w.speed = 0.
        elif w.errand:
            square.bank.move(w,delta,Vector2.INF,false)
            if w.way < 0:
                w.moving = false
                w.errand = false
                w.pace = 0.
        elif id != who and not w.still and w.pace == 0. and w.at.distance_to(square.hero) > LEFT_BEHIND:
            # The conversation is over: back to his own place.
            var home := place_of(square,id,attending[id])
            if w.at.distance_to(home) < 40.: settle(square,id)
            else: errand(square,id,home,1.)

# On the way to the saucer the cat goes first: the pilot waits until he is well behind, so as not to hide her.
func overtakes(square: Node, w: Dictionary) -> bool:
    var cat: Dictionary = square.bank.walkers[square.cat.WHO]
    return cat.here and cat.errand and w.at.distance_to(square.strange.DISC) < cat.at.distance_to(square.strange.DISC)+150.

func entry(id: String) -> Dictionary:
    var key = IDS.find_key(id)
    return state.ents.get(key,{}) if key and not state.is_empty() else {}

func name_of(id: String) -> String:
    if id == HERO and lead == "lu": return "Lu"
    if id == "Miss Orlanda" and young: return "Orlanda"
    return entry(id).get("name",state.get("guests",{}).get(id,{}).get("name",names().get(id,id)))

func names() -> Dictionary:
    var all = state.get("names")
    return all if all else {}

func frame(square: Node, delta: float):
    # x, y, run, who is talking, revision of the state, click x, click y, zoom, map
    var f := str(host.frame()).split(",")
    waiting = f.size() < 9
    if waiting: return
    if f.size() > 11 and not f[11].is_empty() and not mounted.has(f[11]):
        var pack := f[11]
        if not ProjectSettings.load_resource_pack("/"+pack+".pck",false):
            waiting = true
            host.packError(pack)
            return
        mounted[pack] = true
    covered = f.size() > 9 and f[9] == "1"
    panel = f[3] != ""
    side = float(f[10]) if f.size() > 10 and panel else 0.
    atlas = f[8] == "1"
    # In a small panel, as on a phone, show less of the square instead of tiny people.
    var win: Window = square.get_tree().root
    var fit := minf(win.size.x/square.SIZE.x,win.size.y/square.SIZE.y)
    # The screen of a phone has two or three dots to a point: what counts is the size one sees.
    fit /= maxf(1.,DisplayServer.screen_get_scale())
    var level := clampf(float(f[7]),0.,ZOOMS.size()-1.)
    var closer: float = lerpf(ZOOMS[int(level)],ZOOMS[ceili(level)],fposmod(level,1.))*maxf(1.,.7/maxf(fit,.1))
    if closer != zoom:
        zoom = closer
        win.content_scale_size = Vector2i(square.SIZE/zoom)
    square.view = square.get_viewport_rect().size
    if int(f[4]) != revision:
        revision = int(f[4])
        read(square)
    if state.is_empty(): return
    square.bank.listen(company(square),delta)
    var who: String = IDS.get(f[3],"")
    if who != "" and not square.dialogue: square.speech_time = 0.
    square.dialogue = who != ""
    if who != "": square.speaker = who
    errands(square,delta,f[3])
    converse(square,who if who != "" else f[3] if attending.has(f[3]) else "")
    flee(square,delta)
    escort(square,delta)
    haunt(square)
    # A ghost only speaks in the panel; it has no cell in the game.
    if attending.has(f[3]):
        square.dialogue = true
        square.speaker = f[3]
    elif VISITORS.has(f[3]):
        square.dialogue = true
        square.speaker = VISITORS[f[3]]
    elif PASSERS.has(f[3]):
        square.dialogue = true
        square.speaker = PASSERS[f[3]]
    if GHOSTS.has(f[3]):
        square.dialogue = true
        square.speaker = GHOSTS[f[3]]
    var direction := Vector2(float(f[0]),float(f[1]))
    if direction != Vector2.ZERO:
        follow = []
        square.walk(direction,delta,f[2] == "1")
        report(square)
    else: come(square,delta)
    guide.advance(square,delta,state.get("guide"),covered or panel or atlas or square.colonel.busy_now() or square.acting())
    if not covered and not atlas:
        if not square.acting() or square.colonel.on(): square.colonel.advance(delta,state.get("coronel"),panel)
        square.ze.advance(delta,state.get("ze"),panel or not square.ze.on() and square.miss.near())
        young = square.miss.young()
        square.miss.advance(delta,state.get("miss"),panel or square.ze.near() or square.colonel.busy_now())
    if f[5] != "": point(square,Vector2(float(f[5]),float(f[6])))
    # One sector fails at a time, with its flicker, however many the game has put out.
    if square.sectors.failing < 0:
        for q in 4:
            if state.dark["Q%d" % (q+1)] and not square.sectors.dark[q]:
                square.sectors.failing = q
                square.sectors.clock = 0.
                break
    for id in walking.keys():
        var w: Dictionary = square.bank.residents[id]
        # Nobody sees this part of the way: go on from where he comes into sight, or arrive.
        while not fleeing.has(id) and not seen(square,w.at) and w.way > 0:
            w.at = w.route[w.next]
            if w.next == w.route.size()-1: w.way = -1
            elif seen(square,w.route[w.next+1]): break
            else: w.next += 1
        if w.way > 0: square.bank.move(w,delta,Vector2.INF,false)
        square.people[id] = w.at
        if w.way < 0:
            w.moving = false
            walking.erase(id)
    for key in IDS:
        var id: String = IDS[key]
        var there: bool = seen(square,square.people[id]) if walking.has(id) else id == partner or square.holds(id) or entry(id).get("vis",false)
        if fleeing.get(id,0.) > FLIES: there = false
        var body: Node2D = square.actors[id]
        body.modulate.a = move_toward(body.modulate.a,float(there),delta*2.5)
        body.visible = body.modulate.a > 0.

# In the picture, and under a light or within Cláudio's sight.
# The page draws fewer frames per second while the view stands still (tools/pace.js).
func pace(square: Node, delta: float):
    # The view may rest on the same pixel for a few frames of a slow walk: that is not a stop yet.
    calm = 0. if square.moving else calm+delta
    if (calm < .4) == hurried: return
    hurried = calm < .4
    host.moving(hurried)

func seen(square: Node, at: Vector2) -> bool:
    if not Rect2(square.view_corner(),square.view).grow_individual(60,20,60,130).has_point(at): return false
    return square.sectors.darkness(at) < .5 or ((at-square.hero)*Vector2(1,1.5)).length() < square.SIGHT

# Cláudio walks freely, lawns included. The game hears of it when he changes cell, moves him
# by its own rules and answers where it has him now.
func report(square: Node):
    var cell := cell_at(square,square.hero)
    if cell == here: return
    here = cell
    var at := str(host.step(cell.x,cell.y)).split(",")
    if at.size() == 2: told = Vector2i(int(at[0]),int(at[1]))

func come(square: Node, delta: float):
    if follow.is_empty():
        square.walk(Vector2.ZERO,delta)
        return
    var to: Vector2 = (follow[0]-square.hero)*square.bank.GROUND
    if to.length() < 7.:
        follow.pop_front()
        if follow.is_empty(): here = cell_at(square,square.hero)
        return
    var before: Vector2 = square.hero
    square.walk(to,delta,true,false)
    stuck = stuck+delta if square.hero.distance_to(before) < .5 else 0.
    if stuck > .6:
        place_hero(square,spot(square,told))
        here = cell_at(square,square.hero)
        stuck = 0.

# How far a click is from the middle of a figure with these feet; INF when it is not on it.
func aimed(at: Vector2, feet: Vector2) -> float:
    if not Rect2(feet-Vector2(34,112),Vector2(68,122)).has_point(at): return INF
    return ((at-feet+Vector2(0,48))*Vector2(1,.4)).length()

func point(square: Node, share: Vector2):
    var at: Vector2 = square.view_corner()+share*square.view
    # Where figures overlap, the one whose body is closest to the click is meant; a thing on the ground
    # wins right where it lies, even at somebody's feet.
    var best := INF
    var meant := Vector2i.ZERO
    for thing in square.things:
        var gap: float = (at-thing.position+Vector2(0,8.+thing.get_meta("lift",0.))).length()
        if gap < 26. and gap < best:
            best = gap
            meant = thing.get_meta("cell")
    if best < INF:
        host.click(meant.x,meant.y,true)
        return
    if visitor != "" and Rect2(square.bank.walkers[visitor].at-Vector2(34,112),Vector2(68,122)).has_point(at):
        host.event("speak:visitor")
        return
    if haunted != "" and Rect2(square.bank.walkers[haunted].at-Vector2(34,112),Vector2(68,122)).has_point(at):
        host.event("speak:ghost")
        return
    for id in homes:
        if not square.actors[id].visible: continue
        var gap := aimed(at,square.people[id])
        if gap < best:
            best = gap
            meant = Vector2i(homes[id])
    for id in attending:
        var gap := aimed(at,square.bank.walkers[id].at)
        if gap < best:
            best = gap
            meant = Vector2i(attending[id])
    if best < INF:
        host.click(meant.x,meant.y)
        return
    var cell := cell_at(square,at)
    host.click(cell.x,cell.y)

# The statues that speak: the sprite of each, and how high the head is.
const STATUES = {"simoes":["simoes-7",77.], "brusque":["brusque-5",186.]}

# What is said out loud: Lu and a regular talking, or a performer to whoever comes near.
# Performers are not part of the case.
func remark(square: Node) -> Array:
    if square.strange.turn > 0.: return [] # the view is elsewhere
    var said = state.get("chatter")
    square.bank.saying = ""
    if square.colonel.words and not square.dialogue:
        # Nobody hears him across the square.
        if square.actors[square.colonel.words[0]].visible and seen(square,square.bank.walkers[square.colonel.words[0]].at): return square.colonel.words
    if square.ze.words and square.ze.near() and not square.dialogue: return square.ze.words
    if square.miss.words and square.miss.near() and not square.dialogue: return square.miss.words
    # Antônio has just come: the others let him speak first.
    if haunted == guide.WHO and not square.dialogue and square.bank.walkers[haunted].age < 9.: return [haunted,guide.line]
    # A statue: a voice, and nobody to draw.
    if said and STATUES.has(said.who): return [] if square.dialogue or not seen(square,square.statue(said.who)) else [said.who,said.text]
    if said:
        var talker: String = HERO if said.who == "me" else IDS.get(said.who,said.who)
        square.bank.saying = talker
        if not square.dialogue and square.actors[talker].modulate.a > .5: return [talker,said.text]
    var id: String = square.bank.near
    if square.dialogue: return []
    if haunted == guide.WHO: return [haunted,guide.line]
    if id == "": return []
    var lines: Dictionary = square.lines.en if state.get("lang") == "en" else square.lines
    var text: String = square.bank.line(id,lines,square.sectors.darkness(square.hero) > .5,square.weather)
    if lead == "lu": for pair in TO_HER: text = text.replace(pair[0],pair[1])
    return [id,text]

# On the map: where the crime happened and whoever stands under a light. Name, place and colour.
func pins(square: Node) -> Array:
    var all := []
    if not on() or state.is_empty(): return all
    for key in IDS:
        var id: String = IDS[key]
        if entry(id).get("vis",false): all.append([name_of(id),square.people[id],Color("#9fd0e6") if key != "lu" else Color("#ff8a70")])
    for id in attending:
        # Where the cat is, nobody knows until she is found.
        if not square.bank.walkers[id].ghost and id != square.cat.WHO: all.append([name_of(id),square.bank.walkers[id].at,Color("#a8e0a0")])
    var scene = state.get("scene")
    if scene: all.append([scene.name,middle(square,Vector2i(int(scene.x),int(scene.y))),Color("#ffd25e")])
    return all

# The game takes some sanity for each ghost he comes near, and lets him speak to it.
func haunt(square: Node):
    if covered: return
    var now := ""
    for id in GHOSTS.values():
        var w: Dictionary = square.bank.walkers.get(id,{})
        # A little farther to leave than to enter, so that a step back and forth is one meeting.
        if w and w.here and not (id == square.colonel.WHO and square.colonel.upset() or id == square.miss.WHO and not square.miss.open_to_talk()) and w.at.distance_to(square.hero) < square.bank.NEAR+(90. if id == haunted else 40.): now = id
    if square.pane.watched() != watched:
        watched = not watched
        host.event("watch:"+str(int(watched)))
    if now != haunted:
        haunted = now
        host.event("ghost:"+now)
    # While they talk nobody walks off.
    if panel and visitor != "": return
    var close := company(square)
    if close not in VISITORS.values() and not (square.bank.free and close in PASSERS.values()): close = ""
    if close == visitor: return
    visitor = close
    host.event("near:"+close)

func company(square: Node) -> String:
    for id in square.bank.present():
        if square.bank.walkers[id].tale or square.bank.walkers[id].guide: continue
        if square.bank.walkers[id].at.distance_to(square.hero) < square.bank.NEAR+40.: return id
    return ""
