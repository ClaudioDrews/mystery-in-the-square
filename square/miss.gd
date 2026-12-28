extends "res://act.gd"

# Miss Orlanda, on the walk (src/stroll.js in the game), in two parts. First Orlanda, in a black dress and
# almost of flesh and blood: when the player is by the corner of the square at the lower left she comes in there
# and walks, without stopping, round the fountain to the Grande Hotel, and everybody has a word for her beauty.
# Some time later, when the player is near the hotel, Miss Orlanda comes out of its door, a ghost in blue with a
# light of blue and gold. She flirts with Cláudio until Lu comes and goes for a slow walk, on which one can talk
# to her. By the fountain the ghost of a lambe-lambe, a street photographer, takes her picture. At the column of Yolanda Pereira waves goodbye like a star of the cinema.
# Both ways were drawn by Claudio on the map of the square. This node draws the hearts and the sparks.
const WHO = "Miss Orlanda"
const IN = [Vector2(976,3333),Vector2(1298,3139),Vector2(1728,2994),Vector2(2023,2844),Vector2(2480,2629),Vector2(2775,2478),
    Vector2(3232,2559),Vector2(3500,2521),Vector2(3715,2333),Vector2(3742,2119),Vector2(3608,2011),Vector2(3312,1931),
    Vector2(3242,1769),Vector2(3242,1608),Vector2(3258,1232),Vector2(3205,910),Vector2(3178,808)]
const OUT = [Vector2(3178,808),Vector2(3146,1125),Vector2(3140,1662),Vector2(3124,1823),Vector2(2856,1904),Vector2(2759,2038),
    Vector2(2842,2322),Vector2(3000,2432),Vector2(3339,2452),Vector2(3565,2344),Vector2(3930,2532),Vector2(4091,2629),
    Vector2(4456,2806),Vector2(4225,2924)]
const PAUSE_AT = 6 # beside the fountain she stops for the photograph
const LAMBE = "Lambe-Lambe"
const TRIPOD = Vector2(2680,2326) # he and his camera, which looks at her
const TRAY = Vector2(20,-104) # where his magnesium burns
const WHITE = Vector3(1.,.97,.90)
const CORNER = 640. # how close to the start of her way the player has to be
const HOTEL = 620. # and to the door, later
const LATER = 90. # seconds between the two
const HURRY = 104. # pixels a second in black
const EASE = 56. # and in blue
const GOLD = Vector3(1.,.84,.46)
const HEART = [".##.##.","#######","#######",".#####.","..###..","...#..."]

# Stages: cross; out, flirt, kiss, rival, stroll, stop, shot, photo, onward, adieu.
var passed := false
var since := 0. # she passed
var hails := 0 # how often the player spoke to her on her way
var saying := 0. # how long the words stay
var greeted := false
var praised := {}
var crowd := []
var goal := Vector2.INF
var aim := Vector2.INF
var talked := false # the two have laughed about it
var shining := 0.
var hearts := []
var sparks := []
var glow := Sprite2D.new()
var heartglow := Sprite2D.new()
var burst := Sprite2D.new()
var flash := 0. # of the magnesium
var smoke := []

func setup(where: Node):
    square = where
    who = WHO
    tag = "miss"
    z_index = 6
    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    others = {"lambe":LAMBE}
    for light in [glow,heartglow,burst]:
        light.texture = square.colonel.glow.texture
        light.material = square.colonel.glow.material
        light.z_index = square.colonel.glow.z_index
        light.visible = false
        square.add_child(light)
    square.actors[LAMBE].material = square.lambe_mat

# In black she has no title yet.
func young() -> bool: return stage == "cross"
func open_to_talk() -> bool: return stage in ["cross","stroll","onward"]
# While the two laugh behind her back it is still her scene.
func near() -> bool: return super() or stage == "stroll" and not talked
func lambe() -> Dictionary: return square.bank.walkers[LAMBE]

func reset():
    for w in [him(),lambe()]: w.merge({"here":false,"shown":0.},true)
    flash = 0.
    smoke = []
    stage = ""
    over = false
    passed = false
    since = 0.
    hails = 0
    called = false
    words = []
    hearts = []
    sparks = []
    queue_redraw()

func advance(delta: float, news, busy: bool):
    if over and shining == 0. and hearts.is_empty() and sparks.is_empty() and smoke.is_empty(): return
    if news != null:
        told = news
        if told.passed and not passed: # taken up again from a saved game
            passed = true
            since = LATER*.5
    lost = 0. if on() and seen(him().at) else lost+delta
    shine(delta)
    drift(delta)
    queue_redraw()
    if over or told == null: return
    if passed: since += delta
    him().stay = 1e9
    if stage == "":
        if news != null and not busy: begin()
        return
    if not near(): called = false
    # What is said waits for a conversation to end.
    if busy and stage in ["flirt","kiss","rival","stop","shot","photo"]: return
    time += delta
    saying -= delta
    match stage:
        "cross": cross(delta)
        "out": come_out(delta)
        "flirt": flirt(delta)
        "kiss": kiss(delta)
        "rival": rival(delta)
        "stroll","onward": stroll(delta)
        "stop": stop(delta)
        "shot": shoot()
        "photo": photo(delta)
        "adieu": adieu()

func begin():
    var at: Vector2 = OUT[0] if passed else IN[0]
    if passed and since < LATER or ((square.hero-at)*FLAT).length() > (HOTEL if passed else CORNER): return
    if square.bank.walkers.values().any(func(o): return o.guide and o.shown > 0. and seen(o.at)): return
    var w := him()
    w.merge({"here":true, "shown":0., "at":at, "moving":false, "speed":0., "phase":0., "left":false, "pose":[1 if not passed else 7,0,false],
        "ghost":passed, "veil":1. if passed else .88, "rest":0., "pause":0., "stride":88., "fade":.8},true)
    square.actors[WHO].material = square.miss_mat if passed else square.bank_mat
    lost = 0.
    if passed:
        turn("out")
        goal = Vector2.INF
        talked = false
        for other in square.bank.walkers.values():
            if other.ghost and not other.tale and not other.guide: other.here = false
        # With Lu as the player it is Cláudio who has to be there.
        if square.link.lead == "lu": call_mate()
        square.link.host.event("miss:out")
    else:
        turn("cross")
        greeted = false
        praised = {}
        crowd = told.crowd.duplicate()
        crowd.shuffle()
        hails = told.hails
        follow(IN,HURRY)
        square.link.host.event("miss:come")

# Along the points, around whatever stands between them.
func follow(points: Array, pace: float):
    var w := him()
    var route := [w.at]
    for p in points:
        if p.distance_to(route[-1]) < 2.: continue
        route += square.link.way(route[-1],p).slice(1)
    if route.size() < 2: route.append(route[0]+Vector2(1,0))
    w.merge({"route":route, "next":1, "way":1, "loop":false, "pace":pace, "rest":0.},true)

# A step on the way. True at its end.
func walk(delta: float) -> bool:
    var w := him()
    if w.way < 0: return true
    square.bank.move(w,delta,Vector2.INF,false)
    var first := 0 if young() else 6
    if w.moving: w.pose = [first+(0 if w.heading == 0 else 1 if w.heading > 0 else 2),int(w.phase*8.)%8,w.heading == 0 and w.left]
    return w.way < 0

func say(id: String, line: String):
    words = [id,line]
    saying = 1.6+line.length()*.045

# --- in black
func cross(delta: float):
    var w := him()
    if saying <= 0.: words = []
    if told.hails > hails:
        hails = told.hails
        say(WHO,told.hurry[(hails-1)%told.hurry.size()])
    elif saying < -.5:
        if not greeted:
            if time > 1.2 and seen(w.at):
                greeted = true
                say(square.HERO,told.wow)
        else: praise()
    if walk(delta): w.here = false
    if w.here or w.shown > 0.: return
    turn("")
    passed = true
    since = 0.
    square.link.host.event("miss:passed")

# Whoever she passes has something to say, once.
func praise():
    var w := him()
    for id in square.people.keys()+square.bank.present():
        if praised.has(id) or id == square.speaker and square.dialogue: continue
        var at: Vector2 = square.place_of(id)
        if at.distance_to(w.at) > 250. or not seen(at) or not square.actors[id].visible or square.actors[id].modulate.a < .6: continue
        var line = told.praise.get(id)
        if line == null:
            if crowd.is_empty(): continue
            line = crowd.pop_back()
        praised[id] = true
        say(id,line)
        return

# --- in blue
func face(id: String) -> bool: return place(id).x < him().at.x

func come_out(delta: float):
    var w := him()
    var c := place(claudio_is())
    if time < 1.6:
        w.pose = [7,0,false]
        return
    if c == square.link.NOWHERE or c.distance_to(w.at) > 1100. or time > 30.:
        go_on()
        return
    if claudio_is() == MATE and not near_enough() and time < 9.:
        w.pose = [3,int(time*2.5)%8,face(claudio_is())]
        return
    if goal == Vector2.INF or c.distance_to(aim) > 40.:
        aim = c
        goal = beside_him(c)
        follow([goal],EASE*1.5)
    if walk(delta): turn("flirt")

# At arm's length from Cláudio, on the side where there is nobody.
func beside_him(c: Vector2) -> Vector2:
    var other := place(lu_is())
    var best := c
    var least := INF
    for gap in [Vector2(76,0),Vector2(-76,0),Vector2(72,22),Vector2(-72,22),Vector2(72,-24),Vector2(-72,-24),Vector2(96,0),Vector2(-96,0)]:
        var at: Vector2 = c+gap
        if not square.open_at(at): continue
        var worth: float = him().at.distance_to(at)*.2+(300. if at.distance_to(other) < 62. else 0.)
        if worth < least:
            least = worth
            best = at
    return best

# On the other side of the player, not before her.
func mate_goal() -> Vector2:
    var away := 1. if him().at.x < square.hero.x else -1.
    if him().at.distance_to(square.hero) < 220.:
        for gap in [Vector2(62,0),Vector2(60,22),Vector2(60,-20),Vector2(84,0),Vector2(40,40)]:
            var at: Vector2 = square.hero+gap*Vector2(away,1)
            if square.free_at(at) and square.link.spot(square,square.link.cell_at(square,at)).distance_to(at) < 60.: return at
    return super()

# He has walked away: she goes on without him.
func left_alone() -> bool:
    if place(claudio_is()).distance_to(him().at) < 420.: return false
    talked = true
    go_on()
    return true

# Where Lu finds no place but hers, she takes a step back.
func make_room(delta: float):
    var w := him()
    var gap: Vector2 = w.at-place(lu_is())
    if absf(gap.x) > 62. or absf(gap.y) > 60.: return
    var way := signf(w.at.x-place(claudio_is()).x)
    var at: Vector2 = w.at+Vector2(way*delta*70.,0)
    if square.open_at(at): w.at = at

func flirt(delta: float):
    if left_alone(): return
    make_room(delta)
    var done := talk("flirt",delta)
    # Lu comes to see what this is about.
    if said >= 2 and not called and lu_is() == MATE: call_mate()
    var n := int(time*3.)
    him().pose = [9 if words and words[0] == WHO else 3,n%8,face(claudio_is())]
    if done: turn("kiss")

func kiss(delta: float):
    if left_alone(): return
    make_room(delta)
    blow(time)
    if time > 3.: turn("rival")

# She blows him a kiss, and the hearts fly.
func blow(t: float):
    var w := him()
    var left := face(claudio_is())
    var frame := mini(int(t*3.4),7)
    w.pose = [4,frame,left]
    if frame in [3,4] and hearts.size() < 7 and (hearts.is_empty() or hearts[-1].age > .1):
        hearts.append({"at":w.at+Vector2(-26. if left else 26.,-82.+randf_range(-5,5)), "to":claudio_is(), "age":0., "way":randf()*TAU, "size":2 if randf() < .6 else 3})

func rival(delta: float):
    if left_alone(): return
    make_room(delta)
    var w := him()
    var left := face(lu_is())
    # The look comes first; then the words.
    if time < 1.6 or not beside() and time < 8. and chat == 0.:
        w.pose = [11,mini(int(time*4.),6),left]
        return
    if not beside() and chat == 0.:
        talked = true
        go_on()
        return
    var done := talk("rival",delta)
    var last: bool = said >= told.talk.rival.size()-2
    if words and words[0] == WHO: w.pose = [10 if last else 5,int(time*3.)%8,face(claudio_is()) if last else left]
    else: w.pose = [11,int(time*1.5)%7,left]
    if done: go_on()

# For a walk, in no hurry, from the point of her way that is closest.
func go_on():
    turn("stroll")
    var at: Vector2 = him().at
    var first := 1
    for i in range(1,PAUSE_AT): if OUT[i].distance_to(at) < OUT[first].distance_to(at): first = i
    follow(OUT.slice(first,PAUSE_AT+1),EASE)

# In a conversation she stands; and she does not get too far ahead of whoever walks with her.
func waits() -> bool:
    var w := him()
    if square.dialogue and square.speaker == WHO:
        w.moving = false
        w.speed = 0.
        w.pose = [[9,10,5][int(square.speech_time/2.7)%3],int(square.speech_time*3.)%8,square.hero.x < w.at.x]
        return true
    if lost > 2.5 and w.at.distance_to(square.hero) > 760.:
        w.moving = false
        w.speed = 0.
        w.pose = [3,int(time*2.)%8,square.hero.x < w.at.x]
        return true
    return false

func stroll(delta: float):
    if stage == "stroll" and not talked:
        # Behind her back the two have a laugh about it.
        if time > 1.4 and not square.dialogue: talked = talk("after",delta) or not beside()
        if talked:
            words = []
            called = false
    var man := lambe()
    if stage == "stroll":
        # He sets up his tripod before she gets there.
        if not man.here and him().at.distance_to(OUT[PAUSE_AT]) < 330.:
            man.merge({"here":true, "shown":0., "at":TRIPOD, "stay":1e9, "moving":false, "tilt":0.},true)
            square.link.host.event("miss:lambe")
        man.pose = [0,1 if time > 2. and int(time*.7)%2 else 0,false]
    elif man.here:
        man.pose = [0,7 if time > .6 else 6,false]
        if time > 4.: man.here = false
    if waits(): return
    if walk(delta) and talked: turn("stop" if stage == "stroll" else "adieu")

# She poses, facing the camera, and he explains himself.
func stop(delta: float):
    talked = true
    if not seen(him().at): return
    # The two of them come to look.
    if not called and time > .5: call_mate()
    lambe().pose = [0,1 if words and words[0] == LAMBE else 0,false]
    him().pose = [9 if words and words[0] == WHO else 3,int(time*3.)%8,true]
    if talk("pose",delta): turn("shot")

func shoot():
    words = []
    var man := lambe()
    him().pose = [3,0 if time < 3. else 1,true]
    man.pose = [0,2 if time < 1. else 3 if time < 1.9 else 4 if time < 3. else 5,false]
    if time >= 2.3 and said < 0:
        said = 0
        flash = 1.
        for i in 22: smoke.append({"at":TRIPOD+TRAY+Vector2(randf_range(-9,9),randf_range(-6,3)), "go":Vector2(randf_range(-7,9),randf_range(-24,-9)), "age":0., "long":randf_range(1.6,3.4), "size":randi_range(2,4)*2})
        square.link.host.event("miss:flash")
    if time > 4.: turn("photo")

# What came out of it, if the two are there to hear it.
func photo(delta: float):
    lambe().pose = [0,6,false]
    him().pose = [9 if words and words[0] == WHO else 10,int(time*3.)%8,true]
    if chat == 0. and not beside() and time < 7.: return
    if chat == 0. and not beside() or talk("print",delta):
        words = []
        called = false
        turn("onward")
        follow(OUT.slice(PAUSE_AT+1),EASE)

# Nobody should miss how she leaves.
func adieu():
    var w := him()
    if not seen(w.at) and time < 1.:
        time = 0.
        w.pose = [3,int(square.elapsed*2.)%8,false]
        return
    var left: bool = square.hero.x < w.at.x
    if time < 3.: w.pose = [9,[0,1,2,3,2,1][int(time*5.)%6],left]
    elif time < 5.4: blow(time-3.)
    else: w.pose = [9,[0,1,2,3,2,1][int(time*5.)%6],left]
    words = [WHO,told.bye] if time > .6 and time < 5.4 else []
    if time > 6.6:
        if w.here: for i in 46: spark(true)
        w.here = false
    if time > 9.:
        turn("")
        over = true
        told = null
        square.link.host.event("miss:gone")

func laughing() -> bool: return stage == "stroll" and not talked and words and said >= told.talk.after.size()-3

# --- light, hearts, sparks and smoke
func shine(delta: float):
    var w := him()
    flash = move_toward(flash,0.,delta*1.5)
    burst.visible = flash > 0.
    burst.position = TRIPOD+TRAY
    burst.scale = Vector2(9.,8.)*(.7+.3*flash)
    burst.modulate = Color(1.,.98,.92,flash*flash)
    var blue: bool = on() and not young() and w.here
    shining = move_toward(shining,1. if blue else 0.,delta*.6)
    var breath: float = .94+.06*sin(square.elapsed*1.9)
    glow.visible = shining > 0.
    heartglow.visible = shining > 0.
    glow.position = w.at-Vector2(0,48)
    glow.scale = Vector2(2.7,2.8)*breath
    glow.modulate = Color(.26,.50,1.,.30*shining*breath)
    heartglow.position = w.at-Vector2(0,40)
    heartglow.scale = Vector2(1.35,1.7)*(2.-breath)
    heartglow.modulate = Color(1.,.74,.26,.32*shining)
    if blue and randf() < delta*7.: spark(false)
    if shining > 0.:
        square.tell(square.lit_materials(),"ember",WHITE if flash > 0. else GOLD)
        square.tell(square.shaded_materials(),"crown",Vector4(roundf(w.at.x),roundf(w.at.y),snappedf(shining*.42+flash*.9,.01),snappedf(shining*.04,.01)))
    elif square.told.get("ember") in [GOLD,WHITE]:
        square.tell(square.lit_materials(),"ember",AMBER)
        square.tell(square.shaded_materials(),"crown",Vector4.ZERO)

func spark(many: bool):
    var w := him()
    sparks.append({"at":w.at+Vector2(randf_range(-26,26),randf_range(-96,-4)), "go":Vector2(randf_range(-9,9),randf_range(-26,-8))*(2.2 if many else 1.), "age":0., "long":randf_range(1.2,2.6), "blue":randf() < .4})

func drift(delta: float):
    for s in sparks:
        s.age += delta
        s.at += s.go*delta
    sparks = sparks.filter(func(s): return s.age < s.long)
    for p in smoke:
        p.age += delta
        p.at += p.go*delta
    smoke = smoke.filter(func(p): return p.age < p.long)
    for h in hearts:
        h.age += delta
        var to: Vector2 = place(h.to)-Vector2(0,88)
        h.at = h.at.move_toward(to,delta*(22.+7.*h.size))+Vector2(0,-delta*7.)
    hearts = hearts.filter(func(h): return h.age < 3.4)

func _draw():
    for p in smoke: draw_rect(Rect2((p.at/2.).floor()*2.,Vector2(p.size,p.size)),Color(.80,.82,.88,.34*(1.-p.age/p.long)))
    for s in sparks:
        var much: float = sin(PI*s.age/s.long)
        draw_rect(Rect2((s.at/2.).floor()*2.,Vector2(2,2)),Color(.62,.80,1.,much) if s.blue else Color(1.,.86,.44,much))
    for h in hearts:
        var at: Vector2 = ((h.at+Vector2(sin(h.age*3.+h.way)*11.,cos(h.age*2.+h.way*2.)*7.))/2.).floor()*2.
        var much := minf(1.,(3.4-h.age)*1.6)
        for y in HEART.size(): for x in 7:
            if HEART[y][x] == "#": draw_rect(Rect2(at+Vector2(x-3,y-3)*h.size,Vector2(h.size,h.size)),Color(1.,.62,.62,much) if y == 1 and x == 1 else Color(.90,.10,.16,much))
