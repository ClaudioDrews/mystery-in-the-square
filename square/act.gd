extends Node2D

# What the scenes of the walk share (ze.gd, miss.gd): stages, a talk in balloons between the figure and the
# two companions, and calling the one who walks with the player.
const MATE = "Lu" # who walks with the player; with Lu as the player it is Cláudio (link.gd "lead")
const FLAT = Vector2(1.,1.4)
const AMBER = Vector3(1.,.74,.12)

var square: Node
var who := "" # the figure
var tag := "" # of its events, for the game
var stage := "" # "" is nothing
var time := 0. # in this stage
var from := Vector2.ZERO # where the figure was as it began
var over := false
var told = null
var words := [] # who speaks, and the line
var said := -1 # the last line of this part of the talk that the game was told
var chat := 0. # how long this part has been going on
var lost := 0. # how long the figure has been out of the picture
var called := false
var others := {} # who else speaks: the name in the talk, and the walker

func him() -> Dictionary: return square.bank.walkers[who]
func on() -> bool: return stage != ""
func near() -> bool: return on() and lost < 2.5
# The companion is here for this and goes nowhere else.
func holds(id: String) -> bool: return called and id == MATE and near()
func laughing() -> bool: return false

func lu_is() -> String: return square.HERO if square.link.lead == "lu" else MATE
func claudio_is() -> String: return MATE if square.link.lead == "lu" else square.HERO
func place(id: String) -> Vector2: return square.hero if id == square.HERO else square.people[id]

func turn(to: String):
    stage = to
    time = 0.
    words = []
    from = him().at
    said = -1
    chat = 0.

func seen(at: Vector2) -> bool:
    return Rect2(square.view_corner(),square.view).grow_individual(-30,-110,-30,-10).has_point(at)

func beside() -> bool: return near_enough() and square.people[MATE].distance_to(square.hero) < 480.

# How long a line is up, and the pause after it (tests/stroll.test.js sees that they all fit into the dance).
func lasts(line: String) -> float: return 1.45+line.length()*.042
const PAUSE = .2

# One line after the other. True when all has been said.
func talk(part: String, delta: float) -> bool:
    chat += delta
    words = []
    var at := 0.
    var lines: Array = told.talk[part]
    for i in lines.size():
        var line: Array = lines[i]
        if chat < at: return false
        if chat < at+lasts(line[1]):
            words = [others.merged({"claudio":claudio_is(),"lu":lu_is()}).get(line[0],who),line[1]]
            if said < i:
                said = i
                square.link.host.event("%s:say:%s:%d" % [tag,part,i])
            return false
        at += lasts(line[1])+PAUSE
    return chat > at+.6

func mate_goal() -> Vector2: return square.link.beside(square,MATE)

# The companion comes to the player's side to see.
func call_mate():
    if square.people[MATE] == square.link.NOWHERE: return
    called = true
    var link = square.link
    if square.people[MATE].distance_to(square.hero) < 130.: return
    if not Rect2(square.view_corner(),square.view).grow(40).has_point(square.people[MATE]):
        var from := outside()
        if from != Vector2.INF: link.put(square,MATE,from)
    var goal := mate_goal()
    if goal == Vector2.INF: return
    link.visits[MATE] = link.homes[MATE]
    link.send(square,MATE,goal,link.RUN)

func near_enough() -> bool:
    return not square.link.walking.has(MATE)

# The closest open spot past the edge of the picture.
func outside() -> Vector2:
    var frame := Rect2(square.view_corner(),square.view).grow_individual(70,20,70,130)
    var best := Vector2.INF
    var least := INF
    for i in 16:
        var x := lerpf(frame.position.x,frame.end.x,i/15.)
        var y := lerpf(frame.position.y,frame.end.y,i/15.)
        for at in [Vector2(x,frame.end.y),Vector2(frame.position.x,y),Vector2(frame.end.x,y)]:
            if not square.free_at(at): continue
            var long: float = square.link.ground(square,square.link.way(at,square.hero))
            if long < least:
                least = long
                best = at
    return best
